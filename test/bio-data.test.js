const assert = require('assert');
const Bio = require('../js/bio-data');

function close(a, b, eps) {
  assert.ok(Math.abs(a - b) < (eps || 1e-6), a + ' !~ ' + b);
}

const volcanoRows = [
  { gene: 'BRCA1', log2FoldChange: 2.4, pvalue: 0.00001, padj: 0.0004, baseMean: 520 },
  { gene: 'TP53', log2FoldChange: 1.8, pvalue: 0.0002, padj: 0.003, baseMean: 800 },
  { gene: 'MYC', log2FoldChange: 3.1, pvalue: 0.0000004, padj: 0.00002, baseMean: 1400 },
  { gene: 'EGFR', log2FoldChange: -2.2, pvalue: 0.00003, padj: 0.001, baseMean: 640 },
  { gene: 'CDKN1A', log2FoldChange: -1.5, pvalue: 0.0004, padj: 0.008, baseMean: 300 },
  { gene: 'GAPDH', log2FoldChange: 0.2, pvalue: 0.6, padj: 0.9, baseMean: 5000 },
  { gene: 'ACTB', log2FoldChange: -0.1, pvalue: 0.4, padj: 0.8, baseMean: 4800 },
  { gene: 'VEGFA', log2FoldChange: 1.2, pvalue: 0.02, padj: 0.04, baseMean: 700 },
  { gene: 'TNF', log2FoldChange: -2.8, pvalue: 0.000002, padj: 0.0001, baseMean: 210 },
  { gene: 'IL6', log2FoldChange: 0.4, pvalue: 0.08, padj: 0.2, baseMean: 180 }
];

const volcanoDet = Bio.detect(volcanoRows);
assert.strictEqual(volcanoDet.roles.log2fc, 'log2FoldChange');
assert.strictEqual(volcanoDet.roles.padj, 'padj');
assert.strictEqual(volcanoDet.roles.gene, 'gene');
assert.ok(volcanoDet.suggestions.indexOf('volcano') !== -1);
assert.ok(volcanoDet.suggestions.indexOf('ma') !== -1);
assert.strictEqual(volcanoDet.shape, 'table');

const volcano = Bio.prepare('volcano', volcanoRows, { fcThreshold: 1, pThreshold: 0.05, title: 'v' });
assert.strictEqual(volcano.error, undefined);
assert.strictEqual(volcano.summary.up, 4);
assert.strictEqual(volcano.summary.down, 3);
assert.strictEqual(volcano.summary.ns, 3);
assert.ok(volcano.summary.topUp.indexOf('MYC') !== -1);
assert.ok(volcano.summary.topDown.indexOf('TNF') !== -1);
assert.strictEqual(volcano.canvasKind, 'volcano');
assert.deepStrictEqual(volcano.spec.guides.x, [1, -1]);
assert.strictEqual(volcano.spec.guides.y.length, 1);
assert.ok(volcano.spec.guides.y[0] > 1);
assert.ok(volcano.antvFields.data.every(function (d) { return typeof d.x === 'number' && typeof d.y === 'number' && d.group; }));
const myc = volcano.spec.points.find(function (p) { return p.label === 'MYC'; });
assert.ok(myc.y > 4);

const ma = Bio.prepare('ma', volcanoRows, {});
assert.strictEqual(ma.canvasKind, 'ma');
assert.deepStrictEqual(ma.spec.guides.y, [1, -1, 0]);
const gapdh = ma.spec.points.find(function (p) { return p.label === 'GAPDH'; });
assert.ok(gapdh.x > 3);
close(gapdh.y, 0.2, 1e-6);
assert.strictEqual(gapdh.group, '不显著');

const sales = [{ category: '华东', value: 10, group: '2023' }, { category: '华南', value: 8, group: '2023' }];
assert.ok(Bio.detect(sales).suggestions.indexOf('volcano') === -1);

const heatRows = [
  { gene: 'G1', A1: 5, A2: 5, B1: 0, B2: 0 },
  { gene: 'G2', A1: 0, A2: 0, B1: 5, B2: 5 },
  { gene: 'G3', A1: 1, A2: 1, B1: 1, B2: 1 },
  { gene: 'G4', A1: 2, A2: 2, B1: 2, B2: 2 },
  { gene: 'G5', A1: 3, A2: 3, B1: 3, B2: 3 }
];
const heatDet = Bio.detect(heatRows);
assert.strictEqual(heatDet.shape, 'matrix');
assert.ok(heatDet.suggestions.indexOf('heatmap') !== -1);
assert.ok(heatDet.suggestions.indexOf('pca') !== -1);

