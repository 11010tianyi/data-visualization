const assert = require('assert');
const status = require('../api/ai-status');
const assist = require('../api/ai-assist');

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; return this; },
    end() { return this; }
  };
  return res;
}

(async function () {
  const previous = process.env.DEEPSEEK_API_KEY;
  delete process.env.DEEPSEEK_API_KEY;
  assert.strictEqual(status.isEnabled(), false);
  assert.strictEqual(status.isEnabled({ DEEPSEEK_API_KEY: '   ' }), false);
  assert.strictEqual(status.isEnabled({ DEEPSEEK_API_KEY: 'present' }), true);

  const hidden = mockRes();
  await status({}, hidden);
  // handler reads process.env, which is unset
  await status({ method: 'GET' }, hidden);
  assert.strictEqual(hidden.body.enabled, false);
  assert.ok(!JSON.stringify(hidden.body).includes('sk-'));

  const denied = mockRes();
  await assist({ method: 'POST', body: { stage: 'plan', profile: { columns: ['gene'] }, question: '画火山图' } }, denied);
  assert.strictEqual(denied.statusCode, 503);
  assert.strictEqual(denied.body.enabled, false);
  assert.ok(!JSON.stringify(denied.body).toLowerCase().includes('bearer'));

  process.env.DEEPSEEK_API_KEY = 'sk-test-secret-value';
  const messages = assist._test.buildPlanMessages({
    question: '请画火山图',
    mode: 'static',
    profile: { columns: ['gene', 'log2FoldChange'], rowCount: 2, suggestions: ['volcano'], preview: [{ gene: 'TP53' }] }
  });
  const flat = JSON.stringify(messages);
  assert.ok(!flat.includes('sk-test-secret-value'));
  assert.ok(!flat.includes('DEEPSEEK_API_KEY'));

  const analyze = assist._test.buildAnalyzeMessages({ chartKey: 'volcano', summary: { up: 3, down: 1 }, question: '解释' });
  assert.ok(!JSON.stringify(analyze).includes('sk-test-secret-value'));

  const plan = assist._test.sanitizePlan({
    reason: '有差异列',
    arguments: {
      chartKey: 'not-a-chart',
      title: '标题\n第二行',
      mode: 'interactive',
      columnMap: { x: 'log2FoldChange', y: 'missing', evil: 'gene', 'bad-key': 'gene' },
      options: { fcThreshold: 1.5, pThreshold: 99, topN: 1000, zscore: false }
    }
  }, { columns: ['gene', 'log2FoldChange'], suggestions: ['volcano'] });
  assert.strictEqual(plan.tool, 'plot');
  assert.strictEqual(plan.arguments.chartKey, 'volcano');
  assert.strictEqual(plan.arguments.columnMap.x, 'log2FoldChange');
  assert.strictEqual(plan.arguments.columnMap.y, undefined);
  assert.strictEqual(plan.arguments.columnMap.evil, undefined);
  assert.strictEqual(plan.arguments.mode, 'interactive');
  assert.strictEqual(plan.arguments.options.fcThreshold, 1.5);
  assert.strictEqual(plan.arguments.options.pThreshold, 1);
  assert.strictEqual(plan.arguments.options.topN, 80);
  assert.ok(!plan.arguments.title.includes('\n'));
  assert.ok(!JSON.stringify(plan).includes('sk-test-secret-value'));

  assert.deepStrictEqual(assist._test.parseModelJson('```json\n{"analysis":"ok"}\n```'), { analysis: 'ok' });
  assert.strictEqual(assist._test.scrub('token sk-test-secret-value end', 'sk-test-secret-value'), 'token [redacted] end');
const clipped = assist._test.clipProfile({
  columns: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q'],
  preview: [1, 2, 3, 4, 5, 6].map(function (n) { return { gene: 'G' + n, note: 'x'.repeat(40) }; }),
  stats: { gene: { type: 'category', examples: ['a', 'b', 'c', 'd'] } }
});
assert.strictEqual(clipped.preview.length, 4);
assert.strictEqual(clipped.columns.length, 16);
assert.strictEqual(clipped.preview[0].note.length, 24);
assert.ok(assist._test.timeoutDetail().indexOf('Hobby') !== -1);
assert.ok(assist._test.timeoutDetail().indexOf('8 秒') !== -1);

  if (previous == null) delete process.env.DEEPSEEK_API_KEY;
  else process.env.DEEPSEEK_API_KEY = previous;
  console.log('ai-guard tests passed');
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
