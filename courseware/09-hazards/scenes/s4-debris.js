// 场景 4：泥石流从哪里来，往哪个方向跑；滑坡往哪里躲。
import { button, slider, readout, segmented, tip } from '../../../shared/shell/ui.js';
import { contourSvg } from '../../../shared/terrain/map.js';
import { ctx, mode, note, lerp, once, say, clip } from '../common.js';
import { land, use, pixels, mud, rain, meta, THREE, col } from '../land.js';
import * as G from '../gully-core.js';
import demUrl from '../assets/gully.png';
import imgUrl from '../assets/gully.jpg';
import flowUrl from '../assets/flow.png';
import depthUrl from '../assets/depth.png';

const L = {}, STEM = meta.stem, SIZE = meta.gully.size, TOP = 4600;
const HOME = { az: -14, el: 33, fit: 1.22, ty: .12, offY: 2 }, NOTE = '真实的山沟地形，宽 3 千米。泥石流的快慢和大小是示意';
async function prepare() {
  Object.assign(L, await land('gully', demUrl, imgUrl)); const [f, d] = await Promise.all([pixels(flowUrl), pixels(depthUrl)]), n = f.w, N = n * n, F = { n, size: SIZE, T: new Float32Array(N), Q: new Float32Array(N), D: new Float32Array(N) };
  for (let i = 0; i < N; i++) { F.T[i] = (f.d[i * 4] * 256 + f.d[i * 4 + 1]) / 65535 * meta.flow.top; F.Q[i] = f.d[i * 4 + 2] / 255 * 4; F.D[i] = d.d[i * 4] / 10; }
  F.look = (k, x, y) => G.look(F, k, x, y); F.half = (x, y) => 14 + 95 * Math.max(0, (F.look('D', x, y) - 2.2) / 15);
  F.at = (d0) => { const a = G.onStem(STEM, d0 + 20), b = G.onStem(STEM, Math.max(0, d0 - 20)), m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [...G.onStem(STEM, d0), (b[0] - a[0]) / m, (b[1] - a[1]) / m]; }; L.F = F;
}
const start = (w = HOME, dim = 1) => { use(L, { exag: 1.25, base: 140, floor: 20 }, HOME); const v = typeof w === 'function' ? w() : w; ctx.view.look({ dim }, .6); ctx.view.home({ ...v }, .01); };
const MAN = (c) => `<svg viewBox="0 0 60 74"><g stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M33 25L25 43M33 27l14 7M31 27l-14 8M25 43l13 8-4 16M25 43l-5 13-13 3"/></g><g stroke="${c}" stroke-width="7.500" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M33 25L25 43M33 27l14 7M31 27l-14 8M25 43l13 8-4 16M25 43l-5 13-13 3"/></g><circle cx="37" cy="12" r="9" fill="${c}" stroke="#fff" stroke-width="3"/></svg>`;
const man = (x, y, c, t = '', cls = '') => ctx.view.label({ html: `${MAN(c)}<em>${t}</em>`, cls: 'man ' + cls, color: c, x, y, through: true });
const say2 = (l, t) => { l.el.querySelector('em').textContent = t; };
const FEED = 26; // 逃生演示：1 秒画面 = 26 秒实际时间

const face = (l, cls, t) => { const c = `label man ${cls}`; if (l.k !== cls + t) { l.k = cls + t; l.el.className = c; say2(l, t); } };
/** 几个人同时跑。runs：[{ label, pts, name }]；返回 set(0–1) 和总秒数，哪一刻都能直接画出来 */
function race(M, runs, d0, size) {
  const R = runs.map((r) => ({ ...r, e: G.escape(L.F, L.field, r.pts, d0, size) })), end = Math.max(Math.ceil((G.WARN + 700) / G.SPEED), ...R.map((r) => (r.e.caught ? r.e.time + 5 : 0)));
  return { R, sec: end / FEED, set(q) {
    const t = q * end; M.set(d0 + G.WARN - G.SPEED * t, size);
    R.forEach((r) => { const n = r.e.track.length, k = Math.min(n - 1, t / r.e.dt), i = Math.floor(k), a = r.e.track[i], b = r.e.track[Math.min(i + 1, n - 1)], f = k - i, lost = r.e.caught && t >= r.e.time; r.label.move(lerp(a[0], b[0], f), lerp(a[1], b[1], f)); if (lost) face(r.label, 'lost', '被追上'); else if (!r.e.caught && (q >= 1 || k >= n - 1)) face(r.label, 'safe', '安全'); else face(r.label, q > 0 ? 'run' : '', r.name); });
  } };
}
/** 贴地的路线 */
const trail = (pts, c) => { const P = [pts[0]]; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10)); for (let i = 1; i <= n; i++) P.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); } return ctx.view.line(P, { color: c, width: 9, through: .5, lift: .006 }); }, route = (a, b, c) => trail([a, b], c);
const near = (d0, o = {}) => { const [x, y] = G.onStem(STEM, d0); return { az: -8, el: 46, fit: 2.5, tx: x / SIZE * 2 - 1, tz: y / SIZE * 2 - 1.04, ty: ctx.view.Y(L.field.at(x, y)) + .04, offY: 4, ...o }; };

