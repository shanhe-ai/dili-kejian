// 锋面的立体剖面：地面、冷暖气团、锋面、气流、云、雨雪、沙尘。形状都由 core.js 的同一组数决定。
// 坐标：X 左右，Y 向上，Z 前后（正面 +Z）。示意图，未按真实比例。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { KIND, GUI, land } from './core.js';
import { puffTexture, quads, ribbons, seeded } from './puff.js';

export const X = 6, Z = 1.9, TOP = 4.4, SOIL = .5, K = 1 / 6; // K：放进画面时缩到左右各 1 个单位
const G = /* glsl */`
precision highp float;
uniform float uF, uSide, uA, uP, uT, uPlat, uLift, uTint, uCv, uDark, uFlash;
uniform vec4 uCl; uniform vec3 uRn; uniform vec2 uSym; uniform float uCloud, uSnow, uWhite, uDust, uLine, uZone;
const float X = ${X.toFixed(1)}, Z = ${Z.toFixed(1)}, TOP = ${TOP.toFixed(1)};
float fx(float z) { return uF + .20 * sin((z - .5) * 1.5); }                 // 锋线，略有弯曲，在小镇处正好是 uF
float gy(float x) { return uPlat * (1. - ${(1 - GUI).toFixed(2)} * smoothstep(-2.6, 1.4, x) - ${(GUI - .18).toFixed(2)} * smoothstep(3., 6., x)); } // 地面高度：平地或左高右低的高原，见 core.js 的 land
float fh(float d) { return uA * pow(max(d, 0.), uP); }
float dst(float x, float z) { return (fx(z) - x) * uSide; }
float hs(float x, float z) { return gy(fx(z)) + fh(dst(x, z)); }               // 锋面的高度
float wetAt(float d) { return smoothstep(uRn.x, uRn.x + .35, d) * (1. - smoothstep(mix(uRn.x, uRn.y, .55), uRn.y, d)); }
float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
`;
const COLDC = 'vec3(.40, .66, .96)', WARMC = 'vec3(1., .79, .52)';
const town = (() => { // 小镇的房子和田野里的树，位置固定
  const R = seeded(31), house = [], tree = [];
  for (let i = 0; i < 44; i++) { const x = (R() - .5) * 2.3, z = -.55 + R() * 1.9; if (Math.abs(z - .62) < .13 || Math.abs(x - .02) < .07) continue; house.push([x, z, .15 + R() * .10, .13 + R() * .16, .13 + R() * .08, (R() - .5) * .3, Math.floor(R() * 3)]); }
  for (let i = 0; i < 420 && tree.length < 190; i++) { const x = (R() - .5) * 11.6, z = (R() - .5) * 3.6, n = Math.sin(x * 1.7 + 2) * Math.cos(z * 2.1) + Math.sin(x * .6 + z * 1.3); if ((Math.abs(x) < 1.35 && z > -.75) || Math.abs(z - .62) < .16 || n < .35) continue; tree.push([x, z, .16 + R() * .16]); }
  return { house, tree };
})();

