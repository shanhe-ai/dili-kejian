// 平面示意图的公用画法：图纸、文字、剖面、箭头、岩性符号。图纸统一是 1260 × 912。
export const INK = '#1c2b40', INK2 = '#56677f', WATER = '#8cc3e4', WATER_L = '#3d86b8', ROCK = '#d9c5a3', SOIL = '#f0dca6', ERO = '#d8432b', DEP = '#b97a10';
const esc = (s) => String(s);
export const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 32}" fill="${o.c || INK}" font-weight="${o.w || 400}" text-anchor="${o.a || 'start'}"${o.halo ? ` stroke="${o.halo === true ? '#f5f8fb' : o.halo}" stroke-width="9" paint-order="stroke" stroke-linejoin="round"` : ''}>${esc(s)}</text>`;
export const lines = (x, y, list, o = {}) => list.map((s, i) => T(x, y + i * (o.gap || 46), s, o)).join('');
const DEFS = `<defs>${[['k', INK], ['e', ERO], ['d', DEP], ['w', WATER_L]].map(([n, c]) => `<marker id="a${n}" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="4.6" markerHeight="4.6" orient="auto-start-reverse"><path d="M0 0L12 6L0 12z" fill="${c}"/></marker>`).join('')}
<pattern id="dots" width="26" height="22" patternUnits="userSpaceOnUse"><circle cx="5" cy="6" r="2.200" fill="#a0762c"/><circle cx="18" cy="16" r="2.200" fill="#a0762c"/></pattern>
<pattern id="gravel" width="46" height="36" patternUnits="userSpaceOnUse"><ellipse cx="12" cy="11" rx="9" ry="6.500" fill="#fff" stroke="#7a6238" stroke-width="2.500"/><ellipse cx="34" cy="26" rx="8" ry="6" fill="#fff" stroke="#7a6238" stroke-width="2.500"/></pattern>
<pattern id="rock" width="84" height="40" patternUnits="userSpaceOnUse"><path d="M0 2H84M0 22H84M20 2V22M62 22V42" stroke="#b09468" stroke-width="2.500" fill="none"/></pattern>
<pattern id="mud" width="44" height="20" patternUnits="userSpaceOnUse"><path d="M3 6h16M25 15h14" stroke="#9c7a36" stroke-width="2.500"/></pattern></defs>`;
export const page = (title, body, foot = '示意图，未按真实比例') => `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg">${DEFS}${T(46, 70, title, { size: 42, w: 700 })}${body}${foot ? T(1214, 880, foot, { size: 28, c: INK2, a: 'end' }) : ''}</svg>`;
const xy = (p) => `${(+p[0]).toFixed(1)} ${(+p[1]).toFixed(1)}`;
/** 经过各点的平滑曲线 */
const curve = (q) => q.slice(1).map((b, i) => { const a = q[i], p = q[i - 1] || a, n = q[i + 2] || b; return `C${xy([a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6])} ${xy([b[0] - (n[0] - a[0]) / 6, b[1] - (n[1] - a[1]) / 6])} ${xy(b)}`; }).join('');
/** 折线；o.c 画成平滑曲线，o.z 封口 */
export const P = (pts, o = {}) => `<path d="M${o.c ? xy(pts[0]) + curve(pts) : pts.map(xy).join('L')}${o.z ? 'Z' : ''}" fill="${o.f || 'none'}" stroke="${o.s || (o.f ? 'none' : INK)}" stroke-width="${o.w || 4}" stroke-linejoin="round" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.m ? ` marker-end="url(#a${o.m})"` : ''}${o.op ? ` opacity="${o.op}"` : ''}/>`;
/** 箭头：k 墨色、e 侵蚀、d 堆积、w 水流 */
export const go = (x0, y0, x1, y1, k = 'k', w = 8) => `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="${{ k: INK, e: ERO, d: DEP, w: WATER_L }[k]}" stroke-width="${w}" fill="none" marker-end="url(#a${k})"/>`;
/** 填了岩石的剖面：pts 是地面线（像素），y1 是底 */
export const ground = (pts, y1, fill = ROCK, pat = 'rock') => { const z = [...pts, [pts[pts.length - 1][0], y1], [pts[0][0], y1]]; return P(z, { f: fill, z: 1 }) + (pat ? P(z, { f: `url(#${pat})`, z: 1 }) : '') + P(pts, { w: 6 }); };
/** 图里的中线或等高线（图上坐标 0–2 × 0–1.25）换成像素 */
export const path2 = (l, k, ox, oy) => { const r = []; for (let i = 0; i < l.length; i += 2) r.push([ox + l[i] * k, oy + l[i + 1] * k]); return r; };
export const frame = (x, y, w, h, body, fill = '#eef3e2') => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>${body}</svg><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="4"/>`;
/** 深色小图里的横剖面：pts 是 [位置, 高度]。old 是对照的虚线，level 是水位 */
export function sectionSvg(pts, { w = 500, h = 250, y0 = 0, y1 = .46, old = [], level = null, river = null, x1 = pts[pts.length - 1][0], extra = '', rock = '#b28f66' } = {}) {
  const X = (v) => 10 + v / x1 * (w - 20), Y = (v) => h - 12 - (v - y0) / (y1 - y0) * (h - 30), L = pts.map((p) => [X(p[0]), Y(p[1])]); let water = '';
  if (level !== null) { let best = null; let a = null; pts.forEach((p, i) => { const on = p[1] < level; if (on && a === null) a = i; if ((!on || i === pts.length - 1) && a !== null) { const m = [a, i]; if (river === null || (pts[a][0] <= river + .03 && pts[i][0] >= river - .03)) best = best && river !== null ? best : m; if (river === null) { water += P([...pts.slice(Math.max(0, m[0] - 1), m[1] + 1).map((q) => [X(q[0]), Y(Math.min(q[1], level))])], { f: '#5bb1dc', z: 1 }); best = null; } a = null; } }); if (best) water = P(pts.slice(Math.max(0, best[0] - 1), best[1] + 1).map((q) => [X(q[0]), Y(Math.min(q[1], level))]), { f: '#5bb1dc', z: 1 }); }
  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${P([...L, [X(x1), h - 4], [X(0), h - 4]], { f: rock, z: 1 })}${water}${old.map((o) => P(o.map((p) => [X(p[0]), Y(p[1])]), { s: '#f3f7fd', w: 3, dash: '10 9', op: .6 })).join('')}${P(L, { s: '#ffe2a6', w: 5 })}${typeof extra === 'function' ? extra(X, Y) : extra}</svg>`;
}

