// 由课件 08《河流》的 solid.js 改来（加了云和雨分开控制、楼房、可换的切面）。
// 立体剖面模型：地面、切面、水面都由着色器里的同一组函数算出，参数一变，三者一起变，始终对得上。
// 坐标：X 左右，Z 前后（正面 +Z），Y 向上。示意图，未按真实比例。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';

export const NOISE = /* glsl */`
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float ridge(vec2 p) { float a = .55, s = 0.; for (int i = 0; i < 4; i++) { float n = 1. - abs(2. * vn(p) - 1.); s += a * n * n; p = p * 2.07 + 9.7; a *= .5; } return s; }
float bump(float x, float w) { return exp(-x * x / (w * w)); }
vec3 strata(float y, vec2 q) { // 土层：黄土、砂、黏土相间，越深越暗
  float b = y * 13. + .5 * vn(vec2(q.x * 1.6, 2.)), i = floor(b), f = fract(b); vec3 c = mix(vec3(.66, .50, .34), vec3(.50, .38, .28), h2(vec2(i, 5.3)));
  c *= 1. - .22 * (1. - smoothstep(0., .12, f)); return c * (.92 + .16 * vn(vec2(q.x * 34., y * 80.))) * mix(.72, 1., smoothstep(-.55, 0., y));
}
vec3 grassy(vec2 p) { float a = fbm(p * 5.), b = vn(p * 46.); return mix(vec3(.25, .41, .15), vec3(.47, .58, .25), a) * (.84 + .30 * b); }
vec3 bare(vec2 p) { float a = fbm(p * 6. + 4.), b = vn(p * 50.); return mix(vec3(.62, .46, .28), vec3(.80, .64, .42), a) * (.88 + .22 * b); }
`;
// 水：uMud 浑浊，uIce 结冰，uAdv 水流走过的路程（沿 Z），uFast 流速
const WATER = /* glsl */`
#ifndef FLOWC
#define FLOWC(p) vec2(p.x, p.z - uAdv)
#endif
vec3 muddy(float m) { return mix(vec3(.10, .40, .56), vec3(.70, .50, .26), m); }
vec4 watc(vec3 p, float d, bool side) {
  float m = smoothstep(0., 1., uMud); vec3 c = mix(mix(vec3(.34, .68, .74), vec3(.72, .56, .35), m), mix(vec3(.05, .27, .44), vec3(.54, .37, .19), m), smoothstep(0., .22, d));
  if (side) { float n = vn(vec2(p.x * 30. + p.z * 30., p.y * 60. - uTime * .3)); c = muddy(m) * (.95 + .10 * n); return vec4(c, mix(.70, .90, m)); }
  vec2 q = FLOWC(p); float a = vn(q * vec2(26., 9.)) + .5 * vn(q * vec2(60., 17.) + 3.), k = .0015 + a;
  vec3 n = normalize(vec3(vn(q * vec2(34., 14.) + 7.) - .5, 3.4, vn(q * vec2(30., 15.) + 21. + uTime * .25) - .5)), v = normalize(cameraPosition - p);
  float fr = pow(1. - max(dot(n, v), 0.), 4.), s = pow(max(dot(reflect(-normalize(vec3(-.5, .8, .25)), n), v), 0.), 60.);
  c = mix(c, vec3(.72, .84, .95), fr * .70) + s * .40; c += (smoothstep(.86, 1.25, k) * .30) * smoothstep(0., 1., uFast) * mix(vec3(1.), vec3(1., .86, .62), m);
  float al = mix(.62, .97, smoothstep(0., .12, d)); al = mix(al, max(al, .93), m);
  if (uIce > 0.) { float f = fbm(p.xz * 3.), cr = smoothstep(.045, .0, abs(vn(p.xz * 5.) - .5)) + .6 * smoothstep(.03, .0, abs(vn(p.xz * 11. + 5.) - .5)), w = smoothstep(f * .9, f * .9 + .12, uIce * 1.12); vec3 ic = mix(vec3(.80, .90, .96), vec3(.95, .98, 1.), f) - cr * vec3(.22, .13, .07) + s * .15; c = mix(c, ic, w); al = mix(al, 1., w); }
  return vec4(c, al * smoothstep(0., .010, d));
}`;
const HEAD = (u) => `precision highp float;\n${Object.keys(u).map((k) => `uniform ${typeof u[k].value === 'number' ? 'float' : u[k].value.isVector3 ? 'vec3' : u[k].value.isVector2 ? 'vec2' : u[k].value.isTexture ? 'sampler2D' : 'vec4'} ${k};`).join('\n')}\n${NOISE}`;

