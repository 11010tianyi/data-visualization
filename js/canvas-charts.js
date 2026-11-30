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

  function drawHeatmap(ctx, spec, w, h, opts) {
    const dark = opts.theme === 'dark';
    drawTitle(ctx, opts.title, w, dark);
    const genes = spec.genes || [];
    const samples = spec.samples || [];
    const left = 108;
    const top = 44;
    const legendW = 16;
    const right = 36;
    const bottom = samples.some(function (s) { return String(s).length > 4; }) ? 64 : 42;
    const cw = Math.max(8, (w - left - right - legendW - 12) / Math.max(samples.length, 1));
    const ch = Math.max(8, (h - top - bottom) / Math.max(genes.length, 1));
    const z = !!spec.zscore || ((spec.min || 0) < 0 && (spec.max || 0) > 0);
    const min = z ? -2.5 : spec.min;
    const max = z ? 2.5 : spec.max;
    const span = (max - min) || 1;
    genes.forEach(function (g, gi) {
      samples.forEach(function (_, si) {
        const v = spec.matrix[gi][si];
        if (v == null) return;
        const t = (Math.max(min, Math.min(max, v)) - min) / span;
        ctx.fillStyle = z ? diverging(t) : sequential(t);
        ctx.fillRect(left + si * cw, top + gi * ch, Math.ceil(cw), Math.ceil(ch));
      });
    });
    ctx.fillStyle = dark ? '#d5d2c8' : '#333';
    ctx.font = (genes.length > 30 ? 8 : 11) + 'px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    genes.forEach(function (g, gi) {
      ctx.fillText(String(g).slice(0, 16), left - 6, top + gi * ch + ch / 2);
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
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = z ? diverging(1 - i / 79) : sequential(1 - i / 79);
      ctx.fillRect(lx, top + i * ((genes.length * ch) / 80), legendW, (genes.length * ch) / 80 + 1);
    }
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
      ctx.fillText(String(s).slice(0, 16), left - 8, matrixTop + si * rowH + rowH / 2);
    });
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
      ctx.beginPath();
      ctx.fillStyle = d.category === 'KEGG' ? '#4C78A8' : '#E64B35';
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
    return canvas;
  }

  return { draw: draw };
});
