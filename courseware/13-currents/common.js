// 《洋流》各场景共用的部件：数据、颜色图层、流动的海水、箭头、漂流瓶、练习。
import { THREE, GEO_GLSL, geoUniforms } from '../../shared/globe/stage.js';
import { h, button } from '../../shared/shell/ui.js';
import * as O from './ocean.js';
import { CURRENTS, GYRES, MONSOON, AT_FULL, byId } from './currents.js';
import yearBin from './assets/flow_year.bin';
import indianBin from './assets/flow_indian.bin';
import sstBin from './assets/sst.bin';
import windBin from './assets/wind.bin';

export const ctx = {}; // { shell, stage }，index.js 里填
export { THREE, O, CURRENTS, GYRES, MONSOON, AT_FULL, byId };
export const bytes = (url) => { const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
export const once = (f) => { let v; return () => v || (v = f()); };
export const sea = /* @__PURE__ */ once(() => O.flowGrid(bytes(yearBin), O.YEAR));
export const indian = /* @__PURE__ */ once(() => O.flowGrid(bytes(indianBin), O.INDIAN));
const sstBytes = /* @__PURE__ */ once(() => bytes(sstBin)), sstOf = {};
/** 海面水温：0 年平均，1 一月，2 七月 */
export const sst = (k = 0) => sstOf[k] || (sstOf[k] = O.scalarGrid(sstBytes(), k * 720 * 360, O.decSst));
export const dev = /* @__PURE__ */ once(() => O.anomalyByLat(sst(0)));
export const wind = /* @__PURE__ */ once(() => O.windGrid(bytes(windBin)));

export const WARM = '#ff6f5b', COLD = '#4fa8ff', HOME_LON = -160; // 展开时以 160°W 居中，三个大洋都是完整的
export const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const round = (v, d = 0) => { const s = v.toFixed(d); return (Number(s) === 0 ? (0).toFixed(d) : s).replace('-', '−'); };
export const note = (t, cls = '') => ctx.stage.overlay(h('div.stage-note.boxed', { html: t, class: cls }));
export const CREDIT = '表层洋流：NOAA 全球漂流浮标计划，多年平均';
export const CREDIT_SST = '海面水温：NOAA OISST，1991—2020 年平均';
export const LANDS = [['亚洲', 47, 92], ['欧洲', 52, 22], ['非洲', 8, 20], ['北美洲', 46, -102], ['南美洲', -12, -58], ['大洋洲', -25, 134], ['南极洲', -82, 60]];
export const SEAS = [['太平洋', 2, -150], ['大西洋', 20, -38], ['印度洋', -18, 78], ['北冰洋', 84, -20]];
export const places = (skip = []) => [...LANDS.map((c) => [c, 'region']), ...SEAS.map((c) => [c, 'sea'])].filter(([c]) => !skip.includes(c[0])).map(([[text, lat, lon], cls]) => ctx.stage.label({ text, lat, lon, cls, place: true, edge: .3 }));
/** 展开后的地图以哪条经线居中。没收拢时等收拢完再换 */
export function centerLon(v) {
  const { stage } = ctx, g = stage.globe, go = () => { if (g.lon0 !== v) { g.setCenterLon(v); stage.rebuild(); } };
  if (g.unfold === 0 && !stage.unfolded) go(); else stage.tween('u-lon0', 2.4, () => {}, { done: go });
}
let spot = {}; // 这一步正在看哪里
/** 移到某个海区。地球上转过去，展开的地图上平移并放大 */
export function go(view, dur = 1.5) {
  const { stage } = ctx; spot = { lat: 0, fit: .96, ...(view || spot) }; if (!stage.unfolded) { stage.view(spot, dur); return; }
  const { rig, size, region } = stage, F = size.h / 2 / Math.tan(stage.camera.fov * O.D2R / 2), zoom = spot.full ? 1 : 1.45 * Math.max(1, spot.fit), fit = rig.fitFlat() * zoom, d = Math.sqrt(1 + (F / (fit * Math.min(region.w, region.h) / 2)) ** 2), px = F / (d - 1) * O.D2R;
  const keep = (v, map, box) => Math.max(-1, Math.min(1, v / Math.max(1, (map - box) / 2))) * Math.max(0, (map - box) / 2), dl = ((spot.lon - stage.globe.lon0 + 180) % 360 + 360) % 360 - 180;
  stage.view({ lat: 0, lon: stage.globe.lon0, roll: 0, fit, offX: -keep(dl * px, 360 * px, region.w) / size.rem + (spot.offX || 0), offY: keep(spot.lat * px, 180 * px, region.h) / size.rem + (spot.lat > 45 ? 14 : 0) }, dur);
}
/** 一步开头：换中央经线、外观和视角 */
export function globeAt({ lon0 = HOME_LON, ...view }, look) { const { stage } = ctx; centerLon(lon0); stage.base({ uDim: .82, ...look }, .6); spot = { roll: 0, fit: .96, ...view }; stage.home(spot); if (stage.unfolded) go(null); }
/** 有些步骤没有地球，就藏起“立体图 / 平面图”按钮 */
export function flatOk(v) { const { shell } = ctx; shell.app.classList.toggle('no-view', !v); if (!v && shell.flat) shell.setFlat(false); }
export function onSize(el, f) { const o = new ResizeObserver(f); o.observe(el); ctx.stage.own({ remove() { o.disconnect(); } }); }
/** 剖面画面按容器的长宽比取景：窄了往上下多露，宽了往两边多露，不裁掉文字 */
export function fitBox(box, W, H) {
  const svg = box.querySelector('svg'), f = () => { const r = box.getBoundingClientRect(); if (!r.height) return; const a = r.width / r.height; svg.setAttribute('viewBox', (a < W / H ? [0, H - W / a, W, W / a] : [(W - H * a) / 2, 0, H * a, H]).map((v) => v.toFixed(1)).join(' ')); };
  f(); onSize(box, f);
}

/**
 * 剖面画板：画布按 1260 × 912 设计，窗口比例不同时往四周多露，不裁文字。
 * draw(g, dt, v) 每帧调用，v 是看得见的范围 { x0, x1, y0, y1 }
 */
export function board(draw) {
  const { stage } = ctx, W = 1260, H = 912; flatOk(false); stage.base({ uDim: .3 }); const cv = h('canvas'), box = stage.overlay(h('div.scene-box', null, cv)), g = cv.getContext('2d'); let v = { x0: 0, x1: W, y0: 0, y1: H }, d = 1;
  const size = () => { const r = box.getBoundingClientRect(); if (!r.width) return; d = Math.min(1.5, window.devicePixelRatio || 1); cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); const k = Math.min(r.width / W, r.height / H), w = r.width / k, t = r.height / k; v = { x0: (W - w) / 2, x1: (W + w) / 2, y0: H - t, y1: H, k: k * d }; };
  size(); onSize(box, size); stage.tick((dt) => { if (!v.k) return; g.setTransform(v.k, 0, 0, v.k, -v.x0 * v.k, -v.y0 * v.k); g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'; draw(g, Math.min(.05, dt), v); }); return { box, cv, get view() { return v; } };
}
/** 画布上的文字。halo：描边颜色 */
export function write(g, t, x, y, { size = 30, c = '#fff', w = 600, align = 'center', halo } = {}) { g.font = `${w} ${size}px ${getFont()}`; g.textAlign = align; g.textBaseline = 'middle'; if (halo) { g.strokeStyle = halo; g.lineWidth = size * .26; g.strokeText(t, x, y); } g.fillStyle = c; g.fillText(t, x, y); }
const getFont = /* @__PURE__ */ once(() => getComputedStyle(document.body).fontFamily);
/** 画布上的直箭头，从 (x, y) 出发 */
export function pointer(g, x, y, dx, dy, w, c) { const L = Math.hypot(dx, dy); if (L < 4) return; const ux = dx / L, uy = dy / L, hd = Math.min(L * .6, w * 2.7); g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx - ux * hd, y + dy - uy * hd); g.stroke(); g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx - ux * hd - uy * hd * .62, y + dy - uy * hd + ux * hd * .62); g.lineTo(x + dx - ux * hd + uy * hd * .62, y + dy - uy * hd - ux * hd * .62); g.fill(); g.lineCap = 'round'; }

