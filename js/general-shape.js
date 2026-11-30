// 把上传表格整理成 AntV / GPT-Vis 需要的字段。逻辑与原先 index.html 的 buildArgs 一致。
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GeneralShape = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function shape(key, data, opts) {
    opts = opts || {};
    if (!Array.isArray(data) || !data.length || !data[0]) return { data: data || [] };

    if (key === 'histogram') {
      const numCol = Object.keys(data[0]).find(function (k) { return typeof data[0][k] === 'number'; });
      return { data: numCol ? data.map(function (r) { return r[numCol]; }) : data.map(function (r) { return parseFloat(Object.values(r)[0]); }) };
    }
    if (key === 'liquid') {
      const numCol = Object.keys(data[0]).find(function (k) { return typeof data[0][k] === 'number'; });
      const val = numCol ? data[0][numCol] : parseFloat(Object.values(data[0])[0]);
      return { percent: Math.min(1, Math.max(0, val)) };
    }
    if (key === 'dual_axes') {
      const cols = Object.keys(data[0]);
      const cats = data.map(function (r) { return r[cols[0]]; });
      const series = cols.slice(1).map(function (c, i) {
        return {
          type: i === 0 ? 'column' : 'line',
          data: data.map(function (r) { return r[c]; }),
          axisYTitle: c
        };
      });
      return { categories: cats, series: series };
    }
    if (key === 'network_graph' || key === 'flow_diagram') {
      const nodes = data.filter(function (r) { return r.node_type === 'node'; }).map(function (r) { return { name: r.name }; });
      const edges = data.filter(function (r) { return r.node_type === 'edge'; }).map(function (r) {
        const parts = String(r.name || '').split('-');
        return { source: parts[0], target: parts[1], name: r.name };
      });
      if (nodes.length && edges.length) return { data: { nodes: nodes, edges: edges } };
      return { data: data };
    }
    if (key === 'fishbone' || key === 'mind_map' || key === 'organization_chart') {
      const nodes = data.filter(function (r) { return r.node_type === 'node'; }).map(function (r) {
        return { name: r.name, description: r.description };
      });
      if (nodes.length > 1) {
        const root = nodes[0];
        root.children = nodes.slice(1);
        return { data: root };
      }
      return { data: data };
    }
    if (key === 'district_map') {
      const subs = data.map(function (r) { return { name: r.name, dataValue: r.dataValue }; });
      return { title: opts.title, data: { name: opts.title, subdistricts: subs } };
    }
    if (key === 'pin_map') {
      return { title: opts.title, data: data.map(function (r) { return r.poi || r.name || Object.values(r)[0]; }) };
    }
    if (key === 'path_map') {
      return { title: opts.title, data: [{ data: data.map(function (r) { return r.poi || r.name || Object.values(r)[0]; }) }] };
    }
    if (key === 'treemap' && data[0].type) {
      const groups = {};
      data.forEach(function (r) {
        if (!groups[r.type]) groups[r.type] = [];
        groups[r.type].push({ name: r.name, value: r.value });
      });
      return {
        data: Object.entries(groups).map(function (entry) {
          const children = entry[1];
          return {
            name: entry[0],
            value: children.reduce(function (s, c) { return s + (Number(c.value) || 0); }, 0),
            children: children
          };
        })
      };
    }
    if (key === 'venn') {
      return {
        data: data.map(function (r) {
          if (r && typeof r.sets === 'string') {
            const copy = Object.assign({}, r);
            copy.sets = r.sets.split(/[,;|]/).map(function (s) { return s.trim(); }).filter(Boolean);
            return copy;
          }
          return r;
        })
      };
    }
    return { data: data };
  }

  return { shape: shape };
});
