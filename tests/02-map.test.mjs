// 02《地图与地形图》：地形部位的标注对照高程数据、等高线走向、比例尺和方向换算。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { Field, length } from '../shared/terrain/field.js';
import { bandOf, ATLAS } from '../shared/terrain/tint.js';
import * as S from '../courseware/02-map/sites.js';
import * as C from '../courseware/02-map/calc.js';
import * as I from '../courseware/02-map/inland.js';

const dir = new URL('../courseware/02-map/assets/', import.meta.url), meta = JSON.parse(readFileSync(new URL('meta.json', dir)));
/** 读 8 位 RGB 的 PNG（不隔行），还原成高程 */
function field(name, width, height) {
  const b = readFileSync(new URL(`${name}.png`, dir)), m = meta[name]; let p = 8, w = 0, h = 0; const parts = [];
  while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8); if (t === 'IHDR') { w = b.readUInt32BE(p + 8); h = b.readUInt32BE(p + 12); assert.deepEqual([b[p + 16], b[p + 17], b[p + 20]], [8, 2, 0]); } if (t === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; }
  const raw = inflateSync(Buffer.concat(parts)), bpp = 3, row = w * bpp, out = new Uint8Array(row * h), data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)]; for (let i = 0; i < row; i++) { const x = raw[y * (row + 1) + 1 + i], a = i >= bpp ? out[y * row + i - bpp] : 0, u = y ? out[(y - 1) * row + i] : 0, c = y && i >= bpp ? out[(y - 1) * row + i - bpp] : 0; let q = 0; if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = (a + u) >> 1; else if (f === 4) { const e = a + u - c, A = Math.abs(e - a), B = Math.abs(e - u), D = Math.abs(e - c); q = A <= B && A <= D ? a : B <= D ? u : c; } out[y * row + i] = x + q; } }
  for (let i = 0; i < data.length; i++) data[i] = m.base + (out[i * 3] * 256 + out[i * 3 + 1]) * m.unit;
  return new Field({ w, h, data, width, height });
}
const F = field('mountain', S.SIZE);