// ---------- 平面图 ----------
const K = 1000 / SIZE, XY = (p) => `${(p[0] * K).toFixed(0)} ${(p[1] * K).toFixed(0)}`, lines = /* @__PURE__ */ once(() => contourSvg(L.field, { size: 1000, step: 50, bold: 250, font: 28, gap: 170 }).svg.replace(/(data-l="550" transform=")[^"]*/, '$1translate(657.7 584.4) rotate(41.1)')); // “550”自动放的位置压着泥石流沟，右边还有线头，看上去像 5501，挪到同一条线上干净的地方
const arrow = (a, b, c, w = 14) => { const A = Math.atan2(b[1] - a[1], b[0] - a[0]), q = [b[0] * K, b[1] * K], s = w * 2.3, e = (t) => `${(q[0] - Math.cos(A + t) * s).toFixed(0)} ${(q[1] - Math.sin(A + t) * s).toFixed(0)}`; return `<path d="M${XY(a)}L${(q[0] - Math.cos(A) * s * .8).toFixed(0)} ${(q[1] - Math.sin(A) * s * .8).toFixed(0)}" stroke="${c}" stroke-width="${w}"/><path d="M${q[0].toFixed(0)} ${q[1].toFixed(0)}L${e(.45)}L${e(-.45)}Z" fill="${c}"/>`; };
function plan(step) {
  const slide = step === 5, stem = `<path d="M${STEM.map(XY).join('L')}" fill="none" stroke="#b5702f" stroke-width="20" stroke-linejoin="round" opacity=".75"/>`; let mark = '', side = [];
  if (slide) { const p = SLIDE.c, u = SLIDE.dir, w = [-u[1], u[0]], at = (a, b) => [p[0] + u[0] * a + w[0] * b, p[1] + u[1] * a + w[1] * b]; mark = `<ellipse cx="${p[0] * K}" cy="${p[1] * K}" rx="${SLIDE.a * K}" ry="${SLIDE.b * K}" transform="rotate(${Math.atan2(u[1], u[0]) * 57.3} ${p[0] * K} ${p[1] * K})" fill="#c98a4a" opacity=".6"/>` + arrow(at(-60, 0), at(290, 0), '#b5501f', 16) + arrow(at(70, 90), at(70, 330), '#14924f') + arrow(at(70, -90), at(70, -330), '#14924f'); side = ['滑坡：向滑坡', '两侧跑。', '', '褐色：滑坡体', '绿色：逃生方向']; }
  else { mark = stem + [3900, 2850, 1700].map((d) => arrow(G.onStem(STEM, d + 90), G.onStem(STEM, d - 130), '#8a4413', 16)).join(''); side = ['褐色：泥石流', '顺着沟谷往下冲']; if (step >= 3) { const d0 = 2100, a = G.onStem(STEM, d0), [, , dx, dy] = L.F.at(d0), f = (s, m) => [a[0] - dy * s * m, a[1] + dx * s * m]; mark += arrow(f(1, 50), f(1, 430), '#14924f', 18) + arrow(f(-1, 50), f(-1, 430), '#14924f', 18); side.push('', '绿色：向两侧', '山坡高处跑，', '与泥石流的方', '向垂直'); } }
  return `<svg viewBox="0 0 1260 912"><g transform="translate(34 34) scale(.844)"><rect width="1000" height="1000" fill="#fbfaf4"/><svg width="1000" height="1000" viewBox="${slide ? '20 380 600 600' : '0 0 1000 1000'}">${lines()}${mark}</svg><rect width="1000" height="1000" fill="none" stroke="#1c2b40" stroke-width="4"/></g><g transform="translate(908 68)" fill="#1c2b40">${side.map((t, i) => `<text y="${i * 48}" font-size="34" font-weight="${i ? 400 : 700}">${t}</text>`).join('')}</g><text x="908" y="836" font-size="28" fill="#56677f">等高距 50 米</text><text x="908" y="876" font-size="28" fill="#56677f">图幅宽 ${slide ? 1.8 : 3} 千米</text></svg>`;
}

