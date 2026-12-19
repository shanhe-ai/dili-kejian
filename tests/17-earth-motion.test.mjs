import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../courseware/17-earth-motion/calc.js';
import { DATELINE } from '../courseware/17-earth-motion/dateline.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} 期望 ${b}±${e}，得到 ${a}`);

test('自转线速度：赤道约 1670，30° 约 1447，60° 约 837，极点 0', () => {
  for (const [l, v] of [[0, 1670], [30, 1447], [60, 837], [90, 0]]) near(C.linearSpeed(l), v, 1, `${l}°`);
  assert.equal(C.angularSpeed(60), 15); assert.equal(C.angularSpeed(90), 0);
});
test('日地距离和公转速度与 NASA 数据一致', () => {
  const p = C.orbitState(C.PERI), a = C.orbitState(C.PERI + 180);
  near(p.distance, 147.095, .05); near(a.distance, 152.1, .05); near(p.speed, 30.29, .01); near(a.speed, 29.29, .01);
});
test('二分二至的日期和直射点', () => {
  assert.deepEqual(C.TERMS.map((t) => C.dateText(t.day)), ['3月21日', '6月22日', '9月23日', '12月22日']);
  assert.deepEqual(C.TERMS.map((t) => C.latText(C.decOf(t.day))), ['0°', '23°26′N', '0°', '23°26′S']);
});
test('地方时与区时', () => {
  assert.equal(C.hm(C.localTime(12, 120, 116).hour), '11:44'); assert.equal(C.hm(C.localTime(12, 120, 88).hour), '9:52');
  assert.deepEqual(C.zoneTime(8, -5), { hour: 19, days: -1 });
  assert.equal(C.zoneTime(8, 12).hour, C.zoneTime(8, -12).hour); assert.equal(C.zoneTime(8, 12).days - C.zoneTime(8, -12).days, 1, '东西十二区区时相同，日期差一天');
  near(C.hourAt(0, C.sunLonAt(20)), 12, 1e-9); assert.equal(C.zoneName(C.zoneOf(116.4)), '东八区'); assert.equal(C.zoneOf(127.4), 8); assert.equal(C.zoneOf(127.6), 9);
});
test('日界线：新的一天的范围', () => {
  near(C.zeroMeridian(C.uFromBeijing(8)), 0, 1e-9); near(C.uFromBeijing(20) % 24, 0, 1e-9);
  assert.ok(C.isNewDay(120, 5) && !C.isNewDay(100, 5) && !C.isNewDay(-170, 5));
  for (let u = 1; u < 24; u += 2.3) { let n = 0; for (let l = -179.95; l < 180; l += .1) n += C.isNewDay(l, u); near(n / 3600, C.newShare(u), .001); near(C.hourAt(C.zeroMeridian(u), C.sunLonAt(C.wrap24(u - 4))) % 24, 0, 1e-6); }
});
test('昼渐长、昼渐短只看日期', () => {
  const day = (m, d) => Math.round((Date.UTC(2025, m - 1, d) - Date.UTC(2025, 0, 1)) / 864e5) + 1;
  for (const [m, d, up] of [[1, 5, 1], [3, 1, 1], [4, 12, 1], [6, 20, 1], [6, 24, 0], [8, 28, 0], [10, 27, 0], [12, 20, 0], [12, 28, 1]]) { const k = day(m, d); assert.equal(C.dateText(k), `${m}月${d}日`); assert.equal(C.northward(k), !!up, `${m}月${d}日`); if (Math.abs(k - 173) > 3 && Math.abs(k - 356) > 3 && k < 360) assert.equal(C.dayLen(40, C.decOf(k + 2)) > C.dayLen(40, C.decOf(k)), !!up, `${m}月${d}日的昼长`); }
});
test('昼弧保留一位小数，÷15 正好是旁边的昼长', () => {
  assert.equal(C.arcText(40, C.EPS), '222.7°'); assert.equal(C.dayText(40, C.EPS), '14 时 51 分'); assert.equal(C.arcText(40, -C.EPS), '137.3°'); assert.equal(C.dayText(40, -C.EPS), '9 时 9 分');
  assert.equal(C.arcText(0, C.EPS), '180°'); assert.equal(C.arcText(70, C.EPS), '360°'); assert.equal(C.arcText(-70, C.EPS), '0°');
  for (let l = -90; l <= 90; l += 1) for (let d = 1; d <= 365; d += 4) { const dec = C.decOf(d), a = parseFloat(C.arcText(l, dec)); assert.equal(C.durText(a / 15), C.dayText(l, dec)); near(a / 15, C.dayLen(l, dec), .0034, `${l} ${d}`); }
});
test('二分二至以外的昼长写“约”，赤道和极昼极夜不写', () => {
  const at = (lat, d) => C.dayText(lat, C.decOf(d), d);
  for (const t of C.TERMS) for (const l of [-40, 0, 40, 70]) assert.ok(!at(l, t.day).includes('约'));
  assert.equal(at(40, 60), '约 11 时 8 分'); assert.equal(at(0, 60), '12 小时'); assert.equal(at(80, 150), '24 小时'); assert.equal(at(-80, 150), '0 小时');
});
test('楼间距的结论句：先写高度，层数四舍五入', () => {
  const at = (lat, f, gap) => C.shadeText(f * 3 - gap * Math.tan(C.noon(lat, -C.EPS) * Math.PI / 180));
  assert.equal(at(50, 10, 40), '后楼约 18 米以下（约 6 层）正午晒不到太阳'); assert.equal(at(40, 10, 40), '后楼约 10 米以下（约 3 层）正午晒不到太阳');
  assert.equal(C.shadeText(1.2), '后楼约 1 米以下（不到 1 层）正午晒不到太阳'); assert.equal(C.shadeText(.2), '后楼底部不到 1 米（不到 1 层）正午晒不到太阳');
});
test('昼长：几何值，与美国海军天文台的公布值只差大气折射和太阳视半径', () => {
  near(C.dayLen(40, C.EPS), 14.85, .02); near(C.dayLen(40, -C.EPS), 9.15, .02);
  for (const [l, long, short] of [[40, 15 + 2 / 60, 9 + 20 / 60], [60, 18 + 53 / 60, 5 + 52 / 60]]) { const a = long - C.dayLen(l, C.EPS), b = short - C.dayLen(l, -C.EPS); assert.ok(a > 0 && a < .45 && b > 0 && b < .45, `${l} ${a} ${b}`); }
  for (let d = 1; d <= 365; d += 7) near(C.dayLen(0, C.decOf(d)), 12, 1e-9);
  assert.equal(C.dayLen(90 - C.EPS, C.EPS), 24); assert.equal(C.dayLen(C.EPS - 90, C.EPS), 0); assert.equal(C.dayLen(90, 10), 24); assert.equal(C.dayLen(-90, 10), 0);
});
test('正午太阳高度和影子朝向', () => {
  assert.equal(C.dm(C.noon(40, C.EPS)), '73°26′'); assert.equal(C.dm(C.noon(40, -C.EPS)), '26°34′'); assert.equal(C.dm(C.noon(0, C.EPS)), '66°34′');
  assert.equal(C.shadowSide(40, C.EPS), 'north'); assert.equal(C.shadowSide(0, C.EPS), 'south'); assert.equal(C.shadowSide(C.EPS, C.EPS), 'zero'); assert.equal(C.shadowSide(80, -C.EPS), 'none');
  for (const [l, d] of [[40, 23], [-30, 10], [5, 20]]) { const v = C.sunENU(l, d, 12); near(Math.asin(v[1]) * 180 / Math.PI, C.noon(l, d), 1e-6); assert.ok(v[2] * (l > d ? -1 : 1) > 0, '太阳方位'); }
  assert.ok(C.sunENU(40, 0, 6)[0] > .99, '春分日出正东');
});
test('楼间距和集热板倾角', () => { near(C.minGap(30, 40), 30 / Math.tan(26.5667 * Math.PI / 180), .01); near(C.bestTilt(40, -C.EPS), 63.433, .01); });
test('时间换算的算式', () => {
  const v = (t, a, b) => C.timeSteps(t, a, b).map((x) => x[1]);
  assert.deepEqual(v(14, 120, 75), ['120°－75°＝45°', '45°÷15°＝3 小时', '75°E 在西边，用减法', '14:00－3 小时＝11:00']);
  assert.deepEqual(v(8, 120, -75), ['一东一西，120°＋75°＝195°', '195°÷15°＝13 小时', '75°W 在西边，用减法', '8:00－13 小时＋24 小时＝前一天 19:00']);
  assert.equal(v(20, 120, 0)[3], '20:00－8 小时＝12:00'); assert.equal(v(18, 0, 135)[3], '18:00＋9 小时－24 小时＝第二天 3:00'); assert.equal(v(12, 0, 5)[3], '12:00＋20 分＝12:20');
  for (let a = -175; a <= 175; a += 35) for (let b = -175; b <= 175; b += 25) for (const t of [0, 7.5, 23]) { const s = v(t, a, b), w = C.hourAt(b, C.sunLonAt(C.wrap24(t + (120 - a) / 15))); assert.ok(s[3].endsWith(C.hm(w)), `${t} ${a} ${b} ${s[3]}`); }
});
test('日期范围的算式', () => {
  const v = (u) => C.dateSteps(u).map((x) => x[1]);
  assert.deepEqual(v(12), ['北京时间 8:00＋4 小时＝12:00', '在 180° 以西 12×15°＝180°，是 0°', '从 0° 向东到 180°', '12÷24＝1/2']);
  assert.equal(v(6)[1], '在 180° 以西 6×15°＝90°，是 90°E'); assert.equal(v(18)[1], '在 180° 以西 18×15°＝270°，是 90°W'); assert.equal(v(18)[3], '18÷24＝3/4'); assert.equal(v(2)[0], '北京时间 22:00＋4 小时＝次日 2:00'); assert.equal(v(24)[0], '北京时间 20:00＋4 小时＝24:00');
});
test('正午太阳高度的算式', () => {
  const v = (l, d) => C.noonSteps(l, d).map((x) => x[1]);
  assert.deepEqual(v(40, C.EPS), ['23°26′N，北回归线', '同在北半球，40°－23°26′＝16°34′', '90°－16°34′＝73°26′', '太阳在正南，影子朝北']);
  assert.deepEqual(v(40, -C.EPS).slice(1, 3), ['分在两半球，40°＋23°26′＝63°26′', '90°－63°26′＝26°34′']); assert.equal(v(0, C.EPS)[2], '90°－23°26′＝66°34′'); assert.equal(v(0, 0)[3], '太阳在头顶，没有影子'); assert.equal(v(-30, -C.EPS)[2], '90°－6°34′＝83°26′');
});
test('日界线走向：避开陆地，绕过基里巴斯', () => {
  const at = (la) => DATELINE.slice(1).flatMap((p, i) => { const q = DATELINE[i]; if ((q[0] - la) * (p[0] - la) > 0 || q[0] === p[0]) return []; return [q[1] + (p[1] - q[1]) * (la - q[0]) / (p[0] - q[0])]; });
  assert.ok(Math.max(...at(-10)) > 208, '东到约 150°W'); assert.ok(at(66)[0] > 190, '楚科奇半岛以东'); assert.ok(at(53.01)[0] < 171, '阿留申群岛以西'); assert.ok(at(-13.6)[0] > 188.2, '萨摩亚在西侧'); near(at(30)[0], 180, 1e-9);
});
