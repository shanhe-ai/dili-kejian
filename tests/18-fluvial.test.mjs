// 《河流地貌》：模型给出的地形要符合课本的结论；算好的地形数据要能完整读出来
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { Film, layers, carve, grown, channels } from '../courseware/18-fluvial/film.js';
import { gorge, sectionOf, FAN, fan, grainAt, FAN_PARTS, fanPart, FP, floodplain, BEND, bendLine, bendland, along, SITE, site, judge, settle, under, drowned, PLAIN, plainland } from '../courseware/18-fluvial/model.js';
import { N, NX, NZ, DX, SX, SY, at, curvature } from '../courseware/18-fluvial/core.js';

const D = new URL('../courseware/18-fluvial/', import.meta.url), L = layers(), sum = (f) => { let s = 0; for (let k = 0; k < N; k++) s += f(k); return s; };
function readPng(name) {
  const b = readFileSync(new URL(`assets/${name}.png`, D)), w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = { 0: 1, 2: 3, 6: 4 }[b[25]], z = []; for (let p = 8; p < b.length;) { const l = b.readUInt32BE(p); if (b.toString('latin1', p + 4, p + 8) === 'IDAT') z.push(b.subarray(p + 8, p + 8 + l)); p += 12 + l; }
  const r = inflateSync(Buffer.concat(z)), s = w * n, o = new Uint8Array(s * h); for (let y = 0; y < h; y++) { const t = r[y * (s + 1)]; for (let x = 0; x < s; x++) { const i = y * s + x, A = x >= n ? o[i - n] : 0, B = y ? o[i - s] : 0, C = x >= n && y ? o[i - s - n] : 0, q = A + B - C, pa = Math.abs(q - A), pb = Math.abs(q - B), pc = Math.abs(q - C); o[i] = r[y * (s + 1) + 1 + x] + [0, A, B, (A + B) >> 1, pa <= pb && pa <= pc ? A : pb <= pc ? B : C][t]; } }
  return { px: o, w, n };
}
const film = (name) => { const meta = JSON.parse(readFileSync(new URL(`assets/${name}.json`, D), 'utf8')), p = readPng(name), f = Film.decode(meta, p.px, p.w, p.n); return { meta, f }; };
/** 某个横剖面：在 level 以上 up 处的宽度，和谷深 */
const width = (s, up) => { const lo = Math.min(...s.map((p) => p[1])); return s.filter((p) => p[1] < lo + up).length * (s[1][0] - s[0][0]); };

