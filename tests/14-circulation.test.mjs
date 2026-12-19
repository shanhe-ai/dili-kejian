// 《气压带和风带》：课件里写出来的结论，逐条用数据核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../courseware/14-circulation/model.js';
import { WEST, STATION } from '../courseware/14-circulation/assets/data.js';

const bin = (f) => new Uint8Array(readFileSync(new URL(`../courseware/14-circulation/assets/${f}.bin`, import.meta.url)));
const F = M.airField(bin('air')), R = M.rainField(bin('rain')), T = M.unpackTypes(bin('climate_types'));
const mean = (f, [a, b], [c, d]) => { let s = 0, n = 0; for (let la = a; la <= b; la += 2.5) for (let lo = c; lo <= d; lo += 2.5) { s += f(la, lo); n++; } return s / n; };
const from = (m, la, lo) => M.windFrom(mean((a, b) => F.u(m, a, b), la, lo), mean((a, b) => F.v(m, a, b), la, lo));

test('7 个气压带、6 个风带，从南到北首尾相接，南北对称，高低相间', () => {
  assert.equal(M.BELTS.filter((b) => b.kind !== 'W').length, 7); assert.equal(M.BELTS.filter((b) => b.kind === 'W').length, 6);
  M.BELTS.forEach((b, i) => { if (i) assert.equal(b.lat[0], M.BELTS[i - 1].lat[1]); const m = M.BELTS[12 - i]; assert.deepEqual(b.lat.map((v) => -v).reverse().map((v) => v + 0), m.lat.map((v) => v + 0)); });
  const p = M.BELTS.filter((b) => b.kind !== 'W').map((b) => b.kind).join(''); assert.equal(p, 'HLHLHLH');
});
test('风向：箭头走向与名称一致，北半球右偏，南半球左偏', () => {
  for (const b of M.BELTS.filter((x) => x.wind)) { const p = M.windPath(b, 1), [a, z] = [p[0], p[p.length - 1]], ns = z[0] < a[0] ? '北' : '南', ew = z[1] < a[1] ? '东' : '西'; assert.equal(b.wind, `${ew}${ns}风`, b.id); const q = M.windPath(b, 0); assert.ok(q.every((e) => Math.abs(e[1]) < 1e-9)); }
});
test('环流圈：赤道和 60° 上升，30° 和极地下沉；近地面的流向与风带一致', () => {
  for (const c of M.CELLS) for (const h of [1, -1]) { const s = M.streamline(c, h, 1), up = s.filter((e) => e.w > 0), dn = s.filter((e) => e.w < 0), avg = (a) => a.reduce((x, e) => x + Math.abs(e.lat), 0) / a.length; const [u, d] = c.id === 'low' ? [0, 30] : c.id === 'mid' ? [60, 30] : [60, 90]; assert.ok(Math.abs(avg(up) - u) < 6, c.id); assert.ok(Math.abs(avg(dn) - d) < 6, c.id); for (let i = 1; i < s.length; i++) if (s[i].w && s[i - 1].w === s[i].w) assert.ok((s[i].h - s[i - 1].h) * s[i].w >= -1e-9); }
});
test('真实的风：信风、西风的风向对得上（大洋上）', () => {
  // 看两个分量：u 向东为正，v 向北为正。北半球信风应该同时有偏东、偏北的分量，其余类推
  for (const [m, la, lo, u, v] of [[0, [10, 20], [180, 220], -1, -1], [6, [-20, -10], [190, 250], -1, 1], [0, [40, 50], [320, 345], 1, 1], [6, [-55, -45], [60, 120], 1, -1]]) { const U = mean((x, y) => F.u(m, x, y), la, lo), V = mean((x, y) => F.v(m, x, y), la, lo); assert.ok(U * u > 2 && V * v > .5, [m, la, U.toFixed(1), V.toFixed(1)].join(' ')); }
});
test('季节移动：与太阳直射点同向；太平洋副热带高压中心 1 月到 7 月北移约 10 个纬度，南半球同向', () => {
  assert.ok(M.shiftOf(6) > 4 && M.shiftOf(0) < -4 && Math.abs(M.sunLat(6) - 21.3) < .7 && Math.abs(M.sunLat(0) + 21.2) < .7);
  const n = [0, 6].map((m) => M.centerLat(F, m, [15, 50])), s = [0, 6].map((m) => M.centerLat(F, m, [-45, -15]));
  assert.equal(Math.round(n[0]), 26); assert.equal(Math.round(n[1]), 37); assert.ok(s[1] - s[0] > 8 && s[1] - s[0] < 12);
});
test('1 月和 7 月的气压中心', () => {
  const c = (m, i) => M.centerIn(F, m, M.CENTERS[m][i]); assert.ok(c(0, 0).p > 1035 && c(0, 1).p < 1002 && c(0, 2).p < 1000 && c(6, 0).p < 1000 && c(6, 1).p > 1022 && c(6, 2).p > 1022);
  const asia = [0, 6].map((m) => F.p(m, 50, 90)); assert.ok(asia[0] - asia[1] > 30);
  const spread = (m, la) => { const a = Array.from({ length: 72 }, (_, i) => F.p(m, la, i * 5)); return Math.max(...a) - Math.min(...a); }; // 南半球更接近带状
  assert.ok(spread(0, 55) > 1.8 * spread(0, -55), [spread(0, 55), spread(0, -55)].join());
});
test('季风：东亚 1 月偏北、7 月偏南；南亚 1 月东北、7 月西南；7 月东南信风越过赤道', () => {
  assert.equal(from(0, [32, 42], [120, 135]), '西北'); assert.ok(['东南', '南'].includes(from(6, [22, 35], [118, 130]))); assert.equal(from(0, [8, 18], [65, 85]), '东北'); assert.ok(['西南', '西'].includes(from(6, [8, 18], [60, 85])));
  assert.equal(from(6, [-18, -8], [60, 85]), '东南'); assert.ok(F.v(6, 0, 47.5) > 3);
});
test('场景 5 的理想模式：0°—60°N 每个整数纬度都和教材的五段一致，南北半球相差半年', () => {
  for (let la = 0; la <= 60; la++) assert.equal(M.idealClimate(la), la < 10 ? 1 : la < M.TILT ? 2 : la < 30 ? 4 : la < 40 ? 6 : 9, `${la}°N`);
  const at = (la, m) => M.controlAt(la, M.seasonOf(m)).id.slice(0, 2); // 平面图的五段：7 月、1 月
  for (const [a, b, jul, jan] of [[0, 10, 'el', 'el'], [10, M.TILT, 'el', 'tr'], [M.TILT, 30, 'tr', 'sh'], [30, 40, 'sh', 'we'], [40, 60, 'we', 'we']]) for (let la = a + .01; la < b; la += .5) { assert.equal(at(la, 6), jul, la); assert.equal(at(la, 0), jan, la); }
  for (let m = 0; m < 12; m++) { M.BELTS.forEach((b, i) => { const r = M.rangeOf(b, M.seasonOf(m)); assert.ok(r[1] > r[0]); if (i) assert.ok(Math.abs(r[0] - M.rangeOf(M.BELTS[i - 1], M.seasonOf(m))[1]) < 1e-9); }); for (let la = .3; la < 90; la += 1.5) assert.equal(at(la, m), at(-la, (m + 6) % 12)); }
});
test('场景 5 的色条和台站降水：除交替前后一个过渡月，多雨的带不对应少雨月，少雨的带不对应多雨月', () => {
  for (const k of ['singapore', 'bamako', 'insalah', 'algiers', 'london', 'perth']) {
    const wet = M.yearOf(STATION[k].lat).map((b) => ['el', 'we'].includes(b.id.slice(0, 2)));
    STATION[k].rain.forEach((r, m) => { const turn = wet[m] !== wet[(m + 1) % 12] || wet[m] !== wet[(m + 11) % 12]; if (!turn) assert.ok(wet[m] ? r >= 30 : r <= 30, `${k} ${m + 1} 月 ${r}`); });
  }
});
test('五种气候：理想模式里由谁控制，与台站的降水季节对得上', () => {
  const ks = (la) => [...new Set(M.yearOf(la).map((b) => b.id.slice(0, 2)))].sort().join('+'), want = { singapore: 'el', bamako: 'el+tr', insalah: 'sh+tr', algiers: 'sh+we', london: 'we', perth: 'sh+we' };
  for (const k in want) assert.equal(ks(STATION[k].lat), want[k], k);
  const part = (k, m) => m.reduce((s, i) => s + STATION[k].rain[i], 0), all = (k) => part(k, [...Array(12).keys()]);
  assert.ok(Math.min(...STATION.singapore.rain) > 100); assert.ok(part('bamako', [5, 6, 7, 8]) > .8 * all('bamako')); assert.ok(all('insalah') < 50); assert.ok(part('algiers', [5, 6, 7]) < .05 * all('algiers')); assert.ok(Math.max(...STATION.london.rain) < 2 * Math.min(...STATION.london.rain)); assert.ok(part('perth', [5, 6, 7]) > 8 * part('perth', [11, 0, 1])); assert.ok(STATION.algiers.rain[6] < 2);
  assert.ok(part('shanghai', [5, 6, 7]) > 2.5 * part('shanghai', [11, 0, 1]));
});
test('台站所在地的气候类型与课件写的一致', () => { for (const c of M.CLIMATES) assert.equal(M.typeAt(T, STATION[c.at].lat, STATION[c.at].lon, 4), c.id, c.name); });
test('从赤道非洲走到欧洲西部，五种气候依次出现', () => { const o = []; WEST.forEach((w, la) => { const t = M.typeAt(T, la, w[0], 4); if ([1, 2, 4, 6, 9].includes(t) && o[o.length - 1] !== t) o.push(t); }); assert.deepEqual([...new Set(o)], [1, 2, 4, 6, 9]); });
test('雨带随季节移动：非洲中部 7 月的雨带比 1 月偏北', () => { const c = (m) => { let s = 0, n = 0; for (let la = -20; la <= 20; la += 2.5) { const r = mean((a, b) => R(m, a, b), [la, la], [15, 30]); s += r * la; n += r; } return s / n; }; assert.ok(c(6) - c(0) > 10); });
test('等压线：每条线上的气压等于标出的数值', () => { for (const m of [0, 6]) { const l = M.isobars(F, m); assert.ok(l.length > 20); for (const { v, line } of l) for (const [la, lo] of line) assert.ok(Math.abs(F.p(m, la, lo) - v) < .15); } });
