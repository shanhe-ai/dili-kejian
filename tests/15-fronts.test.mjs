// 《天气系统》的计算部分：方向、过境曲线、雨区、等压线图和讲解文字是否一致
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KIND, CASE, HOURS, rainAt, frontAt, dAt, tempAt, pressAt, rainNow, phases, spin, deflect, windName, streamline, land } from '../courseware/15-fronts/core.js';
import { MAPS, MX, MY, STEP, BAND, pressure, force, wind, weatherOf, toFront, contours } from '../courseware/15-fronts/field.js';

test('气旋：北半球逆时针、南半球顺时针；反气旋相反', () => {
  assert.equal(spin('low', 'N'), 1); assert.equal(spin('low', 'S'), -1); assert.equal(spin('high', 'N'), -1); assert.equal(spin('high', 'S'), 1);
});
test('流线：气旋流向中心、反气旋流向四周，转向与 spin 一致', () => {
  for (const t of ['low', 'high']) for (const h of ['N', 'S']) {
    const p = streamline(t, h, .3), a = p[0], b = p[p.length - 1], r = (q) => Math.hypot(...q); assert.equal(r(b) < r(a), t === 'low');
    for (let i = 1; i < p.length; i++) assert.equal(Math.sign(p[i - 1][0] * p[i][1] - p[i - 1][1] * p[i][0]), spin(t, h));
  }
  const s = streamline('low', 'N', .3, 1, .2, 0); for (const q of s) assert.ok(Math.abs(Math.atan2(q[1], q[0]) - .3) < 1e-9); // 没有地转偏向力就走直线
});
test('风向名称是风的来向；北半球向右偏、南半球向左偏', () => {
  assert.equal(windName([0, -1]), '北风'); assert.equal(windName([1, -1]), '西北风'); assert.equal(windName([-1, -1]), '东北风'); assert.equal(windName([1, 0]), '西风');
  assert.ok(deflect([1, 0], 'N')[1] < 0); assert.ok(deflect([1, 0], 'S')[1] > 0);
});
test('冷锋雨区多在锋后且较窄；暖锋雨区在锋前且较宽', () => {
  const span = (k) => { let a = null, b = null; for (let d = -2; d < 8; d += .01) if (rainAt(KIND[k], d) > .02) { a = a === null ? d : a; b = d; } return [a, b]; };
  const c = span('cold'), w = span('warm'); assert.ok(c[1] > 4 * Math.abs(Math.min(c[0], 0))); assert.ok(w[0] >= -.06); assert.ok(w[1] - w[0] > 1.5 * (c[1] - c[0])); // d 为正是冷气团一侧：冷锋的后方、暖锋的前方
  assert.equal(KIND.cold.side, 1); assert.equal(KIND.warm.side, -1); // 锋都从左向右移动
  assert.ok(KIND.cold.A > KIND.warm.A); // 冷锋坡度较大
});
test('锋从左向右经过甲地，t = 0 时锋线正好在甲地', () => { for (const k of ['cold', 'warm']) { assert.equal(frontAt(k, 0), 0); assert.ok(frontAt(k, 1) > 0); } assert.ok(dAt('cold', 3) > 0); assert.ok(dAt('warm', -3) > 0); });
test('冷锋过后降温升压；暖锋过后升温降压', () => {
  for (const c of Object.values(CASE)) { const H = HOURS[c.kind], cold = c.kind === 'cold'; assert.equal(tempAt(c, H) < tempAt(c, -H), cold); assert.equal(pressAt(c, H) > pressAt(c, -H), cold); const [a, b] = phases(c); assert.ok(a <= 0 && b >= 0); if (cold) assert.ok(b > Math.abs(a)); else assert.ok(Math.abs(a) > b); assert.equal(rainNow(c, -H), 0); assert.ok(rainNow(c, H) < .012); }
  let m = 1e9, at = 0; for (let t = -12; t <= 12; t += .1) { const p = pressAt(CASE.cold, t); if (p < m) { m = p; at = t; } } assert.ok(Math.abs(at) < .6); // 冷锋：锋线经过时气压最低
});
test('等压线：数值是 5 的倍数，线上的气压与数值相符', () => {
  for (const m of Object.values(MAPS)) for (const l of contours(m)) { assert.equal(l.v % STEP, 0); for (let i = 0; i < l.pts.length; i += 7) assert.ok(Math.abs(pressure(m, ...l.pts[i]) - l.v) < .9, `${l.v}`); }
});
test('等压线图上的风向：高压在西、低压在东时，中间吹西北风', () => {
  assert.equal(wind(MAPS.pair, 0, 0).name, '西北风'); const f = force(MAPS.pair, 0, 0).dir; assert.ok(f[0] > .97);
  assert.ok(wind(MAPS.dense, -2.2, .2).k > 2 * wind(MAPS.dense, 1.8, .4).k); // 等压线密的地方风大
});
test('锋线在低压槽里：槽线上的气压比两侧低，两侧气流向槽线流动', () => {
  for (const k of ['cold', 'warm', 'still', 'cyclone']) for (const f of MAPS[k].f) for (const t of [.4, .6]) {
    const i = Math.round((f.pts.length - 1) * t), p = f.pts[i], a = f.pts[i - 1], b = f.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], at = (d) => pressure(MAPS[k], p[0] + n[0] * d, p[1] + n[1] * d);
    assert.ok(at(0) < at(.35) && at(0) < at(-.35), `${k} ${t}`);
    for (const d of [.3, -.3]) { const g = force(MAPS[k], p[0] + n[0] * d, p[1] + n[1] * d).dir; assert.ok((g[0] * n[0] + g[1] * n[1]) * d < 0, `${k} 流向槽线`); }
  }
});
test('冷暖气团的位置：冷锋的冷气团在后（西），暖锋的冷气团在前（东）', () => {
  assert.ok(toFront(MAPS.cold.f[0], -4, 0).d > 0 && toFront(MAPS.cold.f[0], 1, 0).d < 0); assert.ok(toFront(MAPS.warm.f[0], 2, 0).d > 0 && toFront(MAPS.warm.f[0], -3, 0).d < 0); assert.ok(BAND.warm[1] > BAND.cold[1]);
  assert.ok(toFront(MAPS.still.f[0], 0, 2).d > 0); // 准静止锋：冷气团在北
});
const run = (k, x, y) => { const m = MAPS[k], o = []; for (let s = 0; s <= m.v; s += .05) { const w = weatherOf(m, x, y, s), t = (w.rain ? '雨' : '晴') + w.air[0]; if (t !== o[o.length - 1]) o.push(t); } return o; };
test('天气系统向东移动，甲地的天气变化与讲解一致', () => {
  assert.deepEqual(run('cold', 1.4, .9), ['晴暖', '雨冷', '晴冷']); const w = run('warm', 2, -.4); assert.deepEqual(w, ['晴冷', '雨冷', '晴暖']);
  const c = run('cyclone', 2.7, -.1); assert.deepEqual(c, ['晴冷', '雨冷', '晴暖', '雨冷', '晴冷']);
});
test('图上的地点和中心都在图框里', () => { for (const m of Object.values(MAPS)) for (const c of m.c.filter((q) => Math.abs(q[2]) > 14)) assert.ok(Math.abs(c[0]) < MX && Math.abs(c[1]) < MY); });
test('昆明到贵阳一带的地面：左高右低，贵阳的高度是昆明的一半多一点，着色器用同样的参数', () => {
  const k = land(-4.1), g = land(2); assert.equal(k, 1); assert.ok(g / k > .5 && g / k < .65); for (let x = -6; x < 6; x += .1) assert.ok(land(x + .1) <= land(x) + 1e-9);
  const src = readFileSync(new URL('../courseware/15-fronts/front.js', import.meta.url), 'utf8'); assert.ok(src.includes('smoothstep(-2.6, 1.4, x)') && src.includes('smoothstep(3., 6., x)'));
});
