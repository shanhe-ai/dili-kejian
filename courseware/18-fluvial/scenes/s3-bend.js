import { slider, toggle } from '../../../shared/shell/ui.js';
import { ctx, begin, panel, timeline, tag, lerp, clamp, h, button, photo, years, picks, say, animate } from '../common.js';
import { Film, carve } from '../film.js';
import { BEND, bendLine, bendland, along } from '../model.js';
import { N, SX, SY, at, curvature, speedAt, rng } from '../core.js';
import { page, T, P, go, lines, sectionSvg, INK2, WATER, WATER_L, ERO, DEP, path2, frame } from '../draw.js';
import META from '../assets/meander.json'; import PNG from '../assets/meander.png';
import u85 from '../assets/ucayali1985.jpg'; import u89 from '../assets/ucayali1989.jpg'; import u93 from '../assets/ucayali1993.jpg'; import u01 from '../assets/ucayali2001.jpg'; import u15 from '../assets/ucayali2015.jpg'; import u25 from '../assets/ucayali2025.jpg';

const LINE = bendLine(), K = curvature(LINE, 4), M = LINE.length / 2, kAt = (s) => clamp(K[clamp(Math.round(s), 0, M - 1)] * BEND.w * 1.5, -1, 1), W2 = BEND.w / 2;
/** 画面里的三个弯顶：弯曲得最厉害的地方。outer：凹岸在哪一侧（右岸 1，左岸 −1） */
const APEX = []; for (let i = 6; i < M - 6; i++) if (Math.abs(K[i]) >= Math.abs(K[i - 1]) && Math.abs(K[i]) > Math.abs(K[i + 1]) && Math.abs(K[i]) > 1.2 && LINE[i * 2] > .12 && LINE[i * 2] < 1.88) APEX.push({ s: i, outer: K[i] > 0 ? -1 : 1 });
const bank = (a, side, d = W2 + .05) => along(LINE, a.s, a.outer * side * d); // side：1 凹岸，−1 凸岸
const MID = APEX[Math.floor(APEX.length / 2)];
let film = null;
function open(cam, { glow = 0, ...o } = {}) { begin({ az: 24, el: 42, fit: .96, ty: .03, offX: 1, offY: 1, ...cam }, { trees: { density: .5, size: .026, oak: true }, floor: .05, ...o }); bendland(ctx.L, LINE, { glow }); ctx.block.set(ctx.L); }
const names = (list = APEX) => list.forEach((a) => { const p = bank(a, 1, W2 + .075), q = bank(a, -1, W2 + .06); tag('凹岸', p.x, p.y, { color: '#ff7a5c' }); tag('凸岸', q.x, q.y, { color: '#ffc846' }); });
/** 过河剖切：去掉下游一半 */
function cutAt(s, half = 2) { const p = along(LINE, s), d = [p.ty, -p.tx]; ctx.block.cut([p.x - d[0] * half, p.y - d[1] * half], [p.x + d[0] * half, p.y + d[1] * half]); return { p, d }; }
function sectionPts(s, r = .17) { const p = along(LINE, s), pts = []; for (let i = 0; i <= 80; i++) { const d = r - 2 * r * i / 80; pts.push([r - d, at(ctx.L.h, p.x - p.ty * d, p.y + p.tx * d)]); } return pts; } // 从右岸画到左岸，和画面里看到的一致
function sectionDraw(p, s) {
  const k = kAt(s), bent = Math.abs(k) > .28, outLeft = k < 0; // k < 0 时右岸是凹岸，画在左边
  p.draw(sectionSvg(sectionPts(s), { w: 520, h: 250, y0: .10, y1: .27, level: BEND.level, river: .17, extra: bent ? `<g font-size="30" font-weight="600" text-anchor="middle"><text x="${outLeft ? 74 : 446}" y="34" fill="#ff9d85">凹岸</text><text x="${outLeft ? 446 : 74}" y="34" fill="#ffd05f">凸岸</text></g>` : '<text x="260" y="34" font-size="30" text-anchor="middle" fill="#b9c8e0">河道较直，两岸差别小</text>' }));
}
/** 水面上的漂浮物，快慢按所在位置的流速 */
function floats(n = 170) {
  const { view } = ctx, { THREE } = view, g = new THREE.SphereGeometry(.0105, 10, 8), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), n), r = rng(17), P0 = Array.from({ length: n }, () => ({ s: r() * (M - 2), u: (r() * 2 - 1) * .86 })), X = new THREE.Matrix4(), c = new THREE.Color(), a = new THREE.Color('#4fa8ff'), b = new THREE.Color('#ffe14a'), e = new THREE.Color('#ff5a36'); m.frustumCulled = false; view.add(m);
  view.tick((dt) => { P0.forEach((p, i) => { const v = speedAt(p.u, kAt(p.s)); p.s += v * dt * 13; if (p.s > M - 2) { p.s = 0; p.u = (r() * 2 - 1) * .86; } const q = along(LINE, p.s, p.u * W2); const inside = q.x > .015 && q.x < SX - .015; X.makeScale(inside ? 1 : 0, inside ? 1 : 0, inside ? 1 : 0); X.setPosition(q.x - SX / 2, BEND.level + .006, q.y - SY / 2); m.setMatrixAt(i, X); const t = clamp((v - .35) / 1.1, 0, 1); c.copy(t < .5 ? a : b).lerp(t < .5 ? b : e, t < .5 ? t * 2 : t * 2 - 1); m.setColorAt(i, c); }); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }); return m;
}
function setFilm(t, glow) {
  const { L } = ctx, r = film.at(t); L.clear(); L.h.set(film.h); L.fresh.set(film.fresh); const base = META.base - .0155;
  for (const k of META.lakes) if (t >= k.t) { const age = clamp((t - k.t) / 250, 0, 1); carve(L, k.line, { w: META.w, level: base - .002, depth: .020, silt: .25 + .6 * age, flow: 0, bend: .6, soft: .3, sand: .5 * (1 - age), reach: 1.6 }); }
  carve(L, r.line, { w: META.w, level: base, depth: .022, flow: 1.15, glow }); for (let k = 0; k < N; k++) L.base[k] = L.h[k] - .004; ctx.block.set(L); return r;
}
const PHOTO = [[1985, u85], [1989, u89], [1993, u93], [2001, u01], [2015, u15], [2025, u25]].map(([year, url]) => ({ year, url }));

