// 立体部件：大气剖面（环流圈）、气压带着色、风带箭头、高空的气流。都加在地球引擎上，离开步骤时自动撤掉。
import { THREE, GEO_GLSL, geoUniforms } from '../../shared/globe/stage.js';
import { llToVec, D2R } from '../../shared/globe/geo.js';
import * as M from './model.js';
import { ctx } from './common.js';

export const LOW = '#ff8a5c', HIGH = '#5aa8ff', UP = '#ff9440', DOWN = '#58b0ff', FLAT = '#f3f7fd';
const BASE = 1.05, radius = (lat, h) => BASE + h * (.36 - .1 * Math.abs(lat) / 90);
export const curtainPoint = (lat, h, side = 1) => llToVec(lat, side * 90, radius(lat, h));
const SETS = [{ cell: { lat: [0, 89], rise: 0 }, ks: [1, .42] }, ...M.CELLS.map((cell) => ({ cell, ks: [1, .4] }))]; // 0：单圈；1–3：低纬、中纬、高纬环流
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const C_UP = rgb(UP), C_DOWN = rgb(DOWN), C_FLAT = rgb(FLAT);

const LINE_VERT = `attribute vec2 corner; attribute vec3 aA, aB, aCa, aCb; attribute vec4 aRun; uniform vec2 uView; uniform float uWidth; varying vec3 vC; varying float vS, vE, vN; varying float vSet;
void main() { vE = corner.y; vS = mix(aRun.x, aRun.y, corner.x); vN = aRun.z; vSet = aRun.w; vC = mix(aCa, aCb, corner.x);
  mat4 M = projectionMatrix * modelViewMatrix; vec4 a = M * vec4(aA, 1.), b = M * vec4(aB, 1.); vec2 d = (b.xy / b.w - a.xy / a.w) * uView; float L = length(d); d = L > 1e-5 ? d / L : vec2(1., 0.);
  vec4 c = corner.x < .5 ? a : b; c.xy += (vec2(-d.y, d.x) * corner.y + d * (corner.x * 2. - 1.) * .3) * uWidth / uView * c.w; gl_Position = c; }`;
const LINE_FRAG = `precision highp float; varying vec3 vC; varying float vS, vE, vN, vSet; uniform float uTime, uAmt; uniform vec4 uOn, uGrow;
float pick(vec4 v) { return vSet < .5 ? v.x : vSet < 1.5 ? v.y : vSet < 2.5 ? v.z : v.w; }
void main() { if (vS > pick(uGrow)) discard; float k = 1. - fract(uTime - vS * vN); float a = pick(uOn) * (1. - smoothstep(.6, 1., abs(vE))) * mix(.6, .5 + .5 * pow(1. - k, 2.), uAmt); if (a < .004) discard; gl_FragColor = vec4(vC, a); }`;
const HEAD_VERT = `attribute vec3 aP, aT, aC; attribute vec2 aInfo; uniform vec2 uView; uniform float uWidth; uniform vec4 uOn, uGrow; varying vec3 vC; varying float vA;
float pick(vec4 v) { return aInfo.x < .5 ? v.x : aInfo.x < 1.5 ? v.y : aInfo.x < 2.5 ? v.z : v.w; }
void main() { vC = aC; vA = pick(uOn) * step(aInfo.y, pick(uGrow)); mat4 M = projectionMatrix * modelViewMatrix; vec4 a = M * vec4(aP, 1.), b = M * vec4(aP + aT * .01, 1.); vec2 d = (b.xy / b.w - a.xy / a.w) * uView; float L = length(d); d = L > 1e-5 ? d / L : vec2(1., 0.);
  a.xy += (d * position.x + vec2(-d.y, d.x) * position.y) * uWidth / uView * a.w; gl_Position = vA > .01 ? a : vec4(2., 2., 2., 1.); }`;
const HEAD_FRAG = 'precision highp float; varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC, vA); }';

