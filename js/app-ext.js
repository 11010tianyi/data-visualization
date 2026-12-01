// 页面级静态/交互切换、生信列映射，以及可选的 DeepSeek 助手。
(function () {
  window.renderMode = 'static';
  window.__tplGroup = 'general';

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function setEngineNote(text) {
    const el = document.getElementById('engineNote');
    if (el) el.textContent = text || '';
  }

  function refreshHeader() {
    const charts = CATEGORIES.reduce(function (sum, cat) { return sum + cat.charts.length; }, 0);
    const chartEl = document.getElementById('statCharts');
    const catEl = document.getElementById('statCats');
    if (chartEl) chartEl.textContent = String(charts);
    if (catEl) catEl.textContent = String(CATEGORIES.length);
  }

  function installBio() {
    if (!CATEGORIES.some(function (cat) { return cat.name === BioData.category.name; })) {
      CATEGORIES.unshift(BioData.category);
    }
    Object.assign(TEMPLATES, BioData.templates);
    Object.assign(TOOL_MAP, BioData.toolMap);
    renderCategories();
    renderTemplates();
    refreshHeader();
  }

  window.renderTemplates = function renderTemplates() {
    const tabs = document.getElementById('tplTabs');
    const grid = document.getElementById('tplGrid');
    if (!grid) return;
    const current = window.__tplGroup || 'general';
    if (tabs) {
      tabs.innerHTML = '';
      [['general', '通用模板'], ['bio', '生信模板']].forEach(function (pair) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tpl-tab' + (current === pair[0] ? ' active' : '');
        btn.textContent = pair[1];
        btn.addEventListener('click', function () {
          window.__tplGroup = pair[0];
          renderTemplates();
        });
        tabs.appendChild(btn);
      });
    }
    grid.innerHTML = '';
    Object.entries(TEMPLATES).forEach(function (entry) {
      const group = entry[1].group === 'bio' ? 'bio' : 'general';
      if (group !== current) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tpl-btn';
      btn.addEventListener('click', function () { dlTemplate(entry[0]); });
      const icon = document.createElement('span');
      icon.className = 't-icon';
      const parts = String(entry[1].label || '').split(' ');
      icon.textContent = parts[0] || '';
      const name = document.createElement('span');
      name.textContent = parts.slice(1).join(' ');
      btn.appendChild(icon);
      btn.appendChild(name);
      grid.appendChild(btn);
    });
  };

  function fieldInput(id, label, value, step) {
    const wrap = document.createElement('div');
    wrap.className = 'opt-group';
    const lab = document.createElement('label');
    lab.textContent = label;
    const input = document.createElement('input');
    input.type = 'number';
    input.id = id;
    input.value = value;
    input.step = step || '1';
    wrap.appendChild(lab);
    wrap.appendChild(input);
    return wrap;
  }

  function renderColumnMap(key) {
    const box = document.getElementById('colMap');
    if (!box) return;
    const spec = BioData.fieldSpec(key);
    box.innerHTML = '';
    if (!spec || !uploadedData) {
      box.style.display = 'none';
      box.dataset.ready = '0';
      return;
    }
    box.style.display = 'grid';
    const det = BioData.detect(uploadedData);
    const def = BioData.defaults(key, det);
    spec.forEach(function (field) {
      const wrap = document.createElement('div');
      wrap.className = 'opt-group';
      const lab = document.createElement('label');
      lab.textContent = field.label;
      const sel = document.createElement('select');
      sel.id = 'map_' + field.key;
      const blank = document.createElement('option');
      blank.value = '';
      blank.textContent = '自动 / 空';
      sel.appendChild(blank);
      det.columns.forEach(function (col) {
        const op = document.createElement('option');
        op.value = col;
        op.textContent = col;
        sel.appendChild(op);
      });
      if (def.columnMap[field.key]) sel.value = def.columnMap[field.key];
      wrap.appendChild(lab);
      wrap.appendChild(sel);
      box.appendChild(wrap);
    });
    if (key === 'volcano' || key === 'ma') {
      box.appendChild(fieldInput('opt_fcThreshold', '|log2FC| 阈值', def.options.fcThreshold, '0.1'));
      box.appendChild(fieldInput('opt_pThreshold', 'p 阈值', def.options.pThreshold, '0.01'));
    }
    if (key === 'heatmap' || key === 'go_bar' || key === 'go_dot' || key === 'upset' || key === 'expr_line') {
      box.appendChild(fieldInput('opt_topN', key === 'heatmap' || key === 'expr_line' ? '最多基因数' : key === 'upset' ? '最多交集' : '显示条数', def.options.topN, '1'));
    }
    if (key === 'heatmap') {
      const wrap = document.createElement('label');
      wrap.className = 'check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = 'opt_zscore';
      input.checked = false;
      wrap.appendChild(input);
      wrap.appendChild(document.createTextNode('按行 Z-score（默认关闭，避免几乎不变的基因被拉成强烈红蓝）'));
      box.appendChild(wrap);
    }
    if (key === 'gene_venn' || key === 'upset') {
      const sets = BioData.listSets(uploadedData);
      if (sets.length) {
        const picker = document.createElement('div');
        picker.id = 'setPicker';
        picker.className = 'set-picker';
        const hint = document.createElement('div');
        hint.className = 'set-hint';
        hint.textContent = key === 'gene_venn' ? '韦恩图最多画前 3 个已选集合' : '不选则使用全部集合';
        picker.appendChild(hint);
        sets.forEach(function (name, index) {
          const lab = document.createElement('label');
          lab.className = 'check';
          const input = document.createElement('input');
          input.type = 'checkbox';
          input.value = name;
          input.checked = key === 'upset' || index < 3;
          lab.appendChild(input);
          lab.appendChild(document.createTextNode(name));
          picker.appendChild(lab);
        });
        box.appendChild(picker);
      }
    }
    const help = document.createElement('p');
    help.className = 'map-help';
    help.textContent = key === 'pca'
      ? '如果表里已有 PC1/PC2，会直接画散点；如果是基因×样本矩阵，则在浏览器里计算前两个主成分。'
      : '列是按表头自动识别的，可以改。火山图和 MA 图的虚线、热图聚类树、UpSet 集合大小都在本地绘制；PCA、富集条形、韦恩、箱线和表达谱的静态图走 AntV。';
    box.appendChild(help);
    box.dataset.ready = '1';
  }

  window.onChartSelected = function (key) { renderColumnMap(key); };

  window.onDataReady = function () {
    renderSuggestions();
    if (selectedChart && BioData.isBio(selectedChart)) renderColumnMap(selectedChart);
  };

  function renderSuggestions() {
    const row = document.getElementById('suggestRow');
    if (!row) return;
    row.innerHTML = '';
    if (!uploadedData) return;
    const det = BioData.detect(uploadedData);
    const roles = Object.keys(det.roles);
    if (roles.length) {
      const meta = document.createElement('div');
      meta.className = 'suggest-meta';
      meta.textContent = '识别到 ' + roles.map(function (role) { return role + '→' + det.roles[role]; }).join('，');
      row.appendChild(meta);
    }
    det.suggestions.forEach(function (key) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = chartDisplayName(key);
      btn.addEventListener('click', function () {
        const card = document.querySelector('.chart-card[data-chart="' + key + '"]');
        if (card) card.click();
      });
      row.appendChild(btn);
    });
  }

  window.readBioOpts = function readBioOpts() {
    const det = BioData.detect(uploadedData || []);
    const def = BioData.defaults(selectedChart, det);
    const box = document.getElementById('colMap');
    if (!BioData.isBio(selectedChart) || !box || box.dataset.ready !== '1') {
      return Object.assign({ columnMap: def.columnMap, detection: det }, def.options);
    }
    const columnMap = {};
    (BioData.fieldSpec(selectedChart) || []).forEach(function (field) {
      const el = document.getElementById('map_' + field.key);
      columnMap[field.key] = el ? el.value : (def.columnMap[field.key] || '');
    });
    function numOf(id) {
      const el = document.getElementById(id);
      if (!el || el.value === '') return undefined;
      const n = parseFloat(el.value);
      return isFinite(n) ? n : undefined;
    }
    const sets = Array.from(document.querySelectorAll('#setPicker input:checked')).map(function (el) { return el.value; });
    const z = document.getElementById('opt_zscore');
    const opts = {
      detection: det,
      columnMap: columnMap,
      fcThreshold: numOf('opt_fcThreshold'),
      pThreshold: numOf('opt_pThreshold'),
      topN: numOf('opt_topN'),
      zscore: z ? z.checked : undefined,
      sets: sets
    };
    if (opts.fcThreshold == null) opts.fcThreshold = def.options.fcThreshold;
    if (opts.pThreshold == null) opts.pThreshold = def.options.pThreshold;
    if (opts.topN == null) opts.topN = def.options.topN;
    if (opts.zscore == null) opts.zscore = def.options.zscore;
    return opts;
  };

  function setRenderMode(mode, regenerate) {
    window.renderMode = mode === 'interactive' ? 'interactive' : 'static';
    const isStatic = window.renderMode === 'static';
    const left = document.getElementById('modeStatic');
    const right = document.getElementById('modeInteractive');
    if (left) {
      left.classList.toggle('active', isStatic);
      left.setAttribute('aria-pressed', String(isStatic));
    }
    if (right) {
      right.classList.toggle('active', !isStatic);
      right.setAttribute('aria-pressed', String(!isStatic));
    }
    const hint = document.getElementById('modeHint');
    if (hint) {
      hint.textContent = isStatic
        ? '静态图：通用图和一部分生信图走 AntV。火山图、MA 图和热图在本地绘制，带阈值虚线或聚类树。'
        : '交互图用同一份已上传的数据在 ECharts 里悬停、缩放和切换图例。';
    }
    if (regenerate && uploadedData && selectedChart && document.getElementById('chartOutput').classList.contains('show')) {
      generateChart();
    }
  }
  window.setRenderMode = setRenderMode;

  document.getElementById('modeStatic').addEventListener('click', function () { setRenderMode('static', true); });
  document.getElementById('modeInteractive').addEventListener('click', function () { setRenderMode('interactive', true); });

  function hideChartSurfaces() {
    const img = document.getElementById('chartImg');
    const host = document.getElementById('echartsHost');
    const sheet = document.getElementById('sheetHost');
    if (img) img.style.display = 'none';
    const frame = document.getElementById('chartFrame');
    if (frame) frame.classList.remove('with-tree');
    const layout = document.getElementById('heatLayout');
    if (layout) layout.style.display = 'none';
    if (host) {
      host.style.display = 'none';
      if (window.echarts) {
        const inst = echarts.getInstanceByDom(host);
        if (inst) inst.dispose();
      }
    }
    if (sheet) sheet.style.display = 'none';
  }

  function finishImage(url, note) {
    hideChartSurfaces();
    generatedUrl = url;
    const img = document.getElementById('chartImg');
    img.src = url;
    img.style.display = 'block';
    document.getElementById('spinner').style.display = 'none';
    setEngineNote(note);
    toast('图表生成成功', 'ok');
  }

  window.showStaticCanvas = function (prepared, opts) {
    const canvas = CanvasCharts.draw(prepared, opts);
    const note = prepared.canvasKind === 'heatmap'
      ? '静态图 · 表达热图，含行列聚类树'
      : prepared.canvasKind === 'volcano'
        ? '静态图 · 火山图，虚线为 |log2FC| 与 p 阈值'
        : prepared.canvasKind === 'ma'
          ? '静态图 · MA 图，虚线为 y=0 与 |log2FC| 阈值'
          : prepared.canvasKind === 'upset'
            ? '静态图 · UpSet，左侧条为集合大小'
            : '静态图 · 富集气泡图，颜色表示显著性';
    finishImage(canvas.toDataURL('image/png'), note);
  };

  function renderSheet(rows) {
    hideChartSurfaces();
    const sheet = document.getElementById('sheetHost');
    const headers = Object.keys(rows[0] || {});
    const shown = rows.slice(0, 40);
    let html = '<table><thead><tr>' + headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>';
    shown.forEach(function (r) {
      html += '<tr>' + headers.map(function (h) { return '<td>' + esc(r[h]) + '</td>'; }).join('') + '</tr>';
    });
    html += '</tbody></table>';
    sheet.innerHTML = html;
    sheet.style.display = 'block';
    document.getElementById('spinner').style.display = 'none';
    const canvas = document.createElement('canvas');
    canvas.width = 1100;
    canvas.height = 700;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#faf9f5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#141413';
    ctx.font = '14px sans-serif';
    shown.slice(0, 18).forEach(function (r, i) {
      ctx.fillText(headers.map(function (h) { return String(r[h] == null ? '' : r[h]).slice(0, 16); }).join(' | '), 24, 40 + i * 28);
    });
    generatedUrl = canvas.toDataURL('image/png');
    setEngineNote('交互图 · 表格直接预览，PNG 只保留前若干行');
    toast('表格已展开', 'ok');
  }

  window.renderInteractiveChart = async function (key, rows, opts) {
    if (!window.echarts) throw new Error('ECharts 没有加载');
    let option;
    let note = '交互图 · ECharts';
    if (key === 'spreadsheet') {
      window.__lastSummary = { chart: 'spreadsheet', rows: rows.length, columns: Object.keys(rows[0] || {}) };
      renderSheet(rows);
      return;
    }
    if (BioData.isBio(key)) {
      const prepared = BioData.prepare(key, rows, opts);
      if (!prepared || prepared.error) throw new Error((prepared && prepared.error) || '无法准备数据');
      window.__lastSummary = prepared.summary || null;
      window.__lastPrepared = prepared;
      option = key === 'upset' ? EChartsOpts.upsetOption(prepared.spec, opts) : EChartsOpts.fromPrepared(key, prepared, opts);
    } else {
      window.__lastSummary = { chart: key, rows: rows.length, columns: Object.keys(rows[0] || {}) };
      window.__lastPrepared = null;
      if (key === 'word_cloud' && window.__wordCloudFailed) {
        option = EChartsOpts.fromGeneral('bar', rows.map(function (r) { return { category: r.text || r.name, value: r.value }; }), opts);
        note = '交互图 · 词云组件未加载，已改为条形图';
      } else {
        option = EChartsOpts.fromGeneral(key, rows, opts);
      }
    }
    if (!option) throw new Error('没有生成交互图配置');
    hideChartSurfaces();
    const host = document.getElementById('echartsHost');
    host.style.display = 'block';
    host.style.height = Math.max(420, opts.height || 520) + 'px';
    const chart = echarts.init(host, null, { renderer: 'canvas' });
    chart.setOption(option, true);
    chart.resize();
    await new Promise(function (resolve) {
      let done = false;
      const finish = function () {
        if (done) return;
        done = true;
        resolve();
      };
      chart.on('finished', finish);
      setTimeout(finish, 600);
    });
    generatedUrl = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: option.backgroundColor || '#faf9f5' });
    document.getElementById('spinner').style.display = 'none';
    if (key === 'heatmap' && window.__lastPrepared && window.__lastPrepared.spec && window.__lastPrepared.spec.rowTree) {
      const frame = document.getElementById('chartFrame');
      const layout = document.getElementById('heatLayout');
      const spec = window.__lastPrepared.spec;
      frame.classList.add('with-tree');
      layout.style.display = 'block';
      document.getElementById('heatCaption').textContent = spec.clusterLabel || '';
      const grid = chart.getModel().getComponent('grid').coordinateSystem.getRect();
      const col = document.getElementById('colTree');
      const row = document.getElementById('rowTree');
      col.style.left = (host.offsetLeft + grid.x) + 'px';
      col.style.top = (host.offsetTop + grid.y - 52) + 'px';
      col.style.width = grid.width + 'px';
      col.style.height = '48px';
      row.style.left = (host.offsetLeft + grid.x - 96) + 'px';
      row.style.top = (host.offsetTop + grid.y) + 'px';
      row.style.width = '92px';
      row.style.height = grid.height + 'px';
      CanvasCharts.paintDendrogram(col, spec.colTree, 'top');
      CanvasCharts.paintDendrogram(row, spec.rowTree, 'left');
      chart.resize();
      note = '交互图 · ECharts 热图，两侧为聚类树';
    }
    setEngineNote(note);
    toast('交互图已生成', 'ok');
    if (window.__echartResize) window.removeEventListener('resize', window.__echartResize);
    window.__echartResize = function () { if (!chart.isDisposed()) chart.resize(); };
    window.addEventListener('resize', window.__echartResize);
  };

  async function setupAssistant() {
    const card = document.getElementById('aiCard');
    if (!card) return;
    card.hidden = true;
    try {
      const res = await fetch('/api/ai-status');
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.enabled === true) card.hidden = false;
    } catch (e) {
      card.hidden = true;
    }
  }

  function applyAssistantSpec(spec) {
    if (spec.mode) setRenderMode(spec.mode, false);
    selectChart(spec.chartKey);
    if (spec.title) document.getElementById('optTitle').value = spec.title;
    const columnMap = spec.columnMap || {};
    Object.keys(columnMap).forEach(function (key) {
      const el = document.getElementById('map_' + key);
      if (el) el.value = columnMap[key];
    });
    const options = spec.options || {};
    if (options.fcThreshold != null && document.getElementById('opt_fcThreshold')) document.getElementById('opt_fcThreshold').value = options.fcThreshold;
    if (options.pThreshold != null && document.getElementById('opt_pThreshold')) document.getElementById('opt_pThreshold').value = options.pThreshold;
    if (options.topN != null && document.getElementById('opt_topN')) document.getElementById('opt_topN').value = options.topN;
    if (typeof options.zscore === 'boolean' && document.getElementById('opt_zscore')) document.getElementById('opt_zscore').checked = options.zscore;
  }

  async function readAssist(res) {
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) { data = null; }
    const fallback = '助手超时。Vercel Hobby 常常在大约 10 秒切断无服务器函数，这次没有拿到完整结果。请缩短补充说明后重试。';
    if (!res.ok || !data) throw new Error((data && (data.detail || data.error)) || fallback);
    return data;
  }

  async function runAssistant() {
    if (!uploadedData) return toast('请先上传数据', 'err');
    const btn = document.getElementById('aiRun');
    const out = document.getElementById('aiAnalysis');
    const question = document.getElementById('aiQuestion').value.trim();
    btn.disabled = true;
    out.textContent = '正在看列名和数值范围…';
    try {
      const planRes = await fetch('/api/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage: 'plan',
          question: question,
          mode: window.renderMode,
          profile: BioData.profile(uploadedData)
        })
      });
      const plan = await readAssist(planRes);
      if (!plan.arguments) {
        if (plan.enabled === false) document.getElementById('aiCard').hidden = true;
        throw new Error(plan.error || '没有得到绘图方案');
      }
      out.textContent = (plan.reason ? plan.reason + '\n\n' : '') + '正在用站点自己的绘图出图…';
      applyAssistantSpec(plan.arguments);
      const ok = await generateChart();
      if (!ok || !window.__lastSummary) {
        out.textContent = (plan.reason ? plan.reason + '\n\n' : '') + '图没有画出来，所以没有继续写解读。';
        return;
      }
      out.textContent = (plan.reason ? plan.reason + '\n\n' : '') + '正在根据这张图的统计写解读…';
      const analysisRes = await fetch('/api/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage: 'analyze',
          question: question,
          chartKey: plan.arguments.chartKey,
          mode: window.renderMode,
          summary: window.__lastSummary
        })
      });
      const analysis = await readAssist(analysisRes);
      if (!analysis.analysis) throw new Error(analysis.error || '解读失败');
      out.textContent = (plan.reason ? plan.reason + '\n\n' : '') + (analysis.analysis || '');
    } catch (err) {
      out.textContent = err.message || '助手暂时不可用';
      toast(err.message || '助手失败', 'err');
    } finally {
      btn.disabled = false;
    }
  }

  const aiRun = document.getElementById('aiRun');
  if (aiRun) aiRun.addEventListener('click', runAssistant);

  installBio();
  setupAssistant();
})();
