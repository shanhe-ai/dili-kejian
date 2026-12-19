// 户外环境：天空、太阳、地面、远山、四季的树。场景二（竿影）和场景三（田野）共用。
// 坐标：+X 是北，-X 是南，+Z 是东，-Z 是西，+Y 朝上。镜头在东边朝西看，所以画面左边是南、右边是北。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';

export const D2R = Math.PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const NOISE = /* glsl */`
float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }`;
/** 太阳方向（单位向量）。lat 纬度，dec 直射点纬度，H 时角（度，上午为负） */
export function sunVec(lat, dec, H) {
  const f = lat * D2R, d = dec * D2R, t = H * D2R;
  return [Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(t), Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(t), -Math.cos(d) * Math.sin(t)];
}
export const rng = (z) => () => ((z = z * 16807 % 2147483647) - 1) / 2147483646;

// 光照：所有材质共用同一组 uniform
export const U = {
  uSun: { value: new THREE.Vector3(-.5, .8, .2) }, uAlt: { value: 50 }, uTime: { value: 0 }, uCover: { value: .25 }, uSnow: { value: 0 }, uWarm: { value: .5 }, uLit: { value: new THREE.Vector3(1, 1, 1) }, uAmb: { value: new THREE.Vector3(.5, .55, .62) }, uHaze: { value: new THREE.Vector3(.75, .85, .94) }, uFar: { value: .010 },
  uLeaf: { value: new THREE.Color(.3, .5, .2) }, uLeafAmt: { value: 1 }, uBloom: { value: 0 }, uGrassA: { value: new THREE.Color(.22, .36, .12) }, uGrassB: { value: new THREE.Color(.44, .55, .22) },
};
export const LIGHT = /* glsl */`uniform vec3 uSun, uLit, uAmb, uHaze; uniform float uFar, uSnow;
vec3 shade(vec3 c, vec3 n, float sh) { return c * (uAmb * (.72 + .28 * n.y) + uLit * max(dot(n, uSun), 0.) * sh); }
vec3 air(vec3 c, float d) { return mix(c, uHaze, 1. - exp(-d * uFar)); }`;
export const mat = (o) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) } });

/** 按太阳高度和云量定光色。每帧调用 */
export function relight() {
  const alt = U.uAlt.value, c = U.uCover.value, day = smooth(-8, 12, alt), low = smooth(26, 2, alt) * smooth(-9, -1, alt), on = smooth(-1.5, 6, alt) * mix(1, .25, smooth(.5, 1, c));
  U.uLit.value.set(.78 * on * (1 + low * .25), .74 * on * (1 - low * .18), .64 * on * (1 - low * .5));
  const g = mix(1, .84, c); U.uAmb.value.set(mix(.13, .46 * g, day) + low * .04, mix(.17, .50 * g, day), mix(.30, .58 * g, day));
  U.uHaze.value.set(mix(.08, mix(.74, .70, c), day) + low * .18, mix(.12, mix(.84, .74, c), day) + low * .03, mix(.23, mix(.93, .78, c), day) - low * .12);
}

