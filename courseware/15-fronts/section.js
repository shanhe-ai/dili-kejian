// 平面图（SVG 字符串）：锋面剖面图、天气图上的锋的符号、过境时的气温气压曲线。形状由 core.js 的同一组数算出。
import { text, line, arrow, svg, INK, RED, BLUE, SOFT } from '../../shared/globe/diagram.js';
import { KIND, HOURS, tempAt, pressAt, rainNow, phases, clamp, mix, smooth, land } from './core.js';
export { text, line, arrow, svg, INK, RED, BLUE, SOFT };
const f1 = (v) => v.toFixed(1);
export const SIGN_T = (y = 886) => text(1230, y, '示意图，未按真实比例', { size: 28, c: SOFT, anchor: 'end' });
export const cloudSvg = (x, y, k = 1, fill = '#c9d3de') => `<path transform="translate(${f1(x)} ${f1(y)}) scale(${f1(k * 100) / 100})" d="M-74 30a32 32 0 0 1 4-63a48 48 0 0 1 88-18a38 38 0 0 1 64 24a29 29 0 0 1 4 57z" fill="${fill}" stroke="#5d6f86" stroke-width="${f1(4 / k)}" stroke-linejoin="round"/>`;

/**
 * 天气图上的锋的符号。pts：锋线折点；dir：符号朝向（1 在前进方向的左手边，−1 在右手边）
 * 冷锋三角形、暖锋半圆，都画在锋前进的一侧；准静止锋两种交替，三角形朝暖气团、半圆朝冷气团
 */