function sheet(n, m, f) {
  const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
const mix = (a, b, t) => a + (b - a) * t;

/**
 * 建一个立体剖面模型。
 * box：{ x, z, y }，半宽、半深、底面高度；cx：中心的 X；res：[横向, 纵深] 网格数
 * glsl：必须写 float surf(vec2 p)（地面高度）、vec3 topc(vec3 p, vec3 n)（地面颜色）、vec3 cutc(vec3 p, float t)（切面颜色，t 是这里的地面高度）；
 *       有水时再写 float wat(vec2 p)（水面高度，没有水的地方写 -9.）
 * uniforms：{ uBed: 0.1, … }，数值或 THREE.Vector
 */
export function solid({ box, glsl, uniforms = {}, res = [300, 130], water = true, parent }) {
  const { stage } = ctx, { x: X, z: Z, y: Y } = box, g = new THREE.Group(), u = {}; const made = [];
  for (const k in { uTime: 0, uMud: 0, uIce: 0, uAdv: 0, uFast: 0, ...uniforms }) u[k] = { value: k in uniforms ? uniforms[k] : 0 };
  const head = HEAD(u) + glsl, G = { top: sheet(res[0], res[1], (a, b) => [mix(-X, X, a), 0, mix(-Z, Z, b)]), front: sheet(res[0], 1, (a, b) => [mix(-X, X, a), b, Z]), back: sheet(res[0] >> 1, 1, (a, b) => [mix(X, -X, a), b, -Z]), left: sheet(res[1], 1, (a, b) => [-X, b, mix(-Z, Z, a)]), right: sheet(res[1], 1, (a, b) => [X, b, mix(Z, -Z, a)]) };
  const vert = (body) => `${head}\nvarying vec3 vP, vN; varying float vT, vW;\nvoid main() { vec2 q = position.xz; float t = surf(q); vT = t; vW = -9.; vN = vec3(0., 1., 0.); ${body} gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
  const add = (geo, vs, fs, { order = 0, ...o } = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert(vs), fragmentShader: `${head}\nvarying vec3 vP, vN; varying float vT, vW;\n${fs}`, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; m.renderOrder = order; made.push(m.material); g.add(m); return m; };
  const e = '.006';
  add(G.top, `vP = vec3(q.x, t, q.y); vN = normalize(vec3(surf(q - vec2(${e}, 0.)) - surf(q + vec2(${e}, 0.)), .012, surf(q - vec2(0., ${e})) - surf(q + vec2(0., ${e}))));`,
    'void main() { vec3 n = normalize(vN), c = topc(vP, n); float l = max(dot(n, normalize(vec3(-.52, .68, .42))), 0.); gl_FragColor = vec4(c * (vec3(.36, .39, .45) + vec3(.98, .92, .80) * l * .92), 1.); }');
  for (const [k, s] of [['front', '1.'], ['back', '.7'], ['left', '.80'], ['right', '.80']]) add(G[k], `vP = vec3(q.x, mix(${Y.toFixed(3)}, t, position.y), q.y);`, `void main() { vec3 c = cutc(vP, vT); gl_FragColor = vec4(c * ${s}, 1.); }`);
  if (water) {
    const wet = { transparent: true, depthWrite: false };
    add(G.top, 'float w = wat(q); vW = w; vP = vec3(q.x, max(w, -1.), q.y);', `${WATER}\nvoid main() { float d = vW - surf(vP.xz); if (vW < -1. || d < 0.) discard; gl_FragColor = watc(vP, d, false); }`, { ...wet, order: 3 });
    for (const k of ['front', 'back', 'left', 'right']) add(G[k], 'float w = wat(q); vW = w; vP = vec3(q.x, mix(t, max(w, t), position.y), q.y);', `${WATER}\nvoid main() { if (vW < -1. || vW - vT < .0005) discard; gl_FragColor = watc(vP, vW - vP.y, true); if (uIce > .5 && vW - vP.y < .022) gl_FragColor = vec4(.86, .94, .98, 1.); }`, { ...wet, order: 2 });
  }
  if (parent) parent.add(g); else stage.add(g);
  stage.own({ remove() { made.forEach((m) => m.dispose()); Object.values(G).forEach((q) => q.dispose()); } });
  return { group: g, u, head, box, made, set(o) { for (const k in o) u[k].value = o[k]; stage.touch(); } };
}

/** 模型后面的衬底：中间略亮的深蓝，代替星空 */
export function backdrop({ warm = 0 } = {}) {
  const { stage } = ctx, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { w: { value: warm } }, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'precision highp float; varying vec2 q; uniform float w; void main() { float r = length((q - vec2(.3, -.02)) * vec2(.95, .85)); vec3 c = mix(mix(vec3(.15, .27, .43), vec3(.26, .30, .36), w), vec3(.02, .04, .087), smoothstep(0., 1.2, r)); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (n - .5) / 255., 1.); }' }));
  m.frustumCulled = false; m.renderOrder = -100; stage.globe.root.visible = false; stage.sky.visible = false; stage.add(m);
  stage.own({ remove() { stage.sky.visible = true; m.geometry.dispose(); m.material.dispose(); } });
}

// ---------- 地面上的小东西：树、草、房子。高度由模型的 surf() 决定，地面变了跟着变 ----------
export const random = (z = 77) => () => ((z = z * 16807 % 2147483647) - 1) / 2147483646;
function merge(parts) { // [几何体, 颜色, 矩阵]
  const p = [], n = [], c = [], col = new THREE.Color();
  for (const [g0, k, m] of parts) { const g = (g0.index ? g0.toNonIndexed() : g0).clone(); if (m) g.applyMatrix4(m); g.computeVertexNormals(); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); col.setStyle(k, THREE.LinearSRGBColorSpace); for (let i = 0; i < g.attributes.position.count; i++) c.push(col.r, col.g, col.b); g0.dispose(); g.dispose(); }
  const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('nor', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('col', new THREE.Float32BufferAttribute(c, 3)); return o;
}
const M = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
const SHAPES = {
  tree: () => merge([[new THREE.CylinderGeometry(.05, .08, .5, 5), '#6b4a2f', M(0, .25, 0)], [new THREE.IcosahedronGeometry(.34, 1), '#4f8a36', M(0, .72, 0, 1, .95)], [new THREE.IcosahedronGeometry(.24, 1), '#63a344', M(.17, .92, .08)], [new THREE.IcosahedronGeometry(.22, 1), '#427a2e', M(-.18, .86, -.06)]]),
  pine: () => merge([[new THREE.CylinderGeometry(.04, .06, .3, 5), '#5d4029', M(0, .15, 0)], [new THREE.ConeGeometry(.30, .55, 7), '#2f6b3a', M(0, .50, 0)], [new THREE.ConeGeometry(.23, .5, 7), '#397a43', M(0, .78, 0, 1, 1, 1, .4)], [new THREE.ConeGeometry(.15, .4, 7), '#468b4e', M(0, 1.04, 0, 1, 1, 1, .9)]]),
  grass: () => { const L = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .10 + .05 * (i % 3), b = new THREE.ConeGeometry(.045, .62 + .12 * (i % 3), 3); L.push([b, i % 2 ? '#7fae45' : '#5c9236', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * .45, 0, -Math.cos(a) * .45)).setPosition(Math.cos(a) * r, .3, Math.sin(a) * r)]); } return merge(L); },
  tower: () => { const L = [[new THREE.BoxGeometry(.8, 2.2, .7), '#c9d2dc', M(0, 1.1, 0)], [new THREE.BoxGeometry(.5, .12, .4), '#8d99a8', M(0, 2.26, 0)]]; for (let i = 0; i < 7; i++) for (const z of [1, -1]) L.push([new THREE.BoxGeometry(.66, .13, .02), '#4c6a8c', M(0, .28 + i * .28, z * .355)]); for (let i = 0; i < 7; i++) for (const x of [1, -1]) L.push([new THREE.BoxGeometry(.02, .13, .54), '#557498', M(x * .405, .28 + i * .28, 0)]); return merge(L); },
  block: () => { const L = [[new THREE.BoxGeometry(1.3, 1, .7), '#d8cdbd', M(0, .5, 0)], [new THREE.BoxGeometry(1.34, .06, .74), '#a09485', M(0, 1.02, 0)]]; for (let i = 0; i < 3; i++) for (const z of [1, -1]) L.push([new THREE.BoxGeometry(1.14, .14, .02), '#5a7592', M(0, .24 + i * .28, z * .355)]); return merge(L); },
  house: () => merge([[new THREE.BoxGeometry(1, .6, .7), '#efe6d6', M(0, .3, 0)], [new THREE.CylinderGeometry(.001, .62, .42, 4, 1), '#b5533c', M(0, .81, 0, 1.22, 1, .9, Math.PI / 4)], [new THREE.BoxGeometry(.18, .32, .02), '#6b4a2f', M(-.05, .16, .355)], [new THREE.BoxGeometry(.16, .16, .02), '#3d5a78', M(.28, .34, .355)], [new THREE.BoxGeometry(.16, .16, .02), '#3d5a78', M(-.34, .34, .355)]]),
};
/**
 * list：[x, z, 大小, 门槛]。门槛 0—1：amount 超过它才长出来，所以调植被时一棵一棵变多变少
 * model：solid() 的返回值；shadow：脚下的影子
 */
export function plant(model, kind, list, { amount = 1, order = 1 } = {}) {
  const { stage } = ctx, n = list.length, a = new Float32Array(n * 4); list.forEach((v, i) => a.set([v[0], v[1], v[2], v[3] === undefined ? 0 : v[3]], i * 4));
  const g = SHAPES[kind](), u = { ...model.u, uAmount: { value: amount }, uLeaf: { value: 1 } }; g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const grow = 'float k = smoothstep(a.w, a.w + .06, uAmount * 1.06) * a.z;', hd = `${model.head}\nuniform float uAmount, uLeaf; attribute vec4 a;`;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `${hd} attribute vec3 nor, col; varying vec3 vC; varying float vL;
void main() { ${grow} float r = fract(a.x * 37.7 + a.y * 91.3) * 6.283, c = cos(r), s = sin(r); ${['house', 'tower', 'block'].includes(kind) ? `r = ${kind === 'house' ? '(fract(a.x * 7.7) - .5) * .5' : '0.'}; c = cos(r); s = sin(r);` : ''} vec3 p = position * k, q = nor; p.xz = mat2(c, s, -s, c) * p.xz; q.xz = mat2(c, s, -s, c) * q.xz;
  p += vec3(a.x, surf(a.xy) - .004, a.y); vL = max(dot(normalize(q), normalize(vec3(-.52, .68, .42))), 0.); float green = step(col.r * 1.05, col.g); vC = mix(col, mix(vec3(.55, .45, .30), vec3(.46, .36, .26), fract(r)), green * (1. - uLeaf)) * (.88 + .24 * fract(r * 3.1)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); if (k < .0001) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: 'precision highp float; varying vec3 vC; varying float vL; void main() { gl_FragColor = vec4(vC * (vec3(.46, .49, .55) + vec3(.92, .86, .74) * vL * .85), 1.); }' }));
  // 影子：贴地的一小片暗色
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); sg.setIndex([0, 2, 1, 0, 3, 2]); sg.setAttribute('a', g.getAttribute('a')); sg.instanceCount = n;
  const w = kind === 'house' || kind === 'block' ? .85 : kind === 'tower' ? .75 : kind === 'grass' ? .3 : .44;
  const s = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: `${hd} varying vec2 q; varying float o; void main() { ${grow} q = position.xz; o = step(.0001, k); vec2 p = a.xy + q * k * ${w.toFixed(2)} + vec2(.22, -.16) * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, surf(p) + .003, p.y, 1.); }`, fragmentShader: 'precision highp float; varying vec2 q; varying float o; void main() { gl_FragColor = vec4(.04, .07, .05, o * .42 * smoothstep(1., .35, length(q))); }' }));
  m.frustumCulled = s.frustumCulled = false; m.renderOrder = order; s.renderOrder = order; model.group.add(s, m); stage.own({ remove() { g.dispose(); sg.dispose(); m.material.dispose(); s.material.dispose(); } });
  return { mesh: m, u, amount(v) { u.uAmount.value = v; stage.touch(); }, leaf(v) { u.uLeaf.value = v; }, show(v) { m.visible = s.visible = v; stage.touch(); } };
}