let geo = null;
function shared() {
  if (geo) return geo;
  const sheet = (n, m, f) => { const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const L = (a, b, t) => a + (b - a) * t;
  geo = {
    ground: sheet(120, 1, (a, b) => [L(-X, X, a), 0, L(-Z, Z, b)]),
    // 四面墙：x, v(0 下 1 上), z。里面一侧朝外画，所以总是看到远处的墙
    walls: [sheet(120, 1, (a, b) => [L(-X, X, a), b, -Z]), sheet(1, 1, (a, b) => [-X, b, L(Z, -Z, a)]), sheet(1, 1, (a, b) => [X, b, L(-Z, Z, a)])],
    front: sheet(120, 1, (a, b) => [L(-X, X, a), b, Z]),
    soil: [sheet(120, 1, (a, b) => [L(-X, X, a), b, Z]), sheet(1, 1, (a, b) => [-X, b, L(-Z, Z, a)]), sheet(1, 1, (a, b) => [X, b, L(Z, -Z, a)]), sheet(120, 1, (a, b) => [L(X, -X, a), b, -Z])],
    surf: sheet(90, 16, (a, b) => [a, 0, L(-Z, Z, b)]),
    cloud: quads(560, 5, { sort: 2 }), rain: quads(1900, 9, { line: true }), dust: quads(300, 21, { sort: 2 }),
    warm: ribbons(44, 77), cold: ribbons(34, 41),
    box: new THREE.BoxGeometry(1, 1, 1), roof: new THREE.ConeGeometry(.74, 1, 4), tree: new THREE.ConeGeometry(.5, 1, 7),
  };
  geo.roof.rotateY(Math.PI / 4); geo.box.translate(0, .5, 0); geo.roof.translate(0, .5, 0); geo.tree.translate(0, .5, 0); return geo;
}

/**
 * 放一个模型。kind：'cold' | 'warm' | 'still'；y：上下并排时的位置。
 * 返回 { u, to(改动, 秒), kind(种类, 秒), F, set F(v), at(x, y, z, 向量) }，离开步骤时自动撤掉
 */
export function front({ kind = 'cold', F = 0, y = 0, k = K, flow = true } = {}) {
  const { stage } = ctx, g3 = shared(), q = KIND[kind], g = new THREE.Group(), keep = [];
  const u = {
    uF: { value: F }, uSide: { value: q.side }, uA: { value: q.A }, uP: { value: q.P }, uT: { value: 0 }, uPlat: { value: 0 }, uLift: { value: 1 }, uTint: { value: 1 }, uCv: { value: q.cv }, uDark: { value: 0 }, uFlash: { value: 0 },
    uCl: { value: new THREE.Vector4(q.cl0, q.cl1, q.th0, q.th1) }, uRn: { value: new THREE.Vector3(q.r0, q.r1, q.rain) }, uSym: { value: new THREE.Vector2(q.symC, q.symW) },
    uCloud: { value: 1 }, uSnow: { value: 0 }, uWhite: { value: 0 }, uDust: { value: 0 }, uLine: { value: 1 }, uZone: { value: 0 }, uFlow: { value: flow ? 1 : 0 }, uPuff: { value: puffTexture() },
  };
  const mat = (o) => { const m = new THREE.ShaderMaterial({ ...o, uniforms: { ...u, ...(o.uniforms || {}) }, vertexShader: G + o.vertexShader, fragmentShader: G + o.fragmentShader }); keep.push(m); return m; };
  const put = (gm, m, order) => { const o = new THREE.Mesh(gm, m); o.frustumCulled = false; o.renderOrder = order; g.add(o); return o; };
  const END = 'gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);';

  // ---------- 地面 ----------
  put(g3.ground, mat({
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 p; void main() { p = position; p.y = gy(p.x); ${END} }`,
    fragmentShader: `varying vec3 p; uniform float uFlow;
void main() {
  vec2 c = p.xz * vec2(1.25, 1.6) + vec2(.25 * sin(p.z * 1.3), 0.), id = floor(c); float k = h2(id + 7.), a = fbm(p.xz * 2.2), b = n2(p.xz * 38.);
  vec3 f = k < .3 ? vec3(.34, .55, .22) : k < .55 ? vec3(.47, .63, .26) : k < .78 ? vec3(.72, .67, .34) : vec3(.27, .46, .21); f = mix(f, vec3(.33, .52, .24), smoothstep(.45, .62, a)); f *= .86 + .22 * b;
  vec2 e = abs(fract(c) - .5); f *= 1. - .16 * smoothstep(.47, .495, max(e.x, e.y));
  f = mix(f, vec3(.55, .50, .40), uPlat * .16 * smoothstep(.3, .7, a));
  f = mix(f, vec3(.52, .52, .50), (1. - smoothstep(.045, .058, abs(p.z - .62))) * .9);                                      // 公路
  float rv = p.x + 3.4 + .35 * sin(p.z * 1.7); f = mix(f, vec3(.30, .55, .74), (1. - smoothstep(.085, .11, abs(rv))) * (1. - step(.05, uPlat)));  // 小河
  f = mix(f, vec3(.62, .58, .50) * (.9 + .2 * b), (1. - smoothstep(1.05, 1.35, length((p.xz - vec2(0., .4)) * vec2(1., 1.25)))) * .55 * (1. - step(.05, uPlat)));          // 小镇的地面
  float d = dst(p.x, p.z), w = wetAt(d) * uRn.z; f *= 1. - .42 * smoothstep(0., .5, w) * uCloud * (1. - uSnow); 
  f = mix(f, vec3(.93, .95, .99) * (.9 + .1 * b), uWhite * smoothstep(uRn.x + .2, uRn.x + 1.3, d + (a - .5) * .5));                              // 积雪
  f = mix(f, vec3(.72, .55, .32), uDust * .55 * smoothstep(-.1, .8, d));
  f *= 1. - .35 * uDark * smoothstep(uCl.x - .2, uCl.x + .6, d) * (1. - smoothstep(uCl.y - .8, uCl.y + .5, d)); f *= 1. + uFlash * .5;
  float zn = step(uRn.x + .12, d) * step(d, uRn.y - .15) * uZone; f = mix(f, mix(vec3(.10, .40, .88), vec3(.45, .72, 1.), step(.5, fract((p.x + p.z) * 3.2))), zn * .62);  // 雨区
  // 锋线和天气图上的符号，直接画在地面上
  float z = p.z + .2, c0 = uSym.x, c1 = uSym.y, both = step(.5, c0) * step(.5, c1), P = .78, i = floor(z / P), q = (fract(z / P) - .5) * P, odd = mod(i + 8., 2.);
  float sc = c0 * (1. - both * odd), sw = c1 * (1. - both * (1. - odd)), aa = fwidth(d) + .004, ln = 1. - smoothstep(.045, .045 + aa, abs(d));
  float tri = step(0., -d + .02) * (1. - smoothstep(-aa, aa, abs(q) * 1.45 + (-d) - .34)), cir = step(0., d + .02) * (1. - smoothstep(-aa, aa, length(vec2(q, d)) - .25));
  vec3 cc = vec3(.10, .26, .92), cw = vec3(.90, .12, .10); vec3 lc = both > .5 ? mix(cc, cw, odd) : mix(cw, cc, step(.5, c0)); float on = uLine * step(.2, c0 + c1);
  float halo = max(max(1. - smoothstep(.09, .10 + aa, abs(d)), sc * step(0., -d + .04) * (1. - smoothstep(-aa, aa, abs(q) * 1.45 - d - .42))), sw * step(0., d + .04) * (1. - smoothstep(-aa, aa, length(vec2(q, d)) - .30)));
  f = mix(f, vec3(1.), halo * on * .9); f = mix(f, lc, max(ln, max(tri * sc, cir * sw)) * on);
  gl_FragColor = vec4(f, 1.);
}`,
  }), 0);
  const soil = mat({
    vertexShader: `varying vec3 p; varying float t; void main() { p = position; t = gy(p.x); p.y = mix(-${SOIL.toFixed(2)}, t, p.y); ${END} }`,
    fragmentShader: `varying vec3 p; varying float t; void main() { float d = t - p.y, a = fbm(vec2(p.x + p.z, p.y * 3.) * 2.), b = n2(vec2(p.x * 26. + p.z * 26., p.y * 40.)); vec3 c = mix(vec3(.47, .34, .24), vec3(.60, .47, .34), smoothstep(.35, .65, fract(d * 3.2 + a * .5))) * (.82 + .24 * b); c = mix(vec3(.30, .42, .18), c, smoothstep(.02, .05, d)); gl_FragColor = vec4(c * (abs(p.z) > ${(Z - .01).toFixed(2)} ? 1. : .78), 1.); }`,
  });
  for (const s of g3.soil) put(s, soil, 0).material.side = THREE.DoubleSide;

  // ---------- 远处的三面墙：冷气团蓝，暖气团橙 ----------
  const AIR = `varying vec3 p; vec3 airc(out float cold, out float edge) { float d = dst(p.x, p.z), s = hs(p.x, p.z), m = d > 0. ? s - p.y : -1.; float w = max(fwidth(m), .004); cold = smoothstep(-w, w, m) * step(0., d); edge = (1. - smoothstep(.030, .030 + w * 1.5, abs(m))) * step(0., d);
  float y = (p.y - gy(p.x)) / TOP; vec3 c = mix(${WARMC}, vec3(.93, .86, .78), y * .85), k = mix(${COLDC}, vec3(.66, .82, .98), y * 1.2); vec3 m0 = mix(vec3(.80, .84, .90), vec3(.88, .90, .93), y); return mix(m0, mix(c, k, cold), uTint); }`;
  const VW = `varying vec3 p; void main() { p = position; p.y = mix(gy(p.x), TOP, p.y); ${END} }`;
  const wall = mat({ side: THREE.DoubleSide, vertexShader: VW, fragmentShader: `${AIR} void main() { float c, e; vec3 a = airc(c, e); a *= abs(p.z) > ${(Z - .01).toFixed(2)} ? 1. : .90; a *= .95 + .07 * fbm(vec2(p.x * .7 - uT * .05, p.y * 1.4)); a *= 1. - .34 * uDark; a = mix(a, vec3(.80, .62, .36), uDust * .45 * c * (1. - smoothstep(.5, 2.6, p.y))); a += uFlash * .22; gl_FragColor = vec4(mix(a, vec3(1.), e * .75 * uTint), 1.); }` });
  g3.walls.forEach((w) => put(w, wall, 1));
  // 正面：一层很淡的颜色和锋面的边线，透过它看里面
  put(g3.front, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VW, fragmentShader: `${AIR} void main() { float c, e; vec3 a = airc(c, e); gl_FragColor = vec4(mix(mix(a, ${COLDC} * .82, c), vec3(1.), e), max(mix(.0, .30, c) * uTint, e * uTint * .95)); }` }), 30);
  // ---------- 锋面 ----------
  put(g3.surf, mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 p; varying float s, o; void main() { float D = X + uF * uSide, t = position.x; float d = t * t * max(D, 0.) ; p = vec3(fx(position.z) - uSide * d, 0., position.z); p.y = gy(fx(p.z)) + fh(d); s = d; o = 1. - smoothstep(TOP - .25, TOP, p.y); p.x = clamp(p.x, -X, X); p.y = min(p.y, TOP); ${END} }`,
    fragmentShader: 'varying vec3 p; varying float s, o; void main() { if (p.y < gy(p.x) - .01) discard; float l = fract(s * 1.6 - uT * .35 * sign(uLift - .05)), a = .30 + .10 * smoothstep(.0, .5, l) * smoothstep(1., .5, l); gl_FragColor = vec4(mix(vec3(.62, .82, 1.), vec3(1.), .35), a * o * uTint); }',
  }), 4);

  // ---------- 气流 ----------
  const RIB = (path, cnt) => `attribute vec4 a; varying float qx, o; uniform float uFlow; ${path}
void main() { float t = fract(a.x + uT * SPEED), s = t + (position.x - 1.) * LEN; vec3 b = at(s), e = at(s + .004) - at(s - .004); vec4 c = modelViewMatrix * vec4(b, 1.), v = modelViewMatrix * vec4(e, 0.); vec2 n = normalize(vec2(-v.y, v.x) + 1e-7); float hd = position.x > .84 ? (1. - position.x) / .16 * 2.8 : 1., k = length(modelViewMatrix[0].xyz); c.xy += n * position.y * ${cnt} * hd * k; qx = position.x; o = fade(s) * smoothstep(0., .07, s) * smoothstep(1., .93, t) * uFlow; gl_Position = projectionMatrix * c; }`;
  const RIBF = (c) => `varying float qx, o; void main() { gl_FragColor = vec4(${c}, o * smoothstep(0., .45, qx)); }`;
  const sub = (s, sp, len) => s.replace('SPEED', sp).replace('LEN', len);
  put(g3.warm, mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: RIBF('mix(vec3(.93, .36, .08), vec3(1., .55, .18), qx)'),
    vertexShader: sub(RIB(`vec3 at(float s) { float x = uSide * mix(X - .1, -X + .1, s), z = mix(-Z + .2, Z - .25, a.y), d = dst(x, z), l = gy(x) + .34 + a.z * a.z * 2.3, c = hs(x, z) + .20 + .75 * a.z; float k = .45, m = max(l, c) + .25 * k * exp(-abs(l - c) / k); return vec3(x, mix(l, d > 0. ? m : max(l, l + (m - l) * smoothstep(-1.2, 0., d)), uLift), z); }
float fade(float s) { vec3 p = at(s); return (1. - smoothstep(TOP - .7, TOP - .25, p.y)) * smoothstep(-.02, .12, p.y - hs(p.x, p.z) + step(dst(p.x, p.z), 0.)); }`, '.040'), '.055', '.085'),
  }), 12);
  put(g3.cold, mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: RIBF('mix(vec3(.05, .25, .78), vec3(.12, .42, .95), qx)'),
    vertexShader: sub(RIB(`vec3 at(float s) { s = uCv > 0. ? s : 1. - s; float z = mix(-Z + .2, Z - .25, a.y), D = X - .1 + fx(z) * uSide, d = mix(D, .12, s), x = fx(z) - uSide * d; float H = min(hs(x, z) - gy(x), 2.7); return vec3(x, gy(x) + .08 + H * (.08 + .72 * a.z), z); }
float fade(float s) { vec3 p = at(s); return smoothstep(.16, .34, hs(p.x, p.z) - gy(p.x)) * smoothstep(.02, .3, abs(uCv)); }`, '.040'), '(.045 + .06 * abs(uCv))', '.10'),
  }), 11);

  // ---------- 云 ----------
  put(g3.cloud, mat({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 a; varying vec2 q; varying float o, l, id; void main() { float t = fract(a.x + uT * .006), w = pow(t, .85), d = mix(uCl.x, uCl.y, w), z = mix(-Z + .1, Z - .05, a.z), x = fx(z) - uSide * d, th = mix(uCl.z, uCl.w, smoothstep(0., .75, t)); float b = max(hs(x, z), gy(x) + 1.25) + .16; float y = b + a.y * th; id = floor(a.w * 3.99); q = position.xy; l = mix(.42, 1., smoothstep(0., 1., a.y)) ; float R = mix(.66, .36, smoothstep(.2, 1., t)) * (.55 + .85 * fract(a.w * 7.)) * (th > 1. ? 1.12 : .95) * mix(1., .72, a.y); x += uSide * .55 * (a.y - .45) * (1. - smoothstep(0., .4, t)) * step(1.2, th);
  o = smoothstep(0., .12, t) * smoothstep(1., .72, t) * mix(1., .55, a.y * a.y) * (1. - smoothstep(TOP - .45, TOP + .05, y)) * step(a.w, uCloud * 1.02) * smoothstep(X - .15, X - .95, abs(x)) * smoothstep(0., .3, uCloud);
  vec4 c = modelViewMatrix * vec4(x, y, z, 1.); c.xy += position.xy * R * vec2(1.35, .92) * length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 q; varying float o, l, id; uniform sampler2D uPuff; void main() { vec4 t = texture2D(uPuff, (q * .5 + .5 + vec2(mod(id, 2.), floor(id / 2.))) * .5); vec3 c = mix(vec3(.44, .50, .60), vec3(1.05), clamp(l * .70 + t.r * .55 - .14, 0., 1.)); c = mix(c, c * vec3(.58, .62, .70), uDark * (1.15 - l * .75)); c += uFlash * vec3(.5, .52, .7) * (1.2 - l); gl_FragColor = vec4(c, t.a * o * .62); }`,
  }), 14);
  // ---------- 雨、雪 ----------
  put(g3.rain, mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 a; varying vec2 q; varying float o, sn; void main() { float z = mix(-Z + .05, Z - .03, a.z), d = mix(uRn.x, uRn.y, a.x), x = fx(z) - uSide * d, g = gy(x), top = max(hs(x, z), g + 1.25) + .25, s = step(fract(a.w * 13.7), uSnow), v = mix(.85, .16, s) * (.8 + .4 * fract(a.w * 31.)), y = mix(top, g, fract(a.y + uT * v)); q = position.xy; sn = s;
  x += s * .12 * sin(uT * 1.1 + a.w * 80.); o = step(fract(a.w * 97.3), uRn.z * wetAt(d) * 1.15) * step(abs(x), X) * step(.02, uCloud) * mix(.95, 1., s);
  vec4 c = modelViewMatrix * vec4(x - uSide * (y - g) * .10 * (1. - s), y, z, 1.); float k = length(modelViewMatrix[0].xyz); c.xy += k * mix(vec2(position.x * .016 - uSide * position.y * .03, position.y * (.22 + .20 * uRn.z)), vec2(position.x, position.y * 2. - 1.) * .034, s); gl_Position = projectionMatrix * c; }`,
    fragmentShader: 'varying vec2 q; varying float o, sn; void main() { float r = length(vec2(q.x, q.y * 2. - 1.)), a = mix((1. - abs(q.x) * .6) * smoothstep(0., .35, q.y), smoothstep(1., .5, r), sn); gl_FragColor = vec4(mix(vec3(.14, .42, .84), vec3(1.), sn), o * a * mix(.80, 1., sn)); }',
  }), 13);
  // ---------- 沙尘 ----------
  const dust = put(g3.dust, mat({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 a; varying vec2 q; varying float o, id, l; void main() { float t = fract(a.x - uT * .02), d = mix(-.15, 5., t * t), z = mix(-Z + .15, Z - .1, a.z), x = fx(z) - uSide * d, H = min(fh(d), 1.9) + .25, y = gy(x) + .12 + a.y * H * .85; id = floor(a.w * 3.99); l = a.y; q = position.xy; o = uDust * smoothstep(0., .05, t) * smoothstep(1., .7, t) * smoothstep(X + .1, X - .5, abs(x)) * (1. - .55 * a.y); vec4 c = modelViewMatrix * vec4(x, y, z, 1.); c.xy += position.xy * (.40 + .35 * fract(a.w * 9.)) * length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
    fragmentShader: 'varying vec2 q; varying float o, id, l; uniform sampler2D uPuff; void main() { vec4 t = texture2D(uPuff, (q * .5 + .5 + vec2(mod(id, 2.), floor(id / 2.))) * .5); gl_FragColor = vec4(mix(vec3(.60, .42, .22), vec3(.93, .75, .48), clamp(t.r * .8 + l * .25, 0., 1.)), t.a * o * .72); }',
  }), 15);

  // ---------- 房子和树 ----------
  const solid = mat({
    vertexShader: 'varying vec3 n, c, p; void main() { vec4 w = instanceMatrix * vec4(position, 1.); w.y += gy(w.x); p = w.xyz; n = normalize(mat3(instanceMatrix) * normal); c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: 'varying vec3 n, c, p; void main() { vec3 m = normalize(n); float l = .58 + .42 * max(dot(m, normalize(vec3(-.45, .75, .5))), 0.) + .10 * m.y, d = dst(p.x, p.z); vec3 k = c * l * (1. - .34 * uDark * smoothstep(uCl.x, uCl.x + .6, d)); k = mix(k, vec3(.94, .96, 1.), uWhite * smoothstep(.2, .7, m.y) * smoothstep(uRn.x + .2, uRn.x + 1.2, d)); k = mix(k, vec3(.74, .56, .33), uDust * .4 * smoothstep(0., .8, d)); gl_FragColor = vec4(k * (1. + uFlash * .4), 1.); }',
  });
  const inst = (gm, list, f) => { const m = new THREE.InstancedMesh(gm, solid, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(); list.forEach((v, i) => { const r = f(v); P.set(...r.p); S.set(...r.s); Q.setFromEuler(E.set(0, r.a || 0, 0)); m.setMatrixAt(i, M.compose(P, Q, S)); m.setColorAt(i, stage.color(r.c)); }); m.frustumCulled = false; m.renderOrder = 1; g.add(m); keep.push(m); return m; };
  const homes = [inst(g3.box, town.house, ([x, z, w, hh, d, a]) => ({ p: [x, 0, z], s: [w, hh, d], a, c: ['#f3ece0', '#e7ddcb', '#f7f3ea'][Math.round(Math.abs(x * 10)) % 3] })), inst(g3.roof, town.house, ([x, z, w, hh, d, a, r]) => ({ p: [x, hh, z], s: [w * 1.12, .10, d * 1.15], a, c: ['#c8553d', '#a94a3a', '#5f7f9a'][r] }))];
  inst(g3.tree, town.tree, ([x, z, s]) => ({ p: [x, 0, z], s: [s * .72, s, s * .72], c: ['#2f6b34', '#3d7c3a', '#25582d'][Math.round(Math.abs(x * 7 + z * 5)) % 3] }));

  g.scale.setScalar(k); g.position.y = y; stage.add(g); stage.globe.root.visible = false;
  const last = new THREE.Vector3(); let bolt = 0, next = 1, fl = 0;
  stage.tick((dt) => { u.uT.value += dt; if (bolt) { next -= dt; if (next < 0) { next = 1.6 + Math.random() * 3; fl = 1; } } fl = Math.max(0, fl - dt * 2.8); u.uFlash.value = fl * bolt * (.6 + .4 * Math.sin(u.uT.value * 70)); });
  stage.own({ remove() { keep.forEach((m) => m.dispose()); } });
  const NUM = { A: 'uA', P: 'uP', plat: 'uPlat', lift: 'uLift', tint: 'uTint', cv: 'uCv', dark: 'uDark', cloud: 'uCloud', snow: 'uSnow', white: 'uWhite', dust: 'uDust', line: 'uLine', zone: 'uZone', flow: 'uFlow', F: 'uF' };
  const VEC = { cl0: ['uCl', 'x'], cl1: ['uCl', 'y'], th0: ['uCl', 'z'], th1: ['uCl', 'w'], r0: ['uRn', 'x'], r1: ['uRn', 'y'], rain: ['uRn', 'z'], symC: ['uSym', 'x'], symW: ['uSym', 'y'] };
  const slot = (n) => (NUM[n] ? [u[NUM[n]], 'value'] : VEC[n] ? [u[VEC[n][0]].value, VEC[n][1]] : null), name = `front${y}`;
  const o = {
    group: g, u, homes,
    get F() { return u.uF.value; }, set F(v) { u.uF.value = v; stage.touch(); },
    get side() { return u.uSide.value; }, set side(v) { u.uSide.value = v; },
    get bolt() { return bolt; }, set bolt(v) { bolt = v; },
    /** 渐变到新的参数 */
    to(v, dur = 1, opt = {}) { const L = Object.keys(v).map((n) => [slot(n), v[n]]).filter((e) => e[0]).map(([s, b]) => [s, s[0][s[1]], b]); stage.tween(opt.key || name, dur, (t) => { L.forEach(([s, a, b]) => { s[0][s[1]] = a + (b - a) * t; }); if (opt.on) opt.on(t); }, { done: opt.done }); return o; },
    kind(n, dur = 1) { const c = KIND[n]; if (c.side !== u.uSide.value) { u.uSide.value = c.side; } return o.to({ ...c }, dur); },
    val(n) { const s = slot(n); return s[0][s[1]]; },
    /** 模型坐标 → 画面坐标 */
    at: (x, yy, z, v = last) => v.set(x * k, yy * k + y, z * k),
    /** 锋面在离锋线 d 处的位置 */
    surf: (d, z, v) => { const fx = u.uF.value + .2 * Math.sin((z - .5) * 1.5), gy = u.uPlat.value * land(fx); return o.at(fx - u.uSide.value * d, gy + u.uA.value * Math.pow(Math.max(d, 0), u.uP.value), z, v); },
  };
  return o;
}
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 看剖面的镜头 */
export const VIEW = { lat: 16, lon: -90, roll: 0, fit: 1.4, offX: 0, offY: 1 };
export function rig({ wide = 1.62, y = TOP / 2 * K - .04 } = {}) { const { rig: r } = ctx.stage; Object.assign(r, { wide, latMin: 3, latMax: 80, min: .6, max: 2.6 }); r.target.set(0, y, 0); }
