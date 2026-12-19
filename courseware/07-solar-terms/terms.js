// 二十四节气：顺序、太阳黄经、大致日期、分类。核对依据见 assets/SOURCES.md。
// 次序从立春开始；lambda 是太阳黄经（春分为 0°）。日期统一写成“×月×日前后”，二分二至与《地球》一致。
const RAW = [
  ['立春', 2, 4, 'season'], ['雨水', 2, 19, 'water'], ['惊蛰', 3, 5, 'nature'], ['春分', 3, 21, 'season'], ['清明', 4, 5, 'nature'], ['谷雨', 4, 20, 'water'],
  ['立夏', 5, 5, 'season'], ['小满', 5, 21, 'nature'], ['芒种', 6, 6, 'nature'], ['夏至', 6, 22, 'season'], ['小暑', 7, 7, 'heat'], ['大暑', 7, 23, 'heat'],
  ['立秋', 8, 7, 'season'], ['处暑', 8, 23, 'heat'], ['白露', 9, 7, 'water'], ['秋分', 9, 23, 'season'], ['寒露', 10, 8, 'water'], ['霜降', 10, 23, 'water'],
  ['立冬', 11, 7, 'season'], ['小雪', 11, 22, 'water'], ['大雪', 12, 7, 'water'], ['冬至', 12, 22, 'season'], ['小寒', 1, 5, 'heat'], ['大寒', 1, 20, 'heat'],
];
/** 按含义分类（中国气象局科普文章的分法；降水类包括白露、寒露、霜降这三个水汽凝结的节气） */
export const KINDS = {
  season: { name: '表示季节', note: '季节开始，或昼夜长短的转折', c: '#ffc846' },
  heat: { name: '表示气温', note: '暑、寒：热和冷的程度', c: '#ff7a70' },
  water: { name: '表示降水和水汽', note: '雨、雪、露、霜', c: '#5cb6ff' },
  nature: { name: '表示物候和农事', note: '动物、草木、庄稼的变化', c: '#6fd08a' },
};
const CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
export const norm = (l) => ((l % 360) + 360) % 360;
export const TERMS = RAW.map(([name, m, d, kind], i) => ({ i, name, m, d, kind, lambda: norm(315 + i * 15), doy: CUM[m - 1] + d, date: `${m}月${d}日前后`, short: `${m}月${d}日` }));
export const term = (name) => TERMS.find((t) => t.name === name);
/** 黄经 → 从立春数起的位置（0–24，小数表示走到两个节气之间） */
export const posOf = (lambda) => norm(lambda - 315) / 15;
export const lambdaOf = (pos) => norm(315 + pos * 15);
/** 黄经 → 日期文字。落在节气上就用节气的日期，其余在相邻两个节气的日期之间按天数内插，这样拖动时日期不会倒退 */
export function dateAt(lambda) {
  const p = posOf(lambda), i = Math.floor(p + 1e-6) % 24, f = p - Math.floor(p + 1e-6), a = TERMS[i], b = TERMS[(i + 1) % 24];
  const gap = (b.doy - a.doy + 365) % 365; let d = Math.round(a.doy + gap * Math.max(0, f)); if (d > 365) d -= 365;
  let m = 11; while (CUM[m] >= d) m--; return { text: `${m + 1}月${d - CUM[m]}日`, month: m + 1, day: d - CUM[m], doy: d };
}
/** 最近的节气；tol 内（度）才算正好在节气上 */
export function nearest(lambda, tol = .8) { const p = posOf(lambda), i = Math.round(p) % 24, off = Math.abs(p - Math.round(p)) * 15; return { term: TERMS[i], on: off <= tol, off }; }
/** 已经到了哪个节气（从当天算到下一个节气前一天） */
export const current = (lambda) => TERMS[Math.floor(posOf(lambda) + .02) % 24];
/** 四季：传统上以立春、立夏、立秋、立冬为开始 */
export const SEASONS = [{ name: '春', from: 0, c: '#8fdc86' }, { name: '夏', from: 6, c: '#ff9c5a' }, { name: '秋', from: 12, c: '#e8c65a' }, { name: '冬', from: 18, c: '#86c5ff' }];
