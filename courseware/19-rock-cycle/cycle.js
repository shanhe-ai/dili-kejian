// 岩石圈物质循环：四种东西、八条转化；方框箭头图（可以点箭头、拖方框）；立体剖面上的箭头
import { ctx, h, K, path3, overlay, clamp } from './common.js';
import { BOX } from './sim.js';
/** 四种作用。ink 用在白底图上，c 用在立体画面上 */
export const ACT = {
  cool: { n: '冷却、凝固', c: '#ffb04f', ink: '#b65c00', f: '内力作用' },
  outer: { n: '外力作用', c: '#5ccbff', ink: '#1668b8', f: '外力作用', more: '风化、侵蚀、搬运、沉积，再固结成岩' },
  meta: { n: '变质作用', c: '#c3b0ff', ink: '#6a45c2', f: '内力作用', more: '高温、高压' },
  melt: { n: '熔化', c: '#ff7a6b', ink: '#c42a1c', f: '内力作用', more: '重熔再生' },
};
/** 八条转化。a → b，act 是什么作用 */
export const TRIPS = [
  { id: 'mi', a: 'm', b: 'i', act: 'cool', say: '岩浆喷出地表或侵入岩石圈，<b>冷却、凝固</b>成岩浆岩' },
  { id: 'is', a: 'i', b: 's', act: 'outer', say: '岩浆岩经过<b>风化、侵蚀、搬运、沉积</b>，再<b>固结成岩</b>，变成沉积岩' },
  { id: 'it', a: 'i', b: 't', act: 'meta', say: '岩浆岩在<b>高温、高压</b>下变质，变成变质岩' },
  { id: 'im', a: 'i', b: 'm', act: 'melt', say: '岩浆岩到了地下深处，<b>熔化</b>成新的岩浆' },
  { id: 'st', a: 's', b: 't', act: 'meta', say: '沉积岩越埋越深，在<b>高温、高压</b>下变质，变成变质岩' },
  { id: 'sm', a: 's', b: 'm', act: 'melt', say: '沉积岩到了地下深处，<b>熔化</b>成新的岩浆' },
  { id: 'ts', a: 't', b: 's', act: 'outer', say: '变质岩<b>抬升</b>到地表，再经过<b>外力作用</b>，变成沉积岩' },
  { id: 'tm', a: 't', b: 'm', act: 'melt', say: '变质岩继续升温，<b>熔化</b>成新的岩浆' },
];
export const TRIP = Object.fromEntries(TRIPS.map((t) => [t.id, t]));

/** 立体剖面上每条转化怎么走（可以有两条路） */
export function route3(id) {
  const g = (x, d = .04) => [x, Math.max(ctx.block.height(x, BOX.z), -.02) + d], bed = (x) => [x, ctx.block.height(x, BOX.z) - .01], sea = (x) => [x, -.02];
  return {
    mi: [[[-.90, -.36], [-.925, -.05], [-.92, g(-.92)[1] + .05], [-.80, g(-.80)[1] + .04], [-.66, g(-.66)[1] + .01]], [[-.22, -.60], [-.20, -.42], [-.21, -.20]]],
    is: [[[-.17, .50], g(-.02, .06), g(.14, .05), g(.30), g(.45), [.62, .02], sea(.76), bed(.86)]],
    it: [[[-.10, -.26], [.02, -.36], [.06, -.49]]], im: [[[-.34, -.27], [-.45, -.42], [-.47, -.64]]],
    st: [[[.78, -.25], [.82, -.38], [.79, -.52]]], sm: [[[1.12, -.28], [1.18, -.48], [1.12, -.68]]],
    ts: [[[.22, -.46], [.30, -.22], g(.33, .02), g(.46, .05), [.64, .02], bed(.74)]], tm: [[[.42, -.47], [.47, -.58], [.42, -.69]]],
  }[id];
}
/** 在模型上画一条转化的箭头。progress(0–1) */
export function arrow3(id, o = {}) { const c = ACT[TRIP[id].act].c, ps = route3(id).slice(0, o.one ? 1 : 2).map((p) => path3(p, { color: c, ...o })); return { progress(t) { ps.forEach((p) => p.progress(t)); return this; }, alpha(a) { ps.forEach((p) => p.alpha(a)); return this; }, show(v) { ps.forEach((p) => p.show(v)); return this; }, at: (t) => ps[0].at(t), paths: ps }; }

// ---------- 方框箭头图 ----------
const INK = '#1c2b40';
/**
 * nodes：[{ id, x, y, w, h, name, c, subs }]，x、y 是中心。edges：[{ id, a, b, text, c, off, bend, lt, dash }]
 *   off 平行错开多少，bend 弯多少，lt 文字放在 0–1 的哪里；a === b 画成绕一圈回到自己
 * 返回 { el, draw(), lit(箭头编号数组或 null, 方框编号数组), ... }
 */
