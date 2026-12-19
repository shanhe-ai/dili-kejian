// 《极地》：考察站、方向、极昼极夜、冰厚和海冰，逐条核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STATIONS, YELLOW_RIVER, direction, atPole, pointText, cutEnds, ahead, project, unproject, polarState, yearRuns, orderToDay, dayToOrder, WARM, isWarm, iceChange, wan } from '../courseware/10-polar/calc.js';
import { dayToDate } from '../shared/globe/geo.js';

const dir = new URL('../courseware/10-polar/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8');
const S = Object.fromEntries([...STATIONS, YELLOW_RIVER].map((s) => [s.key, s]));
const runs = (s, k) => yearRuns(s.lat).filter((r) => r.state === k), date = (i) => { const d = dayToDate(orderToDay(i)); return d.month * 100 + d.day; };

test('六个考察站：经纬度和建成年份与登记的来源一致', () => {
  const want = { changcheng: [-62.217519, -58.961992, 1985], zhongshan: [-69.373206, 76.371871, 1989], kunlun: [-80.41718972, 77.1159973, 2009], taishan: [-73.85, 76.966667, 2014], qinling: [-74.934071, 163.713006, 2024], huanghe: [78.9232, 11.9345, 2004] };
  assert.equal(Object.keys(S).length, 6); for (const k in want) { assert.ok(Math.abs(S[k].lat - want[k][0]) < 1e-3 && Math.abs(S[k].lon - want[k][1]) < 1e-3, k); assert.equal(S[k].year, want[k][2], k); }
});
test('极地图：极点在中心，投影能还原；南极顺时针是东，北极逆时针是东', () => {
  for (const [la, lo] of [[-80, 77], [-62, -59], [79, 12], [66.5, -150]]) { const p = project(la, lo, la < 0), q = unproject(p[0], p[1], la < 0); assert.ok(Math.abs(q.lat - la) < 1e-6 && Math.abs(q.lon - lo) < 1e-6); }
  const turn = (south) => { const a = project(south ? -70 : 70, 0, south), b = project(south ? -70 : 70, 30, south); return a[0] * b[1] - a[1] * b[0]; }; assert.ok(turn(true) < 0, '南极'); assert.ok(turn(false) > 0, '北极');
});
test('站间方向：五站两两共 20 对，按画面上显示的整数度比较', () => {
  const n = { c: 'changcheng', z: 'zhongshan', k: 'kunlun', t: 'taishan', q: 'qinling' };
  const want = { cz: '东南', ck: '东南', ct: '东南', cq: '西南', zc: '西北', zk: '东南', zt: '东南', zq: '东南', kc: '西北', kz: '西北', kt: '北', kq: '东北', tc: '西北', tz: '西北', tk: '南', tq: '东南', qc: '东北', qz: '西北', qk: '西南', qt: '西北' };
  assert.equal(Object.keys(want).length, 20); for (const p in want) assert.equal(direction(S[n[p[0]]], S[n[p[1]]]), want[p], p);
  assert.equal(direction({ lat: -70, lon: 170 }, { lat: -70, lon: -170 }), '东', '跨 180° 经线');
  assert.equal(direction({ lat: -72, lon: -60 }, { lat: -73, lon: 60 }), '东南'); assert.equal(direction({ lat: -72.4, lon: -60 }, { lat: -71.6, lon: 60 }), '东', '都显示 72°S');
});
test('极点：没有经度，也没有东西；南极点四周都是北，北极点四周都是南', () => {
  for (const lon of [-91, 0, 60, 180]) for (const lo of [-170, 2, 60]) {
    const s = { lat: -89.7, lon }, n = { lat: 89.7, lon }, a = { lat: -80, lon: lo }, b = { lat: 80, lon: lo };
    assert.equal(direction(s, a), '北'); assert.equal(direction(a, s), '南'); assert.equal(direction(n, b), '南'); assert.equal(direction(b, n), '北');
  }
  assert.equal(direction({ lat: -89.8, lon: 3 }, { lat: -90, lon: 90 }), ''); assert.equal(atPole({ lat: -89.4 }), false);
  assert.equal(pointText({ lat: -89.8, lon: 180 }), '90°S（南极点）'); assert.equal(pointText({ lat: 90, lon: 2 }), '90°N（北极点）'); assert.equal(pointText({ lat: -80, lon: 60 }), '80°S，60°E'); assert.equal(pointText({ lat: -80.2, lon: -179.8 }), '80°S，180°');
});
test('切面两端的经度', () => { assert.equal(cutEnds('s', 0), '90°W—90°E'); assert.equal(cutEnds('n', 90), '0°—180°'); assert.equal(cutEnds('s', 90), '180°—0°'); assert.equal(cutEnds('n', 0), '90°W—90°E'); assert.equal(cutEnds('s', 30), '120°W—60°E'); });
test('日期只往后走', () => { const J = dayToOrder(173), D = dayToOrder(356); assert.equal(ahead(J, D) - J, 183); assert.equal(dayToDate(orderToDay(J + 9)).month, 7); assert.equal(orderToDay(ahead(J, D)), 356); assert.equal(ahead(D, J) - D, 182); assert.equal(ahead(D, D), D); });
test('极圈上：极昼、极夜各一天', () => { for (const lat of [-66.5, 66.5]) for (const [k, day] of [['day', lat < 0 ? 356 : 173], ['night', lat < 0 ? 173 : 356]]) { const r = yearRuns(lat).filter((x) => x.state === k); assert.equal(r.length, 1); assert.equal(r[0].from, r[0].to); assert.equal(orderToDay(r[0].from), day); } });
test('极圈以内才有极昼极夜：长城站没有，其余五站都有', () => {
  assert.deepEqual(yearRuns(S.changcheng.lat).map((r) => r.state), ['both']); for (const k in S) if (k !== 'changcheng') assert.ok(runs(S[k], 'day').length && runs(S[k], 'night').length, k);
  for (const day of [173, 356]) { assert.equal(polarState(-66, day), 'both'); assert.equal(polarState(66, day), 'both'); }
  assert.equal(polarState(-67, 356), 'day'); assert.equal(polarState(-67, 173), 'night'); assert.equal(polarState(67, 173), 'day'); assert.equal(polarState(67, 356), 'night');
});
test('南极各站的极昼以 12 月 22 日前后为中心，都落在 10 月到次年 2 月；越靠近极点越长', () => {
  let last = 0; for (const k of ['zhongshan', 'taishan', 'qinling', 'kunlun']) { const [r] = runs(S[k], 'day'), n = r.to - r.from + 1; assert.ok(n > last, k); last = n; assert.ok(Math.abs((r.from + r.to) / 2 - dayToOrder(356)) < 5, k); assert.ok(date(r.from) >= 1001 && date(r.to) <= 228, `${k} ${date(r.from)} ${date(r.to)}`); }
});
test('暖季是 11 月 1 日到次年 3 月 31 日', () => { assert.equal(date(WARM[0]), 1101); assert.equal(date(WARM[1]), 331); assert.ok(isWarm(356) && !isWarm(173)); });
test('黄河站：5 月到 8 月中旬都是极昼，12 月和 1 月都是极夜', () => { for (let d = 121; d <= 227; d++) assert.equal(polarState(S.huanghe.lat, d), 'day', String(d)); for (const d of [335, 350, 365, 1, 15, 31]) assert.equal(polarState(S.huanghe.lat, d), 'night', String(d)); });
test('海冰：48 年数据齐全；近十年比前十年少三分之一以上；2012 年最少', () => {
  const { first, extent } = JSON.parse(read('assets/extent.json')), c = iceChange(extent); assert.equal(first, 1979); assert.equal(extent.length, 48); assert.ok(c.lost > 1 / 3 && c.lost < .4, String(c.lost)); assert.equal(wan(c.a), '721 万'); assert.equal(wan(c.b), '461 万'); assert.equal(first + extent.indexOf(Math.min(...extent)), 2012);
});
test('课本数字和术语照抄', () => {
  const t = [1, 2, 3].map((i) => read(['', 'scenes/s1-poles.js', 'scenes/s2-season.js', 'scenes/s3-melt.js'][i])).join('\n').replace(/\u00a0/g, ' ').replace(/<\/?b>/g, '');
  for (const w of ['2 000 多米', '冰雪高原', '白色荒漠', '风库', '−25', '−10', '17—18', '100—250', '以大陆为主体', '以海洋为主体', '11 月到次年 3 月', '天然的实验室', '《关于环境保护的南极条约议定书》', '《北极环境保护战略》']) assert.ok(t.includes(w), w);
});
test('所有素材都登记了来源', () => { const t = read('assets/SOURCES.md'); for (const f of ['n_top.jpg', 's_top.jpg', 'n_bed.jpg', 's_bed.jpg', 'n_h.png', 's_h.png', 'n_z.png', 's_z.png', 'n_land.png', 's_land.png', 'ice.png', 'ice_early.png', 'ice_march.png', 'extent.json', 'berg1.jpg', 'berg4.jpg']) assert.ok(t.includes(`\`${f}\``), f); });
test('只演示、不出题：源码里没有作答、计分的环节，标题和说明不用问句', () => {
  const js = [...readdirSync(dir).filter((f) => /\.(js|json)$/.test(f)), ...readdirSync(new URL('scenes/', dir)).map((f) => `scenes/${f}`)]; assert.ok(js.length >= 8);
  for (const f of js) { const t = read(f); for (const w of ['guess', 'shell.game', '揭晓', '计分', '答对', '答错', '？']) assert.ok(!t.includes(w), `${f} 里有“${w}”`); }
});
