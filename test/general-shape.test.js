const assert = require('assert');
const Shape = require('../js/general-shape');

const hist = Shape.shape('histogram', [{ score: 1 }, { score: 2 }, { score: 3 }], {});
assert.deepStrictEqual(hist.data, [1, 2, 3]);

const dual = Shape.shape('dual_axes', [
  { month: '1月', sales: 120, profit_rate: 80 },
  { month: '2月', sales: 150, profit_rate: 85 }
], {});
assert.deepStrictEqual(dual.categories, ['1月', '2月']);
assert.strictEqual(dual.series[0].type, 'column');
assert.strictEqual(dual.series[1].type, 'line');
assert.deepStrictEqual(dual.series[0].data, [120, 150]);

const graph = Shape.shape('network_graph', [
  { node_type: 'node', name: 'Alice' },
  { node_type: 'node', name: 'Bob' },
  { node_type: 'edge', name: 'Alice-Bob' }
], {});
assert.strictEqual(graph.data.nodes.length, 2);
assert.strictEqual(graph.data.edges[0].source, 'Alice');
assert.strictEqual(graph.data.edges[0].target, 'Bob');

const venn = Shape.shape('venn', [{ label: 'A', value: 3, sets: 'A,B' }], {});
assert.deepStrictEqual(venn.data[0].sets, ['A', 'B']);

const line = Shape.shape('line', [{ time: '2024-01', value: 1, group: 'A' }], {});
assert.strictEqual(line.data[0].time, '2024-01');

console.log('general-shape tests passed');
