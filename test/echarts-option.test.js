const assert = require('assert');
const EChartsOpts = require('../js/echarts-options');
const Bio = require('../js/bio-data');

const line = EChartsOpts.fromGeneral('line', [
  { time: '2024-01', value: 1, group: 'A' },
  { time: '2024-02', value: 2, group: 'A' },
  { time: '2024-01', value: 3, group: 'B' }
], { title: '趋势', theme: 'academy' });
assert.strictEqual(line.series.length, 2);
assert.strictEqual(line.series[0].type, 'line');
assert.ok(line.dataZoom && line.dataZoom.length >= 1);
assert.strictEqual(line.title.text, '趋势');

const rows = [
  { gene: 'A', log2FoldChange: 2, padj: 0.01 },
  { gene: 'B', log2FoldChange: -2, padj: 0.01 },
  { gene: 'C', log2FoldChange: 0.1, padj: 0.5 }
];
const prepared = Bio.prepare('volcano', rows, { fcThreshold: 1, pThreshold: 0.05 });
const volcano = EChartsOpts.fromPrepared('volcano', prepared, { title: '火山', theme: 'default' });
assert.ok(volcano.series.some(function (s) { return s.type === 'scatter'; }));
assert.ok(volcano.series[0].markLine);
assert.strictEqual(volcano.series[0].markLine.data.length, 3);
const maPrepared = Bio.prepare('ma', rows.map(function (r) { return Object.assign({ baseMean: 100 }, r); }), { fcThreshold: 1, pThreshold: 0.05 });
const ma = EChartsOpts.fromPrepared('ma', maPrepared, { title: 'MA', theme: 'default' });
assert.strictEqual(ma.series[0].markLine.data.length, 3);

const heat = Bio.prepare('heatmap', [
  { gene: 'G', S1: 1, S2: 2, S3: 3, S4: 4 }
], { zscore: true, topN: 10 });
const heatOpt = EChartsOpts.fromPrepared('heatmap', heat, { title: '热图', theme: 'dark' });
assert.strictEqual(heatOpt.series[0].type, 'heatmap');
assert.strictEqual(heatOpt.backgroundColor, '#171716');

const box = EChartsOpts.quartiles([1, 2, 3, 4, 100]);
assert.strictEqual(box.box.length, 5);
assert.ok(box.outliers.indexOf(100) !== -1);

console.log('echarts option tests passed');
