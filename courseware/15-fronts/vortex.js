// 气旋和反气旋的立体模型：地面等压线、螺旋气流、中心的上升或下沉气流、云雨。
// 坐标：X 向东，−Z 向北，Y 向上。气旋的气流沿一条路径从外面流进、上升、散开；反气旋沿同一条路径反着走。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { DEFLECT, RINGS } from './core.js';
import { puffTexture, quads, ribbons, seeded } from './puff.js';

export const R = 4.2, VK = 1 / R, HT = 4.0, SOIL = .55;
const RC = '(.34 + .62 * a.y)';
const G = /* glsl */`
precision highp float;
uniform float uT, uS, uDir, uDef, uH, uV, uCloud, uRain, uCut, uDark, uSnow, uDry, uArm, uEye, uIso, uBright, uGold, uVeil, uSea;
const float R = ${R.toFixed(1)};
float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
float warp(vec2 p) { float a = atan(p.y, p.x); return length(p) * (1. + .05 * cos(2. * a + .6) + .025 * cos(3. * a)); } // 等压线不是正圆
vec2 turn(float r, float a) { return vec2(cos(a), -sin(a)) * r; } // 从上往下看，角度逆时针为正
`;
const town = (() => {
  const Q = seeded(13), tree = [], house = [];
  for (let i = 0; i < 900 && tree.length < 260; i++) { const a = Q() * 6.283, r = Math.sqrt(Q()) * 4.05, x = r * Math.cos(a), z = r * Math.sin(a); if (Math.sin(x * 1.5 + 1) * Math.cos(z * 1.9) + Math.sin(x * .7 - z * 1.1) < .45) continue; tree.push([x, z, .13 + Q() * .13]); }
  for (let i = 0; i < 60; i++) { const c = [[-2.3, 1.2], [2.2, -1.5], [1.5, 2.2]][i % 3]; house.push([c[0] + (Q() - .5) * .95, c[1] + (Q() - .5) * .75, .11 + Q() * .07, .09 + Q() * .12, .10 + Q() * .06, (Q() - .5) * .4, i % 3]); }
  return { tree, house };
})();
let geo = null;
function shared() {
  if (geo) return geo;
  const grid = (n, m, f) => { const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const arrow = new THREE.LatheGeometry([[0, 0], [.17, 0], [.20, .62], [.44, .62], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 36);
  geo = {
    ground: grid(120, 24, (a, b) => [Math.cos(a * 6.28319) * R * b, 0, Math.sin(a * 6.28319) * R * b]), rim: grid(120, 1, (a, b) => [Math.cos(a * 6.28319) * R, -SOIL * b, Math.sin(a * 6.28319) * R]), face: grid(60, 1, (a, b) => [a * 2 - 1, b, 0]),
    flow: ribbons(84, 19, 20), cloud: quads(900, 8), rain: quads(1500, 3, { line: true }), arrow, box: new THREE.BoxGeometry(1, 1, 1), roof: new THREE.ConeGeometry(.74, 1, 4), tree: new THREE.ConeGeometry(.5, 1, 7),
  };
  geo.roof.rotateY(Math.PI / 4); geo.box.translate(0, .5, 0); geo.roof.translate(0, .5, 0); geo.tree.translate(0, .5, 0); return geo;
}

/**
 * 放一个气旋（type: 'low'）或反气旋（'high'）。hemi：'N' | 'S'；x、z：并排时的位置；k：大小
 * h、v、wx：水平气流、垂直气流、天气各显示多少（0–1）；def：地转偏向力的作用，1 是实际情况
 */
export function vortex({ type = 'low', hemi = 'N', x = 0, z = 0, k = 1, h = 1, v = 1, wx = 1, def = 1, labels = true } = {}) {
  const { stage } = ctx, g3 = shared(), g = new THREE.Group(), keep = [], s = k * VK; let nowType = type, nowHemi = hemi, look = {};
  const V = (q) => ({ value: q });
  const u = { uT: V(0), uS: V(hemi === 'N' ? 1 : -1), uDir: V(type === 'low' ? 1 : -1), uDef: V(def), uH: V(h), uV: V(v), uCloud: V(0), uRain: V(0), uCut: V(R + .1), uDark: V(0), uSnow: V(0), uDry: V(0), uArm: V(.35), uEye: V(0), uIso: V(1), uBright: V(0), uGold: V(0), uVeil: V(1), uSea: V(0), uPuff: V(puffTexture()) };
  const mat = (o) => { const m = new THREE.ShaderMaterial({ ...o, uniforms: { ...u, ...(o.uniforms || {}) }, vertexShader: G + o.vertexShader, fragmentShader: G + o.fragmentShader }); keep.push(m); return m; };
  const put = (gm, m, order) => { const o = new THREE.Mesh(gm, m); o.frustumCulled = false; o.renderOrder = order; g.add(o); return o; };
  const END = 'gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);', CUT = 'if (p.z > uCut) discard;';

  put(g3.ground, mat({
    side: THREE.DoubleSide, vertexShader: `varying vec3 p; void main() { p = position; ${END} }`,
    fragmentShader: `varying vec3 p; void main() { ${CUT}
  vec2 c = p.xz * vec2(1.25, 1.5) + vec2(.25 * sin(p.z * 1.3), 0.), id = floor(c); float k = h2(id + 7.), a = fbm(p.xz * 2.2), b = n2(p.xz * 38.), r = length(p.xz), w = warp(p.xz);
  vec3 f = k < .3 ? vec3(.34, .55, .22) : k < .55 ? vec3(.47, .63, .26) : k < .78 ? vec3(.70, .67, .34) : vec3(.27, .46, .21); f = mix(f, vec3(.33, .52, .24), smoothstep(.45, .62, a));
  f = mix(f, vec3(.78, .62, .36) * (.85 + .3 * a), uGold * (.35 + .5 * k)); f = mix(f, vec3(.74, .62, .42) * (.8 + .4 * a), uDry * .8); f *= .86 + .22 * b;
  vec2 e = abs(fract(c) - .5); f *= 1. - .14 * smoothstep(.47, .495, max(e.x, e.y));
  float rv = p.x + .9 + .5 * sin(p.z * .9 + .5); f = mix(f, vec3(.30, .55, .74), (1. - smoothstep(.07, .10, abs(rv) + uDry * .05)));
  f = mix(f, vec3(.93, .95, .99) * (.9 + .1 * b), uSnow * smoothstep(.2, .5, a + .15));
  f = mix(f, mix(vec3(.05, .24, .44), vec3(.16, .46, .66), smoothstep(.25, .75, fbm(p.xz * vec2(3., 5.) + uT * .12))) + .16 * smoothstep(.56, .74, fbm(p.xz * vec2(4., 7.) - uT * .2)), uSea);
  f *= 1. - .40 * uDark * (1. - smoothstep(1.6, 3.4, r)); f *= 1. + .12 * uBright;
  ${RINGS.map((q, i) => `float l${i} = abs(w - ${q.toFixed(2)});`).join('')} float l = min(l0, min(l1, l2)), aa = fwidth(w) + .003;
  f = mix(f, vec3(1.), (1. - smoothstep(.062, .062 + aa, l)) * .85 * uIso); f = mix(f, vec3(.08, .13, .24), (1. - smoothstep(.030, .030 + aa, l)) * uIso);
  gl_FragColor = vec4(f * (.93 + .07 * smoothstep(R, R - .3, r)), 1.); }`,
  }), 0);
  const SO = 'float d = -p.y, a = fbm(vec2(p.x + p.z, p.y * 3.) * 2.), b = n2(vec2(p.x * 26. + p.z * 26., p.y * 40.)); vec3 c = mix(vec3(.47, .34, .24), vec3(.60, .47, .34), smoothstep(.35, .65, fract(d * 3.2 + a * .5))) * (.82 + .24 * b); c = mix(vec3(.30, .42, .18), c, smoothstep(.02, .06, d));';
  put(g3.rim, mat({ side: THREE.DoubleSide, vertexShader: `varying vec3 p; void main() { p = position; ${END} }`, fragmentShader: `varying vec3 p; void main() { ${CUT} ${SO} gl_FragColor = vec4(c * .9, 1.); }` }), 0);
  put(g3.face, mat({ side: THREE.DoubleSide, vertexShader: `varying vec3 p; void main() { float z = min(uCut, R); p = vec3(position.x * sqrt(max(0., R * R - z * z)), -${SOIL.toFixed(2)} * position.y, z); ${END} }`, fragmentShader: `varying vec3 p; void main() { ${SO} gl_FragColor = vec4(c, 1.); }` }), 0);

  // ---------- 气流 ----------
  put(g3.flow, mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 a; varying float qx, o, hh;
vec3 at(float s) { float u = uDir > 0. ? s : 1. - s, rc = ${RC}, gr = 1. - smoothstep(0., .56, u), r = u < .6 ? mix(rc, R - .15, clamp(1. - u / .54, 0., 1.)) : mix(rc, 3.3, pow(smoothstep(.68, 1.06, u), 1.3));
  r = sqrt(r * r + .06 * gr); float tn = tan(uDef * ${(DEFLECT * Math.PI / 180).toFixed(4)}), c0 = log(R / rc), tw = u < .6 ? tn * log(R / r) : tn * (c0 - .30 * log(max(r / rc, 1.)));
  float y = mix(.13 + .30 * a.z * a.z, 2.75 + .95 * a.w, smoothstep(.44, .84, u)); vec2 q = turn(r, 6.28318 * fract(a.x * 13.) + uS * tw); return vec3(q.x, y, q.y); }
void main() { float L = .085, t = fract(a.x + uT * .045), s = t + (position.x - 1.) * L, u = uDir > 0. ? s : 1. - s; vec3 b = at(s), e = at(s + .003) - at(s - .003); vec4 c = modelViewMatrix * vec4(b, 1.), v = modelViewMatrix * vec4(e, 0.); vec2 n = normalize(vec2(-v.y, v.x) + 1e-7);
  float hd = position.x > .80 ? (1. - position.x) / .20 * 2.6 : 1.; c.xy += n * position.y * .062 * hd * length(modelViewMatrix[0].xyz); qx = position.x; hh = b.y;
  o = smoothstep(0., .06, s) * smoothstep(1., .93, t) * mix(uV, uH, 1. - smoothstep(.44, .56, u)) * step(b.z, uCut + .25); gl_Position = projectionMatrix * c; }`,
    fragmentShader: 'varying float qx, o, hh; void main() { vec3 a = uDir > 0. ? mix(vec3(.95, .35, .06), vec3(1., .62, .22), qx) : mix(vec3(.06, .30, .86), vec3(.22, .60, 1.), qx); if (o < .01) discard; gl_FragColor = vec4(a, o * smoothstep(0., .5, qx)); }',
  }), 11);
  // ---------- 中心的大箭头：上升或下沉 ----------
  const big = put(g3.arrow, mat({
    transparent: true,  vertexShader: 'varying vec3 n; varying float y; void main() { n = normalize(normalMatrix * normal); y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 n; varying float y; void main() { if (uV * (1. - uEye) < .03) discard; float l = .62 + .42 * max(dot(normalize(n), normalize(vec3(-.4, .6, .7))), 0.); vec3 a = uDir > 0. ? vec3(.98, .42, .12) : vec3(.16, .50, .98); float f = fract(y * 2.2 - uT * .55); gl_FragColor = vec4(a * l * (1. + .30 * smoothstep(.0, .5, f) * smoothstep(1., .5, f)), uV * (1. - uEye) * smoothstep(0., .22, y)); }',
  }), 12);
  // ---------- 云、雨 ----------
  put(g3.cloud, mat({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 a; varying vec2 q; varying float o, l, id; void main() { float c = sqrt(fract(a.x * 7.31)), e = mix(.0, .74, uEye), rr = mix(mix(.1, 2.45, c), mix(e, 3.9, pow(c, 1.25)), uArm), arm = floor(fract(a.w * 5.) * 3.) * 2.0944;
  float an = mix(6.28318 * a.z, arm + (a.z - .5) * mix(6.2, .95, smoothstep(.7, 2.2, rr)) + 2.1 * log(R / max(rr, .3)), uArm) + uT * uS * .12 * mix(1., 1.6, uArm); vec2 w = turn(rr, mix(an, 6.28318 * a.z + uT * uS * .12, 1. - uArm)); if (uS < 0.) w = turn(rr, -(an - uT * uS * .12 * mix(1., 1.6, uArm)) + uT * uS * .12 * mix(1., 1.6, uArm));
  float th = mix(1.25, .35, smoothstep(.6, 3., rr)), y = 2.5 + a.y * th; id = floor(a.w * 3.99); q = position.xy; l = mix(.40, 1., smoothstep(0., 1., a.y)); float S = mix(.74, .40, smoothstep(.8, 3.4, rr)) * (.6 + .7 * fract(a.w * 7.)) * mix(1., 1.08, uEye);
  o = step(a.w, uCloud * 1.02) * smoothstep(0., .3, uCloud) * mix(1., .6, smoothstep(1.4, 3.6, rr)) * (w.y > uCut + .1 ? 0. : 1.); vec4 m = modelViewMatrix * vec4(w.x, y, w.y, 1.); m.xy += position.xy * S * vec2(1.25, .95) * length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec2 q; varying float o, l, id; uniform sampler2D uPuff; void main() { vec4 t = texture2D(uPuff, (q * .5 + .5 + vec2(mod(id, 2.), floor(id / 2.))) * .5); vec3 c = mix(vec3(.44, .50, .60), vec3(1.05), clamp(l * .70 + t.r * .55 - .14, 0., 1.)); c = mix(c, c * vec3(.62, .66, .74), uDark * (1. - l * .7)); gl_FragColor = vec4(c, t.a * o * mix(.46, .62, uEye) * uVeil); }',
  }), 14);
  put(g3.rain, mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 a; varying vec2 q; varying float o; void main() { float rr = mix(.1 + .5 * uEye, mix(2.2, 2.9, uArm), sqrt(a.x)); vec2 w = turn(rr, 6.28318 * a.z); float y = mix(2.65, 0., fract(a.y + uT * (.75 + .4 * a.w))); q = position.xy; o = step(fract(a.w * 97.3), uRain * (1. - smoothstep(1.2, 2.9, rr) * .75)) * (w.y > uCut + .1 ? 0. : 1.); vec4 c = modelViewMatrix * vec4(w.x, y, w.y, 1.); float k = length(modelViewMatrix[0].xyz), up = length(modelViewMatrix[1].xy) / k; c.xy += k * vec2(position.x * .015, position.y * .36 * up); gl_Position = projectionMatrix * c; }',
    fragmentShader: 'varying vec2 q; varying float o; void main() { if (o < .01) discard; gl_FragColor = vec4(.16, .46, .90, o * (1. - abs(q.x) * .6) * smoothstep(0., .35, q.y) * .85 * uVeil); }',
  }), 13);
  // ---------- 房子和树 ----------
  const solid = mat({
    vertexShader: 'varying vec3 n, c, p; void main() { vec4 w = instanceMatrix * vec4(position, 1.); p = w.xyz; n = normalize(mat3(instanceMatrix) * normal); c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying vec3 n, c, p; void main() { ${CUT} if (uSea > .35) discard; vec3 m = normalize(n); float l = .60 + .42 * max(dot(m, normalize(vec3(-.45, .75, .5))), 0.); vec3 k = c * l * (1. - .34 * uDark * (1. - smoothstep(1.6, 3.4, length(p.xz)))); if (c.g > c.r) k = mix(k, vec3(.86, .50, .14) * l, uGold * .85); k = mix(k, vec3(.94, .96, 1.), uSnow * smoothstep(.2, .7, m.y)); gl_FragColor = vec4(k, 1.); }`,
  });
  const inst = (gm, list, f) => { const m = new THREE.InstancedMesh(gm, solid, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(); list.forEach((q, i) => { const r = f(q); P.set(...r.p); S.set(...r.s); Q.setFromEuler(E.set(0, r.a || 0, 0)); m.setMatrixAt(i, M.compose(P, Q, S)); m.setColorAt(i, stage.color(r.c)); }); m.frustumCulled = false; m.renderOrder = 1; g.add(m); keep.push(m); };
  inst(g3.box, town.house, ([a, z, w, hh, d, r]) => ({ p: [a, 0, z], s: [w, hh, d], a: r, c: '#f3ece0' })); inst(g3.roof, town.house, ([a, z, w, hh, d, r, i]) => ({ p: [a, hh, z], s: [w * 1.12, .08, d * 1.15], a: r, c: ['#c8553d', '#a94a3a', '#8f5a4a'][i] }));
  inst(g3.tree, town.tree, ([a, z, q]) => ({ p: [a, 0, z], s: [q * .72, q, q * .72], c: ['#2f6b34', '#3d7c3a', '#25582d'][Math.round(Math.abs(a * 7 + z * 5)) % 3] }));

  g.scale.setScalar(s); g.position.set(x, 0, z); stage.add(g);
  stage.tick((dt) => { u.uT.value += dt; }); stage.own({ remove() { keep.forEach((m) => m.dispose()); } });
  const NUM = { h: 'uH', v: 'uV', def: 'uDef', cloud: 'uCloud', rain: 'uRain', cut: 'uCut', dark: 'uDark', snow: 'uSnow', dry: 'uDry', arm: 'uArm', eye: 'uEye', iso: 'uIso', bright: 'uBright', gold: 'uGold', veil: 'uVeil', sea: 'uSea' }, last = new THREE.Vector3();
  const at = (a, y, b, q = last) => q.set(a * s + x, y * s, b * s + z), name = `vortex${x},${z}`;
  const num = (n) => o.nums || RINGS.map((q, i) => (n === 'low' ? 1000 + i * 5 : 1030 - i * 5)), tags = [];
  if (labels) {
    RINGS.forEach((q, i) => tags.push(stage.label({ text: '', cls: 'iso', place: true, at: (w) => { const a = -.62; return at(q * .955 * Math.cos(a), .02, -q * .955 * Math.sin(a), w); } })));
    tags.push(stage.label({ text: '', cls: 'hl', at: (w) => at(0, .02, 0, w) }));
  }
  const o = {
    /** 等压线数值：null 用平常的数值；三个 null 表示不写 */ nums: null,
    group: g, u, at, tags, get type() { return nowType; }, get hemi() { return nowHemi; },
    /** 渐变：h、v、wx、def、cut、look 里的各项 */
    to(q, dur = 1, opt = {}) { const L = Object.keys(q).filter((n) => NUM[n]).map((n) => [u[NUM[n]], u[NUM[n]].value, q[n]]); stage.tween(opt.key || name, dur, (t) => L.forEach(([a, b, c]) => { a.value = b + (c - b) * t; }), { done: opt.done }); return o; },
    /** 天气：low 有云雨，high 晴朗。extra：例子里的样子 */
    weather(w, dur = 1.2, extra = look) { look = extra; const l = nowType === 'low'; return o.to({ cloud: l ? w : 0, rain: l ? w * .9 : 0, dark: l ? w * .9 : 0, bright: l ? 0 : w, arm: .35, eye: 0, snow: 0, dry: 0, gold: 0, sea: 0, ...(w ? extra : {}) }, dur, { key: name + 'w' }); },
    set(t, e = nowHemi) { // 换类型或半球：气流先淡出再换方向
      const same = t === nowType && e === nowHemi; nowType = t; nowHemi = e; const a = [u.uH.value, u.uV.value]; if (!same) { u.uDir.value = t === 'low' ? 1 : -1; u.uS.value = e === 'N' ? 1 : -1; u.uT.value += 3.7; u.uH.value = u.uV.value = 0; o.to({ h: a[0], v: a[1] }, .7, { key: name + 'f' }); }
      big.scale.set(1, t === 'low' ? 2.0 : -2.2, 1); big.position.y = t === 'low' ? .42 : 2.95; big.material.side = t === 'low' ? THREE.FrontSide : THREE.BackSide;
      if (labels) { num(t).forEach((n, i) => { tags[i].set(n === null ? '' : String(n)); tags[i].show(n !== null); }); tags[3].set(t === 'low' ? '低' : '高'); tags[3].color_(t === 'low' ? '#e0453a' : '#2f7fe0'); } return o;
    },
  };
  o.set(type, hemi); o.weather(wx, 0); return o;
}
/** 三种看法 */
export const VIEWS = { d3: { lat: 23, lon: -90, roll: 0, fit: 1.10, offX: 0, offY: 4.5 }, top: { lat: 89.9, lon: -90, roll: 0, fit: 1.0, offX: 0, offY: 0 }, cut: { lat: 7, lon: -90, roll: 0, fit: 1.24, offX: 0, offY: 12 } };
export function vrig({ wide = 1.32, y = .24 } = {}) { const { rig } = ctx.stage; Object.assign(rig, { wide, latMin: 4, latMax: 89.9, min: .6, max: 2.4 }); rig.target.set(0, y, 0); }
