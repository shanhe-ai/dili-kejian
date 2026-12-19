// 田野：冬小麦和夏玉米一年两熟，一株株实例化，按节气生长、成熟、收割。
// 时间轴 pos：从立春数起的节气位置（0–24）。生育期依据见 assets/SOURCES.md（黄淮冬麦区南片小麦技术模式图、夏玉米播收期）。
import { THREE } from '../../shared/globe/stage.js';
import { declination, wrapLon } from '../../shared/globe/geo.js';
import { ctx, S } from './common.js';
import { posOf } from './terms.js';
import { enterLand, dress, relight, trees, sunVec, mat, U, LIGHT, NOISE, rng, mix, smooth, clamp } from './land.js';

/** 折线内插：keys 为 [[位置, 值], …] */
const key = (keys, p) => { if (p <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i], t = (p - a) / (b - a || 1); return Array.isArray(x) ? x.map((v, k) => mix(v, y[k], t)) : mix(x, y, t); } return keys[keys.length - 1][1]; };
const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// ---------- 作物的阶段（田野的文字和平面图的农事历都用这张表） ----------
export const WHEAT = [['播种', 15.6, 16.6], ['出苗、分蘖', 16.6, 21], ['越冬', 21, 24.6], ['返青、起身', .6, 3.1], ['拔节', 3.1, 4.7], ['抽穗、开花', 4.7, 5.7], ['灌浆', 5.7, 7.5], ['成熟收割', 7.5, 8.5]];
export const CORN = [['播种', 8.3, 9], ['幼苗', 9, 10.5], ['拔节、孕穗', 10.5, 12], ['抽雄、开花', 12, 13], ['灌浆', 13, 14.8], ['成熟收割', 14.8, 15.6]];
/** 田里现在是什么 */
export function stageAt(p) {
  for (const [list, name] of [[WHEAT, '冬小麦'], [CORN, '夏玉米']]) for (const [s, a, b] of list) if ((p >= a && p < b) || (b > 24 && p < b - 24)) return { crop: name, stage: s };
  return { crop: '冬小麦', stage: '播种' };
}
const W_H = [[0, .12], [1, .14], [2, .18], [3, .26], [4, .48], [5, .74], [6, .84], [9, .84]], W_H2 = [[16.45, 0], [17, .06], [18, .11], [19, .14], [21, .13], [24, .12]];
const W_C = [[0, '#6f7d3f'], [1, '#6a8a36'], [2, '#4f8a2b'], [4, '#47862a'], [6, '#5d8f35'], [7, '#98a544'], [7.6, '#d0ab4c'], [8, '#dcae4a'], [9, '#d8b25c']].map(([a, c]) => [a, hex(c)]), W_C2 = [[16, '#7fb03c'], [18, '#5d9533'], [21, '#607f38'], [24, '#6f7d3f']].map(([a, c]) => [a, hex(c)]);
const C_H = [[8.85, 0], [9, .07], [10, .5], [11, 1.4], [12, 2.15], [13, 2.35], [16, 2.35]], C_C = [[9, '#6fa53a'], [11, '#3f8a2c'], [13, '#3d7f2b'], [14, '#5f8a33'], [14.7, '#a09442'], [15, '#b99a50'], [16, '#b99a55']].map(([a, c]) => [a, hex(c)]);
/** 某个时刻的作物状态 */
export function crop(p) {
  const wheatOn = p < 10 || p > 16.4, early = p < 10;
  return {
    wh: wheatOn ? key(early ? W_H : W_H2, p) : 0, wc: key(early ? W_C : W_C2, p), ear: early ? smooth(4.6, 5.3, p) : 0, droop: early ? smooth(6.6, 8, p) : 0,
    cut: early ? clamp((p - 8.1) / .45) : 0, stub: early && p > 8.1 ? mix(.13, 0, smooth(9, 10, p)) : 0, dense: early ? 1 : smooth(16.4, 18.4, p) * .6 + .4,
    ch: p > 8.85 && p < 16 ? key(C_H, p) : 0, cc: key(C_C, p), tassel: p < 16 ? smooth(11.5, 12.3, p) : 0, cob: p < 16 ? smooth(12.4, 13.6, p) : 0, ccut: p < 16 ? clamp((p - 15.15) / .4) : 0,
    till: p > 10 ? smooth(15.5, 15.75, p) * (1 - smooth(16.9, 18.5, p) * .6) : 0,
  };
}

