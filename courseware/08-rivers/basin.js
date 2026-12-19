// 场景 1 的两个立体模型：流域地形（高程来自 land.js），湖泊剖面。封面也用流域地形。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { LAND, LAKES, SINK, RIVERS, coast, buildLand, drain } from './land.js';
import { solid, plant, random, dots } from './solid.js';

let L = null, D = null, T = null;
export function land() { if (!L) { L = buildLand(); D = drain(L); } return { L, D }; }
function textures() {
  if (T) return T; land(); const { w, h } = LAND, half = THREE.DataUtils.toHalfFloat, a = new Uint16Array(w * h * 4), b = new Uint8Array(D.gw * D.gh * 4);
  for (let i = 0; i < w * h; i++) a.set([half(L.H[i]), half(L.W[i] < -1 ? -2 : L.W[i]), half(L.S[i]), half(Math.min(1, L.D[i]))], i * 4);
  for (let i = 0; i < D.gw * D.gh; i++) { const k = D.id[i]; b.set([k === 1 ? 255 : 0, k === 2 ? 255 : 0, k === 3 ? 255 : 0, 255], i * 4); }
  const mk = (d, x, y, t) => { const q = new THREE.DataTexture(d, x, y, THREE.RGBAFormat, t); q.minFilter = q.magFilter = THREE.LinearFilter; q.wrapS = q.wrapT = THREE.ClampToEdgeWrapping; q.needsUpdate = true; return q; };
  return (T = { map: mk(a, w, h, THREE.HalfFloatType), zone: mk(b, D.gw, D.gh, THREE.UnsignedByteType) });
}
const GLSL = /* glsl */`
vec2 uvOf(vec2 p) { vec2 s = vec2(${LAND.w}., ${LAND.h}.); return ((p / vec2(${LAND.x}, ${LAND.z}) * .5 + .5) * (s - 1.) + .5) / s; }
vec4 cell(vec2 p) { return texture2D(uMap, uvOf(p)); }
float surf(vec2 p) { return cell(p).r; }
float wat(vec2 p) { vec4 c = cell(p); return c.g; }
#define FLOWC(p) (cell(p.xz).b > .001 && cell(p.xz).a < .049 ? vec2(cell(p.xz).a * 1.3, cell(p.xz).b * 3.4 - uTime * .07) : p.xz * vec2(1.5, 3.2) + vec2(uTime * .010, uTime * .016))
float westOf(vec2 p) { return 1. - smoothstep(-.42, -.06, p.x + .06 * sin(p.y * 2.6 + .5) + .10 * (fbm(p * 5.) - .5)); }
vec3 topc(vec3 p, vec3 n) {
  vec4 k = cell(p.xz); float w = westOf(p.xz), st = smoothstep(.70, .45, n.y), a = fbm(p.xz * 7.), b = vn(p.xz * 60.);
  float dune = .5 + .5 * sin((p.x * 1.3 + p.z * .5 + .10 * fbm(p.xz * 4.)) * 62.);
  vec3 sandy = mix(vec3(.80, .63, .41), vec3(.91, .77, .54), a) * (.93 + .05 * dune + .06 * b), green = mix(vec3(.20, .38, .13), vec3(.42, .55, .23), a) * (.84 + .28 * b);
  vec3 field = mix(vec3(.56, .62, .28), vec3(.36, .52, .20), step(.5, h2(floor(p.xz * 22.)))); green = mix(green, field, .5 * smoothstep(.25, .5, p.x) * smoothstep(.10, .06, p.y) * smoothstep(.10, .03, abs(a - .5)));
  float oasis = smoothstep(.085, .02, k.a + .05 * (a - .5)) * smoothstep(.24, .15, p.y) * .85;
  vec3 c = mix(green, mix(sandy, green, oasis), w);
  c = mix(c, mix(vec3(.46, .40, .35), vec3(.62, .55, .47), b), max(st * .8, smoothstep(.26, .42, p.y + .08 * (a - .5)) * .75));
  c *= 1. - .22 * smoothstep(.55, .35, vn(p.xz * vec2(38., 30.) + p.y * 20.)) * smoothstep(.95, .75, n.y);
  c = mix(c, vec3(.95, .97, 1.), smoothstep(.40, .47, p.y + .10 * (a - .5) - st * .04));
  c = mix(c, vec3(.86, .78, .58), smoothstep(.022, .004, p.y) * (1. - w)); c = mix(c, vec3(.30, .42, .42), smoothstep(0., -.08, p.y));
  { vec2 q = (p.xz - vec2(${LAKES.closed.x}, ${LAKES.closed.z})) / vec2(${LAKES.closed.rx}, ${LAKES.closed.rz}); float d = length(q) + .10 * (a - .5); c = mix(c, vec3(.95, .94, .90), uSalt * smoothstep(1.34, 1.06, d) * (.65 + .35 * b)); }
  { float d = length(p.xz - vec2(${SINK.x}, ${SINK.z})) / ${SINK.r}; c = mix(c, vec3(.71, .60, .44), .6 * smoothstep(1.4, .5, d + .4 * (a - .5))); }
  vec3 z = texture2D(uZone, (p.xz / vec2(${LAND.x}, ${LAND.z}) * .5 + .5)).rgb; float e = max(z.g, z.b); vec3 tint = mix(vec3(.16, .52, .95), vec3(.98, .55, .12), smoothstep(.45, .55, e)); float line = smoothstep(.16, .05, abs(e - .5));
  c = mix(c, c * .45 + tint * .55, uZoneK * step(0., p.y)); c = mix(c, vec3(1.), uZoneK * line * .9 * step(0., p.y)); return c;
}
vec3 cutc(vec3 p, float t) { vec3 c = strata(p.y - t * .35, p.xz + p.zx); return mix(c, westOf(p.xz) > .5 ? vec3(.80, .64, .42) : vec3(.34, .42, .20), smoothstep(.016, .008, t - p.y)); }
`;
/** 流域地形。uSalt 湖边的盐，uZoneK 外流区、内流区着色 */
export function basin() {
  const t = textures(), m = solid({ box: { x: LAND.x, z: LAND.z, y: -.34 }, glsl: GLSL, uniforms: { uMap: t.map, uZone: t.zone, uSalt: 0, uZoneK: 0, uGrow: 1 }, res: [360, 200] });
  const R = random(5), trees = [], pines = [], houses = [];
  for (let i = 0; i < 5200 && trees.length < 520; i++) { const x = -LAND.x + 2 * LAND.x * R(), z = -LAND.z + .03 + 1.86 * R() * .99, h = L.h(x, z), o = L.at(L.D, x, z), w = L.at(L.W, x, z); if (w > h - .004 || h < .016 || x > coast(z) - .05) continue; const steep = Math.abs(L.h(x + .02, z) - h) + Math.abs(L.h(x, z + .02) - h); if (steep > .03) continue; if (x > .02 && h < .24 && (R() < .30 || o < .07)) trees.push([x, z, .030 + .018 * R(), 0]); else if (x < -.3 && o < .05 && o > .02 && h < .21 && R() < .55) trees.push([x, z, .024 + .010 * R(), 0]); }
  for (let i = 0; i < 4000 && pines.length < 420; i++) { const x = -.12 + .62 * R(), z = -LAND.z + .03 + 1.86 * R(), h = L.h(x, z); if (h > .14 && h < .38 && L.at(L.D, x, z) > .022) pines.push([x, z, .034 + .018 * R(), 0]); }
  for (const [x, z] of [[.62, .42], [.68, .46], [.64, .49], [.95, .22], [1.0, .25], [.50, -.46], [.55, -.49], [.49, -.51], [-.80, .52], [-.75, .53], [-.82, -.28], [-.87, -.30]]) houses.push([x, z, .045, 0]);
  plant(m, 'bush', trees); plant(m, 'pine', pines); plant(m, 'house', houses); ctx.stage.tick((dt) => { m.u.uTime.value += dt; }); m.u.uFast.value = .32; return m;
}
export const riverLine = (i, lift = .012) => { const o = []; land().L.lines[i].pts.forEach((q, k) => { if (k % 2 === 0) o.push(q.x, Math.max(q.y, L.h(q.x, q.z), 0) + lift, q.z); }); return o; };
export { LAKES, SINK, RIVERS };

