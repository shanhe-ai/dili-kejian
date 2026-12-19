// 《气候》：课件里写出来的结论，逐条用数据核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as C from '../courseware/05-climate/climate.js';
import { STATION, WALK, ZONAL, ANOMALY, CO2 } from '../courseware/05-climate/assets/data.js';

const bin = (f) => new Uint8Array(readFileSync(new URL(`../courseware/05-climate/assets/${f}.bin`, import.meta.url)));
const map = C.unpackTypes(bin('climate_types')), grid = C.climateGrid(bin('climate_grid')), W = C.windField(bin('wind_air'));
const name = (la, lo) => (C.TYPES[C.typeAt(map, la, lo, 3)] || { name: '海' }).name.replace('气候', '');
const mean = (f, m, [a, b], [c, d]) => { let s = 0, n = 0; for (let la = a; la <= b; la += 2.5) for (let lo = c; lo <= d; lo += 2.5) { s += f(m, la, lo); n++; } return s / n; };

test('四种典型类型：12 个真实台站都判对，课本的描述也对得上', () => {
  const want = { 1: ['singapore', 'pontianak', 'belem'], 2: ['bamako', 'kano', 'tindal'], 7: ['beijing', 'harbin', 'seoul'], 10: ['barrow', 'dikson', 'resolute'] };
  const heat = { 1: '全年高温', 2: '全年高温', 7: '夏季高温，冬季寒冷', 10: '气温终年很低' }, rain = { 1: '全年多雨', 2: '有明显的干湿两季', 7: '降水集中在夏季' };
  for (const id in want) for (const p of want[id]) { const s = STATION[p], j = C.judge(s.temp, s.rain); assert.equal(j.type, +id, p); assert.equal(j.heat, heat[id], p); if (rain[id]) assert.equal(j.rain, rain[id], p); }
});
test('不典型的台站不硬套名称', () => { for (const p of ['valentia', 'astana']) assert.equal(C.judge(STATION[p].temp, STATION[p].rain).type, 0, p); });

