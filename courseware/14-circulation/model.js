// 气压带和风带的理想模式、再分析资料的读取、等压线。不依赖浏览器和 three，可以在 Node 里测试。
const D = Math.PI / 180;

// ---------- 理想模式 ----------
/** 从南到北 7 个气压带和 6 个风带。lat：春秋分时的范围；rise：1 上升，−1 下沉，0 风带；cause：成因 */
export const BELTS = [
  { id: 'ph-s', name: '极地高压带', kind: 'H', lat: [-90, -80], rise: -1, cause: '热力' },
  { id: 'pe-s', name: '极地东风带', kind: 'W', lat: [-80, -65], wind: '东南风' },
  { id: 'sl-s', name: '副极地低压带', kind: 'L', lat: [-65, -58], rise: 1, cause: '动力' },
  { id: 'we-s', name: '西风带', kind: 'W', lat: [-58, -35], wind: '西北风' },
  { id: 'sh-s', name: '副热带高压带', kind: 'H', lat: [-35, -25], rise: -1, cause: '动力' },
  { id: 'tr-s', name: '东南信风带', kind: 'W', lat: [-25, -10], wind: '东南风' },
  { id: 'el', name: '赤道低压带', kind: 'L', lat: [-10, 10], rise: 1, cause: '热力' },
  { id: 'tr-n', name: '东北信风带', kind: 'W', lat: [10, 25], wind: '东北风' },
  { id: 'sh-n', name: '副热带高压带', kind: 'H', lat: [25, 35], rise: -1, cause: '动力' },
  { id: 'we-n', name: '西风带', kind: 'W', lat: [35, 58], wind: '西南风' },
  { id: 'sl-n', name: '副极地低压带', kind: 'L', lat: [58, 65], rise: 1, cause: '动力' },
  { id: 'pe-n', name: '极地东风带', kind: 'W', lat: [65, 80], wind: '东北风' },
  { id: 'ph-n', name: '极地高压带', kind: 'H', lat: [80, 90], rise: -1, cause: '热力' },
];
export const beltOf = (id) => BELTS.find((b) => b.id === id);
/** 理想模式里，全年来回移动 10 个纬度（春秋分居中，夏至和冬至各偏 5°） */
export const SWING = 5;
export const TILT = 23.43;
/** 每月中旬太阳直射点的纬度。month：0–11，可以是小数 */
export const sunLat = (month) => TILT * Math.sin(2 * Math.PI * ((month + .5) * 30.44 - 80.5) / 365.25);
/** 气压带和风带整体向北移动几度。与直射点同方向 */
export const shiftOf = (month) => SWING * sunLat(month) / TILT;
/**
 * 场景 5“对气候的影响”用的理想模式：每条界线在冬、夏两个位置之间来回移动，与教材五种气候的纬度范围一致。
 * 键是界线靠赤道一侧的带；值是 [冬季位置, 夏季位置]。10°、回归线、30°、40°、60° 是教材的分界，60° 以上的位置只是示意。
 */
export const EDGES = { el: [10, TILT], tr: [TILT, 30], sh: [30, 40], we: [62, 66], sl: [67, 71], pe: [80, 82] };
/** 夏季程度 [北半球, 南半球]，0 冬季位置，1 夏季位置。只在夏半年离开冬季位置，比太阳直射点滞后一个月，北半球 7 月、南半球 1 月最大 */
export const seasonOf = (month) => [month, month + 6].map((m) => Math.max(0, Math.min(1, sunLat(m - 1) / sunLat(5))));
const ORDER = ['el', 'tr', 'sh', 'we', 'sl', 'pe', 'ph'], edge = (k, w) => EDGES[k][0] + (EDGES[k][1] - EDGES[k][0]) * w;
const seasonRange = (id, [n, s]) => { if (id === 'el') return [-edge('el', s), edge('el', n)]; const k = id.slice(0, 2), w = id.endsWith('n') ? n : s, a = edge(ORDER[ORDER.indexOf(k) - 1], w), b = k === 'ph' ? 90 : edge(k, w); return id.endsWith('n') ? [a, b] : [-b, -a]; };
/** 移动后的范围；两极一侧固定在 ±90°。shift：数字是整体移动几度；数组是 seasonOf 给出的夏季程度 */
export const rangeOf = (b, shift = 0) => (Array.isArray(shift) ? seasonRange(b.id, shift) : b.lat.map((v) => (Math.abs(v) === 90 ? v : v + shift)));
/** 某纬度被谁控制 */
export const controlAt = (lat, shift = 0) => BELTS.find((b) => { const [a, c] = rangeOf(b, shift); return lat >= a && (lat < c || c === 90); });
/** 全年 12 个月各由谁控制 */
export const yearOf = (lat) => Array.from({ length: 12 }, (_, m) => controlAt(lat, seasonOf(m)));
/** 按理想模式推出的气候（CLIMATES 里的 id）。只用于 0°—60° */
export const idealClimate = (lat) => ({ el: 1, 'el+tr': 2, 'sh+tr': 4, 'sh+we': 6, we: 9 }[[...new Set(yearOf(lat).map((b) => b.id.slice(0, 2)))].sort().join('+')] || 0);

