// 《洋流》：画面上的方向、寒暖和数字，逐条和数据核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as O from '../courseware/13-currents/ocean.js';
import { CURRENTS, GYRES, MONSOON, byId } from '../courseware/13-currents/currents.js';
import { STATION, NINO34, STATE, SEC_LEV, SEC_LON } from '../courseware/13-currents/assets/data.js';

const DIR = new URL('../courseware/13-currents/', import.meta.url), A = (f) => readFileSync(new URL('assets/' + f, DIR)), wrap = (d) => ((d + 540) % 360) - 180;
const sea = O.flowGrid(A('flow_year.bin'), O.YEAR), ind = O.flowGrid(A('flow_indian.bin'), O.INDIAN), wind = O.windGrid(A('wind.bin')), sst = [0, 1, 2].map((k) => O.scalarGrid(A('sst.bin'), k * 720 * 360, O.decSst)), dev = O.anomalyByLat(sst[0]);
const sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / a.length;
/** 沿中心线每一小段：实测流速在走向上的分量 */
const along = (path, f = (a, b) => sea.at(a, b)) => { const out = []; for (let i = 1; i < path.length; i++) for (let k = 0; k < 6; k++) { const [a, b] = path[i - 1], [c, d] = path[i], dl = wrap(d - b), t = (k + .5) / 6, la = a + (c - a) * t, lo = b + dl * t, dx = dl * Math.cos(la * O.D2R), dy = c - a, L = Math.hypot(dx, dy), q = f(la, lo); if (q) out.push((q[0] * dx + q[1] * dy) / L); } return out; };

