// 户外实景：天空（云、太阳、星星、闪电）、草地、远山、雨雪冰雹雾、百叶箱、雨量器。场景 1、2、4 共用。
// 坐标：1 单位 = 1 米。镜头在北面朝南看，所以 +X 是西，-X 是东，-Z 是南：太阳从左（东）升起，经过南方，向右（西）落下。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const NOISE = /* glsl */`
float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
`;
/** 天气 → 画面参数。cover 云量，dark 云的厚暗，rain、snow、hail、fog、bolt、dust（沙尘）、frost（霜）0–1 */
export const LOOK = {
  sunny: { cover: .1, dark: 0 }, cloudy: { cover: .56, dark: .12 }, overcast: { cover: 1, dark: .42 },
  thunder: { cover: 1, dark: .88, rain: .7, bolt: 1 },
  rain1: { cover: 1, dark: .42, rain: .13 }, rain2: { cover: 1, dark: .55, rain: .34 }, rain3: { cover: 1, dark: .7, rain: .64 }, rain4: { cover: 1, dark: .85, rain: 1 },
  snow1: { cover: 1, dark: .2, snow: .12, white: .35 }, snow2: { cover: 1, dark: .28, snow: .4, white: .75 }, snow3: { cover: 1, dark: .36, snow: 1, white: 1 },
  sleet: { cover: 1, dark: .46, rain: .22, snow: .22, white: .25 }, hail: { cover: 1, dark: .8, hail: 1, rain: .12 }, fog: { cover: .9, dark: .1, fog: 1 },
  frost: { cover: .16, dark: .04, frost: 1 }, dust: { cover: .95, dark: .2, fog: .72, dust: 1 },
};
const KEYS = ['cover', 'dark', 'rain', 'snow', 'hail', 'fog', 'bolt', 'white', 'dust', 'frost'];

let W = null;
function build(stage) {
  const C = (r, g, b) => new THREE.Vector3(r, g, b);
  const U = {
    uTime: { value: 0 }, uHor: { value: .4 }, uAsp: { value: 1.78 }, uSun: { value: new THREE.Vector2(.7, .8) }, uAlt: { value: 45 }, uSunOn: { value: 1 },
    uCover: { value: .1 }, uDark: { value: 0 }, uFog: { value: 0 }, uFlash: { value: 0 }, uWhite: { value: 0 }, uDust: { value: 0 }, uFrost: { value: 0 }, uWet: { value: 0 },
    uLit: { value: C(1, 1, 1) }, uHaze: { value: C(.7, .8, .9) }, uFade: { value: 1 },
  };
  const g = new THREE.Group(), keep = [];
  const mat = (o) => { const m = new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) } }); keep.push(m); return m; };
  const put = (m, order) => { m.frustumCulled = false; if (order !== undefined) m.renderOrder = order; g.add(m); return m; };

  // ---------- 天空：铺满画面的一块，地平线位置由镜头算出 ----------
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  put(new THREE.Mesh(quad, mat({
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `precision highp float; varying vec2 v; uniform float uTime, uHor, uAsp, uAlt, uCover, uDark, uFog, uFlash, uSunOn; uniform vec2 uSun; uniform vec3 uHaze;${NOISE}
void main() {
  float y = max(v.y - uHor, 0.), day = smoothstep(-7., 12., uAlt), low = smoothstep(24., 2., uAlt) * smoothstep(-9., -1., uAlt), up = smoothstep(0., .75, y / (1. - uHor));
  vec3 sky = mix(mix(vec3(.030, .050, .125), vec3(.10, .34, .72), day), mix(vec3(.085, .125, .24), vec3(.60, .78, .93), day), pow(1. - up, 1.8));
  vec2 d = (v - uSun) * vec2(uAsp, 1.); float r = length(d);
  sky += low * vec3(.95, .42, .12) * exp(-y * 5.5) * (.35 + .75 * exp(-abs(d.x) * 1.5));
  float st = step(.9975, h2(floor(v * vec2(uAsp, 1.) * 260.))) * (1. - day) * smoothstep(0., .2, y); sky += st * .7 * h2(floor(v * 777.));
  float clear = 1. - smoothstep(.35, .95, uCover);
  vec3 sc = mix(vec3(1., .62, .28), vec3(1., .97, .88), smoothstep(0., 22., uAlt));
  float vis = uSunOn * smoothstep(-3., 0., uAlt);
  float disc = smoothstep(.043, .039, r), halo = exp(-r * 7.) * .55 + exp(-r * 2.2) * .22;
  sky += sc * halo * vis * mix(.35, 1., clear);
  // 云：把画面上的点投到一层水平的云面上，近大远小
  float k = .34 / (y + .10); vec2 p = vec2((v.x - .5) * uAsp * k * 1.5, k) * 2.1 + vec2(uTime * .012, uTime * .004);
  float a = fbm(p), b = fbm(p * 2.3 + 7.); float den = a * .72 + b * .34, th = mix(.78, .10, pow(uCover, .8));
  float c = smoothstep(th, th + mix(.20, .34, uCover), den); float e = fbm(p + vec2(d.x, d.y) * -.16);
  float shade = clamp(.62 + (den - e) * 1.6 + (1. - den) * .35, 0., 1.15);
  vec3 cl = mix(vec3(.60, .66, .75), vec3(1.), shade) * mix(vec3(.05, .065, .11), vec3(1.), day);
  cl = mix(cl, cl * vec3(1.15, .72, .5) + vec3(.12, .03, 0.), low * .75);
  cl *= mix(1., .30 + .30 * a + .12 * b, uDark); cl = mix(cl, cl * vec3(.86, .93, 1.), uDark);
  c = max(c * mix(1., smoothstep(0., .07, y), 1. - uCover * .8), smoothstep(.82, 1., uCover) * .985);
  vec3 col = mix(sky + sc * disc * vis * 2. * (1. - smoothstep(.7, .95, uCover)), cl + sc * exp(-r * 6.) * vis * .35 * (1. - smoothstep(.6, 1., uCover)), c * .97);
  col += uFlash * vec3(.62, .66, .85) * (.35 + c * .8);
  col = mix(col, uHaze, exp(-y * mix(16., 4., uDark)) * .85);
  col = mix(col, uHaze, uFog * .97);
  gl_FragColor = vec4(col, 1.);
}`,
  })), -30);

  // ---------- 地面和远山 ----------
  const GROUND = /* glsl */`uniform vec3 uLit, uHaze; uniform float uFog, uWhite, uWet, uFlash, uFrost;
