// 三维部件：程序生成的高程场、烘焙地面、会流动的水面、实体模型、树、粒子。舞台用共用的地形引擎。
import { createTerrainView, THREE } from '../../shared/terrain/view.js';
import { Field } from '../../shared/terrain/field.js';
import { ctx } from './common.js';
export { THREE };
export const view = () => ctx.view || (ctx.view = createTerrainView(ctx.shell));
export const rgb = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);

// ---------- 随机和噪声 ----------
export const random = (seed = 7) => () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function vn(x, y) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g; }
export const fbm = (x, y, n = 4) => { let a = .5, s = 0; for (let i = 0; i < n; i++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; };
export const ridge = (x, y, n = 4) => { let a = .55, s = 0; for (let i = 0; i < n; i++) { const v = 1 - Math.abs(2 * vn(x, y) - 1); s += a * v * v; x = x * 2.07 + 9.7; y = y * 2.07 + 3.1; a *= .5; } return s; };

/** 中心线：经过给定的点，平滑后重新取样。near(x, y) → 离线多远、在线的哪一侧、走到百分之几、方向 */
export function path(pts, n = 60) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), false, 'centripetal'), P = c.getSpacedPoints(n).map((v) => [v.x, v.z]), len = c.getLength();
  const at = (t, off = 0) => { const u = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(u), f = u - i, a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return { x: a[0] + dx * f - dy / L * off, y: a[1] + dy * f + dx / L * off, dx: dx / L, dy: dy / L }; }; // off 为正：前进方向的右边
  const near = (x, y) => { let best = 1e18, k = 0, side = 1, q = P[0], e = P[1]; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))), u = x - a[0] - dx * t, v = y - a[1] - dy * t, d = u * u + v * v; if (d < best) { best = d; k = (i + t) / n; side = dx * v - dy * u > 0 ? 1 : -1; q = a; e = b; } } const L = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1; return { d: Math.sqrt(best), t: k, side, dx: (e[0] - q[0]) / L, dy: (e[1] - q[1]) / L }; };
  return { P, len, at, near };
}

/** 一块模型地形。fn(x, y) 给出高度；x 向右，y 向观众，单位米 */
export function model({ W, H, nx, ny, exag = 1, base = 0, floor }, fn) {
  const data = new Float32Array(nx * ny); for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++) data[k++] = fn(i / (nx - 1) * W, j / (ny - 1) * H);
  const field = new Field({ w: nx, h: ny, data, width: W, height: H }), m = Math.max(W, H), S = 2 / m, sx = W / m, sz = H / m;
  const hf = new Uint16Array(data.length); for (let i = 0; i < hf.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(data[i] - field.min);
  const tH = new THREE.DataTexture(hf, nx, ny, THREE.RedFormat, THREE.HalfFloatType); tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
  return { field, W, H, S, exag, base, floor, tH, to: (x, y, e) => [x * S - sx, (e - base) * S * exag, y * S - sz], at: (x, y) => field.at(x, y), image: null };
}
/** 把模型放上舞台。每一步开始时调用 */
export function stand(M) { const v = view(); if (v.field !== M.field) { v.setField(M.field, { exag: M.exag, base: M.base, floor: M.floor }); } v.setImage(M.image); v.look({ image: 1, tint: 0, line: 0, water: 0, over: 0, mark: 0, dim: 1, exag: M.exag, base: M.base, floor: M.floor }, 0); return v; }

