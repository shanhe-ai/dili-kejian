// 箭头、环流气流、等压面。形状都从 calc.js 和路线算出来，立体图和平面图用同一组数据。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { PAIR, mix } from './calc.js';

const T = { value: 0 };
/** 这一步里要有会流动的东西时调用一次（arrow、ring 会自动调用） */
function run() { const { stage } = ctx; if (stage._flowOn) return; stage._flowOn = true; const off = stage.tick((dt) => { T.value += dt; }); stage.own({ remove() { stage._flowOn = false; off(); } }); }
const FRAG = /* glsl */`precision highp float; varying float v, s, hd; uniform vec3 uCol; uniform float uA, uT, uGo; uniform float uLen;
void main(){ float a = abs(v), w = max(fwidth(v), .001), nz = sqrt(max(0., 1. - v * v)); float e = 1. - smoothstep(1. - w * 1.5, 1., a); vec3 c = uCol * (.66 + .44 * nz) + pow(max(0., 1. - abs(v + .34) * 2.2), 3.) * .20;
  float p = fract(s * 3.2 - uT * .9); c += uGo * .24 * smoothstep(.0, .5, p) * smoothstep(1., .55, p) * (1. - hd) ; c = mix(c, uCol * .42, smoothstep(.80, .94, a) * .75); gl_FragColor = vec4(c, e * uA * smoothstep(0., .10, s / uLen + .02)); }`;

/**
 * 一支粗箭头。pts：[[x, y, z], …]；w：杆的宽度；flat：躺在水平面里（默认立在正面）。
 * 返回 { set({ w, pts }), show(0–1, 秒), grow(秒), obj }。w 很小时整支隐藏
 */