// ---------- 颜色 ----------
export const stops = (l) => l.map(([v, c]) => [v, rgb(c)]);
export const T_STOPS = stops([[-2, '#4a3f9a'], [2, '#3f62bd'], [7, '#3f97d6'], [12, '#6cc3d8'], [17, '#b9e3b4'], [21, '#f6e58a'], [25, '#f9ae4c'], [28, '#ec6a35'], [31, '#b92a2c']]);
export const D_STOPS = stops([[-7, '#16469c'], [-3.5, '#3f86d8'], [-1.2, '#a6cdee'], [0, '#eef2f2'], [1.2, '#f8cfae'], [3.5, '#ee7d4c'], [7, '#b51f2c']]);
export function ramp(st, v) {
  if (v <= st[0][0]) return st[0][1];
  for (let i = 1; i < st.length; i++) if (v <= st[i][0]) { const [a, x] = st[i - 1], [b, y] = st[i], t = (v - a) / (b - a); return x.map((q, k) => q + (y[k] - q) * t); }
  return st[st.length - 1][1];
}
export const rampCss = (st, a, b, n = 14) => `linear-gradient(90deg, ${Array.from({ length: n + 1 }, (_, i) => `rgb(${ramp(st, a + (b - a) * i / n).map(Math.round).join(',')})`).join(',')})`;
export const legend = (title, st, a, b, marks) => ctx.stage.overlay(h('div.scale', null, title, h('i', { style: { background: rampCss(st, a, b) } }), h('div', null, marks.map((m) => h('span', null, m)))));
/** 把 0.5° 网格画成图层用的画布。f(行, 列) 返回颜色 [r, g, b] 或 null（陆地，透明） */
export function paint(cv, f, w = 720, hh = 360, alpha = 255) {
  cv.width = w; cv.height = hh; const g = cv.getContext('2d'), im = g.createImageData(w, hh), d = im.data;
  for (let i = 0, p = 0; i < hh; i++) for (let j = 0; j < w; j++, p += 4) { const c = f(i, j); if (!c) continue; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = c[3] === undefined ? alpha : c[3]; }
  // 把岸边的颜色往陆地一侧抹一格，插值时不会露出底图的缝
  const s = d.slice(); for (let i = 1; i < hh - 1; i++) for (let j = 0; j < w; j++) { const p = (i * w + j) * 4; if (s[p + 3]) continue; for (const q of [p - 4, p + 4, p - w * 4, p + w * 4]) if (s[q + 3]) { d[p] = s[q]; d[p + 1] = s[q + 1]; d[p + 2] = s[q + 2]; d[p + 3] = 1; break; } }
  g.putImageData(im, 0, 0); return cv;
}
const canv = {}; // 画一次就留着
const cached = (key, f) => canv[key] || (canv[key] = paint(document.createElement('canvas'), f));
export const sstCanvas = (k = 0) => cached('t' + k, (i, j) => { const t = sst(k).raw(i, j); return t === t ? ramp(T_STOPS, t) : null; });
export const devCanvas = () => cached('d', (i, j) => { const t = sst(0).raw(i, j), m = dev().row[i]; return t === t && m === m ? ramp(D_STOPS, t - m) : null; });
export const layer = (cv, opacity = .85, o) => ctx.stage.layer(cv, { opacity, ...o });
export const sstLegend = (t = '海面水温') => legend(t, T_STOPS, -2, 31, ['0 ℃', '10 ℃', '20 ℃', '30 ℃']);
export const devLegend = () => legend('和同纬度的平均水温相比', D_STOPS, -7, 7, ['偏低 7 ℃', '一样', '偏高 7 ℃']);

