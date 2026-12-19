// 一块可以换地形的立体模型：田野、冷热两地、海岸、山谷、城市、月面；天空有白天和夜晚。都是程序生成的示意模型。
// 坐标：X 左右（±1.55），Z 前后（正面 +Z），Y 向上，地面约为 0。镜头在正前方，lon = −90 是正对。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { clamp, mix, smooth } from './calc.js';

export const BOX = { x: 1.55, z: .56, y: -.3 };
export const KINDS = { plain: 0, pair: 1, coast: 2, valley: 3, city: 4, moon: 5 };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, sm = (t) => t * t * (3 - 2 * t);
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y); const t = x * 1.7 + y * 1.1; y = y * 1.7 - x * 1.1 + 5; x = t; a *= .5; } return s; };
const ridged = (x, y) => { let s = 0, a = .5, w = 1; for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n; s += n * a * w; w = Math.min(1, n * 1.7); a *= .5; const t = x * 1.7 + y * 1.1; y = y * 1.7 - x * 1.1 + 5; x = t; } return s; };

/** 山坡的平均高度，气流贴着它走；flat 图也用它画剖面 */
export const slope = (x) => .70 * smooth(.16, 1.22, Math.abs(x));
const CRATERS = [[-.9, .1, .26], [.2, -.2, .2], [.95, .16, .3], [-.25, .33, .12], [.55, .38, .1], [-1.3, -.3, .14], [1.35, -.34, .12], [-.55, -.36, .1], [.02, .12, .07], [.62, -.05, .06], [-1.2, .36, .08]];
/** 地面高度 */
export function ground(kind, x, z) {
  if (kind === 'coast') { const c = .07 * Math.sin(z * 4.2 + .6) + .05 * noise(z * 5, 2), d = x - c + .04; return mix(-.17 + .03 * fbm(x * 4, z * 4), .035 + .05 * fbm(x * 3 + 4, z * 3) * smooth(0, .8, d), smooth(-.16, .06, d)); }
  if (kind === 'valley') { const b = slope(x + .05 * Math.sin(z * 3)), r = ridged(x * 1.9 + 3, z * 2.1 + 1); return .01 + .012 * noise(x * 8, z * 8) + b * (.86 + .34 * r * smooth(.2, .6, b)); }
  if (kind === 'moon') { let y = .03 * fbm(x * 4, z * 4) + .006 * noise(x * 30, z * 30); for (const [a, b, r] of CRATERS) { const q = Math.hypot(x - a, (z - b) * 1.05) / r; y += r * (q < 1 ? -.30 * (1 - q * q) + .09 * q ** 6 : .09 * Math.exp(-(q - 1) * 5)); } return y; }
  if (kind === 'city') return .004 + .02 * fbm(x * 3, z * 3) * smooth(.6, .9, Math.abs(x));
  return kind === 'pair' ? .004 * noise(x * 6, z * 6) : .03 * fbm(x * 2.2, z * 2.2);
}

