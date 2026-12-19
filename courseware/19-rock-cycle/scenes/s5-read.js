// 读岩石圈物质循环图：一步一步亮出依据，再给结论
import { begin, ctx, paperOnly, tag, say, h, timeline, TL, K } from '../common.js';
import { button, player, segmented, toggle, grid } from '../../../shared/shell/ui.js';
import { TRIPS, TRIP, ACT, arrow3, chart, nodes4, edges8, degree, PALE } from '../cycle.js';
import { BOX } from '../sim.js';

const Z = BOX.z, CN = '甲乙丙丁戊', GREY = '#33445c', into = (E, id) => E.filter((e) => e.b === id && e.a !== id).map((e) => e.id), from = (E, id) => E.filter((e) => e.a === id && e.b !== id).map((e) => e.id);
const act = (e) => ACT[e.act || (TRIP[e.id] && TRIP[e.id].act)];
/**
 * 带着读图的演示。def：{ nodes, edges, letters: { 编号: '甲' }, stages: [{ name, dur, say, each, lit, nodes, reveal, show }] }
 *   each：这一段依次数哪几个方框的箭头；lit、nodes：亮起哪些箭头和方框；reveal：这一段得出谁的名字；show：亮出哪些箭头的作用
 */
function reader(def, out) {
  const C = chart({ nodes: def.nodes.map((n) => ({ ...n, c: '#fff', full: n.name, name: def.letters[n.id] })), edges: def.edges.map((e) => ({ ...e, c: GREY, full: e.text, text: '' })), w: 1260, h: 750, size: 34 }); let key = '';
  const T = timeline(def.stages.map((s, i) => ({ name: s.name, dur: s.dur || 4, color: s.color || ['#9fb6d8', '#ff9a73', '#dc8f9d', '#e8bd62', '#7fa6d6', '#ffd35c'][i % 6] })), { on: (t, i, k) => {
    const s = def.stages[i], j = s.each ? Math.min(s.each.length - 1, Math.floor(k * s.each.length)) : 0, q = `${i}/${j}`; if (q === key) return; key = q;
    const named = new Set(), shown = new Set(), counted = new Set(); def.stages.forEach((a, n) => { if (n > i) return; (a.reveal || []).forEach((x) => named.add(x)); (a.show || []).forEach((x) => shown.add(x)); (a.each || []).forEach((x, m) => { if (n < i || m <= j) counted.add(x); }); });
    for (const n of C.nodes) { const on = named.has(n.id), g = degree(C.edges, n.id); n.name = on ? n.full : def.letters[n.id]; n.c = on ? PALE[n.id] : '#fff'; n.badge = counted.has(n.id) ? `${g.in}进${g.out}出` : ''; }
    for (const e of C.edges) { const on = shown.has(e.id); e.text = on ? e.full : ''; e.c = on ? act(e).ink : GREY; }
    const id = s.each && s.each[j]; if (id) { C.lit([...into(C.edges, id), ...from(C.edges, id)], [id]); const g = degree(C.edges, id); out.say(`<b>${def.letters[id]}</b>：${g.in}个箭头指向它，${g.out}个箭头从它出发`); } else { C.lit(s.lit, s.nodes); out.say(s.say); }
  } });
  return { remove() { C.el.remove(); T.pause(); T.el.remove(); } };
}
/** 四个方框放在四个角，转一转就是一种新画法 */
const CORNER = [{ m: [0, 0], i: [1, 0], s: [1, 1], t: [0, 1] }, { i: [0, 1], m: [1, 1], t: [1, 0], s: [0, 0] }, { s: [0, 1], i: [0, 0], m: [1, 0], t: [1, 1] }];
const lettersOf = (pos) => { const o = [[0, 0], [1, 0], [1, 1], [0, 1]]; return Object.fromEntries(Object.keys(pos).map((k) => [k, CN[o.findIndex((c) => c[0] === pos[k][0] && c[1] === pos[k][1])]])); };
const four = (pos) => ({ nodes: nodes4(1260, 750, { bw: 230, bh: 100, mx: 210, my: 110, pos }), edges: edges8(), letters: lettersOf(pos) });
const basic = (n) => { const d = four(CORNER[n]), L = d.letters; return { ...d, stages: [
  { name: '数箭头', dur: 10, each: ['m', 'i', 's', 't'].sort((a, b) => CN.indexOf(L[a]) - CN.indexOf(L[b])) },
  { name: '找岩浆', dur: 5, say: `<b>${L.m}：三进一出</b><br>三类岩石都能熔化成岩浆，所以它是<b>岩浆</b>`, lit: ['im', 'sm', 'tm', 'mi'], nodes: ['m'], reveal: ['m'] },
  { name: '找岩浆岩', dur: 5, say: `<b>${L.i}：一进三出</b><br>岩浆只指向它，所以它是<b>岩浆岩</b>`, lit: ['mi'], nodes: ['m', 'i'], reveal: ['i'], show: ['mi'] },
  { name: '找沉积岩', dur: 6, say: `<b>${L.s}</b>：指向它的都是<b>外力作用</b>，它是<b>沉积岩</b>`, lit: ['is', 'ts'], nodes: ['s'], reveal: ['s'], show: ['is', 'ts'] },
  { name: '找变质岩', dur: 6, say: `<b>${L.t}</b>：指向它的都是<b>变质作用</b>，它是<b>变质岩</b>`, lit: ['it', 'st'], nodes: ['t'], reveal: ['t'], show: ['it', 'st'] },
  { name: '全图', dur: 3, say: '四个方框都认出来了，剩下三条指向岩浆的箭头是<b>熔化</b>', show: ['im', 'sm', 'tm'] }] }; };