/** 云和雨。box：{ x0, x1, z0, z1, top, low }；amount(0—1) 调雨的大小，cloud(0—1) 调云的多少；snow：下的是雪 */
export function rain({ x0, x1, z0, z1, top, low = -.2, n = 900, parent, clouds = true, puff = 90, size = 1, snow = 0 }) {
  const { stage } = ctx, R = random(31), u = { uTime: { value: 0 }, uA: { value: 0 }, uC: { value: 0 }, uS: { value: snow }, uB: { value: new THREE.Vector4(x0, x1, z0, z1) }, uY: { value: new THREE.Vector2(low, top) } }, g = new THREE.Group(), made = [];
  const inst = (pos, idx, cnt, vs, fs, order, sort) => {
    const q = new THREE.InstancedBufferGeometry(), a = []; q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); for (let i = 0; i < cnt; i++) a.push([R(), R(), R(), R()]); if (sort) a.sort((s, t) => s[2] - t[2]);
    q.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(a.flat()), 4)); q.instanceCount = cnt; const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `precision highp float; attribute vec4 a; varying vec2 q; varying float o, id; uniform float uTime, uA, uC, uS; uniform vec4 uB; uniform vec2 uY;${vs}`, fragmentShader: `precision highp float; varying vec2 q; varying float o, id; uniform float uA, uC, uS;${NOISE}${fs}` }));
    m.frustumCulled = false; m.renderOrder = order; g.add(m); made.push(q, m.material);
  };
  inst([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], n, `void main() { float y = mix(uY.y, uY.x, fract(a.y + uTime * (1.5 + .5 * a.w) * mix(1., .16, uS))); o = step(a.w, uA * 1.02) * smoothstep(0., .02, uA); q = position.xy; id = a.x; vec4 c = modelViewMatrix * vec4(mix(uB.x, uB.y, a.x) + y * .05, y + position.y * mix(.085, .016, uS), mix(uB.z, uB.w, a.z), 1.); c.x += position.x * mix(.0042, .008, uS); gl_Position = projectionMatrix * c; }`, 'void main() { gl_FragColor = vec4(.78, .90, 1., o * mix(.85 * (1. - abs(q.x)) * smoothstep(0., .4, q.y), smoothstep(1., .5, length(vec2(q.x, q.y * 2. - 1.))), uS)); }', 12);
  if (clouds) inst([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], puff, `void main() { o = smoothstep(a.w * .5, a.w * .5 + .2, uC * 1.3); id = a.x; q = position.xy; float w = uB.y - uB.x; vec4 c = modelViewMatrix * vec4(mix(uB.x - .04 * w, uB.y + .04 * w, a.x) + .03 * sin(uTime * .3 + a.y * 6.), uY.y + a.y * .12, mix(uB.z, uB.w, a.z), 1.); float eg = abs(a.x * 2. - 1.); eg *= eg; c.y -= .05 * eg; c.xy += position.xy * (.16 + .13 * a.w) * (1. - .5 * eg) * vec2(1.4, .9) * ${size.toFixed(2)}; gl_Position = projectionMatrix * c; }`, 'void main() { float r = length(q), n = fbm(q * 2.2 + id * 40.), d = smoothstep(1., .12, r + (n - .5) * .9), l = clamp(.52 + q.y * .30 + (n - .5) * .4, 0., 1.); gl_FragColor = vec4(mix(mix(vec3(.62, .68, .77), vec3(.40, .46, .55), uA), mix(vec3(1.), vec3(.84, .88, .93), uA), l), d * o * .62); }', 13, true);
  (parent || stage.scene).add(g); stage.own({ remove() { g.parent && g.parent.remove(g); made.forEach((m) => m.dispose()); } }); stage.tick((dt) => { u.uTime.value += dt; });
  return { group: g, get value() { return u.uA.value; }, u, amount(v) { u.uA.value = v; stage.touch(); }, cloud(v) { u.uC.value = v; stage.touch(); },
    /** 渐变：雨量、云量（省略时跟着雨走） */
    to(v, c = Math.min(1, v * 1.2), dur = .8) { const a = u.uA.value, b = u.uC.value; stage.tween('rain' + g.id, dur, (t) => { u.uA.value = a + (v - a) * t; u.uC.value = b + (c - b) * t; }); } };
}

