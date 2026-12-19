// 《气压带和风带》各场景共用的部件：数据、海平面气压图层、等压线、流动的风、大箭头、说明卡。
// 流动的风和大箭头的做法沿用课件 05《气候》的 common.js。
import { THREE, GEO_GLSL, geoUniforms } from '../../shared/globe/stage.js';
import { h } from '../../shared/shell/ui.js';
import * as M from './model.js';
import airBin from './assets/air.bin';
import typesBin from './assets/climate_types.bin';

export const ctx = {}; // { shell, stage }，index.js 里填
export const bytes = (url) => { const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
export const once = (f) => { let v; return () => v || (v = f()); };
export const air = /* @__PURE__ */ once(() => M.airField(bytes(airBin)));
/** 气候类型图，0 是海洋 */
export const types = /* @__PURE__ */ once(() => M.unpackTypes(bytes(typesBin)));
export const CREDIT = '海平面气压和近地面风：NOAA NCEP/NCAR 再分析资料<br>1991—2020 年各月平均';
export const note = (t, left) => ctx.stage.overlay(h(`div.stage-note.boxed${left ? '.left' : ''}`, { html: t }));
export const sketch = () => note('示意图，大气厚度未按真实比例');
export const round = (v, d = 0) => { const s = v.toFixed(d); return (Number(s) === 0 ? (0).toFixed(d) : s).replace('-', '−'); };
export const latText = (v, d = 0) => (Math.abs(v) < .05 ? '0°' : `${Math.abs(v).toFixed(d)}°${v > 0 ? 'N' : 'S'}`);
export function centerLon(v) {
  const { stage } = ctx, g = stage.globe, go = () => { if (g.lon0 !== v) { g.setCenterLon(v); stage.rebuild(); } };
  if (g.unfold === 0 && !stage.unfolded) go(); else stage.tween('u-lon0', 2.4, () => {}, { done: go });
}
/** 平面图跟着这一步的状态走。const fig = flatState(); 进入步骤时 fig.put(选项)，平面图里用 fig.now */
export const flatState = () => ({ now: null, put(v) { this.now = v; if (ctx.shell) ctx.shell.redrawFlat(); } });
export const CONTINENTS = [['亚洲', 47, 92], ['欧洲', 52, 22], ['非洲', 8, 20], ['北美洲', 46, -102], ['南美洲', -12, -58], ['大洋洲', -25, 134], ['南极洲', -82, 60]];
export const OCEANS = [['太平洋', 6, -146], ['大西洋', 22, -44], ['印度洋', -22, 78], ['北冰洋', 84, -20]];
export const regionLabels = (only) => [...CONTINENTS.map((c) => [c, 'region']), ...OCEANS.map((c) => [c, 'sea'])].filter(([c]) => !only || only.includes(c[0])).map(([[text, lat, lon], cls]) => ctx.stage.label({ text, lat, lon, cls, place: true, edge: .3 }));
/** 赤道和几条重要纬线 */
export function latLines(list = [0, 30, -30, 60, -60], { labels = true } = {}) {
  const { stage } = ctx;
  for (const la of list) { stage.line({ lat: la }, { color: la ? '#ffffff' : '#ff5f57', width: la ? 2.4 : 5, opacity: la ? .5 : .95 }); }
  if (labels) for (const la of list) stage.label({ text: la ? latText(la) : '0° 赤道', cls: 'deg', color: la ? '' : '#ff5f57', at(v) { const f = stage.globe.unfold; stage.globe.local(la, f > 0 ? stage.globe.lon0 - 172 : stage.rig.lon - (la ? 62 : 60), 1.01, v).applyMatrix4(stage.globe.root.matrixWorld); } });
}

// ---------- 海平面气压图层：低压偏橙，高压偏蓝，与气压带的颜色一致 ----------
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const P_STOPS = [[985, '#9c2f1f'], [996, '#e2552f'], [1005, '#f8a36a'], [1011, '#fbe3cd'], [1014, '#f4f5f2'], [1018, '#cfe2f5'], [1025, '#7db4ea'], [1035, '#2f74cc'], [1045, '#173f94']].map(([v, c]) => [v, rgb(c)]);
export function ramp(stops, v) {
  if (v <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [a, x] = stops[i - 1], [b, y] = stops[i], t = (v - a) / (b - a); return x.map((q, k) => q + (y[k] - q) * t); }
  return stops[stops.length - 1][1];
}
export const rampCss = (stops, a, b, n = 12) => `linear-gradient(90deg, ${Array.from({ length: n + 1 }, (_, i) => `rgb(${ramp(stops, a + (b - a) * i / n).map(Math.round).join(',')})`).join(',')})`;
function paintSlp(cv, month) {
  const w = 288, hh = 144, g = cv.getContext('2d'), f = air(); cv.width = w; cv.height = hh; const im = g.createImageData(w, hh);
  for (let y = 0, p = 0; y < hh; y++) for (let x = 0; x < w; x++, p += 4) { const c = ramp(P_STOPS, f.p(month, 90 - (y + .5) * 1.25, -180 + (x + .5) * 1.25)); im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 255; }
  g.putImageData(im, 0, 0); return cv;
}
/** 陆地压暗一点，再描出海岸线，看得清海陆 */
const coast = /* @__PURE__ */ once(() => {
  const m = types(), w = M.TYPE_W, hh = M.TYPE_H, cv = document.createElement('canvas'); cv.width = w; cv.height = hh; const g = cv.getContext('2d'), im = g.createImageData(w, hh);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, land = m[i] > 0, r = y * w + (x + 1) % w, l = y * w + (x + w - 1) % w, d = y < hh - 1 ? i + w : i, u = y ? i - w : i, edge = land && (!m[r] || !m[l] || !m[d] || !m[u]); if (!land) continue;
    im.data[i * 4] = edge ? 74 : 92; im.data[i * 4 + 1] = edge ? 58 : 74; im.data[i * 4 + 2] = edge ? 34 : 44; im.data[i * 4 + 3] = edge ? 235 : 66;
  }
  g.putImageData(im, 0, 0); return cv;
});
const isoCache = new Map();
const iso = (m) => { if (!isoCache.has(m)) isoCache.set(m, M.isobars(air(), m)); return isoCache.get(m); };
/** 数字压到地名时，沿等压线往两边挪多远（占整条线的比例） */
const SLIDE = [0]; for (let i = 1; i <= 24; i++) SLIDE.push(i * .012, -i * .012);
/** 海平面气压：颜色 + 等压线 + 数字。avoid(纬度, 经度)：这里不放数字。set(月) 换月份；show(v) 显隐 */
export function pressure(month, { opacity = .9, shown = true, lines = true, numbers = true, avoid = null } = {}) {
  const { stage } = ctx, c = [document.createElement('canvas'), document.createElement('canvas')]; let a = 0; const L = c.map((cv, i) => stage.layer(paintSlp(cv, month), { opacity: i || !shown ? 0 : opacity, relief: .2 }));
  const co = stage.layer(coast(), { opacity: shown ? 1 : 0, relief: 0 }); let ln = null, tags = []; const o = { month, shown };
  const draw = () => {
    if (ln) ln.remove(); tags.forEach((t) => t.remove()); tags = []; ln = null; if (!lines || !o.shown) return;
    ln = stage.lines(iso(o.month).map((e) => e.line), { color: '#14264a', width: 3, opacity: .8 });
    if (!numbers) return; const put = [];
    for (const e of iso(o.month).slice().sort((x, y) => y.line.length - x.line.length)) for (const f0 of [.3, .72]) { const f = avoid ? SLIDE.map((d) => f0 + d).find((x) => x > .02 && x < .98 && !avoid(...e.line[Math.floor(e.line.length * x)])) : f0; if (f === undefined) continue; const [la, lo] = e.line[Math.floor(e.line.length * f)]; if (e.line.length < 24 || Math.abs(la) > 70 || put.length > 22 || put.some(([x, y]) => Math.hypot(x - la, (y - lo) * .8) < 22)) continue; put.push([la, lo]); tags.push(stage.label({ text: String(e.v), lat: la, lon: lo, cls: 'iso', edge: .35 })); }
  };
  draw(); stage.tick(() => tags.forEach((t) => { const v = !underPlate(t, 3); if (v !== t.shown) t.show(v); }));
  o.set = (m, d = .8) => { if (m === o.month) return o; o.month = m; const b = 1 - a; paintSlp(c[b], m); L[b].update(); if (o.shown) { L[b].fade(opacity, d); L[a].fade(0, d); } a = b; draw(); return o; };
  o.show = (v, d = .6) => { o.shown = v; L[a].fade(v ? opacity : 0, d); co.fade(v ? 1 : 0, d); draw(); return o; };
  return o;
}
export const pressureScale = () => ctx.stage.overlay(h('div.scale', null, '海平面气压（百帕）', h('i', { style: { background: rampCss(P_STOPS, 990, 1040) } }), h('div', null, h('span', null, '990 低'), h('span', null, '1015'), h('span', null, '高 1040'))));
/** 标出气压中心，位置和数值都从当月数据里找 */
export function centers(month, { shown = true, value = true, flat = {} } = {}) {
  const { stage } = ctx, f = air(), C = M.CENTERS[month], L = C.map((c) => { const q = M.centerIn(f, month, c); return stage.label({ html: `<b>${c.hi ? '高' : '低'}</b><em>${c.name}${c.alt ? `<br><small>${c.alt}</small>` : ''}${value ? `<br><small>${Math.round(q.p)} 百帕</small>` : ''}</em>`, lat: q.lat, lon: q.lon, cls: `center ${c.hi ? 'hi' : 'lo'}`, shown, edge: .15 }); });
  const side = () => L.forEach((l, i) => { const s = stage.unfolded ? flat[C[i].name] || C[i].flat : C[i].left ? 'left' : ''; l.el.classList.toggle('left', s === 'left'); l.el.classList.toggle('below', s === 'below'); }); side();
  const off = stage.tick(side), own = { hits: (x, y, w) => L.some((l) => l.visible && boxHit(l, x, y, w)) }; plates.add(own); stage.own({ remove: () => plates.delete(own) });
  return { show(v) { L.forEach((l) => l.show(v)); return this; }, remove() { off(); plates.delete(own); L.forEach((l) => l.remove()); } };
}
/** 名牌下面压着的等压线数字和地名不显示，免得两层字叠在一起 */
const plates = new Set();
const boxHit = (l, x, y, w) => { const em = l.el.firstChild.lastChild, W = em.offsetWidth, H = em.offsetHeight, r = ctx.stage.size.rem, c = l.el.classList, q = l.xy; if (!q) return false; const x0 = c.contains('below') ? q.x - W / 2 : c.contains('left') ? q.x - 3.8 * r - W : q.x + 3.8 * r, y0 = c.contains('below') ? q.y + 3.6 * r : q.y - H / 2; return (x + w > x0 && x - w < x0 + W && y + 1.8 * r > y0 && y - 1.8 * r < y0 + H) || Math.hypot(x - q.x, y - q.y) < 3 * r + w * .7; };
export const underPlate = (l, w) => !!l.xy && [...plates].some((p) => p.hits(l.xy.x, l.xy.y, w * ctx.stage.size.rem));
export const MONTHS = [[0, '1 月'], [6, '7 月'], [11, '12 月']];
export const monthTag = (m) => { const el = ctx.stage.overlay(h('div.big-tag', null, `${m + 1} 月`)); el.put = (k) => { el.textContent = `${k + 1} 月`; }; return el; };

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
  const { stage } = ctx, f = air(); let seed = 11; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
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