const N5 = (id, x, y, w = 220, hh = 96) => ({ id, x, y, w, h: hh, name: K[id].name });
const E5 = (id, a, b, act_, text, x = {}) => ({ id, a, b, act: act_, text: text || ACT[act_].n, ...x });
const FORMS = {
  sed: () => ({ letters: { m: '甲', i: '乙', d: '丙', s: '丁', t: '戊' }, nodes: [N5('m', 200, 610), N5('i', 200, 130), N5('d', 640, 130), N5('s', 1060, 130), N5('t', 1060, 610)],
    edges: [E5('mi', 'm', 'i', 'cool', '', { off: 36, lt: .34 }), E5('im', 'i', 'm', 'melt', '', { off: 36, lt: .34 }), E5('id', 'i', 'd', 'outer', '外力'), E5('ds', 'd', 's', 'outer', '固结', { size: 28 }), E5('td', 't', 'd', 'outer', '外力', { lt: .34 }), E5('sd', 's', 'd', 'outer', '', { bend: 110, text: '' }), E5('st', 's', 't', 'meta'), E5('it', 'i', 't', 'meta', '', { lt: .28 }), E5('tm', 't', 'm', 'melt'), E5('sm', 's', 'm', 'melt', '', { lt: .70 })],
    stages: [{ name: '找“一出”', dur: 8, each: ['m', 'd'] },
      { name: '分清这两个', dur: 7, say: '甲、丙都是三进一出。再看作用：指向<b>丙</b>的都是<b>外力作用</b>，它是<b>沉积物</b>', lit: ['id', 'td', 'sd'], nodes: ['d'], reveal: ['d'], show: ['id', 'td', 'sd'] },
      { name: '沉积岩', dur: 5, say: '沉积物<b>只指向沉积岩</b>：压实、固结', lit: ['ds'], nodes: ['d', 's'], reveal: ['s'], show: ['ds'] },
      { name: '岩浆和岩浆岩', dur: 6, say: '另一个三进一出的是<b>岩浆</b>，它只指向<b>岩浆岩</b>', lit: ['mi', 'im', 'sm', 'tm'], nodes: ['m', 'i'], reveal: ['m', 'i'], show: ['mi', 'im', 'sm', 'tm'] },
      { name: '变质岩', dur: 5, say: '指向它的都是变质作用，它是<b>变质岩</b>', lit: ['st', 'it'], nodes: ['t'], reveal: ['t'], show: ['st', 'it'] }] }),
  ring: () => { const R = [[630, 100], [1030, 375], [630, 640], [230, 375]], id = ['s', 't', 'm', 'i'], d = { letters: { s: '甲', t: '乙', m: '丙', i: '丁' }, nodes: id.map((k, n) => N5(k, ...R[n])), edges: [E5('is', 'i', 's', 'outer', '', { bend: -60 }), E5('st', 's', 't', 'meta', '', { bend: -60, off: -16 }), E5('ts', 't', 's', 'outer', '', { off: -30, bend: -10, lt: .56 }), E5('tm', 't', 'm', 'melt', '', { bend: -60 }), E5('mi', 'm', 'i', 'cool', '', { bend: -60, off: -16 }), E5('im', 'i', 'm', 'melt', '', { off: -30, bend: -10, lt: .44 }), E5('it', 'i', 't', 'meta', '', { lt: .30 }), E5('sm', 's', 'm', 'melt', '', { lt: .30 })] };
    return { ...d, stages: [{ name: '数箭头', dur: 9, each: ['s', 't', 'm', 'i'] }, { name: '岩浆', dur: 5, say: '形状变了，方法不变：<b>三进一出</b>是<b>岩浆</b>', lit: ['im', 'sm', 'tm', 'mi'], nodes: ['m'], reveal: ['m'] }, { name: '岩浆岩', dur: 5, say: '岩浆<b>只指向岩浆岩</b>，它一进三出', lit: ['mi'], nodes: ['i'], reveal: ['i'], show: ['mi'] }, { name: '沉积岩', dur: 5, say: '外力作用指向的是<b>沉积岩</b>', lit: ['is', 'ts'], nodes: ['s'], reveal: ['s'], show: ['is', 'ts'] }, { name: '变质岩', dur: 5, say: '变质作用指向的是<b>变质岩</b>', lit: ['it', 'st'], nodes: ['t'], reveal: ['t'], show: ['it', 'st', 'im', 'sm', 'tm'] }] }; },
  part: () => ({ letters: { i: '甲', s: '乙', t: '丙', m: '丁' }, nodes: nodes4(1260, 750, { bw: 230, bh: 100, mx: 210, my: 110 }), edges: edges8().filter((e) => ['mi', 'is', 'st', 'tm', 'it'].includes(e.id)).map((e) => ({ ...e, off: 0, lt: .5 })),
    stages: [{ name: '数箭头', dur: 9, each: ['i', 's', 't', 'm'] }, { name: '改看作用', dur: 5, say: '箭头没有画全，<b>数个数分不出来</b>，要看每条箭头表示什么作用', show: ['mi', 'is', 'st', 'tm', 'it'] }, { name: '外力作用', dur: 5, say: '<b>外力作用</b>指向的是<b>沉积岩</b>', lit: ['is'], nodes: ['s'], reveal: ['s'] }, { name: '变质作用', dur: 5, say: '<b>变质作用</b>指向的是<b>变质岩</b>', lit: ['st', 'it'], nodes: ['t'], reveal: ['t'] }, { name: '熔化和冷却', dur: 6, say: '<b>熔化</b>指向<b>岩浆</b>，<b>冷却、凝固</b>指向<b>岩浆岩</b>', lit: ['tm', 'mi'], nodes: ['m', 'i'], reveal: ['m', 'i'] }] }),
};