// ---------- 湖泊剖面 ----------
export const BOWL = { x: 1.35, z: .70, y: -.62, cx: .02, cz: .52, rx: .96, rz: .78, full: -.045 };
const LAKE = /* glsl */`
vec2 feed(vec2 p) { float t = clamp((p.x + 1.35) / .80, 0., 1.); return vec2(p.y - (-.44 + .42 * t + .05 * sin(t * 9.)), t); }  // 入湖的河：到河心的距离，走了多远
vec2 drainOut(vec2 p) { float t = clamp((p.x - .60) / .75, 0., 1.); return vec2(p.y - (.12 - .10 * t + .05 * sin(t * 7.)), t); }
float ground(vec2 p) {
  float d = length((p - vec2(${BOWL.cx}, ${BOWL.cz})) / vec2(${BOWL.rx}, ${BOWL.rz})) + .10 * (fbm(p * 3.) - .47); float h = mix(-.40, .035, smoothstep(.12, 1.06, d)); h = mix(h, h + .03 + .05 * fbm(p * 4.), smoothstep(.95, 1.3, d));
  h += .42 * smoothstep(-.28, -.70, p.y) * ridge(p * vec2(2.1, 2.6) + 3.) * smoothstep(1.4, .3, abs(p.x)); h += .16 * smoothstep(.9, 1.35, abs(p.x)) * fbm(p * 3.2 + 8.); return h;
}
float surf(vec2 p) {
  float h = ground(p); vec2 f = feed(p); float b = mix(.10, -.035, f.y) - .020; if (p.x < -.30) h = min(h, mix(b + 1.1 * max(abs(f.x) - .045, 0.), h, smoothstep(.05, .22, abs(f.x)) )) - .016 * smoothstep(.055, .03, abs(f.x)) * smoothstep(-.35, -.5, p.x);
  if (p.x > .40) { vec2 o = drainOut(p); float q = mix(${BOWL.full}, ${BOWL.full} - .075, o.y) - .022, c = min(h, mix(q + 1.0 * max(abs(o.x) - .05, 0.), h, smoothstep(.06, .24, abs(o.x)))); h = mix(h, c, uOpen * smoothstep(.40, .60, p.x)); }
  return h;
}
float wat(vec2 p) {
  float w = uLevel; vec2 f = feed(p); if (p.x < -.45 && abs(f.x) < .14) w = max(w, mix(.10, -.035, f.y) - .008 + .008 * uIn - .05 * smoothstep(.92, 1., f.y));
  if (p.x > .58) { vec2 o = drainOut(p); if (abs(o.x) < .15) { float q = mix(${BOWL.full}, ${BOWL.full} - .075, o.y) - .002; w = uOut > .02 ? min(max(uLevel, q), mix(uLevel, q, smoothstep(0., .12, o.y))) - .014 * (1. - smoothstep(0., .25, uOut)) : min(w, uLevel); } else if (p.x > 1.) w = min(w, uLevel); }
  return w;
}
#define FLOWC(p) (p.x < -.62 ? vec2(p.z, p.x * .9 - uTime * (.05 + .06 * uIn)) : p.x > .66 ? vec2(p.z, p.x * .9 - uTime * .10 * step(.02, uOut)) : p.xz * vec2(1.3, 3.0) + uTime * vec2(.012, .010))
vec3 topc(vec3 p, vec3 n) {
  float a = fbm(p.xz * 6.), b = vn(p.xz * 60.), st = smoothstep(.80, .5, n.y); vec3 c = mix(grassy(p.xz), bare(p.xz) * 1.04, uDry);
  c = mix(c, mix(vec3(.50, .43, .37), vec3(.66, .58, .49), b), max(st * .8, smoothstep(.16, .30, p.y))); c = mix(c, vec3(.94, .96, 1.), smoothstep(.30, .38, p.y + .08 * a));
  float near = smoothstep(.05, 0., p.y - ${BOWL.full}) * smoothstep(1.05, .80, abs(p.x)) * smoothstep(-.30, -.10, p.z); c = mix(c, mix(vec3(.60, .50, .36), vec3(.70, .60, .44), b), near * .8);
  float belt = smoothstep(.09, .02, p.y - uLevel) * smoothstep(-.015, .0, p.y - uLevel) * near; c = mix(c, vec3(.97, .97, .95), clamp(uCrust * (.35 + .9 * b) * max(belt, near * .75 * step(uLevel, p.y)), 0., 1.)); return c;
}
vec3 cutc(vec3 p, float t) { vec3 c = strata(p.y - t * .3, p.xz + p.zx); c = mix(c, mix(vec3(.36, .42, .20), vec3(.74, .58, .37), uDry), smoothstep(.016, .008, t - p.y)); return mix(c, vec3(.97), uCrust * smoothstep(.022, .012, t - p.y) * step(abs(p.x), 1.) * step(uLevel, t + .16) * step(t, ${BOWL.full} + .06)); }
`;
export function lake() {
  const m = solid({ box: { x: BOWL.x, z: BOWL.z, y: BOWL.y }, glsl: LAKE, uniforms: { uLevel: BOWL.full, uOpen: 0, uOut: 0, uIn: 1, uDry: 0, uCrust: 0 }, res: [300, 150] }), R = random(9);
  ctx.stage.tick((dt) => { m.u.uTime.value += dt; }); m.u.uFast.value = .22;
  const ground = (x, z) => { const d = Math.hypot((x - BOWL.cx) / BOWL.rx, (z - BOWL.cz) / BOWL.rz), t = Math.min(1, Math.max(0, (d - .12) / .94)), s = t * t * (3 - 2 * t); return -.40 + .435 * s; };
  // 盐分：湖水里的小白点，越咸越多
  const N = 900, salt = dots(N, { size: 8.5, color: '#ffffff', opacity: .95, edge: .3 }), seed = Array.from({ length: N }, () => [R(), R(), R() * 6.28, R()]); let shown = 0, level = BOWL.full, t = 0;
  // 水汽：从湖面升起
  const vap = vapor();
  ctx.stage.tick((dt) => {
    t += dt; for (let i = 0; i < N; i++) { const [a, b, c, r] = seed[i], x = BOWL.cx + (a * 2 - 1) * .93 + .012 * Math.sin(t * .5 + c), bed = ground(x, BOWL.z) + .018, y = bed + (level - .016 - bed) * ((b + .02 * Math.sin(t * .4 + c * 3)) % 1), o = i * 3; const on = i < shown && level - bed > .02; salt.size[i] = on ? .7 + r * .7 : 0; salt.data[o] = x; salt.data[o + 1] = y; salt.data[o + 2] = BOWL.z + .006; } salt.update();
  });
  return { ...m, vap, salt(k) { shown = Math.round(N * Math.min(1, k)); }, level(v) { level = v; m.u.uLevel.value = v; vap.level(v); } };
}
function vapor() {
  const { stage } = ctx, N = 46, R = random(3), q = new THREE.InstancedBufferGeometry(), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = R(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); q.instanceCount = N;
  const u = { uTime: { value: 0 }, uA: { value: 1 }, uL: { value: BOWL.full }, uW: { value: 1 } }, m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 a; varying vec2 q; varying float o; uniform float uTime, uA, uL, uW; void main() { float t = fract(a.y + uTime * (.10 + .05 * uA)); o = step(a.w, uA) * smoothstep(0., .2, t) * smoothstep(1., .4, t); q = position.xy; vec4 c = modelViewMatrix * vec4((a.x - .5) * 1.35 * uW + .03 * sin(uTime * .8 + a.z * 6.) + t * .05, uL + .02 + t * .42, mix(-.05, .62, a.z), 1.); c.xy += position.xy * vec2(.016, .060 + .03 * a.w); c.x += .010 * sin(position.y * 4. + uTime * 2. + a.x * 9.); gl_Position = projectionMatrix * c; }`, fragmentShader: 'precision highp float; varying vec2 q; varying float o; void main() { float d = smoothstep(1., 0., abs(q.x)) * smoothstep(1., .3, abs(q.y)); gl_FragColor = vec4(.88, .96, 1., d * o * .62); }' }));
  m.frustumCulled = false; m.renderOrder = 8; stage.add(m); stage.tick((dt) => { u.uTime.value += dt; }); stage.own({ remove() { q.dispose(); m.material.dispose(); } });
  return { amount(v) { u.uA.value = v; }, level(v) { u.uL.value = v; u.uW.value = Math.max(.35, 1 + (v - BOWL.full) * 2.2); }, show(v) { m.visible = v; } };
}
