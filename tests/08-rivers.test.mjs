// 《河流》：画面上写出来的结论，逐条用计算模型核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as C from '../courseware/08-rivers/calc.js';
import { buildLand, drain, RIVERS, LAKES, coast } from '../courseware/08-rivers/land.js';

const dir = new URL('../courseware/08-rivers/', import.meta.url), course = JSON.parse(readFileSync(new URL('course.json', dir))), sum = (a) => a.reduce((x, y) => x + y, 0);
const up = (f, xs, msg) => xs.slice(1).forEach((x, i) => assert.ok(f(x) > f(xs[i]), `${msg}：${xs[i]} → ${x}`)), down = (f, xs, msg) => up((x) => -f(x), xs, msg);

test('降水资料：武汉约 1310 毫米，北京约 530 毫米，都是夏季最多', () => { assert.ok(Math.abs(sum(C.WUHAN) - 1310) < 3); assert.ok(Math.abs(sum(C.BEIJING) - 529) < 1); for (const a of [C.WUHAN, C.BEIJING]) { assert.equal(a.length, 12); assert.equal(a.indexOf(Math.max(...a)), 6); } });

const L = buildLand();
test('流域：每条河从源头到终点一路往低处流', () => L.lines.forEach((r, k) => r.pts.slice(1).forEach((p, i) => assert.ok(p.y <= r.pts[i].y + 1e-4, `第 ${k + 1} 条河第 ${i} 点`))));
test('流域：落在河边的雨，归宿和这条河一致', () => { const d = drain(L, 256, 144); RIVERS.forEach((r, k) => { const p = L.lines[k].pts, q = p[Math.round(p.length * .4)]; assert.equal(d.where(q.x, q.z), r.to, `第 ${k + 1} 条河`); }); });
test('流域：落在淡水湖湖面任何一处的雨，都顺着出湖的河流进海洋', () => {
  const d = drain(L, 256, 144), K = LAKES.open, river = L.lines[0].pts; for (let i = 0; i < 400; i++) { const r = Math.sqrt((i + .5) / 400), a = i * 2.39996, x = K.x + K.rx * r * Math.cos(a), z = K.z + K.rz * r * Math.sin(a);
    assert.ok(x < coast(z), '湖在海岸线以西'); assert.equal(d.where(x, z), 1); const p = d.path(x, z), e = p[p.length - 1]; assert.ok(e[0] > coast(e[1]) - .03, '终点在海里');
    for (const q of p) if (q[0] > K.x + K.rx * 1.35 && q[0] < coast(q[1])) assert.ok(Math.min(...river.map((v) => Math.hypot(v.x - q[0], v.z - q[1]))) < .05, `离开湖以后沿着河走：${q}`); }
});

const lake = (o, years = 4000) => { let q = C.lakeStart(); for (let i = 0; i < years; i += 20) q = C.lakeStep(q, 20, { inflow: 1, evap: 1, ...o }); return C.lakeSalt(q); };
test('湖水：只进不出变成咸水湖，有河流出保持淡水', () => { assert.ok(lake({ open: false }) > C.FRESH); assert.ok(lake({ open: true }) < C.FRESH); assert.ok(lake({ open: false }, 200) < lake({ open: false }, 2000)); });
test('湖水：盐分不会凭空增减', () => { let q = C.lakeStart(); const s0 = q.s; for (let i = 0; i < 50; i++) q = C.lakeStep(q, 20, { inflow: 1, evap: 1, open: false }); assert.ok(Math.abs(q.s - s0 - 1000 / C.LAKE.turn * C.LAKE.salt) < 1e-6); });
test('湖水：蒸发越强，湖面越小，水越咸', () => { const run = (evap) => { let q = C.lakeStart(); for (let i = 0; i < 100; i++) q = C.lakeStep(q, 20, { inflow: 1, evap, open: false }); return q; }; up((e) => C.lakeSalt(run(e)), [.8, 1.2, 1.6], '盐'); down((e) => C.lakeArea(run(e).v), [.8, 1.2, 1.6], '湖面'); });

test('汛期：雨季越长汛期越长；南方比北方长、流量大', () => {
  const f = (r) => C.count(C.floodMonths(C.flow(r))); up((n) => f(C.season(n)), [2, 4, 6], '汛期'); assert.ok(f(C.WUHAN) > f(C.BEIJING)); assert.ok(sum(C.flow(C.WUHAN)) > sum(C.flow(C.BEIJING)));
  for (const a of [C.WUHAN, C.BEIJING]) { const q = C.flow(a), m = q.indexOf(Math.max(...q)); assert.ok(m >= 5 && m <= 7); assert.ok(q[0] < q[6] / 2); }
});
test('两个预设：北方的河流量明显小、汛期短', () => { const n = C.flow(C.season(3, 110)), o = C.flow(C.season(6)); assert.ok(Math.max(...n) < Math.max(...o) * .75); assert.ok(C.count(C.floodMonths(n)) < C.count(C.floodMonths(o))); });
test('雨季滑块：从 3 个月起，每加 1 个月汛期都不变短，两头有差别', () => { const f = [3, 4, 5, 6, 7].map((n) => C.count(C.floodMonths(C.flow(C.season(n))))); f.slice(1).forEach((v, i) => assert.ok(v >= f[i])); assert.ok(f[4] > f[0]); console.log('汛期', f); });
test('结冰期：1 月在 0℃ 以下才结冰，越冷越长', () => { const n = (t) => C.count(C.iceMonths(C.temps(t))); assert.equal(n(0), 0); assert.equal(n(5), 0); assert.ok(n(-3) > 0 && n(-10) > n(-3)); assert.ok(Math.abs(C.temps(-5)[0] + 5) < 1e-9); });
test('含沙量：植被越多越小，水越大越大', () => { down((v) => C.sand(v, 70), [0, .3, .6, .95], '植被'); up((q) => C.sand(.2, q), [5, 30, 70], '流量'); });

