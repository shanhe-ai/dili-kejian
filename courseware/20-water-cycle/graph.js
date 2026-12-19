// 流量过程线：上栏降水量（柱，可省略），下栏流量。流量可以画成按来源堆叠的面，也可以画几条线比较。
// 共用图表模块只有气温和降水两种数据，这里自己画；纸面底色、字号和降水柱的颜色照它的习惯。
import { h } from '../../shared/shell/ui.js';

const INK = '#1c2b40', GRID = '#d4dde8', RAIN = '#2a86d1', FLOW = '#1566ad', N = (v) => v.toFixed(1);
export const MONTHS = { max: 12, ticks: Array.from({ length: 12 }, (_, i) => [i + .5, i + 1]), grid: Array.from({ length: 13 }, (_, i) => i), name: '月' };
export const hours = (n, every = 6) => ({ max: n, ticks: Array.from({ length: n / every }, (_, i) => [i * every, i * every]), grid: [], name: '小时' });
export const days = (n, every = 5) => ({ max: n, ticks: Array.from({ length: n / every }, (_, i) => [i * every, i * every]), grid: [], name: '天' });
/**
 * o：{ w, h, x, yMax, flow: 流量轴的名字, title, titleX: 标题的中心，不写就居中, bars: [数…], barMax, barName, temp: [数…] 气温曲线（画在上栏）,
 *      layers: [{ c, v: [数…], name }], lines: [{ c, v, w, dash, name, at: [位置 0—1, 上下偏移] }], hline: { v, t, c }, marks: [{ x, t, c, dy, v: 标在哪个流量的上方，画到那里就出现 }], bands: [{ from, to, t, c }], cursor, upto, hold: 降水和气温一直显示，只让流量逐渐画出来 }
 * v 在横轴上均匀取样。
 */
