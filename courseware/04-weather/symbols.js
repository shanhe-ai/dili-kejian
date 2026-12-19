// 常用天气符号，自己画的矢量图（不是素材）。构成照国家标准 GB/T 22164—2017《公共气象服务 天气图形符号》，
// 选哪 16 个、按什么顺序照课本（人教版 2024 七上第 69 页“常用天气符号”），2026-12-19 逐个对照过两处的图。
// 规律：多云有太阳，阴没有；小、中、大、暴雨是 1、2、3、4 个雨滴；小、中、大雪只有 1、2、3 朵雪花，没有云；
// 雷阵雨有闪电；雨夹雪是云、雨滴和雪花；冰雹是上下两个三角形；雾是三行成对的横线；霜冻是开口朝上的方框；沙尘暴是 S 加向右的箭头。
const SUN = '#ffb52e', CLOUD = '#ffffff', GREY = '#8fa3bd', RAIN = '#4fb0ff', SNOW = '#ffffff', BOLT = '#ffd23f', EDGE = '#1c2b40';
const cloud = (x, y, k, fill) => `<path transform="translate(${x} ${y}) scale(${k})" d="M20 52a17 17 0 0 1 1.500-33.900A22 22 0 0 1 63 15.500a18.300 18.300 0 0 1 14 36.500z" fill="${fill}" stroke="${EDGE}" stroke-width="${3 / k}" stroke-linejoin="round"/>`;
const sun = (x, y, r, w = 5) => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<path d="M${(x + c * r * 1.38).toFixed(1)} ${(y + s * r * 1.38).toFixed(1)}L${(x + c * r * 1.82).toFixed(1)} ${(y + s * r * 1.82).toFixed(1)}" stroke="${SUN}" stroke-width="${w}" stroke-linecap="round"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="${r}" fill="${SUN}" stroke="${EDGE}" stroke-width="3"/>`;
const drop = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-11C4-4 7 0 7 4.500A7 7 0 0 1-7 4.500C-7 0-4-4 0-11z" fill="${RAIN}" stroke="${EDGE}" stroke-width="2.600"/>`;
/** 六瓣雪花，r 是半径 */
const flake = (x, y, r = 10) => { const arm = (a) => { const p = (k, b = 0) => { const t = (a + b) * Math.PI / 180; return `${(x + r * k * Math.sin(t)).toFixed(1)} ${(y - r * k * Math.cos(t)).toFixed(1)}`; }; return `M${x} ${y}L${p(1)}${r > 14 ? `M${p(.98, 24)}L${p(.56)}L${p(.98, -24)}` : ''}`; }, d = [0, 60, 120, 180, 240, 300].map(arm).join(''), w = r > 14 ? r * .17 : 3.4; return `<path d="${d}" fill="none" stroke="${EDGE}" stroke-width="${(w + 4.4).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${SNOW}" stroke-width="${w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`; };
const bolt = (x, y) => `<path transform="translate(${x} ${y})" d="M5-15L-9 4H0L-5 17 10-3H1z" fill="${BOLT}" stroke="${EDGE}" stroke-width="2.600" stroke-linejoin="round"/>`;
/** 描边的色条 */
const bar = (d, w, c) => `<path d="${d}" fill="none" stroke="${EDGE}" stroke-width="${w + 5}" stroke-linejoin="miter"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="miter"/>`;
const C = cloud(1.5, 4, 1, GREY), rain = (list, k) => C + list.map(([x, y]) => drop(x, y, k)).join('');

/** id、名称、图形。顺序照课本第 69 页；id 与 outdoor.js 的 LOOK 对应 */
export const SYMBOLS = [
  ['sunny', '晴', sun(50, 50, 24, 6.5)],
  ['cloudy', '多云', `${sun(66, 34, 16, 5)}${cloud(4, 32, .92, CLOUD)}`],
  ['overcast', '阴', cloud(0, 20, 1.03, GREY)],
  ['rain1', '小雨', rain([[50, 80]])],
  ['rain2', '中雨', rain([[37, 80], [63, 80]])],
  ['rain3', '大雨', rain([[26, 76], [50, 84], [74, 76]])],
  ['rain4', '暴雨', rain([[20, 75], [40, 85], [60, 75], [80, 85]], .95)],
  ['hail', '冰雹', [['M50 5L75 46H25z', '#bfe6fb'], ['M50 95L75 54H25z', '#6fbfe8']].map(([d, c]) => `<path d="${d}" fill="${c}" stroke="${EDGE}" stroke-width="3.500" stroke-linejoin="round"/>`).join('')],
  ['thunder', '雷阵雨', C + bolt(38, 77) + drop(66, 78)],
  ['sleet', '雨夹雪', C + drop(34, 79) + flake(64, 79, 12)],
  ['snow1', '小雪', flake(50, 50, 30)],
  ['snow2', '中雪', flake(26, 50, 21) + flake(74, 50, 21)],
  ['snow3', '大雪', flake(50, 27, 21) + flake(26, 70, 21) + flake(74, 70, 21)],
  ['fog', '雾', [28, 50, 72].map((y) => bar(`M9 ${y}H46M54 ${y}H91`, 10, '#dfe8f2')).join('')],
  ['frost', '霜冻', bar('M18 24V74H82V24', 12, '#8fd3f4')],
  ['dust', '沙尘暴', bar('M71 31C68 17 33 13 30 32C28 51 72 47 70 68C67 88 31 84 28 67', 12, '#e0a52e') + `<path d="M8 44H72V34L95 50L72 66V56H8z" fill="#ffffff" stroke="${EDGE}" stroke-width="3" stroke-linejoin="round"/>`],
].map(([id, name, body]) => ({ id, name, body }));
export const SYM = Object.fromEntries(SYMBOLS.map((s) => [s.id, s]));
export const symbolSvg = (id, cls = '') => `<svg class="sym ${cls}" viewBox="0 0 100 100" aria-hidden="true">${SYM[id].body}</svg>`;