const rawHeat = Bio.prepare('heatmap', heatRows, { topN: 10 });
assert.strictEqual(rawHeat.summary.zscore, false);
assert.ok(rawHeat.spec.clusterLabel.indexOf('原始数值') !== -1);
assert.ok(rawHeat.spec.rowTree && rawHeat.spec.colTree);
function contiguous(names, group) {
  const idx = group.map(function (name) { return names.indexOf(name); }).sort(function (a, b) { return a - b; });
  return idx[idx.length - 1] - idx[0] === idx.length - 1;
}
assert.ok(contiguous(rawHeat.spec.genes, ['G3', 'G4', 'G5']));
assert.ok(contiguous(rawHeat.spec.samples, ['A1', 'A2']));
assert.ok(contiguous(rawHeat.spec.samples, ['B1', 'B2']));
const flatCell = rawHeat.spec.matrix.some(function (row) { return row.indexOf(5) !== -1; });
assert.strictEqual(flatCell, true);

const heat = Bio.prepare('heatmap', heatRows, { topN: 3, zscore: true });
assert.strictEqual(heat.engine, 'canvas');
assert.strictEqual(heat.canvasKind, 'heatmap');
assert.strictEqual(heat.spec.genes.length, 3);
assert.strictEqual(heat.summary.truncated, true);
assert.ok(heat.spec.genes.indexOf('G1') !== -1);
assert.ok(heat.spec.genes.indexOf('G2') !== -1);

const pca = Bio.prepare('pca', heatRows, {});
assert.strictEqual(pca.summary.computed, true);
const byLabel = {};
pca.spec.points.forEach(function (p) { byLabel[p.label] = p; });
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
assert.ok(dist(byLabel.A1, byLabel.A2) < dist(byLabel.A1, byLabel.B1));
assert.ok(pca.summary.varExp[0] > 0.5);

const eigen = Bio.eigenSymmetric([[2, 1], [1, 2]]);
const vals = eigen.values.slice().sort(function (a, b) { return a - b; });
close(vals[0], 1);
close(vals[1], 3);

const scoreRows = [
  { sample: 'WT_1', PC1: -2, PC2: 0.2, group: 'WT' },
  { sample: 'KO_1', PC1: 2, PC2: -0.2, group: 'KO' }
];
const score = Bio.prepare('pca', scoreRows, {});
assert.strictEqual(score.summary.computed, false);
assert.deepStrictEqual(score.summary.groups.sort(), ['KO', 'WT']);

const setRows = [
  { gene: 'A', set: 'S1' },
  { gene: 'B', set: 'S1' },
  { gene: 'B', set: 'S2' },
  { gene: 'C', set: 'S2' },
  { gene: 'D', set: 'S3' },
  { gene: 'B', set: 'S3' }
];
const venn = Bio.prepare('gene_venn', setRows, {});
assert.strictEqual(venn.engine, 'antv');
const single = {};
venn.antvFields.data.forEach(function (d) { if (d.sets.length === 1) single[d.sets[0]] = d.value; });
assert.strictEqual(single.S1, 2);
assert.strictEqual(single.S2, 2);
const pair = venn.antvFields.data.find(function (d) { return d.sets.length === 2 && d.sets.indexOf('S1') !== -1 && d.sets.indexOf('S2') !== -1; });
assert.strictEqual(pair.value, 1);

const upset = Bio.prepare('upset', setRows, { topN: 6 });
assert.strictEqual(upset.canvasKind, 'upset');
assert.ok(upset.spec.columns[0].count >= 1);

const goRows = [
  { term: 'DNA repair', count: 18, padj: 0.00001, geneRatio: '18/120', category: 'BP' },
  { term: 'MAPK signaling pathway', count: 6, padj: 0.01, geneRatio: '6/80', category: 'KEGG' }
];
assert.strictEqual(Bio.parseRatio('18/120'), 0.15);
const go = Bio.prepare('go_dot', goRows, { topN: 10 });
assert.strictEqual(go.canvasKind, 'godot');
assert.strictEqual(go.spec.xName, 'GeneRatio');
assert.ok(Math.abs(go.spec.items[0].ratio - 0.15) < 1e-9);
const bar = Bio.prepare('go_bar', goRows, {});
assert.strictEqual(bar.engine, 'antv');
assert.strictEqual(bar.antvFields.data[0].category, 'DNA repair');

const box = Bio.prepare('expr_box', [
  { gene: 'G', sample: 'WT_1', group: 'WT', expression: 8 },
  { gene: 'G', sample: 'KO_1', group: 'KO', expression: 2 }
], {});
assert.strictEqual(box.engine, 'antv');
assert.deepStrictEqual(box.summary.groups.map(function (g) { return g.name; }).sort(), ['KO', 'WT']);

const profile = Bio.profile(volcanoRows);
assert.strictEqual(profile.preview.length, 10);
assert.strictEqual(profile.stats.log2FoldChange.type, 'number');
assert.ok(!JSON.stringify(profile).includes('DEEPSEEK'));

console.log('bio-data tests passed');