test('三种侵蚀分别让河谷变长、变深、变宽', () => {
  const run = (v) => { gorge(L, { len: .3, deep: .4, wide: .1, ...v }); return L.h.slice(); }, a = run({}), cut = (h, x) => Math.min(...sectionOf(h, x).map((p) => p[1]));
  const long = run({ len: .9 }), deep = run({ deep: .95 }), wide = run({ wide: .9 }); const up = [.3, .5, .7, .9, 1.1].some((x) => cut(long, x) < cut(a, x) - .04); assert.ok(up, '溯源侵蚀：上游也切出了沟'); assert.ok(cut(deep, 1.9) < cut(a, 1.9) - .05, '下蚀：谷底更低'); assert.ok(width(sectionOf(wide, 1.9), .06) > width(sectionOf(a, 1.9), .06) * 1.3, '侧蚀：谷底更宽');
});
test('河谷由窄变宽：初期 V 形，后期宽而浅的槽形', () => {
  const { f } = film('valley'), w = [], z = []; for (const t of [.12, .5, 1]) { f.at(t); const s = sectionOf(f.h, 1.6); w.push(width(s, .08)); z.push(Math.max(...s.map((p) => p[1])) - Math.min(...s.map((p) => p[1]))); } assert.ok(w[0] < w[1] && w[1] < w[2] && w[2] > w[0] * 2.5, `谷底宽 ${w}`); assert.ok(z.every(Number.isFinite));
});
test('凹岸水深、流速快；凸岸水浅、流速慢', () => {
  const l = bendLine(), C = curvature(l, 2); bendland(L, l); let n = 0; for (let i = 20; i < C.length - 20; i += 5) { if (Math.abs(C[i]) * BEND.w < .35) continue; const out = C[i] > 0 ? -1 : 1, a = along(l, i, out * BEND.w * .3), b = along(l, i, -out * BEND.w * .3); if ([a, b].some((p) => p.x < .05 || p.x > SX - .05)) continue; const v = (p) => Math.hypot(at(L.fx, p.x, p.y), at(L.fy, p.x, p.y)); const deeper = at(L.h, a.x, a.y) < at(L.h, b.x, b.y), faster = v(a) > v(b); assert.ok(deeper === faster, `点 ${i}`); n += deeper ? 1 : -1; } assert.ok(Math.abs(n) > 10);
  // 外侧（离弯道圆心远的一侧）就是深的一侧
  const i = C.indexOf(Math.max(...C.slice(40, -40))), a = along(l, i, BEND.w * .3), b = along(l, i, -BEND.w * .3), e = along(l, i + 8, 0), s = along(l, i - 8, 0), mx = (e.x + s.x) / 2, my = (e.y + s.y) / 2, far = (p) => Math.hypot(p.x - mx, p.y - my), outer = far(a) > far(b) ? a : b, inner = outer === a ? b : a; assert.ok(at(L.h, outer.x, outer.y) < at(L.h, inner.x, inner.y));
});
test('河曲影片：裁弯以后河道变短，水面只在河道里', () => {
  const { meta, f } = film('meander'), len = (l) => { let s = 0; for (let i = 2; i < l.length; i += 2) s += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]); return s; }; const c = meta.lakes[0].t; assert.ok(len(f.lineAt(c - 12)) > len(f.lineAt(270)) * 1.3, '越来越弯'); assert.ok(len(f.lineAt(c + 18)) < len(f.lineAt(c - 12)), '裁弯变短');
  const r = f.at(600); L.clear(); L.h.set(f.h); carve(L, r.line, { w: meta.w, level: .1845 }); const wet = sum((k) => (L.water[k] > L.h[k] ? 1 : 0)) * DX * DX; assert.ok(wet < len(r.line) * meta.w * 1.6 && wet > .05, `水面 ${wet}`);
});
test('冲积扇：越平缓扇面越大；由扇顶向扇缘颗粒变细', () => {
  const R = [0, .5, 1].map((slope) => fan(L, { slope }).R); assert.ok(R[0] > R[1] && R[1] > R[2]); fan(L, {}); const y = FAN.apex[1], h = [.02, .25, .5].map((d) => at(L.h, FAN.apex[0] + d, y + .03)); assert.ok(h[0] > h[1] && h[1] > h[2]);
  for (let q = 0; q < 1; q += .1) assert.ok(grainAt(q) > grainAt(q + .1)); const pair = new Set(); for (let q = 0; q <= 1; q += .005) { const p = fanPart(q), mm = grainAt(q), g = mm > 2 ? '砾石' : mm > .0625 + 1e-9 ? '沙' : '粉沙、黏土'; pair.add(`${p.name}：${p.grain}`); if (Math.abs(mm - 2) > 1e-6) assert.equal(g, p.grain, `q=${q}`); } assert.deepEqual([...pair], ['扇顶：砾石', '扇中：沙', '扇缘：粉沙、黏土']); assert.equal(FAN_PARTS.length, 3);
});
test('三角洲：陆地一直向海增长', () => { const { meta, f } = film('delta'); let last = -1; for (let t = 0; t <= 1.001; t += .1) { f.at(Math.min(1, t)); const n = sum((k) => (f.h[k] > meta.sea ? 1 : 0)); assert.ok(n >= last * .995, `t=${t}`); last = n; } });
test('三角洲的河道：一开始就有主河道，以后汊道越来越多', () => { const { meta } = film('delta'), n = (t) => meta.branches.filter((b) => grown(b, t)).length; assert.equal(n(0), 1); assert.ok(n(.2) >= 3 && n(.52) > n(.2) && n(1) === meta.branches.length, `${n(0)} ${n(.2)} ${n(.52)} ${n(1)}`); });
test('三角洲的汊道都通到海里，或者汇进别的河道', () => {
  const { meta, f } = film('delta'); for (const t of [.3, .52, .8, 1]) { f.at(t); const cs = channels(meta.branches, t, f.h, meta.sea); assert.equal(cs[0].pts.length, meta.branches[0].pts.length, '主河道到分汊的地方为止'); for (const [i, c] of cs.entries()) { const n = c.pts.length, x = c.pts[n - 2], y = c.pts[n - 1], out = x <= .01 || x >= SX - .01 || y <= .01 || y >= SY - .01, join = cs.some((o, j) => j !== i && Array.from({ length: o.pts.length / 2 }, (_, k) => Math.hypot(o.pts[k * 2] - x, o.pts[k * 2 + 1] - y)).some((d) => d < .02)); let sea = 1; for (let a = 0; a < 6.3; a += .4) sea = Math.min(sea, at(f.h, x + Math.cos(a) * .03, y + Math.sin(a) * .03)); assert.ok(out || join || sea < meta.sea, `t=${t} 第 ${i} 条停在陆地中间 ${x.toFixed(2)},${y.toFixed(2)}`); } }
});
test('河漫滩：先在水下，枯水时露出，洪水时淹没，最后高出平常水位', () => {
  const dry = (t, f) => { const r = floodplain(L, t, f); let n = 0; for (let i = 0; i < NX; i++) { const k = (NZ - 1) * NX + i; if (L.water[k] < L.h[k] && L.h[k] < FP.bank - .005) n++; } return { n, lev: r.lev }; }; const a = dry(.9, .34), b = dry(1.7, 0), c = dry(2.75, 1), d = dry(4, 0); assert.ok(b.n > a.n + 20, `${a.n} ${b.n}`); assert.ok(c.lev > b.lev && c.n < b.n); assert.ok(d.n > b.n, '滩面变宽');
});
test('选址：河漫滩常被淹，较高的平地淹不到，陡坡和沟口有滑坡泥石流；和洪水画面一致', () => {
  assert.equal(judge(.78, .74).flood, 5); assert.equal(judge(1.06, .98).flood, 0); assert.equal(judge(1.36, .33).slide, 2); assert.equal(judge(1.06, .98).slide, 0);
  assert.deepEqual([[.62, .98], [1.06, .98], [.6, .93], [.78, .74]].map(([x, y]) => judge(x, y).water), [0, 0, 0, 0], '河边和紧邻河漫滩的高处，用水都是近，方便'); assert.deepEqual([judge(1.1, .816).farm, judge(1.1, .816).slide], [1, 0], '矮坎不算陡坡'); assert.equal(judge(.6, .25).farm, 2);
  assert.deepEqual([[.799, .444], [.199, .756], [.801, .594], [.201, .606]].map(([x, y]) => judge(x, y).bank), [3, 3, 2, 2], '凹岸、凸岸');
});
test('平原上的村落都不在河里', () => { for (const k in PLAIN) { plainland(L, k); for (const [x, y] of PLAIN[k].towns) assert.ok(at(L.water, x, y) < 0, `${k} ${x} ${y}`); } });
test('只演示、不出题；教材名写法正确', () => {
  const src = [...readdirSync(D).filter((f) => f.endsWith('.js')), ...readdirSync(new URL('scenes/', D)).map((f) => `scenes/${f}`)].map((f) => readFileSync(new URL(f, D), 'utf8')).join('\n'); for (const w of ['guess', 'shell.game', '揭晓', '计分', '得分', '答对']) assert.ok(!src.includes(w), w);
  const c = JSON.parse(readFileSync(new URL('course.json', D), 'utf8')); assert.equal(c.scenes.length, 6); for (const s of c.scenes) assert.ok(['高中必修第一册', '高中选择性必修1'].includes(s.book || c.book));
});
test('村落的洪水判定：面板、标签和画面上的水没有一处说法不同', () => {
  judge(1, 1); const lv = (v) => SITE.level + (SITE.max - SITE.level) * v, steps = Array.from({ length: 51 }, (_, i) => i / 50), water = steps.map((v) => { site(L, { flood: lv(v) }); return { w: L.water.slice(), h: L.h.slice() }; }); let n = 0, houses = 0;
  for (let x = .05; x <= SX - .05 + 1e-9; x += .02) for (let y = .05; y <= SY - .05 + 1e-9; y += .02) for (const seed of [1, 2, 3]) {
    const huts = settle(x, y, 13, seed), j = judge(x, y, huts); if (j.inRiver) continue; n++; const say = j.rows[2][1], seen = steps.map((v) => drowned(huts, lv(v))), low = Math.max(...seen.filter((_, i) => lv(steps[i]) <= SITE.years + 1e-6)), top = Math.max(...seen), want = low === 2 ? '经常被淹' : low === 1 ? ['', '经常部分被淹', '经常部分被淹，大洪水时被淹'][top] : ['淹不到', '大洪水时部分被淹', '大洪水时被淹'][top];
    assert.ok(huts.length >= 4, `${x} ${y} ${huts.length}`); assert.equal(say, want, `${x} ${y}`); assert.equal(seen[0], 0, `平时就被淹 ${x} ${y}`);
    for (const i of [0, 24, 35, 50]) for (const o of huts) { const { w, h } = water[i], k = Math.round(o.y / DX) * NX + Math.round(o.x / DX); if (Math.abs(lv(steps[i]) - o.top) < .004) continue; houses++; assert.equal(w[k] > h[k], under(o, lv(steps[i])), `房子和水面 ${o.x} ${o.y} ${steps[i]}`); }
  }
  assert.ok(n > 10000, String(n)); console.log(`村址 ${n} 处，房子 ${houses} 次`);
});