export function frontSym(pts, kind, dir = 1, { w = 6, size = 17, gap = 62, phase = .5, mono = '' } = {}) {
  const cB = mono || BLUE, cR = mono || RED, len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = (s) => { let i = 1; while (i < pts.length - 1 && len[i] < s) i++; const a = pts[i - 1], b = pts[i], t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [mix(a[0], b[0], t), mix(a[1], b[1], t), (b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  const all = len[len.length - 1], n = Math.max(1, Math.floor(all / gap)), step = all / n, P = (a, b, c) => `<path d="M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}" fill="none" stroke="${a}" stroke-width="${w}" stroke-linejoin="round"${b ? ` stroke-dasharray="${f1(step)} ${f1(step)}" stroke-dashoffset="${f1(c)}"` : ''}/>`;
  let o = kind === 'still' && !mono ? P(cB, true, 0) + P(cR, true, step) : P(kind === 'warm' ? cR : cB);
  for (let i = 0; i < n; i++) {
    const [x, y, tx, ty] = at((i + phase) * step), tri = kind === 'cold' || (kind === 'still' && i % 2 === 0), s = kind === 'still' && !tri ? -dir : dir, nx = ty * s, ny = -tx * s;
    o += tri ? `<path d="M${f1(x - tx * size)} ${f1(y - ty * size)}L${f1(x + nx * size * 1.45)} ${f1(y + ny * size * 1.45)}L${f1(x + tx * size)} ${f1(y + ty * size)}Z" fill="${cB}"/>`
      : `<path d="M${f1(x - tx * size)} ${f1(y - ty * size)}A${size} ${size} 0 0 ${s > 0 ? 1 : 0} ${f1(x + tx * size)} ${f1(y + ty * size)}Z" fill="${cR}"/>`;
  }
  return o;
}

/**
 * 锋面剖面图。box：[左, 上, 宽, 高]，高里含地面以下的符号。
 * kind、F 同立体模型；show：要画什么；place：给当地画个标记；plat：左高右低的高原
 * retreat：冷气团后退（暖气团更强时）；symKind：下方画哪种锋的符号
 */
export function section({ kind = 'cold', F = 0, box = [40, 110, 1180, 560], cloud = true, rain = true, arrows = true, labels = true, sym = true, place = '', tilt = 1, plat = 0, points = [], precip = 'rain', names = ['冷气团', '暖气团'], split = true, retreat = false, symKind = kind } = {}) {
  const q = KIND[kind], cv = retreat ? -1 : KIND[kind].cv, [bx, by, bw, bh] = box, low = sym ? 92 : 26, H = bh - low, X = (x) => bx + (x + 6) / 12 * bw, sx = bw / 12, sy = H / 4.4, side = q.side;
  const gy = (x) => plat * land(x), A = mix(40, q.A, tilt), Y = (y) => by + H - y * sy, top = by, fy = (d) => gy(F) + A * Math.pow(Math.max(d, 0), q.P), xd = (d) => F - side * d, D = 6 + F * side;
  const gpts = []; for (let i = 0; i <= 60; i++) { const x = -6 + i / 5; gpts.push([X(x), Y(gy(x))]); }
  const curve = []; for (let i = 0; i <= 80; i++) { const d = D * Math.pow(i / 80, 2); if (fy(d) > 4.4) { const e = Math.pow((4.4 - gy(F)) / A, 1 / q.P); curve.push([X(xd(e)), top]); break; } curve.push([X(xd(d)), Y(fy(d))]); }
  const endX = X(side > 0 ? -6 : 6), end = curve[curve.length - 1], G = gpts.map((p) => p.map(f1).join(' ')).join('L'), gr = side > 0 ? gpts.filter((p) => p[0] <= X(F)) : gpts.filter((p) => p[0] >= X(F)).reverse();
  let o = `<rect x="${bx}" y="${top}" width="${bw}" height="${H}" fill="${split ? '#fdebd3' : '#eef2f6'}"/>`;
  if (split) o += `<path d="M${[...curve, ...(end[1] <= top + 1 ? [[endX, top]] : []), ...gr.map((p) => p)].map((p) => p.map(f1).join(' ')).join('L')}Z" fill="#cfe3f7"/>`;
  o += `<path d="M${G}L${X(6)} ${by + H + 22}L${X(-6)} ${by + H + 22}Z" fill="#d9c9a3"/><path d="M${G}" fill="none" stroke="${INK}" stroke-width="5"/>`;
  const cl = (d, k, dy = 0) => { const x = xd(d); if (Math.abs(x) > 5.4) return ''; const y = Math.min(Math.max(fy(d), gy(x) + 1.25) + .75 * k + dy, 4.0); return cloudSvg(X(x), Y(y), k * sy / 82); };
  const gone = kind === 'still' && D < 1.2; // 锋面快移出画面了：不再画它的雨、名字和符号
  const low2 = retreat && D < 4.2, CX = -5.3, CY = .68; // 冷气团只剩左下角一小块：名字写在锋面和蓝箭头之间，雨丝给它让开
  const clear = (x, y) => low2 && Math.abs(x - CX) < .74 && y > CY - .20 && y < CY + .44;
  if (rain && cloud && !gone) { // 雨丝从云底落到地面
    const a = q.r0 + .05, b = q.r1 - .1, n = kind === 'cold' ? 11 : kind === 'warm' ? 15 : 19;
    for (let i = 0; i < n; i++) { const d = mix(a, b, i / (n - 1)), x = xd(d); if (Math.abs(x) > 5.85) continue; const g = gy(x), t = Math.max(fy(d), g + 1.2) - .02; for (let y = t - (i % 2) * .16; y > g + .34; y -= kind === 'cold' ? .40 : .62) if (!clear(x, y)) o += precip === 'snow' ? text(X(x), Y(y - .15), '✱', { size: 30, c: '#4a86c5' }) : line(X(x), Y(y), X(x) - side * 7, Y(y - (kind === 'cold' ? .26 : .22)), BLUE, 4); }
  }
  if (cloud) o += kind === 'cold' ? cl(1.65, .62) + cl(-.05, .82, .05) + cl(.72, 1.05) : kind === 'warm' ? cl(4.3, .36) + cl(3.2, .50) + cl(2.0, .66) + cl(.7, .86) : cl(4.9, .46) + cl(3.6, .56) + cl(2.2, .64) + cl(.8, .72);
  if (split) o += `<path d="M${curve.map((p) => p.map(f1).join(' ')).join('L')}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
  if (arrows) {
    const cy = kind === 'still' || side * cv === -.45 ? .35 : .62, c0 = Math.max(Math.min(D * .72, 5.2), 1.2); const far = place && D > 7.5 && Y(cy); if (far) { const a = -side * 4.6, b = -side * 1.2, e = cv > 0 ? [a, b] : [b, a]; o += arrow([[X(e[0]), far], [X(e[1]), far]], { c: BLUE, w: 13, head: 38 }); } else if (D > 1.6) o += arrow(cv > 0 ? [[X(xd(c0)), Y(gy(xd(c0)) + cy)], [X(xd(c0 * .38 + .1)), Y(gy(xd(c0 * .4)) + cy)]] : [[X(xd(c0 * .35)), Y(cy)], [X(xd(c0)), Y(cy)]], { c: BLUE, w: 13, head: 38 });
    const p = []; for (let i = 0; i <= 30; i++) { const d = mix(-3.3, kind === 'cold' ? .55 : 2.5, i / 30), x = xd(d); p.push([X(clamp(x, -5.9, 5.9)), Y(d < -1.7 ? gy(x) + .7 : kind === 'cold' ? gy(x) + .7 + 1.5 * Math.pow(smooth(-1.7, 1.15, d), 1.5) : mix(gy(x) + .7, Math.max(fy(d) + .34, gy(x) + .7), smooth(-1, .8, d)))]); } if (12 - D > 2.6) o += arrow(Math.abs(F) > 4 && D < 2 ? p.slice(0, 18).map(([x]) => [x, Y(gy(-side * 6) + .7)]) : p, { c: RED, w: 9, head: 34 });
  }
  if (labels) { const dc = Math.max(D * .66, .9), tx = (x, y, t, c) => text(X(clamp(x, -5.1, 5.1)), Y(y), t, { size: 38, w: 700, c, halo: true }); if (D > 2) o += low2 ? text(X(CX), Y(CY), names[0], { size: 38, w: 700, c: BLUE, halo: true }) : tx(xd(dc), gy(xd(dc)) + (kind === 'cold' ? 1.35 : Math.max(Math.min(fy(dc) * .5, 1.5), 1.02)), names[0], BLUE); if (12 - D > 2) o += tx(xd(-Math.min((12 - D) * .55, 3.4)), gy(xd(-3)) + 2.5, names[1], RED); if (split && !gone && !low2) { const e = curve[Math.round(curve.length * .86)]; o += text(clamp(e[0], bx + 70, bx + bw - 70), e[1] + (kind === 'cold' ? -2 : -34), '锋面', { size: 34, w: 700, halo: true }); } }
  if (place) o += `<path d="M${X(0)} ${Y(gy(0)) - 2}l-15 -30h30z" fill="${INK}"/>` + text(X(0), Y(gy(0)) - 52, place, { size: 34, w: 700, halo: true });
  points.forEach(([x, y, t]) => { o += `<circle cx="${X(x)}" cy="${Y(y)}" r="11" fill="${INK}" stroke="#fff" stroke-width="4"/>` + text(X(x) + 36, Y(y), t, { size: 36, w: 700, halo: true }); });
  if (sym && !gone) { // 图例：锋线在天气图上的画法。单独一个框，位置固定，不和剖面图连在一起
    const y = by + H + 62, W = 748, x = bx + (bw - W) / 2, say = (t, dy) => text(x + 336, y + dy, t, { size: 28, c: INK, anchor: 'start' });
    o += `<rect x="${x}" y="${y - 35}" width="${W}" height="70" rx="10" fill="#fff" stroke="${SOFT}" stroke-width="2"/>` + text(x + 52, y + 1, '图例', { size: 30, w: 700, c: INK }) + line(x + 104, y - 35, x + 104, y + 35, SOFT, 2);
    o += frontSym([[x + 124, y + 8], [x + 316, y + 8]], symKind, 1, { gap: 60 }) + say(`天气图上的${KIND[symKind].name}符号`, -16) + say({ cold: '三角形指向锋前进的方向', warm: '半圆指向锋前进的方向', still: '三角形朝暖气团，半圆朝冷气团' }[symKind], 17);
  }
  return o;
}

/**
 * 过境曲线。box 同上；t：时间（小时），曲线画到 t 为止；night：深色面板。
 * 返回 { body, cut(t) }，cut 给出时间线的位置，画面上的动态版本用
 */
export function meteo(c, { box = [0, 0, 1240, 400], t = 99, night = false, id = 'm', ask = false, marks = [], hot = -1 } = {}) {
  const [bx, by, bw, bh] = box, H = HOURS[c.kind], L = bx + 178, R = bx + bw - 24, X = (h) => mix(L, R, (h + H) / 2 / H), ink = night ? '#f3f7fd' : INK, soft = night ? '#b9c8df' : SOFT, grid = night ? 'rgba(158,188,232,.28)' : '#c3cedb', red = night ? '#ff8a7c' : RED, blue = night ? '#7cc4ff' : BLUE;
  const hd = 46, ft = 44, lane = (bh - hd - ft - 46) / 2, T0 = by + hd + 6, P0 = T0 + lane + 10, R0 = P0 + lane + 8, [a, b] = phases(c);
  const band = [[-H, a, '过境前'], [a, b, '过境时'], [b, H, '过境后']], lo = Math.min(c.t0, c.t1), hi = Math.max(c.t0, c.t1), pl = Math.min(c.p0, c.p1) - 2, ph = Math.max(c.p0, c.p1), y = (v, v0, v1, top) => top + lane - 12 - (v - v0) / (v1 - v0) * (lane - 24);
  const curve = (f) => { const p = []; for (let i = 0; i <= 160; i++) { const h = -H + 2 * H * i / 160; p.push(`${f1(X(h))} ${f1(f(h))}`); } return 'M' + p.join('L'); };
  let o = ask ? '' : band.map(([p, q, n], i) => `<rect x="${f1(X(p))}" y="${by}" width="${f1(X(q) - X(p))}" height="${bh - ft}" fill="${i === 1 ? (night ? 'rgba(92,203,255,.16)' : '#dbeaf7') : 'none'}"/>` + text((X(p) + X(q)) / 2, by + 25, n, { size: 30, w: 700, c: i === 1 ? blue : ink })).join('');
  for (const [top, n, u, v0, v1, k] of [[T0, '气温', '℃', lo, hi, red], [P0, '气压', '百帕', pl, ph, blue]]) {
    o += text(bx + 48, top + lane / 2 - 18, n, { size: 32, w: 700, c: k }) + text(bx + 48, top + lane / 2 + 20, u, { size: 28, c: soft });
    for (const v of [v0, v1]) o += line(L, y(v, v0, v1, top), R, y(v, v0, v1, top), grid, 2) + text(L - 12, y(v, v0, v1, top), String(Math.round(v)).replace('-', '−'), { size: 28, c: soft, anchor: 'end' });
  }
  o += line(L, by + hd, L, by + bh - ft, grid, 3) + (ask ? '' : text(X(0), by + bh - 18, '锋线经过', { size: 28, w: 700, c: ink }) + text(L + 4, by + bh - 18, `前 ${H} 小时`, { size: 28, c: soft, anchor: 'start' }) + text(R, by + bh - 18, `后 ${H} 小时`, { size: 28, c: soft, anchor: 'end' }) + line(X(0), by + hd, X(0), by + bh - ft, ink, 3, '4 8'));
  let bars = ''; const N = 60; for (let i = 0; i < N; i++) { const h = -H + 2 * H * (i + .5) / N, r = rainNow(c, h); if (r > .012) { const bhh = 4 + 30 * Math.min(1, r / .85); bars += `<rect x="${f1(X(h) - 7)}" y="${f1(R0 + 34 - bhh)}" width="14" height="${f1(bhh)}" fill="${c.name === '沙尘暴' ? '#c98d3c' : blue}" opacity=".85"/>`; } }
  if (!ask) o += text(bx + 48, R0 + 18, c.name === '沙尘暴' ? '沙尘' : c.name === '寒潮' ? '降雪' : '降水', { size: 30, w: 700, c: soft });
  o += `<clipPath id="${id}c"><rect x="${f1(L - 6)}" y="${by}" width="${f1(Math.max(0, X(clamp(t, -H, H)) - L + 6))}" height="${bh}"/></clipPath><g clip-path="url(#${id}c)">${ask ? '' : bars}<path d="${curve((h) => y(tempAt(c, h), lo, hi, T0))}" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round"/><path d="${curve((h) => y(pressAt(c, h), pl, ph, P0))}" fill="none" stroke="${blue}" stroke-width="7" stroke-linecap="round"/></g>`;
  if (!ask && Math.abs(t) <= H) o += `<g class="now"><path d="M${f1(X(t))} ${by + hd - 4}V${by + bh - ft}" stroke="${night ? '#ffc846' : '#b07a00'}" stroke-width="5"/></g>`;
  marks.forEach(([h, n], i) => { if (i === hot) o += `<rect x="${f1(X(h) - 70)}" y="${by + hd}" width="140" height="${bh - ft - hd}" fill="#ffd67a" opacity=".45"/>`; o += line(X(h), by + hd, X(h), by + bh - ft, ink, 3, '10 7') + `<circle cx="${f1(X(h))}" cy="${by + 24}" r="24" fill="${night ? '#ffc846' : INK}"/>` + text(X(h), by + 25, n, { size: 30, w: 700, c: night ? '#231a02' : '#fff' }); });
  return { body: o, X, left: L - 6 };
}
/** 画面上的动态曲线图：set(t) 只改裁剪范围和时间线，不重画 */
export function liveMeteo(c, w = 1240, hh = 400, opt = {}) {
  const m = meteo(c, { box: [0, 0, w, hh], t: opt.ask ? 99 : 0, night: true, id: 'live', ...opt }), el = document.createElement('div'); el.className = 'meteo';
  el.innerHTML = `<svg viewBox="0 0 ${w} ${hh}">${m.body}</svg>`; const clip = el.querySelector('clipPath rect'), now = el.querySelector('.now path');
  el.set = (t) => { const x = m.X(t); clip.setAttribute('width', Math.max(0, x - m.left)); if (now) now.setAttribute('transform', `translate(${(x - m.X(0)).toFixed(1)} 0)`); }; el.X = m.X; return el;
}