// ---------- 地面贴图：在显卡上画一次，存成图片 ----------
const NOISE = /* glsl */`
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`;
/** body 里写 vec3 ground(vec2 p, float h, vec3 n)：p 是平面位置（米），h 高度，n 法线 */
export function bake(M, body, { w = 2048, shadow = .5, scale = 1 } = {}) {
  const { renderer } = view(), hh = Math.round(w * M.H / M.W), rt = new THREE.WebGLRenderTarget(w, hh, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tH: { value: M.tH }, uWH: { value: new THREE.Vector2(M.W, M.H) }, uLow: { value: M.field.min }, uTop: { value: M.field.max } },
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D tH; uniform vec2 uWH; uniform float uLow, uTop; ${NOISE}
float H(vec2 p) { return texture2D(tH, p / uWH).r + uLow; }
${body}
void main() { vec2 p = vec2(v.x, 1. - v.y) * uWH; float e = uWH.x / 700., h = H(p); vec3 n = normalize(vec3(H(p - vec2(e, 0.)) - H(p + vec2(e, 0.)), 2. * e, H(p - vec2(0., e)) - H(p + vec2(0., e))));
  vec3 c = ground(p, h, n); float lit = 1.; vec3 s = normalize(vec3(.62, ${(.62 / scale).toFixed(3)}, .50)); // 阳光从右前上方来，沿光线找有没有更高的地方
  for (int i = 1; i < 60; i++) { float t = float(i) * uWH.x * .004; vec2 q = p + s.xz * t; if (q.x < 0. || q.y < 0. || q.x > uWH.x || q.y > uWH.y) break; float over = H(q) - (h + s.y * t + .5); lit = min(lit, 1. - smoothstep(0., uWH.x * .006, over)); }
  float ao = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 q = p + vec2(cos(a), sin(a)) * uWH.x * .012; ao += clamp((H(q) - h) / (uWH.x * .02), 0., 1.); } 
  c *= mix(1., .55, ao / 8.) * mix(${(1 - shadow).toFixed(2)}, 1., lit); gl_FragColor = vec4(pow(clamp(c, 0., 1.) / 1.06, vec3(1.163)), 1.); }` });
  const sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; sc.add(q); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const draw = () => { renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null); }; draw(); renderer.domElement.addEventListener('webglcontextrestored', draw);
  M.image = rt.texture; return M;
}

// ---------- 实体：统一的阳光 ----------
const SUN = 'normalize(vec3(.62, .62, .50))';
/** 顶点颜色的实体材质，支持实例化 */
export const solidMat = (uniforms = {}, frag = '') => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTint: { value: new THREE.Color(1, 1, 1) }, ...uniforms },
  vertexShader: `attribute vec3 aC; varying vec3 vN, vC, vP; void main() { mat4 m = modelMatrix;
#ifdef USE_INSTANCING
m = m * instanceMatrix;
#endif
vC = aC;
#ifdef USE_INSTANCING_COLOR
vC *= instanceColor;
#endif
vN = normalize(mat3(m) * normal); vec4 w = m * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `precision highp float; varying vec3 vN, vC, vP; uniform vec3 uTint; ${frag.includes('uniform') ? frag.split('//main')[0] : ''}
void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = vC * uTint; ${frag.includes('//main') ? frag.split('//main')[1] : ''} float d = max(dot(n, ${SUN}), 0.); gl_FragColor = vec4(c * (.50 + .16 * n.y + .52 * d), 1.); }` });