const GL = /* glsl */`precision highp float;
uniform float uTime, uDay, uWarm, uFrost; uniform vec3 uLit, uSunDir; uniform int uKind; uniform vec2 uHeat;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
vec3 lit(vec3 c, vec3 n) { float l = max(dot(normalize(n), uSunDir), 0.); return c * uLit * (.44 + .74 * l); }
// 地面冷热：红热蓝冷
vec3 heat(vec3 c, vec2 p) { if (uKind != 1) return c; float w = .34, a = exp(-dot(p - vec2(-.82, 0.), p - vec2(-.82, 0.)) / w), b = exp(-dot(p - vec2(.82, 0.), p - vec2(.82, 0.)) / w), k = uHeat.x * a + uHeat.y * b, q = .85 + .15 * n2(p * 14. + vec2(0., uTime * .8));
  return mix(mix(c, vec3(.98, .33, .13), clamp(k, 0., 1.) * .80 * q), vec3(.20, .52, .95), clamp(-k, 0., 1.) * .74 * q); }
`;
const TOP = `${GL} varying vec3 p, n;
vec3 fields(vec2 q) { // 一块一块的农田和草地
  vec2 g = q * mat2(.97, .24, -.24, .97) * vec2(4.2, 6.4); g.x += .5 * floor(mod(g.y, 2.)); vec2 i = floor(g), f = fract(g); float r = h2(i), e = min(min(f.x, 1. - f.x) / 4.2, min(f.y, 1. - f.y) / 6.4);
  vec3 c = r < .3 ? vec3(.36, .52, .20) : r < .55 ? vec3(.50, .60, .26) : r < .75 ? vec3(.70, .66, .34) : vec3(.28, .46, .20); c *= .90 + .13 * sin((r > .5 ? g.x * 4.2 : g.y * 6.4) * 9.) * .6 + .12 * n2(q * 40.); return mix(vec3(.17, .31, .13), c, smoothstep(.004, .012, e)); }
void main() {
  vec3 m = normalize(n), c; float a = fbm(p.xz * 7.), b = n2(p.xz * 60.);
  if (uKind == 5) { c = vec3(.50, .49, .48) * (.72 + .42 * a + .12 * b); float l = max(dot(m, uSunDir), 0.); gl_FragColor = vec4(c * (.05 + (.20 + .55 * l) * (1. - uDay) * vec3(.42, .46, .58) / .5 * .6 + 1.25 * l * uDay), 1.); return; }
  vec3 grass = mix(vec3(.27, .44, .17), vec3(.47, .58, .25), a) * (.90 + .2 * b);
  if (uKind == 2) { c = mix(grass, fields(p.xz), smoothstep(.5, .62, p.x)); c = mix(vec3(.90, .82, .60) * (.92 + .1 * b), c, smoothstep(.014, .030, p.y)); c = mix(vec3(.62, .62, .46), c, smoothstep(-.05, .004, p.y)); }
  else if (uKind == 3) { c = mix(fields(p.xz * 1.2), grass, smoothstep(.02, .07, p.y)); c = mix(c, vec3(.18, .34, .15) * (.8 + .5 * a), smoothstep(.07, .16, p.y) * smoothstep(.60, .48, p.y + a * .06)); float st = 1. - m.y; c = mix(c, vec3(.50, .46, .42) * (.8 + .4 * b), smoothstep(.50, .58, p.y + a * .06) * .9); c = mix(c, vec3(.95, .97, 1.), smoothstep(.70, .76, p.y + a * .10 - st * .1)); }
  else if (uKind == 4) { float q = abs(p.x) + .05 * sin(p.z * 9.); vec2 g = fract(p.xz * vec2(9.5, 9.5)); float road = min(min(g.x, 1. - g.x), min(g.y, 1. - g.y)); vec3 town = mix(vec3(.34, .36, .39), vec3(.60, .61, .60), smoothstep(.06, .10, road)) * (.9 + .15 * b); c = mix(town, fields(p.xz), smoothstep(.50, .58, q)); c += (1. - uDay) * vec3(1., .66, .28) * .55 * (1. - smoothstep(.03, .10, road)) * (1. - smoothstep(.45, .55, q)) ; }
  else if (uKind == 1) c = mix(grass, vec3(.66, .64, .52), .45) * (.94 + .1 * b);
  else c = mix(fields(p.xz), grass, smoothstep(.42, .58, fbm(p.xz * 2. + 3.)));
  c = mix(c, vec3(.93, .96, 1.) * (.86 + .22 * b), uFrost * smoothstep(.10, .55, a + .25 * b)); c = heat(c, p.xz); c = lit(c, m);
  c += uWarm * vec3(.62, .17, .02) * (.45 + .55 * n2(p.xz * 10. + vec2(uTime * .3, -uTime * .5))); gl_FragColor = vec4(c, 1.);
}`;
const WALL = `${GL} varying vec3 p; varying float top; uniform float uShade;
void main() { float d = top - p.y, y = p.y - top * .55 + .05 * fbm(vec2(p.x * 2. + p.z * 2., p.y * 3.)), k = fract(y * 11.), q = n2(vec2(p.x * 60. + p.z * 60., p.y * 70.)); vec3 c;
  if (uKind == 5) c = vec3(.34, .33, .33) * (.8 + .3 * q); else { c = mix(vec3(.50, .38, .28), vec3(.66, .53, .39), smoothstep(0., .14, k) * smoothstep(.66, .5, k)) * (.86 + .18 * q); c = mix(vec3(.30, .24, .16), c, smoothstep(.012, .030, d)); }
  if (uKind == 1) c = mix(c, heat(c, vec2(p.x, 0.)), smoothstep(.16, 0., d)); c += uWarm * vec3(.6, .14, .0) * smoothstep(.09, 0., d); gl_FragColor = vec4(c * (uLit * .55 + .38) * uShade, 1.); }`;

