// 由同一份表格（或 BioData.prepare 的结果）生成 ECharts option。不依赖 echarts 本身。
(function (root, factory) {
  const api = typeof module === 'object' && module.exports
    ? factory(require('./general-shape'), require('./bio-data'))
    : factory(root.GeneralShape, root.BioData);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EChartsOpts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (GeneralShape, BioData) {
  const PALETTE = ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#CC79A7', '#56B4E9', '#882255', '#117733'];
  const SIG_COLOR = { '上调': '#E64B35', '下调': '#4DBBD5', '不显著': '#B0AEA5' };

  function themeOf(opts) {
    const dark = opts && opts.theme === 'dark';
    return {
      dark: dark,
      text: dark ? '#f3f1ea' : '#141413',
      muted: dark ? '#b0aea5' : '#6e6c64',
      split: dark ? '#3a3a36' : '#e4e1d6',
      bg: dark ? '#171716' : '#faf9f5'
    };
  }

  function base(opts, extra) {
    const t = themeOf(opts);
    const option = {
      backgroundColor: t.bg,
      color: PALETTE,
      textStyle: { color: t.text, fontFamily: 'Lora, Georgia, serif' },
      title: {
        text: (opts && opts.title) || '',
        left: 'center',
        top: 8,
        textStyle: { color: t.text, fontFamily: 'Poppins, sans-serif', fontSize: 16, fontWeight: 600 }
      },
      tooltip: { trigger: 'item' },
      legend: { type: 'scroll', bottom: 4, textStyle: { color: t.muted } },
      grid: { left: 56, right: 24, top: 54, bottom: 64, containLabel: true }
    };
    return Object.assign(option, extra || {});
  }

  function zoom() {
    return [{ type: 'inside' }, { type: 'slider', height: 16, bottom: 28 }];
  }

  function pick(row, keys) {
    for (let i = 0; i < keys.length; i++) {
      if (row[keys[i]] != null && row[keys[i]] !== '') return row[keys[i]];
    }
    return undefined;
  }

  function rowsOf(shaped, rows) {
    if (shaped && Array.isArray(shaped.data)) return shaped.data;
    return rows || [];
  }

  function quartiles(values) {
    const sorted = values.filter(function (v) { return typeof v === 'number' && isFinite(v); }).sort(function (a, b) { return a - b; });
    if (!sorted.length) return null;
    function q(p) {
      const i = (sorted.length - 1) * p;
      const lo = Math.floor(i);
      const hi = Math.ceil(i);
      if (lo === hi) return sorted[lo];
      return sorted[lo] * (hi - i) + sorted[hi] * (i - lo);
    }
    const q1 = q(0.25);
    const med = q(0.5);
    const q3 = q(0.75);
    const iqr = q3 - q1;
    const lowFence = q1 - 1.5 * iqr;
    const highFence = q3 + 1.5 * iqr;
    const inliers = sorted.filter(function (v) { return v >= lowFence && v <= highFence; });
    return {
      box: [inliers[0], q1, med, q3, inliers[inliers.length - 1]],
      outliers: sorted.filter(function (v) { return v < lowFence || v > highFence; })
    };
  }

  function histogramBins(values) {
    const nums = values.filter(function (v) { return typeof v === 'number' && isFinite(v); });
    if (!nums.length) return { labels: [], counts: [] };
    const min = Math.min.apply(null, nums);
    const max = Math.max.apply(null, nums);
    const k = Math.max(5, Math.min(30, Math.ceil(Math.log2(nums.length) + 1)));
    const width = (max - min) || 1;
    const step = width / k;
    const counts = Array(k).fill(0);
    nums.forEach(function (v) {
      let i = Math.floor((v - min) / step);
      if (i >= k) i = k - 1;
      if (i < 0) i = 0;
      counts[i]++;
    });
    const labels = counts.map(function (_, i) {
      const a = min + i * step;
      return (Math.round(a * 100) / 100) + '';
    });
    return { labels: labels, counts: counts };
  }

  function scatterByGroup(points, xName, yName) {
    const groups = [];
    const map = new Map();
    points.forEach(function (p) {
      const g = p.group || '全部';
      if (!map.has(g)) { map.set(g, []); groups.push(g); }
      map.get(g).push(p);
    });
    return {
      legend: { data: groups },
      series: groups.map(function (g) {
        return {
          name: g,
          type: 'scatter',
          data: map.get(g).map(function (p) {
            return { value: [p.x, p.y], label: p.label || '', group: g };
          }),
          itemStyle: SIG_COLOR[g] ? { color: SIG_COLOR[g] } : undefined,
          emphasis: { focus: 'series' }
        };
      }),
      tooltip: {
        trigger: 'item',
        formatter: function (p) {
          const d = p.data || {};
          const v = d.value || [];
          return (d.label ? d.label + '<br/>' : '') + xName + ': ' + v[0] + '<br/>' + yName + ': ' + v[1] + '<br/>' + (d.group || '');
        }
      }
    };
  }

  function fromPrepared(key, prepared, opts) {
    const t = themeOf(opts);
    const spec = prepared.spec || {};
    if (key === 'volcano' || key === 'ma' || key === 'pca') {
      const packed = scatterByGroup(spec.points || [], spec.xName || (key === 'pca' ? 'PC1' : 'x'), spec.yName || (key === 'pca' ? 'PC2' : 'y'));
      const option = base(opts, {
        tooltip: packed.tooltip,
        legend: Object.assign({ data: packed.legend.data }, base(opts).legend),
        xAxis: { type: 'value', name: key === 'pca' ? 'PC1' : spec.xName, nameLocation: 'middle', nameGap: 28, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        yAxis: { type: 'value', name: key === 'pca' ? 'PC2' : spec.yName, nameLocation: 'middle', nameGap: 40, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        dataZoom: zoom(),
        series: packed.series
      });
      const named = new Set(spec.labels || []);
      option.series.forEach(function (series) {
        if (series.type !== 'scatter') return;
        series.label = {
          show: true,
          fontSize: 10,
          color: t.text,
          formatter: function (p) {
            const name = p.data && p.data.label;
            return name && named.has(name) ? name : '';
          }
        };
      });
      if (option.series[0] && spec.guides) {
        const lines = [];
        (spec.guides.x || []).forEach(function (v) { lines.push({ xAxis: v }); });
        (spec.guides.y || []).forEach(function (v) { lines.push({ yAxis: v }); });
        option.series[0].markLine = {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', color: t.muted },
          data: lines
        };
      }
      if (key === 'pca' && spec.varExp) {
        option.title.subtext = 'PC1 ' + Math.round(spec.varExp[0] * 1000) / 10 + '% · PC2 ' + Math.round(spec.varExp[1] * 1000) / 10 + '%' + (spec.computed ? '（由表达矩阵计算）' : '');
        option.title.subtextStyle = { color: t.muted, fontSize: 12 };
      }
      return option;
    }
    if (key === 'heatmap') {
      const data = [];
      spec.matrix.forEach(function (row, gi) {
        row.forEach(function (v, si) { if (v != null) data.push([si, gi, Math.round(v * 1000) / 1000]); });
      });
      return base(opts, {
        tooltip: { position: 'top', formatter: function (p) { return spec.genes[p.data[1]] + '<br/>' + spec.samples[p.data[0]] + ': ' + p.data[2]; } },
        grid: { left: 160, right: 70, top: 86, bottom: 70 },
        xAxis: { type: 'category', data: spec.samples, axisLabel: { color: t.muted, rotate: spec.samples.length > 6 ? 40 : 0 } },
        yAxis: { type: 'category', data: spec.genes, inverse: true, axisLabel: { color: t.muted, width: 90, overflow: 'truncate' } },
        visualMap: {
          min: spec.zscore ? -2.5 : spec.min,
          max: spec.zscore ? 2.5 : spec.max,
          calculable: true,
          orient: 'vertical',
          right: 0,
          top: 'middle',
          inRange: { color: (spec.zscore || (spec.min < 0 && spec.max > 0)) ? ['#3C5488', '#f7f6f2', '#E64B35'] : ['#f7f6f2', '#E64B35'] },
          textStyle: { color: t.muted }
        },
        dataZoom: [{ type: 'inside', yAxisIndex: 0 }, { type: 'inside', xAxisIndex: 0 }],
        series: [{ type: 'heatmap', data: data, progressive: 2000, emphasis: { itemStyle: { shadowBlur: 6 } } }]
      });
    }
    if (key === 'expr_line') {
      return base(opts, {
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: spec.samples, axisLabel: { color: t.muted, rotate: 30 } },
        yAxis: { type: 'value', name: '表达量', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        dataZoom: zoom(),
        series: (spec.series || []).map(function (s) { return { name: s.name, type: 'line', data: s.data, showSymbol: true, connectNulls: false }; })
      });
    }
    if (key === 'expr_box') {
      return boxOption(opts, spec.groups || []);
    }
    if (key === 'go_bar' || key === 'go_dot') {
      const items = (spec.items || []).slice().reverse();
      if (key === 'go_bar') {
        return base(opts, {
          grid: { left: 12, right: 24, top: 54, bottom: 48, containLabel: true },
          tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
          xAxis: { type: 'value', name: '-log10(p)', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
          yAxis: { type: 'category', data: items.map(function (d) { return d.term; }), axisLabel: { color: t.muted, width: 180, overflow: 'truncate' } },
          series: [{ type: 'bar', data: items.map(function (d) { return { value: Math.round(d.score * 1000) / 1000, itemStyle: { color: d.category === 'KEGG' ? '#4C78A8' : '#E64B35' } }; }), name: '-log10(p)' }]
        });
      }
      const useRatio = spec.xName === 'GeneRatio';
      return base(opts, {
        grid: { left: 12, right: 24, top: 54, bottom: 48, containLabel: true },
        tooltip: {
          formatter: function (p) {
            const d = items[p.dataIndex] || {};
            return d.term + '<br/>' + spec.xName + ': ' + p.value[0] + '<br/>count: ' + d.count + (d.p != null ? '<br/>p: ' + d.p : '');
          }
        },
        xAxis: { type: 'value', name: spec.xName, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        yAxis: { type: 'category', data: items.map(function (d) { return d.term; }), axisLabel: { color: t.muted, width: 180, overflow: 'truncate' } },
        series: [{
          type: 'scatter',
          data: items.map(function (d) { return [useRatio ? d.ratio : d.score, d.term]; }),
          symbolSize: function (val, p) {
            const d = items[p.dataIndex] || { count: 1 };
            return 10 + Math.sqrt(Math.max(d.count, 1)) * 4;
          },
          itemStyle: {
            color: function (p) {
              const d = items[p.dataIndex] || { score: 0 };
              const scores = items.map(function (it) { return it.score || 0; });
              const sMin = Math.min.apply(null, scores);
              const sMax = Math.max.apply(null, scores);
              const tt = (d.score - sMin) / ((sMax - sMin) || 1);
              const mix = [76, 120, 168].map(function (c, i) { return Math.round(c + ([230, 75, 53][i] - c) * tt); });
              return 'rgb(' + mix.join(',') + ')';
            }
          }
        }]
      });
    }
    if (key === 'gene_venn') {
      const regions = spec.regions || [];
      const framed = base(opts, {
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'value', axisLabel: { color: t.muted } },
        yAxis: { type: 'category', data: regions.map(function (d) { return d.sets.join(' ∩ '); }), axisLabel: { color: t.muted } },
        series: [{ type: 'bar', data: regions.map(function (d) { return d.value; }), name: '基因数' }]
      });
      framed.title.subtext = '交互模式画出各集合与交集的基因数';
      framed.title.subtextStyle = { color: t.muted, fontSize: 12 };
      return framed;
    }
    if (key === 'upset') return null;
    return fromGeneral(key, (prepared.antvFields && prepared.antvFields.data) || [], opts);
  }

  function boxOption(opts, groups) {
    const t = themeOf(opts);
    const names = groups.map(function (g) { return g.name; });
    const boxes = [];
    const outliers = [];
    groups.forEach(function (g, gi) {
      const q = quartiles(g.values);
      boxes.push(q ? q.box : [0, 0, 0, 0, 0]);
      (q ? q.outliers : []).forEach(function (v) { outliers.push([gi, v]); });
    });
    return base(opts, {
      tooltip: { trigger: 'item' },
      xAxis: { type: 'category', data: names, axisLabel: { color: t.muted, rotate: names.length > 6 ? 30 : 0 } },
      yAxis: { type: 'value', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
      dataZoom: zoom(),
      series: [
        { name: '箱线', type: 'boxplot', data: boxes },
        { name: '离群点', type: 'scatter', data: outliers, itemStyle: { color: '#E64B35' } }
      ]
    });
  }

  function fromGeneral(key, rows, opts) {
    const shaped = GeneralShape.shape(key, rows, opts);
    const t = themeOf(opts);
    const data = rowsOf(shaped, rows);

    if (key === 'line' || key === 'area') {
      const groups = new Map();
      data.forEach(function (r) {
        const g = pick(r, ['group', 'series']) || '系列';
        const x = pick(r, ['time', 'category', 'name', 'x']);
        const y = pick(r, ['value', 'y']);
        if (x == null || y == null) return;
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push([x, y]);
      });
      const xs = [];
      data.forEach(function (r) {
        const x = pick(r, ['time', 'category', 'name', 'x']);
        if (x != null && xs.indexOf(x) === -1) xs.push(x);
      });
      return base(opts, {
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: xs, axisLabel: { color: t.muted } },
        yAxis: { type: 'value', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        dataZoom: zoom(),
        series: Array.from(groups.entries()).map(function (entry) {
          const byX = new Map(entry[1]);
          return { name: entry[0], type: 'line', areaStyle: key === 'area' ? { opacity: 0.25 } : undefined, data: xs.map(function (x) { return byX.has(x) ? byX.get(x) : null; }) };
        })
      });
    }

    if (key === 'bar' || key === 'column') {
      const grouped = data.some(function (r) { return r.group != null && r.group !== ''; });
      const cats = [];
      data.forEach(function (r) {
        const c = pick(r, ['category', 'name', 'time']);
        if (c != null && cats.indexOf(c) === -1) cats.push(c);
      });
      const horizontal = key === 'bar';
      if (!grouped) {
        const series = {
          type: 'bar',
          data: cats.map(function (c) {
            const row = data.find(function (r) { return pick(r, ['category', 'name', 'time']) === c; });
            return row ? pick(row, ['value', 'y']) : null;
          })
        };
        return base(opts, horizontal
          ? { tooltip: { trigger: 'axis' }, xAxis: { type: 'value', axisLabel: { color: t.muted } }, yAxis: { type: 'category', data: cats, axisLabel: { color: t.muted } }, series: [series] }
          : { tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: cats, axisLabel: { color: t.muted } }, yAxis: { type: 'value', axisLabel: { color: t.muted } }, dataZoom: zoom(), series: [series] });
      }
      const gnames = [];
      data.forEach(function (r) { if (gnames.indexOf(r.group) === -1) gnames.push(r.group); });
      const series = gnames.map(function (g) {
        return {
          name: g,
          type: 'bar',
          data: cats.map(function (c) {
            const row = data.find(function (r) { return pick(r, ['category', 'name', 'time']) === c && r.group === g; });
            return row ? pick(row, ['value', 'y']) : null;
          })
        };
      });
      return base(opts, horizontal
        ? { tooltip: { trigger: 'axis' }, legend: base(opts).legend, xAxis: { type: 'value', axisLabel: { color: t.muted } }, yAxis: { type: 'category', data: cats, axisLabel: { color: t.muted } }, series: series }
        : { tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: cats, axisLabel: { color: t.muted } }, yAxis: { type: 'value', axisLabel: { color: t.muted } }, dataZoom: zoom(), series: series });
    }

    if (key === 'pie') {
      return base(opts, {
        tooltip: { trigger: 'item' },
        series: [{
          type: 'pie',
          radius: ['38%', '68%'],
          data: data.map(function (r) { return { name: pick(r, ['category', 'name']), value: pick(r, ['value']) }; })
        }]
      });
    }

    if (key === 'scatter') {
      const points = data.map(function (r) {
        return { x: pick(r, ['x']), y: pick(r, ['y']), group: r.group || '全部', label: pick(r, ['label', 'name', 'gene']) || '' };
      }).filter(function (p) { return typeof p.x === 'number' && typeof p.y === 'number'; });
      const packed = scatterByGroup(points, 'x', 'y');
      return base(opts, {
        tooltip: packed.tooltip,
        xAxis: { type: 'value', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        yAxis: { type: 'value', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        dataZoom: zoom(),
        series: packed.series
      });
    }

    if (key === 'dual_axes') {
      const series = (shaped.series || []).map(function (s, i) {
        return { name: s.axisYTitle || ('系列' + (i + 1)), type: s.type === 'column' ? 'bar' : 'line', yAxisIndex: i, data: s.data };
      });
      return base(opts, {
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: shaped.categories || [], axisLabel: { color: t.muted } },
        yAxis: (shaped.series || []).map(function (s, i) {
          return { type: 'value', name: s.axisYTitle, position: i ? 'right' : 'left', axisLabel: { color: t.muted }, splitLine: { show: i === 0, lineStyle: { color: t.split } } };
        }),
        series: series
      });
    }

    if (key === 'histogram') {
      const bins = histogramBins(shaped.data || []);
      return base(opts, {
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: bins.labels, name: '区间起点', axisLabel: { color: t.muted, rotate: 40 } },
        yAxis: { type: 'value', name: '频数', axisLabel: { color: t.muted } },
        series: [{ type: 'bar', data: bins.counts, name: '频数', barCategoryGap: '10%' }]
      });
    }

    if (key === 'radar') {
      const names = [];
      const groups = new Map();
      data.forEach(function (r) {
        const name = pick(r, ['dimension', 'name', 'category']);
        const g = r.group || '系列';
        if (name != null && names.indexOf(name) === -1) names.push(name);
        if (!groups.has(g)) groups.set(g, new Map());
        groups.get(g).set(name, pick(r, ['value']));
      });
      const max = Math.max.apply(null, data.map(function (r) { return Number(pick(r, ['value'])) || 0; }).concat([1]));
      return base(opts, {
        radar: { indicator: names.map(function (n) { return { name: n, max: Math.ceil(max * 1.1) }; }), axisName: { color: t.muted } },
        series: [{ type: 'radar', data: Array.from(groups.entries()).map(function (e) { return { name: e[0], value: names.map(function (n) { return e[1].get(n) || 0; }) }; }) }]
      });
    }

    if (key === 'boxplot' || key === 'violin') {
      const groups = new Map();
      data.forEach(function (r) {
        const c = pick(r, ['category', 'group', 'name']);
        const v = pick(r, ['value', 'y']);
        if (c == null || typeof v !== 'number') return;
        if (!groups.has(c)) groups.set(c, []);
        groups.get(c).push(v);
      });
      const list = Array.from(groups.entries()).map(function (e) { return { name: e[0], values: e[1] }; });
      const option = boxOption(opts, list);
      if (key === 'violin') {
        option.title.subtext = '交互模式用箱线与抖动点近似小提琴图';
        option.title.subtextStyle = { color: t.muted, fontSize: 12 };
        const jitter = [];
        list.forEach(function (g, gi) {
          g.values.slice(0, 80).forEach(function (v, i) {
            jitter.push([gi + ((i % 5) - 2) * 0.04, v]);
          });
        });
        option.series.push({ name: '分布', type: 'scatter', data: jitter, symbolSize: 6, itemStyle: { opacity: 0.45 } });
      }
      return option;
    }

    if (key === 'funnel') {
      return base(opts, {
        series: [{
          type: 'funnel',
          left: '10%',
          width: '80%',
          sort: 'descending',
          data: data.map(function (r) { return { name: pick(r, ['category', 'stage', 'name']), value: pick(r, ['value']) }; })
        }]
      });
    }

    if (key === 'treemap') {
      return base(opts, { series: [{ type: 'treemap', data: shaped.data, roam: false, breadcrumb: { show: true } }] });
    }

    if (key === 'sankey') {
      const names = new Set();
      const links = data.map(function (r) {
        names.add(r.source); names.add(r.target);
        return { source: r.source, target: r.target, value: r.value };
      });
      return base(opts, {
        series: [{ type: 'sankey', data: Array.from(names).map(function (n) { return { name: n }; }), links: links, emphasis: { focus: 'adjacency' }, lineStyle: { color: 'gradient' } }]
      });
    }

    if (key === 'word_cloud') {
      const wc = data.map(function (r) { return { name: pick(r, ['text', 'name', 'word']), value: pick(r, ['value']) }; });
      return base(opts, { series: [{ type: 'wordCloud', shape: 'circle', data: wc, textStyle: { fontFamily: 'Poppins, sans-serif' } }] });
    }

    if (key === 'liquid') {
      const percent = shaped.percent || 0;
      return base(opts, {
        series: [{ type: 'gauge', min: 0, max: 1, progress: { show: true }, detail: { formatter: function (v) { return Math.round(v * 100) + '%'; }, color: t.text }, data: [{ value: percent, name: '占比' }] }]
      });
    }

    if (key === 'network_graph' || key === 'flow_diagram') {
      const graph = shaped.data && shaped.data.nodes ? shaped.data : { nodes: [], edges: [] };
      return base(opts, {
        series: [{
          type: 'graph',
          layout: 'force',
          roam: true,
          label: { show: true, color: t.text },
          force: { repulsion: 180 },
          data: (graph.nodes || []).map(function (n) { return { name: n.name, symbolSize: 36 }; }),
          links: (graph.edges || []).map(function (e) { return { source: e.source, target: e.target, value: e.name }; })
        }]
      });
    }

    if (key === 'fishbone' || key === 'mind_map' || key === 'organization_chart') {
      return base(opts, {
        title: Object.assign(base(opts).title, { subtext: '交互模式以可缩放的树图展示', subtextStyle: { color: t.muted, fontSize: 12 } }),
        series: [{ type: 'tree', data: [shaped.data], roam: true, top: 60, bottom: 20, symbolSize: 10, label: { color: t.text, position: 'left' }, leaves: { label: { position: 'right' } }, expandAndCollapse: true }]
      });
    }

    if (key === 'venn') {
      const regions = (shaped.data || []).map(function (r) {
        const sets = Array.isArray(r.sets) ? r.sets : String(r.sets || r.label || '').split(/[,;|]/);
        return { name: sets.join(' ∩ ') || r.label, value: r.value };
      });
      return base(opts, {
        title: Object.assign(base(opts).title, { subtext: '交互模式以交集大小条形图展示', subtextStyle: { color: t.muted, fontSize: 12 } }),
        xAxis: { type: 'value', axisLabel: { color: t.muted } },
        yAxis: { type: 'category', data: regions.map(function (r) { return r.name; }), axisLabel: { color: t.muted } },
        series: [{ type: 'bar', data: regions.map(function (r) { return r.value; }), name: '大小' }]
      });
    }

    if (key === 'district_map' || key === 'pin_map' || key === 'path_map') {
      let cats = [];
      let vals = [];
      if (key === 'district_map') {
        const subs = (shaped.data && shaped.data.subdistricts) || [];
        cats = subs.map(function (d) { return d.name; });
        vals = subs.map(function (d) { return d.dataValue; });
      } else if (key === 'pin_map') {
        cats = shaped.data || [];
        vals = cats.map(function () { return 1; });
      } else {
        const stops = (shaped.data && shaped.data[0] && shaped.data[0].data) || [];
        cats = stops;
        vals = stops.map(function (_, i) { return i + 1; });
      }
      return base(opts, {
        title: Object.assign(base(opts).title, { subtext: '交互模式未加载地理底图，这里比较的是表中的数值', subtextStyle: { color: t.muted, fontSize: 12 } }),
        xAxis: { type: 'category', data: cats, axisLabel: { color: t.muted, rotate: 30 } },
        yAxis: { type: 'value', axisLabel: { color: t.muted } },
        series: [{ type: 'bar', data: vals, name: key === 'path_map' ? '顺序' : '数值' }]
      });
    }

    if (BioData && BioData.isBio(key)) {
      const prepared = BioData.prepare(key, rows, opts);
      if (prepared && !prepared.error) return fromPrepared(key, prepared, opts);
    }
    return base(opts, { graphic: { type: 'text', left: 'center', top: 'middle', style: { text: '该类型暂无交互图', fill: t.muted, font: '16px sans-serif' } } });
  }

  function upsetOption(spec, opts) {
    const t = themeOf(opts);
    const cols = spec.columns || [];
    const sets = spec.sets || [];
    const barData = cols.map(function (c) { return c.count; });
    const dots = [];
    cols.forEach(function (c, ci) {
      c.flags.forEach(function (on, si) { if (on) dots.push([ci, sets.length - 1 - si, 1]); });
    });
    return base(opts, {
      tooltip: { trigger: 'item' },
      grid: [
        { left: 120, right: 24, top: 48, height: '38%' },
        { left: 120, right: 24, top: '58%', height: '32%' }
      ],
      xAxis: [
        { type: 'category', data: cols.map(function (_, i) { return String(i + 1); }), gridIndex: 0, axisLabel: { show: false } },
        { type: 'category', data: cols.map(function (_, i) { return String(i + 1); }), gridIndex: 1, axisLabel: { color: t.muted } }
      ],
      yAxis: [
        { type: 'value', gridIndex: 0, name: '交集基因数', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.split } } },
        { type: 'category', gridIndex: 1, data: sets.slice().reverse(), axisLabel: { color: t.muted } }
      ],
      series: [
        { type: 'bar', xAxisIndex: 0, yAxisIndex: 0, data: barData, name: '交集大小', itemStyle: { color: '#d97757' } },
        { type: 'scatter', xAxisIndex: 1, yAxisIndex: 1, data: dots, symbolSize: 14, name: '成员', itemStyle: { color: '#141413' } }
      ]
    });
  }

  return { fromGeneral: fromGeneral, fromPrepared: fromPrepared, upsetOption: upsetOption, quartiles: quartiles };
});
