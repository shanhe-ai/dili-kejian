// 教材和试卷上的平面示意图：光照图（侧视、极点俯视）、直射点移动图。图形都由几何关系算出。
import { D2R, llToVec } from '../../shared/globe/geo.js';
import { orb, svg, text, line, arrow, rays, arcArrow, INK, RED, SOFT, SUN } from '../../shared/globe/diagram.js';
import * as C from './calc.js';
export const DAYC = '#f0a020', NIGHTC = '#3558a8';
const f1 = (v) => v.toFixed(1);

/** 某条纬线拆成昼弧和夜弧，画在 orb 上 */
function arcs(o, lat, dec, { w = 7 } = {}) {
  const s = [Math.cos(dec * D2R), Math.sin(dec * D2R)]; let d = { day: ['', ''], night: ['', ''] }, cur = null;
  for (let i = 0; i <= 360; i += 1) {
    const p = o.at(lat, i), v = llToVec(lat, i), day = v[0] * s[0] + v[1] * s[1] >= -1e-9, k = day ? 'day' : 'night', b = p.front ? 0 : 1, id = k + b;
    d[k][b] += `${id === cur ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`; cur = id;
  }
  const path = (q, c, dash) => (q ? `<path d="${q}" fill="none" stroke="${c}" stroke-width="${dash ? w * .7 : w}" stroke-linecap="round"${dash ? ' stroke-dasharray="4 12"' : ''}/>` : '');
  return path(d.night[1], NIGHTC, 1) + path(d.day[1], DAYC, 1) + path(d.night[0], NIGHTC) + path(d.day[0], DAYC);
}
/** 侧视光照图：太阳在右，地轴随直射点纬度倾斜 */
export function sideView({ cx, cy, r, dec, lat, ray = true, lines = true }) {
  const o = orb({ cx, cy, r, lat: 0, lon: -90, tilt: dec }), e = C.EPS; let s = o.disc('#fff6da');
  s += o.night([1, 0, 0]) + o.parallel(0, { c: RED, w: 4, back: false });
  if (lines) s += [e, -e, 90 - e, e - 90].map((l) => o.parallel(l, { w: 2, back: false, dash: '9 7' })).join('');
  if (lat !== undefined && Math.abs(lat) > .2) s += arcs(o, lat, dec); else if (lat !== undefined) s += arcs(o, 0, dec);
  s += o.rim() + o.axis(1.2);
  const n = o.at(90, 0, 1.34), b = o.at(-90, 0, 1.34); s += text(n.x, n.y, '北极', { size: 30, w: 700 }) + text(b.x, b.y, '南极', { size: 30, w: 700 });
  if (ray) s += rays(cx + r + 108, cx + r + 26, [-.66, -.33, 0, .33, .66].map((k) => cy + k * r));
  return s;
}
/** 极点俯视图：太阳在右。north：从北极上空看 */
export function poleView({ cx, cy, r, dec, lat, north = true, hours = true, ray = true, mark }) {
  const o = orb({ cx, cy, r, lat: north ? 90 : -90, lon: -90 }), k = north ? 1 : -1, S = [Math.cos(dec * D2R), Math.sin(dec * D2R), 0], e = C.EPS; let s = o.disc('#fff6da');
  for (let l = 0; l < 360; l += 45) s += o.meridian(l, { w: 1.6, back: false });
  s += o.night(S) + [e, 90 - e].map((l) => o.parallel(l * k, { w: 2, back: false, dash: '9 7' })).join('');
  if (lat !== undefined && lat * k >= 0) s += arcs(o, lat, dec);
  s += o.rim() + `<circle cx="${cx}" cy="${cy}" r="8" fill="${RED}"/>`;
  if (hours) [[0, 12], [90, 18], [180, 0], [270, 6]].forEach(([lo, hh]) => { const p = o.at(0, lo, 1.16); if (hh !== 12 || !ray) s += text(p.x, p.y, `${hh}时`, { size: 30, w: 600 }); });
  if (ray) s += rays(cx + r + 108, cx + r + 26, [-.66, -.33, 0, .33, .66].map((q) => cy + q * r));
  if (mark) { const p = o.at(mark.lat, mark.lon), q = o.at(mark.lat, mark.lon, 1.0); s += `<circle cx="${f1(p.x)}" cy="${f1(p.y)}" r="12" fill="${RED}" stroke="#fff" stroke-width="4"/>` + text(q.x + 34, q.y - 6, mark.name, { size: 36, w: 700, c: RED, halo: true }); }
  return s + (north ? arcArrow(cx, cy, r + 14, r + 14, 108, 152, { c: RED, w: 5 }) : arcArrow(cx, cy, r + 14, r + 14, 152, 108, { c: RED, w: 5 }));
}
/** 一年中太阳直射点的移动 */
export function subsolarChart({ x0 = 190, x1 = 1130, y0 = 440, amp = 210, day } = {}) {
  const X = (d) => x0 + (d - 80) / 365 * (x1 - x0), Y = (v) => y0 - v / C.EPS * amp; let s = '', p = '';
  s += line(x0, y0, x1, y0, RED, 4) + line(x0, Y(C.EPS), x1, Y(C.EPS), INK, 2.5, '10 8') + line(x0, Y(-C.EPS), x1, Y(-C.EPS), INK, 2.5, '10 8');
  for (let d = 80; d <= 445; d += 5) p += `${p ? 'L' : 'M'}${f1(X(d))} ${f1(Y(C.decSmooth(d + .3)))}`;
  s += `<path d="${p}" fill="none" stroke="${SUN}" stroke-width="7"/>`;
  [['23°26′N', C.EPS], ['0°', 0], ['23°26′S', -C.EPS]].forEach(([t, v]) => { s += text(x0 - 18, Y(v), t, { size: 32, anchor: 'end', c: v ? INK : RED }); });
  [['春分', 80, -1, '3月21日前后'], ['夏至', 173, 1, '6月22日前后'], ['秋分', 266, 1, '9月23日前后'], ['冬至', 356, -1, '12月22日前后'], ['春分', 445, -1, '']].forEach(([t, d, k, dt]) => {
    const v = C.decSmooth(d), ty = Y(v) + (t === '冬至' ? 46 : t === '夏至' ? -86 : t === '秋分' ? -92 : 46), dx = t === '秋分' ? 70 : 0; s += `<circle cx="${f1(X(d))}" cy="${f1(Y(v))}" r="11" fill="${SUN}" stroke="${INK}" stroke-width="3"/>` + text(X(d) + dx, ty, t, { size: 34, w: 700, halo: true }) + (dt ? text(X(d) + dx, ty + 40, dt, { size: 28, c: SOFT, halo: true }) : '');
  });
  if (day) { const d = day < 80 ? day + 365 : day; s += `<circle cx="${f1(X(d))}" cy="${f1(Y(C.decOf(day)))}" r="15" fill="${RED}" stroke="#fff" stroke-width="4"/>`; }
  return s;
}
export { svg, text, line, arrow, rays, arcArrow, INK, RED, SOFT, SUN, orb };