/**
 * 大气剖面：始终竖在地球的左右两侧，正对观众。on：[单圈, 低纬, 中纬, 高纬] 的显示程度
 * 返回 { on(数组, 秒), grow(第几组, 秒), shift(度), speed(v), label(...) }
 */
export function curtain({ on = [0, 1, 1, 1], shift = 0, speed = 1, opacity = 1 } = {}) {
  const { stage } = ctx, root = new THREE.Group(), loops = [];
  SETS.forEach((s, set) => { for (const side of [1, -1]) for (const hemi of [1, -1]) s.ks.forEach((k) => loops.push({ set, side, hemi, k, cell: s.cell, n: 96 })); });
  const total = loops.length * 96, u = { uView: { value: new THREE.Vector2(1, 1) }, uWidth: { value: 5 }, uTime: { value: 0 }, uAmt: { value: 1 }, uOn: { value: new THREE.Vector4(...on) }, uGrow: { value: new THREE.Vector4(1, 1, 1, 1) } };
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  const at = (n, c) => new THREE.InstancedBufferAttribute(new Float32Array(c * n), n), A = at(3, total), B = at(3, total), Ca = at(3, total), Cb = at(3, total), R = at(4, total);
  for (const [k, v] of [['aA', A], ['aB', B], ['aCa', Ca], ['aCb', Cb], ['aRun', R]]) g.setAttribute(k, v);
  g.instanceCount = total;
  const opt = { uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide }, line = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...opt, vertexShader: LINE_VERT, fragmentShader: LINE_FRAG }));
  // 箭头
  let heads = 0; loops.forEach((l) => { l.heads = Math.max(2, Math.round((l.cell.lat[1] - l.cell.lat[0]) / 30 * (l.k > .9 ? 4 : 2))); l.h0 = heads; heads += l.heads; });
  const hg = new THREE.InstancedBufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute([3.4, 0, 0, -1.7, 2.5, 0, -.7, 0, 0, -1.7, -2.5, 0], 3)); hg.setIndex([0, 1, 2, 0, 2, 3]);
  const P = at(3, heads), T = at(3, heads), HC = at(3, heads), I = at(2, heads); for (const [k, v] of [['aP', P], ['aT', T], ['aC', HC], ['aInfo', I]]) { hg.setAttribute(k, v); v.setUsage(THREE.DynamicDrawUsage); } hg.instanceCount = heads;
  const head = new THREE.Mesh(hg, new THREE.ShaderMaterial({ ...opt, vertexShader: HEAD_VERT, fragmentShader: HEAD_FRAG }));
  // 半透明的大气：近地面厚，向上变薄
  const bp = [], ba = [], bi = []; for (let i = 0; i <= 180; i++) for (let j = 0; j <= 6; j++) { const a = i * 2 * D2R, la = Math.asin(Math.sin(a)) / D2R, r = j ? radius(la, (j - 1) / 5 * 1.08) : 1.0; bp.push(Math.cos(a) * r, Math.sin(a) * r, 0); ba.push(j / 6); if (i < 180 && j < 6) { const q = i * 7 + j; bi.push(q, q + 7, q + 8, q, q + 8, q + 1); } }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('aH', new THREE.Float32BufferAttribute(ba, 1)); bg.setIndex(bi);
  const back = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uO: { value: opacity } }, vertexShader: 'attribute float aH; varying float vH, vL; void main(){ vH = aH; vL = abs(normalize(position).y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying float vH, vL; uniform float uO; void main(){ vec3 c = mix(vec3(.46,.34,.36), vec3(.12,.34,.66), smoothstep(0., .75, vL)); gl_FragColor = vec4(c, uO * (.85 * pow(1. - vH, .7) + .14)); }' }));
  [back, line, head].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 7 + i; root.add(m); });
  stage.add(root); stage.own({ remove() { [back, line, head].forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); } });
  const o = { root, shiftNow: NaN, sp: speed, uniforms: u };
  const build = (s) => {
    if (Math.abs(s - o.shiftNow) < .02) return; o.shiftNow = s; let q = 0;
    loops.forEach((l, li) => {
      const p = M.streamline(l.cell, l.hemi, l.k, { n: 96, shift: s }), v = p.map((e) => llToVec(e.lat, l.side * 90, radius(e.lat, e.h))), col = p.map((e) => (e.w > 0 ? C_UP : e.w < 0 ? C_DOWN : C_FLAT)); let L = 0; const run = [0];
      for (let i = 1; i < v.length; i++) { L += Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1], v[i][2] - v[i - 1][2]); run.push(L); }
      l.v = v; l.col = col; l.run = run.map((x) => x / L); l.len = L; l.ph = (li * .37) % 1;
      for (let i = 0; i < 96; i++, q++) { A.array.set(v[i], q * 3); B.array.set(v[i + 1], q * 3); Ca.array.set(col[i], q * 3); Cb.array.set(col[i + 1], q * 3); R.array.set([l.run[i], l.run[i + 1], l.heads, l.set], q * 4); }
    });
    [A, B, Ca, Cb, R].forEach((a) => { a.needsUpdate = true; });
  };
  build(shift); let t = 0;
  stage.tick((dt) => {
    t += dt * .16 * o.sp; u.uTime.value = t; u.uAmt.value = Math.min(1, o.sp * 2); u.uWidth.value = 5.6 * stage.px; u.uView.value.set(stage.size.w, stage.size.h).multiplyScalar(stage.px / stage.rem10);
    for (const l of loops) for (let j = 0; j < l.heads; j++) {
      const s = (((t + j) / l.heads) % 1 + 1) % 1; let i = Math.min(95, Math.floor(s * 96)); while (i > 0 && l.run[i] > s) i--; while (i < 95 && l.run[i + 1] < s) i++;
      const f = (s - l.run[i]) / Math.max(1e-6, l.run[i + 1] - l.run[i]), a = l.v[i], b = l.v[i + 1], k = l.h0 + j;
      for (let d = 0; d < 3; d++) { P.array[k * 3 + d] = a[d] + (b[d] - a[d]) * f; T.array[k * 3 + d] = b[d] - a[d]; HC.array[k * 3 + d] = l.col[i][d]; }
      const n = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; for (let d = 0; d < 3; d++) T.array[k * 3 + d] /= n; I.array[k * 2] = l.set; I.array[k * 2 + 1] = s;
    }
    [P, T, HC, I].forEach((a) => { a.needsUpdate = true; });
  });
  stage.onFrame(() => { root.rotation.y = stage.rig.lon * D2R; root.visible = stage.globe.unfold < .02; });
  const KEY = ['x', 'y', 'z', 'w'];
  Object.assign(o, {
    on(list, d = .8) { const a = KEY.map((k) => u.uOn.value[k]); stage.tween('curtain-on', d, (k) => KEY.forEach((q, i) => { u.uOn.value[q] = a[i] + (list[i] - a[i]) * k; })); return o; },
    grow(i, d = 2.4, opt) { const q = KEY[i]; u.uOn.value[q] = 1; u.uGrow.value[q] = 0; stage.tween('curtain-grow' + i, d, (k) => { u.uGrow.value[q] = k * 1.001; }, { easing: (x) => x, ...opt }); return o; },
    shift(s) { build(s); stage.touch(); return o; }, speed(v) { o.sp = v; return o; },
    /** 写在剖面上的字，跟着镜头走 */
    label(text, lat, h, opt = {}) { const L = stage.label({ text, cls: 'tag', ...opt, at: (v) => { const p = llToVec(L.lat2 + (L.moves ? (o.shiftNow || 0) : 0), stage.rig.lon + L.side2 * 90, radius(L.lat2, L.h2)); v.set(p[0], p[1], p[2]); } }); Object.assign(L, { lat2: lat, h2: h, side2: opt.side || 1, moves: opt.moves !== false }); return L; },
  });
  return o;
}

