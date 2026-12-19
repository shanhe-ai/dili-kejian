// 极地圆盘：真实的基岩、冰盖、海面叠成的立体模型，冰可以揭开，也可以切开。高程取自 ETOPO 2022。
import { THREE } from '../../shared/globe/stage.js';
import { D2R, clamp, wrapLon } from '../../shared/globe/geo.js';
import { ctx, pixels, texture } from './common.js';
import { h } from '../../shared/shell/ui.js';
import { EDGE, project, unproject, heading, atPole } from './calc.js';
import nTop from './assets/n_top.jpg'; import nBed from './assets/n_bed.jpg'; import nH from './assets/n_h.png'; import nZ from './assets/n_z.png'; import nLand from './assets/n_land.png'; import march from './assets/ice_march.png';
import sTop from './assets/s_top.jpg'; import sBed from './assets/s_bed.jpg'; import sH from './assets/s_h.png'; import sZ from './assets/s_z.png'; import sLand from './assets/s_land.png';

const G = 385, SRC = { n: { top: nTop, bed: nBed, h: nH, z: nZ, land: nLand, sea: march }, s: { top: sTop, bed: sBed, h: sH, z: sZ, land: sLand } };
export const EX = 60, KM = EDGE * 111.2, SY = EX / 1000 / KM; // 竖直夸大倍数；圆盘半径（千米）；1 米在画面上的高度
const FLOOR = -.15, data = {}, jobs = {};
/** 读入某一极的素材，只读一次 */
export const loadPole = (k) => jobs[k] || (jobs[k] = (async () => {
  const s = SRC[k], d = { t: {} };
  const [hh, zz] = await Promise.all([pixels(s.h, G, G, 4), pixels(s.z, G, G), ...['top', 'bed', 'land', ...(s.sea ? ['sea'] : [])].map((n) => texture(s[n]).then((t) => { d.t[n] = t; }))]);
  d.bed = new Float32Array(G * G); d.th = new Float32Array(G * G); d.top = new Float32Array(G * G);
  for (let i = 0; i < G * G; i++) { const b = ((hh[i * 4] << 8) + hh[i * 4 + 1] - 1000) * 10, t = hh[i * 4 + 2] * 20; d.bed[i] = b; d.th[i] = t; d.top[i] = t ? Math.max(zz[i] * 20, 10) : b; }
  data[k] = d;
})());
export const poleTex = (k) => data[k].t;
/** 平面坐标处的高程（米）：bed 基岩，th 冰厚，top 表面，base 冰的底面 */
export function heightAt(k, x, y) {
  const d = data[k], u = clamp((x + 1) / 2 * G - .5, 0, G - 1.001), v = clamp((1 - y) / 2 * G - .5, 0, G - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, p = j * G + i;
  const m = (a) => (a[p] * (1 - f) + a[p + 1] * f) * (1 - g) + (a[p + G] * (1 - f) + a[p + G + 1] * f) * g, bed = m(d.bed), th = m(d.th), top = m(d.top);
  return { bed, th, top, base: th > 0 ? Math.max(top - th, bed) : top };
}
/** 过极点切一刀。deg：切线的方向，0 是画面上的左右方向。返回从左到右的高程 */
export function section(k, deg, n = 401) {
  const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R), out = [];
  for (let i = 0; i < n; i++) { const t = (i / (n - 1) * 2 - 1) * .998; out.push({ t, x: t * c, y: t * s, ...heightAt(k, t * c, t * s) }); }
  return out;
}