// ---------- 平面图 ----------
const FX = 560, riverPath = (l, k, ox, oy, w) => { const p = path2(Array.from(l), k, ox, oy); return P(p, { s: WATER_L, w: w + 8 }) + P(p, { s: WATER, w }); };
function flatBend({ name = true, pier = false, flow = false } = {}) {
  const ox = 70, oy = 110, at2 = (p) => [ox + p.x * FX, oy + p.y * FX]; let b = riverPath(LINE, FX, ox, oy, BEND.w * FX);
  APEX.forEach((a) => {
    const arc = (side, d) => { const r = []; for (let s = a.s - 24; s <= a.s + 24; s += 2) r.push(at2(along(LINE, s, a.outer * side * d))); return r; };
    if (flow) { b += P(arc(1, W2 + .012), { s: ERO, w: 12 }) + P([...arc(-1, W2 - .012), ...arc(-1, W2 + .045).slice(4, -4).reverse()], { f: 'url(#dots)', z: 1, s: DEP, w: 4 }); const f = []; for (let s = a.s - 34; s <= a.s + 30; s += 4) f.push(at2(along(LINE, s, a.outer * W2 * .52 * Math.cos((s - a.s) / 30)))); b += P(f, { s: '#1f5f8d', w: 7, m: 'w' }); }
    if (name) { const p = at2(bank(a, 1, W2 + .085)), q = at2(bank(a, -1, W2 + .10)); b += T(p[0], p[1] + 12, '凹岸', { size: 38, w: 700, a: 'middle', c: ERO, halo: '#eef3e2' }) + T(q[0], q[1] + 12, '凸岸', { size: 38, w: 700, a: 'middle', c: '#8a5c08', halo: '#eef3e2' }); }
  });
  if (pier) { const p = at2(bank(MID, 1, W2 - .01)); b += `<rect x="${p[0] - 22}" y="${p[1] - 16}" width="44" height="32" fill="#1c2b40"/>` + T(p[0] + 34, p[1] + 10, '码头', { size: 34, w: 700, halo: '#eef3e2' }); }
  b = frame(70, 110, 1120, 700, b) + T(96, 160, '俯视图', { size: 32, c: INK2 }); return b;
}
function flatSection(title = '过凹岸、凸岸的横剖面') {
  const f = [[60, 240], [250, 236], [290, 330], [330, 520], [400, 600], [520, 560], [760, 420], [960, 330], [1200, 290]]; let b = P([...f, [1200, 720], [60, 720]], { f: '#d9c5a3', z: 1 }) + P([...f, [1200, 720], [60, 720]], { f: 'url(#rock)', z: 1 }) + P([[287, 322], [290, 330], [330, 520], [400, 600], [520, 560], [760, 420], [972, 322]], { f: WATER, z: 1 }) + P([[400, 600], [520, 560], [760, 420], [960, 330], [1200, 290], [1200, 340], [960, 400], [760, 500], [520, 610]], { f: 'url(#dots)', z: 1, s: DEP, w: 3 }) + P(f, { w: 6 });
  b += T(160, 200, '凹岸', { size: 44, w: 700, a: 'middle', c: ERO }) + T(1080, 250, '凸岸', { size: 44, w: 700, a: 'middle', c: '#8a5c08' }) + T(335, 392, '水深、流速快', { size: 32, a: 'start', halo: WATER }) + T(562, 392, '水浅、流速慢', { size: 32, halo: WATER }) + go(330, 440, 262, 440, 'e', 10) + T(72, 500, '侵蚀', { size: 38, w: 700, c: ERO, halo: '#d9c5a3' }) + T(880, 480, '堆积', { size: 38, w: 700, c: '#8a5c08', halo: '#d9c5a3' });
  b += `<path d="M900 345C700 330 500 335 360 352" fill="none" stroke="#1f5f8d" stroke-width="6" marker-end="url(#aw)"/><path d="M380 560C480 570 640 470 800 385" fill="none" stroke="#1f5f8d" stroke-width="6" stroke-dasharray="16 10" marker-end="url(#aw)"/>`;
  return page(title, b + lines(60, 790, ['补充：表层水流冲向凹岸（实线），底层水流把泥沙带向凸岸（虚线）'], { size: 30, c: INK2 }));
}
function flatLake() { const ts = [330, 620, 729, 900], cap = ['河道弯曲', '弯曲加剧', '颈部变窄', '裁弯取直，留下牛轭湖']; return page('牛轭湖的形成', ts.map((t, i) => { const x = 60 + (i % 2) * 590, y = 100 + (i >> 1) * 365, k = 275; return frame(x, y, 550, 300, (i === 3 ? riverPath(META.lakes[0].line, k, x, y - 20, 12) : '') + riverPath(film.lineAt(t), k, x, y - 20, 15)) + T(x, y + 344, `${i + 1}．${cap[i]}`, { size: 34, w: 600 }); }).join('')); }