function sky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24, 0, Math.PI * 2, 0, Math.PI * .53), mat({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 d; uniform vec3 uSun, uHaze; uniform float uAlt, uTime, uCover;${NOISE}
void main() {
  vec3 v = normalize(d); float y = max(v.y, 0.), day = smoothstep(-8., 12., uAlt), low = smoothstep(24., 1., uAlt) * smoothstep(-10., -1., uAlt), up = pow(clamp(y * 1.15, 0., 1.), .62);
  vec3 c = mix(mix(vec3(.10, .14, .26), vec3(.70, .84, .95), day), mix(vec3(.020, .035, .10), vec3(.16, .40, .76), day), up);
  float s = max(dot(v, uSun), 0.); float horiz = exp(-y * 5.);
  c += low * horiz * vec3(.75, .28, .02) * (.25 + .75 * pow(max(dot(normalize(vec3(v.x, 0., v.z)), normalize(vec3(uSun.x, .0001, uSun.z))), 0.), 2.));
  vec2 g = vec2(atan(v.z, v.x) * 60., asin(clamp(v.y, -1., 1.)) * 60.); c += step(.988, h2(floor(g * 2.2))) * smoothstep(.02, .3, y) * (1. - day) * (.25 + .6 * h2(floor(g * 2.2) + 9.)) * smoothstep(.5, .1, length(fract(g * 2.2) - .5));
  vec2 p = v.xz / (y + .16) * 1.15 + vec2(uTime * .006, uTime * .002); float a = fbm(p * 1.3 + 3.), b = fbm(p * 3.4 + 11.), den = a * .74 + b * .32, th = mix(.82, .18, pow(uCover, .75));
  float k = smoothstep(th, th + .26, den) * smoothstep(.0, .10, y); float lit = clamp(.55 + (den - fbm(p * 1.3 + 3. + uSun.xz * .22)) * 2.2, 0., 1.);
  vec3 cl = mix(vec3(.64, .70, .79), vec3(1., .995, .98), lit) * mix(vec3(.09, .11, .18), vec3(1.), day); cl = mix(cl, cl * vec3(1.18, .78, .60), low); cl *= mix(1., .86, smoothstep(.6, 1., uCover));
  c = mix(c, cl, k * .92); c += vec3(1., .86, .60) * (pow(s, 60.) * .20 + pow(s, 8.) * .10) * smoothstep(-4., 2., uAlt) * (1. - uCover * .7);
  c = mix(c, uHaze, exp(-y * 11.) * .8); gl_FragColor = vec4(c, 1.);
}` }));
  m.renderOrder = -30; m.frustumCulled = false; return m;
}
function hills() {
  const pos = [], lay = [], idx = [], N = 420;
  for (const [L, RR, H] of [[0, 120, 13], [1, 92, 7], [2, 70, 3]]) {
    const base = pos.length / 3, q = (a, f, s) => Math.sin(a * f + s) * .5 + .5;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, hh = H * (.2 + .5 * q(a, 3, L * 2 + 1) * q(a, 7, 1.3 + L) + .28 * q(a, 13, 4 + L) * q(a, 5, .5) + .07 * q(a, 41, 2) * q(a, 23, 1)); pos.push(RR * Math.cos(a), -1, RR * Math.sin(a), RR * Math.cos(a), hh, RR * Math.sin(a)); lay.push(L, L); }
    for (let i = 0; i < N; i++) { const p = base + i * 2; idx.push(p, p + 1, p + 3, p, p + 3, p + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('l', new THREE.Float32BufferAttribute(lay, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: 'attribute float l; varying vec3 p; varying float vL; void main(){ p = position; vL = l; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 p; varying float vL; uniform vec3 uLeaf; uniform float uLeafAmt;${NOISE}${LIGHT}
void main() { vec2 q = vec2(atan(p.x, p.z) * 50., p.y * 1.6); float t = fbm(q * 1.4), e = fbm(q * 5.); vec3 c = mix(vec3(.36, .33, .26), mix(uLeaf, vec3(.16, .30, .18), .5), .35 + .65 * uLeafAmt) * (.62 + t * .55 + e * .25); c = mix(c, vec3(.90, .93, .97), uSnow * smoothstep(.25, .7, t + .25)); c = shade(c, normalize(vec3(p.x * -.008, .75, p.z * -.008)), 1.); gl_FragColor = vec4(mix(c, uHaze, vL < .5 ? .72 : vL < 1.5 ? .52 : .30), 1.); }` }));
  m.renderOrder = -20; m.frustumCulled = false; return m;
}