// ---------- 流动的线：海水、风 ----------
const STEPS = 22;
const FLOW_VERT = `${GEO_GLSL}
attribute vec2 corner; attribute vec4 aSeg; attribute vec4 aRun; attribute vec3 aCol;
uniform float uTime, uWidth, uTail, uRate; uniform vec2 uView; varying float vA, vE; varying vec3 vC;
void main() {
  vE = corner.y; vA = 0.; vC = aCol; gl_Position = vec4(2., 2., 2., 1.); if (aRun.w <= 0.) return;
  vec3 p = vec3(aSeg.xy, 1.012), q = vec3(aSeg.zw, 1.012); float lo = degrees(uLon0), f = geoFacing(p);
  if (f <= 0.02 || abs(geoWrap(p.y - lo) - geoWrap(q.y - lo)) > 90.) return;
  float s = mix(aRun.x, aRun.y, corner.x), head = fract(uTime * uRate + aRun.z) * (1. + uTail), k = (s - head + uTail) / uTail;
  float k0 = (aRun.y - head + uTail) / uTail, k1 = (aRun.x - head + uTail) / uTail; if (k0 < 0. || k1 > 1.) return;
  mat4 M = projectionMatrix * modelViewMatrix; vec4 a = M * vec4(geoLocal(p), 1.), b = M * vec4(geoLocal(q), 1.);
  vec2 d = (b.xy / b.w - a.xy / a.w) * uView; float L = length(d); if (L < 1e-5) return; d /= L; k = clamp(k, 0., 1.);
  vec4 c = corner.x < .5 ? a : b; c.xy += (vec2(-d.y, d.x) * corner.y + d * (corner.x * 2. - 1.) * .35) * uWidth * (.4 + .6 * k) / uView * c.w;
  gl_Position = c; vA = step(s, head + .03) * k * k * smoothstep(.02, .22, f) * aRun.w;
}`;
const FLOW_FRAG = `precision highp float; varying float vA, vE; varying vec3 vC; uniform float uOpacity;
void main() { float a = vA * uOpacity * (1. - smoothstep(.55, 1., abs(vE))); if (a < .004) discard; gl_FragColor = vec4(vC, a); }`;
const WHITE = [1, 1, 1], SEA_C = [.72, .95, 1];
/** 暖流红、寒流蓝：按水温比同纬度的平均高还是低上色 */
export const warmCold = (la, lo) => { const d = dev().at(la, lo); if (d !== d) return SEA_C; const t = Math.min(1, Math.max(0, (Math.abs(d) - .5) / 1.8)), c = d > 0 ? [1, .42, .32] : [.28, .62, 1]; return WHITE.map((w, i) => w + (c[i] - w) * t); };
/**
 * 沿真实流场流动的线。field(纬度, 经度, 月) 返回 [向东, 向北] 或 null；reach(速度) 是一条线有多少度长
 * box：{ lat, lon, dlat, dlon }，这一带多撒一些
 */