// 田块范围（米）：X 南北，Z 东西；镜头在东边
const X0 = -15, X1 = 13, Z0 = -17, Z1 = 5.6;
const ribbon = (out, pts, kind, id, R) => { // pts：[[x, y, z, 半宽]]，画成一条带子
  const a = R() * 6.283, ux = Math.cos(a), uz = Math.sin(a), k = out.p.length / 3;
  pts.forEach((q, i) => { for (const s of [-1, 1]) { out.p.push(q[0] + ux * q[3] * s, q[1], q[2] + uz * q[3] * s); out.k.push(kind, i / (pts.length - 1), id, s); } });
  for (let i = 0; i < pts.length - 1; i++) { const m = k + i * 2; out.i.push(m, m + 1, m + 3, m, m + 3, m + 2); }
};
const geo = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(o.k, 4)); g.setIndex(o.i); return g; };
/** 一丛小麦，高度归一成 1。kind：0 茎，1 叶，2 穗，3 芒 */
function wheatGeo(seed, n = 5, lite = false) {
  const R = rng(seed), o = { p: [], k: [], i: [] };
  for (let s = 0; s < n; s++) {
    const x = (R() - .5) * .16, z = (R() - .5) * .24, a = R() * 6.28, l = .05 + R() * .09, hh = .86 + R() * .16, id = R(), tx = x + Math.cos(a) * l, tz = z + Math.sin(a) * l;
    const wd = lite ? 1.6 : 1.15; ribbon(o, [[x, 0, z, .0055 * wd], [tx, hh * .9, tz, .0042 * wd]], 0, id, R);
    for (let j = 0; j < (lite ? 1 : 2); j++) { const b = R() * 6.28, y = hh * (.12 + (lite ? .2 : j * .34) + R() * .12), L = .13 + R() * .1, cx = Math.cos(b), cz = Math.sin(b), f = y / hh, bx = x + (tx - x) * f, bz = z + (tz - z) * f; ribbon(o, [[bx, y, bz, .009 * wd], [bx + cx * L * .5, y + .26, bz + cz * L * .5, .011 * wd], [bx + cx * L * 1.15, y + .24, bz + cz * L * 1.15, .001]], 1, id, R); }
    const e = [tx + Math.cos(a) * .012, hh * .9, tz + Math.sin(a) * .012]; ribbon(o, lite ? [[e[0], e[1], e[2], .013], [e[0] + Math.cos(a) * .026, e[1] + .15, e[2] + Math.sin(a) * .026, .012]] : [[e[0], e[1], e[2], .006], [e[0] + Math.cos(a) * .012, e[1] + .06, e[2] + Math.sin(a) * .012, .0125], [e[0] + Math.cos(a) * .026, e[1] + .13, e[2] + Math.sin(a) * .026, .004]], 2, id, R);
    if (!lite) ribbon(o, [[e[0], e[1] + .05, e[2], .004], [e[0] + Math.cos(a) * .03, e[1] + .21, e[2] + Math.sin(a) * .03, .020]], 3, id, R);
  }
  return geo(o);
}
/** 一棵玉米，高度归一成 1（横向按 2.3 米高的植株给） */
function cornGeo(seed) {
  const R = rng(seed), o = { p: [], k: [], i: [] }, a0 = R() * 3.14;
  ribbon(o, [[0, 0, 0, .020], [0, .5, 0, .016], [.004, .9, 0, .007]], 0, .5, () => .1); ribbon(o, [[0, 0, 0, .020], [0, .5, 0, .016], [.004, .9, 0, .007]], 0, .5, () => .35);
  for (let j = 0; j < 11; j++) {
    const y = .10 + j * .073, a = a0 + (j % 2) * Math.PI + (R() - .5) * .7, L = (.46 + .34 * Math.sin((j + 1.5) / 12.5 * Math.PI)) * (.9 + R() * .2), c = Math.cos(a), s = Math.sin(a), w = .030 + .016 * Math.sin((j + 1) / 12 * Math.PI), k = o.p.length / 3, N = 5, px = -s, pz = c;
    for (let i = 0; i <= N; i++) { const t = i / N, r = L * t * (1 - .12 * t), yy = y + .17 * t - .27 * t * t * (1 + (j < 5 ? .3 : 0)), ww = w * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + t * .84)), .7) * (t > .98 ? .05 : 1); for (const q of [-1, 1]) { o.p.push(c * r + px * ww * q, yy + Math.abs(q) * .012 * (1 - t), s * r + pz * ww * q); o.k.push(1, t, j / 11, q); } }
    for (let i = 0; i < N; i++) { const m = k + i * 2; o.i.push(m, m + 1, m + 3, m, m + 3, m + 2); }
  }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = i ? .075 : .0; ribbon(o, [[.004, .88, 0, .004], [.004 + Math.cos(a) * r * .6, .97, Math.sin(a) * r * .6, .0075], [.004 + Math.cos(a) * r, 1.02 + (i ? 0 : .03), Math.sin(a) * r, .003]], 2, i / 7, R); }
  for (const d of [.0, 1.57]) ribbon(o, [[Math.cos(a0) * .025, .42, Math.sin(a0) * .025, .010], [Math.cos(a0) * .055, .48, Math.sin(a0) * .055, .032], [Math.cos(a0) * .075, .535, Math.sin(a0) * .075, .024], [Math.cos(a0) * .085, .565, Math.sin(a0) * .085, .006]], 3, .5, () => d / 6.28);
  return geo(o);
}

