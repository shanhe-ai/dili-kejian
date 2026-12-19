// 《岩石圈物质循环》：八条转化的进出数、地表演化的趋势、剖面上的岩石位置
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Land } from '../courseware/19-rock-cycle/sim.js';
import { kindAt, bedAt } from '../courseware/19-rock-cycle/strata.js';
const DIR = new URL('../courseware/19-rock-cycle/', import.meta.url), read = (f) => readFileSync(new URL(f, DIR), 'utf8');
const TRIPS = [...read('cycle.js').matchAll(/\{ id: '(\w\w)', a: '(\w)', b: '(\w)', act: '(\w+)'/g)].map((m) => ({ id: m[1], a: m[2], b: m[3], act: m[4] }));

test('八条转化：岩浆三进一出，岩浆岩一进三出，沉积岩和变质岩两进两出', () => {
  assert.equal(TRIPS.length, 8); const d = (k) => [TRIPS.filter((t) => t.b === k).length, TRIPS.filter((t) => t.a === k).length];
  assert.deepEqual(d('m'), [3, 1]); assert.deepEqual(d('i'), [1, 3]); assert.deepEqual(d('s'), [2, 2]); assert.deepEqual(d('t'), [2, 2]);
});
test('作用由去向决定：到岩浆是熔化，到沉积岩是外力作用，到变质岩是变质作用，到岩浆岩是冷却凝固', () => {
  const by = { m: 'melt', s: 'outer', t: 'meta', i: 'cool' }; for (const t of TRIPS) { assert.equal(t.act, by[t.b], t.id); assert.equal(t.id, t.a + t.b); }
});
test('只有内力：起伏越来越大；只有外力：山变低、盆地变浅；两种力同时：山的高度稳定', () => {
  const run = (l, n, i, o) => { for (let k = 0; k < n; k++) l.step(.05, i, o); return l.range(); }, O = { nx: 90, nz: 40 };
  const a = new Land(O), r0 = a.range(), r1 = run(a, 60, 1, 0), r2 = run(a, 60, 1, 0); assert.ok(r1.relief > r0.relief * 2 && r2.relief > r1.relief);
  const b = new Land(O), m = run(b, 150, 1, .15), e = run(b, 150, 0, 1); assert.ok(e.hi < m.hi * .6, `${m.hi} → ${e.hi}`); assert.ok(e.lo > m.lo, `${m.lo} → ${e.lo}`);
  const c = new Land(O), s1 = run(c, 250, 1, 1).hi, s2 = run(c, 80, 1, 1).hi; assert.ok(Math.abs(s2 - s1) < .04, `${s1} → ${s2}`); assert.ok(s2 > .15 && s2 < m.hi);
});
test('标本在剖面上的位置落在对应的岩石里', () => {
  const src = read('rocks.js'), W = JSON.parse(read('assets/world.json')), K = { i: 1, s: 2, t: 3 }, BED = { 砂岩: 0, 页岩: 1, 石灰岩: 2, 砾岩: 3 }; let n = 0; assert.ok(W.river.length > 5);
  for (const m of src.matchAll(/n: '([^']+)', k: '(\w)'.*?at: \[([-.\d]+), ([-.\d]+)\]/g)) { const x = +m[3], y = +m[4], volcano = m[1] === '玄武岩' || m[1] === '浮岩'; assert.equal(kindAt(x, y, 1, volcano ? y - .01 : 1), K[m[2]], m[1]); if (m[1] in BED) assert.equal(bedAt(x, y).t, BED[m[1]], m[1]); n++; }
  assert.equal(n, 11);
});
test('只演示：没有选择题、计分，标题和说明不写问句', () => {
  for (const f of ['common.js', 'index.js', 'cycle.js', ...readdirSync(new URL('scenes/', DIR)).map((f) => 'scenes/' + f)]) { const s = read(f); assert.ok(!/guess|shell\.game/.test(s), f); for (const m of s.matchAll(/(?:title|question): '([^']*)'/g)) assert.ok(!/[？?]/.test(m[1]), m[1]); }
});
