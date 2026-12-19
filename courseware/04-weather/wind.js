// 风的表示方法：一根能转方向、能加减风尾的风杆，和课本式平面图。
// 风杆指向风吹来的方向；风尾画在风杆的末端，一道 2 级，半道 1 级；8 级画一面风旗。朝风吹来的方向看，风尾在风杆右边。
// 对照：GB/T 22164—2017 第 28—32 号（4 级到 8 级风），课本（人教版 2024 七上）第 68 页“风的表示方法”。
import { h } from '../../shared/shell/ui.js';
import { svg, text, arrow, line, INK, RED } from '../../shared/globe/diagram.js';
import { ctx } from './common.js';

export const DIR = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
/** 级数 → [整道, 半道, 风旗, 读法, 算式]。7 级没有列：国标第 31 号画四道一样长的风尾，和“半道 1 级”对不上，等确认 */
export const FORCE = { 2: [1, 0, 0, '一道风尾', '2 级'], 3: [1, 1, 0, '一道半风尾', '2＋1＝3 级'], 4: [2, 0, 0, '两道风尾', '2＋2＝4 级'], 5: [2, 1, 0, '两道半风尾', '2＋2＋1＝5 级'], 6: [3, 0, 0, '三道风尾', '2＋2＋2＝6 级'], 8: [0, 0, 1, '一面风旗', '8 级'] };
export const LEVELS = Object.keys(FORCE).map(Number);

/** 风的符号：脚在原点，末端朝上（北风）。L 杆长，b 风尾长 */
export function barb(v, { L = 150, b = 62, gap = 28, c = RED, w = 8 } = {}) {
  const [full, half, flag] = FORCE[v]; let d = `M0 0V${-L}`;
  for (let i = 0; i < full + half; i++) d += `M0 ${-L + i * gap}H${i < full ? b : b / 2}`;
  if (flag) d += `M0 ${-L}H${b}L0 ${-L + b * .85}`;
  return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="square" stroke-linejoin="miter"/>`;
}

/** 大罗盘。set(方向序号, 级数) 转过去；onTurn(方向序号)：手指拖动风杆 */
export function windDial(onTurn) {
  const { stage } = ctx, X = 410, Y = 462, R = 330, N = 17, el = stage.overlay(h('div.wind-dial')), o = { el, dir: 7, v: 4 };
  const rad = (a) => a * Math.PI / 180, at = (a, r) => [X + r * Math.sin(rad(a)), Y - r * Math.cos(rad(a))], T = (x, y, s, size, c = '#fff', extra = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="${c}" dominant-baseline="central" ${extra}>${s}</text>`;
  el.innerHTML = `<svg viewBox="0 0 1260 912"><defs><clipPath id="dial"><circle cx="${X}" cy="${Y}" r="${R - 4}"/></clipPath></defs>
<circle class="disc" cx="${X}" cy="${Y}" r="${R}" fill="#16305a" stroke="#8fb4e6" stroke-width="4"/>
${DIR.map((_, i) => { const [a, b] = at(i * 45, R), [c, d] = at(i * 45, i % 2 ? R - 22 : R - 38); return `<path d="M${a} ${b}L${c} ${d}" stroke="#8fb4e6" stroke-width="5"/>`; }).join('')}
<g clip-path="url(#dial)"><g class="flow">${Array.from({ length: N }, () => '<path d="M0 -46V40M-11 24L0 42L11 24" fill="none" stroke="#7cc4ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>').join('')}</g></g>
${DIR.map((n, i) => { const [x, y] = at(i * 45, R + (i % 4 ? i % 2 ? 46 : 34 : 36)); return T(x.toFixed(0), y.toFixed(0), n, 42, '#fff', `class="d" text-anchor="${i % 4 ? (i < 4 ? 'start' : 'end') : 'middle'}"${i % 2 ? ` dx="${i < 4 ? -22 : 22}"` : ''}`); }).join('')}
<g class="staff"></g><circle cx="${X}" cy="${Y}" r="15" fill="#ffc846" stroke="#16305a" stroke-width="5"/>
<g class="read"></g></svg>`;
  const q = (s) => el.querySelector(s), staff = q('.staff'), flow = q('.flow'), read = q('.read'), bits = [...flow.children], names = [...el.querySelectorAll('.d')]; let ang = 315, time = 0;
  const turn = () => { staff.setAttribute('transform', `translate(${X} ${Y}) rotate(${ang.toFixed(2)})`); flow.setAttribute('transform', `translate(${X} ${Y}) rotate(${ang.toFixed(2)})`); };
  const move = () => bits.forEach((p, i) => { const x = (i - (N - 1) / 2) * 42, y = ((i * .618 + time) % 1) * 2 - 1; p.setAttribute('transform', `translate(${x.toFixed(1)} ${(y * (R + 50)).toFixed(1)})`); });
  o.set = (dir, v, dur = .7) => {
    const a = ang, d = ((dir * 45 - ang) % 360 + 540) % 360 - 180; o.dir = dir; o.v = v;
    staff.innerHTML = barb(v, { L: 246, b: 100, gap: 46, c: '#10203c', w: 24 }) + barb(v, { L: 246, b: 100, gap: 46, c: '#ff6b5e', w: 14 });
    names.forEach((n, i) => n.setAttribute('fill', i === dir ? '#ffc846' : '#fff'));
    read.innerHTML = T(884, 250, `${DIR[dir]}风`, 88, '#ffc846') + T(884, 360, `${v} 级`, 88) + `<path d="M888 440H1240" stroke="#8fb4e6" stroke-width="3"/>` + T(884, 500, `风从${DIR[dir]}方吹来`, 42) + T(884, 572, FORCE[v][3], 42) + (v === 8 ? '' : T(884, 640, FORCE[v][4], 42, '#ff9d92'));
    stage.tween('wind', dur, (t) => { ang = a + d * t; turn(); }); stage.touch();
  };
  // 拖动：手指在罗盘上转到哪边，风杆就指向哪边，每 45° 一格
  const disc = q('svg'); let id = null;
  const point = (e) => { const m = disc.getScreenCTM().inverse(), x = m.a * e.clientX + m.e - X, y = m.d * e.clientY + m.f - Y; if (Math.hypot(x, y) < 40) return; const i = Math.round(Math.atan2(x, -y) * 4 / Math.PI + 8) % 8; if (i !== o.dir) onTurn(i); };
  el.addEventListener('pointerdown', (e) => { const m = disc.getScreenCTM().inverse(); if (id !== null || Math.hypot(m.a * e.clientX + m.e - X, m.d * e.clientY + m.f - Y) > R + 70) return; id = e.pointerId; el.setPointerCapture(id); point(e); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) point(e); });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => { if (e.pointerId === id) id = null; });
  stage.tick((dt) => { time += Math.max(0, dt) * (.06 + o.v * .045); move(); });
  move(); o.set(7, 4, 0); return o;
}

