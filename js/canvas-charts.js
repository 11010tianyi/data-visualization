// 静态模式下 AntV 没有对应几何的图：热图、UpSet、富集气泡图。输出 canvas，供 PNG/PDF。
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CanvasCharts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function mix(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }
  function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function diverging(t) {
    const blue = [60, 84, 136];
    const white = [247, 246, 242];
    const red = [230, 75, 53];
    const x = Math.max(0, Math.min(1, t));
    return rgb(x < 0.5 ? mix(blue, white, x / 0.5) : mix(white, red, (x - 0.5) / 0.5));
  }
  function sequential(t) {
    return rgb(mix([247, 246, 242], [230, 75, 53], Math.max(0, Math.min(1, t))));
  }

  function drawTitle(ctx, title, w, dark) {
    ctx.fillStyle = dark ? '#f3f1ea' : '#141413';
    ctx.font = '600 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title || '', w / 2, 26);
  }

  function dendroLayout(tree) {
    if (!tree) return null;
    function clone(node) {
      if (!node) return null;
      if (!node.left && !node.right) return { index: node.index, height: node.height || 0, leaf: true };
      return { height: node.height || 0, leaf: false, left: clone(node.left), right: clone(node.right) };
    }
    const root = clone(tree);
    let i = 0;
    function assign(node) {
      if (!node) return;
      if (node.leaf) { node.x = i + 0.5; i++; return; }
      assign(node.left);
      assign(node.right);
      node.x = (node.left.x + node.right.x) / 2;
    }
    assign(root);
    return { root: root, leaves: i, max: root.height || 1 };
  }

  function placeDendro(root, layout, box, orientation) {
    function walk(node) {
      if (node.leaf) {
        const along = node.x / layout.leaves;
        if (orientation === 'top') {
          node.px = box.x + along * box.w;
          node.py = box.y + box.h;
        } else {
          node.py = box.y + along * box.h;
          node.px = box.x + box.w;
        }
        return;
      }
      walk(node.left);
      walk(node.right);
      const depth = box.w && orientation !== 'top'
        ? (node.height / layout.max) * box.w
        : (node.height / layout.max) * box.h;
      if (orientation === 'top') {
        node.px = (node.left.px + node.right.px) / 2;
        node.py = box.y + box.h - depth;
      } else {
        node.py = (node.left.py + node.right.py) / 2;
        node.px = box.x + box.w - depth;
      }
    }
    walk(root);
  }

  function strokePlaced(ctx, node, orientation) {
    if (!node || node.leaf) return;
    ctx.beginPath();
    if (orientation === 'top') {
      ctx.moveTo(node.left.px, node.left.py);
      ctx.lineTo(node.left.px, node.py);
      ctx.lineTo(node.right.px, node.py);
      ctx.lineTo(node.right.px, node.right.py);
    } else {
      ctx.moveTo(node.left.px, node.left.py);
      ctx.lineTo(node.px, node.left.py);
      ctx.lineTo(node.px, node.right.py);
      ctx.lineTo(node.right.px, node.right.py);
    }
    ctx.stroke();
    strokePlaced(ctx, node.left, orientation);
    strokePlaced(ctx, node.right, orientation);
  }

  function paintDendrogram(canvas, tree, orientation) {
    const layout = dendroLayout(tree);
    const cssW = Math.max(40, canvas.clientWidth || 80);
    const cssH = Math.max(40, canvas.clientHeight || 80);
    canvas.width = cssW * 2;
    canvas.height = cssH * 2;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.strokeStyle = '#243126';
    ctx.lineWidth = 1;
    if (!layout || layout.leaves < 2) return;
    const box = { x: 2, y: 2, w: cssW - 4, h: cssH - 4 };
    placeDendro(layout.root, layout, box, orientation);
    strokePlaced(ctx, layout.root, orientation);
  }

  function drawDendroInBox(ctx, tree, box, orientation) {
    const layout = dendroLayout(tree);
    if (!layout || layout.leaves < 2) return;
    ctx.save();
    ctx.strokeStyle = '#243126';
    ctx.lineWidth = 1;
    placeDendro(layout.root, layout, box, orientation);
    strokePlaced(ctx, layout.root, orientation);
    ctx.restore();
  }

  const GROUP_COLOR = { '上调': '#E64B35', '下调': '#4DBBD5', '不显著': '#B0AEA5' };

  function drawScatterGuide(ctx, spec, w, h, opts) {
    const dark = opts.theme === 'dark';
    drawTitle(ctx, opts.title, w, dark);
    const points = spec.points || [];
    const left = 72;
    const right = 24;
    const top = 58;
    const bottom = 52;
    const xs = points.map(function (p) { return p.x; }).concat(spec.guides && spec.guides.x || []);
    const ys = points.map(function (p) { return p.y; }).concat(spec.guides && spec.guides.y || []);
    let minX = Math.min.apply(null, xs.concat([0]));
    let maxX = Math.max.apply(null, xs.concat([0]));
    let minY = Math.min.apply(null, ys.concat([0]));
    let maxY = Math.max.apply(null, ys.concat([0]));
    const padX = (maxX - minX) * 0.08 || 0.5;
    const padY = (maxY - minY) * 0.08 || 0.5;
    minX -= padX; maxX += padX; minY -= padY; maxY += padY;
    const plotW = w - left - right;
    const plotH = h - top - bottom;
    function X(v) { return left + ((v - minX) / (maxX - minX || 1)) * plotW; }
    function Y(v) { return top + (1 - (v - minY) / (maxY - minY || 1)) * plotH; }
    ctx.strokeStyle = dark ? '#3a3a36' : '#e4e1d6';
    ctx.strokeRect(left, top, plotW, plotH);
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#6e6c64';
    (spec.guides && spec.guides.x || []).forEach(function (v) {
      ctx.beginPath(); ctx.moveTo(X(v), top); ctx.lineTo(X(v), top + plotH); ctx.stroke();
    });
    (spec.guides && spec.guides.y || []).forEach(function (v) {
      ctx.beginPath(); ctx.moveTo(left, Y(v)); ctx.lineTo(left + plotW, Y(v)); ctx.stroke();
    });
    ctx.setLineDash([]);
    const labelSet = {};
    (spec.labels || []).forEach(function (name) { labelSet[name] = true; });
    points.forEach(function (p) {
      ctx.beginPath();
      ctx.fillStyle = GROUP_COLOR[p.group] || '#0072B2';
      ctx.arc(X(p.x), Y(p.y), p.group === '不显著' ? 3 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = dark ? '#f3f1ea' : '#141413';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    points.forEach(function (p) {
      if (!p.label || !labelSet[p.label]) return;
      ctx.fillText(String(p.label).slice(0, 12), X(p.x) + 5, Y(p.y) - 2);
    });
    ctx.fillStyle = dark ? '#d5d2c8' : '#333';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(spec.xName || 'x', left + plotW / 2, top + plotH + 28);
    ctx.save();
    ctx.translate(18, top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(spec.yName || 'y', 0, 0);
    ctx.restore();
    const groups = ['上调', '下调', '不显著'];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '12px sans-serif';
    groups.forEach(function (g, i) {
      const x = left + i * 90;
      ctx.beginPath();
      ctx.fillStyle = GROUP_COLOR[g];
      ctx.arc(x, 40, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark ? '#f3f1ea' : '#141413';
      ctx.fillText(g, x + 8, 40);
    });
    ctx.fillStyle = '#6e6c64';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    const guideText = spec.guides && spec.guides.y && spec.guides.x && spec.guides.x.length
      ? '虚线：|log2FC| = ' + spec.fcThreshold + '，p = ' + spec.pThreshold
      : '虚线：y = 0 与 |log2FC| = ' + spec.fcThreshold;
    ctx.fillText(guideText, w - 16, 40);
  }

  function drawHeatmap(ctx, spec, w, h, opts) {
    const dark = opts.theme === 'dark';
    drawTitle(ctx, opts.title, w, dark);
    const genes = spec.genes || [];
    const samples = spec.samples || [];
    const treeW = spec.rowTree ? 54 : 8;
    const treeH = spec.colTree ? 46 : 8;
    const left0 = 108;
    const left = left0 + treeW;
    const top = 36 + treeH;
    const legendW = 16;
    const right = 36;
    const bottom = (samples.some(function (s) { return String(s).length > 4; }) ? 64 : 42) + 18;
    const cw = Math.max(8, (w - left - right - legendW - 12) / Math.max(samples.length, 1));
    const ch = Math.max(8, (h - top - bottom) / Math.max(genes.length, 1));
    const z = !!spec.zscore;
    const divergingScale = z || ((spec.min || 0) < 0 && (spec.max || 0) > 0);
    const min = z ? -2.5 : spec.min;
    const max = z ? 2.5 : spec.max;
    const span = (max - min) || 1;
    if (spec.colTree) drawDendroInBox(ctx, spec.colTree, { x: left, y: top - treeH, w: samples.length * cw, h: treeH - 4 }, 'top');
    if (spec.rowTree) drawDendroInBox(ctx, spec.rowTree, { x: left - treeW, y: top, w: treeW - 6, h: genes.length * ch }, 'left');
    genes.forEach(function (g, gi) {
      samples.forEach(function (_, si) {
        const v = spec.matrix[gi][si];
        if (v == null) return;
        const t = (Math.max(min, Math.min(max, v)) - min) / span;
        ctx.fillStyle = divergingScale ? diverging(t) : sequential(t);
        ctx.fillRect(left + si * cw, top + gi * ch, Math.ceil(cw), Math.ceil(ch));
      });
    });
    ctx.fillStyle = dark ? '#d5d2c8' : '#333';
    ctx.font = (genes.length > 30 ? 8 : 11) + 'px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    genes.forEach(function (g, gi) {
      ctx.fillText(String(g).slice(0, 16), left0 - 6, top + gi * ch + ch / 2);
    });
    ctx.save();
    ctx.textAlign = 'left';
    samples.forEach(function (s, si) {
      ctx.save();
      ctx.translate(left + si * cw + cw / 2, top + genes.length * ch + 8);
      ctx.rotate(Math.PI / 4);
      ctx.fillText(String(s).slice(0, 12), 0, 0);
      ctx.restore();
    });
    ctx.restore();
    const lx = w - right - 4;
    const heatH = Math.max(genes.length * ch, 40);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = divergingScale ? diverging(1 - i / 79) : sequential(1 - i / 79);
      ctx.fillRect(lx, top + i * (heatH / 80), legendW, heatH / 80 + 1);
    }
    ctx.fillStyle = '#6e6c64';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(spec.clusterLabel || '聚类', 16, h - 8);
  }

  function drawUpset(ctx, spec, w, h, opts) {
    const dark = opts.theme === 'dark';
    drawTitle(ctx, opts.title, w, dark);
    const sets = spec.sets || [];
    const cols = spec.columns || [];
    const left = 130;
    const top = 48;
    const barH = Math.max(80, (h - 80) * 0.42);
    const matrixTop = top + barH + 16;
    const colW = Math.max(18, Math.min(48, (w - left - 24) / Math.max(cols.length, 1)));
    const maxCount = Math.max.apply(null, cols.map(function (c) { return c.count; }).concat([1]));
    const setSizes = spec.setSizes || [];
    const maxSet = Math.max.apply(null, setSizes.concat([1]));
    ctx.fillStyle = '#d97757';
    cols.forEach(function (c, i) {
      const bh = (c.count / maxCount) * (barH - 16);
      const x = left + i * colW + 4;
      ctx.fillRect(x, top + barH - bh, Math.max(8, colW - 10), bh);
      ctx.fillStyle = dark ? '#f3f1ea' : '#141413';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(c.count), x + (colW - 10) / 2, top + barH - bh - 4);
      ctx.fillStyle = '#d97757';
    });
    const rowH = Math.min(22, Math.max(12, (h - matrixTop - 16) / Math.max(sets.length, 1)));
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = dark ? '#f3f1ea' : '#141413';
    sets.forEach(function (s, si) {
      const y = matrixTop + si * rowH + rowH / 2;
      if (setSizes[si] != null) {
        const bw = (setSizes[si] / maxSet) * 42;
        ctx.fillStyle = '#4C78A8';
        ctx.fillRect(left - 58, y - 4, bw, 8);
      }
      ctx.fillStyle = dark ? '#f3f1ea' : '#141413';
      ctx.fillText(String(s).slice(0, 12), left - 8, y);
    });
    ctx.fillStyle = '#6e6c64';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('左侧条为集合大小', 16, h - 10);
    cols.forEach(function (c, i) {
      const x = left + i * colW + colW / 2;
      let prev = null;
      c.flags.forEach(function (on, si) {
        const y = matrixTop + si * rowH + rowH / 2;
        if (on) {
          if (prev != null) {
            ctx.strokeStyle = '#141413';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, prev);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          prev = y;
        }
      });
      c.flags.forEach(function (on, si) {
        const y = matrixTop + si * rowH + rowH / 2;
        ctx.beginPath();
        ctx.fillStyle = on ? '#141413' : '#d9d6cc';
        ctx.arc(x, y, Math.min(6, rowH / 3), 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  function drawDot(ctx, spec, w, h, opts) {
    const dark = opts.theme === 'dark';
    drawTitle(ctx, opts.title, w, dark);
    const items = spec.items || [];
    const left = 200;
    const top = 48;
    const right = 24;
    const rowH = Math.max(16, Math.min(28, (h - top - 28) / Math.max(items.length, 1)));
    const xs = items.map(function (d) { return spec.xName === 'GeneRatio' ? d.ratio : d.score; }).filter(function (v) { return v != null; });
    const min = Math.min.apply(null, xs.concat([0]));
    const max = Math.max.apply(null, xs.concat([1]));
    const span = (max - min) || 1;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = dark ? '#f3f1ea' : '#141413';
    items.forEach(function (d, i) {
      const y = top + i * rowH + rowH / 2;
      ctx.fillText(String(d.term).slice(0, 28), left - 8, y);
      const xVal = spec.xName === 'GeneRatio' ? d.ratio : d.score;
      if (xVal == null) return;
      const x = left + ((xVal - min) / span) * (w - left - right);
      const radius = 4 + Math.sqrt(Math.max(d.count, 1));
      const scores = items.map(function (d) { return d.score; }).filter(function (v) { return v != null; });
      const sMin = Math.min.apply(null, scores.concat([0]));
      const sMax = Math.max.apply(null, scores.concat([1]));
      const t = (d.score - sMin) / ((sMax - sMin) || 1);
      ctx.beginPath();
      ctx.fillStyle = sequential(t);
      ctx.arc(x, y, Math.min(radius, rowH / 2), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = dark ? '#b0aea5' : '#6e6c64';
    ctx.textAlign = 'center';
    ctx.fillText(spec.xName || '', (left + w - right) / 2, h - 10);
  }

  function draw(prepared, opts) {
    const w = (opts && opts.width) || 800;
    const h = (opts && opts.height) || 520;
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = opts && opts.theme === 'dark' ? '#171716' : '#faf9f5';
    ctx.fillRect(0, 0, w, h);
    if (prepared.canvasKind === 'heatmap') drawHeatmap(ctx, prepared.spec, w, h, opts || {});
    else if (prepared.canvasKind === 'upset') drawUpset(ctx, prepared.spec, w, h, opts || {});
    else if (prepared.canvasKind === 'godot') drawDot(ctx, prepared.spec, w, h, opts || {});
    else if (prepared.canvasKind === 'volcano' || prepared.canvasKind === 'ma') drawScatterGuide(ctx, prepared.spec, w, h, opts || {});
    return canvas;
  }

  return { draw: draw, paintDendrogram: paintDendrogram };
});
