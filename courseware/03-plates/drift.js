// 大陆漂移：把今天的陆地切成 150 块，每块按公开的板块重建模型转到过去的位置。
// 位置数据 assets/drift.bin：每块每 500 万年一个四元数，0–2 亿年前，来自 Müller 等（2019），由 tools/prepare.py 生成。
import { THREE, GEO_GLSL, geoUniforms } from '../../shared/globe/stage.js';
import { llToVec, vecToLl } from '../../shared/globe/geo.js';
import driftUrl from './assets/drift.bin';
import cellsUrl from './assets/cells.bin';
import META from './assets/drift.json';
import { ctx, CONT, SKIN_HEAD, skin, bytes } from './common.js';
import { tex } from './maps.js';

const N = META.groups, K = META.times.length, STEP = META.times[1]; let Q = null, cells = null, job = null;
export const loadDrift = () => (job = job || Promise.all([bytes(driftUrl).then((b) => { Q = new Float32Array(b); }), bytes(cellsUrl).then((b) => { cells = new Uint8Array(b); })]));
export const MAX_AGE = META.times[K - 1];
/** 某块在某个年代（百万年前）的旋转，写进 out[o…] */
function quatAt(g, age, out, o) {
  const x = Math.min(K - 1, Math.max(0, age / STEP)), i = Math.min(K - 2, Math.floor(x)), f = x - i, a = (g * K + i) * 4; let n = 0;
  for (let k = 0; k < 4; k++) { const v = Q[a + k] * (1 - f) + Q[a + 4 + k] * f; out[o + k] = v; n += v * v; }
  n = 1 / Math.sqrt(n); for (let k = 0; k < 4; k++) out[o + k] *= n;
}
export function rotate(q, v) {
  const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
}
export const groupQuat = (g, age) => { const o = [0, 0, 0, 1]; quatAt(g - 1, age, o, 0); return o; };
/** 各大洲里面积最大的那一块，用来挂标注：编号从 1 起 */
export const MAIN = { 亚洲: 7, 华北: 12, 欧洲: 7, 非洲: 4, 北美洲: 1, 南美洲: 2, 大洋洲: 5, 南极洲: 3, 印度: 9 };
export const groupsOf = (cont) => META.cont.map((c, i) => (cont.includes(c) ? i + 1 : 0)).filter(Boolean);