// ---------- 滑坡 ----------
const SLIDE = { c: [880, 1990], a: 190, b: 105, dir: [.94, .34] };
function slide() {
  const { view } = ctx, f = L.field, { c, a, b, dir } = SLIDE, w = [-dir[1], dir[0]], n = 46, uv = [], idx = [], P = []; let s = 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const p = i / n * 2 - 1, q = j / n * 2 - 1, x = c[0] + dir[0] * p * a + w[0] * q * b, y = c[1] + dir[1] * p * a + w[1] * q * b; P.push([x, y, Math.max(0, 1 - p * p - q * q)]); uv.push(x / SIZE, 1 - y / SIZE); if (i < n && j < n) { const k = j * (n + 1) + i; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
  const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(P.length * 3), 3), E = new THREE.Float32BufferAttribute(P.map((p) => p[2]), 1); g.setAttribute('position', pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aE', E); g.setIndex(idx);
  const u = { map: { value: L.tex }, uS: { value: 0 }, uCol: { value: col('#8d6238') } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide, vertexShader: 'attribute float aE; varying vec2 vUv; varying float vE; varying vec3 vP; void main(){ vUv = uv; vE = aE; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 vUv; varying float vE; varying vec3 vP; uniform sampler2D map; uniform vec3 uCol; uniform float uS; void main(){ if (vE <= 0.) discard; vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (n.y < 0.) n = -n; float l = .62 + .5 * max(0., dot(n, normalize(vec3(.5, .8, .4)))); vec2 c = fract(vUv * 150.); float crack = smoothstep(.0, .08, min(min(c.x, c.y), min(1. - c.x, 1. - c.y))); vec3 t = texture2D(map, vUv).rgb * 1.12; t = mix(t, uCol, uS * (.35 + .4 * (1. - crack)) + (1. - smoothstep(0., .25, vE)) * uS * .5); gl_FragColor = vec4(t * l, smoothstep(0., .06, vE)); }' }));
  m.frustumCulled = false; m.renderOrder = 3; view.add(m); view.own({ remove() { g.dispose(); m.material.dispose(); } });
  // 滑走以后露出的坡面
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const cx = cv.getContext('2d'), k = 1024 / SIZE; cx.translate(c[0] * k, c[1] * k); cx.rotate(Math.atan2(dir[1], dir[0])); cx.scale(a * k, b * k); const gr = cx.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(140,106,72,1)'); gr.addColorStop(.9, 'rgba(112,82,54,1)'); gr.addColorStop(1, 'rgba(110,74,44,0)'); cx.fillStyle = gr; cx.beginPath(); cx.arc(0, 0, 1, 0, 7); cx.fill(); const rn = ((z) => () => (z = (z * 16807) % 2147483647) / 2147483647)(77); for (let i = 0; i < 900; i++) { const A = rn() * 6.3, r = Math.sqrt(rn()) * .9, x = Math.cos(A) * r, y = Math.sin(A) * r, q = rn(); cx.fillStyle = q < .5 ? `rgba(84,54,30,${.1 + rn() * .3})` : `rgba(214,176,128,${.1 + rn() * .28})`; cx.beginPath(); cx.ellipse(x, y, .02 + rn() * .12, .006 + rn() * .02, 0, 0, 7); cx.fill(); }
  view.drape(cv, 1); view.uniforms.uDim.value = 1; const v = new THREE.Vector3();
  const o = { get s() { return s; }, set(t) { s = t; const d = 300 * t; u.uS.value = Math.min(1, t * 2.4); P.forEach((p, i) => { const r = d * (.82 + .18 * p[2]), x = p[0] + dir[0] * r, y = p[1] + dir[1] * r; view.world(x, y, f.at(x, y) + p[2] * 17 * Math.min(1, t * 4) + .5, v); pos.setXYZ(i, v.x, v.y, v.z); }); pos.needsUpdate = true; view.touch(); return o; } };
  return o.set(0);
}

