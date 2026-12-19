// 《自然灾害》：课件里写出来的结论，逐条用数据核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import * as C from '../courseware/09-hazards/cold-core.js';
import * as Q from '../courseware/09-hazards/quake-core.js';
import * as G from '../courseware/09-hazards/gully-core.js';
import { Field } from '../shared/terrain/field.js';
const file = (f) => readFileSync(new URL(`../courseware/09-hazards/assets/${f}`, import.meta.url)), json = (f) => JSON.parse(file(f));
/** 读 8 位 PNG 的像素：{ w, h, c 通道数, d } */
function png(b) {
  let p = 8, w, h, t; const z = []; while (p < b.length) { const n = b.readUInt32BE(p), k = b.toString('latin1', p + 4, p + 8), q = b.subarray(p + 8, p + 8 + n); if (k === 'IHDR') { w = q.readUInt32BE(0); h = q.readUInt32BE(4); assert.equal(q[8], 8); t = q[9]; } if (k === 'IDAT') z.push(q); p += n + 12; }
  const c = { 0: 1, 2: 3, 6: 4 }[t], r = inflateSync(Buffer.concat(z)), L = w * c, d = new Uint8Array(L * h);
  for (let y = 0; y < h; y++) { const f = r[y * (L + 1)]; for (let x = 0; x < L; x++) { const a = x >= c ? d[y * L + x - c] : 0, u = y ? d[(y - 1) * L + x] : 0, e = x >= c && y ? d[(y - 1) * L + x - c] : 0, s = a + u - e, A = Math.abs(s - a), B = Math.abs(s - u), E = Math.abs(s - e); d[y * L + x] = r[y * (L + 1) + 1 + x] + [0, a, u, (a + u) >> 1, A <= B && A <= E ? a : B <= E ? u : e][f]; } } return { w, h, c, d };
}
const T = json('tracks.json'), S = T.storms, share = (f) => S.filter(f).length / S.length;

test('台风生成在热带洋面，不在赤道上', () => { assert.equal(S.length, 608); assert.ok(share((s) => s[3][0] >= 50 && s[3][0] <= 235) > .85); assert.ok(share((s) => s[3][0] < 50) < .05); });
test('台风多数向西或西北走，北上以后常转向东北', () => {
  const start = share((s) => s[3].length > 8 && s[3][9] < s[3][1]); assert.ok(start > .65, `向西 ${start}`); assert.ok(share((s) => s[3][s[3].length - 2] > s[3][0]) > .85);
  let e = 0, n = 0; for (const s of S) for (let i = 2; i < s[3].length; i += 2) if (s[3][i - 2] > 320) { n++; if (s[3][i + 1] > s[3][i - 1]) e++; } assert.ok(e / n > .75, `32°N 以北向东 ${e / n}`);
});
test('台风夏秋季最多：7—10 月占一半以上，8 月最多', () => { const m = Array(12).fill(0); S.forEach((s) => m[s[1] - 1]++); assert.equal(m.indexOf(Math.max(...m)), 7); assert.ok((m[6] + m[7] + m[8] + m[9]) / S.length > .6); assert.ok(m[0] + m[1] + m[2] < 30); });

const F = C.unpack(new Uint8Array(file('cold.bin')));
const AT = json('cold-spots.json'), low = C.SPOTS.map((p) => C.lowest(AT[p.name]));
test('寒潮由北向南推进，海南岛也降温', () => {
  assert.deepEqual(low.map((i) => C.when(i).d), [22, 23, 24, 24, 24]); const h = AT['海南岛']; assert.ok(h[C.BASE] - h[low[4]] > 10);
  const z = (i) => { for (let la = 45; la > 15; la -= .25) if (C.sample(F, i, la, 113) > 0) return la; return 15; }; assert.ok(z(8) - z(26) > 5);
});
test('寒潮：五个地名旁边的气温和气象站实测（NOAA GSOD 日平均）相差不到 2 ℃', () => {
  // 20 日到 24 日的日平均，站点依次是二连浩特 53068、陵县 54715、武汉 57494、郴州 57972、琼海 59855
  const real = { 蒙古高原: [-23.1, -25.7, -28.8, -28.2, -19.5], 华北平原: [-2.9, -1.9, -10.6, -14.4, -10.3], 长江中下游平原: [2.1, 1.3, 0, -1.4, -3.1], 南岭: [3.8, .6, .1, -1.2, -.9], 海南岛: [23.1, 24.1, 20.1, 11.3, 8.4] };
  for (const [n, d] of Object.entries(real)) d.forEach((v, k) => assert.ok(Math.abs(C.series(AT[n], 10 + k * 4) - v) < 2, `${n} ${20 + k} 日：课件 ${AT[n][10 + k * 4]}，实测 ${v}`));
  for (const p of C.SPOTS) for (let i = 8; i < 30; i++) assert.ok(Math.abs(C.sample(F, i, p.lat, p.lon) - AT[p.name][i]) < 1.6, `${p.name} ${i}`); // 颜色图层和地名旁边的数对得上
});
test('寒潮：24 日的 0 ℃ 线在南岭和它北边一点（北纬 24.5—27.5 度）', () => { const L = C.zero(F, 26); for (const lo of [107, 110, 113, 116, 119]) { let m = 99; for (const l of L) for (let k = 1; k < l.length; k++) if ((l[k][1] - lo) * (l[k - 1][1] - lo) <= 0) m = Math.min(m, l[k][0]); assert.ok(m >= 24.5 && m <= 27.5, `${lo}°E ${m}`); } });
test('台风逐年个数与日本气象厅一致（2018、2019 年各 29 个），云图上的名字只在达到 8 级风时出现', () => {
  const y = (v) => S.filter((s) => s[0] === v).length; assert.equal(y(2018), 29); assert.equal(y(2019), 29); const m = Array(12).fill(0); S.forEach((s) => m[s[1] - 1]++); assert.deepEqual(m, [9, 7, 6, 13, 25, 46, 87, 135, 121, 84, 52, 23]);
  const on = (k) => [5, 6, 7, 8, 9, 10].filter((d) => T[k].some((p) => p[0] === `08-${String(d).padStart(2, '0')} 06` && p[3] >= 35)); assert.deepEqual([on('lekima'), on('krosa'), on('francisco')], [[5, 6, 7, 8, 9, 10], [6, 7, 8, 9, 10], [5, 6]]);
});
test('地震预警：甲地正好提前 5 秒，立体图和平面图一致', () => { const s = readFileSync(new URL('../courseware/09-hazards/scenes/s3-quake.js', import.meta.url), 'utf8'), km = +/'甲地', (\d+)/.exec(s)[1]; assert.equal(Q.lead(km), 5); });
test('地震预警：越远时间越多，盲区在 20—30 千米之间', () => { assert.ok(Q.lead(200) > Q.lead(100) && Q.lead(100) > 0 && Q.lead(10) < 0); assert.ok(Q.BLIND >= 20 && Q.BLIND <= 30); assert.ok(Math.abs(Q.lead(Q.BLIND)) < 1e-9); });