export function flow({ field, month, count = 3000, color, width = 5.5, opacity = .95, box, share = .6, reach = (v) => 19 * Math.pow(v, .55), weight = (v) => Math.min(1, .3 + v * 3), rate = .2, seed = 11 } = {}) {
  const { stage } = ctx; let sd = seed; const rnd = () => ((sd = sd * 16807 % 2147483647) - 1) / 2147483646, col = color || (() => SEA_C);
  field = field || ((la, lo) => sea().at(la, lo)); const seeds = [];
  for (let i = 0, g = 0; seeds.length < count && g < count * 12; g++) {
    const p = box && i < count * share ? [box.lat + (rnd() * 2 - 1) * box.dlat, box.lon + (rnd() * 2 - 1) * box.dlon, rnd()] : [Math.asin(rnd() * 1.94 - .97) * 180 / Math.PI, rnd() * 360 - 180, rnd()];
    if (field(p[0], p[1], month || 0)) { seeds.push(p); i++; }
  }
  const n = seeds.length * STEPS;
  const make = () => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
    const A = [['aSeg', 4], ['aRun', 4], ['aCol', 3]].map(([k, s]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); g.setAttribute(k, a); return a; }); g.instanceCount = n;
    const u = { ...geoUniforms(stage.globe), uTime: { value: 0 }, uWidth: { value: width }, uTail: { value: .6 }, uRate: { value: rate }, uView: { value: new THREE.Vector2(1, 1) }, uOpacity: { value: 0 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = 5; m.visible = false; stage.add(m, stage.globe.root); stage.own({ remove() { g.dispose(); m.material.dispose(); } });
    return { m, u, trace(mo) {
      const [S, R, K] = A.map((a) => a.array); let k = 0;
      for (const [la0, lo0, ph] of seeds) {
        let la = la0, lo = lo0, live = true; const c = col(la, lo), q0 = field(la, lo, mo), w = q0 ? weight(Math.hypot(...q0)) : 0;
        for (let i = 0; i < STEPS; i++, k++) {
          const q = live && field(la, lo, mo), v = q ? Math.hypot(q[0], q[1]) : 0; let la1 = la, lo1 = lo;
          if (v > 1e-4) { const L = reach(v) / STEPS; la1 = Math.max(-86, Math.min(86, la + q[1] / v * L)); lo1 = lo + q[0] / v * L / Math.max(.12, Math.cos(la * O.D2R)); } else live = false;
          S[k * 4] = la; S[k * 4 + 1] = lo; S[k * 4 + 2] = la1; S[k * 4 + 3] = lo1; R[k * 4] = i / STEPS; R[k * 4 + 1] = (i + 1) / STEPS; R[k * 4 + 2] = ph; R[k * 4 + 3] = live ? w : 0; K[k * 3] = c[0]; K[k * 3 + 1] = c[1]; K[k * 3 + 2] = c[2]; la = la1; lo = lo1;
        }
      }
      A.forEach((a) => { a.needsUpdate = true; });
    } };
  };
  let a = make(), b = null, t = 0;
  const fade = (x, v, d) => { const s = x.u.uOpacity.value; x.m.visible = true; stage.tween('flow' + x.m.id, d, (k) => { x.u.uOpacity.value = s + (v - s) * k; }, { done: () => { if (!v) x.m.visible = false; } }); };
  a.trace(month || 0); fade(a, opacity, .8);
  stage.tick((dt) => { t += dt; for (const x of [a, b]) if (x) { x.u.uTime.value = t; x.u.uWidth.value = width * stage.px; x.u.uView.value.set(stage.size.w, stage.size.h).multiplyScalar(stage.px / stage.rem10); } });
  const o = { month, on: true,
    set(mo, dur = .9) { if (mo === o.month) return o; o.month = mo; if (!b) b = make(); [a, b] = [b, a]; a.trace(mo); a.u.uOpacity.value = 0; fade(a, o.on ? opacity : 0, dur); fade(b, 0, dur); return o; },
    show(v, dur = .6) { o.on = v; fade(a, v ? opacity : 0, dur); return o; } };
  return o;
}
/** 近地面的风 */
export const windFlow = (o = {}) => flow({ field: (la, lo, m) => wind().at(la, lo, o.year ? null : m), color: () => [1, .86, .5], reach: (v) => Math.min(13, 1.5 * v), weight: (v) => Math.min(1, .25 + v / 8), width: 5, rate: .28, seed: 29, count: 2200, ...o });

