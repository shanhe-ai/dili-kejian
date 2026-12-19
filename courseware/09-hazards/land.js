// 场景 3、4 用的立体地形：一条真实的山沟，一片 240 千米见方的真实地形。
import { createTerrainView, THREE } from '../../shared/terrain/view.js';
import { loadField } from '../../shared/terrain/field.js';
import { ctx, image, once } from './common.js';
import meta from './assets/meta.json';
export { THREE };
export const prepareView = /* @__PURE__ */ once(() => { ctx.view = createTerrainView(ctx.shell); return ctx.view; });
/** 载入一块地形：{ field, tex } */
export async function land(name, demUrl, imgUrl) { const view = prepareView(); const [field, tex] = await Promise.all([loadField(demUrl, { base: meta[name].base, unit: meta[name].unit, width: meta[name].size }), view.loadImage(imgUrl)]); return { field, tex }; }
export const LOOK = { image: 1, tint: 0, line: 0, water: 0, exag: 1, dim: 1, over: 0, mark: 0 };
export function use(L, o, rig) { const { view } = ctx; view.setInset(); view.setField(L.field, o); view.setImage(L.tex); Object.assign(view.rig, { az: 0, el: 34, fit: .95, offX: 0, offY: 0, tx: 0, ty: 0, tz: 0, ...rig }); view.look({ ...LOOK, exag: o.exag || 1, base: o.base, floor: o.floor }, 0); view.show(true); }
/** 图片 → 像素 */
export async function pixels(url) { const im = await image(url), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }
export const col = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);
const PLACE = 'uniform float uScale, uExag, uBase;';
const placeU = () => { const u = ctx.view.uniforms; return { uScale: u.uScale, uExag: u.uExag, uBase: u.uBase }; };
const NOISE = `float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
function keep(mesh, order) { const { view } = ctx; mesh.frustumCulled = false; mesh.renderOrder = order; view.add(mesh); view.own({ remove() { mesh.geometry.dispose(); mesh.material.dispose(); } }); return mesh; }

// ---------- 泥石流 ----------
/** F 是汇流数据，f 是高程场。返回 { front, size }，front 是前锋离出口的距离（米） */
export function mud(F, f) {
  const n = F.n, map = new Int32Array(n * n).fill(-1), pos = [], H = [], A = [], idx = []; let k = 0;
  const put = (i, j) => { const o = j * n + i; if (map[o] < 0) { map[o] = k++; pos.push(i / (n - 1) * 2 - 1, 0, j / (n - 1) * 2 - 1); H.push(f.at(i / (n - 1) * F.size, j / (n - 1) * F.size)); A.push(F.T[o], F.Q[o], F.D[o]); } return map[o]; };
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const o = j * n + i; if (Math.min(F.Q[o], F.Q[o + 1], F.Q[o + n], F.Q[o + n + 1]) > 1.3) continue; const a = put(i, j), b = put(i + 1, j), c = put(i, j + 1), d = put(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(idx);
  const u = { ...placeU(), uFront: { value: 1e5 }, uSize: { value: 1 }, uTime: { value: 0 }, uTail: { value: 1 } };
  const m = keep(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: `precision highp float; ${PLACE} attribute float aH; attribute vec3 aA; uniform float uFront, uSize; varying vec3 vP, vA; varying float vL;
