// 《气温与降水》：课件里写出来的结论，逐条用数据核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { DAY, LAND, SEA, BEIJING, NEWYORK, sum } from '../courseware/04-weather/data.js';
import { toField, tempOf, rainOf, smooth, contours, loops, at } from '../courseware/04-weather/field.js';
import { SYMBOLS, SYM } from '../courseware/04-weather/symbols.js';
import { DIR, FORCE, LEVELS } from '../courseware/04-weather/wind.js';

const dir = new URL('../courseware/04-weather/', import.meta.url), course = JSON.parse(readFileSync(new URL('course.json', dir)));
/** 读灰度 PNG（8 位或 1 位，不隔行） */
function gray(name) {
  const b = readFileSync(new URL(`assets/${name}.png`, dir)); let p = 8, w, h, bits; const z = [];
  while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8); if (t === 'IHDR') { w = b.readUInt32BE(p + 8); h = b.readUInt32BE(p + 12); bits = b[p + 16]; assert.equal(b[p + 17], 0); assert.equal(b[p + 20], 0); } if (t === 'IDAT') z.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; }
  const raw = inflateSync(Buffer.concat(z)), row = Math.ceil(w * bits / 8), o = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)]; for (let i = 0; i < row; i++) { const x = raw[y * (row + 1) + 1 + i], a = i ? o[y * row + i - 1] : 0, u = y ? o[(y - 1) * row + i] : 0, c = y && i ? o[(y - 1) * row + i - 1] : 0, e = a + u - c, A = Math.abs(e - a), B = Math.abs(e - u), C = Math.abs(e - c); o[y * row + i] = x + [0, a, u, (a + u) >> 1, A <= B && A <= C ? a : B <= C ? u : c][f]; } }
  if (bits === 8) return { w, h, d: o }; const d = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = o[y * row + (x >> 3)] >> (7 - (x & 7)) & 1 ? 255 : 0; return { w, h, d };
}
const jan = toField(gray('t_jan'), tempOf), jul = toField(gray('t_jul'), tempOf), rain = toField(gray('p_year'), rainOf), land = gray('land');
const isLand = (la, lo) => land.d[Math.floor((90 - la) / 180 * land.h) * land.w + Math.floor((lo + 180) / 360 * land.w)] > 127;
const zonal = (f, la, only) => { let s = 0, n = 0; for (let lo = -179.5; lo < 180; lo++) if (only === undefined || isLand(la, lo) === only) { s += at(f, la, lo); n++; } return s / n; };
const hi = (a) => a.indexOf(Math.max(...a)), lo = (a) => a.indexOf(Math.min(...a));
const L = [-40, -30, -20, -10, 0, 10, 20, 30], iso = { jan: contours(smooth(jan, 512, 256, 1.6), L, { min: 16 }), jul: contours(smooth(jul, 512, 256, 1.6), L, { min: 16 }) };

