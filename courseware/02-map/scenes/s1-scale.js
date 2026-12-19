import { h, segmented, slider, readout } from '../../../shared/shell/ui.js';
import { wheelZoom } from '../../../shared/shell/input.js';
import { CM, den, dist } from '../calc.js';
import { ctx, num, own, overlay, animate, playback, touchArea, clamp, lerp } from '../common.js';
import u1 from '../assets/scale1.jpg';
import u2 from '../assets/scale2.jpg';
import u3 from '../assets/scale3.jpg';
import u4 from '../assets/scale4.jpg';
import u5 from '../assets/scale5.jpg';

// 五张影像中心相同，宽度（千米）不同。图幅当作 24 × 18 厘米的一张纸质地图
const LEVELS = [{ w: 960, u: u1 }, { w: 240, u: u2 }, { w: 60, u: u3 }, { w: 12, u: u4 }, { w: 2.4, u: u5 }], ROWS = 18;
const DEN = LEVELS.map((l) => l.w * 1e5 / CM); // 4 000 000、1 000 000、250 000、50 000、10 000
const NAMES = [{ t: '太平洋', x: -370, y: 90, a: 300, b: 2000, sea: 1 }, { t: '内华达山脉', x: 52, y: 74, a: 200, b: 2000 }, { t: '内华达山脉', x: 22, y: -22, a: 64, b: 200 }, { t: '半圆顶（山峰）', x: 0, y: 0, a: 0, b: 250, dot: 1 }];
const ratio = (w) => `1∶${num(den(w))}`;
let pics = [];
async function load() { pics = await Promise.all(LEVELS.map(async (l) => { const i = new Image(); await new Promise((ok, bad) => { i.onload = ok; i.onerror = () => bad(new Error('影像加载失败')); i.src = l.u; }); return { img: i, soft: feather(i) }; })); }
/** 边缘渐隐的一份，缩放途中两级影像之间没有硬边 */
function feather(img) { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'), e = 150; g.drawImage(img, 0, 0, 1200, 900); g.globalCompositeOperation = 'destination-in'; let d = g.createLinearGradient(0, 0, 1200, 0); const S = (d, k) => { d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(k, '#000'); d.addColorStop(1 - k, '#000'); d.addColorStop(1, 'rgba(0,0,0,0)'); }; S(d, e / 1200); g.fillStyle = d; g.fillRect(0, 0, 1200, 900); d = g.createLinearGradient(0, 0, 0, 900); S(d, e / 900); g.fillStyle = d; g.fillRect(0, 0, 1200, 900); return c; }

/** 一张可以缩放的图。onZoom(w) 在图幅宽度变化时调用 */
function mapView({ onZoom = () => {}, zoomable = true } = {}) {
  const cv = h('canvas', { width: 1600, height: 1200 }), g = cv.getContext('2d'), names = h('div.sc-names'), svg = h('div.sc-svg'), face = h('div.sc-face', null, cv, names, svg), bar = h('div.sc-bar'), tags = NAMES.map((n) => { const e = h('span.wname', { class: (n.sea ? 'sea ' : 'land ') + (n.dot ? 'dot' : '') }, n.t); names.append(e); return e; });
  const ruler = h('div.sc-ruler', { html: `<svg viewBox="0 0 1080 46">${Array.from({ length: CM + 1 }, (_, i) => `<path d="M${i * 45} 0v${i % 5 ? 12 : 20}" stroke="#e9f0fb" stroke-width="${i % 5 ? 2 : 3.5}"/>${i % 5 ? '' : `<text x="${i ? i * 45 : 4}" y="44" font-size="28" fill="#c9d6ea" text-anchor="${i ? 'middle' : 'start'}">${i}</text>`}`).join('')}<text x="1076" y="44" font-size="28" fill="#c9d6ea" text-anchor="end">厘米</text></svg><p class="sc-tip">把这幅图当作一张 24 厘米宽的纸质地图，尺子和图一起放大了</p>` });
  const el = overlay(h('div.sc', null, face, ruler, bar)); let w = 960, stop = null;
  const draw = () => {
    g.globalAlpha = 1; g.imageSmoothingQuality = 'high';
    LEVELS.forEach((l, i) => { const next = LEVELS[i + 1]; if (next && w <= next.w * 1.001) return; const s = l.w / w, a = i === 0 || w <= l.w * 1.001 ? 1 : clamp((l.w * 2.1 - w) / (l.w * 1.1), 0, 1); if (a <= 0) return; g.globalAlpha = a; const W = 1600 * s, H = 1200 * s; g.drawImage(w <= l.w * 1.001 ? pics[i].img : pics[i].soft, 800 - W / 2, 600 - H / 2, W, H); });
    NAMES.forEach((n, i) => { const on = w >= n.a && w < n.b, x = .5 + n.x / w, y = .5 + n.y / (w * .75); tags[i].style.display = on && x > 0 && x < 1 && y > 0 && y < 1 ? '' : 'none'; tags[i].style.left = `${x * 100}%`; tags[i].style.top = `${y * 100}%`; });
    const m = w * 1000 / CM; let L = 1; for (const p of [1, 10, 100, 1e3, 1e4, 1e5]) for (const q of [1, 2, 4]) if (p * q / m <= 5.2) L = p * q; const c = L / m, px = c * 45, U = L >= 1000 ? [L / 2000, L / 1000, '千米'] : [L / 2, L, '米'];
    bar.innerHTML = `<svg viewBox="0 0 660 92"><g transform="translate(20 0)"><path d="M0 62h${px}M0 50v12M${px / 2} 50v12M${px} 50v12" stroke="#fff" stroke-width="5" fill="none"/><path d="M0 62h${px / 2}" stroke="#ffc846" stroke-width="10"/><g font-size="29" font-weight="600" fill="#fff" text-anchor="middle"><text x="0" y="36">0</text><text x="${px / 2}" y="36">${U[0]}</text><text x="${px - 8}" y="36" text-anchor="start">${U[1]} ${U[2]}</text></g></g><text x="640" y="62" font-size="44" font-weight="700" fill="#ffc846" text-anchor="end">${ratio(w)}</text></svg>`; onZoom(w);
  };
  const api = { el, face, get w() { return w; }, set(v) { w = clamp(v, 2.4, 960); draw(); }, svg(s) { svg.innerHTML = `<svg viewBox="0 0 1080 810">${s}</svg>`; },
    /** 缩放动画，按倍数匀速 */
    to(v, sec = 1.4, done) { if (stop) stop(); const a = Math.log(w), b = Math.log(v); stop = animate(sec, (t) => { w = Math.exp(lerp(a, b, t)); if (t >= 1) w = v; draw(); }, done); own({ remove: stop }); } };
  if (zoomable) { // 双指捏合、滚轮
    const P = new Map(); let d0 = 0; const halt = () => { if (stop) stop(); }; face.style.touchAction = 'none'; face.style.pointerEvents = 'auto';
    face.addEventListener('pointerdown', (e) => { P.set(e.pointerId, e); face.setPointerCapture(e.pointerId); d0 = 0; });
    face.addEventListener('pointermove', (e) => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, e); if (P.size !== 2) return; const [a, b] = [...P.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (d0) { halt(); api.set(w * d0 / d); } d0 = d; });
    for (const k of ['pointerup', 'pointercancel']) face.addEventListener(k, (e) => { P.delete(e.pointerId); d0 = 0; }); wheelZoom(face, (k) => { halt(); api.set(w / k); }, { skip: () => P.size > 1 });
  }
  draw(); const sync = () => names.classList.toggle('noname', !ctx.shell.labels), off = ctx.shell.on('labels', sync); sync(); own({ remove: off }); return api;
}
const seg = (v, f) => segmented(DEN.map((d, i) => [i, d >= 1e4 ? `${num(d / 1e4)}万` : num(d)]), v, f);
/** 图上两点之间的尺子 */
function ruleSvg(a, b, text) {
  const [x0, y0, x1, y1] = [a[0] * 45, a[1] * 45, b[0] * 45, b[1] * 45], L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; let t = ''; for (let i = 1; i < L / 45; i++) { const x = x0 + ux * i * 45, y = y0 + uy * i * 45, n = i % 5 ? 11 : 18; t += `M${x - uy * n} ${y + ux * n}L${x + uy * n} ${y - ux * n}`; }
  const P = (x, y, s, c) => `<circle cx="${x}" cy="${y}" r="27" fill="${c}" stroke="#fff" stroke-width="5"/><text x="${x}" y="${y + 1}" font-size="34" font-weight="700" fill="#14202f" text-anchor="middle" dominant-baseline="central">${s}</text>`, mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + (Math.abs(ux) > .5 ? -52 : 0), dx = Math.abs(ux) > .5 ? 0 : mx > 820 ? -130 : 130;
  return `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="rgba(8,16,32,.7)" stroke-width="14"/><path d="M${x0} ${y0}L${x1} ${y1}${t}" stroke="#ffc846" stroke-width="5"/>${P(x0, y0, '甲', '#ffc846')}${P(x1, y1, '乙', '#5ccbff')}<g transform="translate(${clamp(mx + dx, 130, 950)} ${clamp(my, 40, 770)})"><rect x="-118" y="-31" width="236" height="62" rx="12" fill="rgba(10,19,38,.86)"/><text font-size="36" font-weight="700" fill="#ffc846" text-anchor="middle" dominant-baseline="central">${text}</text></g>`;
}
const cmText = (c) => `${c.toFixed(1)} 厘米`;

