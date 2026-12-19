// 八颗行星和太阳的数据。不依赖 three，tests/06-universe.test.mjs 会逐条核对。
// d：直径（千米），au：离太阳的平均距离（以日地距离为 1），year：公转周期（地球日）。来源：NASA Planetary Fact Sheet
// R、r：示意图里的轨道半径和行星半径（未按真实比例，只保证由近及远的顺序和大小的次序）
export const PLANETS = [
  { key: 'mercury', name: '水星', d: 4879, au: .387, year: 88, R: .44, r: .030, tilt: 0, color: '#b9b2a8', spin: .2, fact: '离太阳最近，也是八颗行星中最小的一颗。' },
  { key: 'venus', name: '金星', d: 12104, au: .723, year: 224.7, R: .64, r: .052, tilt: 3, color: '#e8a24a', spin: -.1, fact: '表面温度最高，也是夜空中最亮的行星。' },
  { key: 'earth', name: '地球', d: 12756, au: 1, year: 365.2, R: .88, r: .056, tilt: 23.4, color: '#5aa2f2', spin: 1, fact: '迄今人类唯一的家园。' },
  { key: 'mars', name: '火星', d: 6792, au: 1.524, year: 687, R: 1.12, r: .038, tilt: 25.2, color: '#d8794a', spin: 1, fact: '表面多铁锈色的沙土，看上去是红色的。' },
  { key: 'jupiter', name: '木星', d: 142984, au: 5.203, year: 4331, R: 1.56, r: .150, tilt: 3.1, color: '#d9b48a', spin: 2.2, fact: '太阳系中最大的行星。' },
  { key: 'saturn', name: '土星', d: 120536, au: 9.573, year: 10747, R: 1.98, r: .118, tilt: 26.7, color: '#e6cd8e', spin: 2.1, fact: '有一圈明亮的光环，由许多冰块和岩石组成。' },
  { key: 'uranus', name: '天王星', d: 51118, au: 19.165, year: 30589, R: 2.32, r: .086, tilt: 97.8, color: '#a5e0e4', spin: 1.4, fact: '几乎是“躺着”自转的。' },
  { key: 'neptune', name: '海王星', d: 49528, au: 30.178, year: 59800, R: 2.62, r: .082, tilt: 28.3, color: '#4f86d8', spin: 1.5, fact: '八颗行星中离太阳最远的一颗。' },
];
export const SUN = { d: 1391400, r: .2 };
export const AU_KM = 149.6e6, EARTH_D = 12756;
/** 把地球缩小到 1 毫米时，别的东西有多大、多远 */
export const MODEL = { sunMm: SUN.d / EARTH_D, earthM: AU_KM / EARTH_D / 1000, neptuneM: AU_KM * 30.178 / EARTH_D / 1000 };
/** 直径是地球的几倍，用课堂上说得出口的写法 */
export function timesEarth(d) {
  const k = d / EARTH_D; if (Math.abs(k - 1) < .005) return '1';
  return k >= 10 ? `约 ${Math.round(k)}` : k >= 1 ? `约 ${Math.round(k)}` : `约 ${(Math.round(k * 10) / 10).toFixed(1)}`;
}

// ---------- 某一时刻行星在天空中的位置 ----------
// JPL 的近似轨道根数（1800—2050 年适用）：半长轴、偏心率、倾角、平黄经、近日点黄经、升交点黄经，各带每世纪的变化
// https://ssd.jpl.nasa.gov/planets/approx_pos.html 表 1
const EL = {
  venus: [.72333566, .00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, .00000390, -.00004107, -.00078890, 58517.81538729, .00268329, -.27769418],
  earth: [1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, .00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0],
  mars: [1.52371034, .09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, .00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343],
  jupiter: [5.20288700, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106],
  saturn: [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -.00125060, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794],
};
const D = Math.PI / 180;
const julian = (ms) => ms / 86400000 + 2440587.5;
function helio(key, T) {
  const e0 = EL[key], [a, e, I, L, w, O] = [0, 1, 2, 3, 4, 5].map((i) => e0[i] + e0[i + 6] * T);
  const M = (((L - w) % 360) + 540) % 360 - 180; let E = M * D; for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M * D) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), p = (w - O) * D, o = O * D, i = I * D;
  const X = x * Math.cos(p) - y * Math.sin(p), Y = x * Math.sin(p) + y * Math.cos(p);
  return [X * Math.cos(o) - Y * Math.cos(i) * Math.sin(o), X * Math.sin(o) + Y * Math.cos(i) * Math.cos(o), Y * Math.sin(i)];
}
/** 行星的赤经、赤纬（度，J2000）。ms：UTC 毫秒 */
export function planetRaDec(key, ms) {
  const T = (julian(ms) - 2451545) / 36525, p = helio(key, T), q = helio('earth', T), v = p.map((x, i) => x - q[i]), ob = 23.43928 * D;
  const y = v[1] * Math.cos(ob) - v[2] * Math.sin(ob), z = v[1] * Math.sin(ob) + v[2] * Math.cos(ob);
  return { ra: ((Math.atan2(y, v[0]) / D) + 360) % 360, dec: Math.atan2(z, Math.hypot(v[0], y)) / D };
}
/** 地方恒星时（度） */
export const siderealTime = (ms, lon) => (((280.46061837 + 360.98564736629 * (julian(ms) - 2451545) + lon) % 360) + 360) % 360;
/** 赤经赤纬 → 地平坐标单位向量：x 东，y 天顶，z 南 */
export function skyVector(ra, dec, lst, lat) {
  const H = (lst - ra) * D, d = dec * D, f = lat * D;
  const up = Math.sin(d) * Math.sin(f) + Math.cos(d) * Math.cos(f) * Math.cos(H), north = Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(H), east = -Math.cos(d) * Math.sin(H);
  return [east, up, -north];
}