test('山峰：海拔与标注一致，四周都更低', () => {
  for (const p of S.PEAKS) { assert.ok(Math.abs(F.at(p.x, p.y) - p.h) < 4, `${p.id} ${F.at(p.x, p.y)}`); for (const r of [90, 180]) assert.ok(S.around(F, p.x, p.y, r).up <= .06, `${p.id} r=${r}`); }
});
test('鞍部：两个山头之间的最低处，高低交替四次', () => {
  for (const s of S.SADDLES) { const [a, b] = s.between.map((id) => S.PEAKS.find((p) => p.id === id)), q = F.pass([a.x, a.y], [b.x, b.y]); assert.ok(Math.hypot(q.x - s.x, q.y - s.y) < 60, JSON.stringify(q)); assert.ok(Math.abs(q.h - s.h) < 4 && q.h < a.h && q.h < b.h); assert.ok([120, 180, 240].some((r) => S.around(F, s.x, s.y, r).turn >= 4)); }
});
const inner = (path) => path.slice(1, -1).concat(path.slice(1).map((p, i) => [(p[0] + path[i][0]) / 2, (p[1] + path[i][1]) / 2])); // 端点接着山顶或坡脚，不算
const mean = (path, f) => { const v = inner(path).map(([x, y]) => [130, 200, 270].reduce((s, r) => s + S.around(F, x, y, r).up / 3, 0)); return f(v); };
test('山脊两侧低，山谷两侧高', () => {
  const avg = (v) => v.reduce((a, b) => a + b) / v.length;
  for (const r of S.RIDGES) { assert.ok(mean(r.path, avg) < .42, `${r.id} ${mean(r.path, avg)}`); assert.ok(mean(r.path, (v) => Math.max(...v)) < .52, `${r.id} 最差 ${mean(r.path, (v) => Math.max(...v))}`); }
  for (const r of S.VALLEYS) { assert.ok(mean(r.path, avg) > .56, `${r.id} ${mean(r.path, avg)}`); assert.ok(mean(r.path, (v) => Math.min(...v)) > .48, `${r.id} 最差 ${mean(r.path, (v) => Math.min(...v))}`); }
});
test('陡崖：坡度在 58° 以上，100 米内落差很大', () => {
  for (const c of S.CLIFFS) { let s = 0, lo = 1e9, hi = 0; for (let a = 0; a < 36; a++) for (const r of [0, 30, 60, 100]) { const x = c.x + r * Math.cos(a / 18 * Math.PI), y = c.y + r * Math.sin(a / 18 * Math.PI), h = F.at(x, y); s = Math.max(s, F.slope(x, y, 18)); lo = Math.min(lo, h); hi = Math.max(hi, h); } assert.ok(s >= 58, `${c.id} ${s}`); assert.ok(hi - lo > 200, `${c.id} 落差 ${hi - lo}`); }
});
test('缓坡与陡坡水平距离相同，陡坡穿过的等高线更多', () => {
  const D = {}; for (const k of ['gentle', 'steep']) { const [a, b] = S.SLOPES[k]; assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - 600) < 1); D[k] = F.at(...a) - F.at(...b); } assert.ok(D.steep > D.gentle * 2, JSON.stringify(D));
});
test('点哪里认哪里：标注过的地方认得对，平缓处不乱认', () => {
  const at = (x, y) => S.formAt(F, x, y); S.PEAKS.forEach((p) => assert.equal(at(p.x, p.y), '山峰', p.id)); S.SADDLES.forEach((p) => assert.equal(at(p.x, p.y), '鞍部')); S.CLIFFS.forEach((p) => assert.equal(at(p.x, p.y), '陡崖', p.id));
  const ok = (list, t) => list.forEach((r) => inner(r.path).forEach(([x, y]) => assert.ok([t, '山峰', '鞍部', '陡崖'].includes(at(x, y)), `${r.id} ${x},${y} ${at(x, y)}`))); ok(S.RIDGES, '山脊'); ok(S.VALLEYS, '山谷');
  for (const [x, y] of [[2000, 4200], [1500, 3600], [3000, 4400]]) assert.equal(at(x, y), '');
});
test('陡崖和陡坡分得开：没标注的地方要坡度到 70° 或等高线相隔不到 25 米才叫陡崖', () => {
  assert.equal(S.formAt(F, 2675, 575), '陡坡'); let cliff = 0, steep = 0, n = 0;
  for (let y = 40; y < 4600; y += 50) for (let x = 40; x < 4600; x += 50) { n++; const t = S.formAt(F, x, y); if (t === '陡崖') { cliff++; if (!S.CLIFFS.some((r) => S.distToPath(x, y, r.path) < 60)) assert.ok(F.slope(x, y, 9) >= 70 || S.spacing(F, x, y) < 25, `${x},${y}`); } if (t === '陡坡') { steep++; assert.ok(F.slope(x, y, 40) >= S.STEEP); } }
  assert.ok(cliff / n < .015 && steep > cliff, `陡崖 ${cliff}，陡坡 ${steep}，共 ${n}`); assert.ok(S.CLIFFS.every((r) => r.path.slice(1, -1).every(([x, y]) => S.formAt(F, x, y) === '陡崖')));
});
test('山峰的标注和读数取整后相同', () => S.PEAKS.forEach((p) => assert.equal(Math.round(F.at(p.x, p.y)), p.h, p.id)));
test('世界图：低于海平面的陆地、湖泊和海分得开', () => {
  const W = field('world', 40e6, 20e6), runs = JSON.parse(readFileSync(new URL('lakes.json', dir))).runs, K = I.classify(W, -180, runs), read = (lat, lon) => { const u = (lon + 180) / 360, v = (90 - lat) / 180; return I.reading(W, K, u, v, W.at(u * 40e6, v * 20e6)); };
  for (const [n, lat, lon, e] of [['吐鲁番', 42.8, 89.2, -100], ['盖塔拉', 29.7, 27.4, -50], ['阿法尔', 14.1, 40.4, -100]]) { const r = read(lat, lon); assert.equal(r.kind, 'low', n); assert.ok(Math.abs(r.e - e) <= 50, `${n} ${r.e}`); }
  for (const [n, lat, lon] of [['里海', 41.8, 50.8], ['贝加尔湖', 53.9, 108.4], ['苏必利尔湖', 47.7, -87.2], ['死海', 31.5, 35.5], ['密歇根湖', 43.5, -87], ['密歇根湖南端', 41.9, -87.2], ['休伦湖', 44.8, -82.4], ['乔治亚湾', 45.3, -80.8], ['伊利湖', 42.2, -81.2], ['安大略湖', 43.6, -77.9], ['维多利亚湖', -1, 33], ['坦噶尼喀湖', -6, 29.5], ['马拉维湖', -12, 34.6], ['大熊湖', 66, -121], ['大奴湖', 61.6, -114.5], ['巴尔喀什湖', 46, 74], ['的的喀喀湖', -15.8, -69.4], ['拉多加湖', 61, 31.5], ['青海湖', 36.9, 100.2]]) assert.equal(read(lat, lon).kind, 'lake', n);
  for (const [n, lat, lon] of [['太平洋', 0, -150], ['黑海', 43, 34], ['红海', 20, 38.5], ['地中海', 34, 20], ['波罗的海', 58, 20], ['马里亚纳海沟', 11.35, 142.2]]) assert.equal(read(lat, lon).kind, 'sea', n);
  let low = 0, lake = 0; K.forEach((k, i) => { if (k === I.LOW) low++; if (k === I.LAKE) lake++; if (k === I.LOW) assert.ok(W.data[i] < 0); }); assert.ok(low > 80 && low < 130 && lake > 3300 && lake < 3800, `${low} ${lake}`);
  for (const [n, lat, lon, a, b] of [['密歇根湖西岸的陆地', 42.5, -88.6, 200, 350], ['维多利亚湖东边的陆地', -1, 35.2, 1500, 2500], ['艾尔湖（平时干涸）', -28.6, 137.4, 0, 50]]) { const r = read(lat, lon); assert.ok(r.kind === 'land' && r.e >= a && r.e <= b, `${n} ${JSON.stringify(r)}`); }
  const R = I.classify({ ...W, data: Float32Array.from({ length: W.w * W.h }, (_, i) => W.data[(i / W.w | 0) * W.w + (i % W.w + 750) % W.w]) }, -30, runs); for (let i = 0; i < K.length; i++) assert.equal(R[(i / W.w | 0) * W.w + (i % W.w - 750 + W.w) % W.w], K[i]); // 图的左边缘换成 30°W，认出来的格子不变
  // 没有漏进大洋
  const P = I.paintData(W.data, K); K.forEach((k, i) => assert.equal(P[i], k === I.LOW ? 1 : W.data[i]));
});
test('认作山脊的地方两侧低，认作山谷的地方两侧高', () => {
  let n = 0; for (let y = 220; y < 4400; y += 70) for (let x = 220; x < 4400; x += 70) { const t = S.formAt(F, x, y); if (t !== '山脊' && t !== '山谷') continue; n++; const up = [130, 200, 270].reduce((s, r) => s + S.around(F, x, y, r).up / 3, 0); assert.ok(t === '山脊' ? up < .5 : up > .5, `${t} ${x},${y} ${up}`); } assert.ok(n > 60);
});
test('过某点的等高线海拔一致；雨水一路往低处流', () => {
  for (const [x, y] of [[672, 2560], [950, 2850], [1900, 700], [2850, 1500]]) { const P = S.contourThrough(F, x, y), e = F.at(x, y); assert.ok(P.length > 4); P.forEach((p) => assert.ok(Math.abs(F.at(...p) - e) < 4)); const W = S.flowDown(F, x, y); assert.ok(W.length > 10); for (let i = 3; i < W.length; i++) assert.ok(F.at(...W[i]) < F.at(...W[i - 3]) + 1); }
});
test('只演示、不出题：源码里没有出题和计分，标题不写成问句', () => {
  const root = new URL('../courseware/02-map/', import.meta.url), files = [...readdirSync(root).filter((f) => /\.(js|css)$/.test(f)), ...readdirSync(new URL('scenes/', root)).map((f) => 'scenes/' + f)], text = files.map((f) => readFileSync(new URL(f, root), 'utf8')).concat(readFileSync(new URL('../shared/terrain/view.js', import.meta.url), 'utf8')).join('\n');
  assert.ok(!/guess|揭晓|抢答|答对|得分|shell\.game|\bgame\b|noScore/.test(text)); for (const m of text.matchAll(/(?:title|question): '([^']*)'/g)) assert.ok(!/[？?]|吗|哪个|多少/.test(m[1]), m[1]);
});
test('等高线：线上各点海拔相等，前进时高处在右手边', () => {
  for (const { level, lines } of F.contours(100)) for (const l of lines) { if (length(l.pts) < 200) continue; const i = l.pts.length >> 1, [a, b] = [l.pts[i - 1], l.pts[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); l.pts.forEach((p) => assert.ok(Math.abs(F.at(...p) - level) < 3)); if (d < 1) continue; const n = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; assert.ok(F.at(m[0] + n[0] * 3, m[1] + n[1] * 3) >= F.at(m[0] - n[0] * 3, m[1] - n[1] * 3), `${level}`); }
});
test('比例尺换算', () => {
  for (const [km, d, one] of [[960, 4e6, '40 千米'], [240, 1e6, '10 千米'], [60, 250000, '2.5 千米'], [12, 50000, '500 米'], [2.4, 10000, '100 米']]) { assert.equal(C.den(km), d); assert.equal(C.dist(km * 1000 / C.CM), one); assert.ok(Math.abs(d / 100 - km * 1000 / C.CM) < 1e-6); }
});
test('方向：一般地图、指向标、极地', () => {
  assert.equal(C.dirOf(C.bearing([0, 0], [0, -1])), '正北'); assert.equal(C.dirOf(C.bearing([0, 0], [1, 0])), '正东'); assert.equal(C.dirOf(C.bearing([0, 0], [-1, 1])), '西南');
  for (const [a, t] of [[5, '正北'], [10, '东北'], [20, '东北'], [-5, '正北'], [-10, '西北'], [85, '正东'], [80, '东北'], [100, '东南'], [170, '东南'], [176, '正南'], [190, '西南'], [265, '正西'], [280, '西北'], [355, '正北'], [405, '东北']]) assert.equal(C.dirOf(a), t, `${a}°`);
  for (const s of [1, -1]) for (const lon of [-140, 0, 35, 100]) { const p = C.project(s * 60, lon, s), n = C.project(s * 60 + 1, lon, s), e = C.project(s * 60, lon + 1, s), q = C.unproject(...p, s); assert.ok(Math.abs(q.lat - s * 60) < 1e-9 && Math.abs(q.lon - lon) < 1e-9); const north = C.bearing(p, n), east = C.bearing(p, e); assert.ok(Math.abs((((east - north) % 360) + 360) % 360 - 90) < 1, '面向北，右手边是东'); assert.equal(Math.hypot(...n) < Math.hypot(...p), s > 0); }
});
test('五种地形的样地名副其实', () => {
  const B = Object.fromEntries(['andes', 'kazakh', 'brazil', 'amazon', 'congo'].map((n) => [n, field(n, meta[n].km[0] * 1000, meta[n].km[1] * 1000)])), land = (f) => [...f.data].filter((v) => v > 0).sort((a, b) => a - b), mid = (a) => a[a.length >> 1];
  assert.ok(B.andes.max > 5000); assert.ok(mid(land(B.amazon)) < 200, `亚马孙 ${mid(land(B.amazon))}`); assert.ok(mid(land(B.brazil)) > 450, `巴西 ${mid(land(B.brazil))}`); const hill = land(B.kazakh); assert.ok(B.kazakh.max < 1000 && mid(hill) < 420 && hill.filter((v) => v >= 200 && v < 500).length / hill.length > .8, `丘陵 ${mid(hill)}`);
  const f = B.congo, c = f.at(f.width * .5, f.height * .45); assert.ok(c < 500, `刚果盆地中心 ${c}`); for (const [u, v] of [[.22, .3], [.5, .12], [.86, .5], [.5, .92]]) assert.ok(f.at(f.width * u, f.height * v) > c, `${u},${v}`);
});
test('分层设色的分界', () => { assert.equal(ATLAS.colors.length, ATLAS.levels.length + 1); assert.equal(ATLAS.colors[bandOf(ATLAS, 100)], '#7dbb6e'); assert.equal(bandOf(ATLAS, 0), 5); assert.equal(bandOf(ATLAS, -1), 4); });
