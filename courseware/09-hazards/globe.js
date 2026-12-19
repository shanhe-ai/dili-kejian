// 场景 1、2 用的地球：引擎、地名、区域平面图、台风路径线、贴在地球上的云图。
import { createStage, THREE, GEO_GLSL, geoUniforms } from '../../shared/globe/stage.js';
import { ctx, once } from './common.js';
export { THREE };
export const prepareGlobe = /* @__PURE__ */ once(async () => {
  const stage = ctx.stage = await createStage(ctx.shell); stage.globe.setCenterLon(LON0); stage.rebuild();
  ctx.shell.on('reset', () => { if (stage.unfolded && ctx.region) region(true, .9); });
});
const LON0 = 125;
/** 平面图：把地图展开，再放大到东亚和西北太平洋。r：{ lat, lon, fit } */
export function region(on, dur = 2.2, r = ctx.region) {
  const { stage } = ctx, { rig, tween } = stage, T = rig.target, a = T.toArray();
  if (stage.unfolded !== on) stage.unfold(on, dur);
  const R = Math.PI / 180, k = on && r ? (r.lon - LON0) * R : 0, goal = on && r ? [k * -Math.sin(LON0 * R), r.lat * R, k * -Math.cos(LON0 * R)] : [0, 0, 0];
  if (on && r) stage.view({ lat: 0, lon: LON0, roll: 0, fit: r.fit, offX: 0, offY: 0 }, dur);
  tween('target', dur, (t) => T.set(a[0] + (goal[0] - a[0]) * t, a[1] + (goal[1] - a[1]) * t, a[2] + (goal[2] - a[2]) * t));
}
/** 步骤开始时调用：记下这一步平面图的取景。已经展开时立即摆好 */
export function setRegion(r) { ctx.region = r; if (ctx.stage.unfolded) region(true, .01, r); }

const NAMES = [['亚洲', 50, 88, 'region'], ['太平洋', 14, 166, 'sea'], ['南海', 15, 114.5, 'sea small'], ['东海', 28.6, 125, 'sea small'], ['日本群岛', 37.5, 139, 'isle'], ['菲律宾群岛', 12, 122.6, 'isle'], ['中南半岛', 16.5, 102.5, 'isle'], ['海南岛', 19.2, 109.7, 'isle'], ['台湾岛', 23.7, 121, 'isle'], ['北冰洋', 80, 110, 'sea'], ['印度洋', -8, 82, 'sea'], ['大洋洲', -25, 134, 'region'], ['朝鲜半岛', 37.2, 127.5, 'isle'], ['贝加尔湖', 53.5, 108, 'isle'], ['西伯利亚', 63, 100, 'region'], ['青藏高原', 33, 88, 'isle']];
export const names = (list) => NAMES.filter((n) => list.includes(n[0])).map(([text, lat, lon, cls]) => ctx.stage.label({ text, lat, lon, cls, place: true, edge: .3 }));