export default {
  title: '比例尺与缩放', card: '比例尺<br>与缩放', question: '比例尺变大，看到的范围变小，内容更详细。',
  prepare: load,
  steps: [
    {
      title: '图上 1 厘米，\n代表实地 500 米', text: '<p>这幅图的<b>比例尺</b>是 1∶50\u00a0000：图上 1 厘米，代表实地 50\u00a0000 厘米，也就是 500 米。</p>',
      enter() {
        const m = mapView({ zoomable: false }), A = readout('图上长度', '', { color: '#ffc846' }), B = readout('实地距离', '', { color: '#5ccbff' }); m.set(12);
        const put = (n) => { A.set(`${n} 厘米`); B.set(dist(n * 500)); m.svg(strip(n, dist(n * 500))); }, s = slider({ label: '图上量几厘米', min: 1, max: 10, step: 1, value: 1, format: (v) => `${v} 厘米`, ends: ['1', '10'], onInput: (v) => { pb.seek((v - 1) / 9); put(v); } });
        const pb = playback('从 1 厘米量到 10 厘米', 8, (t) => { const n = 1 + Math.round(t * 9); s.set(n); put(n); }, { auto: 1.6 }); put(1); ctx.shell.controls(h('div.pairs.small', null, A, B), s, pb);
      },
    },
    {
      title: '比例尺变大，\n看到的范围变小', text: '<p>图幅的大小不变。比例尺越大，范围越小，内容越详细；比例尺越小，范围越大，内容越概略。</p>',
      enter() {
        const A = readout('比例尺', '', { color: '#ffc846' }), B = readout('1 厘米代表', ''), C = readout('整幅图东西宽', ''), pos = (w) => Math.log(960 / w) / Math.log(400), at = (t) => 960 / Math.pow(400, t); let m = null;
        const s = slider({ label: '比例尺', min: 0, max: 1, step: .002, value: 0, format: () => '', ends: ['小', '大'], ticks: LEVELS.map((l) => pos(l.w)), onInput: (v) => { pb.seek(v); m.set(at(v)); } }), pb = playback('放大', 13, (t) => m.set(at(t)), { auto: 1.4 });
        m = mapView({ onZoom(w) { const t = pos(w); if (Math.abs(t - pb.t) > .004) pb.seek(t); A.set(ratio(w)); B.set(dist(w * 1000 / CM)); C.set(dist(w * 1000)); s.set(t); if (m) m.svg(frameNext(w)); } }); m.set(960); ctx.shell.controls(A, h('div.pairs.small', null, B, C), s, pb);
      },
    },
    {
      title: '拖动甲、乙，\n量出实地距离', text: '<p>实地距离等于图上距离乘以图上 1 厘米代表的距离。</p>',
      enter() {
        const P = [[7, 12], [15, 6]], A = readout('图上距离', '', { color: '#ffc846' }), B = readout('1 厘米代表', ''), C = readout('实地距离', '', { color: '#5ccbff' }); let i = 3, held = null; const m = mapView({ zoomable: false });
        const put = () => { const c = Math.hypot(P[0][0] - P[1][0], P[0][1] - P[1][1]), r = Math.round(c * 10) / 10; A.set(cmText(c)); const u = LEVELS[i].w * 1000 / CM; B.set(dist(u)); C.set(dist(r * u)); m.svg(ruleSvg(P[0], P[1], cmText(c))); }; m.set(LEVELS[i].w); put();
        touchArea(m.face, { down(u, v) { const d = P.map((p) => Math.hypot(p[0] - u * CM, p[1] - v * ROWS)); const k = d[0] < d[1] ? 0 : 1; held = d[k] < 2.2 ? k : null; }, move(u, v) { if (held === null) return; const q = [clamp(u * CM, .8, CM - .8), clamp(v * ROWS, .8, ROWS - .8)], o = P[1 - held]; if (Math.hypot(q[0] - o[0], q[1] - o[1]) < 1.6) return; P[held] = q; put(); }, up() { held = null; } });
        ctx.shell.controls(h('div.pairs.small', null, A, B), C, h('p.tip', null, '换一种比例尺（1 比多少）：'), h('div.seg5', null, seg(i, (v) => { i = v; m.to(LEVELS[v].w, 1.2); put(); })));
      },
    },
    {
      title: '数字比例尺\n和线段比例尺', text: '<p>两种写法说的是同一件事。点按钮，看它们怎样读。</p>',
      enter() {
        const m = mapView({ zoomable: false }), say = h('p.tip.big'), bar = m.el.querySelector('.sc-bar'); let i = 3, k = 'bar', t = 1; m.set(LEVELS[i].w);
        const seglen = () => { const u = LEVELS[i].w * 1000 / CM; let L = 1; for (const p of [1, 10, 100, 1e3, 1e4, 1e5]) for (const q of [1, 2, 4]) if (p * q / u <= 5.2) L = p * q; return { u, L, c: L / u }; };
        const put = () => { const { u, L, c } = seglen(); bar.dataset.on = k; say.innerHTML = k === 'num' ? `<b>1∶${num(DEN[i])}</b>：图上 1 厘米代表实地 ${num(DEN[i])} 厘米，也就是 ${dist(u)}。` : `这条线段在图上长 <b>${+c.toFixed(1)} 厘米</b>，标着 <b>${dist(L)}</b>，所以图上 1 厘米代表 ${dist(u)}。`; m.svg(k === 'num' ? strip(1, dist(u)) : baseline(c * t, `${+c.toFixed(1)} 厘米，代表 ${dist(L)}`, t)); };
        const grow = () => { const stop = animate(1.4, (v) => { t = v; put(); }); own({ remove: stop }); };
        put(); grow(); ctx.shell.controls(segmented([['bar', '线段比例尺'], ['num', '数字比例尺']], k, (v) => { k = v; if (v === 'bar') grow(); else put(); }), say, h('p.tip', null, '换一种比例尺（1 比多少）：'), h('div.seg5', null, seg(i, (v) => { i = v; m.to(LEVELS[v].w, 1.2); put(); })));
      },
    },
  ],
};
const plate = (x, y, w, a, b) => `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-50" width="${w}" height="98" rx="14" fill="rgba(10,19,38,.88)"/><text y="-18" font-size="34" font-weight="600" fill="#fff" text-anchor="middle" dominant-baseline="central">${a}</text><text y="24" font-size="38" font-weight="700" fill="#ffc846" text-anchor="middle" dominant-baseline="central">${b}</text></g>`;
/** 图上一段 n 厘米长的尺子 */
function strip(n, t) { const x = 6 * 45, y = 13 * 45, c = x + n * 22.5; let g = ''; for (let i = 1; i < n; i++) g += `M${x + i * 45} ${y - 9}v18`; return `<rect x="${x}" y="${y - 9}" width="${n * 45}" height="18" fill="#ffc846" stroke="#14202f" stroke-width="3"/><path d="${g}" stroke="#14202f" stroke-width="3"/><path d="M${c} ${y - 14}V${y - 74}" stroke="#ffc846" stroke-width="4"/>${plate(c, y - 120, 400, `图上 ${n} 厘米`, `实地 ${t}`)}`; }
/** 把线段比例尺搬到图的下边，和刻度尺对齐 */
function baseline(c, t, a) { const w = c * 45; return `<path d="M0 790h${w}" stroke="rgba(8,16,32,.7)" stroke-width="26"/><path d="M0 790h${w}" stroke="#ffc846" stroke-width="16"/><path d="M${w} 806V640" stroke="#ffc846" stroke-width="4"/>${a > .95 ? `<g transform="translate(${Math.max(250, w)} 608)"><rect x="-236" y="-32" width="472" height="64" rx="12" fill="rgba(10,19,38,.88)"/><text font-size="34" font-weight="700" fill="#ffc846" text-anchor="middle" dominant-baseline="central">${t}</text></g>` : ''}`; }
/** 在当前图上框出下一级大比例尺地图能画下的范围 */
function frameNext(w) { const n = LEVELS.find((l) => l.w < w * .995); if (!n) return ''; const r = n.w / w, W = 1080 * r, H = 810 * r, o = clamp((.92 - r) / .2, 0, 1); return `<g opacity="${o.toFixed(2)}"><rect x="${540 - W / 2}" y="${405 - H / 2}" width="${W}" height="${H}" fill="rgba(255,200,70,.1)" stroke="#ffc846" stroke-width="6"/><text x="540" y="${405 - H / 2 - 20}" font-size="32" font-weight="700" fill="#ffc846" stroke="rgba(8,16,32,.85)" stroke-width="9" paint-order="stroke" text-anchor="middle">${ratio(n.w)} 的图只画这么大</text></g>`; }
