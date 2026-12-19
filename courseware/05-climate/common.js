// 《气候》各场景共用的部件：数据、图层、流动的风、播放和逐条讲解。
import { THREE, GEO_GLSL, geoUniforms } from '../../shared/globe/stage.js';
import { h, button } from '../../shared/shell/ui.js';
import * as C from './climate.js';
import typesBin from './assets/climate_types.bin';
import gridBin from './assets/climate_grid.bin';
import windBin from './assets/wind_air.bin';
import dailyBin from './assets/beijing_daily.bin';
import warmBin from './assets/warming.bin';

export const ctx = {}; // { shell, stage }，index.js 里填
const bytes = (url) => { const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const once = (f) => { let v; return () => v || (v = f()); };
export const types = /* @__PURE__ */ once(() => C.unpackTypes(bytes(typesBin)));
export const grid1 = /* @__PURE__ */ once(() => C.climateGrid(bytes(gridBin)));
export const wind = /* @__PURE__ */ once(() => C.windField(bytes(windBin)));
export const daily = /* @__PURE__ */ once(() => { const b = bytes(dailyBin); return Array.from({ length: 30 }, (_, y) => Float32Array.from(b.subarray(y * 365, y * 365 + 365), (v) => v * .25 - 25)); });
export const warming = /* @__PURE__ */ once(() => new Int8Array(bytes(warmBin).buffer));
export const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const CONTINENTS = [['亚洲', 47, 92], ['欧洲', 52, 22], ['非洲', 8, 20], ['北美洲', 46, -102], ['南美洲', -12, -58], ['大洋洲', -25, 134], ['南极洲', -82, 60]];
export const OCEANS = [['太平洋', 6, -146], ['大西洋', 22, -44], ['印度洋', -22, 78], ['北冰洋', 84, -20]];
export const regionLabels = (skip = []) => [...CONTINENTS.map((c) => [c, 'region']), ...OCEANS.map((c) => [c, 'sea'])].filter(([c]) => !skip.includes(c[0])).map(([[text, lat, lon], cls]) => ctx.stage.label({ text, lat, lon, cls, place: true, edge: .3 }));
export const note = (t) => ctx.stage.overlay(h('div.stage-note.boxed', { html: t }));
export const round = (v, d = 0) => { const s = v.toFixed(d); return (Number(s) === 0 ? (0).toFixed(d) : s).replace('-', '−'); };
/** 展开后的地图以哪条经线居中。没收拢时等收拢完再换 */
export function centerLon(v) {
  const { stage } = ctx, g = stage.globe, go = () => { if (g.lon0 !== v) { g.setCenterLon(v); stage.rebuild(); } };
  if (g.unfold === 0 && !stage.unfolded) go(); else stage.tween('u-lon0', 2.4, () => {}, { done: go });
}

// ---------- 气候类型图层 ----------
const typeCanvas = /* @__PURE__ */ once(() => { const c = document.createElement('canvas'); c.width = C.T_W; c.height = C.T_H; return c; });
/** only：只点亮这些类型，其余压暗；不写就全部显示 */
export function paintTypes(only) {
  const m = types(), cv = typeCanvas(), g = cv.getContext('2d'), im = g.createImageData(C.T_W, C.T_H), d = im.data;
  const col = C.TYPES.map((t, i) => (t ? [...rgb(t.c), !only || only.includes(i) ? 235 : 0] : [0, 0, 0, 0]));
  for (let i = 0, p = 0; i < m.length; i++, p += 4) {
    const t = m[i]; if (!t) continue;
    const c = col[t], x = i % C.T_W, r = x === C.T_W - 1 ? t : m[i + 1], b = i + C.T_W < m.length ? m[i + C.T_W] : t;
    if ((r && r !== t) || (b && b !== t)) { const on = c[3] || (r && col[r][3]) || (b && col[b][3]); d[p] = 40; d[p + 1] = 44; d[p + 2] = 52; d[p + 3] = on ? 220 : 70; } // 类型之间的界线
    else { d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = c[3]; if (!c[3]) { d[p] = 8; d[p + 1] = 14; d[p + 2] = 28; d[p + 3] = 130; } }
  }
  g.putImageData(im, 0, 0); return cv;
}
export function typeLayer(only, opacity = .88) {
  const L = ctx.stage.layer(paintTypes(only), { opacity, relief: .35 });
  L.only = (o) => { paintTypes(o); L.update(); return L; };
  return L;
}

// ---------- 气温图层 ----------
// 课本和地图册的习惯：越暖越红，越冷越蓝
const T_STOPS = [[-40, '#3b2a78'], [-30, '#3f4fb0'], [-20, '#3f7fd0'], [-10, '#63b1e6'], [0, '#b9def0'], [10, '#f3eeb4'], [20, '#f8c05a'], [26, '#f08a3c'], [32, '#dc4a32'], [40, '#9c1f2c']].map(([v, c]) => [v, rgb(c)]);
export const D_STOPS = [[-4, '#2b5fb8'], [-2, '#6aa8e4'], [-.5, '#cfe4f4'], [0, '#f7f7f2'], [.5, '#fde6c2'], [1, '#f9bd72'], [2, '#ee7a3c'], [4, '#c22a2a'], [7, '#6e1030']].map(([v, c]) => [v, rgb(c)]);
export function ramp(stops, v) {
  if (v <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [a, x] = stops[i - 1], [b, y] = stops[i], t = (v - a) / (b - a); return x.map((q, k) => q + (y[k] - q) * t); }
  return stops[stops.length - 1][1];
}
export const rampCss = (stops, a, b, n = 12) => `linear-gradient(90deg, ${Array.from({ length: n + 1 }, (_, i) => `rgb(${ramp(stops, a + (b - a) * i / n).map(Math.round).join(',')})`).join(',')})`;
export const airRamp = () => rampCss(T_STOPS, -30, 32);
export function paintAir(cv, month) {
  const w = 288, hh = 144; cv.width = w; cv.height = hh; const g = cv.getContext('2d'), im = g.createImageData(w, hh), f = wind();
  for (let y = 0, p = 0; y < hh; y++) for (let x = 0; x < w; x++, p += 4) { const c = ramp(T_STOPS, f.t(month, 90 - (y + .5) * 1.25, -180 + (x + .5) * 1.25)); im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 255; }
  g.putImageData(im, 0, 0); return cv;
}

// ---------- 流动的风 ----------
const STEPS = 26;
const FLOW_VERT = `${GEO_GLSL}
attribute vec2 corner; attribute vec4 aSeg; attribute vec4 aRun;
uniform float uTime, uWidth, uTail; uniform vec2 uView; varying float vA, vE;
void main() {
  vE = corner.y; vA = 0.; vec3 p = vec3(aSeg.xy, 1.012), q = vec3(aSeg.zw, 1.012); float lo = degrees(uLon0), f = geoFacing(p);
  gl_Position = vec4(2., 2., 2., 1.);
  if (f <= 0.02 || abs(geoWrap(p.y - lo) - geoWrap(q.y - lo)) > 90.) return;
  float s = mix(aRun.x, aRun.y, corner.x), head = fract(uTime * .21 + aRun.z) * (1. + uTail), k = (s - head + uTail) / uTail;
  float k0 = (aRun.y - head + uTail) / uTail, k1 = (aRun.x - head + uTail) / uTail; if (k0 < 0. || k1 > 1.) return;
  mat4 M = projectionMatrix * modelViewMatrix; vec4 a = M * vec4(geoLocal(p), 1.), b = M * vec4(geoLocal(q), 1.);
  vec2 d = (b.xy / b.w - a.xy / a.w) * uView; float L = length(d); if (L < 1e-5) return; d /= L; k = clamp(k, 0., 1.);
  vec4 c = corner.x < .5 ? a : b; c.xy += (vec2(-d.y, d.x) * corner.y + d * (corner.x * 2. - 1.) * .35) * uWidth * (.45 + .55 * k) / uView * c.w;
  gl_Position = c; vA = step(s, head + .03) * k * k * smoothstep(.02, .22, f) * aRun.w;
}`;
const FLOW_FRAG = `precision highp float; varying float vA, vE; uniform vec3 uColor; uniform float uOpacity;
void main() { float a = vA * uOpacity * (1. - smoothstep(.55, 1., abs(vE))); if (a < .004) discard; gl_FragColor = vec4(uColor, a); }`;

/** 沿真实风场流动的线。box：{ lat, lon, dlat, dlon } 这一带多撒一些 */
export function flow({ month = 0, count = 2600, color = '#ffffff', width = 5, opacity = .95, box } = {}) {
  const { stage } = ctx, f = wind(); let seed = 11; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  const seeds = Array.from({ length: count }, (_, i) => (box && i < count * .62
    ? [box.lat + (rnd() * 2 - 1) * box.dlat, box.lon + (rnd() * 2 - 1) * box.dlon, rnd()]
    : [Math.asin(rnd() * 1.94 - .97) * 180 / Math.PI, rnd() * 360 - 180, rnd()]));
  const make = () => {
    const g = new THREE.InstancedBufferGeometry(), n = count * STEPS;
    g.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
    const seg = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), run = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aSeg', seg); g.setAttribute('aRun', run); g.instanceCount = n;
    const u = { ...geoUniforms(stage.globe), uTime: { value: 0 }, uWidth: { value: width }, uTail: { value: .55 }, uView: { value: new THREE.Vector2(1, 1) }, uColor: { value: stage.color(color) }, uOpacity: { value: 0 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = 5; m.visible = false; stage.add(m, stage.globe.root); stage.own({ remove() { g.dispose(); m.material.dispose(); } });
    return { m, u, trace(mo) {
      const S = seg.array, R = run.array; let k = 0;
      for (const [la0, lo0, ph] of seeds) {
        let la = la0, lo = lo0; const sp = Math.hypot(f.u(mo, la, lo), f.v(mo, la, lo)), w = Math.min(1, .25 + sp / 7);
        for (let i = 0; i < STEPS; i++, k += 4) {
          const uu = f.u(mo, la, lo), vv = f.v(mo, la, lo), c = Math.max(.12, Math.cos(la * Math.PI / 180)), q = .085, la1 = Math.max(-86, Math.min(86, la + vv * q)), lo1 = lo + uu * q / c;
          S[k] = la; S[k + 1] = lo; S[k + 2] = la1; S[k + 3] = lo1; R[k] = i / STEPS; R[k + 1] = (i + 1) / STEPS; R[k + 2] = ph; R[k + 3] = w; la = la1; lo = lo1;
        }
      }
      seg.needsUpdate = run.needsUpdate = true;
    } };
  };
  let a = make(), b = make(), t = 0;
  const fade = (x, v, d) => { const s = x.u.uOpacity.value; x.m.visible = true; stage.tween('flow' + x.m.id, d, (k) => { x.u.uOpacity.value = s + (v - s) * k; }, { done: () => { if (!v) x.m.visible = false; } }); };
  a.trace(month); fade(a, opacity, .8);
  stage.tick((dt) => { t += dt; for (const x of [a, b]) { x.u.uTime.value = t; x.u.uWidth.value = width * stage.px; x.u.uView.value.set(stage.size.w, stage.size.h).multiplyScalar(stage.px / stage.rem10); } });
  const o = { month, on: true,
    set(mo, dur = .9) { if (mo === o.month) return o; o.month = mo; [a, b] = [b, a]; a.trace(mo); a.u.uOpacity.value = 0; fade(a, o.on ? opacity : 0, dur); fade(b, 0, dur); return o; },
    show(v, dur = .6) { o.on = v; fade(a, v ? opacity : 0, dur); return o; } };
  return o;
}

/** 元素大小一变就调用 f（例如换窗口），离开步骤时自动停 */
export function onSize(el, f) { const o = new ResizeObserver(f); o.observe(el); ctx.stage.own({ remove() { o.disconnect(); } }); }
/** 剖面画面按容器的长宽比取景：窄了往上多露天空，宽了往两边多露，不裁掉文字 */
export function fitBox(box, W, H) {
  const svg = box.querySelector('svg'), f = () => { const r = box.getBoundingClientRect(); if (!r.height) return; const a = r.width / r.height; svg.setAttribute('viewBox', (a < W / H ? [0, H - W / a, W, W / a] : [(W - H * a) / 2, 0, H * a, H]).map((v) => v.toFixed(1)).join(' ')); };
  f(); onSize(box, f);
}

// ---------- 贴在地面上的大箭头 ----------
/** pts：[[纬度, 经度], …]，从尾到头；w：宽度（度） */
export function bigArrow(pts, { color = '#5ccbff', w = 4, opacity = .92 } = {}) {
  const { stage } = ctx, N = 48, P = [], at = (t) => { // 三次样条过点
    const n = pts.length - 1, x = Math.min(n - 1e-6, t * n), i = Math.floor(x), f = x - i, g = (k) => pts[Math.max(0, Math.min(n, k))];
    return [0, 1].map((d) => { const a = g(i - 1)[d], b = g(i)[d], c = g(i + 1)[d], e = g(i + 2)[d]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f * f * f); });
  };
  for (let i = 0; i <= N; i++) P.push(at(i / N));
  let L = 0; const len = [0]; for (let i = 1; i <= N; i++) { const c = Math.cos(P[i][0] * Math.PI / 180); L += Math.hypot(P[i][0] - P[i - 1][0], (P[i][1] - P[i - 1][1]) * c); len.push(L); }
  const head = Math.min(L * .4, w * 2.1), pos = [], run = [], idx = [];
  const rib = (i, half) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], c = Math.max(.15, Math.cos(P[i][0] * Math.PI / 180)), dy = b[0] - a[0], dx = (b[1] - a[1]) * c, d = Math.hypot(dx, dy) || 1; for (const s of [-1, 1]) { pos.push(P[i][0] + s * dx / d * half, P[i][1] - s * dy / d * half / c, 1.016); run.push(len[i] / L); } };
  let k = 0; const body = []; for (let i = 0; i <= N; i++) if (len[i] <= L - head) body.push(i);
  body.forEach((i, n) => { rib(i, w * (.28 + .22 * len[i] / L)); if (n) idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); k += 2; });
  for (let i = body[body.length - 1], n = 0; i <= N; i++, n++) { rib(i, w * 1.15 * Math.max(0, 1 - (len[i] - (L - head)) / head)); if (n) idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); k += 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 1)); g.setIndex(idx);
  const u = { ...geoUniforms(stage.globe), uColor: { value: stage.color(color) }, uOpacity: { value: opacity }, uGrow: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GEO_GLSL}attribute float aRun; varying float vR, vF; void main(){ vR = aRun; vF = geoFacing(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(geoLocal(position), 1.); }`,
    fragmentShader: 'precision highp float; varying float vR, vF; uniform vec3 uColor; uniform float uOpacity, uGrow; void main(){ if (vR > uGrow) discard; gl_FragColor = vec4(uColor, uOpacity * smoothstep(0., .15, vF) * (.35 + .65 * smoothstep(0., .5, vR))); }' }));
  m.frustumCulled = false; m.renderOrder = 6; stage.add(m, stage.globe.root); stage.own({ remove() { g.dispose(); m.material.dispose(); } });
  return { grow(d = 1.2, delay = 0) { u.uGrow.value = 0; stage.tween(null, d, (t) => { u.uGrow.value = t * 1.001; }, { delay }); return this; }, show(v) { m.visible = v; stage.touch(); return this; }, full() { u.uGrow.value = 1.001; return this; } };
}

// ---------- 演示用的控件 ----------
/** 播放按钮：每隔 sec 秒调用一次 next()，它返回 false 就停。begin() 在每次开始时调用。.start(几秒后开始)、.stop() */
export function player(next, { label = '播放', sec = 1.5, begin, kind = 'primary' } = {}) {
  let on = false, acc = 0; const b = button(label, () => (on ? b.stop() : b.start()), { icon: 'play', kind });
  b.stop = () => { if (on) { on = false; b.set(label, 'play'); } };
  b.start = (wait = 0) => { if (begin) begin(); on = true; acc = sec - wait; b.set('暂停', 'pause'); };
  ctx.stage.tick((dt) => { if (!on) return; acc += dt; if (acc >= sec) { acc = 0; if (next() === false) b.stop(); } });
  return b;
}
/** 写在色块里的结论：大字加一行说明 */
export function verdict() {
  const el = h('div.result');
  el.put = (t, small, c, tc = '#10202c') => { el.style.setProperty('--c', c || 'var(--surface-2)'); el.style.setProperty('--tc', c ? tc : 'var(--text)'); el.replaceChildren(t, small ? h('small', null, small) : ''); };
  return el;
}

/** 一句一句归到两个框里。boxes：[[名称, 颜色], …]；items：[{ t, a: 0 或 1, why }]。点哪一句，它就移过去并显示讲解 */
export function gather({ boxes, items }) {
  const { stage, shell } = ctx, res = verdict(), bins = boxes.map(([n, c]) => h('div.bin', { style: { '--c': c } }, h('b', null, n), h('div.got'))); let k = -1;
  const cards = items.map((it, i) => h('button.card', { type: 'button', onClick: () => { play.stop(); pick(i); } }, it.t)), holes = cards.map((c) => h('div.hole', null, c));
  stage.overlay(h('div.gather', null, h('div.pool', null, holes), h('div.bins', null, bins)));
  const move = (c, to) => { // 先放到新位置，再从原来的位置滑过去
    const a = c.getBoundingClientRect(); to.append(c); const b = c.getBoundingClientRect();
    c.style.transition = 'none'; c.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px)`; c.getBoundingClientRect(); c.style.transition = ''; c.style.transform = '';
  };
  const pick = (i) => { k = i; const it = items[i], to = bins[it.a].lastChild; cards.forEach((c, j) => c.classList.toggle('on', j === i)); if (cards[i].parentNode !== to) move(cards[i], to); res.put(boxes[it.a][0], it.why, boxes[it.a][1]); };
  const tell = () => res.put('点一句，看它归到哪一边', '也可以点“逐句播放”。');
  const back = () => { k = -1; cards.forEach((c, i) => { c.classList.remove('on'); if (c.parentNode !== holes[i]) move(c, holes[i]); }); tell(); };
  const left = () => items.findIndex((_, i) => cards[i].parentNode === holes[i]);
  const play = player(() => { const i = left(); if (i < 0) return false; pick(i); return left() >= 0; }, { label: '逐句播放', sec: 2.6, begin: () => { if (left() < 0) back(); } });
  shell.controls(res, play, button('全部放回', () => { play.stop(); back(); })); tell();
}

