// DeepSeek 只在服务端调用。密钥来自环境变量 DEEPSEEK_API_KEY，不写入响应、日志或仓库。

const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions';
const MODEL = 'deepseek-chat';

const MAP_KEYS = new Set(['x', 'y', 'label', 'p', 'group', 'term', 'count', 'generatio', 'category', 'sample', 'value', 'set']);

const ALLOWED_CHARTS = [
  'volcano', 'ma', 'heatmap', 'pca', 'gene_venn', 'upset', 'go_bar', 'go_dot', 'expr_box', 'expr_line',
  'line', 'area', 'bar', 'column', 'pie', 'scatter', 'histogram', 'boxplot', 'violin', 'radar', 'dual_axes', 'venn'
];

const PLAN_SYSTEM = [
  '你是 DataViz Studio 的生物信息学可视化助手。你不能画图，也不能编造图片地址。',
  '你只能选择站点已经实现的一种图，并给出列映射。浏览器会用这个 JSON 去调用站点自己的静态出图或 ECharts。',
  '只返回 JSON，不要其他文字：',
  '{"tool":"plot","reason":"一句话说明为何选这张图","arguments":{"chartKey":"","title":"","mode":"static或interactive，不确定就省略","columnMap":{},"options":{}}}',
  'chartKey 只能是：' + ALLOWED_CHARTS.join(', ') + '。',
  'columnMap 的值必须是用户表格里真实存在的列名，不要发明列。常用键：x、y、label、p、group、term、count、generatio、category、sample、value、set。',
  'options 只使用 fcThreshold（log2FC 绝对值阈值）、pThreshold、topN、zscore（布尔，默认不要设为 true）。',
  '有 log2FC 和 p/padj 时优先火山图；有均值得分和 log2FC 时可以选 MA 图；基因×样本矩阵用热图，样本聚类问题用 PCA；通路表用 go_bar 或 go_dot；两个或三个基因集用 gene_venn，更多用 upset。',
  '用户明确说要交互、缩放或悬停时 mode 用 interactive；明确说要投稿、PNG 或 PDF 时 mode 用 static。'
].join('\n');

const ANALYZE_SYSTEM = [
  '你是生物信息学作图结果的解读助手。程序已经根据表格算出 summary，图也已经由站点自己画出。',
  '只返回 JSON：{"analysis":"..."}',
  'analysis 用中文，写成 2 到 3 段短文，总长度控制在 400 字以内。',
  '先说明这张图在比较什么，再引用 summary 里的数字和名字。不要编造 summary 里没有的 p 值、基因或通路。',
  '单独用一段写注意事项：阈值是人为设定、只报告 p 而没有校正、Z-score 只表示相对高低、PCA 坐标方向可以翻转、富集分析这里没有背景基因集、交集大小不等于功能相关。只写和当前图有关的那几条。',
  '不要做医疗诊断，不要建议放宽统计标准来得到显著结果。'
].join('\n');

function scrub(text, secret) {
  const value = text == null ? '' : String(text);
  if (!secret) return value;
  return value.split(secret).join('[redacted]');
}

function parseModelJson(text) {
  let raw = String(text || '').trim();
  if (raw.startsWith('```')) raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  return JSON.parse(raw);
}

function timeoutDetail() {
  return '这次请求在 8 秒内没有完成。Vercel Hobby 通常只给无服务器函数大约 10 秒，所以这里会提前停下并说明原因，而不是等到平台把连接掐断。请缩短补充说明后再试一次。';
}

function clipProfile(profile) {
  const src = profile && typeof profile === 'object' ? profile : {};
  const stats = {};
  const rawStats = src.stats && typeof src.stats === 'object' ? src.stats : {};
  Object.keys(rawStats).slice(0, 12).forEach(function (key) {
    const item = rawStats[key] || {};
    stats[key] = item.type === 'number'
      ? { type: 'number', min: item.min, max: item.max }
      : { type: item.type || 'category', examples: Array.isArray(item.examples) ? item.examples.slice(0, 3) : [] };
  });
  return {
    rowCount: src.rowCount || 0,
    columns: Array.isArray(src.columns) ? src.columns.slice(0, 16) : [],
    roles: src.roles && typeof src.roles === 'object' ? src.roles : {},
    suggestions: Array.isArray(src.suggestions) ? src.suggestions.slice(0, 6) : [],
    shape: src.shape || '',
    stats: stats,
    preview: (Array.isArray(src.preview) ? src.preview : []).slice(0, 4).map(function (row) {
      const out = {};
      Object.keys(row || {}).slice(0, 8).forEach(function (key) {
        const value = row[key];
        out[key] = typeof value === 'string' ? value.slice(0, 24) : value;
      });
      return out;
    })
  };
}

function buildPlanMessages(body) {
  const question = String((body && body.question) || '').slice(0, 400);
  const mode = body && body.mode === 'interactive' ? 'interactive' : 'static';
  return [
    { role: 'system', content: PLAN_SYSTEM },
    { role: 'user', content: JSON.stringify({ question: question, currentMode: mode, profile: clipProfile(body && body.profile) }) }
  ];
}

function buildAnalyzeMessages(body) {
  const question = String((body && body.question) || '').slice(0, 400);
  const chartKey = ALLOWED_CHARTS.indexOf(body && body.chartKey) === -1 ? 'unknown' : body.chartKey;
  const summary = body && body.summary && typeof body.summary === 'object' ? body.summary : {};
  return [
    { role: 'system', content: ANALYZE_SYSTEM },
    {
      role: 'user',
      content: JSON.stringify({
        question: question,
        chartKey: chartKey,
        mode: body && body.mode === 'interactive' ? 'interactive' : 'static',
        summary: summary
      })
    }
  ];
}

