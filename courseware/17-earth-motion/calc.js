// 本课件用到的计算。不依赖 three 和页面，tests/17-earth-motion.test.mjs 直接测试。
import * as G from '../../shared/globe/geo.js';

export const EPS = 23 + 26 / 60;              // 黄赤交角，教材取 23°26′
export const TERMS = G.SOLAR_TERMS.map((t) => ({ ...t, day: Math.floor(G.dayOfLongitude(t.lambda)) }));
const mod = (a, n) => ((a % n) + n) % n;

// ---------- 自转 ----------
/** 自转线速度（千米/时）。按地球椭球和 24 小时一周算，与教材插图的 1670、1447、837 一致 */
export function linearSpeed(lat) {
  const a = 6378.137, e2 = .00669438, p = lat * G.D2R;
  return Math.max(0, 2 * Math.PI * a * Math.cos(p) / Math.sqrt(1 - e2 * Math.sin(p) ** 2) / 24);
}
/** 自转角速度（度/时），两极点为 0 */
export const angularSpeed = (lat) => (Math.abs(lat) > 89.99 ? 0 : 15);

// ---------- 公转 ----------
export const ECC = .0167, PERI = 283;         // 偏心率；近日点时的太阳黄经（1 月初）
/** 日地距离（百万千米）和公转速度（千米/秒）。lambda：太阳黄经 */
export function orbitState(lambda) {
  const c = Math.cos((lambda - PERI) * G.D2R), a = 149.598;
  return { distance: a * (1 - ECC * ECC) / (1 + ECC * c), speed: 29.785 * Math.sqrt((1 + 2 * ECC * c + ECC * ECC) / (1 - ECC * ECC)) };
}

// ---------- 日期与直射点 ----------
/** 第几天（1–365）→ 这一天的节气（只认二分二至） */
export const termOf = (day) => TERMS.find((t) => t.day === Math.floor(day));
/** 直射点是否在向北移（冬至日之后到夏至日之前），这时北半球昼渐长 */
export const northward = (day) => day < TERMS.find((t) => t.key === 'summer').day || day > TERMS.find((t) => t.key === 'winter').day;
export const lambdaOf = (day) => { const t = termOf(day); return t ? t.lambda : G.sunLongitude(Math.floor(day) + .5); };
/** 直射点纬度。二分二至取教材的整数值 */
export const decOf = (day) => G.declination(lambdaOf(day), EPS);
/** 动画用：不取整，连续变化 */
export const decSmooth = (day) => G.declination(G.sunLongitude(day), EPS);
export const dateText = (day) => G.dayToDate(day).text;