export function chart({ w = 1260, h: H = 912, nodes, edges, onEdge, onNode, drag = false, cls = '', size = 34, place = (el) => overlay(el) }) {
  const el = h('div.paper.chart', { class: `${cls} ${drag ? '' : 'still'}` }), N = () => Object.fromEntries(o.nodes.map((n) => [n.id, n])); let lit = null, litN = null, down = null;
  function geo(e, M) {
    const A = M[e.a], B = M[e.b];
    if (e.a === e.b) { const s = e.side || 1, x = A.x + s * A.w / 2, y = A.y; return { d: `M${x + s * 8} ${y - 26}C${x + s * 84} ${y - 74} ${x + s * 84} ${y + 74} ${x + s * 14} ${y + 26}`, l: [x + s * 92, y + (e.ly || 0)], tip: [x + s * 10, y + 24], dir: [-s * .9, -.45] }; }
    let dx = B.x - A.x, dy = B.y - A.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; const nx = -dy, ny = dx, off = e.off || 0, bend = e.bend || 0, mx = (A.x + B.x) / 2 + nx * (off + bend), my = (A.y + B.y) / 2 + ny * (off + bend);
    const ray = (n, tx, ty) => { const cx = n.x + nx * clamp(off, -n.w * .4, n.w * .4), cy = n.y + ny * clamp(off, -n.h * .4, n.h * .4); const vx = tx - cx, vy = ty - cy, l = Math.hypot(vx, vy) || 1, ux = vx / l, uy = vy / l; let k = 1e9; for (const [p, c0, half, u] of [[cx, n.x, n.w / 2 + 8, ux], [cy, n.y, n.h / 2 + (n.badge && uy > 0 ? 46 : 8), uy]]) { if (Math.abs(u) > 1e-6) { const q = ((u > 0 ? c0 + half : c0 - half) - p) / u; if (q > 0 && q < k) k = q; } } return [cx + ux * k, cy + uy * k]; };
    const s = ray(A, mx, my), t = ray(B, mx, my), q = [2 * mx - (s[0] + t[0]) / 2, 2 * my - (s[1] + t[1]) / 2], c = bend ? q : [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2], u = e.lt === undefined ? .5 : e.lt, v = 1 - u, l = [v * v * s[0] + 2 * u * v * c[0] + u * u * t[0], v * v * s[1] + 2 * u * v * c[1] + u * u * t[1]]; let vx = t[0] - c[0], vy = t[1] - c[1]; const m = Math.hypot(vx, vy) || 1;
    return { d: `M${s[0].toFixed(1)} ${s[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${(t[0] - vx / m * 16).toFixed(1)} ${(t[1] - vy / m * 16).toFixed(1)}`, l, tip: t, dir: [vx / m, vy / m] };
  }
  const o = {
    el, nodes, edges,
    draw() {
      const M = N(), P = [], T = []; for (const e of o.edges) { if (!M[e.a] || !M[e.b]) continue; const g = geo(e, M), c = e.c || INK, on = lit && lit.includes(e.id), f = lit && !on ? ' class="fade"' : '', wd = on ? 13 : 7, [tx, ty] = g.tip, [ux, uy] = g.dir, z = on ? 34 : 26, hw = on ? 19 : 14;
        P.push(`<g data-e="${e.id}"${f}><path d="${g.d}" fill="none" stroke="transparent" stroke-width="66"/><path d="${g.d}" fill="none" stroke="${c}" stroke-width="${wd}" stroke-linecap="butt"${e.dash ? ' stroke-dasharray="18 12"' : ''}/><path d="M${tx} ${ty}L${tx - ux * z - uy * hw} ${ty - uy * z + ux * hw}L${tx - ux * z + uy * hw} ${ty - uy * z - ux * hw}z" fill="${c}"/></g>`);
        if (e.text) { const ls = String(e.text).split('\n'), s = e.size || size - 4, ww = Math.max(...ls.map((t) => [...t].length)) * s + 18, hh = ls.length * s * 1.22 + 8, round = ls[0].length === 1 && '①②③④⑤⑥⑦⑧⑨'.includes(ls[0]); T.push(`<g data-e="${e.id}"${f}>${round ? `<circle cx="${g.l[0]}" cy="${g.l[1]}" r="${s * .72}" fill="${on ? c : '#fff'}" stroke="${c}" stroke-width="4"/>` : `<rect x="${g.l[0] - ww / 2}" y="${g.l[1] - hh / 2}" width="${ww}" height="${hh}" rx="10" fill="${on ? c : '#f7f9fc'}"/>`}${ls.map((t, i) => `<text x="${g.l[0]}" y="${g.l[1] + (i - (ls.length - 1) / 2) * s * 1.22 + s * .35}" font-size="${round ? s * .95 : s}" font-weight="700" text-anchor="middle" fill="${on ? '#fff' : c}">${round ? '①②③④⑤⑥⑦⑧⑨'.indexOf(t) + 1 : t}</text>`).join('')}</g>`); } }
      const B = o.nodes.map((n) => { const on = litN && litN.includes(n.id), f = litN && !on ? ' fade2' : '', x = n.x - n.w / 2, y = n.y - n.h / 2, s = n.size || size + 8; return `<g class="nd${f}" data-n="${n.id}">${on ? `<rect x="${x - 11}" y="${y - 11}" width="${n.w + 22}" height="${n.h + 22}" rx="24" fill="none" stroke="#ffb300" stroke-width="10"/>` : ''}<rect x="${x}" y="${y}" width="${n.w}" height="${n.h}" rx="16" fill="${n.c || '#fff'}" stroke="${INK}" stroke-width="4"/><text x="${n.x}" y="${n.subs ? y + s * 1.2 : n.y + s * .36}" font-size="${s}" font-weight="700" text-anchor="middle" fill="${INK}">${n.name}</text>${n.subs ? n.subs.map((t, i) => { const bw = (n.w - 20 * (n.subs.length + 1)) / n.subs.length, bx = x + 20 + i * (bw + 20), by = y + s * 1.6; return `<rect x="${bx}" y="${by}" width="${bw}" height="${n.h - s * 1.6 - 14}" rx="10" fill="#fff" stroke="${INK}" stroke-width="3"/><text x="${bx + bw / 2}" y="${by + (n.h - s * 1.6 - 14) / 2 + s * .30}" font-size="${s * .82}" font-weight="600" text-anchor="middle" fill="${INK}">${t}</text>`; }).join('') : ''}${n.badge ? `<g><rect x="${n.x - n.badge.length * 13.5 - 12}" y="${y + n.h - 8}" width="${n.badge.length * 27 + 24}" height="46" rx="23" fill="${INK}"/><text x="${n.x}" y="${y + n.h + 26}" font-size="28" font-weight="700" text-anchor="middle" fill="#ffd35c">${n.badge}</text></g>` : ''}</g>`; }).join('');
      el.innerHTML = `<svg viewBox="0 0 ${w} ${H}">${o.under || ''}${P.join('')}${B}${T.join('')}${o.over || ''}</svg>`; return o;
    },
    lit(a, b) { lit = a && a.length ? a : null; litN = b && b.length ? b : null; return o.draw(); },
    node: (id) => o.nodes.find((n) => n.id === id), edge: (id) => o.edges.find((e) => e.id === id),
  };
  const pt = (e) => { const r = el.querySelector('svg').getBoundingClientRect(), k = Math.min(r.width / w, r.height / H); return [(e.clientX - r.left - (r.width - w * k) / 2) / k, (e.clientY - r.top - (r.height - H * k) / 2) / k]; };
  el.addEventListener('pointerdown', (e) => { if (down) return; const t = e.target.closest('[data-e],[data-n]'), [x, y] = pt(e); if (!t) return; const n = t.dataset.n && o.node(t.dataset.n); down = { id: e.pointerId, e: t.dataset.e, n, x, y, ox: n ? n.x - x : 0, oy: n ? n.y - y : 0, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!down || down.id !== e.pointerId) return; const [x, y] = pt(e); if (Math.hypot(x - down.x, y - down.y) > 12) down.moved = true; if (drag && down.n && down.moved) { const n = down.n; n.x = clamp(x + down.ox, n.w / 2 + 12, w - n.w / 2 - 12); n.y = clamp(y + down.oy, n.h / 2 + 12, H - n.h / 2 - (n.badge ? 54 : 12)); o.draw(); } });
  const up = (e) => { if (!down || down.id !== e.pointerId) return; const d = down; down = null; if (e.type === 'pointercancel' || d.moved) return; if (d.n && onNode) onNode(d.n.id); else if (d.e && onEdge) onEdge(d.e); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); place(el); return o.draw();
}
/** 四个方框放在四个角上的标准画法 */
export const nodes4 = (w, H, { bw = 220, bh = 100, mx = 190, my = 110, names = {}, pos = { i: [0, 0], s: [1, 0], t: [1, 1], m: [0, 1] }, plain = false } = {}) => ['m', 'i', 's', 't'].map((id) => ({ id, x: pos[id][0] ? w - mx : mx, y: pos[id][1] ? H - my : my, w: bw, h: bh, name: names[id] || K[id].name, c: plain ? '#fff' : PALE[id] }));
export const PALE = { m: '#ffb79c', i: '#f2c3cb', s: '#f5dca4', t: '#bdd3ee', d: '#fbf0cf' };
/** 八条箭头的标准排法：来回的两条平行错开，对角线的文字放在靠起点的一侧 */
export const edges8 = (text = (t) => ACT[t.act].n, { off = 34, col = (t) => ACT[t.act].ink } = {}) => TRIPS.map((t) => ({ id: t.id, a: t.a, b: t.b, c: col(t), text: text(t), ...({ mi: { off, lt: .34 }, im: { off, lt: .34 }, st: { off, lt: .34 }, ts: { off, lt: .34 }, it: { lt: .27 }, sm: { lt: .27 } }[t.id]) }));
/** 数一数进出的箭头 */
export function degree(edges, id) { return { in: edges.filter((e) => e.b === id && e.a !== id).length, out: edges.filter((e) => e.a === id && e.b !== id).length }; }
