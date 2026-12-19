// 上下两栏的图：上面各月降水量（柱），下面河流流量（曲线）。两栏共用横轴，跟着月份一起走。
// 配色和字号照 shared/charts：蓝柱、纸面底、刻度 32、其余不小于 28（1080p）。
import { h } from '../../shared/shell/ui.js';
import { at, floodMonths, iceMonths } from './calc.js';

const INK = '#1c2b40', GRID = '#d4dde8', RAIN = '#2a86d1';
/** w、h：设计尺寸（1080p 像素）；rMax：降水轴最大值；small：并排时用 */
export function hydro({ w = 1260, h: H = 470, rMax = 300, title = '', flowName = '流量（示意）' } = {}) {
  const L = 112, Rr = 26, T = title ? 62 : 46, M = 42, gap = 50, ph = (H - T - M - gap) / 2, y1 = T + ph, y2 = y1 + gap + ph, cw = (w - L - Rr) / 12, X = (m) => L + cw * m, narrow = cw < 60;
  const el = h('div.hydro'), N = (v) => v.toFixed(1); let R = Array(12).fill(0), Q = R.slice(), I = R.map(() => false), upto = 12, cur = null, bands = true;
  const tx = (x, y, s, o = '') => `<text x="${N(x)}" y="${N(y)}" ${o}>${s}</text>`;
  el.innerHTML = `<svg viewBox="0 0 ${w} ${H}"><g class="bands"></g>${[0, rMax / 2, rMax].map((v) => { const y = y1 - ph * v / rMax; return `<line x1="${L}" x2="${w - Rr}" y1="${N(y)}" y2="${N(y)}" stroke="${v ? GRID : INK}" stroke-width="${v ? 2 : 3}"/>` + tx(L - 12, y, v, 'class="n" text-anchor="end"'); }).join('')}
${[.5, 1].map((v) => `<line x1="${L}" x2="${w - Rr}" y1="${N(y2 - ph * v)}" y2="${N(y2 - ph * v)}" stroke="${GRID}" stroke-width="2"/>`).join('')}<line x1="${L}" x2="${w - Rr}" y1="${N(y2)}" y2="${N(y2)}" stroke="${INK}" stroke-width="3"/>${tx(L - 12, y2 - ph + 8, '大', 'class="n" text-anchor="end"')}${tx(L - 12, y2 - 6, '小', 'class="n" text-anchor="end"')}
${tx(L, title ? T - 24 : 22, title || '降水量（毫米）', `class="${title ? 'ttl' : 'cap r'}"`)}${title ? tx(w - Rr, T - 24, '降水量（毫米）', 'class="cap r" text-anchor="end"') : ''}${tx(title ? w - Rr : L, y1 + gap - 22, flowName, `class="cap q" ${title ? 'text-anchor="end"' : ''}`)}
<g class="bars"></g><g class="ice"></g><path class="area" fill="#7cc0ee" opacity=".55"/><path class="curve" fill="none" stroke="#1566ad" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><g class="tags"></g><g class="cursor"></g>
${Array.from({ length: 12 }, (_, i) => (narrow && i % 3 ? '' : tx(X(i + .5), y2 + 24, i + 1, 'class="n" text-anchor="middle"'))).join('')}${tx(w - 9, y2 + 22, '月', 'class="m" text-anchor="end"')}</svg>`;
  const q = (s) => el.querySelector(s), [gB, gBar, gIce, area, curve, gT, gC] = ['.bands', '.bars', '.ice', '.area', '.curve', '.tags', '.cursor'].map(q), Y = (v) => y2 - ph * Math.min(1, v / 100);
  const runs = (a) => { const o = []; let s = a.findIndex((v, i) => v && !a[(i + 11) % 12]); if (s < 0) return a[0] ? [[0, 12]] : []; for (let k = 0; k < 12; k++) { const i = (s + k) % 12; if (a[i]) { const l = o[o.length - 1]; if (l && l.e === s + k) l.e++; else o.push({ s: s + k, e: s + k + 1 }); } } const r = []; o.forEach(({ s: a0, e }) => { if (e <= 12) r.push([a0, e]); else if (a0 >= 12) r.push([a0 - 12, e - 12]); else r.push([a0, 12], [0, e - 12]); }); return r; };
  const paint = () => {
    const b = cw * .62; gBar.innerHTML = R.map((v, i) => { const k = Math.min(1, Math.max(0, upto - i)), hh = ph * Math.min(1, v / rMax) * k; return k ? `<rect x="${N(X(i + .5) - b / 2)}" y="${N(y1 - hh)}" width="${N(b)}" height="${N(hh)}" rx="3" fill="${RAIN}"/>` : ''; }).join('');
    let d = ''; const n = Math.max(2, Math.round(upto * 8)); for (let i = 0; i <= n; i++) { const m = upto * i / n; d += `${i ? 'L' : 'M'}${N(X(m))} ${N(Y(at(Q, m)))}`; } const ok = upto > .05; curve.setAttribute('d', ok ? d : ''); area.setAttribute('d', ok ? `${d}L${N(X(upto))} ${N(y2)}L${L} ${N(y2)}Z` : '');
    const full = upto >= 12 && bands, fl = full ? runs(floodMonths(Q)) : [], ic = full ? runs(I) : [];
    gB.innerHTML = fl.map(([s, e]) => `<rect x="${N(X(s))}" y="${N(y1 + gap - 4)}" width="${N(cw * (e - s))}" height="${N(ph + 4)}" fill="#ffe2a8" opacity=".75"/>`).join(''); gIce.innerHTML = ic.map(([s, e]) => `<rect x="${N(X(s))}" y="${N(y2 - ph)}" width="${N(cw * (e - s))}" height="${N(ph)}" fill="#cfe6f7"/>`).join('');
    const big = ic.slice().sort((a, b2) => b2[1] - b2[0] - a[1] + a[0])[0];
    gT.innerHTML = fl.map(([s, e]) => tx(X((s + e) / 2), y2 - ph * .24, '汛期', 'class="bt f" text-anchor="middle"')).join('') + (big ? tx(X((big[0] + big[1]) / 2), y2 - ph * .62, narrow && big[1] - big[0] < 3 ? '结冰' : '结冰期', 'class="bt i" text-anchor="middle"') : '');
    gC.innerHTML = cur === null ? '' : `<line x1="${N(X(cur))}" x2="${N(X(cur))}" y1="${N(T - 4)}" y2="${N(y2)}" stroke="#e0492f" stroke-width="4"/><circle cx="${N(X(cur))}" cy="${N(Y(at(Q, cur)))}" r="11" fill="#e0492f" stroke="#fff" stroke-width="4"/>`;
  };
  Object.assign(el, { set(o) { if (o.rain) R = o.rain; if (o.flow) Q = o.flow; if (o.temp) I = iceMonths(o.temp); if ('upto' in o) upto = o.upto; if ('month' in o) cur = o.month; if ('bands' in o) bands = o.bands; paint(); return el; },
    monthAt(cx) { const r = el.firstElementChild.getBoundingClientRect(), k = Math.min(r.width / w, r.height / H), x0 = r.left + (r.width - w * k) / 2; return Math.min(11.999, Math.max(0, ((cx - x0) / k - L) / cw)); } });
  paint(); return el;
}