// ---------- 树：递归分枝，叶子是大量小叶片 ----------
function treeGeo(seed) {
  const R = rng(seed), bp = [], bn = [], bi = [], tips = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  const tube = (a, b, r0, r1) => {
    const d = b.clone().sub(a).normalize(), s = Math.abs(d.y) > .9 ? v.set(1, 0, 0) : v.set(0, 1, 0), x = s.clone().cross(d).normalize(), y = d.clone().cross(x), k = bp.length / 3, n = 5;
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const t = i / n * 6.2832, c = Math.cos(t), z = Math.sin(t); w.copy(x).multiplyScalar(c).addScaledVector(y, z); bn.push(w.x, w.y, w.z); const o = j ? b : a, r = j ? r1 : r0; bp.push(o.x + w.x * r, o.y + w.y * r, o.z + w.z * r); }
    for (let i = 0; i < n; i++) { const p = k + i, q = k + (i + 1) % n; bi.push(p, q, q + n, p, q + n, p + n); }
  };
  const grow = (a, d, len, r, lv) => {
    const b = a.clone().addScaledVector(d, len); tube(a, b, r, r * .68); if (lv >= 3) tips.push(b.clone());
    if (lv >= 5) return; const n = lv === 0 ? 4 : R() > .45 ? 3 : 2, ph = R() * 6.28;
    for (let i = 0; i < n; i++) { const t = ph + i / n * 6.28 + (R() - .5) * .7, s = (lv === 0 ? .62 : .55) + R() * .32, u = new THREE.Vector3(1, 0, 0).cross(d); if (u.lengthSq() < .01) u.set(0, 0, 1); u.normalize(); const e = d.clone().cross(u); const nd = d.clone().multiplyScalar(Math.cos(s)).addScaledVector(u, Math.sin(s) * Math.cos(t)).addScaledVector(e, Math.sin(s) * Math.sin(t)); nd.y += .14; nd.normalize(); grow(b, nd, len * (.70 + R() * .14), r * .62, lv + 1); }
  };
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(.03, 1, .02).normalize(), 1.05, .105, 0);
  const wood = new THREE.BufferGeometry(); wood.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); wood.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); wood.setIndex(bi);
  const c = new THREE.Vector3(); tips.forEach((t) => c.add(t)); c.divideScalar(tips.length);
  const lp = [], lc = [], ln = [], li = [], per = Math.ceil(2300 / tips.length);
  tips.forEach((t) => { for (let i = 0; i < per; i++) {
    const p = t.clone().add(new THREE.Vector3(R() - .5, (R() - .5) * .8, R() - .5).multiplyScalar(.62)), n = p.clone().sub(c).normalize().add(new THREE.Vector3(R() - .5, R() * .6, R() - .5)).normalize(), a = new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize(), b = a.clone().cross(n).normalize(), z = .062 + R() * .05, id = R(), k = lp.length / 3; a.crossVectors(b, n);
    for (const [x, y] of [[-1, 0], [0, -.62], [1, 0], [0, .62]]) { lp.push(a.x * x * z + b.x * y * z, a.y * x * z + b.y * y * z, a.z * x * z + b.z * y * z); lc.push(p.x, p.y, p.z, id); ln.push(n.x, n.y, n.z); }
    li.push(k, k + 1, k + 2, k, k + 2, k + 3);
  } });
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); leaf.setAttribute('c', new THREE.Float32BufferAttribute(lc, 4)); leaf.setIndex(li);
  return { wood, leaf };
}
/** 一组树。spots：[[x, z, 大小, 种类]]；blossom 的会在春天开花 */
export function trees(spots) {
  const g = new THREE.Group(), kinds = [treeGeo(5), treeGeo(23), treeGeo(71)];
  const wm = mat({ vertexShader: 'varying vec3 n, p; void main(){ mat4 M = modelMatrix * instanceMatrix; n = normalize(mat3(M) * normal); vec4 w = M * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec3 n, p;${LIGHT}void main(){ vec3 m = normalize(n); vec3 c = mix(vec3(.30, .23, .18), vec3(.92, .95, .98), uSnow * smoothstep(.2, .8, m.y)); gl_FragColor = vec4(air(shade(c, m, 1.), length(p - cameraPosition)), 1.); }` });
  const lm = mat({ side: THREE.DoubleSide, vertexShader: `attribute vec4 c; attribute float aB; uniform float uLeafAmt, uBloom, uTime; varying vec3 n, p; varying float id, hgt, vB; void main(){ mat4 M = modelMatrix * instanceMatrix; float on = max(smoothstep(c.w, c.w + .12, uLeafAmt * 1.12), aB * smoothstep(c.w, c.w + .1, uBloom * .8)); vec3 q = c.xyz + position * on; q.x += sin(uTime * 1.3 + c.y * 3. + c.x * 5.) * .012; n = normalize(mat3(M) * normal); id = c.w; hgt = c.y; vB = aB; vec4 w = M * vec4(q, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; varying vec3 n, p; varying float id, hgt, vB; uniform vec3 uLeaf; uniform float uBloom;${LIGHT}void main(){ vec3 m = normalize(n); vec3 c = uLeaf * (.68 + fract(id * 37.) * .62); c = mix(c, mix(vec3(.96, .66, .76), vec3(1., .92, .94), fract(id * 91.)), vB * uBloom); float t = max(dot(-m, uSun), 0.) * .35; gl_FragColor = vec4(air(shade(c, m, .9) + c * uLit * t, length(p - cameraPosition)), 1.); }` });
  kinds.forEach((k, i) => {
    const list = spots.filter((s) => (s[3] || 0) % 3 === i); if (!list.length) return;
    const o = new THREE.Object3D(), w = new THREE.InstancedMesh(k.wood, wm, list.length), b = list.map((s) => (s[4] ? 1 : 0)); k.leaf.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(b), 1)); const l = new THREE.InstancedMesh(k.leaf, lm, list.length);
    list.forEach((s, j) => { o.position.set(s[0], 0, s[1]); o.rotation.y = s[0] * 3.1 + s[1]; o.scale.setScalar(s[2]); o.updateMatrix(); w.setMatrixAt(j, o.matrix); l.setMatrixAt(j, o.matrix); });
    w.frustumCulled = l.frustumCulled = false; g.add(w, l);
  });
  return g;
}