const meta = json('meta.json'), n = 480, f = png(file('flow.png')), dp = png(file('depth.png')), g = png(file('gully.png')), N = n * n, M = { n, size: meta.gully.size, T: new Float32Array(N), Q: new Float32Array(N), D: new Float32Array(N) }, H = new Float32Array(N);
for (let i = 0; i < N; i++) { M.T[i] = (f.d[i * f.c] * 256 + f.d[i * f.c + 1]) / 65535 * meta.flow.top; M.Q[i] = f.d[i * f.c + 2] / 255 * 4; M.D[i] = dp.d[i * dp.c] / 10; H[i] = meta.gully.base + (g.d[i * g.c] * 256 + g.d[i * g.c + 1]) * meta.gully.unit; }
const land = new Field({ w: n, h: n, data: H, width: meta.gully.size });
test('泥石流顺着沟谷往下走：主线的高程一路降低', () => { for (let d = 200; d < 4000; d += 200) assert.ok(land.at(...G.onStem(meta.stem, d)) > land.at(...G.onStem(meta.stem, d - 200)) - 1, `${d} 米`); });
test('雨越大，泥石流冲到的范围越大', () => { const a = G.RAIN.map((r) => { let k = 0; for (let i = 0; i < N; i++) if (M.Q[i] < r.size) k++; return k; }); for (let i = 1; i < 4; i++) assert.ok(a[i] > a[i - 1] * 1.2); });
test('逃生：试跑的三个起点，往两侧跑都安全，顺沟跑都会被追上', () => {
  const end = (d0, w) => ({ dir: w.dir, ...G.escape(M, land, w.pts, d0, 1.08) });
  for (const d0 of [2400, 1800, 2100]) {
    const p = G.onStem(meta.stem, d0), a = G.onStem(meta.stem, d0 + 90), b = G.onStem(meta.stem, d0 - 90), up = Math.atan2(a[1] - b[1], a[0] - b[0]);
    for (const s of [1, -1]) { const t = up + s * Math.PI / 2, r = end(d0, G.path(M, meta.stem, d0, [p[0] + Math.cos(t) * 420, p[1] + Math.sin(t) * 420])); assert.equal(r.dir, 'side'); assert.ok(!r.caught && r.time > 0, `${d0} ${s}`); }
    for (const [dir, d] of [['down', d0 - 300], ['up', d0 + 300]]) { const r = end(d0, G.path(M, meta.stem, d0, G.onStem(meta.stem, d))); assert.equal(r.dir, dir); assert.ok(r.caught, `${d0} ${dir}`); }
  }
  // “往哪个方向跑”一步里的四个人
  const q = G.onStem(meta.stem, 2400); for (const [to, lost] of [[G.onStem(meta.stem, 2100), true], [G.onStem(meta.stem, 2700), true], [[q[0] + 285, q[1] + 165], false], [[q[0] - 285, q[1] + 165], false]]) assert.equal(end(2400, G.path(M, meta.stem, 2400, to, 330)).caught, lost, to.join());
});

test('只演示、不出题：没有答题和计分的调用，标题不是问句', () => {
  const dir = new URL('../courseware/09-hazards/scenes/', import.meta.url); for (const f of readdirSync(dir)) { const t = readFileSync(new URL(f, dir), 'utf8'); assert.ok(!/guess|shell\.game|game\./.test(t), f); for (const m of t.matchAll(/(?:title|question): '([^']*)'/g)) assert.ok(!/[？?]/.test(m[1]), m[1]); }
});
