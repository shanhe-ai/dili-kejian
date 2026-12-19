import { h, button, segmented, slider, readout } from '../../../shared/shell/ui.js';
import { ctx, note, num, after, playback } from '../common.js';
import { M, K, LOOK, prepareMountain, enterMountain, leaveMountain, lineColor, sheet, sideText } from '../mountain.js';

const HOME = { az: -24, el: 36, fit: .92, offY: 1 }, TOP = { az: 0, el: 90, fit: .84, fov: 4 };
const LEVELS = Array.from({ length: 13 }, (_, i) => 1500 + i * 100);
const heat = (l) => { const t = (l - 1500) / 1200, a = [246, 214, 150], b = [255, 118, 64]; return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const NOTE = '真实地形，高程略作平滑';

/** 每层等高线各是一个物体 */
function rings(width = 4.5) { return LEVELS.map((l) => M.view.contourLayer(l, { color: heat(l), width: l % 500 ? width : width * 1.6 })); }
/** 每条线上挑一个朝向镜头（偏南）的点写数字 */
function ringLabels(list = LEVELS) {
  return list.map((l, i) => { const c = M.field.contour(l, { tol: 5 }).sort((a, b) => b.len - a.len)[0].pts, aim = [1500 + i * 130, 4600]; let best = c[0], m = 1e9; for (const p of c) { const d = Math.hypot(p[0] - aim[0], (p[1] - aim[1]) * .6); if (d < m && p[0] > 250 && p[0] < 4350 && p[1] < 4480) { m = d; best = p; } } return M.view.label({ text: String(l), cls: 'elev', x: best[0], y: best[1], e: l, dy: .03, through: true }); });
}

export default {
  title: '等高线的由来', card: '等高线<br>的由来', question: '让水面一层层上涨，看等高线怎样画出来。',
  prepare: () => prepareMountain().then(points),
  cover() { const { view } = M; enterMountain(); lineColor('#fff3d6'); view.look({ ...LOOK.photo, line: .55 }, 0); Object.assign(view.rig, { az: -40, el: 30, fit: 1.12, offX: 8, offY: 2 }); view.tick((dt) => { view.rig.az += dt * 4; }); },
  enter() { enterMountain(); lineColor('#fff3d6'); }, leave: leaveMountain,
  flat: (step) => {
    const P = ([x, y], t, c = '#d8362f', dx = 20) => `<circle cx="${x * K}" cy="${y * K}" r="11" fill="${c}" stroke="#fff" stroke-width="4"/><text x="${x * K + dx}" y="${y * K - 18}" font-size="38" font-weight="700" fill="${c}" stroke="#fbfaf4" stroke-width="9" paint-order="stroke">${t}</text>`;
    if (step === 5) return sheet('等高线地形图', { extra: P(QA, '甲') + P(QB, '乙', '#1f78c1'), side: sideText([`甲地海拔 ${num(QA[2])} 米`, [`乙地海拔 ${num(QB[2])} 米`, { gap: 76 }], '相对高度', [`${num(Math.abs(QA[2] - QB[2]))} 米`, { w: 700, size: 40 }]]) });
    return sheet('等高线地形图', { side: sideText(['海拔相同的各点', ['连成的线，叫', {}], ['等高线。', { w: 700, gap: 76 }], '线上的数字是海拔，', '单位是米。', ['▲ 山峰', { gap: 44 }]]) });
  },
  steps: [
    {
      title: '从正上方往下看，\n山的高低\n被压平了', text: '<p>这是一座真实的山。平面的地图，是从正上方往下看的，很难看出哪里高、哪里低。</p><p>要在平面上画出高低，就要用<b>等高线</b>。</p>',
      enter() {
        M.view.look(LOOK.photo); M.view.home(HOME); const seg = segmented([['a', '侧看'], ['b', '俯视']], 'a', (v) => { stop(); M.view.home(v === 'a' ? HOME : TOP, 2.2); }), stop = after(2.6, () => { seg.put('b'); M.view.home(TOP, 3); }); ctx.shell.controls(seg, h('p.tip', null, '手指拖动，可以换个方向看。')); note(NOTE);
      },
    },
    {
      title: '海拔和相对高度', text: '<p><b>海拔</b>：地面某点高出海平面的垂直距离。</p><p><b>相对高度</b>：某点高出另一点的垂直距离。</p>',
      enter() {
        const { view, field } = M, { shell } = ctx;
        view.look({ ...LOOK.photo, base: 0, floor: 0 }); view.home({ az: 0, el: 13, fit: .74, ty: .56, offX: -2, offY: 0 });
        const sea = new view.THREE.Mesh(new view.THREE.PlaneGeometry(2.9, 2.7), new view.THREE.MeshBasicMaterial({ color: 0x2f86c4, transparent: true, opacity: .55, side: 2, depthWrite: false })); sea.rotation.x = -Math.PI / 2; sea.position.y = -.004; sea.renderOrder = -1; view.add(sea);
        view.label({ text: '海平面 0 米', cls: 'strong', color: '#9fd8ff', at: (v) => v.set(-1.1, .05, 1.2), through: true });
        const P = { a: { x: 2665, y: 2800 }, b: { x: 3760, y: 2800 } }, C = { a: '#ffc846', b: '#5ccbff' };
        const R = { a: readout('甲地海拔', '', { unit: '米', color: C.a }), b: readout('乙地海拔', '', { unit: '米', color: C.b }), d: readout('甲、乙两地的相对高度', '', { unit: '米' }) };
        const L = {}, T = {}; for (const k of ['a', 'b']) { L[k] = view.line([[0, 0, 0], [0, 0, 1]], { color: C[k], width: 7, through: .9 }); T[k] = view.label({ html: `<b>${k === 'a' ? '甲' : '乙'}</b>`, cls: 'mark', color: C[k], x: 0, y: 0, through: true }); }
        const lev = view.line([[0, 0, 0], [0, 0, 1]], { color: '#ffffff', width: 4, dashed: true, through: .9 }), gap = view.line([[0, 0, 0], [0, 0, 1]], { color: '#ff7a5c', width: 10, through: 1 }), gl = view.label({ text: '', cls: 'tag', color: '#ff7a5c', textColor: '#2c0c04', x: 0, y: 0, through: true });
        const put = () => {
          const ha = field.at(P.a.x, P.a.y), hb = field.at(P.b.x, P.b.y), w = P.a.x < P.b.x ? [P.a, P.b] : [P.b, P.a]; view.setCut([w[0].x, w[0].y], [w[1].x + .5, w[1].y]);
          for (const [k, v] of [['a', ha], ['b', hb]]) { L[k].set([[P[k].x, P[k].y, 0], [P[k].x, P[k].y, v]]); T[k].move(P[k].x, P[k].y, v); R[k].set(num(v)); }
          const [lo, hi] = ha < hb ? [P.a, P.b] : [P.b, P.a], l = Math.min(ha, hb), u = Math.max(ha, hb), gx = hi.x + (hi.x > lo.x ? 110 : -110); lev.set([[lo.x, lo.y, l], [gx, hi.y, l]]); gap.set([[gx, hi.y, l], [gx, hi.y, u]]); gl.move(gx + (hi.x > lo.x ? 330 : -330), hi.y, (l + u) / 2); gl.set(`${num(Math.round(u) - Math.round(l))} 米`); gl.show(u - l > 60); R.d.set(num(Math.abs(Math.round(ha) - Math.round(hb))));
        };
        for (const k of ['a', 'b']) view.grab({ reach: 9, xy: () => T[k].xy && { x: T[k].xy.x, y: T[k].xy.y - 6 * view.size.rem }, move(x, y) { // 在剖面上左右拖动：沿剖切线取位置
          const o = k === 'a' ? P.b : P.a, p0 = view.project(view.world(0, P[k].y, field.at(P[k].x, P[k].y))), p1 = view.project(view.world(4600, P[k].y, field.at(P[k].x, P[k].y))); let nx = Math.min(4350, Math.max(250, (x - p0.x) / (p1.x - p0.x) * 4600)); if (Math.abs(nx - o.x) < 260) return; P[k].x = nx; put();
        } });
        view.rig.drag = false; put(); shell.controls(h('div.pairs', null, R.a, R.b), R.d, h('p.tip', null, '左右拖动甲、乙，看读数怎样变。')); note(NOTE);
      },
    },
    {
      title: '水边线上\n处处一样高', text: '<p>设想山谷里涨水，水面淹到山腰，和山体相交，留下一条水边线。</p><p>水面是平的，所以水边线上各点海拔相同。这条线就是<b>等高线</b>。</p>',
      enter() {
        const { view, field } = M, c = field.contour(2100).sort((a, b) => b.len - a.len)[0].pts, marks = [.1, .34, .62, .86].map((t) => { const p = c[Math.floor(t * (c.length - 1))], L = view.label({ text: '2100 米', cls: 'dot strong', color: '#ffc846', x: p[0], y: p[1], e: 2100, shown: false }); L.el.style.color = '#fff'; return L; });
        const spot = view.label({ text: '', cls: 'dot strong', color: '#5ccbff', x: 0, y: 0, shown: false, through: true }); spot.el.style.color = '#fff';
        const run = (wait) => { marks.forEach((l) => l.show(false)); spot.show(false); view.look({ mark: 0, level: 1450 }, .5); view.tween('wet', .4, () => view.look({ water: 1 }, .6), { delay: wait }); view.tween('rise', 3.2, (t) => { view.uniforms.uLevel.value = 1450 + 650 * t; }, { delay: wait + .3, done() { view.look({ mark: 1, markAt: 2100 }, .8); marks.forEach((l) => l.show(true)); } }); };
        view.look({ ...LOOK.photo, level: 1450 }, .7); view.home({ ...HOME, el: 40 }); run(.8); view.onTap((q) => { if (!q || view.uniforms.uLevel.value < 2099) return; const wet = q.h < 2100; spot.move(q.x, q.y, wet ? 2100 : undefined).set(wet ? '水面 2\u00a0100 米' : `${num(q.h)} 米`).show(true); });
        ctx.shell.controls(h('p.tip', null, '点水面或山坡，读出那里的海拔。'), button('再涨一次水', () => run(.4), { kind: 'primary', icon: 'play' })); note('水面是假想的');
      },
    },
    {
      title: '水面每涨 100 米，\n画一条线', text: '<p>把海拔相同的各点连成线，就是<b>等高线</b>。</p><p>相邻两条等高线的高度差叫<b>等高距</b>，这里是 100 米。</p>',
      enter() {
        const { view } = M, { shell } = ctx; view.look({ ...LOOK.photo, water: 1, level: 1500 }, .6); view.home(HOME); const list = rings(5), labs = ringLabels(); let at = 1500;
        const put = (v) => { at = v; const U = view.uniforms; U.uLevel.value = v; U.uMark.value = v; list.forEach((r, i) => { const on = r.level <= v + 1; r.show(on); labs[i].show(on && (r.level === Math.floor(v / 100) * 100 || r.level % 500 === 0)); }); view.touch(); };
        const s = slider({ label: '水面海拔', min: 1500, max: 2700, step: 10, value: 1500, format: (v) => `${num(v)} 米`, ticks: LEVELS, ends: ['1 500', '2 700'], onInput: (v) => { view.tween('wait', 0, () => {}); go.seek((v - 1500) / 1200); put(v); } });
        const go = playback('水面一层层上涨', 10, (t) => { const v = 1500 + 1200 * t; s.set(Math.round(v / 10) * 10); put(v); }, { auto: 1.6 });
        view.tween('wait', .65, () => {}, { done: () => put(at) }); put(1500); shell.controls(s, go); note('水面是假想的');
      },
    },
    {
      title: '把线落到平面上', text: '<p>去掉山体，只留等高线，再让每条线垂直落到平面上，就得到<b>等高线地形图</b>。</p>',
      enter() {
        const { view } = M, { shell } = ctx; view.look({ ...LOOK.photo, line: 0 }); view.home(HOME); const list = rings(5), labs = ringLabels(LEVELS.filter((l) => l % 200 === 0 || l === 1500)), yOf = list.map((r) => r.obj.position.y), FL = view.Y(1400);
        const paper = new view.THREE.Mesh(new view.THREE.PlaneGeometry(2.08, 2.08), new view.THREE.MeshBasicMaterial({ color: 0xfbfaf4, transparent: true, opacity: 0, side: 2 })); paper.rotation.x = -Math.PI / 2; paper.position.y = FL - .01; paper.visible = false; view.add(paper);
        let drop = 0, dark = 0; const base = list.map((r) => r.mat.color.clone()), ink = view.THREE.Color && new view.THREE.Color().setStyle('#b4602a', view.THREE.LinearSRGBColorSpace);
        const place = () => { list.forEach((r, i) => { const t = Math.min(1, Math.max(0, drop * 1.9 - i / list.length * .9)), e = t * t * (3 - 2 * t); r.at(yOf[i] + .003 + (FL - yOf[i]) * e); r.mat.color.copy(base[i]).lerp(ink, dark); }); labs.forEach((L) => { const i = LEVELS.indexOf(+L.text); L.at = (v) => { view.world(L.x, L.y, L.e, v); v.y = list[i].obj.position.y + .02; }; L.el.style.color = dark > .5 ? '#8a3f12' : ''; L.el.style.textShadow = dark > .5 ? '0 0 .5rem #fbfaf4, 0 0 .3rem #fbfaf4, 0 0 .3rem #fbfaf4' : ''; }); view.touch(); };
        const to = (d, k, cam, body, sec) => { const a = drop, b = dark; view.solid(body); paper.visible = k > 0 || dark > 0; view.tween('drop', sec, (t) => { drop = a + (d - a) * t; dark = b + (k - b) * t; paper.material.opacity = dark; paper.visible = dark > .01; place(); }); view.home(cam, sec); };
        const VIEW = { a: [0, 0, HOME, true, 1.2], b: [0, 0, { ...HOME, el: 24 }, false, 1.2], c: [1, 1, { ...HOME, el: 30 }, false, 3.2], d: [1, 1, TOP, false, 1.8] }; let stop = () => {};
        const show = (v) => { seg.put(v); to(...VIEW[v]); }, run = () => { stop(); show('a'); stop = after(2, () => { show('b'); stop = after(2.2, () => { show('c'); stop = after(4.4, () => show('d')); }); }); };
        const seg = segmented([['a', '山体'], ['b', '只留线'], ['c', '落下来'], ['d', '俯视']], 'a', (v) => { stop(); show(v); });
        place(); run(); shell.controls(seg, button('从头播放', run, { kind: 'primary', icon: 'play' }));
      },
    },
    {
      title: '从等高线上\n读出相对高度', text: '<p>先读出甲、乙所在等高线的海拔，再相减，就是两地的相对高度。</p>',
      enter() {
        const { view, field } = M, C = { a: '#ff8a80', b: '#5ccbff' }, A = { a: readout('甲地海拔', '', { unit: '米', color: C.a }), b: readout('乙地海拔', '', { unit: '米', color: C.b }), d: readout('甲、乙两地的相对高度', '', { unit: '米' }) }, P = { a: QA, b: QB }, T = {}, ring = {};
        view.look({ ...LOOK.tint, image: 0 }, .6); lineColor('#8a4a1e'); view.home(TOP); const all = LEVELS.reduce((r, l) => r.concat(field.contour(l, { tol: 4, minLen: 900 }).reduce((s, c) => s.concat(c.pts), []).filter((q) => q[0] > 150 && q[0] < 4450 && q[1] > 350 && q[1] < 4450).map((q) => [q[0], q[1], l])), []);
        const paint = (k) => { const q = P[k]; T[k].move(q[0], q[1], q[2]); A[k].set(num(q[2])); A.d.set(num(Math.abs(QA[2] - QB[2]))); if (ring[k] && ring[k].level === q[2]) return; if (ring[k]) ring[k].remove(); ring[k] = view.contourLayer(q[2], { color: k === 'a' ? '#e0383e' : '#1f78c1', width: 8 }); };
        for (const k of ['a', 'b']) {
          T[k] = view.label({ html: `<b>${k === 'a' ? '甲' : '乙'}</b>`, cls: 'mark', color: C[k], x: 0, y: 0, through: true }); paint(k); const up = 6 * view.size.rem;
          view.grab({ reach: 9, xy: () => T[k].xy && { x: T[k].xy.x, y: T[k].xy.y - up }, move(x, y) { const q = view.pick(x, y + up); if (!q) return; let best = null, m = 1e9; for (const c of all) { const d = Math.hypot(c[0] - q.x, c[1] - q.y); if (d < m) { m = d; best = c; } } if (best) { P[k].splice(0, 3, ...best); paint(k); } } }); // 只停在等高线上
        }
        [[2400, 900, 2420], [2000, 1750, 3250], [2200, 1500, 3020], [1600, 1500, 4100], [1800, 1900, 3600], [2500, 2700, 560], [2300, 3000, 950]].forEach(([l, x, y]) => { const p = field.contour(l, { tol: 5 }).reduce((a, c) => a.concat(c.pts), []).reduce((a, q) => (Math.hypot(q[0] - x, q[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? q : a)); view.label({ text: String(l), cls: 'elev', x: p[0], y: p[1], e: l, through: true }); });
        const seg = segmented([['a', '俯视'], ['b', '侧看']], 'a', (v) => { view.home(v === 'a' ? TOP : { az: -18, el: 26, fit: .98 }, 2); view.look(v === 'a' ? { image: 0, line: .9 } : { line: 1, image: 1 }, 1.2); });
        ctx.shell.controls(h('div.pairs', null, A.a, A.b), A.d, h('p.tip', null, '拖动甲、乙，它们会停在等高线上。'), seg); return () => lineColor('#fff3d6');
      },
    },
  ],
};
// 甲、乙现在的位置和海拔 [x, y, 海拔]。开始时甲在 2400 米等高线上，乙在 2000 米等高线上，位置由数据定准
const QA = [600, 0, 2400], QB = [2300, 0, 2000];
function points() { const f = M.field, find = (x, a, b, l) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (f.at(x, m) > l) a = m; else b = m; } return a; }; QA[1] = find(QA[0], 2300, 3600, 2400); QB[1] = find(QB[0], 2900, 4000, 2000); }