/** 环流圈。lat：[靠赤道一侧, 靠极地一侧]；low：上升支在哪一侧（0 靠赤道，1 靠极地） */
export const CELLS = [
  { id: 'low', name: '低纬环流', lat: [0, 30], rise: 0 },
  { id: 'mid', name: '中纬环流', lat: [30, 60], rise: 1 },
  { id: 'high', name: '高纬环流', lat: [60, 90], rise: 0 },
];
/**
 * 环流圈上的一条闭合流线。返回 [{ lat, h, w }]，顺着空气流动的方向；h：0 地面，1 对流层顶；w：1 上升，−1 下沉。
 * hemi：1 北半球，−1 南半球；k：第几层（1 最外）
 */
export function streamline({ lat: [a, b], rise }, hemi = 1, k = 1, { n = 96, shift = 0 } = {}) {
  const c = (a + b) / 2, w = (b - a) / 2 * (.12 + .8 * k), hh = .46 * k, out = [], p = .34; // 圆角矩形（超椭圆）
  const pw = (v) => Math.sign(v) * Math.pow(Math.abs(v), p);
  for (let i = 0; i <= n; i++) {
    const t = i / n * 2 * Math.PI, dir = rise === 0 ? 1 : -1; // 上升支在靠赤道一侧：赤道侧上升 → 高空向极地 → 下沉 → 地面回赤道
    const x = -pw(Math.cos(t)) * dir, y = pw(Math.sin(t)); // t=0 在上升支中点，往上走
    out.push({ lat: hemi * (c + x * w) + (Math.abs(c + x * w) > 88 ? 0 : shift), h: .5 + y * hh, w: Math.abs(Math.cos(t)) > .72 ? Math.sign(Math.cos(t)) : 0 });
  }
  return out;
}
/** 风带里的一支风：从气压带吹向气压带，k 是偏向的程度（0 不转，1 完全转到风带的风向）。返回 [纬度, 相对经度] 的曲线 */
export function windPath(b, k = 1, shift = 0, n = 18) {
  const [s, e] = rangeOf(b, shift), trade = b.id[0] === 't', N = s + e > 0, north = N ? !(trade || b.id[0] === 'p') : trade || b.id[0] === 'p'; // 吹向北吗
  const pad = (e - s) * .06, a = north ? s + pad : e - pad, z = north ? e - pad : s + pad, side = N === north ? 1 : -1; // 北半球向右、南半球向左：吹向极地的偏东，吹向赤道的偏西
  const out = []; let lon = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, la = a + (z - a) * t; out.push([la, lon]); lon += side * k * Math.tan(Math.min(58, 30 + 34 * t) * D) * Math.abs(z - a) / n / Math.max(.45, Math.cos(la * D)); }
  const mid = lon / 2; return out.map(([la, lo]) => [la, lo - mid]);
}
/** 高空的空气从赤道流向高纬，受地转偏向力影响逐渐转成向东 */
export function upperPath(hemi = 1, n = 60) {
  const out = []; let lon = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, la = 29.2 * (1 - Math.pow(1 - t, 2.6)); out.push([hemi * la, lon]); lon += 78 / n * Math.pow(t, 1.15); }
  return out;
}