test('23 支洋流的走向和浮标实测一致', () => {
  assert.equal(CURRENTS.length, 23);
  for (const c of CURRENTS) { const v = along(c.path), m = mean(v); assert.ok(m > 0, `${c.id} 平均 ${m}`); if (c.id !== 'wac') assert.ok(v.filter((x) => x > 0).length / v.length > .7, c.id); }
});
test('暖流比同纬度暖，寒流比同纬度冷', () => {
  for (const c of CURRENTS) { if (['wwd', 'nec-p', 'nec-a', 'sec-p', 'sec-a', 'sec-i', 'ecc-p', 'npc', 'alaska', 'egc'].includes(c.id)) continue; const d = mean(c.path.map(([a, b]) => dev.at(a, b)).filter((x) => x === x)); assert.ok(c.kind === 'warm' ? d > .5 : d < 0, `${c.id} ${d}`); }
});
test('大洋环流：副热带北半球顺时针、南半球逆时针，北半球副极地逆时针', () => {
  for (const g of GYRES) { if (!g.low) { assert.equal(g.turn, -1); continue; } assert.equal(g.turn, g.c[0] > 0 ? 1 : -1); let s = 0; for (let k = 0; k < 72; k++) { const t = k * 5 * O.D2R, la = g.c[0] + 13 * Math.cos(t), lo = g.c[1] + 25 * Math.sin(t), q = sea.at(la, lo); if (q) s += (q[0] * Math.cos(t) * 25 - q[1] * Math.sin(t) * 13) * g.turn; } assert.ok(s > 0, g.id); for (const p of g.parts) assert.ok(byId(p), p); }
});
test('北印度洋：冬季向西，夏季向东，和季风一致', () => {
  const u = (m, f) => { const v = []; for (let la = 4; la <= 8; la++) for (let lo = 60; lo <= 90; lo += 2) { const q = f(la, lo, m); if (q) v.push(q[0]); } return mean(v); };
  assert.ok(u(0, ind.at) < -.05, '1 月'); assert.ok(u(6, ind.at) > .05, '7 月'); assert.ok(wind.at(12, 65, 0)[0] < 0 && wind.at(12, 65, 0)[1] < 0, '东北季风'); assert.ok(wind.at(12, 65, 6)[0] > 0 && wind.at(12, 65, 6)[1] > 0, '西南季风');
  for (const [k, m] of [['winter', 0], ['summer', 6]]) assert.ok(mean(along(MONSOON[k], (a, b) => ind.at(a, b, m))) > .1, `${k} 箭头和实测流向一致`);
  for (let i = 1; i < MONSOON.summer.length; i++) assert.ok(mean(along(MONSOON.summer.slice(i - 1, i + 1), (a, b) => ind.at(a, b, 6))) > 0, `夏季箭头第 ${i} 段`); assert.ok(MONSOON.summer.slice(0, 3).every((p) => p[0] <= -8 && p[0] >= -10), '夏季南支在南纬 8°—10°');
});
test('盛行风：信风向西，西风向东', () => { for (const la of [14, -15]) assert.ok(wind.at(la, -150)[0] < -3); for (const la of [44, -46]) assert.ok(wind.at(la, -150)[0] > 1); assert.ok(wind.at(14, -150)[1] < 0 && wind.at(-15, -120)[1] > 0); });
test('简化的大洋：没有陆地不成环流；加上陆地成环流；加上偏向力西岸更急', () => {
  const run = (land, turn, n = 500) => { const s = O.makeSea(); s.land = land; s.turn = turn; s.build(); s.step(n); return s; }, f = (s, x, la) => s.at(x, s.yOf(la)), a = run(false, false), b = run(true, false), c = run(true, true);
  assert.ok(f(a, .5, 15)[0] < 0 && f(a, .5, 45)[0] > 0 && Math.abs(f(a, .2, 30)[1]) < .005); const coast = (s, la, west) => { const [w, e] = s.coast(la); return Math.max(...Array.from({ length: 8 }, (_, i) => { const q = f(s, west ? w + .015 + i * .01 : e - .015 - i * .01, la); return q ? Math.sign(la) * (west ? 1 : -1) * q[1] : 0; })); };
  for (const la of [28, -28]) { assert.ok(coast(b, la, true) > .02 && coast(b, la, false) > .02, '连成环流'); assert.ok(coast(c, la, true) > coast(c, la, false) * 1.4, '西岸更急'); }
  c.wind = 0; const v = c.speed(); c.step(600); assert.ok(c.speed() < v * .05, '风停以后慢慢停下'); assert.ok(f(run(true, true), .5, -58)[0] > 0, '西风漂流');
});
test('漂流瓶：五年绕北太平洋一圈，讲解和位置对得上', () => {
  const e = { la: 9, lo: -178 }, rnd = O.random(396), at = {}; for (let d = 1; d <= 1950; d++) { O.drift(sea, e, 1, { jitter: .4, rnd }); at[d] = { ...e }; }
  assert.ok(at[500].lo > 115 && at[500].lo < 145 && at[500].la < 25, '向西'); assert.ok(at[680].la > 30, '转北'); assert.ok(at[1540].lo > -140 && at[1540].lo < -115 && at[1540].la > 35, '向东'); assert.ok(at[1950].la < 27 && at[1950].lo > -130, '转南');
});
test('漂流瓶的分段说明跟着瓶子的位置', () => {
  const e = { la: 9, lo: -178 }, rnd = O.random(396), day = []; let i = 0; for (let d = 1; d <= 1950; d++) { O.drift(sea, e, 1, { jitter: .4, rnd }); const j = O.legOf(i, e.la, e.lo); if (j !== i) { assert.equal(j, i + 1); day.push([d, e.la, e.lo]); i = j; } }
  assert.equal(day.length, 3); const [a, b, c] = day; assert.ok(a[0] > 470 && a[0] < 530 && a[2] < 126, `转北 ${a}`); assert.ok(b[0] > 580 && b[0] < 640 && b[1] > 30, `向东 ${b}`); assert.ok(c[0] > 1480 && c[0] < 1560 && c[2] > -130, `转南 ${c}`);
});
test('等温线只画在有水温的海面上', () => {
  for (const [b, lv] of [[{ la0: -43.75, la1: -1.75, lo0: -117.75, lo1: -68.75 }, [14, 17, 20, 23]], [{ la0: 42.25, la1: 72.25, lo0: -49.75, lo1: 12.25 }, [6, 8, 10, 12]], [{ la0: -39.75, la1: -4.75, lo0: -29.75, lo1: 18.25 }, [17, 19, 21, 23]], [{ la0: -45.75, la1: -13.75, lo0: -61.75, lo1: -19.75 }, [14, 17, 20, 23]]]) for (const v of lv) { const L = O.contour((a, c) => sst[0].at(a, c), v, { ...b, step: .5 }).filter((p) => p.length > 14); assert.ok(L.length, `${v} ℃`); for (const [a, c] of L.flat()) { const t = sst[0].at(a, c); assert.ok(t === t && Math.abs(t - v) < 1, `${v} ℃ 在 ${a}, ${c} 处是 ${t}`); } }
});
test('小黄鸭：加上风，十个月到北美洲岸边；只有海流还在大洋中间', () => {
  const run = (k) => Array.from({ length: 7 }, (_, i) => { const e = { la: 44.7 + (i % 3 - 1) * .9, lo: 178.1 + (i - 3) * .9 }, rnd = O.random((i + 1) * 7 + 3); for (let d = 1; d <= 300; d++) { const m = (d / 30.4 + .3) % 12 - .5; O.drift({ at(la, lo) { const c = sea.at(la, lo); if (!c) return null; const w = wind.at(la, lo, m); return [c[0] + w[0] * k, c[1] + w[1] * k]; } }, e, 1, { jitter: .3, rnd }); } return e; });
  assert.ok(run(.02).filter((e) => e.lo > -150 && e.lo < -125 && e.la > 45).length >= 5); assert.ok(run(0).every((e) => e.lo < -150 && e.lo > -175));
});
test('顺流比逆流快，没有洋流时一样', () => { const R = [[26, -79.8], [31, -79.2], [35, -74.8], [37.8, -69], [39.5, -60], [41, -50], [44, -40], [48, -25], [49.5, -8]], a = O.voyage(sea, R, 10).days, b = O.voyage(sea, R.slice().reverse(), 10).days; assert.equal(a.toFixed(1), '14.3'); assert.equal(b.toFixed(1), '16.8'); assert.ok(Math.abs(O.voyage(sea, R, 10, 0).days - O.voyage(sea, R.slice().reverse(), 10, 0).days) < .05); });
test('两岸气候的数字', () => {
  const s = STATION; assert.ok(Math.abs(s.cartwright.lat - s.belmullet.lat) < 1); assert.equal(Math.round(s.belmullet.temp[0] - s.cartwright.temp[0]), 20); assert.ok(Math.abs(s.iquique.lat - s.vitoria.lat) < .5 && Math.abs(s.alexander.lat - s.durban.lat) < 1.5);
  assert.ok(sum(s.iquique.rain) < 2 && Math.round(sum(s.vitoria.rain)) === 1384 && Math.round(sum(s.alexander.rain)) === 42 && Math.round(sum(s.durban.rain)) === 1015); for (const [id, sign] of [['benguela', -1], ['agulhas', 1]]) assert.ok(mean(byId(id).path.map(([a, b]) => dev.at(a, b))) * sign > 2.5, id); assert.equal(Math.round(s.murmansk.lat), 69);
  const ice = A('ice_jan.bin'), q = (la, lo) => ice[Math.round((89.75 - la) * 2) * 720 + Math.round((lo + 179.75) * 2)] / 200; assert.ok(q(70.25, 33.25) < .15, '摩尔曼斯克以北没有海冰'); assert.ok(q(69.25, -22.25) > .5, '格陵兰岛东岸有海冰'); assert.ok(sst[1].at(70.5, 33.5) > 3 && sst[1].at(69, -22.5) < 0);
});
test('厄尔尼诺和拉尼娜：信风、水温、降水变化的方向', () => {
  const { nino: a, normal: b, nina: c } = STATE; assert.ok(a.trade < b.trade && b.trade < c.trade); assert.ok(a.east > b.east + 3 && c.east < b.east - 1); assert.ok(a.indo < b.indo && c.indo > b.indo && a.peru > b.peru * 2); const v = Object.fromEntries(NINO34); assert.ok(v[199712] > 2 && v[199812] < -1.5); assert.equal(Math.max(...Object.values(v)), v[199712]);
  const s = A('section.bin'), N = SEC_LEV.length * SEC_LON.length, T = (k, l, lon) => s[k * N + l * SEC_LON.length + SEC_LON.findIndex((x) => x >= lon)] * .125, d20 = (k, lon) => { let l = 0; while (T(k, l, lon) >= 20) l++; return SEC_LEV[l]; }; assert.ok(d20(1, 160) > d20(1, 260) + 80, '常年温跃层西深东浅'); assert.ok(Math.abs(d20(0, 160) - d20(0, 260)) < 30, '厄尔尼诺时变平'); assert.ok(d20(2, 260) <= d20(1, 260), '拉尼娜时东侧更浅');
  const r = new Int8Array(A('rain.bin')), m = (k, la0, la1, lo0, lo1) => { const o = []; for (let i = 0; i < 72; i++) for (let j = 0; j < 144; j++) { const la = 88.75 - i * 2.5, lo = -178.75 + j * 2.5, q = r[(k * 72 + i) * 144 + j]; if (la >= la0 && la <= la1 && lo >= lo0 && lo <= lo1) o.push(Math.sign(q) * (q / 127) ** 2 * 500); } return mean(o); };
  assert.ok(m(0, -8, 4, 105, 135) < -30 && m(0, -7, 1, -82, -78) > 100 && m(0, -5, 5, -175, -120) > 100); assert.ok(m(1, -8, 4, 105, 135) > 5 && m(1, -35, -20, 145, 153) > 15 && m(1, -5, 5, -175, -120) < -30 && Math.abs(m(1, -7, 1, -82, -78)) < 10);
});
test('只演示、不出题：没有停用的接口，标题不是问句', () => {
  const files = ['index.js', 'common.js', ...readdirSync(new URL('scenes/', DIR)).map((f) => 'scenes/' + f)]; for (const f of files) { const s = readFileSync(new URL(f, DIR), 'utf8'); assert.doesNotMatch(s, /海底的营养盐|全世界的暖流和寒流|\bguess\b|\bgame\b|\bquiz\b|揭晓|猜一猜|答对/, f); for (const m of s.matchAll(/(?:title|question|card): '([^']*)'/g)) assert.doesNotMatch(m[1], /[？?]/, `${f}：${m[1]}`); }
});