function sanitizePlan(raw, profile) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const nested = src.tool && src.tool.arguments ? src.tool : src;
  const args = nested.arguments && typeof nested.arguments === 'object' ? nested.arguments : src;
  const columns = new Set(Array.isArray(profile && profile.columns) ? profile.columns : []);
  let chartKey = args.chartKey;
  if (ALLOWED_CHARTS.indexOf(chartKey) === -1) {
    const suggested = (profile && profile.suggestions || []).find(function (key) { return ALLOWED_CHARTS.indexOf(key) !== -1; });
    chartKey = suggested || 'column';
  }
  const columnMap = {};
  if (args.columnMap && typeof args.columnMap === 'object') {
    Object.keys(args.columnMap).forEach(function (key) {
      const value = args.columnMap[key];
      if (MAP_KEYS.has(key) && typeof value === 'string' && columns.has(value)) columnMap[key] = value;
    });
  }
  const options = {};
  const incoming = args.options && typeof args.options === 'object' ? args.options : {};
  if (typeof incoming.fcThreshold === 'number' && isFinite(incoming.fcThreshold)) options.fcThreshold = Math.min(10, Math.max(0, incoming.fcThreshold));
  if (typeof incoming.pThreshold === 'number' && isFinite(incoming.pThreshold)) options.pThreshold = Math.min(1, Math.max(1e-12, incoming.pThreshold));
  if (typeof incoming.topN === 'number' && isFinite(incoming.topN)) options.topN = Math.min(80, Math.max(3, Math.round(incoming.topN)));
  if (typeof incoming.zscore === 'boolean') options.zscore = incoming.zscore;
  const plan = {
    tool: 'plot',
    reason: typeof src.reason === 'string' ? src.reason.slice(0, 400) : '',
    arguments: {
      chartKey: chartKey,
      title: typeof args.title === 'string' ? args.title.replace(/[\r\n]/g, ' ').slice(0, 80) : '',
      columnMap: columnMap,
      options: options
    }
  };
  if (args.mode === 'static' || args.mode === 'interactive') plan.arguments.mode = args.mode;
  return plan;
}

async function callDeepSeek(apiKey, messages, temperature) {
  const payload = {
    model: MODEL,
    messages: messages,
    temperature: temperature,
    max_tokens: temperature < 0.2 ? 240 : 480,
    response_format: { type: 'json_object' }
  };
  let response;
  try {
    response = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey
      },
      body: JSON.stringify(payload),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
    });
  } catch (err) {
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      const timeout = new Error('助手超时');
      timeout.status = 504;
      timeout.detail = timeoutDetail();
      throw timeout;
    }
    throw err;
  }
  const result = { ok: response.ok, status: response.status, text: await response.text() };
  if (!result.ok) {
    const error = new Error('DeepSeek 请求失败');
    error.status = 502;
    error.detail = scrub(result.text, apiKey).slice(0, 180);
    throw error;
  }
  let data;
  try { data = JSON.parse(result.text); }
  catch (e) { throw Object.assign(new Error('DeepSeek 响应无法解析'), { status: 502 }); }
  const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw Object.assign(new Error('DeepSeek 返回为空'), { status: 502 });
  try { return parseModelJson(content); }
  catch (e) { throw Object.assign(new Error('DeepSeek 没有返回 JSON'), { status: 502 }); }
}

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey || !String(apiKey).trim()) {
    return res.status(503).json({ enabled: false, error: '未配置 DEEPSEEK_API_KEY' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); }
    catch (e) { return res.status(400).json({ error: 'Invalid JSON' }); }
  }
  body = body || {};
  try {
    if (JSON.stringify(body).length > 40000) return res.status(413).json({ error: '请求过大' });
  } catch (e) {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  try {
    if (body.stage === 'plan') {
      const plan = sanitizePlan(await callDeepSeek(apiKey, buildPlanMessages(body), 0.1), body.profile || {});
      return res.status(200).json(plan);
    }
    if (body.stage === 'analyze') {
      const raw = await callDeepSeek(apiKey, buildAnalyzeMessages(body), 0.3);
      const analysis = raw && typeof raw.analysis === 'string' ? raw.analysis.slice(0, 4000) : '';
      if (!analysis) return res.status(502).json({ error: '助手没有返回解读' });
      return res.status(200).json({ analysis: analysis });
    }
    return res.status(400).json({ error: 'stage 必须是 plan 或 analyze' });
  } catch (err) {
    const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError' || err.status === 504);
    if (timedOut) return res.status(504).json({ error: '助手超时', detail: timeoutDetail() });
    return res.status(err.status || 500).json({
      error: '助手调用失败',
      detail: scrub(err.detail || err.message || '', apiKey).slice(0, 180)
    });
  }
}

module.exports = handler;
module.exports._test = {
  ALLOWED_CHARTS: ALLOWED_CHARTS,
  scrub: scrub,
  sanitizePlan: sanitizePlan,
  buildPlanMessages: buildPlanMessages,
  buildAnalyzeMessages: buildAnalyzeMessages,
  parseModelJson: parseModelJson,
  clipProfile: clipProfile,
  timeoutDetail: timeoutDetail
};