// ---------- 时间 ----------
export const wrap24 = (h) => mod(h, 24);
/** 由甲地时刻求乙地地方时：东加西减，1° 差 4 分钟。返回 { hour, days }，days 是日期的增减（不跨日界线计算） */
export function localTime(hour, lonA, lonB) { const h = hour + (lonB - lonA) / 15; return { hour: wrap24(h), days: Math.floor(h / 24 + 1e-9) }; }
/** 太阳直射的经度（地方时 12 时）。bj：北京时间 */
export const sunLonAt = (bj) => G.wrapLon(120 + (12 - bj) * 15);
export const hourAt = (lon, sunLon) => wrap24(12 + G.wrapLon(lon - sunLon) / 15);
/** 时区号：东为正。±12 合为一个时区 */
export const zoneOf = (lon) => Math.round(G.wrapLon(lon) / 15);
export const zoneName = (z) => (z === 0 ? '中时区' : `${z > 0 ? '东' : '西'}${['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'][Math.abs(z)]}区`);
export const zoneTime = (bj, z) => { const h = bj + z - 8; return { hour: wrap24(h), days: Math.floor(h / 24 + 1e-9) }; };
export function hm(h) { let m = Math.round(wrap24(h) * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }

// ---------- 日界线 ----------
/** u：180° 经线的地方时（0–24），也就是新的一天已经开始了几小时 */
export const zeroMeridian = (u) => G.wrapLon(180 - 15 * u);
export const newShare = (u) => G.clamp(u, 0, 24) / 24;
export const uFromBeijing = (bj) => wrap24(bj + 4);
/** lon 处是不是新的一天 */
export const isNewDay = (lon, u) => { const x = lon === -180 ? 180 : lon; return 180 - x < 15 * u; };

// ---------- 昼夜长短与正午太阳高度 ----------
export const dayLen = (lat, dec) => (Math.abs(lat) > 89.99 ? (Math.abs(dec) < .02 ? 12 : lat * dec > 0 ? 24 : 0) : Math.abs(90 - Math.abs(lat) - Math.abs(dec)) < 1e-6 && Math.abs(dec) > .02 ? (lat * dec > 0 ? 24 : 0) : G.dayLength(lat, dec));
export const sunrise = (L) => 12 - L / 2;
export const noon = (lat, dec) => 90 - Math.abs(lat - dec);
/** 竿影朝向：太阳在南则影朝北 */
export const shadowSide = (lat, dec) => (noon(lat, dec) <= 0 ? 'none' : Math.abs(lat - dec) < .05 ? 'zero' : lat > dec ? 'north' : 'south');
/** 某地某时刻太阳在地平坐标中的方向 [东, 上, 北]。hour：地方时 */
export function sunENU(lat, dec, hour) {
  const p = lat * G.D2R, d = dec * G.D2R, h = (hour - 12) * 15 * G.D2R;
  return [-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(h), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(h) * Math.sin(p)];
}
/** 前楼不挡后楼底层正午阳光所需的最小楼间距 */
export const minGap = (height, lat, dec = -EPS) => { const H = noon(lat, dec); return H <= 0 ? Infinity : height / Math.tan(H * G.D2R); };
/** 集热板与正午阳光垂直时的倾角 */
export const bestTilt = (lat, dec) => 90 - noon(lat, dec);

// ---------- 文字 ----------
/** 度分写法：23°26′ */
export function dm(v) { const m = Math.round(Math.abs(v) * 60), d = Math.floor(m / 60), f = m % 60; return f ? `${d}°${String(f).padStart(2, '0')}′` : `${d}°`; }
export const latText = (v, exact = true) => { const t = exact ? dm(v) : `${Math.round(Math.abs(v))}°`; return t === '0°' ? '0°' : t + (v > 0 ? 'N' : 'S'); };
/** 二分二至给度分，其余日期给约数（每年有半度以内的出入） */
export const angleText = (v, day) => (termOf(day) ? dm(v) : `约 ${Math.round(v)}°`);
/** 昼弧的度数，保留一位小数；屏幕上的昼长由它÷15 得出，两个数能互相除通 */
export const dayArc = (lat, dec) => Math.round(dayLen(lat, dec) * 150) / 10;
export const arcText = (lat, dec) => { const a = dayArc(lat, dec); return `${a % 1 ? a.toFixed(1) : a}°`; };
/** 昼长、日出日落读数前要不要写“约”。二分二至以外的直射点纬度是近似值，时刻会差几分钟；赤道全年 12 小时、极昼极夜不受影响 */
export const about = (lat, dec, day) => { const L = dayLen(lat, dec); return day === undefined || termOf(day) || Math.abs(lat) < .01 || L >= 24 || L <= 0 ? '' : '约 '; };
export const dayText = (lat, dec, day) => about(lat, dec, day) + durText(dayArc(lat, dec) / 15);
/** 后楼正午被挡住的高度（米）写成结论句，每层 3 米 */
export const shadeText = (m) => { const n = Math.round(m / 3); return `后楼${m < .5 ? '底部不到 1 米' : `约 ${Math.round(m)} 米以下`}（${n ? `约 ${n} 层` : '不到 1 层'}）正午晒不到太阳`; };
export function durText(h) { if (h >= 24) return '24 小时'; if (h <= 0) return '0 小时'; const m = Math.round(h * 60); return m < 60 ? `${m} 分` : m % 60 ? `${Math.floor(m / 60)} 时 ${m % 60} 分` : `${m / 60} 小时`; }

// ---------- 算式：一行一行写出来，画面和测试都用这里的结果 ----------
const lonText = (v) => G.formatLon(v);
/** 时间换算。t：甲地时刻；a、b：甲、乙两地经度。不跨日界线，按东加西减 */
export function timeSteps(t, a, b) {
  const [x, y] = [Math.abs(a), Math.abs(b)], same = a * b >= 0, d = Math.abs(b - a), east = b > a, h = t + (b - a) / 15, r = localTime(t, a, b), sign = east ? '＋' : '－', day = r.days < 0 ? '前一天 ' : r.days > 0 ? '第二天 ' : '';
  return [
    ['经度差', same ? `${Math.max(x, y)}°－${Math.min(x, y)}°＝${d}°` : `一东一西，${x}°＋${y}°＝${d}°`],
    ['时间差', `${d}°÷15°＝${durText(d / 15)}`],
    ['东加西减', d ? `${lonText(b)} 在${east ? '东' : '西'}边，用${east ? '加' : '减'}法` : '同一条经线，时刻相同'],
    ['结果', `${hm(t)}${d ? `${sign}${durText(d / 15)}` : ''}${h < -1e-9 ? '＋24 小时' : h >= 24 - 1e-9 ? '－24 小时' : ''}＝${day}${hm(r.hour)}`],
  ];
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const frac = (u) => { const g = gcd(u, 24); return u >= 24 ? '全部' : `${u / g}/${24 / g}`; };
/** 新的一天占全球多少。u：180° 经线的地方时，取整数 */
export function dateSteps(u) {
  const bj = wrap24(u - 4), z = zeroMeridian(u);
  return [
    ['180° 地方时', `北京时间 ${hm(bj)}＋4 小时＝${u === 24 ? '24:00' : `${u < 4 ? '次日 ' : ''}${hm(u)}`}`],
    ['0 时经线', u === 24 ? '与 180° 经线重合' : `在 180° 以西 ${u}×15°＝${u * 15}°，是 ${lonText(z)}`],
    ['新的一天', u === 24 ? '全球都进入新的一天' : `从 ${lonText(z)} 向东到 180°`],
    ['占全球', `${u}÷24＝${frac(u)}`],
  ];
}
/** 正午太阳高度。dec 取二分二至的直射点 */
export function noonSteps(lat, dec) {
  const a = Math.abs(lat), b = Math.abs(dec), d = Math.abs(lat - dec), H = 90 - d, side = shadowSide(lat, dec);
  return [
    ['直射点', b < .01 ? '赤道，0°' : `${latText(dec)}，${dec > 0 ? '北' : '南'}回归线`],
    ['纬度差', a < .01 || b < .01 ? `${dm(Math.max(a, b))}－0°＝${dm(d)}` : lat * dec > 0 ? `同在${lat > 0 ? '北' : '南'}半球，${dm(Math.max(a, b))}－${dm(Math.min(a, b))}＝${dm(d)}` : `分在两半球，${dm(a)}＋${dm(b)}＝${dm(d)}`],
    ['正午太阳高度', `90°－${dm(d)}＝${dm(H)}`],
    ['竿影', { zero: '太阳在头顶，没有影子', north: '太阳在正南，影子朝北', south: '太阳在正北，影子朝南' }[side]],
  ];
}
