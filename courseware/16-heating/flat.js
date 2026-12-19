// 教材和试卷上那种平面示意图（SVG）。数据和立体图是同一组：箭头的起止、粗细、环流的方向都由场景给出。
import { svg, text, line, arrow } from '../../shared/globe/diagram.js';
import { P, SIGN } from './common.js';
import { PAIR, sheetY, mix } from './calc.js';
import { slope } from './world.js';
export { svg, text, line, arrow };
const f = (v) => v.toFixed(1);
export const sign = (y = 886) => text(630, y, SIGN, { size: 28, c: P.soft });

/** 有粗细的箭头，pts 是像素坐标 */
export function fat(pts, w, c, { op = 1 } = {}) {
  if (w < 3) return ''; const L = [...pts], [a, b] = L.slice(-2), an = Math.atan2(b[1] - a[1], b[0] - a[0]), ux = Math.cos(an), uy = Math.sin(an), hl = Math.max(w * 1.15, 20), hw = Math.max(w * .95, 14), e = [b[0] - ux * hl, b[1] - uy * hl];
  return `<g opacity="${op}"><path d="${[...L.slice(0, -1), e].map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('')}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linejoin="round"/><path d="M${f(b[0])} ${f(b[1])}L${f(e[0] - uy * hw - ux)} ${f(e[1] + ux * hw - uy)}L${f(e[0] + uy * hw - ux)} ${f(e[1] - ux * hw - uy)}Z" fill="${c}"/></g>`;
}
export const sunSvg = (x, y, r = 34) => `<g stroke="${P.sun}" stroke-width="5" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${f(x + Math.cos(a) * (r + 9))} ${f(y + Math.sin(a) * (r + 9))}L${f(x + Math.cos(a) * (r + 22))} ${f(y + Math.sin(a) * (r + 22))}"/>`; }).join('')}<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd257"/></g>`;
export const moonSvg = (x, y, r = 34) => `<path d="M${x} ${y - r}A${r} ${r} 0 1 0 ${x + r} ${y + 4}A${f(r * .8)} ${f(r * .8)} 0 0 1 ${x} ${y - r}Z" fill="#f0cf6a" stroke="${P.ink}" stroke-width="3"/>`;
export const cloudSvg = (x, y, k = 1, op = 1) => `<path transform="translate(${f(x)} ${f(y)}) scale(${k})" opacity="${op}" d="M-62 24a26 26 0 0 1 4-51a36 36 0 0 1 66-14a30 30 0 0 1 48 22a22 22 0 0 1 2 43Z" fill="#fff" stroke="${P.soft}" stroke-width="4"/>`;

// ---------- 热力环流 ----------
/** 模型坐标 → 平面图像素 */
export const map = (sx = 385, gy = 770, sy = 590) => ({ X: (x) => 630 + x * sx, Y: (y) => gy - y * sy });
/** 等压面（平面图上是一条条线） */
export function sheetLines(h, amt, M, { num = true } = {}) {
  return PAIR.levels.map((y0) => { let d = ''; for (let i = 0; i <= 60; i++) { const x = -1.46 + 2.80 * i / 60; d += `${i ? 'L' : 'M'}${f(M.X(x))} ${f(M.Y(mix(y0, sheetY(y0, x, h), amt)))}`; } const p = Math.round(PAIR.p0 - PAIR.dp * y0); return `<path d="${d}" fill="none" stroke="#4f6f94" stroke-width="3" stroke-dasharray="14 8"/>` + (num ? text(M.X(1.36) + 6, M.Y(mix(y0, sheetY(y0, 1.34, h), amt)), p, { size: 28, anchor: 'start', c: P.soft }) : ''); }).join('');
}
/** 环流的四支箭头。on：[上升, 高空, 下沉, 近地面]；floor：地面高度 */
export function cell({ hot, cold, lo = .10, hi = .92, floor = () => 0 }, M, on = [1, 1, 1, 1], names) {
  const s = Math.sign(cold - hot), g = .16, o = { w: 8, head: 30 }, A = (pts, c) => arrow(pts.map(([x, y]) => [M.X(x), M.Y(y)]), { ...o, c }); let r = '';
  if (on[0]) r += A([[hot, floor(hot) + lo + .06], [hot, hi - .07]], P.hot); if (on[2]) r += A([[cold, hi - .07], [cold, floor(cold) + lo + .06]], P.cold);
  if (on[1]) r += A([[hot + s * g, hi], [cold - s * g, hi]], P.ink); if (on[3]) { const p = []; for (let i = 0; i <= 16; i++) { const x = mix(cold - s * g, hot + s * g, i / 16); p.push([x, floor(x) + lo]); } r += A(p, P.ink); }
  return r + (names || '');
}
/** 高压、低压 */
export const hl = (x, y, high) => `<circle cx="${f(x)}" cy="${f(y)}" r="30" fill="${high ? '#ffe3a0' : '#e0d4fb'}" stroke="${P.ink}" stroke-width="3"/>` + text(x, y + 1, high ? '高' : '低', { size: 32, w: 700 });
/** 地面剖面：kind 决定画海、坡还是楼 */
export function groundSvg(kind, M) {
  const y0 = M.Y(0), bot = 846; let s = '';
  if (kind === 'coast') s = `<path d="M${M.X(-1.5)} ${y0 + 6}H${M.X(.04)}V${bot}H${M.X(-1.5)}Z" fill="#9ccdec"/><path d="M${M.X(-1.5)} ${bot - 14}L${M.X(-.30)} ${bot - 22}L${M.X(.04)} ${y0}H${M.X(1.5)}V${bot}H${M.X(-1.5)}Z" fill="#dcbf93" stroke="${P.ink}" stroke-width="4"/><path d="M${M.X(-1.5)} ${y0 + 6}H${M.X(.02)}" stroke="${P.cold}" stroke-width="4"/>`;
  else if (kind === 'valley') { let d = ''; for (let i = 0; i <= 80; i++) { const x = -1.5 + 3 * i / 80; d += `L${f(M.X(x))} ${f(M.Y(slope(x)))}`; } s = `<path d="M${M.X(-1.5)} ${bot}${d}L${M.X(1.5)} ${bot}Z" fill="#dcbf93" stroke="${P.ink}" stroke-width="4"/>`; } else {
    s = `<path d="M${M.X(-1.5)} ${y0}H${M.X(1.5)}V${bot}H${M.X(-1.5)}Z" fill="#dcbf93"/><path d="M${M.X(-1.5)} ${y0}H${M.X(1.5)}" stroke="${P.ink}" stroke-width="4"/>`;
    if (kind === 'city') s += [[-.36, 52], [-.26, 88], [-.16, 60], [-.05, 120], [.06, 96], [.17, 66], [.27, 84], [.37, 46]].map(([x, h]) => `<rect x="${f(M.X(x) - 17)}" y="${y0 - h}" width="34" height="${h}" fill="#c8d0da" stroke="${P.ink}" stroke-width="3"/>`).join('') + [-1.35, -1.2, -.95, .95, 1.2, 1.35].map((x) => `<path d="M${f(M.X(x))} ${y0 - 44}l18 44h-36Z" fill="#8fbf84" stroke="${P.ink}" stroke-width="3"/>`).join('');
  }
  return s;
}