// ---------- 一年的景色：按节气给出关键值，两个节气之间内插 ----------
// 依次为立春…大寒。leaf 叶子多少；leafC 叶色；bloom 花；grass 草地枯荣；snow 积雪；cover 云
const C = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const YEAR = {
  leaf: [0, 0, .04, .25, .6, .85, 1, 1, 1, 1, 1, 1, 1, 1, 1, .98, .9, .66, .34, .1, 0, 0, 0, 0],
  bloom: [0, 0, .25, .9, 1, .15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  grass: [0, .06, .2, .45, .7, .9, 1, 1, 1, 1, 1, 1, 1, .96, .9, .78, .6, .42, .25, .12, .04, 0, 0, 0],
  snow: [.0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .28, .55, .3, .8, .7],
  cover: [.3, .4, .35, .25, .4, .5, .3, .25, .25, .35, .5, .45, .4, .3, .2, .15, .2, .25, .3, .5, .55, .35, .45, .4],
};
const LEAFC = ['#7f9a3a', '#86a83e', '#9ec24a', '#9ccb4c', '#86c046', '#62a63a', '#4c9434', '#418730', '#3c7f2d', '#3a7a2c', '#38762b', '#38742b', '#3d772c', '#4a7d2e', '#5f8632', '#8a8f34', '#b98f2e', '#cf7c28', '#b8642a', '#94582c', '#80522e', '#80522e', '#80522e', '#80522e'].map(C);
export const at24 = (a, p) => { const i = Math.floor(p) % 24, f = p - Math.floor(p); return mix(a[i], a[(i + 1) % 24], f); };
const at3 = (a, p) => [0, 1, 2].map((k) => { const i = Math.floor(p) % 24, f = p - Math.floor(p); return mix(a[i][k], a[(i + 1) % 24][k], f); });
/** pos：从立春数起的位置（0–24） */
export function dress(pos, { snow = 1 } = {}) {
  U.uLeafAmt.value = at24(YEAR.leaf, pos); U.uBloom.value = at24(YEAR.bloom, pos); U.uSnow.value = at24(YEAR.snow, pos) * snow; U.uCover.value = at24(YEAR.cover, pos); U.uLeaf.value.setRGB(...at3(LEAFC, pos));
  const g = at24(YEAR.grass, pos); U.uGrassA.value.setRGB(mix(.46, .20, g), mix(.40, .34, g), mix(.24, .10, g)); U.uGrassB.value.setRGB(mix(.66, .44, g), mix(.58, .56, g), mix(.38, .20, g));
}

let base = null;
/** 进入户外：藏起地球和星空，放上天空和远山。离开步骤时自动恢复 */
export function enterLand() {
  const { stage, shell } = ctx; if (!base) { base = new THREE.Group(); base.add(sky(), hills()); }
  stage.globe.root.visible = false; stage.sky.visible = false; shell.app.classList.add('outdoor'); stage.add(base);
  stage.tick((dt) => { U.uTime.value += dt; });
  stage.own({ remove() { stage.sky.visible = true; stage.globe.root.visible = true; stage.rig.target.set(0, 0, 0); shell.app.classList.remove('outdoor'); } });
}
