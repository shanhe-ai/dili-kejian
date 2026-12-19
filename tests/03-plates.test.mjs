// 《海陆与板块》：素材数据和地理事实的核对
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { llToVec, vecToLl, angularDistance } from '../shared/globe/geo.js';

const dir = new URL('../courseware/03-plates/', import.meta.url), file = (p) => readFileSync(new URL(p, dir)), json = (p) => JSON.parse(file(p));
const ab = (p) => { const b = file(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m} 期望 ${b}±${e}，得到 ${a}`);
/** 8 位、不隔行的 PNG → { w, h, n 通道数, d } */
function png(p) {
  const b = file(p), idat = []; let o = 8, w, h, n; while (o < b.length) { const len = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), c = b.subarray(o + 8, o + 8 + len); if (t === 'IHDR') { w = c.readUInt32BE(0); h = c.readUInt32BE(4); assert.equal(c[8], 8); assert.equal(c[12], 0); n = { 0: 1, 2: 3 }[c[9]]; } if (t === 'IDAT') idat.push(c); o += 12 + len; }
  const r = inflateSync(Buffer.concat(idat)), q = w * n, d = new Uint8Array(q * h);
  for (let y = 0; y < h; y++) { const f = r[y * (q + 1)]; for (let x = 0; x < q; x++) { const A = x >= n ? d[y * q + x - n] : 0, B = y ? d[(y - 1) * q + x] : 0, C = y && x >= n ? d[(y - 1) * q + x - n] : 0, e = A + B - C, pa = Math.abs(e - A), pb = Math.abs(e - B), pc = Math.abs(e - C);
    d[y * q + x] = r[y * (q + 1) + 1 + x] + [0, A, B, (A + B) >> 1, pa <= pb && pa <= pc ? A : pb <= pc ? B : C][f]; } }
  return { w, h, n, d };
}
const ids = png('assets/ids.png'), zone = png('assets/zone.png').d, coast = png('assets/coast.png').d, { w: W, h: H } = ids;
const at = (la, lo) => Math.min(H - 1, Math.floor((90 - la) / 180 * H)) * W + Math.floor((lo + 180) / 360 * W) % W, G = { cont: zone.map((z) => (z < 8 ? z : 0)), plate: ids.d.filter((_, i) => i % 3 === 1) }, idAt = (k, la, lo) => G[k][at(la, lo)];
const ZONE = ['', '亚洲', '欧洲', '非洲', '北美洲', '南美洲', '大洋洲', '南极洲', '太平洋', '大西洋', '印度洋', '北冰洋', '里海'];
const CONT = ['海洋', '亚洲', '欧洲', '非洲', '北美洲', '南美洲', '大洋洲', '南极洲'], PLATE = ['', '亚欧板块', '非洲板块', '美洲板块', '太平洋板块', '印度洋板块', '南极洲板块'];
/** 按球面面积加权求和 */
const area = (pass) => { let s = 0, t = 0; for (let j = 0; j < H; j++) { const la = 90 - (j + .5) * 180 / H, c = Math.cos(la * Math.PI / 180); for (let i = 0; i < W; i++) { t += c; if (pass(j * W + i, la, -180 + (i + .5) * 360 / W)) s += c; } } return s / t; };

test('海洋约占 71%，陆地约占 29%', () => near(area((i) => G.cont[i] > 0), .29, .012, '陆地'));
test('陆地主要在北半球', () => { const n = area((i, la) => la > 0 && G.cont[i] > 0), s = area((i, la) => la < 0 && G.cont[i] > 0); near(n / (n + s), .67, .03, '北半球陆地占全部陆地'); near(n * 2, .39, .005, '北半球'); near(s * 2, .19, .005, '南半球（南极冰架算作陆地）'); });
test('陆半球的海洋面积仍大于陆地；哪个半球都一样', () => {
  const pts = []; for (let i = 0; i < 6000; i++) { const s = 1 - (2 * i + 1) / 6000, la = Math.asin(s) * 180 / Math.PI, lo = (i * 137.50776) % 360 - 180; pts.push([llToVec(la, lo), idAt('cont', la, lo) > 0]); }
  let best = 0; for (let la = -90; la <= 90; la += 6) for (let lo = -180; lo < 180; lo += 6) { const c = llToVec(la, lo); let a = 0, b = 0; for (const [p, l] of pts) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] > 0) { a++; if (l) b++; } best = Math.max(best, b / a); }
  assert.ok(best > .45 && best < .5, `陆地最多的半球，陆地占 ${best}`);
});
test('亚洲面积最大，大洋洲最小，七大洲都在', () => { const a = [1, 2, 3, 4, 5, 6, 7].map((k) => area((i) => G.cont[i] === k)); assert.ok(a.every((x) => x > 0)); assert.equal(a.indexOf(Math.max(...a)), 0); assert.equal(a.indexOf(Math.min(...a)), 5); });
test('各地属于哪个大洲', () => { for (const [n, la, lo] of [['亚洲', 35, 105], ['亚洲', 60, 100], ['亚洲', 24, 45], ['欧洲', 50, 10], ['非洲', 27, 30], ['非洲', 0, 25], ['北美洲', 40, -100], ['北美洲', 72, -40], ['南美洲', -10, -55], ['大洋洲', -25, 135], ['南极洲', -85, 0], ['海洋', 0, -140], ['海洋', -30, 80], ['海洋', 30, -45]]) assert.equal(CONT[idAt('cont', la, lo)], n, `${la}, ${lo}`); });
test('点选用的分区：每个像素都有归属，陆地和海岸线、大洲颜色一致', () => { let a = 0, b = 0; for (let i = 0; i < zone.length; i++) { const land = coast[i] > 128; if (land !== zone[i] < 8 || zone[i] < 1 || zone[i] > 12) a++; if (land && ids.d[i * 3] !== zone[i]) b++; } assert.equal(a, 0); assert.equal(b, 0); });
test('大洲和大洋的交界处：运河两侧、边缘海、里海、马来群岛', () => {
  for (const [n, la, lo] of [['亚洲', 29.5, 33.9], ['亚洲', 30.9, 33.5], ['亚洲', 30.5, 32.8], ['非洲', 30.5, 31.8], ['非洲', 28.5, 32.4], ['南美洲', 8.2, -77.7], ['南美洲', 9.1, -79.3], ['北美洲', 8.5, -81], ['太平洋', 8.5, -79.3], ['大西洋', 9.8, -79.9],
    ['太平洋', 15.5, -95], ['太平洋', 13, -90], ['太平洋', 12, -88], ['大西洋', 15, -82], ['北冰洋', 65.5, 38], ['北冰洋', 60, -85], ['里海', 42, 51], ['里海', 38.5, 51.5], ['大西洋', 43, 34], ['大西洋', 35, 18], ['大西洋', 58, 20], ['印度洋', 20, 38], ['印度洋', 27, 51], ['太平洋', 15, 115], ['太平洋', 40, 135], ['太平洋', -10, 145], ['太平洋', -16, 146.3],
    ['亚洲', -3.1, 129.5], ['亚洲', .8, 127.8], ['亚洲', -3.4, 126.7], ['亚洲', -1.5, 127.8], ['亚洲', -6.2, 134.4], ['亚洲', -7.6, 131.4], ['亚洲', -9.2, 125.1], ['欧洲', 35.2, 24.9], ['大洋洲', -5, 141], ['亚洲', 23.7, 121], ['亚洲', 39, 33], ['欧洲', 45, 41], ['亚洲', 41.5, 45]]) assert.equal(ZONE[zone[at(la, lo)]], n, `${la}, ${lo}`);
});
test('陆地上的大洲交界只有四处：乌拉尔山—乌拉尔河、大高加索山脉、土耳其海峡；苏伊士运河；巴拿马运河', () => {
  const ok = [[1, 2, 46, 70, 51, 67.5], [1, 2, 40.2, 45.2, 37, 50.3], [1, 2, 39.9, 41.4, 26, 29.3], [1, 3, 29.8, 31.4, 32.2, 32.7], [4, 5, 8.8, 9.5, -80.1, -79.5], [1, 6, -2, -1.7, 129.7, 130.1]]; // 最后一处是新几内亚岛西端外的小岛
  let k = 0; for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) for (const d of [1, W]) { const a = G.cont[y * W + x], b = G.cont[y * W + x + d]; if (!a || !b || a === b) continue; k++; const la = 90 - (y + .5) * 180 / H, lo = (x + .5) * 360 / W - 180, p = Math.min(a, b), q = Math.max(a, b); assert.ok(ok.some((r) => p === r[0] && q === r[1] && la > r[2] && la < r[3] && lo > r[4] && lo < r[5]), `${ZONE[p]}、${ZONE[q]} 在 ${la.toFixed(2)}, ${lo.toFixed(2)} 相接`); }
  assert.ok(k > 600);
});
test('四大洋：太平洋约占一半，北冰洋最小', () => { const a = [8, 9, 10, 11].map((z) => area((i) => zone[i] === z)), t = a.reduce((x, y) => x + y); near(a[0] / t, .49, .02, '太平洋'); assert.deepEqual([...a].sort((x, y) => y - x), a); });
test('苏伊士、巴拿马两侧分属不同大洲', () => { assert.equal(CONT[idAt('cont', 29.5, 30)], '非洲'); assert.equal(CONT[idAt('cont', 29.5, 36)], '亚洲'); assert.equal(CONT[idAt('cont', 14.5, -87)], '北美洲'); assert.equal(CONT[idAt('cont', 5, -74)], '南美洲'); });
test('六大板块：每个位置都有归属，典型位置正确', () => {
  assert.ok(G.plate.every((k) => k >= 1 && k <= 6));
  for (const [n, la, lo] of [['亚欧板块', 35, 105], ['亚欧板块', 50, 10], ['亚欧板块', 15, 102], ['非洲板块', 0, 20], ['美洲板块', 40, -100], ['美洲板块', -10, -55], ['太平洋板块', 0, -150], ['太平洋板块', 25, 170], ['印度洋板块', 20, 78], ['印度洋板块', -25, 135], ['印度洋板块', 24, 45], ['南极洲板块', -80, 60]]) assert.equal(PLATE[idAt('plate', la, lo)], n, `${la}, ${lo}`);
});
test('台湾岛、菲律宾群岛整个属于亚欧板块，界线在群岛以东', () => {
  for (const [la, lo] of [[25.03, 121.5], [23.97, 121.6], [22.75, 121.1], [22.05, 121.55], [24.1, 120.7], [23, 120.2], [17.6, 121.7], [18.4, 121.5], [14.6, 121], [13.4, 123.4], [11.8, 125.2], [7.5, 125.5]]) assert.equal(PLATE[idAt('plate', la, lo)], '亚欧板块', `${la}, ${lo}`);
  for (let la = 5.5; la <= 25.5; la += .05) for (let lo = 117; lo <= 126.7; lo += .05) if (zone[at(la, lo)] === 1) assert.equal(PLATE[idAt('plate', la, lo)], '亚欧板块', `${la}, ${lo}`);
  assert.equal(PLATE[idAt('plate', 22, 124)], '太平洋板块'); for (const l of Object.values(json('assets/boundaries.json')).flat()) for (const [la, lo] of l) assert.ok(!(la > 12 && la < 26 && lo > 117 && lo < 122.3), `界线经过 ${la}, ${lo}`);
});
test('北京、上海、广州、成都等地离六大板块的边界都超过 500 千米', () => {
  const E = Object.values(json('assets/boundaries.json')).flat(); assert.deepEqual(Object.keys(json('assets/boundaries.json')).sort(), ['c', 'd', 't']);
  const km = (la, lo) => { let m = 1e9; for (const l of E) for (let i = 0; i + 1 < l.length; i++) for (let j = 0; j <= 4; j++) m = Math.min(m, angularDistance(la, lo, l[i][0] + (l[i + 1][0] - l[i][0]) * j / 4, l[i][1] + (((l[i + 1][1] - l[i][1] + 540) % 360) - 180) * j / 4)); return m * 111.2; };
  for (const [n, la, lo] of [['北京', 39.9, 116.4], ['唐山', 39.6, 118.2], ['上海', 31.2, 121.5], ['广州', 23.1, 113.3], ['成都', 30.7, 104.1], ['昆明', 25, 102.7], ['西安', 34.3, 108.9]]) assert.ok(km(la, lo) > 500, `${n} ${km(la, lo)}`);
  for (const [n, la, lo] of [['台北', 25, 121.5], ['东京', 35.7, 139.7], ['安第斯山脉', -20, -68], ['喜马拉雅山脉', 28.5, 85]]) assert.ok(km(la, lo) < 500, `${n} ${km(la, lo)}`);
});
test('山脉两侧的板块：喜马拉雅是亚欧与印度洋，安第斯是南极洲与美洲；红海两侧是非洲与印度洋', () => { for (const [a, b, p, q] of [['印度洋板块', '亚欧板块', [25, 85], [33, 85]], ['南极洲板块', '美洲板块', [-22, -76], [-22, -65]], ['非洲板块', '印度洋板块', [21, 34], [21, 43]]]) { assert.equal(PLATE[idAt('plate', ...p)], a); assert.equal(PLATE[idAt('plate', ...q)], b); } });

const buf = ab('assets/quakes.bin'), n = buf.byteLength / 6, la = new Int16Array(buf, 0, n), lo = new Int16Array(buf, n * 2, n), mag = new Uint8Array(buf, n * 4, n), yr = new Uint8Array(buf, n * 5, n);
test('地震 83 467 次，7 级以上 696 次，按时间排列', () => { assert.equal(n, 83467); assert.equal(mag.filter((m) => m >= 70).length, 696); assert.ok(Math.min(...new Set(mag)) >= 50); for (let i = 1; i < n; i++) assert.ok(yr[i] >= yr[i - 1]); assert.equal(yr[n - 1], 49); });
test('地震集中在板块交界地带：八成以上离六大板块的边界不到 400 千米', () => {
  const B = json('assets/boundaries.json'), cell = new Set(), D = 2, put = (a, o) => cell.add(`${Math.floor(a / D)},${Math.floor((((o + 180) % 360) + 360) % 360 / D)}`);
  for (const k in B) for (const l of B[k]) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]], d = ((b[1] - a[1] + 540) % 360) - 180, m = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(d)) / .5) || 1; for (let j = 0; j <= m; j++) put(a[0] + (b[0] - a[0]) * j / m, a[1] + d * j / m); }
  const hit = (a, o) => { const r = 3.6, c = Math.min(20, r / Math.max(.18, Math.cos(a * Math.PI / 180))); for (let y = -r; y <= r; y += 1.2) for (let x = -c; x <= c; x += c / 3) if (cell.has(`${Math.floor((a + y) / D)},${Math.floor((((o + x + 180) % 360) + 360) % 360 / D)}`)) return true; return false; };
  let k = 0, t = 0; for (let i = 0; i < n; i += 11) { t++; if (hit(la[i] / 360, lo[i] / 180)) k++; } assert.ok(k / t > .8, `${k / t}`);
});
test('两个地带的走向线沿着震中密集处', () => {
  const src = file('scenes/s4-plates.js').toString(), paths = [...src.matchAll(/name: '([^']+地带)'[^\n]*?path: (\[\[.*?\]\])/g)].map((m) => [m[1], JSON.parse(m[2])]);
  assert.deepEqual(paths.map((p) => p[0]), ['环太平洋地带', '地中海—喜马拉雅地带']);
  for (const [name, p] of paths) for (const [a, o] of p) { let k = 0; for (let i = 0; i < n; i++) if (Math.abs(la[i] / 360 - a) < 4 && Math.abs(((lo[i] / 180 - o + 540) % 360) - 180) < 5) k++; assert.ok(k >= 5, `${name} ${a}, ${o} 附近只有 ${k} 次`); }
});

const Q = new Float32Array(ab('assets/drift.bin')), M = json('assets/drift.json'), K = M.times.length;
const move = (g, age, a, o) => { const i = ((g - 1) * K + M.times.indexOf(age)) * 4, [x, y, z, w] = Q.slice(i, i + 4), [p, q, r] = llToVec(a, o), tx = 2 * (y * r - z * q), ty = 2 * (z * p - x * r), tz = 2 * (x * q - y * p); return vecToLl([p + w * tx + y * tz - z * ty, q + w * ty + z * tx - x * tz, r + w * tz + x * ty - y * tx]); };
test('大陆漂移：今天的位置不动；两亿年前非洲与南美洲相邻，印度在南半球', () => {
  for (let g = 1; g <= M.groups; g++) { const p = move(g, 0, 10, 20); near(p.lat, 10, .01, `第 ${g} 块`); near(p.lon, 20, .01, `第 ${g} 块`); }
  const gap = (age) => { const s = move(2, age, -7, -35), f = move(4, age, 4, 9); return angularDistance(s.lat, s.lon, f.lat, f.lon); }; // 巴西东端和几内亚湾
  assert.ok(gap(0) > 40); assert.ok(gap(200) < 10, `${gap(200)}`);
  const i = move(9, 200, 20, 78); assert.ok(i.lat < -25, `印度在 ${i.lat}`); const j = move(9, 100, 20, 78); assert.ok(j.lat < 0 && j.lat > i.lat - 15);
});
test('剖面：大西洋中部高、两侧深；太平洋两端有海沟', () => {
  const P = json('assets/profiles.json'), z = (k, a, b) => P[k].z.slice(Math.round(a * P[k].z.length), Math.round(b * P[k].z.length)).map((v) => v * 10), min = (x) => Math.min(...x), avg = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  assert.ok(avg(z('atlantic', .5, .6)) > avg(z('atlantic', .2, .35)) + 1000); assert.ok(min(z('pacific', .232, .252)) < -6000); assert.ok(min(z('pacific', .95, .9655)) < -6000); assert.ok(avg(z('atlantic', .05, .11)) > -250, '大陆架浅');
});
test('核心课本术语齐全', () => {
  const src = ['common.js', ...['s1-ratio', 's2-seafloor', 's3-drift', 's4-plates', 's5-collide'].map((s) => `scenes/${s}.js`)].map((p) => file(p)).join('\n');
  for (const t of [...CONT.slice(1), ...PLATE.slice(1), '太平洋', '大西洋', '印度洋', '北冰洋', '大陆架', '大陆坡', '海沟', '洋盆', '洋中脊', '环太平洋地带', '地中海—喜马拉雅地带', '喜马拉雅山脉', '安第斯山脉', '魏格纳', '苏伊士运河', '巴拿马运河', '亚欧大陆']) assert.ok(src.includes(t), `课件里没有 ${t}`);
});
test('只做演示：没有题目、计分，标题和封面说明都不是问句', () => {
  const src = ['index.js', 'common.js', 'plates.css', ...['s1-ratio', 's2-seafloor', 's3-drift', 's4-plates', 's5-collide'].map((s) => `scenes/${s}.js`)].map((p) => file(p)).join('\n');
  assert.doesNotMatch(src, /guess|shell\.game|scoring|揭晓|练一练|出题|下一题|看看答案|计分|倒计时|猜|对了|不对|？/);
  assert.ok([...src.matchAll(/title: '([^']+)'/g)].length > 25);
});
test('板块交界地带与板块内部：附近 500 千米内的地震次数相差悬殊', () => {
  const near500 = (a, o) => { let k = 0; for (let i = 0; i < n; i++) if (angularDistance(a, o, la[i] / 360, lo[i] / 180) * Math.PI / 180 * 6371 < 500) k++; return k; };
  const edge = [[-20, -68], [36, 138], [28.5, 85]].map((p) => near500(...p)), inner = [[-12, -50], [62, 98], [18, 77]].map((p) => near500(...p));
  assert.ok(Math.min(...edge) > 10 * Math.max(...inner), `${edge} / ${inner}`);
});