const VERT = 'attribute vec2 aP; attribute vec3 aC; varying vec2 vP; varying vec3 vC; uniform float uLift; void main() { vP = aP; vC = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0., uLift, 0.), 1.); }';
const HEAD = /* glsl */`precision highp float; varying vec2 vP; varying vec3 vC; uniform sampler2D uTop, uBed, uLand, uSea; uniform float uPeel, uGrid, uFade, uMeri; uniform vec3 uCut; uniform vec3 uLineC;
vec2 uv() { return vP * .5 + .5; }
void cut() { if (length(vP) > 1.0005 || (uCut.z > .5 && dot(vP, uCut.xy) > 0.)) discard; }
// 经纬网按屏幕像素定线宽
vec3 net(vec3 c) { float L = length(vP), px = max(length(fwidth(vP)) * .7, 1e-5), a = atan(vP.x, vP.y);
  float g = 1. - smoothstep(.6, 1.7, abs(fract(L * 3. - .5) - .5) / 3. / px); g = max(g, (1. - smoothstep(.6, 1.7, L * abs(sin(6. * a)) / 6. / px)) * smoothstep(.0, .05, L) * uMeri);
  c = mix(c, uLineC, g * uGrid * .62);
  float z = 1. - smoothstep(1.2, 2.6, abs(L - 23.5 / 30.) / px); return mix(c, vec3(1., .78, .27), z * step(.4, fract(a * 11.459)) * min(1., uGrid * 1.5)); }
`;
const FRAG = {
  bed: 'void main() { cut(); vec3 a = texture2D(uTop, uv()).rgb, b = texture2D(uBed, uv()).rgb; gl_FragColor = vec4(net(mix(a, b, uPeel)), 1.); }',
  ice: 'void main() { cut(); vec3 a = texture2D(uTop, uv()).rgb; a = mix(a, vec3(.52, .74, .92), vC.x); gl_FragColor = vec4(net(a), uFade); }',
  sea: 'void main() { cut(); float l = texture2D(uLand, uv()).r - .502, w = max(fwidth(l), 1e-4), s = 1. - clamp(l / w + .5, 0., 1.); if (s < .01) discard; vec3 a = texture2D(uTop, uv()).rgb; gl_FragColor = vec4(net(mix(a, vec3(.16, .46, .74), uPeel)), s * mix(1., .30, uPeel)); }',
  float: /* glsl */`float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main() { cut(); float l = texture2D(uLand, uv()).r - .502, w = max(fwidth(l), 1e-4), s = 1. - clamp(l / w + .5, 0., 1.), c = texture2D(uSea, uv()).r; float n = ns(vP * 90.) * .6 + ns(vP * 240.) * .4;
  float a = smoothstep(.15, .5, c + (n - .5) * .35 * (1. - c)) * s; if (a < .01) discard; gl_FragColor = vec4(net(mix(vec3(.70, .82, .91), vec3(.95, .98, 1.), clamp(c * 1.15 - .25 + (n - .5) * .30, 0., 1.))), a * uFade); }`,
  wall: 'void main() { if (length(vP) > 1.01) discard; gl_FragColor = vec4(vC, uFade); }',
};

