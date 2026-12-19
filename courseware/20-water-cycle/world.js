// 水循环的立体剖面：海洋、平原、高山、内陆盆地，正面是切开的地下。场景 1、2、4 和封面共用。
import { THREE } from '../../shared/globe/stage.js';
import { ctx, C } from './common.js';
import { LAND, LAKES, RIVERS, coast, axis, buildLand, table } from './land.js';
import { solid, plant, random, rain, backdrop } from './solid.js';
import { flow } from './flow.js';

let L = null, T = null;
export const land = () => L || (L = buildLand());
function texture() {
  if (T) return T; land(); const { w, h } = LAND, half = THREE.DataUtils.toHalfFloat, a = new Uint16Array(w * h * 4);
  for (let i = 0; i < w * h; i++) a.set([half(L.H[i]), half(L.W[i] < -1 ? -2 : L.W[i]), half(L.S[i]), half(Math.min(1, L.D[i]))], i * 4);
  T = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.HalfFloatType); T.minFilter = T.magFilter = THREE.LinearFilter; T.wrapS = T.wrapT = THREE.ClampToEdgeWrapping; T.needsUpdate = true; return T;
}
const F = (v) => v.toFixed(4);
const GLSL = /* glsl */`
vec2 uvOf(vec2 p) { vec2 s = vec2(${LAND.w}., ${LAND.h}.); return ((p / vec2(${LAND.x}, ${LAND.z}) * .5 + .5) * (s - 1.) + .5) / s; }
vec4 cell(vec2 p) { return texture2D(uMap, uvOf(p)); }
float surf(vec2 p) { return cell(p).r; }
float coast(float z) { return .62 + .06 * sin(z * 3. + .4) + .025 * sin(z * 9.); }
float axis(float z) { return -.78 + .05 * sin(z * 2.4 + .6); }
float lakeD(vec2 p) { return length((p - vec2(${LAKES.fresh.x}, ${LAKES.fresh.z})) / vec2(${LAKES.fresh.rx}, ${LAKES.fresh.rz})); }
float wat(vec2 p) { vec4 c = cell(p); if (c.g < -1.) return c.g; float sea = step(coast(p.y) - .005, p.x), il = length((p - vec2(${LAKES.inland.x}, ${LAKES.inland.z})) / vec2(${LAKES.inland.rx}, ${LAKES.inland.rz})), lake = lakeD(p) < 1.3 ? 1. : 0.;
  return c.g + (1. - sea) * (il < 1.3 ? uInland * .05 : lake > .5 ? uLake * .05 : uRiver * .016); }
#define FLOWC(p) (cell(p.xz).b > .001 && cell(p.xz).a < .049 ? vec2(cell(p.xz).a * 1.3, cell(p.xz).b * 3.6 - uTime * .07) : p.xz * vec2(1.5, 3.2) + vec2(uTime * .010, uTime * .016))
float west(vec2 p) { return 1. - smoothstep(-.30, .02, p.x - axis(p.y) + .10 * (fbm(p * 5.) - .5)); }
float gla(vec4 k, vec3 p, float a) { return uGlacier * smoothstep(.115, .075, k.a + .06 * (a - .5)) * smoothstep(.17, .24, p.y + .04 * (a - .5)) * step(p.z, .05) * step(-.80, p.x); }
vec3 topc(vec3 p, vec3 n) {
  vec4 k = cell(p.xz); float w = west(p.xz), st = smoothstep(.70, .45, n.y), a = fbm(p.xz * 7.), b = vn(p.xz * 60.);
  vec3 steppe = mix(vec3(.62, .58, .34), vec3(.76, .68, .44), a) * (.88 + .20 * b), green = mix(vec3(.20, .38, .13), vec3(.42, .55, .23), a) * (.84 + .28 * b);
  vec3 field = mix(vec3(.56, .62, .28), vec3(.36, .52, .20), step(.5, h2(floor(p.xz * 22.)))); green = mix(green, field, .55 * smoothstep(.05, .25, p.x) * smoothstep(.11, .07, p.y) * smoothstep(.16, .05, abs(a - .5)));
  float oasis = smoothstep(.10, .02, k.a + .05 * (a - .5)) * .9; vec3 c = mix(green, mix(steppe, green, oasis), w); c = mix(c, mix(vec3(.68, .58, .40), vec3(.80, .70, .50), a) * (.9 + .16 * b), uDry * .85);
  c = mix(c, mix(vec3(.44, .39, .35), vec3(.62, .55, .48), b), max(st * .8, smoothstep(.26, .40, p.y + .08 * (a - .5)) * .8)); c *= 1. - .22 * smoothstep(.55, .35, vn(p.xz * vec2(38., 30.) + p.y * 20.)) * smoothstep(.95, .75, n.y);
  float g = gla(k, p, a); float sn = smoothstep(uSnow - .03, uSnow + .04, p.y + .12 * (a - .5) - st * .05) * step(.012, p.y); c = mix(c, vec3(.94, .965, 1.), sn * (1. - .25 * st));
  vec3 ice = mix(vec3(.66, .84, .95), vec3(.86, .95, 1.), b) - .22 * smoothstep(.10, .0, abs(fract(k.b * 46. + .25 * a) - .5)) * vec3(1., .6, .3); c = mix(c, ice, g * (1. - .35 * sn));
  c = mix(c, vec3(.88, .80, .60), smoothstep(.026, .004, p.y)); c = mix(c, mix(vec3(.22, .40, .44), vec3(.50, .56, .46), smoothstep(-.12, 0., p.y)), smoothstep(0., -.02, p.y));
  c = mix(c, c * .62, uWet * step(.01, p.y) * (1. - sn)); return c;
}
float baseY(float x) { return mix(-.15, -.40, smoothstep(.45, 1.25, x)) + .10 * bump(x + .80, .42); }
float tableY(float x) { return (x > .655 ? 0. : .125 * smoothstep(.655, -.62, x) + .055 * bump(x + .80, .36) - .02 * smoothstep(-1.0, -1.5, x)) + uTable * smoothstep(.62, .2, x) * .06; }
vec3 cutc(vec3 p, float t) {
  float d = t - p.y, b = baseY(p.x) + .012 * (vn(vec2(p.x * 5., 3.)) - .5), wt = min(tableY(p.x), t - .012), g = vn(p.xy * vec2(95., 120.) + p.z * 60.), g2 = vn(p.xy * vec2(42., 55.) + p.z * 33.);
  vec3 sandy = mix(vec3(.72, .59, .41), vec3(.84, .72, .52), g2) * (.84 + .28 * g), rock = mix(vec3(.36, .32, .31), vec3(.47, .42, .39), vn(vec2(p.x * 3. + p.z * 3., p.y * 26. + 1.4 * bump(p.x + .8, .5)))) * (.90 + .14 * g);
  float sat = smoothstep(wt + .006, wt - .006, p.y) * step(b, p.y); vec3 wetc = mix(vec3(.20, .47, .74), vec3(.34, .63, .86), g2 * .7 + .3 * g) * mix(.80, 1., smoothstep(b, wt, p.y));
  vec3 c = mix(sandy, wetc, sat * .88); c = mix(c, rock, smoothstep(b + .006, b - .006, p.y)); c = mix(c, vec3(.20, .18, .18), smoothstep(.007, .002, abs(p.y - b)) * .6);
  c = mix(c, vec3(.86, .96, 1.), smoothstep(.0052, .0022, abs(p.y - wt)) * step(b, p.y) * step(.004, t) * .95);
  float soil = smoothstep(.040, .030, d) * step(.0, t); c = mix(c, vec3(.40, .29, .19) * (.85 + .3 * g), soil * .9 * (1. - sat)); c = mix(c, west(p.xz) > .5 ? vec3(.60, .55, .30) : vec3(.33, .46, .19), smoothstep(.013, .007, d) * step(0., t));
  float high = smoothstep(.16, .30, p.y); c = mix(c, rock * 1.12, high * (1. - smoothstep(.02, .01, d)) * step(b, p.y) * (1. - sat)); return c;
}
`;
/** 放上地形。返回模型、地面高度函数 */
export function world({ snow = .40, glacier = 1 } = {}) {
  const { stage } = ctx; backdrop(); land();
  const m = solid({ box: { x: LAND.x, z: LAND.z, y: LAND.y }, glsl: GLSL, uniforms: { uMap: texture(), uSnow: snow, uGlacier: glacier, uRiver: 0, uLake: 0, uInland: 0, uTable: 0, uDry: 0, uWet: 0 }, res: [460, 240] });
  const R = random(5), trees = [], pines = [], houses = [];
  for (let i = 0; i < 6000 && trees.length < 480; i++) { const x = -LAND.x + 2 * LAND.x * R(), z = -LAND.z + .03 + 1.86 * R() * .99, y = L.h(x, z), o = L.at(L.D, x, z), w = L.at(L.W, x, z); if (w > y - .004 || y < .020 || x > coast(z) - .06 || (o < .045 && x > -.5)) continue; const steep = Math.abs(L.h(x + .02, z) - y) + Math.abs(L.h(x, z + .02) - y); if (steep > .03) continue; if (x > -.45 && y < .22 && (R() < .34 || o < .07 || (x > -.2 && x < .2 && z > .45))) trees.push([x, z, .030 + .020 * R(), R() * .6]); else if (x < -1.0 && o < .10 && o > .02 && y < .26) trees.push([x, z, .026 + .012 * R(), R() * .6]); }
  for (let i = 0; i < 5000 && pines.length < 380; i++) { const x = -.72 + .42 * R(), z = -LAND.z + .03 + 1.86 * R(), y = L.h(x, z); if (y > .13 && y < .32 && L.at(L.D, x, z) > .025) pines.push([x, z, .032 + .018 * R(), R() * .6]); }
  for (const [x, z] of [[.36, -.22], [.41, -.25], [.38, -.17], [.30, .46], [.35, .49], [-1.62, .10], [-1.64, .15]]) houses.push([x, z, .045, 0]);
  const A = plant(m, 'tree', trees), B = plant(m, 'pine', pines); plant(m, 'house', houses); stage.tick((dt) => { m.u.uTime.value += dt; }); m.u.uFast.value = .3;
  const to = (o, dur = 1) => { for (const k in o) { const q = m.u[k], a = q.value; stage.tween('w' + k, dur, (t) => { q.value = a + (o[k] - a) * t; }); } };
  return { ...m, to, h: L.h, leaf(v) { A.leaf(v); B.leaf(v * .5 + .5); stage.touch(); } };
}
export const riverLine = (i = 0, lift = .016, every = 10) => { const o = []; land().lines[i].pts.forEach((q, k, a) => { if (k % every === 0 || k === a.length - 1) o.push([q.x, Math.max(q.y, L.at(L.W, q.x, q.z) > -1 ? L.at(L.W, q.x, q.z) : q.y, 0) + lift, q.z]); }); return o; };

