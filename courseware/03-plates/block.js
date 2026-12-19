// 可以挤压、拉开的地壳立体剖面。形状和颜色都在着色器里按同一组函数算，所以顶面、剖面、海水始终对得上。
// 坐标：X 左右，Z 前后（正面 +Z），Y 向上，海面是 0。示意图，未按真实比例。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';

export const BOX = { x: 1.35, z: .6, y: -.74 };
const COMMON = /* glsl */`
precision highp float;
uniform float uS, uT, uGlow; uniform int uMode; // 0 大陆与大陆挤压，1 海洋与大陆挤压，2 张裂
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float ridge(vec2 p) { float a = .55, s = 0.; for (int i = 0; i < 4; i++) { float n = 1. - abs(2. * vn(p) - 1.); s += a * n * n; p = p * 2.07 + 9.7; a *= .5; } return s; }
float bump(float x, float w) { return exp(-x * x / (w * w)); }
// ---- 0 大陆碰撞：先合拢中间的海，再隆起 ----
float sea0() { return .46 * (1. - smoothstep(0., .42, uS)); }
float up0() { return smoothstep(.30, 1., uS); }
// ---- 1 大洋板块俯冲 ----
const float XT = -.12;
float slab(float x) { float d = max(x - XT, 0.); return -.17  - 1.02 * pow(d, 1.22); }
// ---- 2 张裂 ----
float wide2() { return 1.0 * smoothstep(.45, 1., uS); }
float rift2() { return smoothstep(0., .40, uS); }
float surf(vec2 p) {
  float x = p.x, z = p.y;
  if (uMode == 0) {
    float w = sea0(), u = up0(), side = x < 0. ? x + w : x - w, n = fbm(vec2(side * 4., z * 4.) + 3.);
    float h = .045 + .035 * n, e = w > .003 ? 1. - smoothstep(w * .45, w + .05, abs(x)) : 0.;
    h = mix(h, -.15 + .02 * n, e * smoothstep(0., .06, w));
    float env = bump(x + .03, .30 + .05 * vn(vec2(z * 3., 1.))), plat = smoothstep(-1.12, -.62, x) * (1. - smoothstep(-.16, .04, x));
    return h + u * (env * (.07 + .40 * ridge(vec2(x * 3.1 + 2., z * 2.3))) + plat * (.11 + .05 * n));
  }
  if (uMode == 1) {
    float n = fbm(vec2(x * 4., z * 4.) + 8.), sea = -.17 + .018 * fbm(vec2((x - uS * .5) * 7., z * 6.)), d = x - XT;
    float shore = smoothstep(.02, .30, d), land = .045 + .04 * n, h = mix(sea, land, shore);
    h -= (.05 + .13 * uS) * bump(d - .015, .055);
    float env = bump(x - .46, .24), r = ridge(vec2(x * 3.3 + 1.3, z * 2.5 + 4.));
    h += smoothstep(.12, 1., uS) * env * (.06 + .36 * r);
    float v = smoothstep(.45, .9, uS);
    for (int i = 0; i < 2; i++) { vec2 c = i == 0 ? vec2(.47, .34) : vec2(.50, -.28); float q = length(p - c); h = mix(h, max(h, .40 - q * 1.7 - .05 * (1. - smoothstep(0., .035, q))), v); }
    return h;
  }
  float w = wide2(), r = rift2(), a = abs(x), u = a - w, n = fbm(vec2((x < 0. ? x + w : x - w) * 4., z * 4.) + 5.);
  float land = .10 + .035 * n + .06 * r * bump(max(u, 0.), .5) * (1. - smoothstep(.5, .9, uS));
  float jag = .016 * (vn(vec2(z * 7., x > 0. ? 3. : 9.)) - .5);
  float fall = 1. - (smoothstep(.045, .06, u + jag) + smoothstep(.135, .15, u - jag) + smoothstep(.225, .24, u + jag)) / 3.;
  float drop = .085 * r + .19 * smoothstep(.36, .62, uS), h = land - drop * fall;
  float ridgeT = bump(a, .10 + .30 * w), floor_ = -.215 + .115 * ridgeT - .045 * bump(a, .018) + .02 * vn(vec2(a * 16., z * 9.)) * (1. - ridgeT * .5);
  return mix(h, floor_, (1. - smoothstep(-.05, .03, u)) * smoothstep(.46, .6, uS));
}
vec3 hot(vec2 q) { float n = fbm(q * 5. + vec2(0., -uT * .12)); return mix(vec3(.74, .20, .07), vec3(1., .60, .18), n * .9); }
vec3 mantle(vec2 q) { float n = fbm(q * vec2(4., 7.)); return mix(vec3(.30, .30, .27), vec3(.41, .40, .34), n); }
vec3 cont(float c, vec2 q, float tone) { // c：在地壳里的深度 0–1
  float b = c * 6.5, i = floor(b), f = fract(b); vec3 A = mix(vec3(.80, .62, .42), vec3(.66, .71, .52), tone), B = mix(vec3(.64, .44, .32), vec3(.46, .54, .42), tone);
  vec3 k = mix(A, B, h2(vec2(i, 3.7))); k *= .93 + .14 * vn(q * vec2(30., 60.)); k *= 1. - .28 * (1. - smoothstep(0., .10, f)); return mix(k, k * vec3(.80, .78, .80), smoothstep(.3, 1., c));
}
vec3 basalt(float along, vec2 q) { return mix(vec3(.20, .25, .30), vec3(.34, .40, .45), smoothstep(.42, .58, abs(fract(along * 7.) - .5) * 2.)) * (.92 + .16 * vn(q * 45.)); }
vec3 rock(vec2 q, float top) { // 剖面上一点的颜色
  float x = q.x, d = top - q.y; vec3 c;
  if (uMode == 0) {
    float u = up0(), w = sea0(), env = bump(x + .06, .46), T = (.25 + .9 * max(top - .08, 0.) + u * (.20 * env + .04 * smoothstep(-1.1, -.6, x) * (1. - smoothstep(-.1, .1, x)))) * (w > .003 ? mix(1., .38, (1. - smoothstep(w * .4, w + .08, abs(x))) * smoothstep(0., .06, w)) : 1.);
    float k = d / T, xb = -.02 - u * .52 * clamp(d / .7, 0., 1.), tone = smoothstep(-.004, .004, x - xb);
    float fold = u * bump(x + .05, .36) * .20 * sin(x * 21. + 1.4 * sin(x * 7.) + k * 2.) * (1. - smoothstep(.75, 1.05, k));
    float lith = T + .17;
    if (k < 1.) { c = cont(clamp(k + fold, 0.001, .999), q, tone); if (w > .02 && abs(x) < w * .8) c = mix(c, basalt(abs(x), q), .75 * (1. - smoothstep(w * .55, w * .8, abs(x)))); }
    else c = d < lith ? mantle(q) * mix(vec3(1.06, 1., .93), vec3(.93, 1.02, .98), tone) : hot(q);
    float fl = abs(x - xb) / (1. + u); if (d < lith) c *= 1. - .62 * (1. - smoothstep(.002, .007, fl)) * smoothstep(.1, .45, uS);
    c = mix(c, c * 1.4 + .03, (1. - smoothstep(0., .02, abs(d - lith))) * .3); return c;
  }
  if (uMode == 1) {
    float s = slab(x), g = 1.02 * 1.22 * pow(max(x - XT, 0.), .22), k = (s - q.y) / sqrt(1. + g * g), along = x < XT ? x : XT + (x - XT) * sqrt(1. + g * g * .8);
    if (x < XT) { k = top - q.y; }
    if (k > 0. && k < .065) return basalt(along - uS * .55, q);
    if (k >= .065 && k < .21) return mantle(q + vec2(-uS * .55, 0.)) * .95;
    if (k >= .21) return hot(q);
    float T = .27 + .85 * max(top - .08, 0.) + .12 * smoothstep(.1, 1., uS) * bump(x - .46, .30), m = d / T;
    float fold = smoothstep(.2, 1., uS) * bump(x - .40, .28) * .14 * sin(x * 19. + m * 2.);
    c = m < 1. ? cont(clamp(m + fold, .001, .999), q, 0.) : mix(mantle(q), hot(q), smoothstep(.0, .22, d - T) * .55);
    float v = smoothstep(.4, .85, uS), y0 = slab(.40) + .02, cx = .47 + .022 * sin(q.y * 16.) * (1. - smoothstep(-.3, 0., q.y));
    float pipe = (1. - smoothstep(.008, .020, abs(x - cx))) * step(y0, q.y), pool = 1. - smoothstep(.85, 1., length((q - vec2(.47, -.15)) / vec2(.10, .05)));
    float melt = max(pipe, pool) * v; return mix(c, mix(vec3(.95, .25, .05), vec3(1., .80, .30), vn(q * 22. - vec2(0., uT * 1.2))), melt);
  }
  float w = wide2(), r = rift2(), a = abs(x), u = a - w, n = smoothstep(.0, .55, u), T = .27 * (1. - .62 * r * (1. - n));
  float ocean = (1. - smoothstep(-.03, .01, u)) * smoothstep(.46, .6, uS), base = mix(T + .17 * (1. - .75 * r * (1. - smoothstep(0., .5, u))), .05 + .20 * smoothstep(0., .9, a), ocean);
  float k = d / T; float step_ = r * .10 * (smoothstep(.045, .06, u) + smoothstep(.135, .15, u) + smoothstep(.225, .24, u));
  if (ocean > .5) c = d < .055 ? basalt(a * .8, q) : d < base ? mantle(q) : hot(q);
  else c = k < 1. ? cont(clamp(k, .001, .999), q, 0.) : d < base ? mantle(q) : hot(q);
  for (int i = 0; i < 3; i++) { float f = u - (i == 0 ? .052 : i == 1 ? .142 : .232) + d * .55; if (k < 1. && ocean < .5) c *= 1. - .6 * r * (1. - smoothstep(.002, .006, abs(f))); }
  float dyke = (1. - smoothstep(.006, .018 + d * .12, a)) * smoothstep(.18, .42, uS) * smoothstep(mix(.16, .0, smoothstep(.3, .55, uS)), mix(.2, .012, smoothstep(.3, .55, uS)), d);
  return mix(c, mix(vec3(.95, .25, .05), vec3(1., .80, .30), vn(q * 20. - vec2(0., uT * 1.1))), dyke);
}
`;
const VERT = `${COMMON}
attribute vec3 aP; uniform int uKind; uniform float uYb; varying vec3 vP; varying float vTop;
void main() { // aP：xz 是水平位置，y 是 0–1（0 在底，1 在顶面）
  float t = surf(aP.xz); vec3 p = vec3(aP.x, uKind == 0 ? t : uKind == 1 ? mix(uYb, t, aP.y) : uKind == 2 ? 0. : mix(min(t, 0.), 0., aP.y), aP.z); vP = p; vTop = t;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
const TOP = `${COMMON} varying vec3 vP; varying float vTop;
void main() {
  float e = .004, h = surf(vP.xz), hx = surf(vP.xz + vec2(e, 0.)), hz = surf(vP.xz + vec2(0., e)); vec3 n = normalize(vec3(h - hx, e * 1.15, h - hz));
  float sl = 1. - n.y, f = fbm(vP.xz * 18.); vec3 c = mix(vec3(.42, .55, .28), vec3(.60, .60, .34), smoothstep(.04, .16, h + f * .04));
  c = mix(c, vec3(.60, .48, .35), smoothstep(.14, .26, h + f * .05)); c = mix(c, vec3(.50, .43, .38), smoothstep(.25, .55, sl) * smoothstep(.05, .2, h));
  c = mix(c, vec3(.95, .97, 1.), smoothstep(.31, .37, h + f * .06 - sl * .06)); c = mix(c, mix(vec3(.40, .37, .34), vec3(.78, .70, .52), smoothstep(-.13, -.02, h)), 1. - smoothstep(-.012, .012, h));
  if (uMode == 2) { float a = abs(vP.x); c = mix(c, vec3(.36, .27, .22), (1. - smoothstep(.02, .10, a - wide2())) * smoothstep(.1, .4, uS) * (1. - smoothstep(.1, .3, uS - .45)) * .7); float g = (1. - smoothstep(.004, .02, a + .012 * (vn(vec2(vP.z * 12., 1.)) - .5))) * smoothstep(.28, .5, uS); c = mix(c, vec3(1., .45, .10), g * .9); }
  if (uMode == 1) { float v = smoothstep(.6, .95, uS); for (int i = 0; i < 2; i++) { float q = length(vP.xz - (i == 0 ? vec2(.47, .34) : vec2(.50, -.28))); c = mix(c, vec3(1., .42, .10), v * (1. - smoothstep(.016, .034, q))); } }
  float l = max(dot(n, normalize(vec3(-.55, .62, .35))), 0.); gl_FragColor = vec4(c * (.36 + .86 * l), 1.);
}`;
const SIDE = `${COMMON} varying vec3 vP; varying float vTop; uniform float uShade;
void main() { vec3 c = rock(vP.xy, vTop); float d = vTop - vP.y; c = mix(c, vec3(.36, .42, .22), (1. - smoothstep(.004, .010, d)) * step(0., vTop) * .8); gl_FragColor = vec4(c * uShade, 1.); }`;
const SEA = `${COMMON} varying vec3 vP; varying float vTop; uniform int uKind;
void main() { float t = surf(vP.xz); if (t > 0.) discard; float d = uKind == 2 ? -t : .12; float w = uKind == 2 ? .04 * sin(vP.x * 60. + uT * 1.3 + 4. * vn(vP.xz * 9.)) : 0.; gl_FragColor = vec4(mix(vec3(.36, .74, .88), vec3(.07, .33, .62), smoothstep(0., .16, d)) + w, uKind == 2 ? mix(.55, .84, smoothstep(0., .14, d)) : .62); }`;

/** 网格：n × m 个格子，f(i/n, j/m) 给出 aP */
function sheet(n, m, f) {
  const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
let parts = null;
/** 模型后面的衬底：中间略亮的深蓝，代替星空 */
export function backdrop() {
  const { stage } = ctx, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'precision highp float; varying vec2 q; void main() { float r = length((q - vec2(.3, -.05)) * vec2(.95, .85)); vec3 c = mix(vec3(.125, .22, .37), vec3(.02, .04, .087), smoothstep(0., 1.15, r)); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (n - .5) / 255., 1.); }' }));
  m.frustumCulled = false; m.renderOrder = -100; stage.sky.visible = false; stage.add(m);
  stage.own({ remove() { stage.sky.visible = true; m.geometry.dispose(); m.material.dispose(); } });
}
const mix = (a, b, t) => a + (b - a) * t;

/** 放到画面上。mode：0 大陆与大陆挤压，1 海洋与大陆挤压，2 张裂。返回 { set(0–1), mode(m), height(x, z) } */
export function block(mode = 0) {
  const { stage } = ctx, { x: X, z: Z, y: Y } = BOX, g = new THREE.Group(), u = { uS: { value: 0 }, uT: { value: 0 }, uGlow: { value: 1 }, uMode: { value: mode }, uYb: { value: Y } };
  stage.globe.root.visible = false; backdrop();
  parts = parts || { top: sheet(300, 130, (a, b) => [mix(-X, X, a), 1, mix(-Z, Z, b)]), front: sheet(360, 60, (a, b) => [mix(-X, X, a), b, Z]), back: sheet(160, 30, (a, b) => [mix(X, -X, a), b, -Z]), left: sheet(90, 30, (a, b) => [-X, b, mix(-Z, Z, a)]), right: sheet(90, 30, (a, b) => [X, b, mix(Z, -Z, a)]) };
  const add = (geo, frag, kind, o = {}, ex = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, uKind: { value: kind }, ...ex }, vertexShader: VERT, fragmentShader: frag, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; g.add(m); return m; };
  add(parts.top, TOP, 0); for (const [k, s] of [['front', 1], ['back', .7], ['left', .78], ['right', .78]]) add(parts[k], SIDE, 1, {}, { uShade: { value: s } });
  const wet = { transparent: true, depthWrite: false }; add(parts.top, SEA, 2, wet).renderOrder = 3; for (const k of ['front', 'back', 'left', 'right']) add(parts[k], SEA, 3, wet).renderOrder = 2;
  stage.add(g); stage.own({ remove() { g.children.forEach((m) => m.material.dispose()); } });
  let last = 0; stage.tick((dt) => { u.uT.value += dt; last += dt; });
  const o = { group: g, u, set(s) { u.uS.value = s; stage.touch(); return o; }, get s() { return u.uS.value; }, mode(m) { u.uMode.value = m; stage.touch(); },
    to(s, dur = 4, on) { const a = u.uS.value; stage.tween('block', dur, (t) => { const v = a + (s - a) * t; o.set(v); if (on) on(v); }, { easing: (t) => t }); } };
  return o;
}
/** 看剖面模型的镜头：正面略偏，稍微俯视 */
export const BLOCK_VIEW = { lat: 17, lon: -78, roll: 0, fit: 1.16, offX: 0, offY: -2.5 };
export function blockRig() { const { rig } = ctx.stage; Object.assign(rig, { wide: 1.9, latMin: 2, latMax: 62, min: .7, max: 2.2 }); }