test('地上河：含沙量大、流速慢才会高出地面；大堤始终高过水面', () => {
  assert.equal(C.bedAt(0, .8, .2), C.BED.start); assert.ok(C.bedAt(1, .8, .2) > 3 && C.bedAt(1, .8, .2) <= 5); assert.ok(C.bedAt(1, .8, .9) < 0); assert.ok(C.bedAt(1, .2, .2) < 0);
  up((l) => C.siltRate(l, .2), [.4, .6, .8, 1], '含沙量'); down((s) => C.siltRate(.9, s), [.1, .3, .5, .7], '流速');
  for (let t = 0, last = 0; t <= 1.0001; t += .02) { const a = C.leveeAt(t, 1, .1); assert.ok(a >= C.bedAt(t, 1, .1) + C.BED.water); assert.ok(a >= last); last = a; }
});

const E0 = { slope: 15, veg: .4, rain: .6, loose: .6 }, er = (k) => (v) => C.erode({ ...E0, [k]: v });
test('水土流失：植被少、坡陡、雨大、土松，泥沙都变多，水也更浑', () => {
  down((v) => er('veg')(v).sand, [0, .3, .6, 1], '植被'); down((v) => er('veg')(v).water, [0, .3, .6, 1], '植被与水量'); for (const [k, xs] of [['slope', [5, 12, 18, 25]], ['rain', [.1, .4, .7, 1]], ['loose', [0, .4, .7, 1]]]) { up((v) => er(k)(v).sand, xs, k); up((v) => er(k)(v).muddy, xs, k); }
  const w = C.erode({ slope: 25, veg: 0, rain: 1, loose: 1 }); assert.ok(w.water <= 101 && w.sand <= w.water);
});
test('治理：三种办法都能减少水和泥沙', () => { const r = C.erode({ ...E0, veg: 0 }), no = { grass: false, terrace: false, dam: false }; for (const k in no) { const t = C.treat(r, { ...no, [k]: true }); assert.ok(t.sand < r.sand && t.water < r.water, k); } assert.equal(C.treat(r, no).sand, r.sand); });

test('束水攻沙：流量＝面积×流速；河道越窄，面积越小、流速越大、水越深', () => {
  const b = [200, 400, 600, 900, 1200]; for (const x of b) { const r = C.reach(x); assert.ok(Math.abs(r.area * r.v - C.SQ.Q) < 1e-6); assert.ok(Math.abs((r.top + x) * r.h / 2 - r.area) < 1e-6); } up((x) => C.reach(x).area, b, '面积'); down((x) => C.reach(x).v, b, '流速'); down((x) => C.reach(x).h, b, '水深');
  const end = (x) => { let d = 0; for (let i = 0; i < 4000; i++) d = C.scour(x, d, .02); return d; }; assert.ok(end(200) < -1); assert.ok(end(1200) > 0); assert.ok(Math.abs(C.reach(200, end(200)).v - C.SQ.wash) < .06);
});
test('三种宽度的算式：面积和流速都是整齐的数，越窄面积越小、流速越大', () => {
  const src = readFileSync(new URL('scenes/s5-squeeze.js', dir), 'utf8'), S = new Function(`return ${src.match(/const SUMS = (\[[\s\S]*?\]), Q = 1200/)[1]}`)(); assert.deepEqual(S.map((p) => (p.a + p.b) * p.h / 2), [1200, 750, 600]); assert.deepEqual(S.map((p) => 1200 / ((p.a + p.b) * p.h / 2)), [1, 1.6, 2]);
});
test('只做演示，不出题：没有 guess、计分，标题和封面说明不是问句', () => {
  for (const s of course.scenes) { const t = readFileSync(new URL(s.file, dir), 'utf8'); assert.ok(!/guess|shell\.game|揭晓|猜/.test(t), s.name); for (const m of t.matchAll(/(?:title|question): '([^']+)'/g)) { assert.ok(!/[？?]/.test(m[1]), m[1]); if (m[1].includes('\\n')) m[1].split('\\n').forEach((l) => assert.ok(l.length <= 10, `一行超过 10 个字：${l}`)); } }
});

test('course.json：场景、章节和画面标题一致', () => {
  assert.equal(course.book, '八年级上册'); assert.equal(course.scenes.length, 5);
  for (const s of course.scenes) { assert.ok(s.chapter && s.section); assert.ok(existsSync(new URL(s.file, dir))); assert.ok(readFileSync(new URL(s.file, dir), 'utf8').includes(`title: '${s.title || s.name}'`), s.name); }
});