void main(){ vA = aA; float back = aA.x - uFront, head = smoothstep(-10., 30., back) * (1. + .55 * exp(-max(back, 0.) / 90.)); vL = max(0., aA.z * (uSize * head - aA.y)); vP = vec3(position.x, (aH + vL - uBase) * uScale * uExag + .0006, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `precision highp float; varying vec3 vP, vA; varying float vL; uniform float uFront, uSize, uTime; ${NOISE}
void main(){ float back = vA.x - uFront; if (back < 0. || vA.y > uSize * 1.6) discard; float s = uSize - vA.y;
  vec3 q = vec3(vP.xz * 46., (vA.x / 34. + uTime * 2.2)); float a = noise(q), b = noise(vec3(vP.xz * 130., vA.x / 15. + uTime * 3.6)), c = noise(vec3(vP.xz * 300., vA.x / 7. + uTime * 5.));
  float w = a * .55 + b * .3 + c * .15; vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (n.y < 0.) n = -n; float l = .72 + .4 * max(0., dot(n, normalize(vec3(.5, .8, .4))));
  float thick = smoothstep(.0, .3, uSize); vec3 wet = mix(vec3(.24, .15, .09), vec3(.60, .43, .27), smoothstep(.25, .78, w)); vec3 clear = mix(vec3(.20, .36, .42), vec3(.62, .74, .76), smoothstep(.4, .85, w)); vec3 col = mix(clear, wet, thick) * l;
  col = mix(col, vec3(.86, .74, .58), thick * (1. - smoothstep(0., 60., back)) * smoothstep(.45, .8, b) * .75); // 前锋翻起的泥浪
  float e = smoothstep(0., .07, s); gl_FragColor = vec4(col, e * smoothstep(0., 16., back) * .97); }` })), 3);
  // 跟着前锋滚的石块
  const N = 170, rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), sc = new THREE.Vector3();
  let seed = 5; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, R = Array.from({ length: N }, () => ({ b: Math.pow(rnd(), 1.5) * 420, s: rnd() * 2 - 1, r: .0022 + rnd() * .0042, a: rnd() * 6, v: 2 + rnd() * 4 })); R.forEach((r, i) => { const g0 = .34 + rnd() * .34; rocks.setColorAt(i, new THREE.Color(g0 * 1.08, g0 * .96, g0 * .84)); });
  rocks.frustumCulled = false; rocks.renderOrder = 4; ctx.view.add(rocks); ctx.view.own({ remove() { rocks.geometry.dispose(); rocks.material.dispose(); rocks.dispose(); } });
  const o = { u, mesh: m, get front() { return u.uFront.value; }, set(front, size) { u.uFront.value = front; if (size !== undefined) u.uSize.value = size; ctx.view.touch(); return o; },
    roll(t) { const size = u.uSize.value, on = size > .3 && u.uFront.value < 4850; rocks.visible = on; if (!on) return; R.forEach((r, i) => { const d = u.uFront.value + 12 + r.b, [x, y, dx, dy] = F.at(d), half = F.half(x, y) * size * .62, X = x - dy * r.s * half, Y = y + dx * r.s * half, h = f.at(X, Y) + Math.max(0, F.look('D', X, Y) * (size - F.look('Q', X, Y))); e.set(r.a + t * r.v, r.a * 2 + t * r.v * .6, 0); q.setFromEuler(e); ctx.view.world(X, Y, h + 2 + 2 * Math.sin(t * r.v + r.a), P); const k = d > 4800 || d < 8 ? 0 : r.r * (.6 + .6 * size); sc.set(k, k * .8, k * 1.1); M.compose(P, q, sc); rocks.setMatrixAt(i, M); }); rocks.instanceMatrix.needsUpdate = true; } };
  ctx.view.tick((dt, t) => { u.uTime.value = t % 1000; o.roll(t); }); return o;
}
/** 雨。amt 0–1 */
export function rain() {
  const N = 2600, pos = [], end = [], s = []; for (let i = 0; i < N; i++) { const x = Math.random() * 2.6 - 1.3, y = Math.random(), z = Math.random() * 2.6 - 1.3, r = Math.random(); for (const k of [0, 1]) { pos.push(x, y, z); end.push(k); s.push(r); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(end, 1)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  const u = { uTime: { value: 0 }, uAmt: { value: 0 } };
  keep(new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute float aE, aS; uniform float uTime, uAmt; varying float vA; void main(){ float y = fract(position.y - uTime * (1.1 + aS * .5)); vA = step(aS, uAmt) * (.16 + .3 * uAmt) * aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x + y * .05, y * 1.35 + aE * (.03 + .05 * uAmt), position.z, 1.); }', fragmentShader: 'precision highp float; varying float vA; void main(){ if (vA < .004) discard; gl_FragColor = vec4(.80, .89, 1., vA); }' })), 9);
  ctx.view.tick((dt, t) => { u.uTime.value = t % 1000; }); return { set(v, sec = .8) { const a = u.uAmt.value; ctx.view.tween('rain', sec, (t) => { u.uAmt.value = a + (v - a) * t; }); } };
}

// ---------- 地震波 ----------
/** 在地面上传开的圈。c：{ x, y } 震中（米）。set(地震波半径, 预警半径)，单位米 */
export function waves(f, c) {
  const n = 240, pos = [], H = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos.push(i / n * 2 - 1, 0, j / n * 2 - 1); H.push(f.at(i / n * f.width, j / n * f.height)); if (i < n && j < n) { const k = j * (n + 1) + i; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); g.setIndex(idx); const k = 2 / f.width;
  const u = { ...placeU(), uC: { value: new THREE.Vector2(c.x * k - 1, c.y * k - 1) }, uR: { value: -1 }, uW: { value: -1 }, uWA: { value: 0 }, uAmp: { value: 1 } };
  keep(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `precision highp float; ${PLACE} attribute float aH; uniform vec2 uC; uniform float uR, uAmp; varying float vD, vW; void main(){ vD = distance(position.xz, uC); float b = uR - vD; vW = uR > 0. && b > -.02 ? smoothstep(-.02, .01, b) * exp(-max(b, 0.) * 7.) : 0.; float w = vW * (sin(b * 130.) * .5 + .5) * .05 * uAmp; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, (aH - uBase) * uScale * uExag + .003 + w, position.z, 1.); }`,
    fragmentShader: `precision highp float; varying float vD, vW; uniform float uR, uW, uWA, uAmp; void main(){ float b = uR - vD, s = sin(b * 130.) * .5 + .5; vec4 a = vec4(mix(vec3(1., .36, .16), vec3(1., .86, .42), s), vW * (.28 + .62 * s) * uAmp); float front = (1. - smoothstep(0., .012, abs(b))) * uAmp * step(0., uR); a = mix(a, vec4(1., .93, .7, 1.), front);
  float w = uW - vD, r = exp(-abs(w) * 46.) * uWA, fill = step(0., w) * .10 * uWA; vec4 c = vec4(.36, .88, 1., max(r, fill)); float al = a.a + c.a * (1. - a.a); if (al < .004) discard; gl_FragColor = vec4((a.rgb * a.a + c.rgb * c.a * (1. - a.a)) / al, al); }` })), 4);
  return { u, set(r, w, wa = 1) { u.uR.value = r * k; u.uW.value = w * k; u.uWA.value = wa; ctx.view.touch(); } };
}
export { meta };