// ---------- 气压带着色 ----------
/** 地面上的气压带：低压橙、高压蓝。put({ shift, only, winds })。only：只亮这些 id */
export function belts({ shift = 0, only = null, opacity = .62, winds = false } = {}) {
  const cv = document.createElement('canvas'); cv.width = 8; cv.height = 720; const g = cv.getContext('2d'), st = { shift, only, winds };
  const paint = () => {
    g.clearRect(0, 0, 8, 720);
    for (const b of M.BELTS) {
      if (b.kind === 'W' && !(st.winds || (st.only && st.only.includes(b.id)))) continue; const on = !st.only || st.only.includes(b.id); if (!on && b.kind === 'W') continue;
      const [s, e] = M.rangeOf(b, st.shift), y0 = (90 - e) * 4, y1 = (90 - s) * 4, c = b.kind === 'W' ? (b.wind ? '226,238,255' : '') : b.kind === 'L' ? '255,122,72' : '62,142,255', a = b.kind === 'W' ? (st.only ? .34 : .06) : on ? .95 : .16;
      const q = g.createLinearGradient(0, y0, 0, y1), soft = Math.min(.3, 6 / (y1 - y0)); q.addColorStop(0, `rgba(${c},${e === 90 ? a : 0})`); q.addColorStop(soft, `rgba(${c},${a})`); q.addColorStop(1 - soft, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},${s === -90 ? a : 0})`);
      g.fillStyle = q; g.fillRect(0, y0, 8, y1 - y0);
    }
  };
  paint(); const L = ctx.stage.layer(cv, { opacity });
  return { layer: L, put(o) { Object.assign(st, o); paint(); L.update(); ctx.stage.touch(); return this; }, fade(v, d) { L.fade(v, d); return this; } };
}
/** 写在地球正面的名字，跟着镜头走，展开后排在地图中间。off：偏离正中的经度 */
export function beltLabel(b, { off = 0, shift = () => 0, text, cls = 'tag', color, shown = true } = {}) {
  const { stage } = ctx, c = color || (b.kind === 'L' ? LOW : b.kind === 'H' ? HIGH : '#e8f0fc');
  return stage.label({ text: text || b.name, cls, color: c, textColor: '#0c1a2e', shown, at(v) {
    const [s, e] = M.rangeOf(b, shift()), la = Math.abs(s) === 90 ? s + 5 : Math.abs(e) === 90 ? e - 5 : (s + e) / 2, f = stage.globe.unfold, lo = (f > 0 ? stage.globe.lon0 : stage.rig.lon) + off;
    stage.globe.local(la, lo, Math.abs(la) > 80 && f < .02 ? (la < 0 ? 1.18 : 1.1) : 1.01, v).applyMatrix4(stage.globe.root.matrixWorld);
  } });
}

// ---------- 风带箭头 ----------
const WINDS = M.BELTS.filter((b) => b.kind === 'W');
/** 六个风带的箭头。k：偏向的程度；on：哪些风带显示（id 数组，null 全部） */
export function windArrows({ k = 1, shift = 0, on = null, width = 2.7, count = 10, color = '#ffffff', opacity = .95 } = {}) {
  const { stage } = ctx, N = 18, per = (N + 1) * 2 + 3, all = WINDS.length * count, pos = new Float32Array(all * per * 3), run = new Float32Array(all * per), bel = new Float32Array(all * per), idx = [];
  for (let a = 0; a < all; a++) { const b = a * per; for (let i = 0; i < N; i++) { const q = b + i * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); } const q = b + (N + 1) * 2; idx.push(q, q + 1, q + 2); for (let i = 0; i < per; i++) { run[b + i] = i < (N + 1) * 2 ? Math.floor(i / 2) / N * .8 : i === per - 1 ? 1 : .8; bel[b + i] = Math.floor(a / count); } }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3); g.setAttribute('position', pa); g.setAttribute('aRun', new THREE.BufferAttribute(run, 1)); g.setAttribute('aBelt', new THREE.BufferAttribute(bel, 1)); g.setIndex(idx);
  const u = { ...geoUniforms(stage.globe), uColor: { value: stage.color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 }, uOn: { value: WINDS.map((b) => (!on || on.includes(b.id) ? 1 : 0)) }, uGrow: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GEO_GLSL}attribute float aRun, aBelt; uniform float uOn[6]; varying float vR, vF, vO; void main(){ vR = aRun; vF = geoFacing(position); int b = int(aBelt + .5); vO = b == 0 ? uOn[0] : b == 1 ? uOn[1] : b == 2 ? uOn[2] : b == 3 ? uOn[3] : b == 4 ? uOn[4] : uOn[5]; gl_Position = projectionMatrix * modelViewMatrix * vec4(geoLocal(position), 1.); }`,
    fragmentShader: 'precision highp float; varying float vR, vF, vO; uniform vec3 uColor; uniform float uOpacity, uTime, uGrow; void main(){ if (vR > uGrow) discard; float w = pow(.5 + .5 * cos(6.2832 * (vR - uTime)), 3.); gl_FragColor = vec4(uColor, vO * uOpacity * smoothstep(0., .25, vF) * (.3 + .4 * vR + .3 * w)); }' }));
  m.frustumCulled = false; m.renderOrder = 6; stage.add(m, stage.globe.root); stage.own({ remove() { g.dispose(); m.material.dispose(); } });
  const o = { k, shift, put({ k: k1 = o.k, shift: s1 = o.shift } = {}) {
    o.k = k1; o.shift = s1; let p = 0; const R = 1.018, put = (la, lo) => { pos[p++] = la; pos[p++] = lo; pos[p++] = R; };
    for (const b of WINDS) {
      const c = M.windPath(b, k1, s1, N + 5), L0 = stage.globe.lon0;
      for (let a = 0; a < count; a++) {
        const lo0 = L0 - 180 + 360 / count * (a + .5), q = c.map(([la, lo]) => [la, lo + lo0]), dir = (i) => { const x = q[Math.max(0, i - 1)], y = q[Math.min(q.length - 1, i + 1)], cs = Math.max(.15, Math.cos(q[i][0] * D2R)), dy = y[0] - x[0], dx = (y[1] - x[1]) * cs, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d, cs]; };
        for (let i = 0; i <= N; i++) { const [dx, dy, cs] = dir(i), w = width * (.2 + .22 * i / N); put(q[i][0] + dx * w, q[i][1] - dy * w / cs); put(q[i][0] - dx * w, q[i][1] + dy * w / cs); }
        const [dx, dy, cs] = dir(N), w = width * 1.15; put(q[N][0] + dx * w, q[N][1] - dy * w / cs); put(q[N][0] - dx * w, q[N][1] + dy * w / cs); const h = width * 2.3; put(q[N][0] + dy * h, q[N][1] + dx * h / cs);
      }
    }
    pa.needsUpdate = true; stage.touch(); return o;
  }, only(ids, d = .5) { const a = u.uOn.value.slice(); stage.tween('winds-on', d, (t) => { WINDS.forEach((b, i) => { const v = !ids || ids.includes(b.id) ? 1 : 0; u.uOn.value[i] = a[i] + (v - a[i]) * t; }); }); return o; },
  grow(d = 1.4) { u.uGrow.value = 0; stage.tween('winds-grow', d, (t) => { u.uGrow.value = t * 1.001; }); return o; }, show(v, d = .6) { const a = u.uOpacity.value; stage.tween('winds-show', d, (t) => { u.uOpacity.value = a + ((v ? opacity : 0) - a) * t; }); return o; },
  turn(to, d = 1.6) { const a = o.k; stage.tween('winds-turn', d, (t) => o.put({ k: a + (to - a) * t })); return o; } };
  stage.tick((dt) => { u.uTime.value = (u.uTime.value + dt * .45) % 1; }); return o.put();
}
