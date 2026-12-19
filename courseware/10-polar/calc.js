// 极地的计算：考察站、方向、极昼极夜、投影。不依赖 three 和页面，可以在 Node 里测试。
import { D2R, wrapLon, declination, sunLongitude, dayLength } from '../../shared/globe/geo.js';

/** 南极站坐标：国家南极局局长理事会（COMNAP）设施表，2024 年 11 月版。黄河站见 assets/SOURCES.md */
export const STATIONS = [
  { key: 'changcheng', name: '长城站', lat: -62.2175, lon: -58.9620, year: 1985, c: '#ff8a5c', note: '我国第一个南极考察站。它在南极圈以外，没有极昼和极夜。' },
  { key: 'zhongshan', name: '中山站', lat: -69.3732, lon: 76.3719, year: 1989, c: '#ffc846', note: '在南极圈以内，靠近海边，全年有人值守。' },
  { key: 'kunlun', name: '昆仑站', lat: -80.4172, lon: 77.1160, year: 2009, c: '#c79bff', note: '建在南极内陆的冰盖上，海拔超过 4 000 米，只在暖季有人。' },
  { key: 'taishan', name: '泰山站', lat: -73.8500, lon: 76.9667, year: 2014, c: '#6fe0a8', note: '在中山站和昆仑站之间，只在暖季有人。' },
  { key: 'qinling', name: '秦岭站', lat: -74.9341, lon: 163.7130, year: 2024, c: '#ff8fb8', note: '我国第五个南极考察站，靠近罗斯海。' },
];
export const YELLOW_RIVER = { key: 'huanghe', name: '黄河站', lat: 78.9232, lon: 11.9345, year: 2004, c: '#7cc4ff', note: '我国在北极的考察站，在北极圈以内。' };

/** 画面上显示的整数度。方向也按它判断，结论才不会和显示的经纬度矛盾 */
const shown = (v) => Math.sign(v) * Math.round(Math.abs(v));
/** 纬度显示成 90° 就算在极点上：极点没有经度，也没有东西方向 */
export const atPole = (p) => Math.round(Math.abs(p.lat)) === 90;
export const latText = (p) => `${Math.round(Math.abs(p.lat))}°${p.lat < 0 ? 'S' : 'N'}`;
export const lonText = (p) => { const a = Math.round(Math.abs(p.lon)); return `${a}°${a % 180 === 0 ? '' : p.lon < 0 ? 'W' : 'E'}`; };
export const pointText = (p) => (atPole(p) ? `${latText(p)}（${p.lat < 0 ? '南' : '北'}极点）` : `${latText(p)}，${lonText(p)}`);

/** 从 a 到 b 往北（1）还是往南（-1）、往东（1）还是往西（-1），0 是不用走。经度沿较短的一边比较 */
export function heading(a, b) {
  const s = a.lat < 0 ? -1 : 1;
  if (atPole(a) || atPole(b)) return { ns: atPole(a) && atPole(b) ? 0 : atPole(a) ? -s : s, ew: 0 };
  return { ns: Math.sign(shown(b.lat) - shown(a.lat)), ew: Math.sign(wrapLon(shown(b.lon) - shown(a.lon))) };
}
/** 从 a 看 b 在哪个方向；显示的度数相同才算正南正北（或正东正西） */
export function direction(a, b) {
  const { ns, ew } = heading(a, b); return `${ew ? (ew > 0 ? '东' : '西') : ''}${ns ? (ns > 0 ? '北' : '南') : ''}`;
}

/** 极地图（方位等距，边缘 60°）：经纬度 → 平面坐标，圆的半径是 1，y 向上 */
export const EDGE = 30;
export function project(lat, lon, south) {
  const r = (90 - Math.abs(lat)) / EDGE, b = lon * D2R;
  return [r * Math.sin(b), (south ? 1 : -1) * r * Math.cos(b)];
}
export function unproject(x, y, south) {
  return { lat: (90 - Math.hypot(x, y) * EDGE) * (south ? -1 : 1), lon: Math.atan2(x, south ? y : -y) / D2R };
}

/** 切线两端的经度，左端在前，和剖面图的左右一致 */
export const cutEnds = (k, deg) => { const r = k === 's' ? 90 - deg : 90 + deg, w = (v) => lonText({ lon: wrapLon(v) }); return `${w(r - 180)}—${w(r)}`; };

export const decOf = (day) => declination(sunLongitude(day));
/** 某纬度某天：'day' 极昼，'night' 极夜，'both' 有昼有夜 */
export function polarState(lat, day) { const n = dayLength(lat, decOf(day)); return n === 24 ? 'day' : n === 0 ? 'night' : 'both'; }
export const STATE_NAME = { day: '极昼', night: '极夜', both: '有昼有夜' };
/** 把一年分成连续的几段：[{ state, from, to }]，从 7 月 1 日（第 182 天）排到次年 6 月 30 日，from、to 是序号 0–364 */
export const orderToDay = (i) => (181 + i) % 365 + 1;
export const dayToOrder = (d) => ((d - 182) % 365 + 365) % 365;
/** 从年历上的 a 走到 b，日期只往后走：b 在 a 前面就算到下一年 */
export const ahead = (a, b) => (b < a ? b + 365 : b);
export function yearRuns(lat) {
  // 极圈是界线：只有冬至、夏至那一天（12 月 22 日、6 月 22 日前后）是极昼或极夜
  const on = Math.abs(Math.abs(lat) - 66.5) < .01, state = (d) => (!on ? polarState(lat, d) : d !== 173 && d !== 356 ? 'both' : (d === 173) === (lat > 0) ? 'day' : 'night');
  const out = []; for (let i = 0; i < 365; i++) { const s = state(orderToDay(i)), l = out[out.length - 1]; if (l && l.state === s) l.to = i; else out.push({ state: s, from: i, to: i }); }
  return out;
}
/** 暖季：11 月 1 日到次年 3 月 31 日（课本：11 月到次年 3 月） */
export const WARM = [dayToOrder(305), dayToOrder(90)];
export const isWarm = (d) => { const i = dayToOrder(d); return i >= WARM[0] && i <= WARM[1]; };

/** 北极海冰：逐年范围（百万平方千米），取头十年和最近十年的平均 */
export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export function iceChange(extent) { const a = mean(extent.slice(0, 10)), b = mean(extent.slice(-10)); return { a, b, lost: 1 - b / a }; }
/** 百万平方千米 → “721 万” */
export const wan = (v) => `${Math.round(v * 100)} 万`;