const shuffled = (a, R) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
let M = null, thin = 1; // thin：画出的株数比例，画面慢时自动降低
function model() {
  const g = new THREE.Group(), R = rng(97), u = {
    uWH: { value: .1 }, uWC: { value: new THREE.Color() }, uEar: { value: 0 }, uDroop: { value: 0 }, uCut: { value: 0 }, uStub: { value: 0 }, uDense: { value: 1 },
    uCH: { value: 0 }, uCC: { value: new THREE.Color() }, uTas: { value: 0 }, uCob: { value: 0 }, uCCut: { value: 0 }, uTill: { value: 0 }, uMean: { value: new THREE.Color() }, uFull: { value: 0 }, uTall: { value: 0 }, uWide: { value: 1 },
  };
  const EDGE = `float front(float x, float z, float c){ return step(${X0.toFixed(1)} - 1.5 + ${(X1 - X0 + 3).toFixed(1)} * c, x + z * .06); }`; // 收割从南往北推进
  const vs = 'varying vec3 n, p; void main(){ n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 72), mat({ uniforms: u, vertexShader: vs, fragmentShader: `precision highp float; varying vec3 n, p; uniform vec3 uGrassA, uGrassB, uMean, uWC; uniform float uFull, uTill, uStub, uCut, uTall, uCH;${NOISE}${LIGHT}${EDGE}
float box(vec2 q, vec4 b){ vec2 d = max(b.xy - q, q - b.zw); return max(d.x, d.y); }
void main() {
  float d = length(p - cameraPosition), a = fbm(p.xz * .4), b = fbm(p.xz * 2.7), e = n2(p.xz * 26.) * exp(-d * .05);
  vec3 gr = mix(uGrassA, uGrassB, a * .9 + .15) * (.72 + b * .42 + (e - .4) * .3);
  float f = box(p.xz, vec4(${X0.toFixed(1)}, ${Z0.toFixed(1)}, ${X1.toFixed(1)}, 40.)), inn = smoothstep(.12, -.12, f + (b - .5) * .3);
  float row = cos(p.x * 6.28318 / .44), k = exp(-d * .07);
  vec3 soil = mix(vec3(.40, .29, .19), vec3(.56, .43, .29), b * .7 + a * .3) * (.74 + .3 * n2(p.xz * 15.) + .22 * e); soil = mix(soil, vec3(.36, .25, .16) * (.8 + .5 * b), uTill * .75); soil *= 1. + row * .20 * k * (.5 + uTill);
  soil = mix(soil, uMean * .5, uFull * .75);
  float done = 1. - front(p.x, p.z, uCut); soil = mix(soil, vec3(.80, .68, .42) * (.7 + .5 * n2(vec2(p.x * 34., p.z * 5.))), clamp(uStub * 7., 0., 1.) * done * .72);
  vec3 c = mix(gr, soil, inn);
  // 远处的田：只用颜色表现，每块地之间留田埂
  vec2 q = vec2(p.x + 3., -p.z - 20.) / vec2(21., 15.), cell = floor(q); float away = step(0., q.y) * step(q.y, 3.2), gap = min(min(fract(q.x), 1. - fract(q.x)) * 21., min(fract(q.y), 1. - fract(q.y)) * 15.);
  vec3 far = mix(vec3(.50, .38, .25), uMean, uFull) * (.80 + .26 * h2(cell + 3.) + .24 * (n2(vec2(p.x * 3.2, p.z * .5)) - .5) * exp(-d * .012)); c = mix(c, far, away * smoothstep(.25, .9, gap));
  c = mix(c, vec3(.92, .94, .98) * (.9 + .12 * b), smoothstep(.22, .5, a * .55 + b * .5 + uSnow * .55 - .2) * smoothstep(0., .55, uSnow) * .95);
  gl_FragColor = vec4(air(shade(c, vec3(0., 1., 0.), 1.), d), 1.);
}` })); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -15; g.add(ground);

  const all = [], inst = (geoms, vert, frag, list0) => {
    const spots = shuffled(list0, R); // 打乱次序，减少株数时才会均匀变稀
    const m = mat({ uniforms: u, side: THREE.DoubleSide, vertexShader: vert, fragmentShader: frag }), o = new THREE.Object3D(), grp = new THREE.Group();
    geoms.forEach((ge, j) => {
      const list = spots.filter((_, i) => i % geoms.length === j), im = new THREE.InstancedMesh(ge, m, list.length), rnd = new Float32Array(list.length);
      list.forEach((s, i) => { o.position.set(s[0], 0, s[1]); o.rotation.y = R() * 6.283; o.scale.set(s[2], s[3], s[2]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); rnd[i] = R(); });
      ge.setAttribute('aR', new THREE.InstancedBufferAttribute(rnd, 1)); im.frustumCulled = false; all.push([im, list.length]); grp.add(im);
    }); g.add(grp); return grp;
  };
  // 小麦：行距 0.22 米；越远越疏、每丛越大
  const ws = []; for (let z = Z1, s; z > Z0; z -= .19 * s) { s = z > -1 ? 1 : mix(1, 1.9, (-1 - z) / (-1 - Z0)); const dx = s < 1.3 ? .22 : .44; for (let x = X0 + .2; x < X1 - .1; x += dx) ws.push([x + (R() - .5) * .07, z + (R() - .5) * .14, s * (dx > .3 ? 1.35 : 1), .93 + R() * .14]); }
  const WIND = 'float gust = sin(uTime * 1.1 + c0.x * .55 + c0.z * .35) * .6 + sin(uTime * 2.3 + c0.x * 1.3 - c0.z * .8) * .3 + sin(uTime * 4.7 + aR * 6.28) * .12;';
  const near = ws.filter((q) => q[1] > .6), away = ws.filter((q) => q[1] <= .6), wheat = new THREE.Group(); g.add(wheat);
  for (const [gs, list] of [[[wheatGeo(11), wheatGeo(37), wheatGeo(83)], near], [[wheatGeo(19, 5, true), wheatGeo(53, 5, true)], away]]) wheat.add(inst(gs, `attribute vec4 k; attribute float aR; uniform float uWide, uWH, uEar, uDroop, uCut, uStub, uDense, uTime; varying vec3 p; varying vec4 vk; varying float vy, vr;${EDGE}
void main() {
  vec4 c0 = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float up = front(c0.x, c0.z, uCut), H = mix(uStub, uWH, up), y = position.y, on = step(aR, uDense);
  vec3 q = position; float sm = smoothstep(.02, .5, uWH); q.xz *= mix(.8, 1., sm) * uWide;
  if (k.x > 1.5) { on *= uEar * up; float t = clamp((y - .78) / .3, 0., 1.); q.xz += normalize(position.xz + vec2(.001)) * uDroop * t * t * .16; q.y = mix(.80, y, uEar) - uDroop * t * t * .17; }
  if (k.x > .5 && k.x < 1.5) on *= up;
  q.y *= H; ${WIND} float b = smoothstep(.1, 1., y) * H; q *= on; vec4 w = modelMatrix * instanceMatrix * vec4(q, 1.); w.x += gust * b * .085; w.z += gust * b * .035;
  p = w.xyz; vk = k; vy = y; vr = mix(aR, k.z, .5); gl_Position = projectionMatrix * viewMatrix * w; if (H * on < .004) gl_Position = vec4(2., 2., 2., 1.);
}`, `precision highp float; varying vec3 p; varying vec4 vk; varying float vy, vr; uniform vec3 uWC; uniform float uDroop, uCut, uWH;${NOISE}${LIGHT}${EDGE}
void main() {
  vec3 c = uWC * (.82 + .36 * vr); if (vk.x > 1.5) c = mix(uWC * 1.12, vec3(.93, .74, .36), uDroop * .7) * (vk.x > 2.5 ? 1.12 : .84 + .3 * step(.5, fract(vk.y * 5.)));
  if (front(p.x, p.z, uCut) < .5) c = vec3(.84, .70, .42) * (.8 + .3 * vr); if (vk.x > 2.5 && fract(vk.w * 2.5 + .5) > .34) discard;
  float ao = mix(.34, 1., smoothstep(0., .85, vy)); ao = mix(1., ao, smoothstep(.1, .4, uWH)); c = mix(c, vec3(.92, .95, .99), smoothstep(.1, .6, uSnow) * step(.16, fract(vr * 7.3)) * mix(.5, .95, smoothstep(.1, .6, vy)));
  float back = pow(max(dot(normalize(p - cameraPosition), uSun), 0.), 3.) * .35; gl_FragColor = vec4(air(shade(c, normalize(vec3(uSun.x * .4, 1., uSun.z * .4)), .95) * ao + c * uLit * back * vy, length(p - cameraPosition)), 1.);
}`, list));
  // 玉米：行距 0.66 米，株距约 0.3 米
  const cs = []; for (let x = X0 + .4; x < X1 - .2; x += .66) for (let z = Z1 - .4; z > Z0; z -= z > -6 ? .34 : .5) cs.push([x + (R() - .5) * .06, z + (R() - .5) * .08, .93 + R() * .16, .9 + R() * .18]);
  const corn = inst([cornGeo(5), cornGeo(29), cornGeo(61)], `attribute vec4 k; attribute float aR; uniform float uCH, uTas, uCob, uCCut, uTime; varying vec3 p, n; varying vec4 vk; varying float vy, vr;${EDGE}
void main() {
  vec4 c0 = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float up = front(c0.x, c0.z, uCCut), s = uCH / 2.35, H = mix(min(uCH, .16), uCH, up); vec3 q = position; float w0 = pow(s, .62);
  q.xz *= w0 * mix(.4, 1., up); q.y *= H; if (k.x > 1.5 && k.x < 2.5) q = mix(vec3(0., .86 * H, 0.), q, uTas * up); if (k.x > 2.5) q *= uCob * up; if (k.x > .5 && k.x < 1.5) q *= mix(0., 1., max(up, step(k.z, -.1)));
  ${WIND} float b = pow(position.y, 1.6) * H; vec4 w = modelMatrix * instanceMatrix * vec4(q, 1.); w.x += gust * b * .05; w.z += gust * b * .02; p = w.xyz; vk = k; vy = position.y; vr = aR; n = mat3(modelMatrix * instanceMatrix) * normalize(vec3(-position.x, .55, -position.z)); n.y = abs(n.y);
  gl_Position = projectionMatrix * viewMatrix * w; if (uCH < .01) gl_Position = vec4(2., 2., 2., 1.);
}`, `precision highp float; varying vec3 p, n; varying vec4 vk; varying float vy, vr; uniform vec3 uCC; uniform float uCH;${LIGHT}
void main() {
  vec3 c = uCC * (.80 + .34 * vr); if (vk.x > .5 && vk.x < 1.5) c = mix(c * 1.5, c, smoothstep(.0, .16, abs(vk.w))) * (.88 + .22 * vk.y); if (vk.x > 1.5 && vk.x < 2.5) c = vec3(.80, .66, .36); if (vk.x > 2.5) c = mix(uCC * 1.35, vec3(.62, .30, .16), smoothstep(.72, .98, vk.y)); if (vk.x < .5) c *= .9;
  float ao = mix(mix(.95, .30, smoothstep(.4, 1.6, uCH)), 1., smoothstep(.15, .85, vy)); vec3 m = normalize(n); float t = max(dot(-m, uSun), 0.) * .4;
  gl_FragColor = vec4(air(shade(c, m, 1.) * ao + c * uLit * t * ao, length(p - cameraPosition)), 1.);
}`, cs);
  const T = []; for (let i = 0; i < 13; i++) T.push([-46 + i * 7.4 + (R() - .5) * 3, -36 - R() * 10, 1.1 + R() * .5, i % 3, i % 5 === 1 ? 1 : 0]); g.add(trees(T.concat([[-17.5, -14, 1.15, 0, 1], [15.5, -11, 1.1, 2]])));
  M = { g, u, wheat, corn, all }; setThin(1);
}

export const FIELD = { lat: 9, lon: -72, fit: .25, offX: 8, offY: 22 };
/** 只画一部分植株，每丛相应放宽 */
function setThin(v) { thin = v; M.all.forEach(([im, n]) => { im.count = Math.max(1, Math.round(n * v)); }); M.u.uWide.value = Math.pow(v, -.4); }
/** 把田野放进画面。每帧按 S.lambda 更新 */
export function field({ view = FIELD, bottom = 0 } = {}) {
  const { stage } = ctx; if (!M) model();
  stage.setInset({ bottom: 10.8 + bottom }); stage.own({ remove() { stage.setInset({}); } }); enterLand(); stage.add(M.g);
  Object.assign(stage.rig, { latMin: 7, latMax: 50, min: .2, max: .6, wide: 1.15 }); stage.rig.target.set(0, .5, 0); stage.home(view, 0);
  let n = 0, sum = 0; stage.tick((dt) => { if (dt > .5) return; n++; sum += dt; if (sum < 2) return; if (sum / n > .042 && thin > .35) setThin(Math.max(.35, thin * .72)); n = sum = 0; }); // 低于每秒 24 帧就减少株数
  const lonGuard = () => { const r = stage.rig; const l = wrapLon(r.lon); r.lon += clamp(l, -135, -40) - l; }, o = {};
  const set = (m, a) => m.value.setRGB(a[0], a[1], a[2]);
  stage.onFrame(() => {
    lonGuard(); const p = posOf(S.lambda), c = crop(p), { u } = M, v = sunVec(35, declination(S.lambda), -38); U.uSun.value.set(...v); U.uAlt.value = 45; dress(p); relight();
    u.uWH.value = c.wh; set(u.uWC, c.wc); u.uEar.value = c.ear; u.uDroop.value = c.droop; u.uCut.value = c.cut; u.uStub.value = c.stub; u.uDense.value = c.dense; u.uCH.value = c.ch; set(u.uCC, c.cc); u.uTas.value = c.tassel; u.uCob.value = c.cob; u.uCCut.value = c.ccut; u.uTill.value = c.till;
    const wf = c.wh > 0 ? smooth(0, .3, c.wh) * .5 * c.dense + smooth(.1, .5, c.wh) * .5 : 0, wl = wf * (1 - c.cut), cf = smooth(.1, 1.6, c.ch) * (1 - c.ccut), straw = c.stub * 5 * c.cut, sum = wl + cf + straw || 1;
    set(u.uMean, [0, 1, 2].map((i) => (c.wc[i] * wl * (1 - c.ear * .0) + c.cc[i] * .85 * cf + [.80, .68, .42][i] * straw) / sum)); u.uFull.value = clamp(wl + cf + straw);
    M.wheat.visible = (c.wh > 0 && c.cut < 1) || c.stub > 0; M.corn.visible = c.ch > 0; if (o.onMove && o.l !== S.lambda) { o.l = S.lambda; o.onMove(S.lambda); }
  });
  return o;
}