const SKY = /* glsl */`precision highp float; varying vec2 v; uniform float uDay, uSpace, uAsp, uTime, uSunOn, uMoonOn; uniform vec2 uSun, uAir;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
void main() { // uAir：地面和大气上界在画面上的高度；uSpace：1 露出大气外面的太空，2 没有大气
  float y = v.y, up = smoothstep(0., 1., y); vec3 day = mix(vec3(.53, .74, .89), vec3(.10, .30, .62), pow(up, .85)), night = mix(vec3(.085, .135, .27), vec3(.022, .042, .105), up), c = mix(night, day, uDay), sp = vec3(.012, .020, .045);
  float t = smoothstep(uAir.x, uAir.y, y); float dk = 1. - uDay; vec3 air = mix(mix(vec3(.12, .20, .38), vec3(.46, .70, .90), uDay), mix(vec3(.02, .04, .10), vec3(.07, .20, .46), uDay), pow(t, .75)); air = mix(air, sp, smoothstep(.72, 1.04, t));
  c = mix(c, air, step(.5, uSpace)); c = mix(c, sp, step(1.5, uSpace)); dk = max(dk, step(.5, uSpace) * smoothstep(.85, 1.1, t)); dk = max(dk, step(1.5, uSpace));
  vec2 g = v * vec2(uAsp, 1.) * 190.; g.x += 13. * h2(vec2(floor(g.y), 5.)); vec2 i = floor(g); float s = step(.9972, h2(i)) * smoothstep(.34, .06, length(fract(g) - .5 + (vec2(h2(i + 3.), h2(i + 11.)) - .5) * .3)); c += s * dk * smoothstep(.18, .5, y) * (.4 + .6 * h2(i + 7.)) * .9;
  vec2 d = (v - uSun) * vec2(uAsp, 1.); float r = length(d); c += uSunOn * (vec3(1., .80, .45) * (exp(-r * 8.) * .75 + exp(-r * 2.6) * .20)); c = mix(c, vec3(1., .97, .86), uSunOn * smoothstep(.050, .046, r));
  float m = smoothstep(.036, .034, r) * smoothstep(.033, .036, length(d - vec2(.017, .010))); c = mix(c, vec3(.96, .95, .86), uMoonOn * m); c += uMoonOn * vec3(.4, .45, .6) * exp(-r * 9.) * .3;
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`;

let W = null; const cache = {};
/** 某种地形的几何：顶面带法线，四面墙 */
function shape(kind) {
  if (cache[kind]) return cache[kind];
  const { x: X, z: Z, y: Y } = BOX, NX = 250, NZ = 90, pos = [], nor = [], idx = [], e = .006, at = (x, z) => ground(kind, x, z);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = -X + 2 * X * i / NX, z = -Z + 2 * Z * j / NZ; pos.push(x, at(x, z), z); nor.push((at(x - e, z) - at(x + e, z)) / 2 / e, 1, (at(x, z - e) - at(x, z + e)) / 2 / e); }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); top.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); top.setIndex(idx);
  const wall = (n, f) => { const p = [], t = [], ix = []; for (let i = 0; i <= n; i++) { const [x, z] = f(i / n), h = at(x, z); p.push(x, h, z, x, Y, z); t.push(h, h); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('t', new THREE.Float32BufferAttribute(t, 1)); g.setIndex(ix); return g; };
  return cache[kind] = { top, front: wall(NX, (t) => [mix(-X, X, t), Z]), back: wall(NX, (t) => [mix(X, -X, t), -Z]), left: wall(NZ, (t) => [-X, mix(-Z, Z, t)]), right: wall(NZ, (t) => [X, mix(Z, -Z, t)]) };
}
const rnd = (seed) => { let z = seed; return () => ((z = z * 16807 % 2147483647) - 1) / 2147483646; };