vec3 finish(vec3 c, float dist) { c *= uLit * (1. + uFlash * 1.2); float f = 1. - exp(-dist * mix(.016, .085, uFog * uFog)); return mix(c, uHaze, clamp(f, 0., 1.)); }`;
  const GRASS = /* glsl */`
vec3 grass(vec3 p) {
  float d = length(p - cameraPosition), a = fbm(p.xz * .35), b = fbm(p.xz * 2.6), e = n2(p.xz * 26.);
  vec3 c = mix(vec3(.20, .34, .11), vec3(.42, .53, .20), a * 1.1); c *= .70 + b * .5 + (e - .5) * .30 * exp(-d * .05); c *= mix(1., .72, uWet);
  c = mix(c, vec3(.74, .82, .86), uFrost * (.26 + .42 * e)); // 霜：草叶上薄薄一层白，盖不住草
  return mix(c, vec3(.90, .93, .97) * (.88 + b * .2), smoothstep(1. - uWhite * 1.05, 1.15 - uWhite, .45 + a * .6 + b * .2) * step(.01, uWhite));
}
`;
  const gnd = put(new THREE.Mesh(new THREE.CircleGeometry(90, 64), mat({
    vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec3 p;${NOISE}${GROUND}${GRASS}void main() { gl_FragColor = vec4(finish(grass(p), length(p - cameraPosition)), 1.); }`,
  })), -20); gnd.rotation.x = -Math.PI / 2;
  {
    const pos = [], lay = [], idx = [], N = 360;
    for (const [L, R, H] of [[0, 84, 7.5], [1, 62, 3.4]]) {
      const base = pos.length / 3;
      for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, q = (f, s) => Math.sin(a * f + s) * .5 + .5; const h = H * (.25 + .45 * q(3, L * 2) * q(7, 1.3) + .3 * q(13, 4 + L) * q(5, .5) + .05 * q(61, 2) * q(37, 1)); pos.push(R * Math.cos(a), -.5, R * Math.sin(a), R * Math.cos(a), h, R * Math.sin(a)); lay.push(L, L); }
      for (let i = 0; i < N; i++) { const p = base + i * 2; idx.push(p, p + 1, p + 3, p, p + 3, p + 2); }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('l', new THREE.Float32BufferAttribute(lay, 1)); q.setIndex(idx);
    put(new THREE.Mesh(q, mat({
      side: THREE.DoubleSide,
      vertexShader: 'attribute float l; varying vec3 p; varying float vL; void main(){ p = position; vL = l; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `precision highp float; varying vec3 p; varying float vL;${NOISE}${GROUND}
void main() { vec2 q = vec2(atan(p.x, p.z) * 60., p.y * 2.4); float t = fbm(q * 1.3); vec3 c = mix(vec3(.16, .27, .20), vec3(.13, .25, .10), vL) * (.75 + t * .55); c = mix(c, vec3(.86, .90, .95), uWhite * .75); gl_FragColor = vec4(finish(c, mix(88., 34., vL)), 1.); }`,
    })), -21);
  }
  // 草叶
  {
    const N = 26000, q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3)); q.instanceCount = N;
    const a = new Float32Array(N * 4), s = new Float32Array(N * 2); let z = 11; const R = () => ((z = z * 16807 % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < N; i++) { const k = R(); a[i * 4] = (R() - .5) * 22; a[i * 4 + 1] = 8.4 - k * 17; a[i * 4 + 2] = .05 + R() * R() * .15; a[i * 4 + 3] = R() * 6.283; s[i * 2] = R(); s[i * 2 + 1] = R(); }
    q.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); q.setAttribute('s', new THREE.InstancedBufferAttribute(s, 2));
    const m = put(new THREE.Mesh(q, mat({
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 a; attribute vec2 s; uniform float uTime, uWhite; varying float k, t; varying vec3 p;
void main() { k = position.y; t = s.x; float h = a.z * (1. - uWhite * .55), w = .006 + s.y * .006; vec3 q = vec3(a.x + cos(a.w) * position.x * w, position.y * h, a.y + sin(a.w) * position.x * w * .4);
  q.x += k * k * h * (.35 * sin(a.w * 3.) + .28 * sin(uTime * 1.7 + a.x * 1.3 + a.y * .6)); p = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
      fragmentShader: `precision highp float; varying float k, t; varying vec3 p;${GROUND}
void main() { vec3 c = mix(vec3(.15, .28, .07), mix(vec3(.46, .62, .22), vec3(.62, .66, .30), t), k) * mix(1., .78, uWet); c = mix(c, vec3(.86, .90, .95), max(uWhite * .7 * k, uFrost * .62 * k * (.5 + .5 * t))); gl_FragColor = vec4(finish(c, length(p - cameraPosition)), 1.); }`,
    })), -19); g.userData.grass = m;
  }

  // ---------- 雨、雪、冰雹 ----------
  const fall = (N, geo, vs, fs, amt, order, extra = {}) => {
    const p = new Float32Array(N * 4); let z = 5 + N; const R = () => ((z = z * 16807 % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < N; i++) { p[i * 4] = (R() - .5); p[i * 4 + 1] = R(); p[i * 4 + 2] = R(); p[i * 4 + 3] = i / N; }
    let q;
    if (geo === 'line') { q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = N; q.setAttribute('a', new THREE.InstancedBufferAttribute(p, 4)); } else { q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3)); q.setAttribute('a', new THREE.Float32BufferAttribute(p, 4)); }
    const u = { uAmt: { value: 0 }, uPx: { value: 1 } }, m = mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute vec4 a; uniform float uTime, uAmt, uPx; varying float o; varying vec2 q;${vs}`, fragmentShader: `precision highp float; varying float o; varying vec2 q; uniform vec3 uLit; ${fs}`, ...extra });
    const o = put(geo === 'line' ? new THREE.Mesh(q, m) : new THREE.Points(q, m), order); W[amt] = { o, u }; return o;
  };
  // 沙尘：一层随风飘过去的黄沙，盖在最前面
  const dust = put(new THREE.Mesh(quad, mat({
    depthTest: false, depthWrite: false, transparent: true,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 v; uniform float uTime, uAsp, uDust; uniform vec3 uHaze;${NOISE}
void main() { vec2 p = vec2(v.x * uAsp * 2. - uTime * .9, v.y * 5.); float a = fbm(p + fbm(p * .6) * .8), b = fbm(p * vec2(2.2, 3.4) - vec2(uTime * 1.3, 0.)); gl_FragColor = vec4(uHaze * (.72 + .5 * b), uDust * clamp(smoothstep(.25, .75, a) * .75 + .1, 0., 1.)); }`,
  })), 40);
  W = { g, U, u: {}, dust, keep, state: Object.fromEntries(KEYS.map((k) => [k, 0])), sunHour: null };
  // 雨丝：在镜头前 2–16 米的范围里下落，按次序逐渐增多
  fall(5200, 'line', `void main() { float z = mix(6.8, -9., a.z), v = 8.5 + fract(a.w * 57.) * 2.5, y = fract(a.y - uTime * v / 9.) * 9. - .2, x = a.x * mix(7., 26., a.z); q = position.xy;
  vec3 p = vec3(x + y * .05, y + position.y * (.30 + .25 * uAmt), z); p.x += position.y * .016; vec4 c = modelViewMatrix * vec4(p, 1.); c.x += position.x * (.0022 + .0011 * a.z * 3.); o = step(a.w, uAmt) * mix(.60, .26, a.z); gl_Position = projectionMatrix * c; }`,
  'void main() { float e = (1. - abs(q.x)) * smoothstep(0., .25, q.y) * smoothstep(1., .7, q.y); gl_FragColor = vec4(mix(vec3(.80, .87, .95), uLit, .25), o * e); }', 'rain', 20);
  // 雨点打在地上的水花
  fall(900, 'point', `void main() { float t = fract(uTime * (1.6 + a.y) + a.w * 91.), z = mix(6.5, -6., a.z), id = floor(uTime * (1.6 + a.y) + a.w * 91.); vec3 p = vec3(fract(a.x + id * .618) * mix(8., 20., a.z) - mix(4., 10., a.z), .02 + t * .05, z); q = vec2(t);
  vec4 c = modelViewMatrix * vec4(p, 1.); o = step(a.w, uAmt) * (1. - t) * .55; gl_PointSize = uPx * (4. + t * 16.) * 8. / -c.z; gl_Position = projectionMatrix * c; }`,
  'void main() { vec2 p = (gl_PointCoord - .5) * vec2(2., 4.6); float r = length(p); gl_FragColor = vec4(vec3(.86, .92, 1.), o * smoothstep(.35, .7, r) * smoothstep(1., .8, r)); }', 'splash', 19);
  fall(2600, 'point', `void main() { float z = mix(6.6, -9., a.z), y = fract(a.y - uTime * (.11 + .06 * fract(a.w * 31.))) * 8. - .1; vec3 p = vec3(a.x * mix(7., 25., a.z) + sin(uTime * .8 + a.w * 80.) * .35, y, z + cos(uTime * .6 + a.w * 50.) * .25); q = vec2(0.);
  vec4 c = modelViewMatrix * vec4(p, 1.); o = step(a.w, uAmt) * .92; gl_PointSize = uPx * (2.6 + fract(a.w * 17.) * 3.4) * 24. / -c.z; gl_Position = projectionMatrix * c; }`,
  'void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1.) * (.6 + .4 * uLit), o * smoothstep(1., .25, r)); }', 'snow', 21);
  fall(420, 'point', `void main() { float z = mix(6.4, -7., a.z), T = uTime * (1.35 + .3 * a.y) + a.w * 37., t = fract(T), id = floor(T), y = t < .62 ? mix(7., .05, t / .62) : .05 + .55 * (1. - pow((t - .81) / .19, 2.)) * (.4 + .6 * a.y); vec3 p = vec3((fract(a.x + id * .618) - .5) * mix(7., 22., a.z) + max(t - .62, 0.) * (a.y - .5) * 1.6, y, z); q = vec2(0.);
  vec4 c = modelViewMatrix * vec4(p, 1.); o = step(a.w, uAmt); gl_PointSize = uPx * (5. + a.y * 5.) * 17. / -c.z; gl_Position = projectionMatrix * c; }`,
  'void main() { vec2 p = (gl_PointCoord - .5) * 2.; float r = length(p); gl_FragColor = vec4(mix(vec3(.66, .76, .88), vec3(1.), clamp(.6 - p.y * .6 - p.x * .3, 0., 1.)) * (.45 + .55 * uLit), o * smoothstep(1., .8, r)); }', 'hail', 22);

  // ---------- 百叶箱 ----------
  const flat = (col, k = 1) => mat({
    uniforms: { c: { value: stage.color(col) }, uDir: { value: new THREE.Vector3(0, 1, .3) }, k: { value: k } },
    vertexShader: 'varying vec3 n, p; void main(){ n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec3 n, p; uniform vec3 c, uDir; uniform float k, uAlt, uCover;${GROUND}
void main() { vec3 m = normalize(n); float s = max(dot(m, uDir), 0.) * smoothstep(-2., 8., uAlt) * (1. - .85 * smoothstep(.3, .9, uCover)); gl_FragColor = vec4(finish(c * (.62 + .16 * m.y + .10 * m.x + .42 * s * k), length(p - cameraPosition) * .4), 1.); }`,
  });
  const white = flat('#f4f6f6'), slat = flat('#e4e9ea'), dark = flat('#6f7a80', .4), steel = flat('#b9c4ca');
  W.lit = [white, slat, dark, steel];
  const box = (w, h, d, x, y, z, m, par, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); par.add(o); return o; };
  {
    const s = new THREE.Group(), w = .64, d = .5, y0 = 1.22, H = .56; W.shelter = s; g.add(s);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { box(.05, y0 + H, .05, x * w / 2, (y0 + H) / 2, z * d / 2, white, s); }
    box(w + .04, .04, d + .04, 0, y0, 0, white, s); box(w + .04, .04, d + .04, 0, y0 + H, 0, white, s);
    box(w - .04, H - .02, d - .04, 0, y0 + H / 2, 0, dark, s);
    for (let i = 0; i < 12; i++) { const y = y0 + .05 + i * (H - .08) / 11; for (const z of [-1, 1]) box(w - .05, .034, .012, 0, y, z * d / 2, slat, s, z * .6); for (const x of [-1, 1]) { const o = box(d - .05, .034, .012, x * w / 2, y, 0, slat, s); o.rotation.set(0, Math.PI / 2, 0); o.rotateX(x * .6); } }
    box(.03, H, .02, 0, y0 + H / 2, d / 2 + .006, white, s); box(.02, .05, .02, .05, y0 + H / 2, d / 2 + .025, dark, s);
    const r1 = box(w + .26, .022, d * .64, 0, y0 + H + .12, d * .22 + .02, white, s, .3); const r2 = box(w + .26, .022, d * .64, 0, y0 + H + .12, -d * .22 - .02, white, s, -.3); void r1; void r2;
    for (const z of [-1, 1]) box(w, .05, .02, 0, y0 + H + .04, z * d * .42, white, s);
    for (const z of [-1, 1]) box(w + .04, .05, .03, 0, .42, z * d / 2, white, s);
    // 小梯子（朝北开门，观测员站在这一侧）
    for (const x of [-.2, .2]) box(.04, .95, .04, x, .42, d / 2 + .42, white, s, -.42); for (let i = 0; i < 3; i++) box(.4, .03, .12, 0, .2 + i * .24, d / 2 + .53 - i * .11, white, s);
  }
  // ---------- 雨量器（剖开看里面；示意） ----------
  {
    const s = new THREE.Group(); W.gauge = s; g.add(s); const R = .5, H = 1.9; W.gaugeSize = { R, H };
    const glass = (side, k) => mat({ transparent: true, depthWrite: false, side, uniforms: { k: { value: k } }, vertexShader: 'varying vec3 n, e; void main(){ n = normalize(normalMatrix * normal); vec4 w = modelViewMatrix * vec4(position, 1.); e = normalize(-w.xyz); gl_Position = projectionMatrix * w; }', fragmentShader: 'precision highp float; varying vec3 n, e; uniform float k; uniform vec3 uLit; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(e))), 2.2); gl_FragColor = vec4(mix(vec3(.75, .88, .98), vec3(1.), f) * (.5 + .5 * uLit), k * (.10 + .8 * f)); }' });
    const tube = new THREE.CylinderGeometry(R, R, H, 64, 1, true); const a = new THREE.Mesh(tube, glass(THREE.BackSide, .7)), b = new THREE.Mesh(tube, glass(THREE.FrontSide, 1)); a.position.y = b.position.y = H / 2 + .06; a.renderOrder = 10; b.renderOrder = 16;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(R + .1, R + .13, .07, 64), steel), rim = new THREE.Mesh(new THREE.TorusGeometry(R + .012, .022, 12, 72), steel); foot.position.y = .035; rim.position.y = H + .06; rim.rotation.x = Math.PI / 2;
    const wu = { uTop: { value: 0 } };
    const wm = mat({ transparent: true, depthWrite: false, uniforms: wu, vertexShader: 'varying vec3 n, e; varying float y; void main(){ y = uv.y; n = normalize(normalMatrix * normal); vec4 w = modelViewMatrix * vec4(position, 1.); e = normalize(-w.xyz); gl_Position = projectionMatrix * w; }', fragmentShader: 'precision highp float; varying vec3 n, e; varying float y; uniform vec3 uLit; void main(){ float f = 1. - abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(mix(vec3(.10, .46, .82), vec3(.52, .82, .98), f * .6 + y * .12) * (.45 + .55 * uLit), .78); }' });
    const water = new THREE.Mesh(new THREE.CylinderGeometry(R - .02, R - .02, 1, 64, 1, true), wm), top = new THREE.Mesh(new THREE.CircleGeometry(R - .02, 64), mat({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `precision highp float; varying vec2 v; uniform float uTime; uniform vec3 uLit; void main(){ float w = 0.; for (int i = 0; i < 4; i++) { float t = uTime * .9 + float(i) * .37, k = floor(t); vec2 c = (fract(sin(vec2(k * 12.9 + float(i), k * 78.2 + float(i) * 3.)) * 43758.5) - .5) * .7; float r = length(v - c), f = fract(t); w += sin((r - f * .4) * 90.) * exp(-abs(r - f * .4) * 26.) * (1. - f); } gl_FragColor = vec4(vec3(.50, .80, .97) * (.5 + .5 * uLit) + w * .16, .88); }` }));
    water.renderOrder = 12; top.renderOrder = 13; top.rotation.x = -Math.PI / 2; s.add(foot, rim, a, water, top, b);
    W.fill = (k) => { water.visible = top.visible = k > .001; water.scale.y = Math.max(k * H, .001); water.position.y = .06 + k * H / 2; top.position.y = .06 + k * H; };
    W.fill(0);
  }
  // ---------- 影子：把物体压扁在地面上，用地面自己的颜色压暗，重叠处不会叠黑 ----------
  const sm = mat({ uniforms: { uS: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec3 p; uniform float uS;${NOISE}${GROUND}${GRASS}void main(){ gl_FragColor = vec4(finish(grass(p) * (1. - uS), length(p - cameraPosition)), 1.); }` });
  const sh = W.shelter.clone(); sh.traverse((o) => { if (o.isMesh) { o.material = sm; o.renderOrder = -10; } }); const shg = new THREE.Group(); shg.matrixAutoUpdate = false; shg.add(sh); g.add(shg); W.shadow = shg; W.shadowAmt = sm.uniforms.uS;
  return W;
}

/** 太阳高度（度）→ 光照颜色 */
function light() {
  const U = W.U, alt = U.uAlt.value, c = U.uCover.value, dk = U.uDark.value, day = smooth(-7, 14, alt), low = smooth(24, 2, alt) * smooth(-9, -1, alt), k = mix(1, .62, c) * mix(1, .52, dk) * mix(1, 1.42, U.uWhite.value);
  const v = (a, b) => mix(a, b, day) * k;
  U.uLit.value.set(v(.30, 1.12) * (1 + low * .16), v(.37, 1.10) * (1 - low * .05), v(.54, 1.04) * (1 - low * .2));
  const g = mix(.80, .46, dk), clear = 1 - smooth(.4, 1, c);
  U.uHaze.value.set(mix(.09, mix(g * .94, .74, clear), day) + low * .2 * clear, mix(.13, mix(g * .99, .86, clear), day) + low * .06 * clear, mix(.24, mix(g * 1.04, .95, clear), day) - low * .06 * clear);
  if (U.uDust.value) U.uHaze.value.lerp(new THREE.Vector3(.71, .52, .29), U.uDust.value);
  U.uFade.value = day;
}

/**
 * 进入户外。show：'shelter' | 'gauge' | 'none'；view：镜头。
 * 返回 { set(天气或参数, 秒), sun({ x, y, alt }), fill(毫米) }。离开步骤时自动撤掉
 */
export function outdoor({ show = 'none', weather = 'sunny', view, alt = 48, sun } = {}) {
  const { stage, shell } = ctx; if (!W) build(stage);
  const { U } = W, st = W.state, rig = stage.rig;
  stage.globe.root.visible = false; stage.sky.visible = false; shell.app.classList.add('outdoor');
  stage.add(W.g); stage.own({ remove() { stage.sky.visible = true; stage.globe.root.visible = true; shell.app.classList.remove('outdoor'); } });
  W.shelter.visible = W.shadow.visible = show === 'shelter'; W.gauge.visible = show === 'gauge'; W.fill(0); W.U.uFlash.value = 0;
  rig.latMin = 2; rig.latMax = 26; rig.dragY = true; rig.min = .16; rig.max = 1.2;
  const { target = [0, 1.1, 0], ...cam } = view || {}; rig.target.set(...target);
  stage.home({ lat: 5, lon: -90, fit: .34, offX: 0, offY: 0, ...cam }, 0);
  const H = new THREE.Vector3(), api = { sunScreen: sun || null, alt };
  const put = () => {
    U.uCover.value = st.cover; U.uDark.value = st.dark; U.uFog.value = st.fog; U.uWhite.value = st.white; U.uDust.value = st.dust; U.uFrost.value = st.frost; W.dust.visible = st.dust > .001; U.uWet.value = clamp(st.rain * 2 + st.hail);
    for (const k of ['rain', 'snow', 'hail']) { W[k].u.uAmt.value = st[k]; W[k].o.visible = st[k] > .001; } W.splash.u.uAmt.value = st.rain; W.splash.o.visible = st.rain > .001;
  };
  const to = (w) => Object.fromEntries(KEYS.map((k) => [k, (typeof w === 'string' ? LOOK[w] : w)[k] || 0]));
  api.set = (w, dur = 1.6) => { const a = { ...st }, b = to(w); stage.tween('weather', dur, (t) => { KEYS.forEach((k) => { st[k] = mix(a[k], b[k], t); }); put(); }); return api; };
  api.sun = (o) => { if (o.alt !== undefined) api.alt = o.alt; if (o.x !== undefined) api.sunScreen = [o.x, o.y]; api.az = o.az; return api; };
  api.fill = (mm) => W.fill(mm / 40);
  api.gaugeY = (mm) => .06 + W.gaugeSize.H * mm / 40;
  api.horizon = () => (1 - U.uHor.value) * stage.size.h;
  api.set(weather, 0);
  let next = 2, flash = 0, time = 0;
  stage.tick((dt) => {
    time += dt; U.uTime.value += dt;
    if (st.bolt > .5) { next -= dt; if (next < 0) { next = 2.2 + Math.random() * 3.6; flash = 1; if (api.onBolt) api.onBolt(); } } flash = Math.max(0, flash - dt * 2.6); U.uFlash.value = flash * (.55 + .45 * Math.sin(time * 60)) * st.bolt;
  });
  stage.onFrame(() => {
    const s = stage.size, c = stage.camera; U.uAsp.value = s.w / s.h;
    H.set(c.position.x - Math.cos(0) * 0, 0, c.position.z); const f = new THREE.Vector3(); c.getWorldDirection(f); f.y = 0; f.normalize(); H.copy(c.position).addScaledVector(f, 88); H.y = 1.2; U.uHor.value = 1 - stage.project(H).y / s.h;
    U.uAlt.value = api.alt; const q = api.sunScreen;
    if (q) U.uSun.value.set(q[0] / s.w, 1 - q[1] / s.h); else U.uSun.value.set((stage.region.x + stage.region.w * .36) / s.w, .84);
    light(); const px = stage.px * 1.0; for (const k of ['rain', 'snow', 'hail', 'splash']) W[k].u.uPx.value = px;
    // 太阳真实方向：方位由东经南到西，影子反向
    const al = Math.max(api.alt, .1) * Math.PI / 180, az = api.az === undefined ? -.6 : api.az, D = [Math.sin(az) * Math.cos(al), Math.sin(al), -Math.cos(az) * Math.cos(al)];
    W.lit.forEach((m) => m.uniforms.uDir.value.set(...D));
    if (W.shadow.visible) { const t = Math.max(D[1], .12); W.shadow.matrix.set(1, -D[0] / t, 0, 0, 0, 0, 0, .012, 0, -D[2] / t, 1, 0, 0, 0, 0, 1); W.shadow.matrixWorldNeedsUpdate = true; W.shadowAmt.value = .46 * smooth(1, 9, api.alt) * (1 - smooth(.3, .9, st.cover)); }
  });
  stage.own({ remove() { stage.rig.target.set(0, 0, 0); } });
  return api;
}