export function graphSvg(o, inner = false) {
  const { w = 1260, h: H = 420, x, yMax = 10, flow = '流量（示意）', title = '', bars, barMax = 200, barName = '降水量', temp, layers = [], lines = [], hline, marks = [], bands = [], cursor = null, upto = 1, hold = false } = o, small = w < 800;
  const L = 78, R = 34, top = title ? 66 : 48, bot = 46, gap = 52, two = !!bars, ih = H - top - bot, ph1 = two ? (ih - gap) * .34 : 0, y1 = top + ph1, yt = two ? y1 + gap : top, y2 = H - bot, ph = y2 - yt, iw = w - L - R, X = (t) => L + iw * t, Y = (v) => y2 - ph * Math.min(1.04, Math.max(0, v / yMax));
  const tx = (a, b, s, c = '', extra = '') => `<text x="${N(a)}" y="${N(b)}" ${c ? `class="${c}"` : ''} ${extra}>${s}</text>`;
  const trace = (v, f = 1) => { const n = v.length - 1, m = Math.min(n, 160), k = Math.max(1, Math.round(m * f)); return Array.from({ length: k + 1 }, (_, i) => { const t = i / m, u = Math.min(n, t * n), j = Math.min(n - 1, Math.floor(u)); return [X(t), v[j] + (v[j + 1] - v[j]) * (u - j)]; }); };
  const poly = (p) => p.map(([a, b], i) => `${i ? 'L' : 'M'}${N(a)} ${N(b)}`).join('');
  let s = bands.map((b) => `<rect x="${N(X(b.from))}" y="${N(yt)}" width="${N(iw * (b.to - b.from))}" height="${N(ph)}" fill="${b.c || '#ffe2a8'}" opacity=".7"/>`).join('');
  s += (x.grid || []).map((g) => `<line x1="${N(X(g / x.max))}" x2="${N(X(g / x.max))}" y1="${N(y2)}" y2="${N(y2 + 8)}" stroke="${INK}" stroke-width="2"/>`).join('') + [.5, 1].map((k) => `<line x1="${L}" x2="${w - R}" y1="${N(y2 - ph * k)}" y2="${N(y2 - ph * k)}" stroke="${GRID}" stroke-width="2"/>`).join('');
  s += x.ticks.filter((_, i) => !small || x.max !== 12 || i % 3 === 0).map(([t, n]) => tx(X(t / x.max), y2 + 24, n, '', 'text-anchor="middle"')).join('') + tx(w - 8, y2 + 24, x.name, 'soft', 'text-anchor="end"');
  if (title) s += tx(o.titleX || w / 2, 32, title, 'ttl', 'text-anchor="middle"');
  if (two) {
    const bw = iw / bars.length; s += `<line x1="${L}" x2="${w - R}" y1="${N(y1)}" y2="${N(y1)}" stroke="${INK}" stroke-width="3"/>` + tx(L, title ? top - 16 : 24, barName, 'cap', 'fill="#1f78c1" style="fill:#1f78c1"') + bars.map((v, i) => { const k = Math.min(1, v / barMax) * ph1; return v && (hold || i / bars.length < upto) ? `<rect x="${N(L + bw * (i + .16))}" y="${N(y1 - k)}" width="${N(bw * .68)}" height="${N(k)}" rx="2" fill="${RAIN}"/>` : ''; }).join('');
    if (temp) { const lo = -30, hi = 32, Z = (v) => y1 - ph1 * (v - lo) / (hi - lo); s += `<path d="${poly(trace(temp, hold ? 1 : upto).map(([a, b]) => [a, Z(b)]))}" fill="none" stroke="#e0492f" stroke-width="4"/><line x1="${L}" x2="${w - R}" y1="${N(Z(0))}" y2="${N(Z(0))}" stroke="#e0492f" stroke-width="2" stroke-dasharray="4 8"/>` + tx(L - 8, Z(0), '0℃', '', 'text-anchor="end" style="fill:#c23a22"') + tx(w - R, title ? top - 16 : 24, '气温', 'cap', 'text-anchor="end" style="fill:#c23a22"'); }
  }
  s += tx(L, yt - 22, flow, 'cap', `style="fill:${FLOW}"`);
  if (layers.length) { let base = layers[0].v.map(() => 0); for (const l of layers) { const up = l.v.map((v, i) => v + base[i]), a = trace(up, upto).map(([p, q]) => [p, Y(q)]), b = trace(base, upto).map(([p, q]) => [p, Y(q)]).reverse(); s += `<path d="${poly(a)}L${b.map(([p, q]) => `${N(p)} ${N(q)}`).join('L')}Z" fill="${l.c}"/>`; base = up; } s += `<path d="${poly(trace(base, upto).map(([p, q]) => [p, Y(q)]))}" fill="none" stroke="${INK}" stroke-width="4"/>`; }
  s += `<line x1="${L}" x2="${w - R}" y1="${N(y2)}" y2="${N(y2)}" stroke="${INK}" stroke-width="3"/><line x1="${L}" x2="${L}" y1="${N(yt - 6)}" y2="${N(y2)}" stroke="${INK}" stroke-width="3"/>` + tx(L - 12, yt + 8, '大', '', 'text-anchor="end"') + tx(L - 12, y2 - 10, '小', '', 'text-anchor="end"');
  if (hline) s += `<line x1="${L}" x2="${w - R}" y1="${N(Y(hline.v))}" y2="${N(Y(hline.v))}" stroke="${hline.c || '#d8362f'}" stroke-width="4" stroke-dasharray="14 9"/>` + tx(w - R - 6, Y(hline.v) - 20, hline.t, 'b', `text-anchor="end" style="fill:${hline.c || '#d8362f'}"`);
  for (const l of lines) { const p = trace(l.v, l.full ? 1 : upto).map(([a, b]) => [a, Y(b)]); if (l.fill) s += `<path d="${poly(p)}L${N(p[p.length - 1][0])} ${N(y2)}L${L} ${N(y2)}Z" fill="${l.fill}" opacity=".55"/>`; s += `<path d="${poly(p)}" fill="none" stroke="${l.c || FLOW}" stroke-width="${l.w || 6}" stroke-linejoin="round" stroke-linecap="round" ${l.dash ? 'stroke-dasharray="14 10"' : ''}/>`; if (l.name && upto >= 1) { const a = l.at || [.5, -26], q = p[Math.round(a[0] * (p.length - 1))]; s += tx(q[0], q[1] + a[1], l.name, 'b', `text-anchor="${a[2] || 'middle'}" style="fill:${l.c || FLOW}" stroke="#f5f8fb" stroke-width="8" paint-order="stroke"`); } }
  s += marks.filter((m) => upto >= 1 || (m.v !== undefined && upto > m.x + .03)).map((m) => tx(X(m.x + (m.dx || 0)), m.v !== undefined ? Y(m.v) - 22 : yt + (m.dy || 20), m.t, 'b', `text-anchor="middle" style="fill:${m.c || INK}" stroke="#f5f8fb" stroke-width="8" paint-order="stroke"`)).join(''); if (upto >= 1) s += bands.filter((b) => b.t).map((b) => tx(X((b.from + b.to) / 2), yt + 22, b.t, 'b', 'text-anchor="middle" style="fill:#8a5a00"')).join('');
  if (cursor !== null) s += `<line x1="${N(X(cursor))}" x2="${N(X(cursor))}" y1="${N(two ? top : yt - 4)}" y2="${N(y2)}" stroke="#e0492f" stroke-width="4"/>`;
  return inner ? s : `<svg viewBox="0 0 ${w} ${H}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
/** 会更新的图。set() 只改写到的选项 */
export function graph(o) {
  const el = h('div.graph', { html: graphSvg(o) }), st = { ...o }; let raf = 0;
  el.set = (n) => { Object.assign(st, n); if (!raf) raf = requestAnimationFrame(() => { raf = 0; el.firstChild.innerHTML = graphSvg(st, true); }); return el; }; el.o = st;
  /** 屏幕横坐标 → 横轴位置 0—1 */
  el.at = (cx) => { const r = el.firstElementChild.getBoundingClientRect(), k = Math.min(r.width / st.w, r.height / st.h), x0 = r.left + (r.width - st.w * k) / 2; return Math.min(1, Math.max(0, ((cx - x0) / k - 78) / (st.w - 112))); };
  return el;
}
/** 给平面图用：放进 1260 × 912 的图纸里的一块 */
export const part = (o, x, y) => `<svg x="${x}" y="${y}" width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}" class="graph">${graphSvg(o, true)}</svg>`;