/** 成群的小圆点（泥沙、盐分）。data 每个点三个数，改完调用 update() */
export function dots(n, { size = 8, color = '#f2d08a', opacity = 1, parent, order = 6, edge = .55 } = {}) {
  const { stage } = ctx, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3).fill(-9), s = new Float32Array(n).fill(1); g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('s', new THREE.BufferAttribute(s, 1).setUsage(THREE.DynamicDrawUsage));
  const u = { k: { value: 1 }, c: { value: stage.color(color) }, o: { value: opacity } }, m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: true, vertexShader: 'attribute float s; uniform float k; varying float v; void main() { v = s; gl_PointSize = k * s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); if (s <= 0.) gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: `precision highp float; uniform vec3 c; uniform float o; varying float v; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(c * .55, c, smoothstep(.98, ${edge.toFixed(2)}, d)), o * smoothstep(1., .86, d)); }` }));
  m.frustumCulled = false; m.renderOrder = order; (parent || stage.scene).add(m); stage.onFrame(() => { u.k.value = size * stage.px; }); stage.own({ remove() { m.parent && m.parent.remove(m); g.dispose(); m.material.dispose(); } });
  return { obj: m, data: p, size: s, n, u, update() { g.attributes.position.needsUpdate = true; g.attributes.s.needsUpdate = true; stage.touch(); } };
}