/** 看几个实例：点一个，画面转过去并显示讲解。items：[{ name, t, why, c, on }] */
export function tour(items, { cols = 2, sec = 6 } = {}) {
  let k = -1; const res = verdict(), bs = items.map((it, i) => button(it.name, () => { play.stop(); show(i); }));
  const show = (i) => { k = i; const it = items[i]; bs.forEach((b, j) => b.classList.toggle('on', j === i)); res.put(it.t, it.why, it.c); it.on(); };
  const play = player(() => { show(k + 1); return k < items.length - 1; }, { label: '逐个播放', sec, begin: () => { if (k >= items.length - 1) k = -1; } });
  ctx.shell.controls(h(`div.grid.c${cols}`, null, bs), res, play); show(0);
}
export { THREE, C };

// ---------- 气候小面板：放在地球右边，走到哪里显示哪里 ----------
import { chart } from '../../shared/charts/charts.js';
export const WALK_AXES = { tAxis: { min: -30, max: 40, step: 10 }, rAxis: { min: 0, max: 350, step: 50 } };
/** 矮图的纵轴：刻度放稀，只分两三格，两边格数相同 */
function lowAxes(T, R) {
  const a = Math.min(...T, 0), b = Math.max(...T), s = Math.ceil(b / 20) - Math.floor(a / 20) > 3 ? 40 : 20, min = Math.floor(a / s) * s, n = Math.max(2, Math.ceil((b - min) / s)), top = Math.max(...R, 1), r = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000].find((v) => v * n >= top) || Math.ceil(top / n / 500) * 500;
  return { tAxis: { min, max: min + s * n, step: s }, rAxis: { min: 0, max: r * n, step: r } };
}
/** flat：平面图时换成横排的矮面板，放在地图下面，不挡南半球。o.tip 是面板里的一句小注 */
export function climatePanel(axes = WALK_AXES, { flat = false } = {}) {
  const { stage } = ctx, dot = h('i'), name = h('b'), where = h('span');
  const c = chart({ w: 620, h: 440, temp: Array(12).fill(0), rain: Array(12).fill(0), ...axes }), low = flat && chart({ w: 560, h: 290, temp: Array(12).fill(0), rain: Array(12).fill(0), ...axes }), tip = h('p.tip');
  const el = h('div.side', null, h('div.side-head', null, dot, h('div', null, name, where), tip), c, low); if (low) { el.classList.add('can-low'); low.classList.add('low'); }
  stage.overlay(el);
  el.put = (o, dur = .15) => { // { title, type, where, temp, rain }
    const t = C.TYPES[o.type]; dot.style.display = t ? '' : 'none'; dot.style.background = t ? t.c : ''; name.textContent = o.title || (t ? t.name : ''); where.textContent = o.where || ''; tip.textContent = o.tip || '';
    el.classList.toggle('off', !o.temp); if (!o.temp) return; c.set({ temp: o.temp, rain: o.rain, ...(o.axes || {}) }, dur); if (low) low.set({ temp: o.temp, rain: o.rain, ...lowAxes(o.temp, o.rain) }, dur);
  };
  el.chart = c; return el;
}
/** 有些步骤没有地球，就藏起“立体图 / 平面图”按钮 */
export function flatOk(v) { const { shell } = ctx; shell.app.classList.toggle('no-view', !v); if (!v && shell.flat) shell.setFlat(false); }
/** 展开时把地图往上挪，给右下角的气候图让出位置 */
export const unfoldUp = (dy = -15) => (v) => { const { stage } = ctx; if (stage.unfolded === v) return; stage.unfold(v); if (v) stage.view({ offY: dy }, 2.2); };