const FZ = LAND.z + .012; // 切面前面一点
/** 各个环节的路径。每个环节可以有几条 */
export function links(list, { shown = true } = {}) {
  const top = (x, z = LAND.z) => land().h(x, z), G = {}, put = (k, ...f) => { G[k] = { list: f, on: (v, d) => f.forEach((q) => q.on(v, d)), grow: (d, o) => f.forEach((q) => q.grow(d, o)), mid: (t) => f[0].mid(t) }; };
  const up = (x, z, y0, y1, o) => flow([[x, y0, z], [x + .03, y0 + (y1 - y0) * .35, z], [x - .02, y0 + (y1 - y0) * .7, z], [x + .01, y1, z]], { shown, width: .026, head: .10, n: 22, speed: .20, spread: .045, size: 8, ...o });
  const down = (x, z, y0, y1, o) => flow([[x + .03, y0, z], [x, y1, z]], { shown, width: .026, head: .10, n: 16, speed: .55, spread: .035, size: 9, color: C.rain, ...o });
  const MAKE = {
    evap: () => put('evap', up(1.02, .30, .03, .62, { color: C.vapor }), up(1.28, -.30, .03, .66, { color: C.vapor }), up(1.54, .42, .03, .62, { color: C.vapor })),
    move: () => put('move', flow([[1.42, .92, .10], [.95, 1.00, .06], [.40, 1.00, .04], [-.14, .94, .02]], { shown, color: C.move, width: .042, head: .17, n: 46, speed: .42, spread: .07, size: 8 })),
    rain: () => put('rain', down(-.34, .30, .80, .20), down(-.50, -.10, .80, .46), down(-.16, -.10, .80, .16)),
    river: () => put('river', flow(riverLine(0), { shown, color: C.river, width: .022, head: .09, n: 80, speed: .30, spread: .012, size: 9 })),
    soak: () => put('soak', ...[-.40, -.16, .10].map((x) => flow([[x, top(x) - .002, FZ], [x, table(x) + .004, FZ]], { shown, color: C.soak, width: .020, head: .05, n: 8, speed: .10, spread: .014, size: 8 }))),
    ground: () => put('ground', flow([[-.70, .095, FZ], [-.40, .055, FZ], [0, -.005, FZ], [.36, -.055, FZ], [.74, -.085, FZ]], { shown, color: C.ground, width: .024, head: .10, n: 40, speed: .12, spread: .022, size: 9 })),
    plant: () => put('plant', up(.02, .60, .10, .56, { color: C.plant }), up(.16, .52, .10, .50, { color: C.plant })),
    lakeUp: () => put('lakeUp', up(-.02, -.06, .10, .58, { color: C.vapor })),
    inUp: () => put('inUp', up(-1.46, .28, .18, .68, { color: C.vapor }), up(-1.30, .02, .24, .68, { color: C.plant })),
    inRain: () => put('inRain', down(-1.26, .30, .82, .24), down(-1.14, -.05, .82, .26)),
    inRiver: () => put('inRiver', flow(riverLine(2), { shown, color: C.river, width: .018, head: .08, n: 40, speed: .24, spread: .010, size: 8 })),
    seaRain: () => put('seaRain', down(1.10, -.10, .82, .04), down(1.42, .30, .82, .04), down(1.62, -.30, .82, .04)),
  };
  list.forEach((k) => MAKE[k]()); return G;
}
/** 云和雨：land 平原和迎风坡，sea 海上，inland 内陆盆地 */
export function skies() {
  const o = { land: rain({ x0: -.74, x1: -.06, z0: -.70, z1: .70, top: .98, low: .05, n: 700, puff: 80, size: .82 }), sea: rain({ x0: .95, x1: 1.68, z0: -.65, z1: .65, top: .98, low: 0, n: 520, puff: 70, size: .82 }), inland: rain({ x0: -1.60, x1: -1.02, z0: -.50, z1: .55, top: .96, low: .1, n: 460, puff: 60, size: .72 }) }; return o;
}
export const VIEW = { lat: 20, lon: -90, fit: .91, offX: .5, offY: 4.5 };
export function worldRig() { Object.assign(ctx.stage.rig, { wide: 1.86, latMin: 4, latMax: 60, min: .7, max: 2.4 }); ctx.stage.rig.target.set(0, .20, 0); }
export { LAND, LAKES, RIVERS, table, axis, FZ, THREE };