let geometry = null;
function build() {
  if (geometry) return geometry; const n = cells.length / 3, S = 1.5, ll = new Float32Array(n * 8), cen = new Float32Array(n * 8), id = new Float32Array(n * 4), idx = new Uint32Array(n * 6);
  for (let c = 0; c < n; c++) {
    const lo = -180 + cells[n + c] * S, la = 90 - cells[2 * n + c] * S;
    for (let k = 0; k < 4; k++) { const i = c * 4 + k; ll[i * 2] = la - (k > 1 ? S : 0); ll[i * 2 + 1] = lo + (k % 2 ? S : 0); cen[i * 2] = la - S / 2; cen[i * 2 + 1] = lo + S / 2; id[i] = cells[c]; }
    idx.set([c * 4, c * 4 + 2, c * 4 + 1, c * 4 + 1, c * 4 + 2, c * 4 + 3], c * 6);
  }
  const g = geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('aLL', new THREE.BufferAttribute(ll, 2)); g.setAttribute('aCen', new THREE.BufferAttribute(cen, 2)); g.setAttribute('aId', new THREE.BufferAttribute(id, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/** 漂移的大陆。tint：大洲颜色的浓度；返回 { age(百万年), quat, where(块, 纬度, 经度) } */
export function continents({ tint = .34, groups = null, shelf = 1 } = {}) {
  const { stage } = ctx, globe = stage.globe, quats = Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 1)), on = new Float32Array(N).fill(1), flat = new Float32Array(N * 4);
  if (groups) { on.fill(0); groups.forEach((g) => { on[g - 1] = 1; }); }
  const u = { ...geoUniforms(globe), uAlpha: { value: 1 }, uQ: { value: quats }, uOn: { value: on }, uCoast: { value: tex.coast }, uIds: { value: tex.ids }, uDay: globe.u.uDay, uPal: { value: Array.from({ length: 8 }, (_, i) => stage.color(CONT[i] ? CONT[i].c : '#8fa6bd')) }, uTint: { value: tint }, uShelf: { value: shelf } };
  const m = new THREE.Mesh(build(), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, side: THREE.DoubleSide, defines: { NG: N },
    vertexShader: `${GEO_GLSL}
attribute vec2 aLL, aCen; attribute float aId; uniform vec4 uQ[NG]; uniform float uOn[NG];
varying vec2 vLL; varying vec3 vGeoN, vWorld, vWN; varying float vId, vPole, vEdge;
vec3 v3(vec2 a) { float c = cos(radians(a.x)), l = radians(a.y); return vec3(c * cos(l), sin(radians(a.x)), -c * sin(l)); }
vec3 turn(vec4 q, vec3 v) { vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
vec2 ll(vec3 v) { return degrees(vec2(atan(v.y, length(v.xz)), atan(-v.z, v.x))); }
void main() {
  int g = int(aId) - 1; vec4 q = uQ[g]; vec3 p = turn(q, v3(aLL)); vec2 a = ll(p), c = ll(turn(q, v3(aCen)));
  float mid = geoWrap(c.y - degrees(uLon0)), lon = mid + geoWrap(a.y - c.y);       // 同一格的四个角不会分到地图两边
  vec3 P = vec3(a.x, lon, 1.0035 + aId * 1e-6); vec4 w = modelMatrix * vec4(geoLocalA(P), 1.);
  vLL = radians(aLL.yx); vGeoN = p; vWorld = w.xyz; vWN = mat3(modelMatrix) * geoNormal(vec3(a.x, lon + degrees(uLon0), 1.)); vId = aId; vPole = abs(c.x); vEdge = abs(lon);
  gl_Position = uOn[g] < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: SKIN_HEAD + `
uniform sampler2D uIds, uDay; uniform vec3 uPal[8]; uniform float uTint, uShelf; varying float vId, vPole, vEdge;
void main() {
  vec2 uv = geoUv(); vec3 k = texture2D(uIds, uv).rgb; if (abs(k.b * 255. - vId) > .5 || (uUnfold > .01 && (vPole > 88.2 || vEdge > 180.))) discard;
  float l = land(uv); vec3 day = pow(tex(uDay, uv).rgb, vec3(.82)) * 1.1; float lum = dot(day, vec3(.3, .55, .15)); int c = int(k.r * 255. + .5);
  vec3 col = mix(vec3(.36, .62, .82), mix(day * 1.12, uPal[c] * (.62 + .85 * lum), uTint), l); float a = mix(.5 * uShelf, 1., l) * uAlpha;
  if (a < .01) discard; gl_FragColor = vec4(ball(col), a);
}`,
  }));
  m.frustumCulled = false; m.renderOrder = 2; stage.add(m, globe.root); stage.own({ remove: () => m.material.dispose() });
  const o = {
    mesh: m, u, now: 0,
    age(t) { o.now = t; for (let g = 0; g < N; g++) quatAt(g, t, flat, g * 4); for (let g = 0; g < N; g++) quats[g].fromArray(flat, g * 4); stage.touch(); return o; },
    /** 指定某几块的旋转 */
    pose(list, q) { list.forEach((g) => quats[g - 1].set(q[0], q[1], q[2], q[3])); stage.touch(); },
    where(g, lat, lon) { const q = quats[g - 1]; return vecToLl(rotate([q.x, q.y, q.z, q.w], llToVec(lat, lon))); },
    fade(v, dur = .8) { const a = u.uAlpha.value; stage.tween('cont', dur, (t) => { u.uAlpha.value = a + (v - a) * t; m.visible = u.uAlpha.value > .01; }); },
  };
  return o;
}
/** 古海洋：只有一种底色，不画没有依据的海底地形 */
export const plainSea = (c = '#17507f') => skin(/* glsl */`uniform vec3 uC; void main() { gl_FragColor = vec4(ball(uC), uAlpha); }`, { uC: { value: ctx.stage.color(c) }, uCoast: { value: tex.coast } });
/** 挂在某块大陆上的名字，跟着漂 */
export function rider(land, g, lat, lon, text, opt = {}) {
  const { stage } = ctx, L = stage.label({ text, cls: 'region', lat, lon, edge: .25, ...opt });
  stage.onFrame(() => { const p = land.where(g, lat, lon); L.lat = p.lat; L.lon = p.lon; }); return L;
}