test('气温日变化：午后 2 时最高，日出前后最低，正午不是最热', () => { assert.equal(hi(DAY), 14); assert.equal(lo(DAY), 5); assert.ok(DAY[12] < DAY[14]); assert.equal(+(Math.max(...DAY) - Math.min(...DAY)).toFixed(1), 9.6); });
test('气温年变化：北半球陆地 7 月最高、1 月最低；海洋 8 月最高、2 月最低；陆地年较差大', () => {
  assert.deepEqual([hi(LAND.t), lo(LAND.t), hi(SEA.t), lo(SEA.t)], [6, 0, 7, 1]); const r = (a) => Math.max(...a) - Math.min(...a); assert.ok(r(LAND.t) > 2 * r(SEA.t));
  for (const [f, m] of [[jan, 0], [jul, 6]]) { assert.ok(Math.abs(at(f, 40, 105) - LAND.t[m]) < .6); assert.ok(Math.abs(at(f, 40, 180) - SEA.t[m]) < .6); }
});
test('气温由低纬向高纬逐渐降低', () => { const y = (la) => (zonal(jan, la) + zonal(jul, la)) / 2; for (const s of [1, -1]) for (const [a, b] of [[10, 30], [30, 45], [45, 60], [60, 75]]) assert.ok(y(s * a) > y(s * b), `${s * a} → ${s * b}`); });
test('同纬度：1 月陆地比海洋冷，7 月陆地比海洋热（北半球中纬度）', () => { for (const la of [35, 40, 45, 50]) { assert.ok(zonal(jan, la, true) < zonal(jan, la, false)); assert.ok(zonal(jul, la, true) > zonal(jul, la, false)); } });
test('北半球等温线 1 月比 7 月密集：沿 110°E 和全纬圈都成立', () => {
  const n = (f) => { const s = smooth(f, 512, 256, 1.6); let k = 0; for (let la = 20; la < 70; la += .25) for (const v of L) if ((at(s, la, 110) < v) !== (at(s, la + .25, 110) < v)) k++; return k; };
  assert.equal(n(jan), 5); assert.equal(n(jul), 1); assert.ok(zonal(jan, 20) - zonal(jan, 70) > 1.5 * (zonal(jul, 20) - zonal(jul, 70)));
});
test('陆地上的等温线比海洋上曲折（北半球，按线的方向偏离东西向的程度）', () => {
  const k = { true: [0, 0], false: [0, 0] }; for (const m of ['jan', 'jul']) for (const c of iso[m]) for (let i = 1; i < c.pts.length; i++) { const [a, b] = c.pts[i - 1], [d, e] = c.pts[i], q = Math.cos(a * Math.PI / 180); if (a < 15 || a > 70 || e > 180 || b > 180 || Math.abs(e - b) > 5) continue; const g = k[isLand(a, b)]; g[0] += Math.abs(d - a); g[1] += Math.hypot(d - a, (e - b) * q); }
  assert.ok(k.true[0] / k.true[1] > 1.15 * k.false[0] / k.false[1], JSON.stringify(k));
});
test('闭合中心：1 月亚洲北部是低温中心，7 月北非和西亚是高温中心', () => {
  const has = (m, v, la, lon) => iso[m].some((c) => c.v === v && loops(c) && inside(c.pts, la, lon)), inside = (p, la, lon) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][0] > la) !== (p[j][0] > la) && lon < (p[j][1] - p[i][1]) * (la - p[i][0]) / (p[j][0] - p[i][0]) + p[i][1]) r = !r; return r; };
  assert.ok(has('jan', -30, 66, 127)); assert.ok(at(jan, 66, 127) < -30); assert.ok(has('jul', 30, 24, 5)); assert.ok(has('jul', 30, 24, 45)); assert.ok(at(jul, 24, 5) > 30);
});
test('降水的季节变化：北京集中在夏季，纽约各月相差不大', () => {
  assert.equal(hi(BEIJING), 6); const s = (BEIJING[5] + BEIJING[6] + BEIJING[7]) / BEIJING.reduce((a, b) => a + b); assert.ok(s > .66 && s < .69); assert.equal(sum(BEIJING), 529);
  assert.ok(Math.min(...NEWYORK) > 80 && Math.max(...NEWYORK) < 120); assert.equal(sum(NEWYORK), 1258); for (const d of [BEIJING, NEWYORK]) assert.equal(sum(d.map(Math.round)), sum(d)); // 照表里的整数加一遍，也是这个数
});
test('世界降水规律一：赤道附近多，两极附近少', () => { const e = zonal(rain, 0), p = Math.max(zonal(rain, 80), zonal(rain, -80)); assert.ok(e > 3 * p, `${e} ${p}`); assert.ok(at(rain, 0, 114) > 2000); });
test('规律二：南北回归线两侧，大陆东岸多、西岸少', () => { for (const [la, w, e] of [[23.5, -15.5, 114], [23.5, -110, -98.5], [-23.5, -70, -46], [-25, 114, 152]]) { assert.ok(isLand(la, w) && isLand(la, e), `${la} ${w} ${e} 应在陆地上`); assert.ok(at(rain, la, e) > 2 * at(rain, la, w), `${la}`); } });
test('规律三：中纬度沿海多、内陆少；安第斯山 45°S 西坡多、东坡少', () => { const [w, m, e] = [-1, 90, 136].map((o) => at(rain, 45, o)); assert.ok(w > 3 * m && e > 3 * m, `${w} ${m} ${e}`); assert.ok(at(rain, -45, -73.5) > 4 * at(rain, -45, -69.6)); });
test('天气符号照课本第 69 页和 GB/T 22164—2017：16 个、顺序、雨滴和雪花的个数', () => {
  assert.equal(SYMBOLS.map((s) => s.name).join(' '), '晴 多云 阴 小雨 中雨 大雨 暴雨 冰雹 雷阵雨 雨夹雪 小雪 中雪 大雪 雾 霜冻 沙尘暴');
  const n = (id, c) => SYM[id].body.split(c).length - 1, DROP = '#4fb0ff', CLOUD = '#8fa3bd';
  [1, 2, 3, 4].forEach((k) => { assert.equal(n(`rain${k}`, DROP), k); assert.equal(n(`rain${k}`, CLOUD), 1); });
  [1, 2, 3].forEach((k) => { assert.equal(SYM[`snow${k}`].body.split('<path').length - 1, k * 2); assert.equal(n(`snow${k}`, CLOUD), 0); }); assert.equal(n('hail', CLOUD), 0);
});
test('风的符号：一道风尾 2 级，半道 1 级，8 级一面风旗', () => { for (const [v, [full, half, flag]] of Object.entries(FORCE)) assert.equal(full * 2 + half + flag * 8, +v); assert.deepEqual(LEVELS, [2, 3, 4, 5, 6, 8]); assert.equal(DIR.length, 8); });
test('场景清单与代码一致；场景里的名字和 course.json 相同', () => {
  assert.equal(course.scenes.length, 5); const src = readFileSync(new URL('index.js', dir), 'utf8'), order = src.match(/SCENES = \[(.+?)\]/)[1].split(', ');
  course.scenes.forEach((s, i) => { assert.ok(existsSync(new URL(s.file, dir)), s.file); assert.match(src, new RegExp(`import ${order[i]} from './${s.file}'`)); assert.match(s.chapter, /第四章/); assert.ok(readFileSync(new URL(s.file, dir), 'utf8').includes(`title: '${s.name}'`), s.name); });
});
test('只演示、不出题：源码里没有选择题、对战、计分；标题和封面说明不写问句', () => {
  const root = new URL('../', import.meta.url), list = (d) => readdirSync(new URL(d, root), { withFileTypes: true }).filter((f) => f.isFile() && /\.(js|css|json)$/.test(f.name)).map((f) => d + f.name);
  for (const f of [...list('courseware/04-weather/'), ...list('courseware/04-weather/scenes/'), ...list('shared/charts/')]) {
    const s = readFileSync(new URL(f, root), 'utf8'); assert.doesNotMatch(s, /guess|揭晓|对答案|比赛|计分|得分|猜一猜|shell\.game|\bgame\b|scoring/, f);
    for (const [, t] of s.matchAll(/\b(?:title|question|card): '([^']*)'/g)) { assert.doesNotMatch(t, /[？?]/, `${f}：${t}`); if (/scenes\/s/.test(f)) for (const line of t.split('\\n')) assert.ok(line.length <= 18, `${f}：${line}`); }
  }
});
test('画图演示用的数据和结论一致', () => {
  const T = LAND.t.map(Math.round), R = NEWYORK.map(Math.round); assert.equal(Math.max(...T) - Math.min(...T), 35); assert.deepEqual([hi(T), lo(T)], [6, 0]); assert.deepEqual([Math.max(...R), Math.min(...R)], [117, 81]);
});