/** 圆盘网格：rings × sectors。fn(x, y) 返回高度（画面单位）；keep(x, y) 为假的地方不要 */
function sheet(rings, sectors, fn, keep, shade = 0) {
  const pos = [], P = [], C = [], ok = [], ix = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= sectors; i++) { const r = j / rings, a = i / sectors * Math.PI * 2, x = r * Math.sin(a), y = r * Math.cos(a); pos.push(x, fn(x, y), -y); P.push(x, y); C.push(shade, 0, 0); ok.push(!keep || keep(x, y)); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sectors; i++) { const a = j * (sectors + 1) + i, b = a + sectors + 1; if (ok[a] || ok[b] || ok[a + 1] || ok[b + 1]) ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return geom(pos, P, C, ix);
}
function geom(pos, P, C, ix) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(P, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g;
}
/** 一道竖直的墙：一串点，每点给出上下高度和颜色 */
function wall(pts, rows) {
  const pos = [], P = [], C = [], ix = [];
  for (const { lo, hi, cl, ch, on } of rows) pts.forEach((p, i) => {
    const b = pos.length / 3, a = lo(p), c = hi(p); pos.push(p.x, a, -p.y, p.x, Math.max(a, c), -p.y); P.push(p.x, p.y, p.x, p.y); C.push(...cl, ...ch);
    if (i && (on(p) || on(pts[i - 1]))) ix.push(b - 2, b - 1, b, b, b - 1, b + 1);
  });
  return geom(pos, P, C, ix);
}
const ROCK = [[.36, .25, .20], [.66, .49, .37]], WATER = [[.05, .20, .42], [.22, .56, .82]], ICE = [[.46, .70, .90], [.93, .98, 1.]];
const ROWS = {
  rock: { lo: () => FLOOR, hi: (p) => p.bed * SY, cl: ROCK[0], ch: ROCK[1], on: () => true },
  water: { lo: (p) => p.bed * SY, hi: (p) => (p.th > 0 ? p.base * SY : 0), cl: WATER[0], ch: WATER[1], on: (p) => p.bed < 0 && (p.th <= 0 || p.base > p.bed + 60) },
  ice: { lo: (p) => p.base * SY, hi: (p) => p.top * SY, cl: ICE[0], ch: ICE[1], on: (p) => p.th > 0 },
};
const cache = {};
function shapes(k) { // 网格只建一次，几个步骤共用
  if (cache[k]) return cache[k]; const ice = (x, y) => heightAt(k, x, y).th > 0, rim = [];
  for (let i = 0; i <= 320; i++) { const a = i / 320 * Math.PI * 2, x = Math.sin(a), y = Math.cos(a); rim.push({ x, y, ...heightAt(k, x * .998, y * .998) }); }
  return (cache[k] = { bed: sheet(130, 320, (x, y) => heightAt(k, x, y).bed * SY), sea: sheet(6, 160, () => 0), top: sheet(130, 320, (x, y) => heightAt(k, x, y).top * SY, ice), under: sheet(130, 320, (x, y) => heightAt(k, x, y).base * SY, ice, 1), rim: wall(rim, [ROWS.rock, ROWS.water]) });
}

/**
 * 在场景里放一块极地圆盘。k：'n' 或 's'。x、z：圆盘中心。返回：
 * peel(0–1) 揭冰；cut(角度或 null) 切开；at(纬度, 经度, 离地) 世界坐标；net(v) 经纬网；fade、show
 */