/** 课本式平面图“风的表示方法”：八个方向的风，加图例 */
export function windFlat() {
  const X = 420, Y = 500, SHOW = [8, 6, 4, 5, 3, 2, 6, 4], at = (a, r) => [X + r * Math.sin(a * Math.PI / 180), Y - r * Math.cos(a * Math.PI / 180)];
  const rose = SHOW.map((v, i) => {
    const a = i * 45, [x, y] = at(a, 148), [lx, ly] = at(a, i % 2 ? 396 : i % 4 ? 338 : 330);
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a})">${barb(v, { L: 128, b: 52, gap: 24, w: 7 })}</g>` + arrow([at(a, 130), at(a, 42)], { w: 6, head: 22 }) + text(lx, ly - 20, `${DIR[i]}风`, { size: 36, w: 700 }) + text(lx, ly + 22, `${v} 级`, { size: 34 });
  }).join('');
  const row = (y, d, a, b) => `<path d="${d}" transform="translate(880 ${y})" fill="none" stroke="${RED}" stroke-width="8"/>` + text(985, y - 3, a, { size: 36, anchor: 'start', w: 700 }) + text(1150, y - 3, b, { size: 36, anchor: 'start' });
  const big = `<g transform="translate(900 430)">${barb(5, { L: 240, b: 96, gap: 44, w: 11 })}</g>` + line(1010, 212, 1060, 212) + text(1070, 212, '风尾', { size: 38, anchor: 'start', w: 700 }) + text(1070, 258, '表示风力', { size: 32, anchor: 'start' }) + line(914, 370, 1060, 370) + text(1070, 370, '风杆', { size: 38, anchor: 'start', w: 700 }) + text(870, 480, '风杆指向风吹来的方向', { size: 34, anchor: 'start' });
  return svg(`<circle cx="${X}" cy="${Y}" r="12" fill="${INK}"/>${rose}${big}${row(590, 'M0 0H76', '一道', '2 级')}${row(670, 'M0 0H38', '半道', '1 级')}${row(760, 'M4 34V-30H72L4 28', '风旗', '8 级')}`, '风的表示方法');
}