// ---------- 再分析资料 ----------
/** p 百帕、u 向东、v 向北（米/秒）。month：0–11，可以是小数 */
export function airField(bytes) {
  const s = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length), N = 73 * 144, K = [.4, .12, .12], B = [1013, 0, 0];
  const at = (k, month, lat, lon) => {
    const m = ((month % 12) + 12) % 12, m0 = Math.floor(m), m1 = (m0 + 1) % 12, fm = m - m0;
    const y = Math.min(71.999, Math.max(0, (90 - lat) / 2.5)), x = ((lon % 360 + 360) % 360) / 2.5, i = Math.floor(y), j = Math.floor(x) % 144, q = (j + 1) % 144, fy = y - i, fx = x - Math.floor(x);
    const c = (mm, r, l) => s[(k * 12 + mm) * N + r * 144 + l];
    const one = (mm) => (c(mm, i, j) * (1 - fx) + c(mm, i, q) * fx) * (1 - fy) + (c(mm, i + 1, j) * (1 - fx) + c(mm, i + 1, q) * fx) * fy;
    return (fm ? one(m0) * (1 - fm) + one(m1) * fm : one(m0)) * K[k] + B[k];
  };
  return { p: (m, la, lo) => at(0, m, la, lo), u: (m, la, lo) => at(1, m, la, lo), v: (m, la, lo) => at(2, m, la, lo) };
}
/** 降水，毫米/日 */
export function rainField(b) {
  return (month, lat, lon) => {
    const y = Math.min(70.999, Math.max(0, (88.75 - lat) / 2.5)), x = (((lon - 1.25) % 360 + 360) % 360) / 2.5, i = Math.floor(y), j = Math.floor(x) % 144, q = (j + 1) % 144, fy = y - i, fx = x - Math.floor(x);
    const c = (r, l) => { const v = b[(month * 72 + r) * 144 + l] / 255; return v * v * 30; };
    return (c(i, j) * (1 - fx) + c(i, q) * fx) * (1 - fy) + (c(i + 1, j) * (1 - fx) + c(i + 1, q) * fx) * fy;
  };
}
/** 太平洋中部（170°E—130°W）平均气压随纬度的变化，求高压带、低压带中心所在的纬度。hi：找最高 */
export function centerLat(f, month, [a, b], hi = true, lon = [170, 230]) {
  const mean = (la) => { let s = 0, n = 0; for (let lo = lon[0]; lo <= lon[1]; lo += 2.5) { s += f.p(month, la, lo); n++; } return s / n * (hi ? 1 : -1); };
  let best = -1e9, at = a; for (let la = a; la <= b; la += 2.5) { const v = mean(la); if (v > best) { best = v; at = la; } }
  const l = mean(at - 2.5), r = mean(at + 2.5), k = l - 2 * best + r; return at + (k ? 2.5 * .5 * (l - r) / k : 0); // 抛物线内插
}
/** 在一个范围里找气压中心 */
export function centerIn(f, month, { lat: [a, b], lon: [c, d], hi }) {
  let best = hi ? -1e9 : 1e9, at = null;
  for (let la = a; la <= b; la += 2.5) for (let lo = c; lo <= d; lo += 2.5) { const p = f.p(month, la, lo); if (hi ? p > best : p < best) { best = p; at = { lat: la, lon: ((lo + 180) % 360 + 360) % 360 - 180, p }; } }
  return at;
}
/** 北半球的气压中心：搜索范围和名称 */
/** left：球面上名牌放在圆圈左边；flat：展开成平面图时名牌放在哪一边 */
export const CENTERS = {
  0: [
    { name: '亚洲高压', alt: '又叫西伯利亚高压', hi: true, lat: [35, 60], lon: [70, 120], flat: 'below' },
    { name: '阿留申低压', alt: '北太平洋副极地低压', hi: false, lat: [40, 60], lon: [155, 210], flat: 'below' },
    { name: '冰岛低压', alt: '北大西洋副极地低压', hi: false, lat: [55, 70], lon: [310, 350], flat: 'left' },
  ],
  6: [
    { name: '亚洲低压', alt: '又叫印度低压', hi: false, lat: [20, 40], lon: [55, 100], flat: 'below' },
    { name: '夏威夷高压', alt: '北太平洋副热带高压', left: true, hi: true, lat: [25, 45], lon: [190, 230], flat: 'left' },
    { name: '亚速尔高压', alt: '北大西洋副热带高压', hi: true, lat: [25, 45], lon: [310, 345], flat: 'left' },
  ],
};