const scene = {
  title: '凹岸和凸岸', card: '凹岸和凸岸', question: '凹岸侵蚀、凸岸堆积，河道越来越弯',
  async prepare() { film = await Film.load(PNG, META); },
  flat(step) { return step === 0 ? page('河弯的两岸', flatBend()) : step === 1 ? page('水流、侵蚀和堆积', flatBend({ flow: true })) : step === 2 ? flatSection() : step === 3 ? page('码头建在凹岸', flatBend({ pier: true })) : flatLake(); },
  steps: [
    {
      title: '河弯的两岸：\n凹岸和凸岸', text: '<p>河岸向外凹进去的一侧叫<b>凹岸</b>，向河里凸出来的一侧叫<b>凸岸</b>。</p><p>点一下任何一段河岸，就会标出它是哪一岸。</p>',
      enter() {
        open({ el: 50, az: 12 }); const on = []; let all = false; const clear = () => on.splice(0).forEach((l) => l.remove());
        const mark = (p) => { if (!p) return; let best = 9, s = 0, side = 0; for (let i = 0; i < M - 1; i++) { const d = Math.hypot(LINE[i * 2] - p.x, LINE[i * 2 + 1] - p.y); if (d < best) { best = d; s = i; } } const q = along(LINE, s); side = (p.x - q.x) * -q.ty + (p.y - q.y) * q.tx > 0 ? 1 : -1; if (best > .22) return; const k = kAt(s), str = Math.abs(k) < .22, e = along(LINE, s, side * (W2 + .03)), out = side * k < 0; if (on.length > 5) on.shift().remove(); on.push(tag(str ? '这里较直' : out ? '凹岸' : '凸岸', e.x, e.y, { color: str ? '#b9c8e0' : out ? '#ff7a5c' : '#ffc846' })); };
        ctx.view.onTap(mark); ctx.shell.controls(button('标出全部', (b) => { all = !all; b.classList.toggle('on', all); clear(); if (all) APEX.forEach((a) => [1, -1].forEach((q) => { const p = bank(a, q); on.push(tag(q > 0 ? '凹岸' : '凸岸', p.x, p.y, { color: q > 0 ? '#ff7a5c' : '#ffc846' })); })); }), button('清除', clear));
      },
    },
    {
      title: '凹岸水流快，\n凸岸水流慢', text: '<p>水流冲向凹岸：凹岸<b>流速快</b>，河岸被<b>侵蚀</b>；凸岸<b>流速慢</b>，泥沙<b>堆积</b>。</p><p>小球越红漂得越快，越蓝漂得越慢。</p>',
      enter() {
        open({ az: 16, el: 50 }); floats(); names(); const g = { v: 0 }, set = (v) => ctx.view.tween('glow', .5, (t) => { g.v = lerp(g.v, v, t); bendland(ctx.L, LINE, { glow: g.v }); ctx.block.set(ctx.L, { props: false }); });
        ctx.shell.controls(h('div.legend2', null, h('div', null, h('i', { style: { background: '#ff5a3c' } }), '侵蚀'), h('div', null, h('i', { style: { background: '#ffd23f' } }), '堆积')), toggle('显示侵蚀和堆积', true, (v) => set(v ? 1 : 0))); set(1);
      },
    },
    {
      title: '切开河道\n看深浅', text: '<p>拖动滑块，沿着河往下游走。注意<b>最深的地方</b>总是靠近哪一岸。</p>',
      enter() {
        open({ az: 62, el: 38, fit: 1.2, offX: 6, offY: 12 }); const p = panel('河道横剖面', { w: 54 }), a = APEX[0].s - 22, b = APEX[APEX.length - 1].s + 10; const set = (s) => { cutAt(s); sectionDraw(p, s); const q = along(LINE, s); ctx.view.view({ tx: lerp(0, q.x - SX / 2, .35), tz: 0 }, 0); }, sl = slider({ label: '剖面的位置', min: a, max: b, step: 1, value: MID.s, format: (v) => (Math.abs(kAt(v)) > .28 ? '河弯' : '较直的河段'), ends: ['上游', '下游'], onInput: (v) => { stop(); set(v); } }); let run = null;
        const stop = () => { run = null; play.set('顺流走一遍', 'play'); }, play = button('顺流走一遍', () => { if (run !== null) { stop(); return; } run = a; play.set('暂停', 'pause'); }, { kind: 'primary', icon: 'play' }); ctx.view.tick((dt) => { if (run === null) return; run += dt * 16; if (run >= b) { run = b; sl.set(b); set(b); stop(); return; } sl.set(run); set(run); }); ctx.shell.controls(sl, play); set(MID.s);
      },
    },
    {
      title: '码头要建在\n凹岸', text: '<p>大船吃水深，靠岸的地方水要够深，还不能被泥沙淤住。换着看两岸靠船的结果。</p>',
      enter() {
        open({ az: 66, el: 26, fit: 1.8, ty: .12, offX: 4, offY: 8 }); const { block, view } = ctx, a = MID, w = along(LINE, a.s), dir = Math.atan2(-w.ty, w.tx), box = say(), n = panel('河道横剖面', { w: 50 }); view.home({ az: 66, el: 30, fit: 1.42, tx: w.x - SX / 2 - .05, ty: .14, tz: w.y - SY / 2, offX: 14, offY: 8 }, .01); cutAt(a.s + 5); sectionDraw(n, a.s); let L = null;
        const dock = (it) => { const q = it.q, p = bank(a, q, W2 - (q > 0 ? .012 : .004)), b0 = along(LINE, a.s - 16, 0), b1 = bank(a, q, W2 * (q > 0 ? .34 : .62)); box.set(it.t); if (L) L.remove(); L = tag(it.tag, p.x, p.y, { color: q > 0 ? '#57d18c' : '#ffc846', e: .31 }); block.pierAt(p.x, p.y, BEND.level + .020, Math.atan2(-(w.y - p.y), w.x - p.x), .075); const g = at(ctx.L.h, b1.x, b1.y), afloat = BEND.level - .002, sit = Math.max(afloat, g + .010); animate(1.8, (k) => block.boats([{ x: lerp(b0.x, b1.x, k), y: lerp(b0.y, b1.y, k), h: lerp(afloat, sit, k * k * k), s: .036, a: dir + (q > 0 ? 0 : .35 * k) }]), null, 'boat'); };
        ctx.shell.controls(box, picks([{ name: '凹岸', q: 1, tag: '水深，船能靠岸', t: '<b>凹岸</b>：水深，泥沙不易淤积，适合建码头。' }, { name: '凸岸', q: -1, tag: '水浅，船搁浅', t: '<b>凸岸</b>：水浅，泥沙不断堆积，船容易搁浅。' }], dock, { cols: 2 }));
      },
    },
    {
      title: '越来越弯，\n最后裁弯取直', text: '<p>凹岸不断后退，凸岸不断前伸，河道越来越弯。洪水时，河水冲断弯曲处狭窄的颈部，改走近路；废弃的弯道成为<b>牛轭湖</b>。</p>',
      enter() {
        begin({ az: 14, el: 50, fit: .98, ty: .02, offX: 1, offY: 1 }, { trees: { density: .5, size: .022, oak: true }, floor: .08 }); const lake = META.lakes.map((k) => { let x = 0, y = 0; const n = k.line.length / 2; for (let i = 0; i < n; i++) { x += k.line[i * 2] / n; y += k.line[i * 2 + 1] / n; } const far = Array.from({ length: n }, (_, i) => [k.line[i * 2], k.line[i * 2 + 1]]).sort((p, q) => Math.hypot(q[0] - k.line[0], q[1] - k.line[1]) - Math.hypot(p[0] - k.line[0], p[1] - k.line[1]))[0]; return tag('牛轭湖', far[0], far[1], { color: '#5ccbff', shown: false }); });
        const tl = timeline([{ name: '越来越弯', to: 690 }, { name: '裁弯取直', to: 800 }, { name: '牛轭湖', to: 946 }], { from: 270, t: 270, speed: 42, on(t) { setFilm(t, t < 725 ? .55 : 0); lake.forEach((l, i) => l.show(t > META.lakes[i].t + 25)); } }); tl.play();
      },
    },
    {
      title: '真实的\n裁弯取直', text: '<p>南美洲秘鲁的乌卡亚利河。1985 年还是一个大弯；1989 年河水已经冲断颈部，改走近路；后来，废弃的弯道成了<b>牛轭湖</b>。</p>',
      enter() { const ph = photo(PHOTO, { km: 26.5, bar: 5, credit: '影像：Landsat，USGS、NASA' }), y = years(ph, PHOTO); ctx.shell.controls(y.slider, y.button); y.play(); },
    },
  ],
};
export default scene;