/** 用米坐标拼实体：盒子、四边形、房子，最后合成一个网格 */
export class Geo {
  constructor(M) { this.M = M; this.p = []; this.c = []; }
  tri(a, b, c, col) { const k = rgb(col); for (const v of [a, b, c]) { this.p.push(...this.M.to(...v)); this.c.push(k.r, k.g, k.b); } return this; }
  quad(a, b, c, d, col) { return this.tri(a, b, c, col).tri(a, c, d, col); }
  box(x0, y0, e0, x1, y1, e1, col, top = col) {
    const v = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? e1 : e0];
    return this.quad(v(0, 1, 0), v(1, 1, 0), v(1, 1, 1), v(0, 1, 1), col).quad(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1), col).quad(v(0, 0, 0), v(0, 1, 0), v(0, 1, 1), v(0, 0, 1), col).quad(v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1), col).quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1), top);
  }
  /** 房子。w、d 长宽，h 墙高，r 屋顶再高多少（0 是平顶），a 转角 */
  house(x, y, e, { w = 20, d = 14, h = 10, r = 6, a = 0, wall = '#e9dfcc', roof = '#8c5a44' } = {}) {
    const c = Math.cos(a), s = Math.sin(a), q = (u, v, z) => [x + u * c - v * s, y + u * s + v * c, e + z], W = w / 2, D = d / 2, o = 1.12; const ring = [[-W, -D], [W, -D], [W, D], [-W, D]];
    ring.forEach((k, i) => { const n = ring[(i + 1) % 4]; this.quad(q(...k, -h * .5), q(...n, -h * .5), q(...n, h), q(...k, h), wall); });
    if (!r) return this.quad(q(-W, -D, h), q(W, -D, h), q(W, D, h), q(-W, D, h), roof);
    this.tri(q(-W, -D, h), q(-W, D, h), q(-W, 0, h + r), wall).tri(q(W, -D, h), q(W, D, h), q(W, 0, h + r), wall);
    return this.quad(q(-W * o, -D * o, h - r * .12), q(W * o, -D * o, h - r * .12), q(W * o, 0, h + r), q(-W * o, 0, h + r), roof).quad(q(-W * o, D * o, h - r * .12), q(W * o, D * o, h - r * .12), q(W * o, 0, h + r), q(-W * o, 0, h + r), roof);
  }
  build(mat = solidMat()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; }
}
/** 一棵树的形状：round 阔叶，pine 松柏，poplar 杨树 */
function treeGeo(kind) {
  const parts = [], put = (g, c) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); parts.push([n, rgb(c)]); };
  const trunk = new THREE.CylinderGeometry(.05, .08, .5, 5); trunk.translate(0, .2, 0); put(trunk, '#6b5138');
  if (kind === 'pine') { for (const [r, hh, y] of [[.42, .7, .55], [.32, .6, .95], [.2, .5, 1.3]]) { const c = new THREE.ConeGeometry(r, hh, 7); c.translate(0, y, 0); put(c, '#3f6b3c'); } }
  else if (kind === 'poplar') { const c = new THREE.IcosahedronGeometry(.5, 1); c.scale(.42, 1.35, .42); c.translate(0, .95, 0); put(c, '#5f9440'); }
  else { for (const [x, y, z, r] of [[0, .72, 0, .42], [.24, .58, .1, .3], [-.2, .6, -.12, .3]]) { const c = new THREE.IcosahedronGeometry(r, 1); c.translate(x, y, z); put(c, '#4c7836'); } }
  const N = parts.reduce((s, [g]) => s + g.attributes.position.count, 0), p = new Float32Array(N * 3), n = new Float32Array(N * 3), c = new Float32Array(N * 3); let o = 0;
  for (const [g, k] of parts) { p.set(g.attributes.position.array, o * 3); n.set(g.attributes.normal.array, o * 3); for (let i = 0; i < g.attributes.position.count; i++) c.set([k.r, k.g, k.b], (o + i) * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); return g;
}
/** 树林。list：[[x, y, 高（米）], …]，贴着地面 */
export function trees(M, kind, list, seed = 3) {
  const m = new THREE.InstancedMesh(treeGeo(kind), solidMat(), list.length), o = new THREE.Object3D(), k = new THREE.Color(), r = random(seed); m.frustumCulled = false;
  list.forEach(([x, y, s], i) => { const p = M.to(x, y, M.at(x, y)), z = s * M.S / 1.4; o.position.set(p[0], p[1], p[2]); o.rotation.y = r() * 6.28; o.scale.setScalar(z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const b = .80 + r() * .3; m.setColorAt(i, k.setRGB(b * (.94 + r() * .2), b, b * .9)); });
  return m;
}

// ---------- 水 ----------
let noiseTex = null;
/** 可以无缝拼接的噪声图 */
function tNoise() {
  if (noiseTex) return noiseTex; const n = 256, d = new Uint8Array(n * n * 4), r = random(11), oct = [8, 16, 32, 64].map((k) => ({ k, a: Float32Array.from({ length: k * k }, r) }));
  const s = ({ k, a }, x, y) => { x *= k / n; y *= k / n; const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (u, v) => a[((v + k) % k) * k + (u + k) % k]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; };
  for (let y = 0, p = 0; y < n; y++) for (let x = 0; x < n; x++, p += 4) { const v = (s(oct[0], x, y) + s(oct[1], x, y) * .7 + s(oct[2], x, y) * .5 + s(oct[3], x, y) * .35) / 2.55; d[p] = d[p + 1] = d[p + 2] = v * 255; d[p + 3] = 255; }
  noiseTex = new THREE.DataTexture(d, n, n); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true; return noiseTex;
}
const WATER_FRAG = /* glsl */`precision highp float;
varying vec2 vM, vF; varying vec3 vP; varying float vL, vA, vK;
uniform sampler2D tH, tN; uniform vec2 uWH; uniform float uLow, uT, uMud, uFoam, uDeep, uTile, uSpeed, uAlpha, uShore; uniform vec3 uEye, uShallow, uDark, uSand; uniform vec4 uBox;
float lic(vec2 p, vec2 v, float a) { vec2 q = p - v * (a - .5) * uTile * .55, d = v * uTile * .022; float s = 0.; for (int i = -3; i <= 3; i++) s += texture2D(tN, (q + d * float(i)) / uTile).r; return s / 7.; } // 沿流向拉长的纹理
void main() {
  if (vM.x < uBox.x || vM.y < uBox.y || vM.x > uBox.z || vM.y > uBox.w) discard;
  float h = texture2D(tH, vM / uWH).r + uLow, d = vL - h; if (d < 0.) discard;
  float k = 1. - exp(-d / uDeep); float mu = smoothstep(0., .62, uMud); vec3 deep = mix(uDark, uSand * .70, mu), c = mix(mix(uShallow, uSand, mu), deep, k);
  if (vK > -.5) { gl_FragColor = vec4(mix(deep * .62, c, vK * .8 + .1), min(1., uAlpha + .08)); return; }
  float a = fract(uT * uSpeed), b = fract(a + .5), w = abs(2. * a - 1.), n = mix(lic(vM, vF, a), lic(vM + uTile * .37, vF, b), w), m = (n - .5) * 2.6;
  vec3 e = normalize(uEye - vP); float f = pow(1. - max(e.y, 0.), 3.); c += m * mix(.10, .16, min(1., length(vF))); c = mix(c, mix(vec3(.62, .76, .90), vec3(.80, .74, .62), mu), f * .5 * (.75 + m * .5)); c += vec3(1., .96, .85) * smoothstep(.30, .62, m) * .16;
  float foam = clamp(vA * uFoam, 0., 1.); c = mix(c, vec3(.95, .98, 1.), smoothstep(.62 - foam * .62, 1.02 - foam * .62, n + .12) * min(1., foam * 1.5));
  float edge = 1. - smoothstep(0., uShore, d); c = mix(c, vec3(.88, .94, .96), edge * .42 * (.6 + n));
  gl_FragColor = vec4(c, mix(.62, uAlpha, k) * smoothstep(0., uShore * .35, d));
}`;
/**
 * 水面。fn(x, y) → null（这里没有水）或 { w: [三个水位的权重], l: 另加的高度, v: [流向 x, y], f: 白浪 }。
 * 再给 b（坡面高度），.u.uFilm 大于 0 时，水面至少比坡面高 uFilm，用来画漫过堰面的薄水。
 * .level(a, b, c) 设三个水位（米）。nx、ny 是网格密度。
 */
export function water(M, nx, ny, fn, o = {}) {
  const pos = [], aW = [], aL = [], aV = [], aF = [], aK = [], aG = [], aB = [], ix = [], id = new Int32Array((nx + 1) * (ny + 1)).fill(-1); let n = 0;
  const put = (x, y, q, k, g) => { const p = M.to(x, y, 0); pos.push(x, y, p[0], p[2]); aW.push(...q.w); aL.push(q.l || 0); aV.push(...(q.v || [0, 0])); aF.push(q.f || 0); aK.push(k); aG.push(g); aB.push(q.b === undefined ? -1e4 : q.b); return n++; };
  const G = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = i / nx * M.W, y = j / ny * M.H, q = fn(x, y); G.push(q); if (q) id[j * (nx + 1) + i] = put(x, y, q, -1, 0); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, v = [id[a], id[a + 1], id[a + nx + 1], id[a + nx + 2]]; if (v.every((t) => t >= 0)) ix.push(v[0], v[2], v[1], v[1], v[2], v[3]); }
  const side = (list) => { for (let i = 1; i < list.length; i++) { const [x0, y0] = list[i - 1], [x1, y1] = list[i], p = fn(x0, y0), q = fn(x1, y1); if (!p || !q) continue; const a = put(x0, y0, p, 0, M.at(x0, y0)), b = put(x0, y0, p, 1, M.at(x0, y0)), c = put(x1, y1, q, 0, M.at(x1, y1)), d = put(x1, y1, q, 1, M.at(x1, y1)); ix.push(a, c, b, b, c, d); } };
  const row = (c, f) => Array.from({ length: c * 2 + 1 }, (_, i) => f(i / c / 2)); side(row(nx, (t) => [t * M.W, M.H])); side(row(nx, (t) => [t * M.W, 0])); side(row(ny, (t) => [0, t * M.H])); side(row(ny, (t) => [M.W, t * M.H])); // 模型四边露出的水的侧面
  const g = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); A('position', new Float32Array(n * 3), 3); A('aP', pos, 4); A('aW', aW, 3); A('aL', aL, 1); A('aV', aV, 2); A('aF', aF, 1); A('aK', aK, 1); A('aG', aG, 1); A('aB', aB, 1); g.setIndex(ix);
  const v = view(), u = { tH: { value: M.tH }, tN: { value: tNoise() }, uWH: { value: new THREE.Vector2(M.W, M.H) }, uLow: { value: M.field.min }, uT: { value: 0 }, uMud: { value: 0 }, uFoam: { value: 1 }, uDeep: { value: o.deep || 12 }, uTile: { value: o.tile || M.W * .16 }, uSpeed: { value: o.speed || .5 }, uAlpha: { value: o.alpha || .95 }, uShore: { value: o.shore || 2 }, uEye: { value: new THREE.Vector3() }, uShallow: { value: rgb(o.shallow || '#5fb0c2') }, uDark: { value: rgb(o.dark || '#1b5f86') }, uSand: { value: rgb('#b98e55') }, uBox: { value: new THREE.Vector4(-1, -1, M.W + 1, M.H + 1) }, uL: { value: new THREE.Vector3() }, uFilm: { value: 0 }, uS: { value: M.S * M.exag }, uBase: { value: M.base } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: WATER_FRAG,
    vertexShader: `attribute vec4 aP; attribute vec3 aW; attribute float aL, aF, aK, aG, aB; attribute vec2 aV; uniform vec3 uL; uniform float uS, uBase, uFilm; varying vec2 vM, vF; varying vec3 vP; varying float vL, vA, vK;
void main() { vM = aP.xy; vF = aV; vA = aF; vK = aK; vL = aL + dot(aW, uL); if (uFilm > 0.) vL = max(vL, aB + uFilm); float e = aK < -.5 ? vL : mix(min(aG, vL), vL, aK); vP = vec3(aP.z, (e - uBase) * uS, aP.w); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }` }));
  m.frustumCulled = false; m.renderOrder = o.order || 4;
  return Object.assign(m, { u, level(a, b = 0, c = 0) { u.uL.value.set(a, b, c); v.touch(); return m; }, run() { v.add(m); v.tick((dt) => { u.uT.value += dt; u.uEye.value.copy(v.camera.position); }); return m; } });
}
/** 会流动的带子：渠水、水舌。rows：[[左边点, 右边点], …]，每个点 [x, y, 高度]；foam 0–1 */
export function ribbon(M, rows, { color = '#4fa6c4', foam = 0, tile = 60, speed = 1, alpha = .95, order = 5 } = {}) {
  const g = new THREE.BufferGeometry(), u = { tN: { value: tNoise() }, uT: { value: 0 }, uC: { value: rgb(color) }, uFoam: { value: foam }, uSpeed: { value: speed }, uAlpha: { value: alpha }, uGrow: { value: 1 } };
  const set = (rs) => { const p = [], q = [], ix = []; let s = 0; rs.forEach(([a, b], i) => { const A = M.to(...a), B = M.to(...b); if (i) { const [c] = rs[i - 1], C = M.to(...c); s += Math.hypot(A[0] - C[0], A[1] - C[1], A[2] - C[2]) / M.S; } const w = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / M.S; p.push(...A, ...B); q.push(s / tile, 0, i / (rs.length - 1), s / tile, w / tile, i / (rs.length - 1)); if (i) { const k = i * 2 - 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); };
  set(rows);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aQ; varying vec3 q; void main() { q = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec3 q; uniform sampler2D tN; uniform vec3 uC; uniform float uT, uFoam, uSpeed, uAlpha, uGrow; void main() { if (q.z > uGrow) discard; vec2 p = vec2(q.x * .22 - uT * uSpeed * .22, q.y * 1.3); float n = texture2D(tN, p).r * .65 + texture2D(tN, p * 2.3 + .4).r * .35, m = (n - .5) * 2.4; vec3 c = uC * (1. + m * .34) + smoothstep(.35, .8, m) * .14; float f = smoothstep(.72 - uFoam * .72, 1. - uFoam * .6, n + .08) * min(1., uFoam * 1.6); gl_FragColor = vec4(mix(c, vec3(.95, .98, 1.), f), uAlpha * mix(1., .55 + .6 * n, uFoam * .6)); }' }));
  m.frustumCulled = false; m.renderOrder = order; const v = view();
  return Object.assign(m, { u, set, run() { v.add(m); v.tick((dt) => { u.uT.value += dt; }); return m; } });
}

// ---------- 粒子 ----------
/** n 个小圆点。.put(i, x, y, e, 大小, 不透明度) 之后调用 .flush() */
export function dots(M, n, { color = '#ffffff', edge = '#000000', soft = 0, order = 6, through = false } = {}) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n * 2), u = { uC: { value: rgb(color) }, uE: { value: rgb(edge) }, uPx: { value: 1 }, uSoft: { value: soft } }; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: !through, vertexShader: 'attribute vec2 aS; uniform float uPx; varying float a; void main() { a = aS.y; gl_PointSize = a > 0. ? aS.x * uPx : 0.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying float a; uniform vec3 uC, uE; uniform float uSoft; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1. || a <= 0.) discard; vec3 c = mix(uC, uE, smoothstep(.62, .8, r) * (1. - uSoft)); gl_FragColor = vec4(c, a * mix(1. - smoothstep(.88, 1., r), pow(1. - r, 1.5), uSoft)); }' }));
  m.frustumCulled = false; m.renderOrder = order; const v = view();
  return Object.assign(m, { u, n, put(i, x, y, e, size, alpha = 1) { const q = M.to(x, y, e); p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; s[i * 2] = size; s[i * 2 + 1] = alpha; }, hide(i) { s[i * 2 + 1] = 0; }, flush() { g.attributes.position.needsUpdate = true; g.attributes.aS.needsUpdate = true; u.uPx.value = v.uniforms.uPx.value; }, run() { v.add(m); return m; } });
}