/** 等压线：按格子找交点，再连成线。返回 [{ v, line: [[纬度, 经度], …] }] */
export function isobars(f, month, { step = 5, from = 980, to = 1045, lat = [-67.5, 85], d = 2.5 } = {}) {
  const rows = Math.round((lat[1] - lat[0]) / d), cols = Math.round(360 / d), g = [];
  for (let i = 0; i <= rows; i++) { g.push([]); for (let j = 0; j <= cols; j++) g[i].push(f.p(month, lat[0] + i * d, -180 + j * d) + 1e-4); }
  const out = [];
  for (let v = from; v <= to; v += step) {
    const link = new Map(), pt = new Map(), add = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!link.has(x)) link.set(x, []); link.get(x).push(y); } };
    const H = (i, j) => { const k = `h${i},${j}`; if (!pt.has(k)) pt.set(k, [lat[0] + i * d, -180 + (j + (v - g[i][j]) / (g[i][j + 1] - g[i][j])) * d]); return k; };
    const V = (i, j) => { const k = `v${i},${j}`; if (!pt.has(k)) pt.set(k, [lat[0] + (i + (v - g[i][j]) / (g[i + 1][j] - g[i][j])) * d, -180 + j * d]); return k; };
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = g[i][j] > v, b = g[i][j + 1] > v, c = g[i + 1][j + 1] > v, e = g[i + 1][j] > v, s = [];
      if (a !== b) s.push(H(i, j)); if (b !== c) s.push(V(i, j + 1)); if (c !== e) s.push(H(i + 1, j)); if (e !== a) s.push(V(i, j));
      if (s.length === 2) add(s[0], s[1]); else if (s.length === 4) { const m = (g[i][j] + g[i][j + 1] + g[i + 1][j + 1] + g[i + 1][j]) / 4 > v; if (m === a) { add(s[0], s[1]); add(s[2], s[3]); } else { add(s[3], s[0]); add(s[1], s[2]); } }
    }
    const used = new Set(), walk = (k0) => { const line = [pt.get(k0)]; let k = k0; used.add(k); for (;;) { const n = link.get(k).find((x) => !used.has(x)); if (!n) { if (link.get(k).includes(k0) && line.length > 3) line.push(pt.get(k0)); return line; } used.add(n); line.push(pt.get(n)); k = n; } };
    for (const [k, l] of link) if (l.length === 1 && !used.has(k)) out.push({ v, line: walk(k) });
    for (const k of link.keys()) if (!used.has(k)) out.push({ v, line: walk(k) });
  }
  return out.filter((o) => o.line.length > 5);
}
const DIR8 = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
/** 风从哪里来 */
export const windFrom = (u, v) => DIR8[Math.round(((Math.atan2(-u, -v) / D + 360) % 360) / 45) % 8];

// ---------- 气候类型 ----------
export const TYPE_W = 1800, TYPE_H = 900;
export function unpackTypes(b) { const o = new Uint8Array(TYPE_W * TYPE_H); let k = 0; for (let i = 0; i < b.length; i += 2) { o.fill(b[i], k, k + b[i + 1]); k += b[i + 1]; } return o; }
export function typeAt(map, lat, lon, near = 0) {
  const r0 = Math.min(TYPE_H - 1, Math.max(0, Math.floor((90 - lat) * 5))), c0 = Math.floor((((lon + 180) % 360 + 360) % 360) * 5);
  for (let d = 0; d <= near; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== d || r0 + i < 0 || r0 + i >= TYPE_H) continue;
    const v = map[(r0 + i) * TYPE_W + (c0 + j + TYPE_W) % TYPE_W]; if (v) return v;
  }
  return 0;
}
/** 受气压带和风带控制的五种气候。id 与类型图的编号一致 */
export const CLIMATES = [
  { id: 1, name: '热带雨林气候', c: '#1f8a4c', at: 'singapore', place: '新加坡', where: '南北纬 10° 之间', control: '终年受赤道低压带控制', feature: '全年高温多雨', same: true },
  { id: 2, name: '热带草原气候', c: '#c9c23a', at: 'bamako', place: '巴马科（马里）', where: '南北纬 10° 到回归线', control: '赤道低压带和信风带交替控制', feature: '全年高温，分干湿两季' },
  { id: 4, name: '热带沙漠气候', c: '#f0a868', at: 'insalah', place: '因萨拉赫（阿尔及利亚）', where: '回归线到南北纬 30°，大陆内部和西岸', control: '受副热带高压带或信风带控制', feature: '全年炎热干燥', same: true },
  { id: 6, name: '地中海气候', c: '#c069c9', at: 'algiers', place: '阿尔及尔（阿尔及利亚）', where: '南北纬 30°—40° 大陆西岸', control: '副热带高压带和西风带交替控制', feature: '夏季炎热干燥，冬季温和多雨' },
  { id: 9, name: '温带海洋性气候', c: '#5c93e6', at: 'london', place: '伦敦（英国）', where: '南北纬 40°—60° 大陆西岸', control: '终年受西风带控制', feature: '全年温和湿润', same: true },
];