export function arrow({ pts, w = .1, color, alpha = 1, flat = false, order = 12, head = 1.9, parent }) {
  const { stage } = ctx; run(); const N = 40, g = new THREE.BufferGeometry(), n = (N + 1) * 2 + 4, pos = new Float32Array(n * 3), at = { av: new Float32Array(n), al: new Float32Array(n), ah: new Float32Array(n) }, ix = [];
  for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); const q = (N + 1) * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); for (const k in at) g.setAttribute(k, new THREE.BufferAttribute(at[k], 1)); g.setIndex(ix);
  const u = { uCol: { value: stage.color(color) }, uA: { value: alpha }, uT: T, uGo: { value: 1 }, uLen: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: !flat, side: THREE.DoubleSide, vertexShader: 'attribute float av, al, ah; varying float v, s, hd; void main(){ v = av; s = al; hd = ah; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FRAG }));
  m.frustumCulled = false; m.renderOrder = order; (parent ? stage.add(m, parent) : stage.add(m)); stage.own({ remove() { g.dispose(); m.material.dispose(); } });
  const o = { obj: m, u, pts, w, p: 1, a: alpha };
  const draw = () => {
    const P = o.pts, seg = [0]; for (let i = 1; i < P.length; i++) seg.push(seg[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
    const L = seg[seg.length - 1] * o.p, W = o.w, hl = Math.min(W * 1.55, L * .6), body = Math.max(L - hl, 0); m.visible = W > .004 && L > .01 && u.uA.value > .01; if (!m.visible) return; u.uLen.value = L;
    const pt = (d) => { let i = 1; while (i < P.length - 1 && seg[i] < d) i++; const k = (d - seg[i - 1]) / Math.max(seg[i] - seg[i - 1], 1e-6); return [0, 1, 2].map((c) => mix(P[i - 1][c], P[i][c], k)); };
    const side = (a, b) => { const x = b[0] - a[0], y = flat ? b[2] - a[2] : b[1] - a[1], l = Math.hypot(x, y) || 1; return flat ? [-y / l, 0, x / l] : [-y / l, x / l, 0]; };
    const put = (i, p, n_, h, v, s, hd) => { for (let c = 0; c < 3; c++) pos[i * 3 + c] = p[c] + n_[c] * h * v; at.av[i] = v; at.al[i] = s; at.ah[i] = hd; };
    for (let i = 0; i <= N; i++) { const d = body * i / N, p = pt(d), a = pt(Math.max(0, d - .01)), b = pt(Math.min(L, d + .01)), n_ = side(a, b); put(i * 2, p, n_, W / 2, -1, d, 0); put(i * 2 + 1, p, n_, W / 2, 1, d, 0); }
    const a = pt(body), b = pt(L), n_ = side(a, b), H = W * head / 2; put(q, a, n_, H, -1, body, 1); put(q + 1, a, n_, H, 1, body, 1); put(q + 2, b, n_, .0001, -.6, L, 1); put(q + 3, b, n_, .0001, .6, L, 1);
    for (const k of ['position', 'av', 'al', 'ah']) g.attributes[k].needsUpdate = true; stage.touch();
  };
  o.draw = draw; o.set = (s) => { if (s.w !== undefined) o.w = s.w; if (s.pts) o.pts = s.pts; draw(); return o; };
  o.show = (v, dur = .5) => { const a = u.uA.value; stage.tween(null, dur, (t) => { u.uA.value = mix(a, v, t); draw(); }); return o; };
  o.grow = (dur = 1, delay = 0) => { o.p = .001; u.uA.value = o.a; draw(); stage.tween(null, dur, (t) => { o.p = Math.max(t, .001); draw(); }, { delay }); return o; };
  o.mid = (k = .5) => { const P = o.pts, i = (P.length - 1) * k, a = Math.floor(i), b = Math.min(P.length - 1, a + 1); return [0, 1, 2].map((c) => mix(P[a][c], P[b][c], i - a)); };
  draw(); return o;
}

// ---------- 环流 ----------
/**
 * 一圈环流的路线，从热处近地面出发：0 上升、1 高空、2 下沉、3 近地面。
 * hot、cold：热处和冷处的 x；lo、hi：近地面和高空的高度；floor(x)：贴着地面起伏时给出地面高度
 */
export function loop({ hot, cold, lo = .10, hi = .92, r = .16, floor }) {
  const out = [], s = Math.sign(cold - hot), n = 26, add = (x, y, k, c) => out.push({ x, y, k, c }), F = floor || (() => 0), q = r * 1.25;
  const rise = [hot, F(hot) + lo + r], arc = (cx, cy, a0, a1, k0, k1, c) => { for (let i = 1; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; add(cx + s * Math.cos(a) * q, cy + Math.sin(a) * r, i <= 4 ? k0 : k1, c); } }, H = Math.PI / 2;
  add(...rise, 0, 1); for (let i = 1; i <= n; i++) add(hot, mix(rise[1], hi - r, i / n), 0, 1);
  arc(hot + s * q, hi - r, Math.PI, H, 0, 1, 1); for (let i = 1; i <= n; i++) add(mix(hot + s * q, cold - s * q, i / n), hi, 1, 1 - i / n);
  arc(cold - s * q, hi - r, H, 0, 1, 2, 0); const dn = F(cold) + lo + r; for (let i = 1; i <= n; i++) add(cold, mix(hi - r, dn, i / n), 2, 0);
  for (let i = 1; i <= 8; i++) { const a = -H * i / 8, x = cold - s * q + s * Math.cos(a) * q; add(x, F(x) + lo + r + Math.sin(a) * r, i <= 4 ? 2 : 3, 0); }
  for (let i = 1; i <= n * 2; i++) { const x = mix(cold - s * q, hot + s * q, i / n / 2); add(x, F(x) + lo, 3, i / n / 2); }
  for (let i = 1; i <= 8; i++) { const a = -H - H * i / 8, x = hot + s * q + s * Math.cos(a) * q; add(x, F(x) + lo + r + Math.sin(a) * r, i <= 4 ? 3 : 0, 1); }
  return out;
}
/** 沿路线流动的一串箭头。lanes：前后几排。返回 { k: [上升, 高空, 下沉, 近地面] 的浓度, part(序号, 值, 秒), speed, set(路线) } */
export function ring({ path, lanes = [.30, -.06, -.42], width = .082, on = [1, 1, 1, 1], order = 10 }) {
  const { stage } = ctx; run(); const u = { uK: { value: new THREE.Vector4(...on) }, uS: { value: 0 }, uCell: { value: .3 }, uW: { value: 1 }, uFade: { value: 1 } }, g = new THREE.Group(); stage.add(g);
  const mt = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec4 a; attribute vec4 w; varying vec3 q; varying float al; varying float z; uniform vec4 uK; void main(){ q = a.xyz; al = dot(w, uK) * a.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 q; varying float al; uniform float uS, uCell, uFade; void main(){ float x = fract(q.x / uCell - uS), v = abs(q.y), w = max(fwidth(q.y), .001) * 1.2; float hw = x < .60 ? .36 * smoothstep(.02, .30, x) : (1. - (x - .60) / .37) * .98; hw = x > .97 ? 0. : hw; float a = smoothstep(hw + w, hw - w, v) * step(.015, hw);
      vec3 c = mix(vec3(.24, .62, 1.), vec3(1., .40, .20), smoothstep(.12, .88, q.z)); c = c * (.82 + .30 * sqrt(max(0., 1. - v * v))) + .10; c = mix(c, vec3(.06, .09, .18), smoothstep(hw - w * 2.6, hw - w * .6, v) * .55); gl_FragColor = vec4(c, a * al * uFade); }` });
  let mesh = null, sp = 1; const o = { u, speed: (v) => { sp = v; } };
  o.set = (P) => {
    const p = [], a = [], w = [], ix = [], L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)); const tot = L[L.length - 1] + Math.hypot(P[0].x - P[P.length - 1].x, P[0].y - P[P.length - 1].y); u.uCell.value = tot / Math.round(tot / .285); const M = P.length;
    for (const [li, z] of lanes.entries()) { const b0 = p.length / 3; for (let i = 0; i <= M; i++) { const c = P[i % M], pr = P[(i - 1 + M) % M], nx = P[(i + 1) % M], dx = nx.x - pr.x, dy = nx.y - pr.y, l = Math.hypot(dx, dy) || 1, s = i === M ? tot : L[i]; for (const v of [-1, 1]) { p.push(c.x - dy / l * v * width / 2, c.y + dx / l * v * width / 2, z); a.push(s + li * .11, v, c.c, li ? .62 : 1); w.push(...[0, 1, 2, 3].map((k) => (k === c.k ? 1 : 0))); } if (i) ix.push(b0 + i * 2 - 2, b0 + i * 2 - 1, b0 + i * 2, b0 + i * 2, b0 + i * 2 - 1, b0 + i * 2 + 1); } }
    if (mesh) { g.remove(mesh); mesh.geometry.dispose(); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('a', new THREE.Float32BufferAttribute(a, 4)); q.setAttribute('w', new THREE.Float32BufferAttribute(w, 4)); q.setIndex(ix); mesh = new THREE.Mesh(q, mt); mesh.frustumCulled = false; mesh.renderOrder = order; g.add(mesh); stage.touch(); return o;
  };
  o.part = (i, v, dur = .8, delay = 0) => { const k = 'xyzw'[i], a = u.uK.value[k]; stage.tween(null, dur, (t) => { u.uK.value[k] = mix(a, v, t); }, { delay }); return o; };
  o.fade = (v, dur = .5) => { const a = u.uFade.value; stage.tween(null, dur, (t) => { u.uFade.value = mix(a, v, t); }); return o; };
  o.group = g; stage.tick((dt) => { u.uS.value += dt * .62 * sp; }); stage.own({ remove() { if (mesh) mesh.geometry.dispose(); mt.dispose(); } }); return o.set(path);
}

// ---------- 等压面 ----------
/** 一叠等压面。amount：弯曲程度 0–1；heat：[甲, 乙] 的冷热偏差 */
export function sheets() {
  const { stage } = ctx, u = { uH: { value: new THREE.Vector2() }, uAmt: { value: 0 }, uA: { value: 0 } }, g = new THREE.Group(), X = 1.5, Z = .52, geo = new THREE.PlaneGeometry(2 * X, 2 * Z, 90, 6); geo.rotateX(-Math.PI / 2); stage.add(g);
  const mats = PAIR.levels.map((y0, i) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...u, uY: { value: y0 } }, vertexShader: `uniform vec2 uH; uniform float uAmt, uY; varying vec3 p; void main(){ p = position; float a = (p.x - ${PAIR.xa.toFixed(3)}) / ${PAIR.w}, b = (p.x - ${PAIR.xb.toFixed(3)}) / ${PAIR.w}, t = uH.x * exp(-a * a) + uH.y * exp(-b * b); p.y = uY + uAmt * ${PAIR.k} * t * (uY - ${PAIR.ym}); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `precision highp float; varying vec3 p; uniform float uA; void main(){ float e = smoothstep(${(Z - .018).toFixed(3)}, ${(Z - .012).toFixed(3)}, p.z), b = smoothstep(${(Z - .010).toFixed(3)}, ${(Z - .004).toFixed(3)}, -p.z), s = smoothstep(${(X - .008).toFixed(3)}, ${(X - .002).toFixed(3)}, abs(p.x)); float ln = max(e, max(b, s) * .45); gl_FragColor = vec4(mix(vec3(.62, .86, 1.), vec3(1.), ln), uA * mix(.20, 1., ln)); }` });
    const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 5 + i * .1; g.add(o); return m; });
  stage.own({ remove() { geo.dispose(); mats.forEach((m) => m.dispose()); } });
  const o = { u, heat(h) { u.uH.value.set(...h); stage.touch(); return o; }, get amt() { return u.uAmt.value; }, bend(v, dur = 1.6, delay = 0) { const a = u.uAmt.value; stage.tween('bend', dur, (t) => { u.uAmt.value = mix(a, v, t); }, { delay }); return o; }, show(v, dur = .6) { const a = u.uA.value; stage.tween('sheets', dur, (t) => { u.uA.value = mix(a, v, t); }); return o; } };
  return o;
}