function build(stage) {
  const u = { uTime: { value: 0 }, uDay: { value: 1 }, uWarm: { value: 0 }, uFrost: { value: 0 }, uHeat: { value: new THREE.Vector2() }, uLit: { value: new THREE.Vector3(1, 1, 1) }, uSunDir: { value: new THREE.Vector3(-.5, .75, .42).normalize() }, uKind: { value: 0 }, uCover: { value: 0 }, uPx: { value: 1 } };
  const s = { uDay: u.uDay, uTime: u.uTime, uSpace: { value: 0 }, uAsp: { value: 1.78 }, uSunOn: { value: 1 }, uMoonOn: { value: 0 }, uSun: { value: new THREE.Vector2(.5, .8) }, uAir: { value: new THREE.Vector2(.2, .9) } };
  const g = new THREE.Group(), mat = (o) => new THREE.ShaderMaterial({ ...o, uniforms: { ...u, ...(o.uniforms || {}) } }), put = (geo, m, order = 0, par = g) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; par.add(o); return o; };
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  put(quad, new THREE.ShaderMaterial({ uniforms: s, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: SKY }), -100);
  const land = new THREE.Group(); g.add(land); const empty = new THREE.BufferGeometry();
  const top = put(empty, mat({ vertexShader: 'varying vec3 p, n; void main(){ p = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: TOP }), 0, land), walls = {};
  for (const [k, sh] of [['front', 1], ['back', .6], ['left', .74], ['right', .74]]) walls[k] = put(empty, mat({ side: THREE.DoubleSide, uniforms: { uShade: { value: sh } }, vertexShader: 'attribute float t; varying vec3 p; varying float top; void main(){ p = position; top = t; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: WALL }), 0, land);
  // ---------- 海 ----------
  const sea = new THREE.Group(); land.add(sea);
  {
    const m = mat({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 p, e; void main(){ p = (modelMatrix * vec4(position, 1.)).xyz; e = cameraPosition - p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: `${GL} varying vec3 p, e;
void main() { bool t = p.y > -.0015; vec3 m = normalize(vec3(n2(p.xz * 34. + uTime * .7) - .5, 2.6, n2(p.xz * 34. + 9. - uTime * .6) - .5)); float s = pow(max(dot(reflect(-uSunDir, m), normalize(e)), 0.), 60.), w = n2(p.xz * vec2(22., 9.) + vec2(uTime * .25, 0.));
  vec3 c = t ? mix(vec3(.09, .40, .64), vec3(.22, .60, .78), w * .6 + .2) : vec3(.13, .44, .68); gl_FragColor = vec4(c * (uLit * .8 + .14) + s * .7 * uDay, t ? .84 : .74); }` });
    const b = put(new THREE.BoxGeometry(1.62, .28, BOX.z * 2 - .004), m, 2, sea); b.position.set(-BOX.x + .812, -.14, 0);
  }
  // ---------- 树、房子 ----------
  const inst = (geo, fs, vs) => { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', geo.attributes.position); q.setAttribute('normal', geo.attributes.normal); q.setIndex(geo.index); return put(q, mat({ vertexShader: `attribute vec4 a; attribute vec3 b; varying vec3 n, q; varying float r; void main(){ ${vs} }`, fragmentShader: `${GL} varying vec3 n, q; varying float r; ${fs}` }), 0, land); };
  const cone = new THREE.ConeGeometry(1, 1, 7, 1); cone.translate(0, .5, 0);
  const trees = inst(cone, 'void main(){ vec3 c = mix(vec3(.13, .30, .13), vec3(.26, .44, .18), r); c *= .7 + .5 * q.y; c = mix(c, vec3(.92, .95, 1.), uFrost * .5 * q.y); gl_FragColor = vec4(lit(c, n), 1.); }', 'q = position; r = fract(a.w * 13.7); n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(a.xyz + position * vec3(a.w * .36, a.w, a.w * .36), 1.);');
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  const homes = inst(box, `void main(){ vec3 c = mix(mix(vec3(.80, .80, .78), vec3(.60, .68, .76), step(.5, r)), vec3(.80, .70, .60), step(.8, r)); vec2 w = abs(n.x) > .5 ? q.zy : q.xy, g = w * vec2(70., 62.), i = floor(g), f = fract(g); float side = 1. - step(.5, abs(n.y)), win = side * step(.22, f.x) * step(f.x, .78) * step(.28, f.y) * step(f.y, .80), on = step(.42, h2(i + r * 40. + n.xz * 9.));
  c = mix(c, vec3(.24, .33, .43), win * .8); vec3 k = lit(c, n) * (.62 + .38 * smoothstep(0., .09, q.y)); k = mix(k, vec3(1., .80, .42), win * on * (1. - uDay) * .95); gl_FragColor = vec4(k, 1.); }`, 'q = position * b + a.xyz; r = a.w; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.);');
  const setInst = (o, list) => { const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3); list.forEach((t, i) => { a.set(t.slice(0, 4), i * 4); if (t[4]) b.set(t.slice(4), i * 3); }); o.geometry.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); o.geometry.setAttribute('b', new THREE.InstancedBufferAttribute(b, 3)); o.geometry.instanceCount = list.length; o.geometry._maxInstanceCount = undefined; o.visible = list.length > 0; };
  // ---------- 旗：给出近地面风向 ----------
  const flagU = { uBlow: { value: 1 }, uPower: { value: 1 } }, flag = new THREE.Group(); g.add(flag);
  { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.005, .006, .30, 10), mat({ vertexShader: 'varying vec3 n; void main(){ n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${GL} varying vec3 n; void main(){ gl_FragColor = vec4(lit(vec3(.92), n), 1.); }` })); pole.position.y = .15; flag.add(pole);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 6), mat({ side: THREE.DoubleSide, uniforms: flagU, vertexShader: 'uniform float uTime, uBlow, uPower; varying vec2 q; varying float w; void main(){ float s = position.x + .5; q = vec2(s, position.y + .5); float k = clamp(uPower, 0., 1.); w = sin(s * 9. - uTime * 7. * (.5 + k)); vec3 p = vec3(uBlow * s * .17 * mix(.18, 1., k), .255 + position.y * .085 - (1. - k) * s * .13, w * .018 * s * (.35 + k)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: `${GL} varying vec2 q; varying float w; void main(){ gl_FragColor = vec4(mix(vec3(.93, .24, .20), vec3(1.), step(.5, fract(q.x * 2.5))) * (.80 + .16 * w) * (uLit * .7 + .3), 1.); }` })); flag.add(c); }
  // ---------- 云：一团团软球，离镜头近的后画 ----------
  const clouds = (() => {
    const R = rnd(17), P = [], N = 12; for (let i = 0; i < N; i++) { const cx = -1.3 + 2.6 * ((i * .618 + .2) % 1), cz = -.42 + .84 * ((i * .382 + .15) % 1), w = .20 + .10 * R(), k = (i + .5) / N; for (let j = 0; j < 15; j++) { const t = R() * 2 - 1, up = (1 - t * t); P.push([cx + t * w, .0 + R() * .10 * up + .012, cz + (R() - .5) * .14, .055 + .075 * up * (.6 + .4 * R()), k, R()]); } }
    P.sort((a, b) => a[2] - b[2]); const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = P.length;
    q.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(P.flatMap((p) => p.slice(0, 4))), 4)); q.setAttribute('k', new THREE.InstancedBufferAttribute(new Float32Array(P.flatMap((p) => p.slice(4))), 2));
    const cu = { uAlt: { value: .80 }, uSmoke: { value: 0 } }, o = put(q, mat({ transparent: true, depthWrite: false, uniforms: cu, vertexShader: 'attribute vec4 a; attribute vec2 k; uniform float uCover, uAlt, uTime; varying vec2 q; varying float s, al, hy; void main(){ al = smoothstep(k.x - .03, k.x + .12, uCover * 1.12) * smoothstep(0., .05, uCover); q = position.xy; s = k.y; hy = a.y; vec3 c = vec3(a.x + .03 * sin(uTime * .12 + k.x * 30.), a.y + uAlt, a.z); vec4 m = modelViewMatrix * vec4(c, 1.); m.xy += position.xy * a.w * 1.5 * (.6 + .4 * al); gl_Position = projectionMatrix * m; }',
      fragmentShader: `${GL} varying vec2 q; varying float s, al, hy; uniform float uCover; void main(){ float r = length(q), f = fbm(q * 1.7 + s * 37.), d = smoothstep(1., .25, r + (f - .45) * .85); vec3 c = mix(vec3(.58, .65, .75), vec3(1.), clamp(.46 + q.y * .34 - q.x * .16 + hy * 2.4 + (f - .5) * .5, 0., 1.)); c *= mix(1., .80, uCover * .7); c *= mix(vec3(.30, .36, .52), vec3(1.), uDay); gl_FragColor = vec4(c, d * al * .78); }` }), 8);
    o.u = cu; return o;
  })();
  stage.own({ remove() {} });
  return { g, u, s, land, top, walls, sea, trees, homes, setInst, flag, flagU, clouds };
}

/** 各种地形上的树和房子 */
function plant(kind) {
  const R = rnd(31), T = [], H = [], Z = BOX.z - .04, y = (x, z) => ground(kind, x, z);
  const tree = (x, z, s) => { if (Math.abs(x) < BOX.x - .03 && Math.abs(z) < Z) T.push([x, y(x, z) - .004, z, s]); };
  if (kind === 'plain') for (let i = 0; i < 150; i++) { const k = i % 5, a = R() * 6.28, r = Math.sqrt(R()) * .16; tree([-1.25, -.35, .32, 1.15, .75][k] + Math.cos(a) * r, [-.3, -.4, -.34, -.22, -.42][k] + Math.sin(a) * r * .7, .05 + .035 * R()); }
  if (kind === 'coast') for (let i = 0; i < 260; i++) { const x = .22 + 1.28 * R(), z = (R() * 2 - 1) * Z; if (noise(x * 4 + 2, z * 4) > .50 && !(Math.abs(z) < .16 && x > .4)) tree(x, z, .05 + .035 * R()); }
  if (kind === 'coast') for (let i = 0; i < 14; i++) { const x = .42 + (i % 7) * .12, z = i < 7 ? -.09 : .07; H.push([x, y(x, z), z, R(), .055, .04 + .035 * R(), .05]); }
  if (kind === 'valley') for (let i = 0; i < 620; i++) { const x = (R() * 2 - 1) * 1.5, z = (R() * 2 - 1) * Z, h = y(x, z); if (h > .07 && h < .50 && noise(x * 5, z * 5) > .36) tree(x, z, .045 + .03 * R()); }
  if (kind === 'valley') for (let i = 0; i < 12; i++) { const x = -.10 + (i % 4) * .065, z = -.22 + Math.floor(i / 4) * .12; H.push([x, y(x, z), z, R(), .036, .03 + .02 * R(), .036]); }
  if (kind === 'city') {
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const x = (i - 4.5) / 9.5, z = (j - 4.5) / 9.5, d = Math.hypot(x / .46, z / .6); if (Math.abs(z) > .5 || d > 1.12) continue; for (let q = 0; q < 2; q++) { const w = .030 + .010 * R(), hh = (.05 + .33 * Math.exp(-d * d * 2.6)) * (.55 + .75 * R()); H.push([x + (q ? .019 : -.019), .004, z + (R() - .5) * .024, R(), w, hh, .050 + .012 * R()]); } }
    for (let i = 0; i < 320; i++) { const x = (R() < .5 ? -1 : 1) * (.64 + .88 * R()), z = (R() * 2 - 1) * Z; if (noise(x * 4 + 9, z * 4) > .52) tree(x, z, .05 + .035 * R()); }
  }
  return { T, H };
}
const plants = {};

/** 摆出一种地形。离开步骤时自动撤掉。返回 { day(0–1, 秒), cloud(0–1, 秒), warm, frost, heat, sun, space, flag } */
export function world(kind, { day = 1, cloud = 0, space = 0, alt = .80, airTop = 1.16 } = {}) {
  const { stage } = ctx; if (!W) W = build(stage); const { u, s } = W;
  stage.globe.root.visible = false; stage.sky.visible = false; stage.add(W.g);
  const geo = shape(kind); W.top.geometry = geo.top; for (const k in W.walls) W.walls[k].geometry = geo[k]; u.uKind.value = KINDS[kind]; W.land.visible = true; W.land.scale.z = 1; W.sea.visible = kind === 'coast'; W.flag.visible = false;
  const p = plants[kind] = plants[kind] || plant(kind); W.setInst(W.trees, p.T); W.setInst(W.homes, p.H);
  u.uWarm.value = u.uFrost.value = 0; u.uHeat.value.set(0, 0); u.uCover.value = cloud; s.uSpace.value = space; W.clouds.u.uAlt.value = alt; W.clouds.visible = true; let sun = [.36, .86], v = new THREE.Vector3(); const o = { sunDir: null };
  const light = (k) => { u.uDay.value = k; u.uLit.value.set(mix(.40, 1.06, k), mix(.46, 1.03, k), mix(.62, .97, k)); };
  const go = (name, get, set) => (b, dur = 0) => { const a = get(); if (!dur) { stage.tween('w-' + name, 0, () => {}); set(b); stage.touch(); } else stage.tween('w-' + name, dur, (t) => set(mix(a, b, t))); return o; };
  o.day = go('day', () => u.uDay.value, light); o.cloud = go('cloud', () => u.uCover.value, (x) => { u.uCover.value = x; }); o.warm = go('warm', () => u.uWarm.value, (x) => { u.uWarm.value = x; }); o.frost = go('frost', () => u.uFrost.value, (x) => { u.uFrost.value = x; });
  o.heat = (a, b) => { u.uHeat.value.set(a, b); stage.touch(); return o; };
  /** 太阳在演示区里的位置，0–1，左上角是 0,0；on 为假时不画；moon 画月亮 */
  o.sun = (x, y, on = true, moon = false) => { sun = [x, y]; s.uSunOn.value = on ? 1 : 0; s.uMoonOn.value = moon ? 1 : 0; return o; };
  o.sunPx = () => [stage.region.x + stage.region.w * sun[0], stage.region.y + stage.region.h * sun[1]];
  o.flag = (x, z, blow, power = 1) => { W.flag.visible = true; W.flag.position.set(x, ground(kind, x, z), z); W.flagU.uBlow.value = blow; W.flagU.uPower.value = power; stage.touch(); return o; };
  o.blow = (b, pw) => { W.flagU.uBlow.value = b; W.flagU.uPower.value = pw; stage.touch(); };
  /** 把地块前后拉长 k 倍（等压线地图用），不要树 */
  o.deep = (k) => { W.land.scale.z = k; W.trees.visible = false; return o; };
  o.y = (x, z = 0) => ground(kind, x, z); o.kind = kind;
  o.sun(.40, .14); light(day);
  stage.tick((dt) => { u.uTime.value += dt; });
  stage.onFrame(() => { const z = stage.size, q = o.sunPx(); s.uAsp.value = z.w / z.h; s.uSun.value.set(q[0] / z.w, 1 - q[1] / z.h); const a = stage.project(v.set(0, 0, -BOX.z)).y, b = stage.project(v.set(0, airTop, 0)).y; s.uAir.value.set(1 - a / z.h, 1 - b / z.h); if (o.sunDir) u.uSunDir.value.set(...o.sunDir).normalize(); else u.uSunDir.value.set(-.5, .75, .42).normalize(); });
  return o;
}
/** 默认镜头：正面略偏，稍微俯视 */
export function view({ lat = 11, lon = -82, fit = 1.15, offY = 0, offX = 0, target = [0, .44, 0], wide = 1.9, latMax = 40, range = 34 } = {}, dur = 1) {
  const { stage } = ctx, { rig } = stage; rig.target.set(...target); Object.assign(rig, { wide, latMin: 1, latMax, min: .8, max: 2.2 }); rig.degPerPx = .16; stage.home({ lat, lon, roll: 0, fit, offX, offY }, dur);
  const z = stage.tick(() => { const d = rig.lon + 90; if (Math.abs(d) > range) { rig.lon = -90 + Math.sign(d) * range; rig.vx = 0; } }); return z;
}