// ---------- 贴在地面上的大箭头 ----------
/** pts：[[纬度, 经度], …]，从尾到头；w：宽度（度） */
export function bigArrow(pts, { color = '#5ccbff', w = 4, opacity = .92, r = 1.016 } = {}) {
  const { stage } = ctx, N = 48, P = [], at = (t) => { // 三次样条过点
    const n = pts.length - 1, x = Math.min(n - 1e-6, t * n), i = Math.floor(x), f = x - i, g = (k) => pts[Math.max(0, Math.min(n, k))];
    return [0, 1].map((d) => { const a = g(i - 1)[d], b = g(i)[d], c = g(i + 1)[d], e = g(i + 2)[d]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f * f * f); });
  };
  for (let i = 0; i <= N; i++) P.push(at(i / N));
  let L = 0; const len = [0]; for (let i = 1; i <= N; i++) { const c = Math.cos(P[i][0] * Math.PI / 180); L += Math.hypot(P[i][0] - P[i - 1][0], (P[i][1] - P[i - 1][1]) * c); len.push(L); }
  const head = Math.min(L * .4, w * 2.1), pos = [], run = [], idx = [];
  const rib = (i, half) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], c = Math.max(.15, Math.cos(P[i][0] * Math.PI / 180)), dy = b[0] - a[0], dx = (b[1] - a[1]) * c, d = Math.hypot(dx, dy) || 1; for (const s of [-1, 1]) { pos.push(P[i][0] + s * dx / d * half, P[i][1] - s * dy / d * half / c, r); run.push(len[i] / L); } };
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

// ---------- 演示用的小部件 ----------
/** 说明卡：put(标题, 说明, 左边竖条的颜色) */
export function card() { const a = h('b'), b = h('span'), el = h('div.card', null, a, b); el.put = (t, x, c) => { a.textContent = t; b.textContent = x; el.style.setProperty('--c', c || 'var(--surface-3)'); return el; }; return el; }
/** 过几秒再做 f。同名的后一次会顶掉前一次，连点按钮不会乱 */
export const after = (sec, f, key = 'after') => ctx.stage.tween(key, sec, () => {}, { easing: (x) => x, done: f });
