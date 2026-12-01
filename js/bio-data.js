// 生信表格识别、图数据准备与摘要。浏览器与 Node 测试共用。
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BioData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const BIO_KEYS = ['volcano', 'ma', 'heatmap', 'pca', 'gene_venn', 'upset', 'go_bar', 'go_dot', 'expr_box', 'expr_line'];

  const ROLE_ALIASES = [
    ['log2fc', ['log2foldchange', 'log2fc', 'logfc', 'lfc', 'log2倍数']],
    ['neglogp', ['neglog10padj', 'neglog10pvalue', 'neglog10p', 'minuslog10p', '负对数p']],
    ['padj', ['padj', 'adjpvalue', 'fdr', 'qvalue', 'padjust', 'qval', '校正p']],
    ['pvalue', ['pvalue', 'pval', 'p值']],
    ['basemean', ['basemean', 'aveexpr', 'logcpm', 'log10basemean', '平均表达']],
    ['pc1', ['pc1', '主成分1']],
    ['pc2', ['pc2', '主成分2']],
    ['generatio', ['generatio', 'richfactor', '基因比例']],
    ['count', ['genecount', 'count', 'hits', '基因数']],
    ['gene', ['geneid', 'genesymbol', 'genename', 'gene', 'symbol', '基因']],
    ['sample', ['sampleid', 'samplename', 'sample', '样本']],
    ['group', ['condition', 'treatment', 'group', 'cluster', '分组', '组别']],
    ['set', ['geneset', 'set', '基因集', '集合']],
    ['term', ['description', 'pathway', 'term', 'goterm', '通路', '条目']],
    ['category', ['ontology', 'category', 'database', '类别']],
    ['value', ['expression', 'tpm', 'fpkm', 'cpm', 'abundance', '表达量']]
  ];

  const FIELD_SPEC = {
    volcano: [
      { key: 'x', label: 'log2FC 列', role: 'log2fc' },
      { key: 'y', label: 'p / padj 列', role: 'padj' },
      { key: 'label', label: '基因列', role: 'gene' }
    ],
    ma: [
      { key: 'x', label: '均值表达列', role: 'basemean' },
      { key: 'y', label: 'log2FC 列', role: 'log2fc' },
      { key: 'p', label: 'p / padj 列', role: 'padj' },
      { key: 'label', label: '基因列', role: 'gene' }
    ],
    heatmap: [
      { key: 'label', label: '基因列', role: 'gene' }
    ],
    pca: [
      { key: 'x', label: 'PC1 列（可空）', role: 'pc1' },
      { key: 'y', label: 'PC2 列（可空）', role: 'pc2' },
      { key: 'group', label: '分组列', role: 'group' },
      { key: 'label', label: '样本名列', role: 'sample' }
    ],
    gene_venn: [
      { key: 'label', label: '基因列', role: 'gene' },
      { key: 'set', label: '集合列', role: 'set' }
    ],
    upset: [
      { key: 'label', label: '基因列', role: 'gene' },
      { key: 'set', label: '集合列', role: 'set' }
    ],
    go_bar: [
      { key: 'term', label: '通路 / 条目', role: 'term' },
      { key: 'y', label: 'p / padj', role: 'padj' },
      { key: 'count', label: '基因数', role: 'count' },
      { key: 'category', label: '类别', role: 'category' }
    ],
    go_dot: [
      { key: 'term', label: '通路 / 条目', role: 'term' },
      { key: 'y', label: 'p / padj', role: 'padj' },
      { key: 'generatio', label: 'GeneRatio', role: 'generatio' },
      { key: 'count', label: '基因数', role: 'count' },
      { key: 'category', label: '类别', role: 'category' }
    ],
    expr_box: [
      { key: 'value', label: '表达量（长表）', role: 'value' },
      { key: 'category', label: '分组（长表）', role: 'group' },
      { key: 'label', label: '基因列（宽表）', role: 'gene' }
    ],
    expr_line: [
      { key: 'label', label: '基因列', role: 'gene' },
      { key: 'sample', label: '样本列（长表）', role: 'sample' },
      { key: 'value', label: '表达量（长表）', role: 'value' }
    ]
  };

  const DEFAULT_TITLES = {
    volcano: '差异表达火山图',
    ma: 'MA 图',
    heatmap: '表达热图',
    pca: 'PCA',
    gene_venn: '基因集韦恩图',
    upset: '基因集 UpSet',
    go_bar: '富集分析条形图',
    go_dot: '富集分析气泡图',
    expr_box: '表达量分布',
    expr_line: '表达谱'
  };

  const TOOL_MAP = {
    volcano: 'generate_scatter_chart',
    ma: 'generate_scatter_chart',
    pca: 'generate_scatter_chart',
    go_bar: 'generate_bar_chart',
    gene_venn: 'generate_venn_chart',
    expr_box: 'generate_boxplot_chart',
    expr_line: 'generate_line_chart'
  };

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
  }

  function scoreHeader(header, alias) {
    const n = norm(header);
    const a = norm(alias);
    if (!n || !a) return 0;
    if (n === a) return 100;
    if (a.length >= 4 && n.includes(a)) return 60;
    return 0;
  }

  function num(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v.trim())) return parseFloat(v);
    return null;
  }

  function parseRatio(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.includes('/')) {
      const parts = v.split('/').map(function (x) { return parseFloat(x); });
      if (parts.length === 2 && parts[1]) return parts[0] / parts[1];
    }
    return num(v);
  }

  function isMostlyNumeric(rows, header) {
    let n = 0;
    let t = 0;
    const sample = rows.length > 80 ? rows.slice(0, 80) : rows;
    for (let i = 0; i < sample.length; i++) {
      const v = sample[i][header];
      if (v == null || v === '') continue;
      t++;
      if (typeof v === 'number' || num(v) != null) n++;
    }
    return t > 0 && n / t >= 0.8;
  }

  function isBinaryCol(rows, header) {
    const sample = rows.length > 80 ? rows.slice(0, 80) : rows;
    let t = 0;
    for (let i = 0; i < sample.length; i++) {
      const v = sample[i][header];
      if (v == null || v === '') continue;
      t++;
      if (!(v === 0 || v === 1 || v === '0' || v === '1')) return false;
    }
    return t > 0;
  }

  function unique(list) {
    const out = [];
    const seen = new Set();
    list.forEach(function (item) {
      if (!seen.has(item)) { seen.add(item); out.push(item); }
    });
    return out;
  }

  function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce(function (s, v) { return s + v; }, 0) / arr.length;
  }

  function variance(arr) {
    if (arr.length < 2) return 0;
    const m = mean(arr);
    return arr.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (arr.length - 1);
  }

  function round(v, d) {
    const p = Math.pow(10, d);
    return Math.round(v * p) / p;
  }

  function detect(rows) {
    if (!Array.isArray(rows) || !rows.length || !rows[0]) {
      return { columns: [], roles: {}, suggestions: [], shape: 'empty', numericCols: [], binaryCols: [], idCol: null, rowCount: 0 };
    }
    const columns = Object.keys(rows[0]);
    const roles = {};
    const used = new Set();
    ROLE_ALIASES.forEach(function (pair) {
      const role = pair[0];
      const aliases = pair[1];
      let best = null;
      let bestScore = 0;
      columns.forEach(function (header) {
        if (used.has(header)) return;
        aliases.forEach(function (alias) {
          const s = scoreHeader(header, alias);
          if (s > bestScore) { bestScore = s; best = header; }
        });
      });
      if (best && bestScore >= 60) {
        roles[role] = best;
        used.add(best);
      }
    });

    const numericCols = columns.filter(function (h) { return isMostlyNumeric(rows, h); });
    const binaryCols = columns.filter(function (h) { return isBinaryCol(rows, h) && !used.has(h); });
    const idCol = columns.find(function (h) { return numericCols.indexOf(h) === -1; }) || columns[0];
    const matrix = numericCols.length >= 4 && columns.length - numericCols.length <= 2 && !roles.log2fc && !roles.term && !roles.pc1;

    const suggestions = [];
    if (roles.log2fc && (roles.padj || roles.pvalue || roles.neglogp)) suggestions.push('volcano');
    if (roles.log2fc && roles.basemean) suggestions.push('ma');
    if (roles.pc1 && roles.pc2) suggestions.push('pca');
    if (matrix) suggestions.push('heatmap', 'pca', 'expr_box', 'expr_line');
    if (roles.term && (roles.padj || roles.pvalue || roles.count || roles.generatio)) suggestions.push('go_bar', 'go_dot');
    if ((roles.gene && roles.set) || binaryCols.length >= 2) suggestions.push('gene_venn', 'upset');

    return {
      columns: columns,
      roles: roles,
      suggestions: unique(suggestions),
      shape: matrix ? 'matrix' : 'table',
      numericCols: numericCols,
      binaryCols: binaryCols,
      idCol: idCol,
      rowCount: rows.length
    };
  }

  function fieldSpec(key) { return FIELD_SPEC[key] || null; }
  function isBio(key) { return BIO_KEYS.indexOf(key) !== -1; }
  function defaultTitle(key) { return DEFAULT_TITLES[key] || ''; }

  function defaults(key, detection) {
    const det = detection || { roles: {}, columns: [] };
    const columnMap = {};
    (FIELD_SPEC[key] || []).forEach(function (field) {
      if (det.roles[field.role]) columnMap[field.key] = det.roles[field.role];
    });
    if (key === 'volcano' || key === 'go_bar' || key === 'go_dot') {
      columnMap.y = det.roles.neglogp || det.roles.padj || det.roles.pvalue || columnMap.y;
    }
    if (key === 'ma') {
      columnMap.x = det.roles.basemean || columnMap.x;
      columnMap.y = det.roles.log2fc || columnMap.y;
      columnMap.p = det.roles.neglogp || det.roles.padj || det.roles.pvalue || columnMap.p;
    }
    const topN = key === 'heatmap' ? 40 : key === 'expr_line' ? 8 : key === 'upset' ? 12 : 15;
    const options = { fcThreshold: 1, pThreshold: 0.05, topN: topN, zscore: false };
    if (key === 'gene_venn' || key === 'upset') {
      const mem = collectMembership([], det, columnMap, null);
      options.sets = key === 'gene_venn' ? mem.sets.slice(0, 3) : mem.sets.slice();
    }
    return { columnMap: columnMap, options: options };
  }

  function nameLooksLog(name) {
    const n = norm(name);
    return n.includes('log2') || n.includes('log10') || n.includes('logcpm') || n.indexOf('log') === 0;
  }

  function negLogColumn(name) {
    const n = norm(name);
    return n.includes('neglog') || n.includes('minuslog') || n.includes('负对数');
  }

  function groupByFc(fc, p, fcT, pT) {
    if (p != null && !(p < pT)) return '不显著';
    if (p == null && Math.abs(fc) < fcT) return '不显著';
    if (fc >= fcT) return '上调';
    if (fc <= -fcT) return '下调';
    return '不显著';
  }

  function topLabels(points, group) {
    const list = points.filter(function (p) { return p.group === group && p.label; });
    if (group === '下调') list.sort(function (a, b) { return a.fc - b.fc; });
    else list.sort(function (a, b) { return (b.y - a.y) || (b.fc - a.fc); });
    return list.slice(0, 5).map(function (p) { return p.label; });
  }

  function sampleEven(list, n) {
    if (list.length <= n) return list.slice();
    const out = [];
    for (let i = 0; i < n; i++) out.push(list[Math.floor(i * list.length / n)]);
    return out;
  }

  function matrixFrom(rows, det, map) {
    if (map.label && map.sample && map.value && det.roles.sample) {
      const genes = [];
      const samples = [];
      const geneIndex = new Map();
      const sampleIndex = new Map();
      rows.forEach(function (r) {
        const g = String(r[map.label] == null ? '' : r[map.label]);
        const s = String(r[map.sample] == null ? '' : r[map.sample]);
        const v = num(r[map.value]);
        if (!g || !s || v == null) return;
        if (!geneIndex.has(g)) { geneIndex.set(g, genes.length); genes.push(g); }
        if (!sampleIndex.has(s)) { sampleIndex.set(s, samples.length); samples.push(s); }
      });
      const values = genes.map(function () { return samples.map(function () { return null; }); });
      rows.forEach(function (r) {
        const gi = geneIndex.get(String(r[map.label] == null ? '' : r[map.label]));
        const si = sampleIndex.get(String(r[map.sample] == null ? '' : r[map.sample]));
        const v = num(r[map.value]);
        if (gi == null || si == null || v == null) return;
        values[gi][si] = v;
      });
      return { genes: genes, samples: samples, values: values };
    }
    const id = map.label || det.idCol || det.columns[0];
    const samples = det.numericCols.filter(function (c) { return c !== id; });
    const genes = [];
    const values = [];
    rows.forEach(function (r) {
      const g = String(r[id] == null ? '' : r[id]);
      if (!g) return;
      genes.push(g);
      values.push(samples.map(function (s) { return num(r[s]); }));
    });
    return { genes: genes, samples: samples, values: values };
  }

  function euclidean(a, b) {
    let sum = 0;
    let n = 0;
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const av = a[i];
      const bv = b[i];
      if (av == null || bv == null) continue;
      const d = av - bv;
      sum += d * d;
      n++;
    }
    return n ? Math.sqrt(sum / n) : 0;
  }

  function exportTree(node) {
    if (!node.left && !node.right) return { index: node.index, height: 0 };
    return { height: round(node.height, 4), left: exportTree(node.left), right: exportTree(node.right) };
  }

  function hclust(vectors) {
    let nodes = vectors.map(function (vec, index) {
      return { index: index, height: 0, size: 1, vec: vec, left: null, right: null };
    });
    if (!nodes.length) return { order: [], tree: null, method: 'average', distance: 'euclidean' };
    if (nodes.length === 1) return { order: [0], tree: exportTree(nodes[0]), method: 'average', distance: 'euclidean' };
    while (nodes.length > 1) {
      let bi = 0;
      let bj = 1;
      let best = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const d = euclidean(nodes[i].vec, nodes[j].vec);
          if (d < best) { best = d; bi = i; bj = j; }
        }
      }
      const left = nodes[bi];
      const right = nodes[bj];
      const size = left.size + right.size;
      const len = Math.max(left.vec.length, right.vec.length);
      const vec = [];
      for (let k = 0; k < len; k++) {
        const av = left.vec[k];
        const bv = right.vec[k];
        if (av == null && bv == null) vec.push(null);
        else if (av == null) vec.push(bv);
        else if (bv == null) vec.push(av);
        else vec.push((av * left.size + bv * right.size) / size);
      }
      const parent = { index: null, height: best, size: size, vec: vec, left: left, right: right };
      const next = [];
      for (let i = 0; i < nodes.length; i++) if (i !== bi && i !== bj) next.push(nodes[i]);
      next.push(parent);
      nodes = next;
    }
    const order = [];
    (function walk(node) {
      if (!node.left && !node.right) { order.push(node.index); return; }
      walk(node.left);
      walk(node.right);
    })(nodes[0]);
    return { order: order, tree: exportTree(nodes[0]), method: 'average', distance: 'euclidean' };
  }

  function clusterMatrix(genes, samples, matrix) {
    const filled = matrix.map(function (row) { return row.map(function (v) { return v == null ? 0 : v; }); });
    const row = hclust(filled);
    const genes2 = row.order.map(function (i) { return genes[i]; });
    const matrix2 = row.order.map(function (i) { return matrix[i]; });
    const colVecs = samples.map(function (_, si) {
      return matrix2.map(function (row) { return row[si] == null ? 0 : row[si]; });
    });
    const col = hclust(colVecs);
    return {
      genes: genes2,
      samples: col.order.map(function (i) { return samples[i]; }),
      matrix: matrix2.map(function (row) { return col.order.map(function (si) { return row[si]; }); }),
      rowTree: row.tree,
      colTree: col.tree,
      method: 'average',
      distance: 'euclidean'
    };
  }

  function zscoreMatrix(values) {
    return values.map(function (row) {
      const present = row.filter(function (v) { return v != null; });
      const m = mean(present);
      const sd = Math.sqrt(variance(present)) || 1;
      return row.map(function (v) { return v == null ? null : (v - m) / sd; });
    });
  }

  function limitGenes(genes, samples, values, topN) {
    if (genes.length <= topN) return { genes: genes, samples: samples, values: values, truncated: false, total: genes.length };
    const ranked = genes.map(function (g, i) {
      const present = values[i].filter(function (v) { return v != null; });
      return { i: i, v: variance(present) };
    }).sort(function (a, b) { return b.v - a.v; }).slice(0, topN).sort(function (a, b) { return a.i - b.i; });
    return {
      genes: ranked.map(function (d) { return genes[d.i]; }),
      samples: samples,
      values: ranked.map(function (d) { return values[d.i]; }),
      truncated: true,
      total: genes.length
    };
  }

  function inferGroups(names) {
    const pref = names.map(function (n) { return String(n).replace(/[_\-. ]?\d+$/, ''); });
    const uniq = new Set(pref);
    if (uniq.size >= 2 && uniq.size < names.length) return pref;
    return names.map(function () { return 'sample'; });
  }

  function eigenSymmetric(matrix) {
    const n = matrix.length;
    const m = matrix.map(function (row) { return row.slice(); });
    const vectors = Array.from({ length: n }, function (_, i) {
      return Array.from({ length: n }, function (__, j) { return i === j ? 1 : 0; });
    });
    for (let iter = 0; iter < 40 + n * n; iter++) {
      let p = 0;
      let q = 1;
      let max = 0;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const v = Math.abs(m[i][j]);
          if (v > max) { max = v; p = i; q = j; }
        }
      }
      if (max < 1e-12) break;
      const app = m[p][p];
      const aqq = m[q][q];
      const apq = m[p][q];
      const phi = 0.5 * Math.atan2(2 * apq, aqq - app);
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      for (let k = 0; k < n; k++) {
        if (k === p || k === q) continue;
        const mkp = m[k][p];
        const mkq = m[k][q];
        m[k][p] = m[p][k] = c * mkp - s * mkq;
        m[k][q] = m[q][k] = s * mkp + c * mkq;
      }
      m[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq;
      m[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq;
      m[p][q] = m[q][p] = 0;
      for (let k = 0; k < n; k++) {
        const vip = vectors[k][p];
        const viq = vectors[k][q];
        vectors[k][p] = c * vip - s * viq;
        vectors[k][q] = s * vip + c * viq;
      }
    }
    return { values: m.map(function (row, i) { return row[i]; }), vectors: vectors };
  }

  function pcaFromMatrix(genes, samples, values) {
    const n = samples.length;
    const centered = values.map(function (row) {
      const present = row.filter(function (v) { return v != null; });
      const m = mean(present);
      return row.map(function (v) { return (v == null ? m : v) - m; });
    });
    const gram = Array.from({ length: n }, function () { return Array(n).fill(0); });
    for (let g = 0; g < centered.length; g++) {
      for (let i = 0; i < n; i++) {
        for (let j = i; j < n; j++) {
          const v = centered[g][i] * centered[g][j];
          gram[i][j] += v;
          if (i !== j) gram[j][i] += v;
        }
      }
    }
    const eigen = eigenSymmetric(gram);
    const order = eigen.values.map(function (v, i) { return i; }).sort(function (a, b) { return eigen.values[b] - eigen.values[a]; });
    const total = eigen.values.reduce(function (s, v) { return s + Math.max(0, v); }, 0) || 1;
    const s1 = Math.sqrt(Math.max(0, eigen.values[order[0]] || 0));
    const s2 = Math.sqrt(Math.max(0, eigen.values[order[1]] || 0));
    const groups = inferGroups(samples);
    const points = samples.map(function (name, i) {
      return {
        x: round(eigen.vectors[i][order[0]] * s1, 4),
        y: round(eigen.vectors[i][order[1]] * s2, 4),
        group: groups[i],
        label: name
      };
    });
    return {
      points: points,
      varExp: [round((eigen.values[order[0]] || 0) / total, 4), round((eigen.values[order[1]] || 0) / total, 4)]
    };
  }

  function collectMembership(rows, det, map) {
    const binary = (det.binaryCols || []).filter(function (h) { return h !== map.label; });
    if (binary.length >= 2 && !(map.set && det.roles.set)) {
      const id = map.label || det.idCol || det.columns[0];
      return {
        sets: binary,
        items: rows.map(function (r) {
          return {
            name: String(r[id] == null ? '' : r[id]),
            flags: binary.map(function (s) { return r[s] === 1 || r[s] === '1'; })
          };
        }).filter(function (it) { return it.name; }),
        format: 'binary'
      };
    }
    const geneCol = map.label || det.roles.gene || det.idCol || (det.columns || [])[0];
    const setCol = map.set || det.roles.set;
    if (!setCol || !rows.length) return { sets: [], items: [], format: 'unknown' };
    const setNames = [];
    const setIndex = new Map();
    const byGene = new Map();
    rows.forEach(function (r) {
      const g = String(r[geneCol] == null ? '' : r[geneCol]).trim();
      if (!g) return;
      String(r[setCol] == null ? '' : r[setCol]).split(/[,;|]/).forEach(function (part) {
        const name = part.trim();
        if (!name) return;
        if (!setIndex.has(name)) { setIndex.set(name, setNames.length); setNames.push(name); }
        if (!byGene.has(g)) byGene.set(g, new Set());
        byGene.get(g).add(name);
      });
    });
    return {
      sets: setNames,
      items: Array.from(byGene.entries()).map(function (entry) {
        return { name: entry[0], flags: setNames.map(function (n) { return entry[1].has(n); }) };
      }),
      format: 'long'
    };
  }

  function vennData(mem, chosen) {
    let sets = (chosen && chosen.length ? chosen : mem.sets).filter(function (s) { return mem.sets.indexOf(s) !== -1; });
    const omitted = [];
    if (sets.length > 3) {
      omitted.push.apply(omitted, sets.slice(3));
      sets = sets.slice(0, 3);
    }
    const idx = sets.map(function (s) { return mem.sets.indexOf(s); });
    function count(required) {
      return mem.items.filter(function (it) {
        return required.every(function (i) { return it.flags[i]; });
      }).length;
    }
    const data = [];
    sets.forEach(function (s, i) {
      const c = count([idx[i]]);
      data.push({ sets: [s], value: c, label: s + ' ' + c });
    });
    for (let i = 0; i < sets.length; i++) {
      for (let j = i + 1; j < sets.length; j++) {
        const c = count([idx[i], idx[j]]);
        if (c > 0) data.push({ sets: [sets[i], sets[j]], value: c, label: String(c) });
      }
    }
    if (sets.length === 3) {
      const c = count(idx);
      if (c > 0) data.push({ sets: sets.slice(), value: c, label: String(c) });
    }
    return { data: data, sets: sets, omitted: omitted };
  }

  function upsetColumns(mem, topN) {
    const counts = new Map();
    mem.items.forEach(function (it) {
      if (!it.flags.some(Boolean)) return;
      const key = it.flags.map(function (f) { return f ? '1' : '0'; }).join('');
      if (!counts.has(key)) counts.set(key, { flags: it.flags.slice(), count: 0, genes: [] });
      const rec = counts.get(key);
      rec.count++;
      if (rec.genes.length < 8) rec.genes.push(it.name);
    });
    const columns = Array.from(counts.values()).sort(function (a, b) { return b.count - a.count; }).slice(0, topN);
    const setSizes = mem.sets.map(function (_, i) {
      return mem.items.filter(function (it) { return it.flags[i]; }).length;
    });
    return { sets: mem.sets, columns: columns, setSizes: setSizes, nItems: mem.items.length };
  }

  function goItems(rows, map, opts) {
    const termCol = map.term;
    const pCol = map.y;
    if (!termCol) return [];
    const items = [];
    rows.forEach(function (r) {
      const term = String(r[termCol] == null ? '' : r[termCol]).trim();
      if (!term) return;
      const rawP = pCol ? num(r[pCol]) : null;
      let p = rawP;
      let score = null;
      if (rawP != null && negLogColumn(pCol)) {
        score = rawP;
        p = Math.pow(10, -rawP);
      } else if (rawP != null) {
        p = rawP;
        score = -Math.log10(Math.max(rawP, 1e-300));
      }
      const count = map.count ? num(r[map.count]) : null;
      const ratio = map.generatio ? parseRatio(r[map.generatio]) : null;
      if (score == null) score = count;
      if (score == null) return;
      items.push({
        term: term.slice(0, 80),
        category: map.category && r[map.category] != null ? String(r[map.category]) : 'Enrichment',
        count: count == null ? 0 : count,
        ratio: ratio,
        score: score,
        p: p
      });
    });
    items.sort(function (a, b) { return b.score - a.score; });
    return items.slice(0, opts.topN || 15);
  }

  function flattenBox(groups, cap) {
    const data = [];
    groups.forEach(function (g) {
      const vals = g.values;
      const step = vals.length > cap ? Math.ceil(vals.length / cap) : 1;
      for (let i = 0; i < vals.length && data.length < cap * groups.length; i += step) {
        data.push({ category: g.name, value: round(vals[i], 4) });
      }
    });
    return data;
  }

  function prepare(key, rows, opts) {
    if (!isBio(key)) return null;
    opts = opts || {};
    const det = opts.detection || detect(rows || []);
    const baseMap = defaults(key, det).columnMap;
    const map = Object.assign({}, baseMap);
    if (opts.columnMap) {
      Object.keys(opts.columnMap).forEach(function (k) {
        if (opts.columnMap[k]) map[k] = opts.columnMap[k];
        else delete map[k];
      });
    }
    const fcT = num(opts.fcThreshold);
    const pT = num(opts.pThreshold);
    const fcThreshold = fcT == null ? 1 : fcT;
    const pThreshold = pT == null ? 0.05 : pT;
    const topN = Math.max(3, Math.min(80, opts.topN || (key === 'heatmap' ? 40 : key === 'expr_line' ? 8 : key === 'upset' ? 12 : 15)));
    const zscore = !!(opts.zscore);

    if (key === 'volcano' || key === 'ma') {
      const xCol = map.x;
      const yCol = key === 'volcano' ? map.y : map.y;
      const pCol = key === 'ma' ? (map.p || map.y) : map.y;
      if (!xCol || !yCol) return { error: key === 'volcano' ? '火山图需要 log2FC 列和 p/padj 列' : 'MA 图需要均值表达列和 log2FC 列' };
      const points = [];
      (rows || []).forEach(function (r) {
        const rawX = num(r[xCol]);
        const rawY = num(r[yCol]);
        if (rawX == null || rawY == null) return;
        let fc;
        let x;
        let y;
        let p = null;
        if (key === 'volcano') {
          fc = rawX;
          x = rawX;
          if (negLogColumn(yCol)) { y = rawY; p = Math.pow(10, -rawY); }
          else { p = rawY; y = -Math.log10(Math.max(rawY, 1e-300)); }
        } else {
          fc = rawY;
          y = rawY;
          x = nameLooksLog(xCol) ? rawX : Math.log10(Math.max(rawX, 1e-9));
          if (pCol && r[pCol] != null && pCol !== yCol) {
            const rawP = num(r[pCol]);
            if (rawP != null) p = negLogColumn(pCol) ? Math.pow(10, -rawP) : rawP;
          }
        }
        points.push({
          x: round(x, 4),
          y: round(y, 4),
          fc: round(fc, 4),
          p: p == null ? null : p,
          group: groupByFc(fc, key === 'volcano' ? p : p, fcThreshold, pThreshold),
          label: map.label ? String(r[map.label] == null ? '' : r[map.label]) : ''
        });
      });
      if (!points.length) return { error: '没有可用的数值行' };
      const counts = { '上调': 0, '下调': 0, '不显著': 0 };
      points.forEach(function (p) { counts[p.group]++; });
      const sig = points.filter(function (p) { return p.group !== '不显著'; });
      const ns = points.filter(function (p) { return p.group === '不显著'; });
      const room = Math.max(0, 3000 - sig.length);
      const plotted = sig.concat(sampleEven(ns, room));
      const yCut = round(-Math.log10(Math.max(pThreshold, 1e-300)), 4);
      const spec = {
        points: plotted,
        fcThreshold: fcThreshold,
        pThreshold: pThreshold,
        xName: key === 'volcano' ? 'log2FoldChange' : (nameLooksLog(xCol) ? xCol : 'log10(' + xCol + ')'),
        yName: key === 'volcano' ? '-log10(p)' : 'log2FoldChange',
        guides: key === 'volcano'
          ? { x: [fcThreshold, -fcThreshold], y: [yCut] }
          : { x: [], y: [fcThreshold, -fcThreshold, 0] },
        labels: topLabels(points, '上调').concat(topLabels(points, '下调'))
      };
      return {
        engine: 'canvas',
        canvasKind: key,
        summary: {
          chart: key,
          n: points.length,
          plotted: plotted.length,
          downsampled: plotted.length < points.length,
          up: counts['上调'],
          down: counts['下调'],
          ns: counts['不显著'],
          fcThreshold: fcThreshold,
          pThreshold: pThreshold,
          x: xCol,
          y: yCol,
          topUp: topLabels(points, '上调'),
          topDown: topLabels(points, '下调'),
          yMax: round(points.reduce(function (m, p) { return p.y > m ? p.y : m; }, 0), 3)
        },
        antvFields: { data: plotted.map(function (p) { return { x: p.x, y: p.y, group: p.group }; }) },
        spec: spec
      };
    }

    if (key === 'heatmap' || key === 'expr_line' || (key === 'expr_box' && !(map.value && map.category)) || (key === 'pca' && !(map.x && map.y))) {
      const mat = matrixFrom(rows || [], det, map);
      if (mat.samples.length < 2 || mat.genes.length < 1) {
        if (key !== 'pca') return { error: '需要基因×样本的数值矩阵，或基因/样本/表达量长表' };
      }
      if (key === 'heatmap') {
        if (mat.samples.length < 2) return { error: '热图至少需要两列样本表达量' };
        const limited = limitGenes(mat.genes, mat.samples, mat.values, topN);
        const matrix = zscore ? zscoreMatrix(limited.values) : limited.values;
        const clustered = clusterMatrix(limited.genes, limited.samples, matrix);
        const flat = [];
        clustered.matrix.forEach(function (row) { row.forEach(function (v) { if (v != null) flat.push(v); }); });
        const clusterLabel = '行聚类（基因）与列聚类（样本）：平均连接，欧氏距离，用的是' + (zscore ? '按行 Z-score 之后的矩阵' : '原始数值，没有做 Z-score');
        const spec = {
          genes: clustered.genes,
          samples: clustered.samples,
          matrix: clustered.matrix,
          zscore: zscore,
          min: flat.length ? Math.min.apply(null, flat) : 0,
          max: flat.length ? Math.max.apply(null, flat) : 1,
          rowTree: clustered.rowTree,
          colTree: clustered.colTree,
          clusterLabel: clusterLabel
        };
        return {
          engine: 'canvas',
          canvasKind: 'heatmap',
          summary: {
            chart: 'heatmap',
            genes: clustered.genes.length,
            genesTotal: limited.total,
            samples: clustered.samples,
            truncated: limited.truncated,
            zscore: zscore,
            cluster: clusterLabel
          },
          spec: spec
        };
      }
      if (key === 'expr_line') {
        const limited = limitGenes(mat.genes, mat.samples, mat.values, topN);
        const series = limited.genes.map(function (g, i) {
          return { name: g, data: limited.values[i].map(function (v) { return v == null ? null : round(v, 4); }) };
        });
        const antv = [];
        series.forEach(function (s) {
          limited.samples.forEach(function (sample, i) {
            if (s.data[i] == null) return;
            antv.push({ time: sample, value: s.data[i], group: s.name });
          });
        });
        return {
          engine: 'antv',
          summary: { chart: 'expr_line', genes: series.map(function (s) { return s.name; }), samples: limited.samples, truncated: limited.truncated, genesTotal: limited.total },
          antvFields: { data: antv },
          spec: { samples: limited.samples, series: series }
        };
      }
      if (key === 'expr_box') {
        const groups = mat.samples.map(function (sample, si) {
          return { name: sample, values: mat.values.map(function (row) { return row[si]; }).filter(function (v) { return v != null; }) };
        }).filter(function (g) { return g.values.length; });
        return {
          engine: 'antv',
          summary: { chart: 'expr_box', groups: groups.map(function (g) { return { name: g.name, n: g.values.length }; }) },
          antvFields: { data: flattenBox(groups, 400) },
          spec: { groups: groups.map(function (g) { return { name: g.name, values: g.values.slice(0, 400) }; }) }
        };
      }
      if (key === 'pca') {
        if (mat.samples.length < 2) return { error: 'PCA 需要 PC1/PC2 列，或至少两个样本的表达矩阵' };
        const limited = limitGenes(mat.genes, mat.samples, mat.values, Math.min(2000, mat.genes.length));
        const pca = pcaFromMatrix(limited.genes, limited.samples, limited.values);
        return {
          engine: 'antv',
          summary: { chart: 'pca', computed: true, n: pca.points.length, varExp: pca.varExp, genesUsed: limited.genes.length, groups: unique(pca.points.map(function (p) { return p.group; })) },
          antvFields: { data: pca.points.map(function (p) { return { x: p.x, y: p.y, group: p.group }; }) },
          spec: { points: pca.points, varExp: pca.varExp, computed: true }
        };
      }
    }

    if (key === 'pca') {
      const points = [];
      (rows || []).forEach(function (r) {
        const x = num(r[map.x]);
        const y = num(r[map.y]);
        if (x == null || y == null) return;
        points.push({
          x: round(x, 4),
          y: round(y, 4),
          group: map.group && r[map.group] != null ? String(r[map.group]) : 'sample',
          label: map.label && r[map.label] != null ? String(r[map.label]) : ''
        });
      });
      if (!points.length) return { error: 'PCA 坐标列里没有数值' };
      return {
        engine: 'antv',
        summary: { chart: 'pca', computed: false, n: points.length, groups: unique(points.map(function (p) { return p.group; })), x: map.x, y: map.y },
        antvFields: { data: points.map(function (p) { return { x: p.x, y: p.y, group: p.group }; }) },
        spec: { points: points, varExp: null, computed: false }
      };
    }

    if (key === 'expr_box') {
      const groups = new Map();
      (rows || []).forEach(function (r) {
        const cat = String(r[map.category] == null ? '' : r[map.category]);
        const v = num(r[map.value]);
        if (!cat || v == null) return;
        if (!groups.has(cat)) groups.set(cat, []);
        groups.get(cat).push(v);
      });
      const list = Array.from(groups.entries()).map(function (e) { return { name: e[0], values: e[1] }; });
      if (!list.length) return { error: '箱线图需要分组列和表达量列，或基因×样本矩阵' };
      return {
        engine: 'antv',
        summary: { chart: 'expr_box', groups: list.map(function (g) { return { name: g.name, n: g.values.length }; }) },
        antvFields: { data: flattenBox(list, 400) },
        spec: { groups: list.map(function (g) { return { name: g.name, values: g.values.slice(0, 400) }; }) }
      };
    }

    if (key === 'gene_venn' || key === 'upset') {
      const mem = collectMembership(rows || [], det, map);
      if (mem.sets.length < 2) return { error: '需要至少两个基因集（集合列，或 0/1 成员列）' };
      if (key === 'gene_venn') {
        const venn = vennData(mem, opts.sets);
        if (venn.sets.length < 2) return { error: '勾选的集合不足两个' };
        return {
          engine: 'antv',
          summary: { chart: 'gene_venn', sets: venn.data.filter(function (d) { return d.sets.length === 1; }), omitted: venn.omitted, nItems: mem.items.length },
          antvFields: { data: venn.data },
          spec: { regions: venn.data, sets: venn.sets }
        };
      }
      const upset = upsetColumns(mem, topN);
      return {
        engine: 'canvas',
        canvasKind: 'upset',
        summary: { chart: 'upset', sets: upset.sets, nItems: upset.nItems, top: upset.columns.slice(0, 5).map(function (c) { return { count: c.count, genes: c.genes }; }) },
        spec: upset
      };
    }

    if (key === 'go_bar' || key === 'go_dot') {
      const items = goItems(rows || [], map, { topN: topN });
      if (!items.length) return { error: '富集图需要通路名，以及 p 值或基因数' };
      const summary = {
        chart: key,
        n: items.length,
        top: items.slice(0, 5).map(function (d) { return { term: d.term, score: round(d.score, 3), count: d.count, p: d.p == null ? null : d.p }; }),
        categories: unique(items.map(function (d) { return d.category; }))
      };
      if (key === 'go_bar') {
        return {
          engine: 'antv',
          summary: summary,
          antvFields: { data: items.map(function (d) { return { category: d.term, value: round(d.score, 4), group: d.category }; }) },
          spec: { items: items, xName: '-log10(p)' }
        };
      }
      const xName = items.some(function (d) { return d.ratio != null; }) ? 'GeneRatio' : '-log10(p)';
      return {
        engine: 'canvas',
        canvasKind: 'godot',
        summary: summary,
        spec: { items: items, xName: xName }
      };
    }

    return { error: '暂不支持该生信图' };
  }

  function profile(rows) {
    const det = detect(rows || []);
    const stats = {};
    det.columns.forEach(function (h) {
      const nums = [];
      const cats = [];
      const scan = rows.length > 500 ? rows.slice(0, 500) : rows;
      scan.forEach(function (r) {
        const v = r[h];
        if (typeof v === 'number') nums.push(v);
        else if (v != null && v !== '' && cats.length < 6 && cats.indexOf(String(v)) === -1) cats.push(String(v).slice(0, 40));
      });
      if (nums.length >= Math.max(3, scan.length * 0.7)) {
        stats[h] = { type: 'number', min: round(Math.min.apply(null, nums), 4), max: round(Math.max.apply(null, nums), 4), n: nums.length };
      } else {
        stats[h] = { type: 'category', examples: cats };
      }
    });
    const preview = (rows || []).slice(0, 12).map(function (r) {
      const o = {};
      det.columns.forEach(function (h) {
        let v = r[h];
        if (typeof v === 'string' && v.length > 40) v = v.slice(0, 40) + '…';
        o[h] = v;
      });
      return o;
    });
    return {
      rowCount: det.rowCount,
      columns: det.columns,
      roles: det.roles,
      suggestions: det.suggestions,
      shape: det.shape,
      numericCols: det.numericCols,
      binaryCols: det.binaryCols,
      stats: stats,
      preview: preview
    };
  }

  function listSets(rows) {
    const det = detect(rows || []);
    const map = defaults('upset', det).columnMap;
    return collectMembership(rows || [], det, map).sets;
  }

  function svgThumb(kind) {
    const bg = '#f4f1e8';
    const ink = '#243126';
    const up = '#E64B35';
    const down = '#4C78A8';
    const mid = '#d97757';
    let body = '';
    if (kind === 'volcano') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><circle cx="70" cy="120" r="4" fill="' + down + '"/><circle cx="90" cy="100" r="4" fill="' + down + '"/><circle cx="150" cy="90" r="3" fill="#b0aea5"/><circle cx="210" cy="70" r="5" fill="' + up + '"/><circle cx="250" cy="40" r="5" fill="' + up + '"/><path d="M40 150H290M40 150V20" stroke="' + ink + '" fill="none"/>';
    } else if (kind === 'ma') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><path d="M40 90H290" stroke="#b0aea5" stroke-dasharray="4 3"/><circle cx="80" cy="70" r="4" fill="' + up + '"/><circle cx="120" cy="110" r="4" fill="' + down + '"/><circle cx="180" cy="88" r="3" fill="#b0aea5"/><circle cx="230" cy="60" r="4" fill="' + up + '"/>';
    } else if (kind === 'heatmap') {
      const colors = ['#3C5488', '#8eacc8', '#f4f1e8', '#e89b90', '#E64B35'];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) {
        body += '<rect x="' + (36 + c * 32) + '" y="' + (24 + r * 26) + '" width="30" height="24" fill="' + colors[(r + c) % 5] + '"/>';
      }
    } else if (kind === 'pca') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><circle cx="100" cy="70" r="6" fill="' + down + '"/><circle cx="120" cy="90" r="6" fill="' + down + '"/><circle cx="200" cy="110" r="6" fill="' + up + '"/><circle cx="230" cy="90" r="6" fill="' + up + '"/>';
    } else if (kind === 'gene_venn') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><circle cx="140" cy="90" r="48" fill="' + down + '" fill-opacity="0.35" stroke="' + down + '"/><circle cx="180" cy="90" r="48" fill="' + up + '" fill-opacity="0.35" stroke="' + up + '"/>';
    } else if (kind === 'upset') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><rect x="70" y="30" width="16" height="50" fill="' + mid + '"/><rect x="110" y="46" width="16" height="34" fill="' + mid + '"/><rect x="150" y="58" width="16" height="22" fill="' + mid + '"/><circle cx="78" cy="120" r="4" fill="' + ink + '"/><circle cx="78" cy="140" r="4" fill="#ccc"/><circle cx="118" cy="120" r="4" fill="#ccc"/><circle cx="118" cy="140" r="4" fill="' + ink + '"/>';
    } else if (kind === 'go_bar') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><rect x="40" y="36" width="180" height="16" fill="' + mid + '"/><rect x="40" y="64" width="140" height="16" fill="' + down + '"/><rect x="40" y="92" width="100" height="16" fill="' + mid + '"/><rect x="40" y="120" width="70" height="16" fill="' + down + '"/>';
    } else if (kind === 'go_dot') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><circle cx="220" cy="44" r="10" fill="' + up + '"/><circle cx="180" cy="78" r="8" fill="' + mid + '"/><circle cx="140" cy="112" r="6" fill="' + down + '"/><circle cx="120" cy="146" r="5" fill="' + down + '"/>';
    } else if (kind === 'expr_box') {
      body = '<rect width="320" height="180" fill="' + bg + '"/><rect x="70" y="60" width="28" height="60" fill="none" stroke="' + ink + '"/><line x1="84" y1="48" x2="84" y2="132" stroke="' + ink + '"/><rect x="150" y="50" width="28" height="70" fill="none" stroke="' + down + '"/><line x1="164" y1="40" x2="164" y2="140" stroke="' + down + '"/>';
    } else {
      body = '<rect width="320" height="180" fill="' + bg + '"/><path d="M40 130 L80 100 L120 110 L160 70 L200 80 L250 40" fill="none" stroke="' + mid + '" stroke-width="3"/>';
    }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' + body + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  const category = {
    name: '生信常用',
    desc: '差异、表达、降维与富集',
    icon: '🧬',
    color: '#3d6b66',
    charts: [
      { key: 'volcano', name: '火山图', desc: 'log2FC 与显著性，标出上调、下调和不显著', thumb: svgThumb('volcano') },
      { key: 'ma', name: 'MA 图', desc: '平均表达量对 log2FC，查看均值依赖的差异', thumb: svgThumb('ma') },
      { key: 'heatmap', name: '表达热图', desc: '基因×样本矩阵，带行列聚类树；Z-score 可选', thumb: svgThumb('heatmap') },
      { key: 'pca', name: 'PCA 散点', desc: '用 PC 坐标或由表达矩阵计算样本分布', thumb: svgThumb('pca') },
      { key: 'gene_venn', name: '基因集韦恩图', desc: '2–3 个基因集的重叠', thumb: svgThumb('gene_venn') },
      { key: 'upset', name: 'UpSet 交集', desc: '两个以上基因集的交集大小', thumb: svgThumb('upset') },
      { key: 'go_bar', name: 'GO/KEGG 条形图', desc: '富集条目按 -log10(p) 排序', thumb: svgThumb('go_bar') },
      { key: 'go_dot', name: 'GO/KEGG 气泡图', desc: 'GeneRatio、基因数与显著性', thumb: svgThumb('go_dot') },
      { key: 'expr_box', name: '表达量箱线', desc: '各样本或分组的表达分布', thumb: svgThumb('expr_box') },
      { key: 'expr_line', name: '表达谱折线', desc: '高变基因在样本间的表达曲线', thumb: svgThumb('expr_line') }
    ]
  };

  const templates = {
    volcano: { group: 'bio', label: '🌋 火山图', tsv: 'gene\tlog2FoldChange\tpvalue\tpadj\tbaseMean\nBRCA1\t2.4\t0.00001\t0.0004\t520\nTP53\t1.8\t0.0002\t0.003\t800\nMYC\t3.1\t0.0000004\t0.00002\t1400\nEGFR\t-2.2\t0.00003\t0.001\t640\nCDKN1A\t-1.5\t0.0004\t0.008\t300\nGAPDH\t0.2\t0.6\t0.9\t5000\nACTB\t-0.1\t0.4\t0.8\t4800\nVEGFA\t1.2\t0.02\t0.04\t700\nTNF\t-2.8\t0.000002\t0.0001\t210\nIL6\t0.4\t0.08\t0.2\t180' },
    ma: { group: 'bio', label: '📉 MA 图', tsv: 'gene\tbaseMean\tlog2FoldChange\tpadj\nBRCA1\t520\t2.4\t0.0004\nTP53\t800\t1.8\t0.003\nMYC\t1400\t3.1\t0.00002\nEGFR\t640\t-2.2\t0.001\nCDKN1A\t300\t-1.5\t0.008\nGAPDH\t5000\t0.2\t0.9\nACTB\t4800\t-0.1\t0.8\nVEGFA\t700\t1.2\t0.04\nTNF\t210\t-2.8\t0.0001\nIL6\t180\t0.4\t0.2' },
    heatmap: { group: 'bio', label: '🧱 表达热图', tsv: 'gene\tWT_1\tWT_2\tWT_3\tKO_1\tKO_2\tKO_3\nBRCA1\t8.1\t7.6\t8.4\t2.1\t1.8\t2.4\nTP53\t3.2\t3.0\t2.8\t7.5\t8.0\t7.1\nMYC\t9.0\t8.5\t8.8\t3.0\t3.2\t2.7\nEGFR\t2.0\t2.2\t1.6\t7.0\t7.4\t6.8\nCDKN1A\t4.0\t4.2\t3.8\t4.1\t3.9\t4.0\nGAPDH\t10.0\t10.2\t9.8\t10.1\t9.9\t10.0\nVEGFA\t6.0\t6.4\t5.8\t6.2\t5.9\t6.1\nTNF\t1.5\t1.2\t1.8\t6.5\t7.0\t6.2' },
    pca: { group: 'bio', label: '🎯 PCA', tsv: 'sample\tPC1\tPC2\tgroup\nWT_1\t-2.4\t0.4\tWT\nWT_2\t-2.0\t-0.3\tWT\nWT_3\t-1.7\t0.2\tWT\nKO_1\t2.1\t0.5\tKO\nKO_2\t1.8\t-0.4\tKO\nKO_3\t2.3\t0.1\tKO' },
    gene_venn: { group: 'bio', label: '⭕ 基因集韦恩', tsv: 'gene\tset\nBRCA1\tUp_WT\nTP53\tUp_WT\nMYC\tUp_WT\nIL6\tUp_WT\nVEGFA\tUp_WT\nEGFR\tUp_KO\nCDKN1A\tUp_KO\nTNF\tUp_KO\nVEGFA\tUp_KO\nIL6\tUp_KO\nSTAT1\tUp_WT\nSTAT1\tUp_KO\nGAPDH\tBackground\nACTB\tBackground\nSTAT1\tBackground' },
    upset: { group: 'bio', label: '▪️ UpSet', tsv: 'gene\tset\nBRCA1\tUp_WT\nTP53\tUp_WT\nMYC\tUp_WT\nIL6\tUp_WT\nVEGFA\tUp_WT\nEGFR\tUp_KO\nCDKN1A\tUp_KO\nTNF\tUp_KO\nVEGFA\tUp_KO\nIL6\tUp_KO\nSTAT1\tUp_WT\nSTAT1\tUp_KO\nGAPDH\tBackground\nACTB\tBackground\nSTAT1\tBackground' },
    go_bar: { group: 'bio', label: '📊 富集条形', tsv: 'term\tcount\tpadj\tgeneRatio\tcategory\nDNA repair\t18\t0.00001\t18/120\tBP\ncell cycle\t15\t0.00004\t15/120\tBP\napoptotic process\t9\t0.002\t9/120\tBP\np53 signaling pathway\t7\t0.0002\t7/80\tKEGG\nMAPK signaling pathway\t6\t0.01\t6/80\tKEGG\nFocal adhesion\t5\t0.02\t5/80\tKEGG' },
    go_dot: { group: 'bio', label: '🫧 富集气泡', tsv: 'term\tcount\tpadj\tgeneRatio\tcategory\nDNA repair\t18\t0.00001\t18/120\tBP\ncell cycle\t15\t0.00004\t15/120\tBP\napoptotic process\t9\t0.002\t9/120\tBP\np53 signaling pathway\t7\t0.0002\t7/80\tKEGG\nMAPK signaling pathway\t6\t0.01\t6/80\tKEGG\nFocal adhesion\t5\t0.02\t5/80\tKEGG' },
    expr_box: { group: 'bio', label: '📦 表达箱线', tsv: 'gene\tsample\tgroup\texpression\nBRCA1\tWT_1\tWT\t8.1\nTP53\tWT_1\tWT\t3.2\nMYC\tWT_1\tWT\t9.0\nEGFR\tWT_1\tWT\t2.0\nBRCA1\tWT_2\tWT\t7.6\nTP53\tWT_2\tWT\t3.0\nMYC\tWT_2\tWT\t8.5\nEGFR\tWT_2\tWT\t2.2\nBRCA1\tKO_1\tKO\t2.1\nTP53\tKO_1\tKO\t7.5\nMYC\tKO_1\tKO\t3.0\nEGFR\tKO_1\tKO\t7.0\nBRCA1\tKO_2\tKO\t1.8\nTP53\tKO_2\tKO\t8.0\nMYC\tKO_2\tKO\t3.2\nEGFR\tKO_2\tKO\t7.4' },
    expr_line: { group: 'bio', label: '📈 表达谱', tsv: 'gene\tWT_1\tWT_2\tWT_3\tKO_1\tKO_2\tKO_3\nBRCA1\t8.1\t7.6\t8.4\t2.1\t1.8\t2.4\nTP53\t3.2\t3.0\t2.8\t7.5\t8.0\t7.1\nMYC\t9.0\t8.5\t8.8\t3.0\t3.2\t2.7\nEGFR\t2.0\t2.2\t1.6\t7.0\t7.4\t6.8\nTNF\t1.5\t1.2\t1.8\t6.5\t7.0\t6.2' }
  };

  return {
    BIO_KEYS: BIO_KEYS,
    category: category,
    templates: templates,
    toolMap: TOOL_MAP,
    detect: detect,
    fieldSpec: fieldSpec,
    isBio: isBio,
    defaultTitle: defaultTitle,
    defaults: defaults,
    prepare: prepare,
    profile: profile,
    listSets: listSets,
    parseRatio: parseRatio,
    eigenSymmetric: eigenSymmetric,
    hclust: hclust
  };
});