export function disc(k, { x = 0, size = 1, peel = 0, net = .5, meri = 1, tall = 1 } = {}) {
  const { stage } = ctx, S = shapes(k), T = data[k].t, root = new THREE.Group(), spin = new THREE.Group(), own = [];
  const u = { uTop: { value: T.top }, uBed: { value: T.bed }, uLand: { value: T.land }, uSea: { value: T.sea || T.land }, uPeel: { value: 0 }, uGrid: { value: net }, uMeri: { value: meri }, uCut: { value: new THREE.Vector3(0, 1, 0) }, uLineC: { value: new THREE.Vector3(.10, .22, .36) } };
  const lift = { value: 0 }, fade = { value: 1 }, zero = { value: 0 }, one = { value: 1 };
  const mesh = (g, f, up, al, order, transparent = false, extra = {}) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, uLift: up, uFade: al }, vertexShader: VERT, fragmentShader: HEAD + FRAG[f], transparent, ...extra })); m.frustumCulled = false; m.renderOrder = order; spin.add(m); own.push(m.material); return m; };
  mesh(S.bed, 'bed', zero, one, 0); const rim = mesh(S.rim, 'wall', zero, one, 0); rim.material.fragmentShader = HEAD + 'void main() { cut(); gl_FragColor = vec4(vC, 1.); }'; // 外缘
  mesh(S.sea, 'sea', zero, one, 2, true, { depthWrite: false });
  const ice = [mesh(S.under, 'ice', lift, fade, 4, true), mesh(S.top, 'ice', lift, fade, 5, true)];
  if (T.sea) { const f = mesh(S.sea, 'float', lift, fade, 3, true, { depthWrite: false }); f.position.y = .004; ice.push(f); }
  root.position.x = x; root.scale.set(size, size * tall, size); root.add(spin); let cutG = null;
  const o = {
    k, root, spin, u,
    /** 0 盖着冰，0.5 冰抬到半空，1 完全拿走 */
    peel(t) { o.t = t; const a = Math.min(1, t / .6), e = a * a * (3 - 2 * a); lift.value = e * .34; fade.value = clamp((1 - t) / .4, 0, 1); u.uPeel.value = clamp(t / .45, 0, 1); ice.forEach((m) => { m.visible = fade.value > .01; }); if (cutG) { cutG[1].visible = fade.value > .01; } stage.touch(); return o; },
    cut(deg) {
      if (cutG) { cutG.forEach((m) => { spin.remove(m); m.geometry.dispose(); m.material.dispose(); }); cutG = null; } u.uCut.value.z = deg === null ? 0 : 1; if (deg === null) { stage.touch(); return o; }
      const a = deg * D2R; u.uCut.value.set(Math.sin(a), -Math.cos(a), 1); const s = section(k, deg); // 去掉切线下方（靠近观众）的一半
      cutG = [mesh(wall(s, [ROWS.rock, ROWS.water]), 'wall', zero, one, 1), mesh(wall(s, [ROWS.ice]), 'wall', lift, fade, 6, true)]; own.splice(-2); cutG[1].visible = fade.value > .01; stage.touch(); return o;
    },
    at(lat, lon, up = .02, v = new THREE.Vector3()) { const [px, py] = project(lat, lon, k === 's'), h = heightAt(k, px, py); v.set(px, Math.max(0, o.t > .5 ? h.bed : h.top) * SY + up, -py); return spin.localToWorld(v); },
    net(v, m) { u.uGrid.value = v; if (m !== undefined) u.uMeri.value = m; stage.touch(); return o; },
    show(v) { root.visible = v; stage.touch(); return o; },
    remove() { o.cut(null); if (root.parent) root.parent.remove(root); own.forEach((m) => m.dispose()); stage.touch(); },
  };
  stage.globe.root.visible = false; o.peel(peel); holder().add(root); return stage.own(o);
}
let hold = null;
/** 两块圆盘并排时，左右拖动让每块各转各的，画面上的左右位置不变 */
function holder() {
  const { stage } = ctx; if (hold && hold.parent) return hold;
  hold = stage.add(new THREE.Group()); const h = hold; stage.onFrame(() => { const a = (stage.rig.lon + 90) * D2R; h.rotation.y = a; h.children.forEach((r) => { r.children[0].rotation.y = -a; }); h.updateMatrixWorld(true); });
  return h;
}
/** 圆盘用的镜头：lat 90 是正上方。lon −90 时图的方向与地图册一致 */
export const DISC_VIEW = { lat: 52, lon: -90, roll: 0, fit: .93 };
/** 标注：固定在圆盘上的经纬度 */
export const discLabel = (d, o) => ctx.stage.label({ at: (v) => d.at(o.lat, o.lon, o.up === undefined ? .02 : o.up, v), ...o, lat: undefined });
/** 在圆盘上画线：[[纬度, 经度], …] */
export function discLine(d, pts, opt = {}) {
  const { stage } = ctx, k = d.k === 's', f = (p) => p.flatMap(([la, lo]) => { const [x, y] = project(la, lo, k), h = heightAt(d.k, x, y); return [x, Math.max(0, h.top) * SY + .012, -y]; });
  const l = stage.worldLine(f(pts), { color: '#ffffff', width: 6, parent: d.spin, order: 8, ...opt }); l.obj.material.depthTest = false; l.put = (p) => l.setPoints(f(p)); return l;
}
/** 箭头的头部，跟着画面转。p → q 是箭头指的方向，写成 [纬度, 经度] */
export function arrowHead(d, p, q, c) {
  const { stage } = ctx, a = new THREE.Vector3(), b = new THREE.Vector3(), L = discLabel(d, { html: `<svg viewBox="-20 -20 40 40" style="width:4.8rem;height:4.8rem"><path d="M0 -17L15 13L0 5L-15 13Z" fill="${c}"/></svg>`, lat: q[0], lon: q[1] });
  stage.onFrame(() => { const s = stage.project(d.at(p[0], p[1], .02, a)), x = s.x, y = s.y, r = stage.project(d.at(q[0], q[1], .02, b)); L.el.firstChild.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(r.x - x, -(r.y - y))}rad)`; }); return L;
}
/** 讲解方向：从 A 沿纬线走（蓝，东西），再沿经线走（橙，南北）到 B。返回画出的线和一句话。dur：每段画几秒，0 是立刻画好 */
export function route(d, A, B, dur = .9) {
  const { ns, ew } = heading(A, B), out = [], go = (l, delay) => (dur ? l.grow(dur, { delay }) : l), pole = atPole(B), lon = pole ? A.lon : B.lon;
  let dl = wrapLon(B.lon - A.lon); if (dl * ew < 0) dl += 360 * ew; // 正好差半圈时，画的和说的走同一边
  if (ew) out.push(go(discLine(d, Array.from({ length: 41 }, (_, j) => [A.lat, A.lon + dl * j / 40]), { color: '#5ccbff', width: 9 }), 0)); if (ns) out.push(go(discLine(d, Array.from({ length: 21 }, (_, j) => [A.lat + (B.lat - A.lat) * j / 20, lon]), { color: '#ff9c5a', width: 9 }), ew ? dur : 0));
  return { lines: out, text: `${ew ? `沿纬线向${ew > 0 ? '东' : '西'}` : ''}${ew && ns ? '，再' : ''}${ns ? `沿经线向${ns > 0 ? '北' : '南'}` : ''}` };
}
/** 屏幕上点到圆盘的哪里（按海平面算），没点到是 null。far：圆盘外面也算 */
export function discPick(d, x, y, far) {
  const { stage } = ctx, r = stage.rayAt(x, y).clone().applyMatrix4(new THREE.Matrix4().copy(d.spin.matrixWorld).invert()), t = r.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -.03), new THREE.Vector3());
  return t && (far || Math.hypot(t.x, t.z) <= 1.02) ? [t.x, -t.z] : null;
}
/** 圆盘上可以拖动的点。get() 返回当前的圆盘；拖动或点图移动后调用 onMove。几个点可以同时由几个人拖 */
export function dragPoint(get, { text, color, lat, lon, onMove }) {
  const { stage, shell } = ctx, v = new THREE.Vector3(), el = stage.overlay(h('div.grab', { style: { '--c': color } }, h('i'), text ? h('b', null, text) : null)), o = { el, lat, lon }; let id = null;
  stage.onFrame(() => { const p = stage.project(get().at(o.lat, o.lon, .02, v)), b = shell.stageUi.getBoundingClientRect(); el.style.transform = `translate3d(${p.x - b.left}px,${p.y - b.top}px,0)`; });
  o.set = (la, lo) => { o.lat = la; o.lon = lo; stage.touch(); };
  o.to = (x, y) => { const d = get(), p = discPick(d, x, y, true); if (!p) return; const r = Math.hypot(p[0], p[1]), k = r > .97 ? .97 / r : 1, q = unproject(p[0] * k, p[1] * k, d.k === 's'); o.set(q.lat, q.lon); onMove(); };
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); el.classList.add('on'); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) o.to(e.clientX, e.clientY); });
  const end = (e) => { if (e.pointerId === id) { id = null; el.classList.remove('on'); } }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); return o;
}
