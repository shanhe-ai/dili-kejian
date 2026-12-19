// 地理与天文计算。不依赖 three，可以直接在 Node 里测试。
// 约定：角度一律用“度”；北纬、东经为正；单位球，Y 轴指向北极，(0°, 0°) 在 +X，90°E 在 -Z。
export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export const EARTH_RADIUS_KM = 6371;
export const TILT = 23.5;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** 经度归到 (-180, 180] */
export function wrapLon(lon) {
  let x = ((lon + 180) % 360 + 360) % 360 - 180;
  return x === -180 ? 180 : x;
}

export function llToVec(lat, lon, r = 1) {
  const a = lat * D2R, b = lon * D2R, c = Math.cos(a);
  return [r * c * Math.cos(b), r * Math.sin(a), -r * c * Math.sin(b)];
}

export function vecToLl(v) {
  const r = Math.hypot(v[0], v[1], v[2]) || 1;
  return { lat: Math.asin(clamp(v[1] / r, -1, 1)) * R2D, lon: wrapLon(Math.atan2(-v[2], v[0]) * R2D) };
}

/** 两点间大圆角距离（度） */
export function angularDistance(lat1, lon1, lat2, lon2) {
  const a = llToVec(lat1, lon1), b = llToVec(lat2, lon2);
  const cx = a[1] * b[2] - a[2] * b[1], cy = a[2] * b[0] - a[0] * b[2], cz = a[0] * b[1] - a[1] * b[0];
  return Math.atan2(Math.hypot(cx, cy, cz), a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * R2D;
}
export const distanceKm = (...p) => angularDistance(...p) * D2R * EARTH_RADIUS_KM;

// ---------- 球面展开 ----------
/**
 * 球面到等距圆柱平面的连续展开。t=0 是球面，t=1 是平面。
 * 做法：把半径为 1/k 的球面上经纬度各缩小到 k 倍的那一块取出来，k 从 1 变到 0，正好摊平；
 * 赤道和中央经线的长度始终不变。返回球的本地坐标。
 * a：相对中央经线的经度（-180 到 180），lon0：中央经线。
 */
export function unfoldPoint(lat, a, lon0, t, r = 1) {
  const A = lat * D2R, B = a * D2R, k = 1 - t, h = r - 1;
  let x, y, z;
  if (k < 1e-4) { x = B; y = A; z = 1 + h; } else {
    const cA = Math.cos(k * A), sA = Math.sin(k * A), cB = Math.cos(k * B), sB = Math.sin(k * B);
    x = cA * sB / k + h * cA * sB;
    y = sA / k + h * sA;
    const ha = Math.sin(k * A / 2), hb = Math.sin(k * B / 2);
    z = 1 - (2 * ha * ha + cA * 2 * hb * hb) / k + h * cA * cB;
  }
  const f = llToVec(0, lon0), e = llToVec(0, lon0 + 90);
  return [e[0] * x + f[0] * z, y, e[2] * x + f[2] * z];
}

// ---------- 太阳 ----------
/** 一年中的第几天（1 月 1 日为 1）→ 太阳黄经（度，春分为 0）。常数取得让二分二至落在课本给出的日期。 */
export function sunLongitude(day) {
  const n = 9129.5 + day;
  const L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * D2R;
  return ((L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360 + 360) % 360;
}
/** 太阳黄经 → 一年中的第几天（小数） */
export function dayOfLongitude(lambda) {
  let d = 80 + lambda / 360 * 365.25;
  for (let i = 0; i < 6; i++) d -= wrapLon(sunLongitude(d) - lambda) / 0.9856;
  return ((d - 0.5) % 365.25 + 365.25) % 365.25 + 0.5;
}
/** 太阳直射点纬度 */
export function declination(lambda, tilt = TILT) {
  return Math.asin(Math.sin(tilt * D2R) * Math.sin(lambda * D2R)) * R2D;
}
/** 正午太阳高度 */
export const noonAltitude = (lat, dec) => 90 - Math.abs(lat - dec);
/** 昼长（小时），极昼 24，极夜 0 */
export function dayLength(lat, dec) {
  const c = -Math.tan(lat * D2R) * Math.tan(dec * D2R);
  if (c <= -1) return 24;
  if (c >= 1) return 0;
  return 2 / 15 * Math.acos(c) * R2D;
}
/** 正午影长与杆高之比 */
export function shadowRatio(lat, dec) {
  const h = noonAltitude(lat, dec);
  return h <= 0 ? Infinity : 1 / Math.tan(h * D2R);
}
/** 某地此刻的太阳高度 */
export const sunAltitude = (lat, lon, sunLat, sunLon) => 90 - angularDistance(lat, lon, sunLat, sunLon);
/** 某地此刻是白天、黑夜、日出还是日落 */
export function sunState(lat, lon, sunLat, sunLon, eps = 2) {
  const h = sunAltitude(lat, lon, sunLat, sunLon);
  if (h > eps) return 'day';
  if (h < -eps) return 'night';
  return wrapLon(sunLon - lon) > 0 ? 'sunrise' : 'sunset'; // 太阳在东边是早晨
}

// ---------- 公转几何 ----------
// 公转轨道在 XZ 平面，+Y 朝向轨道平面的北侧。地轴的北端朝 +X 倾斜，方向始终不变。
/** 从地球指向太阳的单位向量 */
export function sunDirection(lambda) {
  const a = (lambda - 90) * D2R;
  return [Math.cos(a), 0, -Math.sin(a)];
}
/** 地球在轨道上的位置（太阳在原点） */
export function orbitPosition(lambda, radius = 1) {
  const s = sunDirection(lambda);
  return [-s[0] * radius, 0, -s[2] * radius];
}
export const axisVector = (tilt = TILT) => [Math.sin(tilt * D2R), Math.cos(tilt * D2R), 0];

export const SOLAR_TERMS = [
  { key: 'spring', name: '春分', lambda: 0, date: '3月21日前后', subsolar: '赤道' },
  { key: 'summer', name: '夏至', lambda: 90, date: '6月22日前后', subsolar: '北回归线' },
  { key: 'autumn', name: '秋分', lambda: 180, date: '9月23日前后', subsolar: '赤道' },
  { key: 'winter', name: '冬至', lambda: 270, date: '12月22日前后', subsolar: '南回归线' },
];
/** 季节：二分二至前后各 45° */
export function season(lambda, south = false) {
  const i = Math.round((((lambda % 360) + 360) % 360) / 90) % 4;
  return ['春季', '夏季', '秋季', '冬季'][(i + (south ? 2 : 0)) % 4];
}

const MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function dayToDate(day) {
  let d = Math.floor(((day - 1) % 365 + 365) % 365), m = 0;
  while (d >= MONTH[m]) d -= MONTH[m++];
  return { month: m + 1, day: d + 1, text: `${m + 1}月${d + 1}日` };
}

// ---------- 分区与文字 ----------
export function formatLat(lat, digits = 0) {
  const v = Math.abs(lat).toFixed(digits);
  return Number(v) === 0 ? '0°' : `${v}°${lat > 0 ? 'N' : 'S'}`;
}
export function formatLon(lon, digits = 0) {
  const w = wrapLon(lon), v = Math.abs(w).toFixed(digits);
  return Number(v) === 0 || Number(v) === 180 ? `${Number(v)}°` : `${v}°${w > 0 ? 'E' : 'W'}`;
}
/** 所在半球；在分界线上返回空 */
export function hemispheres(lat, lon) {
  const x = wrapLon(lon);
  return {
    ns: lat > 0 ? '北半球' : lat < 0 ? '南半球' : '',
    ew: x === -20 || x === 160 ? '' : x > -20 && x < 160 ? '东半球' : '西半球',
  };
}
export const latitudeBelt = (lat) => Math.abs(lat) <= 30 ? '低纬度' : Math.abs(lat) <= 60 ? '中纬度' : '高纬度';
export function heatZone(lat, tropic = TILT) {
  const a = Math.abs(lat);
  if (a <= tropic) return '热带';
  return (lat > 0 ? '北' : '南') + (a < 90 - tropic ? '温带' : '寒带');
}