test('气候类型图：有把握的地点与课本一致', () => {
  for (const [la, lo, n] of [[0, 20, '热带雨林'], [-3, -62, '热带雨林'], [1, 114, '热带雨林'], [12, 10, '热带草原'], [-12, 25, '热带草原'], [-15, -50, '热带草原'], [20, 78, '热带季风'], [16, 102, '热带季风'], [23, 10, '热带沙漠'], [22, 48, '热带沙漠'], [-25, 128, '热带沙漠'],
    [28, 113, '亚热带季风和湿润'], [33, -85, '亚热带季风和湿润'], [38, -5, '地中海'], [36, 37, '地中海'], [40, 116, '温带季风'], [45, 127, '温带季风'], [48, 68, '温带大陆性'], [55, 45, '温带大陆性'], [47, -100, '温带大陆性'], [52, -1, '温带海洋性'], [48, 1, '温带海洋性'], [75, -40, '寒带'], [-80, 60, '寒带'], [33, 88, '高原山地']]) assert.equal(name(la, lo), n, `${la}, ${lo}`);
});
test('气候类型图：验收城市', () => {
  const want = {
    温带季风: { 漠河: [52.97, 122.5], 哈尔滨: [45.8, 126.5], 沈阳: [41.8, 123.4], 北京: [39.9, 116.4], 济南: [36.65, 117], 郑州: [34.75, 113.6], 徐州: [34.27, 117.2], 西安: [34.3, 108.9], 首尔: [37.57, 127], 宝鸡: [34.36, 107.14], 天水: [34.58, 105.72], 连云港: [34.6, 119.2] },
    亚热带季风和湿润: { 上海: [31.23, 121.47], 南京: [32.06, 118.8], 武汉: [30.6, 114.3], 成都: [30.67, 104.07], 重庆: [29.56, 106.55], 广州: [23.13, 113.26], 深圳: [22.55, 114.06], 香港: [22.3, 114.17], 台北: [25.05, 121.5], 百色: [23.9, 106.6] },
    热带季风: { 海口: [20.03, 110.33], 三亚: [18.25, 109.5], 景洪: [22, 100.8], 高雄: [22.63, 120.3], 湛江: [21.2, 110.4] },
    温带大陆性: { 乌鲁木齐: [43.8, 87.6], 海拉尔: [49.2, 119.7], 莫斯科: [55.75, 37.6], 纽约: [40.7, -74], 华盛顿: [38.9, -77.04], 兰州: [36.06, 103.83] },
    温带海洋性: { 伦敦: [51.5, -.1], 巴黎: [48.86, 2.35], 卑尔根: [60.39, 5.33], 斯塔万格: [58.97, 5.73] }, 高原山地: { 拉萨: [29.65, 91.1] }, 热带雨林: { 凯恩斯: [-16.92, 145.75] }, 地中海: { 阿德莱德: [-34.93, 138.6] },
  };
  for (const t in want) for (const c in want[t]) assert.equal(name(...want[t][c]), t, c);
  for (let la = 35; la < 50; la += .2) for (let lo = 45; lo < 90; lo += .2) assert.notEqual(C.typeAt(map, la + .1, lo + .1), 4, `${la}, ${lo}`);
});
test('气候类型图：华南到中南半岛、波兰（第二轮）', () => {
  const want = { 热带季风: { 景洪: [22, 100.8], 湛江: [21.2, 110.4], 海口: [20.03, 110.33], 河内: [21.03, 105.85], 仰光: [16.85, 96.15], 加尔各答: [22.57, 88.36], 古瓦哈提: [26.14, 91.74], 迪布鲁格尔: [27.48, 94.9], 密支那: [25.38, 97.4] },
    亚热带季风和湿润: { 南宁: [22.82, 108.32], 百色: [23.9, 106.6], 崇左: [22.4, 107.36], 北海: [21.48, 109.1], 广州: [23.13, 113.26], 香港: [22.3, 114.17], 台北: [25.05, 121.5], 昆明: [25.04, 102.7], 凭祥: [22.1, 106.75], 高平: [22.67, 106.26] },
    温带海洋性: { 柏林: [52.52, 13.4], 什切青: [53.43, 14.55] }, 温带大陆性: { 华沙: [52.23, 21], 格但斯克: [54.35, 18.65], 克拉科夫: [50.06, 19.94] } };
  for (const t in want) for (const c in want[t]) assert.equal(name(...want[t][c]), t, c);
  const K = [3, 5, 11], at = (i, j) => C.typeAt(map, 90 - i * .2 - .1, -180 + j * .2 + .1); // 这一带没有沿同一条经线或纬线超过 3° 的界线
  const run = (cell, n, m) => { for (let i = 0; i < n; i++) { let len = 0; for (let j = 0; j < m; j++) { const [a, b] = cell(i, j); len = a !== b && K.includes(a) && K.includes(b) ? len + 1 : 0; assert.ok(len <= 15, `${i}, ${j}`); } } };
  run((i, j) => [at(300 + i, 1340 + j), at(301 + i, 1340 + j)], 65, 110); run((i, j) => [at(300 + j, 1340 + i), at(300 + j, 1341 + i)], 110, 65);
});
test('气候类型图：第三到五轮改过的几块', () => {
  const want = { 热带季风: { 湛江: [21.27, 110.36], 古瓦哈提: [26.14, 91.74], 密支那: [25.38, 97.4], 瑞丽: [24.01, 97.85], 景洪: [22, 100.8] }, 亚热带季风和湿润: { 北海: [21.48, 109.12], 昆明: [25.04, 102.7], 大理: [25.6, 100.27], 腾冲: [25.02, 98.49], 葡萄: [27.34, 97.4], 崇左: [22.4, 107.36] }, 高原山地: { 拉萨: [29.65, 91.1], 香格里拉: [27.83, 99.7] },
    地中海: { 加济安泰普: [37.07, 37.38], 尚勒乌尔法: [37.16, 38.79], 迪亚巴克尔: [37.91, 40.24], 阿勒颇: [36.2, 37.16], 摩苏尔: [36.34, 43.13], 埃尔比勒: [36.19, 44.01], 大马士革: [33.51, 36.29] }, 热带沙漠: { 努瓦克肖特: [18.09, -15.97], 廷巴克图: [16.77, -3.01], 巴格达: [33.31, 44.37] }, 热带草原: { 达喀尔: [14.69, -17.44], 巴马科: [12.64, -8], 尼奥罗: [15.23, -9.59], 卡伊: [14.45, -11.44] }, 温带季风: { 漠河: [52.97, 122.5] },
    温带大陆性: { 阿克苏: [41.17, 80.26], 喀什: [39.47, 75.99], 阿勒泰: [47.85, 88.14], 科布多: [48, 91.64], 苏莱曼尼亚: [35.56, 45.43], 基尔库克: [35.47, 44.39], 克尔曼沙阿: [34.31, 47.07], 萨南达季: [35.31, 47], 大不里士: [38.08, 46.29], 德黑兰: [35.69, 51.39], 华沙: [52.23, 21] }, 温带海洋性: { 柏林: [52.52, 13.4] } };
  for (const t in want) for (const c in want[t]) assert.equal(name(...want[t][c]), t, c);
  const at = (i, j) => C.typeAt(map, 90 - i * .2 - .1, -180 + j * .2 + .1); // 方框内没有沿同一条经线或纬线达到 1.6°（8 格）的界线
  for (const [s, n, w, e] of [[33.5, 38.5, 35.5, 43.5], [13, 18.5, -17.5, -4.5], [23, 30.5, 86, 99.5], [32, 38.5, 41.5, 50], [32.5, 35.5, 68, 74], [50.8, 55, 13, 21], [23.8, 28.8, 94.5, 99.5], [39.5, 42.3, 75.5, 81], [21.8, 24.2, 101.3, 105.5], [30.5, 33, 68, 72]]) {
    const i0 = Math.ceil((90 - n) / .2 - 1e-6), i1 = Math.floor((90 - s) / .2 + 1e-6), j0 = Math.ceil((w + 180) / .2 - 1e-6), j1 = Math.floor((e + 180) / .2 + 1e-6);
    const scan = (a0, a1, b0, b1, cell) => { for (let a = a0; a < a1; a++) { let len = 0, last = ''; for (let b = b0; b < b1; b++) { const [x, y] = cell(a, b), k = x && y && x !== y ? `${x}|${y}` : ''; len = k && k === last ? len + 1 : k ? 1 : 0; last = k; assert.ok(len < 8, `${a}, ${b}`); } } };
    scan(i0, i1 - 1, j0, j1, (i, j) => [at(i, j), at(i + 1, j)]); scan(j0, j1 - 1, i0, i1, (j, i) => [at(i, j), at(i, j + 1)]);
  }
  for (let la = 45.7; la < 51.5; la += .2) for (let lo = 84.1; lo < 94; lo += .2) assert.notEqual(name(la, lo), '高原山地', `${la}, ${lo}`); // 阿尔泰山并入温带大陆性
  for (let lon = -10.4; lon < -5.5; lon += .2) for (let la = 13.1; la < 16.2; la += .2) assert.equal(name(la, lon), '热带草原', `${la}, ${lon}`); // 撒哈拉南缘在 16.2°N 以北
});
test('由赤道到极地：热带、亚热带、温带、寒带依次出现；年平均气温总体下降', () => {
  const order = ['热带', '亚热带', '温带', '寒带'], seen = []; for (const [la, T] of WALK.lon) { if (!T) continue; const t = C.TYPES[C.typeAt(map, la, 20, 3)]; if (t && t.zone && !seen.includes(t.zone)) seen.push(t.zone); } assert.deepEqual(seen, order);
  const a = (v) => C.avg(ZONAL[v]); for (let v = 1; v <= 80; v++) assert.ok(Math.round(a(v)) <= Math.round(a(v - 1)), `${v}°N ${a(v)}`); assert.ok(a(5) > a(30) && a(30) > a(45) && a(45) > a(60) && a(60) > a(75));
});
test('中纬度由沿海到内陆：两岸较湿润，内部较干旱；内陆气温变化更大', () => {
  const L = WALK.lat.filter((e) => e[1]), P = (a, b) => C.avg(L.filter((e) => e[0] >= a && e[0] <= b).map((e) => C.sum(e[2]))), R = (a, b) => C.avg(L.filter((e) => e[0] >= a && e[0] <= b).map((e) => C.spread(e[1])));
  const west = P(-5, 5), inner = P(60, 80), east = P(130, 141); assert.ok(west > 2.5 * inner && east > 2 * inner, [west, inner, east].join()); assert.ok(R(60, 80) > 1.8 * R(-5, 5));
});
test('同纬度的海边和内陆：瓦伦西亚和阿斯塔纳', () => {
  const v = STATION.valentia, a = STATION.astana; assert.ok(Math.abs(v.lat - a.lat) < 1); assert.equal(v.temp[0].toFixed(1), '7.4'); assert.equal(a.temp[0].toFixed(1), '-14.5'); assert.ok(C.spread(a.temp) > 3 * C.spread(v.temp)); assert.ok(C.sum(v.rain) > 4 * C.sum(a.rain));
});
test('海拔每升高 100 米约下降 0.6 ℃：25 ℃ 往上 2 000 米是 13 ℃；两个真实台站也接近这个数', () => {
  assert.ok(Math.abs(C.cooler(25, 2000) - 13) < 1e-9); const d = (C.avg(STATION.innsbruck.temp) - C.avg(STATION.zugspitze.temp)) / ((2956 - 578) / 100); assert.ok(d > .5 && d < .7, String(d));
});
test('迎风坡多雨，背风坡少雨：夏威夷岛东西两岸；当地盛行偏东风', () => {
  assert.ok(C.sum(STATION.hilo.rain) > 10 * C.sum(STATION.waikoloa.rain)); for (let m = 0; m < 12; m++) assert.ok(W.u(m, 20, -152) < 0, String(m));
});
test('季风：1 月亚洲东部偏北风，7 月偏南风；南亚 1 月东北风，7 月西南风', () => {
  const E = [[25, 40], [115, 130]], S = [[7.5, 17.5], [60, 75]];
  assert.ok(mean(W.v, 0, ...E) < -1.5); assert.ok(mean(W.v, 6, ...E) > 1);
  assert.ok(mean(W.v, 0, ...S) < 0 && mean(W.u, 0, ...S) < 0); assert.ok(mean(W.v, 6, ...S) > 2 && mean(W.u, 6, ...S) > 5);
});
test('季风：冬季陆地比海洋冷，夏季陆地比海洋热；南亚 6—9 月多雨', () => {
  const T = (m, lo) => mean(W.t, m, [40, 50], lo); assert.ok(T(0, [105, 120]) < T(0, [155, 170]) - 10); assert.ok(T(6, [105, 120]) > T(6, [155, 170]) + 5);
  const r = grid(20.5, 78.5).rain; assert.ok(C.sum(r.slice(5, 9)) > .8 * C.sum(r));
});
test('全球变暖：近十年比 1880—1909 年高 1 ℃ 多；二氧化碳一路上升', () => {
  assert.ok(Math.abs(C.avg(ANOMALY.slice(0, 30))) < .01); const d = C.avg(ANOMALY.slice(-10)); assert.ok(d > 1.2 && d < 1.35, String(d)); assert.equal(CO2.length, ANOMALY.length); assert.ok(CO2[0] < 295 && CO2[CO2.length - 1] > 420);
  const w = new Int8Array(bin('warming').buffer).slice(14 * 180 * 90); let up = 0, all = 0; w.forEach((v, i) => { if (v === -128) return; const c = Math.cos((90 - (Math.floor(i / 180) + .5) * 2) * Math.PI / 180); all += c; if (v > 0) up += c; }); assert.ok(up / all > .85, String(up / all));
});
test('十二个台站所在的位置，类型图上也是同一种气候', () => {
  const want = { 1: ['singapore', 'pontianak', 'belem'], 2: ['bamako', 'kano', 'tindal'], 7: ['beijing', 'harbin', 'seoul'], 10: ['barrow', 'dikson', 'resolute'] };
  for (const id in want) for (const p of want[id]) assert.equal(C.typeAt(map, STATION[p].lat, STATION[p].lon, 3), +id, p);
});
test('只做演示：源码里没有出题、计分和计时', () => {
  const dir = new URL('../courseware/05-climate/', import.meta.url), files = ['index.js', 'common.js', 'climate.js', ...readdirSync(new URL('scenes/', dir)).map((f) => 'scenes/' + f)];
  for (const f of files) { const s = readFileSync(new URL(f, dir), 'utf8'); for (const w of [/\bguess\b/, /\bgame\b/, /\bquiz\b/, /揭晓|答对|答错|比赛|得分|练一练/]) assert.ok(!w.test(s), `${f} 里还有 ${w}`); for (const m of s.matchAll(/\b(?:title|question): '([^']*)'/g)) assert.ok(!/[？?]/.test(m[1]), `${f}：${m[1]}`); }
});