export default {
  title: '读岩石圈物质循环图', card: '读岩石圈<br>物质循环图', question: '数箭头、看作用，一步步认出图上的每一个方框',
  steps: [
    { title: '数箭头，看作用，\n认出四个方框', text: '<p>方框只写了甲、乙、丙、丁。跟着演示，一步一步找出依据。</p>', enter() {
      begin(undefined, { sign: '', bottom: TL }); ctx.block.show(false); const out = say(); let n = 0, r = reader(basic(0), out); ctx.shell.controls(out, button('换一种位置', () => { n = (n + 1) % 3; r.remove(); r = reader(basic(n), out); })); return paperOnly();
    } },
    { title: '画法变了，\n读图的方法不变', text: '', enter() {
      begin(undefined, { sign: '', bottom: TL }); ctx.block.show(false); const out = say(); let r = reader(FORMS.sed(), out); ctx.shell.controls(segmented([['sed', '有沉积物'], ['ring', '排成一圈'], ['part', '没画全']], 'sed', (k) => { r.remove(); r = reader(FORMS[k](), out); }), out); return paperOnly();
    } },
    { title: '景观剖面图上，\n每条箭头的作用', text: '<p>点一个序号，看这条箭头表示什么。</p>', enter() {
      begin({ lat: 13, lon: -83, roll: 0, fit: 1.12, offX: 0, offY: 1 }, { flat: { fit: 1.22, offY: -6 } }); const { block, stage } = ctx, out = say(); block.world({ bur: .3 }); const A = TRIPS.map((t) => arrow3(t.id, { one: true })), U = [.62, .40, .5, .5, .5, .5, .36, .5]; let cur = 0, auto = true, w = 0; const nums = [];
      TRIPS.forEach((t, i) => { const l = tag(String(i + 1), () => { const p = A[i].at(U[i]); return [p.x, p.y, p.z + .02]; }, { cls: 'num', color: ACT[t.act].c }); l.i = i; l.place = false; nums.push(l); });
      const pick = (i) => { cur = i; w = 0; const t = TRIPS[i]; A.forEach((a, k) => a.progress(1).alpha(k === i ? 1 : .30)); nums.forEach((l, k) => { l.el.style.opacity = k === i ? 1 : .55; }); bs.forEach((b, k) => b.classList.toggle('on', k === i)); out.say(`<b>${i + 1}</b>　${K[t.a].name} → ${K[t.b].name}<br><span style="color:${ACT[t.act].c}"><b style="color:inherit">${ACT[t.act].n}</b>${ACT[t.act].more ? `：${ACT[t.act].more}` : ''}</span>`); stage.tween('go', 1.6, (u) => A[i].progress(u)); };
      const bs = TRIPS.map((t, i) => { const b = button(String(i + 1), () => { stop(); pick(i); }, { cls: 'tint' }); b.style.setProperty('--c', ACT[t.act].c); return b; }), stop = () => { auto = false; bt.put(false); }, bt = player('依次演示', true, (v) => { auto = v; if (v) pick((cur + 1) % 8); });
      stage.tick((dt) => { if (auto && (w += dt) > 4.5) pick((cur + 1) % 8); });
      stage.onTap((ll, x, y) => { let b = -1, bd = 7 * stage.size.rem; nums.forEach((l, i) => { if (!l.xy) return; const d = Math.hypot(l.xy.x - x, l.xy.y - y); if (d < bd) { bd = d; b = i; } }); if (b >= 0) { stop(); pick(b); } });
      const g = grid(4, ...bs); g.classList.add('nums'); ctx.shell.controls(out, g, toggle('岩石名称', true, (v) => { names = v; rock.forEach((l) => l.sync()); }), bt); let names = true; const rock = [['i', -.21, .12], ['s', .48, -.16], ['t', .22, -.555], ['m', -.62, -.685]].map(([k, x, y]) => tag(K[k].name, [x, y, Z], { color: K[k].c, on: () => names })); pick(0);
    } },
    { title: '拖动方框，\n箭头的进出不变', text: '<p>怎样摆，进出的箭头数都一样。点一个方框，看它的进和出。</p>', enter() {
      begin(undefined, { sign: '' }); ctx.block.show(false); const { stage } = ctx, out = h('div'); let name = true, work = true, sel = null;
      const RULE = [['m', '三进一出'], ['i', '一进三出'], ['s', '两进两出，外力作用指向它'], ['t', '两进两出，变质作用指向它']], C = chart({ drag: true, nodes: nodes4(1260, 912, { bw: 230, bh: 100, mx: 210, my: 130 }), edges: edges8(), onNode: (id) => { sel = sel === id ? null : id; upd(); }, onEdge: (id) => { sel = null; upd(); C.lit([id], [TRIP[id].a, TRIP[id].b]); } });
      const upd = () => { C.nodes.forEach((n) => { const g = degree(C.edges, n.id); n.name = name ? K[n.id].name : { m: '甲', i: '乙', s: '丙', t: '丁' }[n.id]; n.badge = `${g.in}进${g.out}出`; }); C.edges.forEach((e) => { e.text = work ? ACT[TRIP[e.id].act].n : ''; e.c = work ? ACT[TRIP[e.id].act].ink : GREY; }); C.lit(sel ? [...into(C.edges, sel), ...from(C.edges, sel)] : null, sel ? [sel] : null); out.innerHTML = `<div class="steps">${RULE.map(([k, t]) => `<div class="${sel === k || !sel ? 'on' : ''}" style="--c:${K[k].c}"><b>${K[k].name}</b>：${t}</div>`).join('')}</div>`; };
      const SHAPE = [[[210, 780], [210, 130], [1050, 130], [1050, 780]], [[630, 780], [210, 450], [630, 130], [1050, 450]], [[1050, 130], [1050, 780], [210, 780], [210, 130]]]; let k = 0;
      const move = () => { k = (k + 1) % 3; const a = C.nodes.map((n) => [n.x, n.y]); stage.tween('shape', 1, (t) => { C.nodes.forEach((n, i) => { n.x = a[i][0] + (SHAPE[k][i][0] - a[i][0]) * t; n.y = a[i][1] + (SHAPE[k][i][1] - a[i][1]) * t; }); C.draw(); }); };
      ctx.shell.controls(out, grid(2, toggle('方框名称', true, (v) => { name = v; upd(); }), toggle('箭头的作用', true, (v) => { work = v; upd(); })), button('换一种摆法', move)); upd(); return paperOnly();
    } },
  ],
};