// ---------- 台风路径 ----------
const VERT = `${GEO_GLSL}
attribute vec2 corner; attribute vec4 aSeg; attribute vec4 aRun; // aRun：生成后第几步、年份、月份、这一段占的步数
uniform float uAge, uWidth, uYear, uOld, uMonth, uDim; uniform vec2 uView; varying float vA, vE, vHead;
void main() {
  vE = corner.y; vA = 0.; vHead = 0.; gl_Position = vec4(2., 2., 2., 1.);
  float now = uYear < 0. || abs(aRun.y - uYear) < .5 ? 1. : 0., old = aRun.y < uYear ? uOld : 0., m = uMonth < 0. || abs(aRun.z - uMonth) < .5 ? 1. : uDim, a = max(now, old) * m;
  float age = uYear < 0. || now > .5 ? uAge : 999.; if (a < .01 || aRun.x > age) return;
  vec3 p = vec3(aSeg.xy, 1.008), q = vec3(aSeg.zw, 1.008); float f = geoFacing(p); if (f <= .02) return;
  float part = clamp((age - aRun.x) / aRun.w, 0., 1.); q = mix(p, q, part);
  mat4 M = projectionMatrix * modelViewMatrix; vec4 A = M * vec4(geoLocal(p), 1.), B = M * vec4(geoLocal(q), 1.);
  vec2 d = (B.xy / B.w - A.xy / A.w) * uView; float L = length(d); if (L < 1e-4) d = vec2(1., 0.); else d /= L;
  vHead = exp(-max(0., age - aRun.x) / 5.); float w = uWidth * (1. + 1.1 * vHead) * mix(.62, 1., step(.5, now * m));
  vec4 c = corner.x < .5 ? A : B; c.xy += (vec2(-d.y, d.x) * corner.y + d * (corner.x * 2. - 1.) * .3) * w / uView * c.w;
  gl_Position = c; vA = a * smoothstep(.02, .2, f);
}`;
const FRAG = `precision highp float; varying float vA, vE, vHead; uniform vec3 uColor; uniform float uOpacity;
void main() { float a = vA * uOpacity * (1. - smoothstep(.55, 1., abs(vE))); if (a < .004) discard; gl_FragColor = vec4(mix(uColor, vec3(1.), vHead * .85), a); }`;
/** storms：[[年, 月, 最大风速, [纬度×10, 经度×10, …]], …]。返回可以按年、按月、按生成后的时间控制的路径 */
export function trackLines(storms, { color = '#ffb54a', width = 2.6, opacity = .9 } = {}) {
  const { stage } = ctx, seg = [], run = [];
  for (const [y, m, , P] of storms) for (let i = 0; i + 3 < P.length; i += 2) { seg.push(P[i] / 10, P[i + 1] / 10, P[i + 2] / 10, P[i + 3] / 10); run.push(i / 2, y, m, 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('aSeg', new THREE.InstancedBufferAttribute(new Float32Array(seg), 4)); g.setAttribute('aRun', new THREE.InstancedBufferAttribute(new Float32Array(run), 4)); g.instanceCount = run.length / 4;
  const u = { ...geoUniforms(stage.globe), uAge: { value: 999 }, uWidth: { value: width }, uYear: { value: -1 }, uOld: { value: 0 }, uMonth: { value: -1 }, uDim: { value: 0 }, uView: { value: new THREE.Vector2(1, 1) }, uColor: { value: stage.color(color) }, uOpacity: { value: opacity } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; stage.add(mesh, stage.globe.root); stage.own({ remove() { g.dispose(); mesh.material.dispose(); } });
  stage.onFrame(() => { u.uWidth.value = width * stage.px; u.uView.value.set(stage.size.w, stage.size.h).multiplyScalar(stage.px / stage.rem10); });
  const o = { u, remove() { mesh.removeFromParent(); g.dispose(); mesh.material.dispose(); stage.touch(); }, longest: Math.max(...storms.map((s) => s[3].length / 2)), set(v) { for (const k in v) u['u' + k[0].toUpperCase() + k.slice(1)].value = v[k]; stage.touch(); return o; }, show(v) { mesh.visible = v; stage.touch(); return o; },
    play(sec = 5, opt = {}) { o.show(true); stage.tween('tracks', sec, (t) => { u.uAge.value = t * (opt.to || 70); if (opt.each) opt.each(t); }, { easing: (t) => t, done: () => { u.uAge.value = 999; if (opt.done) opt.done(); } }); return o; } };
  return o;
}

// ---------- 贴在地球表面的一块影像 ----------
/** box：[西, 南, 东, 北]。边缘渐隐 */
export function patch(tex, box, { opacity = 0, r = 1.002, order = 2, edge = .06 } = {}) {
  const { stage } = ctx, N = 60, pos = [], uv = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { pos.push(box[1] + (box[3] - box[1]) * j / N, box[0] + (box[2] - box[0]) * i / N, r); uv.push(i / N, j / N); if (i < N && j < N) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 2, k, k + N + 2, k + N + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const u = { ...geoUniforms(stage.globe), uMap: { value: tex }, uOpacity: { value: opacity }, uEdge: { value: edge } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GEO_GLSL}varying vec2 vUv; varying float vF; void main(){ vUv = uv; vF = geoFacing(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(geoLocal(position), 1.); }`,
    fragmentShader: 'precision highp float; varying vec2 vUv; varying float vF; uniform sampler2D uMap; uniform float uOpacity, uEdge; void main(){ if (vF < 0.) discard; vec2 e = smoothstep(vec2(0.), vec2(uEdge), vUv) * smoothstep(vec2(0.), vec2(uEdge), 1. - vUv); gl_FragColor = vec4(texture2D(uMap, vUv).rgb, uOpacity * e.x * e.y * smoothstep(0., .12, vF)); }' }));
  m.frustumCulled = false; m.renderOrder = order; m.visible = opacity > 0; stage.add(m, stage.globe.root); stage.own({ remove() { g.dispose(); m.material.dispose(); } });
  return { show(v) { u.uOpacity.value = v; m.visible = v > .003; stage.touch(); }, get v() { return u.uOpacity.value; }, fade(v, d = .6) { const a = u.uOpacity.value; stage.tween('patch' + m.id, d, (t) => this.show(a + (v - a) * t)); } };
}
const texCache = new Map();
export const texture = (url) => { if (!texCache.has(url)) texCache.set(url, new Promise((ok, bad) => new THREE.TextureLoader().load(url, (t) => { t.anisotropy = 4; t.colorSpace = ''; ctx.stage.renderer.initTexture(t); ok(t); }, undefined, () => bad(new Error('云图加载失败'))))); return texCache.get(url); };