// ---------- 贴在海面上的大箭头 ----------
/** pts：[[纬度, 经度], …]，从上游到下游；w：宽度（度）；dash：画成断开的几截（地图册上寒流用虚线） */
export function bigArrow(pts, { color = '#5ccbff', w = 3, opacity = .95, dash = false } = {}) {
  const { stage } = ctx, src = pts.map((p) => p.slice()); for (let i = 1; i < src.length; i++) { while (src[i][1] - src[i - 1][1] > 180) src[i][1] -= 360; while (src[i][1] - src[i - 1][1] < -180) src[i][1] += 360; }
  const N = Math.max(48, src.length * 12), P = [], at = (t) => { // 三次样条过点
    const n = src.length - 1, x = Math.min(n - 1e-6, t * n), i = Math.floor(x), f = x - i, g = (k) => src[Math.max(0, Math.min(n, k))];
    return [0, 1].map((d) => { const a = g(i - 1)[d], b = g(i)[d], c = g(i + 1)[d], e = g(i + 2)[d]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f * f * f); });
  };
  for (let i = 0; i <= N; i++) P.push(at(i / N));
  let L = 0; const len = [0]; for (let i = 1; i <= N; i++) { const c = Math.cos(P[i][0] * O.D2R); L += Math.hypot(P[i][0] - P[i - 1][0], (P[i][1] - P[i - 1][1]) * c); len.push(L); }
  const head = Math.min(L * .4, w * 2.1), ribs = [];
  const rib = (i, half) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], c = Math.max(.15, Math.cos(P[i][0] * O.D2R)), dy = b[0] - a[0], dx = (b[1] - a[1]) * c, d = Math.hypot(dx, dy) || 1; ribs.push([-1, 1].map((s) => [P[i][0] + s * dx / d * half, P[i][1] - s * dy / d * half / c, len[i] / L])); return ribs.length - 1; };
  const quads = []; let last = -1, i = 0; for (; i <= N && len[i] <= L - head; i++) { const r = rib(i, w * (.28 + .22 * len[i] / L)); if (last >= 0) quads.push([last, r]); last = r; }
  i--; last = -1; for (; i <= N; i++) { const r = rib(i, w * 1.15 * Math.max(0, 1 - (len[i] - (L - head)) / head)); if (last >= 0) quads.push([last, r]); last = r; }
  const pos = [], run = [], mid = [], idx = []; quads.forEach(([a, b], k) => { const q = [...ribs[a], ...ribs[b]], m = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4; q.forEach((v) => { pos.push(v[0], v[1], 1.016); run.push(v[2]); mid.push(m); }); idx.push(k * 4, k * 4 + 1, k * 4 + 3, k * 4, k * 4 + 3, k * 4 + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 1)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 1)); g.setIndex(idx);
  const u = { ...geoUniforms(stage.globe), uColor: { value: stage.color(color) }, uOpacity: { value: opacity }, uGrow: { value: 1.001 }, uDash: { value: dash ? Math.max(2, Math.round((L - head) / (w * 1.5))) : 0 }, uHead: { value: 1 - head / L } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GEO_GLSL}attribute float aRun, aMid; varying float vR, vF; void main(){ vR = aRun; vF = geoFacing(position); vec3 p = vec3(position.x, geoWrap(aMid - degrees(uLon0)) + position.y - aMid, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(geoLocalA(p), 1.); }`,
    fragmentShader: 'precision highp float; varying float vR, vF; uniform vec3 uColor; uniform float uOpacity, uGrow, uDash, uHead; void main(){ if (vR > uGrow) discard; if (uDash > 0. && vR < uHead && fract(vR / uHead * uDash) > .72) discard; gl_FragColor = vec4(uColor, uOpacity * smoothstep(0., .15, vF) * (.45 + .55 * smoothstep(0., .4, vR))); }' }));
  m.frustumCulled = false; m.renderOrder = 6; stage.add(m, stage.globe.root); stage.own({ remove() { g.dispose(); m.material.dispose(); } });
  const o = { grow(d = 1.2, delay = 0) { m.visible = true; u.uGrow.value = 0; stage.tween(null, d, (t) => { u.uGrow.value = t * 1.001; }, { delay }); return o; }, show(v) { m.visible = v; stage.touch(); return o; }, dim(v) { u.uOpacity.value = v; stage.touch(); return o; } };
  return o;
}
/** 画出几支有名字的洋流。暖流红色实线，寒流蓝色虚线 */
export function named(ids, { w = 2.6, names = true, grow = 1.2, each = .25, nameOf, at = {} } = {}) {
  const list = ids.map((id) => { const c = byId(id), col = c.kind === 'warm' ? WARM : COLD, a = bigArrow(c.path, { color: col, w, dash: c.kind === 'cold' }), l = names ? ctx.stage.label({ text: nameOf ? nameOf(c) : c.name, lat: (at[id] || c.at)[0], lon: (at[id] || c.at)[1], cls: 'cur', color: col, edge: .12 }) : null; return { c, a, l }; });
  const o = { list, show(v) { list.forEach((x) => { x.a.show(v); if (x.l) x.l.show(v); }); return o; }, play() { list.forEach((x, i) => { x.a.grow(grow, i * each); if (x.l) x.l.show(true); }); return o; }, only(pick) { list.forEach((x) => { const on = !pick || pick(x.c); x.a.show(on); if (x.l) x.l.show(on); }); return o; } };
  if (grow) o.play(); return o;
}

// ---------- 漂流瓶 ----------
const BOTTLE = '<svg viewBox="0 0 40 72" width="100%"><path d="M15 3h10v13c0 5 9 8 9 18v30a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V34c0-10 9-13 9-18z" fill="#bfeedd" stroke="#fff" stroke-width="3"/><path d="M13 36h14v24H13z" fill="#fff6d8"/><path d="M15 43h10M15 49h10M15 55h7" stroke="#8a6b32" stroke-width="2"/><path d="M14 1h12v8H14z" fill="#b07a3c"/></svg>';
const DUCK = '<svg viewBox="0 0 64 56" width="100%"><path d="M8 34c0-5 4-7 8-6 4 2 9 3 13 1-6-3-9-8-9-13C20 8 26 3 33 3s13 5 13 13c0 6-3 9-2 13 8 2 14 7 14 13 0 8-10 12-24 12S8 48 8 34z" fill="#ffd23f" stroke="#fff" stroke-width="3"/><path d="M45 15l14 3c0 5-7 7-13 5z" fill="#ff8a2a"/><circle cx="37" cy="13" r="3.200" fill="#26313f"/></svg>';
/** 画面左上角的计时牌 */
export const clock = (k, v = '') => { const t = h('span', null, v), e = ctx.stage.overlay(h('div.big-tag', null, h('small', null, k), t)); return { el: e, set(x) { t.textContent = x; } }; };
export const span = (d) => { const y = Math.floor(d / 365), m = Math.floor((d % 365) / 30.4); return y ? `${y} 年${m ? ` ${m} 个月` : ''}` : `${m} 个月`; };
/** 高出水面的玩具还受风推：海流加上风速的 2%。day：从 1 月 10 日起第几天 */
export const withWind = (day) => { const m = (day / 30.4 + .3) % 12 - .5; return { at(la, lo) { const c = sea().at(la, lo); if (!c) return null; const w = wind().at(la, lo, m); return [c[0] + w[0] * .02, c[1] + w[1] * .02]; } }; };
/** 一组漂流的东西。一天算一步，随机数的种子固定，每次播放都一样。rate：一秒等于多少天；jitter：涡旋的随机扰动（度/√天） */
export function drifters({ rate = 45, jitter = .3, limit = 8, onTime, field } = {}) {
  const { stage } = ctx, list = [], HUES = ['#ffc846', '#7ee0a2', '#ff9ad5', '#9ad0ff', '#ffa36b', '#d7b3ff', '#f4f7a0', '#7fe8e0']; let day = 0, run = 0, acc = 0, n = 0;
  const o = { list, playing: true, rate, get days() { return day; },
    drop(la, lo, { duck, seed, icon } = {}) {
      if (list.length >= limit) o.take(list[0]); const c = HUES[n % HUES.length]; n++;
      const e = { la, lo, pla: la, plo: lo, km: 0, path: [[la, lo]], c, rnd: O.random(seed || n * 7 + 3) }; e.line = stage.lines([[[la, lo], [la, lo + .01]]], { color: c, width: 6, r: 1.006, order: 5 }); e.mark = stage.label({ html: `<i class="drop${duck || icon ? ' duck' : ''}">${icon || (duck ? DUCK : BOTTLE)}</i>`, lat: la, lon: lo, cls: 'bottle', r: 1.01, edge: .05 }); list.push(e); return e;
    },
    take(e) { e.line.remove(); e.mark.remove(); list.splice(list.indexOf(e), 1); stage.touch(); },
    clear() { list.slice().forEach(o.take); day = run = 0; if (onTime) onTime(0); } };
  stage.tick((dt) => {
    if (!o.playing || !list.length) return; run += dt * o.rate; acc += dt;
    while (run >= 1) { run--; day++; const f = field ? field(day) : sea(); for (const e of list) { e.pla = e.la; e.plo = e.lo; e.km += O.drift(f, e, 1, { jitter, rnd: e.rnd }); const p = e.path[e.path.length - 1]; if (Math.hypot(e.la - p[0], (e.lo - p[1]) * Math.cos(e.la * O.D2R)) > .6) { e.path.push([e.la, e.lo]); if (e.path.length > 1200) e.path.shift(); e.dirty = true; } } }
    for (const e of list) { let d = e.lo - e.plo; if (d > 180) d -= 360; if (d < -180) d += 360; e.mark.lat = e.pla + (e.la - e.pla) * run; e.mark.lon = e.plo + d * run; }
    if (acc > .14) { acc = 0; list.forEach((e) => { if (e.dirty && e.path.length > 1) { e.line.set([e.path]); e.dirty = false; } }); if (onTime) onTime(day); }
  });
  return o;
}

/** 讲解卡：几行“名目 + 内容”。set 换内容 */
export function facts(...rows) {
  const el = h('div.facts'); el.set = (...l) => { el.replaceChildren(...l.map(([k, v]) => h('div', null, h('div.k', null, k), h('div.v', { html: v })))); return el; }; return el.set(...rows);
}
/** 一排按钮里选一个。items：[文字, 选中时做什么]；first 是进入时选中的 */
export function picks(items, { cols = 2, first = 0 } = {}) {
  const el = h(`div.grid.c${cols}`, null, items.map(([t], i) => button(t, () => el.pick(i))));
  el.pick = (i) => { [...el.children].forEach((b, k) => b.classList.toggle('on', k === i)); items[i][1](i); }; if (first !== null) el.pick(first); return el;
}
/** 播放、暂停按钮 */
export function playButton(on, onChange, [go, stop] = ['播放', '暂停']) { const b = button(on ? stop : go, () => b.put(!b.state, true), { kind: 'primary', icon: on ? 'pause' : 'play' }); b.state = on; b.put = (v, tell) => { if (b.state !== v) { b.state = v; b.set(v ? stop : go, v ? 'pause' : 'play'); } if (tell) onChange(v); }; return b; }
/** 平面图按钮：展开成世界地图，并放大到这一步讲的海区。点“重置”看全图 */
export const unfold = (v) => { const { stage } = ctx; if (stage.unfolded !== v) stage.unfold(v); if (v) go(null, 2.2); };
ctx.sea = sea;