/** 放大看泥沙：r 是颗粒在图上的半径（像素），越小画得越多 */
export function lens(cx, cy, R, r, seed = 3) {
  let q = seed * 7919 % 2147483647; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, pal = ['#b9ab93', '#8f8577', '#cdbf9f', '#a08a68', '#7d7468', '#c9b183'], put = []; let b = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#6d5c44"/>`; const n = Math.min(2600, Math.max(700, Math.round(R * R / (r * r) * 9)));
  for (let i = 0; i < n && put.length < 900; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * (R - r * .5), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, s = r * (.62 + rnd() * .55); if (put.some((p) => Math.abs(p[0] - x) < 2.4 * r && (p[0] - x) ** 2 + (p[1] - y) ** 2 < ((p[2] + s) * .93) ** 2)) continue; put.push([x, y, s]); const c = pal[(rnd() * 6) | 0]; b += r > 9 ? `<path d="M${Array.from({ length: 9 }, (_, k) => { const t = k / 9 * 6.283, e = s * (.86 + rnd() * .2); return `${(x + Math.cos(t) * e).toFixed(1)} ${(y + Math.sin(t) * e * .86).toFixed(1)}`; }).join('L')}Z" fill="${c}" stroke="#4c4234" stroke-width="2" stroke-linejoin="round"/>` : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(1)}" fill="${c}"/>`; }
  return `<clipPath id="l${seed}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath><g clip-path="url(#l${seed})">${b}</g><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#e8eef8" stroke-width="5"/>`;
}