const D4 = 2400, SPOT = [[2400, '上游', -8], [2100, '中游', -30], [1800, '下游', 14]];
export default {
  title: '滑坡、泥石流\n与逃生路线', card: '滑坡、泥石流<br>与逃生路线', question: '看泥石流怎样顺着山沟冲下来，往哪个方向跑才安全',
  prepare, enter() { mode('land'); }, leave() { ctx.view.clear(); ctx.view.show(false); }, flat: plan,
  steps: [
    {
      title: '下暴雨时，\n泥石流顺着沟谷\n冲下来', text: '',
      enter() { start(HOME, .8); const M = mud(L.F, L.field).set(TOP, 1.08); rain().set(1); note(NOTE); ctx.shell.controls(say('雨水都汇进沟谷，带着泥沙和石块顺沟冲下来，这就是泥石流。'), clip(10, (t) => M.set(lerp(TOP, -300, t), 1.08))); },
    },
    {
      title: '雨越大，\n泥石流越大', text: '<p>山高坡陡，沟里又有松散的泥沙石块，再遇上暴雨，就容易发生泥石流。</p>',
      enter() {
        start({ ...HOME, fit: 1.4, el: 36 }); const { view, shell } = ctx, M = mud(L.F, L.field), R = rain(), r = readout('沟里的情况', ''), WORD = ['水很少', '水变多', '小泥石流', '大泥石流']; note(NOTE); let k = 2;
        const play = clip(6, (t) => M.set(lerp(TOP, -300, t), G.RAIN[k].size)), go = (v) => { k = v; r.set(WORD[k]); R.set([.15, .38, .68, 1][k]); view.look({ dim: [1, .94, .86, .76][k] }, .8); play.restart(); };
        shell.controls(r, slider({ label: '雨的大小', min: 0, max: 3, value: k, format: (v) => G.RAIN[v].name, ticks: [0, 1, 2, 3], ends: ['小', '大'], onInput: (v) => { if (v !== k) go(v); } }), play); go(k);
      },
    },
    {
      title: '听到轰鸣声，\n马上离开山沟', text: '<p>沟里传来火车一样的轰鸣声，可能是泥石流要来了。</p>',
      enter() {
        start(() => near(2700, { el: 30, fit: 1.9 }), .78); const M = mud(L.F, L.field), [x, y] = G.onStem(STEM, 2100), me = man(x, y, '#ffc846', '你在这里'); rain().set(1); note(NOTE);
        ctx.shell.controls(say('沟水突然断流，或者突然猛涨、夹着柴草，也是前兆。'), clip(8, (t) => { M.set(lerp(TOP, 2260, t), 1.08); face(me, '', t > .35 ? '有轰鸣声！' : '你在这里'); }));
      },
    },
    {
      title: '往两侧山坡的\n高处跑', text: '<p>泥石流从上游冲下来，四个人从沟底同时开始跑。</p>',
      enter() {
        start(() => near(D4), .85); const M = mud(L.F, L.field), a = G.onStem(STEM, D4); rain().set(.7); note(`${NOTE}，时间加快 ${FEED} 倍`);
        const T = [['往下游', '#ff7a70', G.onStem(STEM, D4 - 300)], ['往上游', '#c99bff', G.onStem(STEM, D4 + 300)], ['往两侧', '#4fd18b', [a[0] + 285, a[1] + 165]], ['往两侧', '#4fd18b', [a[0] - 285, a[1] + 165]]], runs = T.map(([name, c, to]) => { const pts = G.path(L.F, STEM, D4, to, 330).pts; trail(pts, c); return { name, pts, label: man(...a, c, name) }; }), X = race(M, runs, D4, 1.08);
        X.set(0); ctx.shell.controls(say('跑的方向要和泥石流的方向垂直。泥石流比人快，顺着沟跑会被追上。不要爬树，也不要停在陡坡下面。'), clip(X.sec, X.set));
      },
    },
    {
      title: '自己试一试：\n点哪里，往哪里跑', text: '<p>在地形上点一处，人就从沟底往那里跑。可以多试几条路。</p>',
      enter() {
        const { view, shell } = ctx; let d = SPOT[0][0], old = [], now = null, play = null; start(() => near(d), .88); const M = mud(L.F, L.field).set(d + G.WARN, 1.08); rain().set(.7); note(`${NOTE}，时间加快 ${FEED} 倍`);
        const C = ['#ffc846', '#56a8ff', '#ff9c5a', '#c99bff', '#4fd1c5'], text = say(''), idle = tip('泥石流停在上游，等你选好路线才冲下来。'), seg = segmented(SPOT.map(([v, n]) => [v, n]), d, (v) => { d = v; reset(); }); let me = null, n = 0;
        const panel = (x) => shell.controls(...[text, seg, x, button('清除路线', reset)].filter(Boolean)), halt = () => { if (play) play.stop(); };
        function reset() { halt(); old.concat(now ? [now] : []).forEach((o) => { o.line.remove(); o.label.remove(); }); old = []; now = null; n = 0; if (me) me.remove(); const s = SPOT.find((q) => q[0] === d); me = man(...G.onStem(STEM, d), '#ffc846', '点一处，开始跑'); M.set(d + G.WARN, 1.08); view.home(near(d, { az: s[2] }), 1.2); text.textContent = '你站在沟底，泥石流从上游冲下来。'; panel(idle); }
        const why = (w, e) => (e.caught ? (w.dir === 'down' ? '顺着沟往下跑，泥石流更快，追上来了。' : w.dir === 'up' ? '往上游跑，正好迎上泥石流。' : '跑得不够高，或者又进了一条小沟。') : w.dir === 'side' ? '跑到了两侧的高处，泥石流从下面冲过去了。' : '斜着跑上了山坡，躲开了。直接往两侧跑更稳妥。');
        view.onTap((p) => { if (!p) return; halt(); if (me) { me.remove(); me = null; } if (now) { now.X.set(1); now.label.el.classList.add('past'); old.push(now); if (old.length > 3) { const o = old.shift(); o.line.remove(); o.label.remove(); } }
          const w = G.path(L.F, STEM, d, [p.x, p.y]), c = C[n++ % C.length], label = man(...G.onStem(STEM, d), c, '快跑'), X = race(M, [{ name: '快跑', pts: w.pts, label }], d, 1.08); now = { label, line: trail(w.pts, c), X }; text.textContent = '泥石流来了，快跑！'; X.set(0); play = clip(X.sec, X.set, { done: () => { text.textContent = why(w, X.R[0].e); } }); panel(play); }); reset();
      },
    },
    {
      title: '遇到滑坡，\n往滑坡两侧跑', text: '<p>滑坡是山坡上的土石整块往下滑。</p>',
      enter() {
        const { c, dir } = SLIDE, x = c[0] + dir[0] * 120, y = c[1] + dir[1] * 120; start(() => ({ az: 26, el: 34, fit: 2.9, tx: x / SIZE * 2 - 1, tz: y / SIZE * 2 - 1, ty: ctx.view.Y(L.field.at(x, y)), offY: 4 })); const S = slide(); note('真实的山坡地形，滑坡是示意');
        const w = [-dir[1], dir[0]], at = (p, q) => [c[0] + dir[0] * p + w[0] * q, c[1] + dir[1] * p + w[1] * q], A = at(215, 0), R = [['往两侧', '#4fd18b', at(215, 215), 0], ['往两侧', '#4fd18b', at(215, -215), 0], ['往下跑', '#ff7a70', at(420, 0), 1]].map(([t, cc, to, lost]) => ({ t, to, lost, l: man(...A, cc, t), r: route(A, to, cc) }));
        const set = (t) => { S.set(t * t); R.forEach((r) => { const q = Math.min(1, t * 1.25); r.l.move(lerp(A[0], r.to[0], q), lerp(A[1], r.to[1], q)); if (r.lost && t > .86) face(r.l, 'lost', '被追上'); else if (!r.lost && t > .84) face(r.l, 'safe', '安全'); else face(r.l, t > 0 ? 'run' : '', r.t); }); }, play = clip(4, (t) => { set(t); sl.set(Math.round(t * 100)); }), sl = slider({ label: '滑坡的过程', min: 0, max: 100, value: 0, format: (v) => (v < 5 ? '还没滑' : v < 98 ? '正在滑' : '停下来了'), onInput: (v) => play.seek(v / 100) });
        set(0); ctx.shell.controls(say('逃生方向要和滑动的方向垂直。往上坡、下坡跑都不安全。'), sl, play);
      },
    },
  ],
};
