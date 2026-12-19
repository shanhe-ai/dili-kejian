// 场景 5 的立体剖面：左边湖泊，右边河流，中间有水道相连；正面切开，能看到地下水面随河水位变化。
import { ctx, C } from './common.js';
import { solid, plant, random, backdrop } from './solid.js';
import { flow } from './flow.js';

export const BOX = { x: 1.5, z: .74, y: -.56 }, RX = .70, LX = -.78, YG = -.130; // YG：远处的地下水位
export const yRiver = (r) => -.130 + .105 * r, yLake = (r) => -.130 + .105 * .42 * r, yPerch = (r) => .165 + .035 * r;
const GLSL = /* glsl */`
float rx(float z) { return ${RX} + .045 * sin(z * 2.6 + .4); }
float plain(vec2 p) { return .062 + .020 * (fbm(p * 4.) - .5) + .30 * smoothstep(-.42, -.74, p.y) * ridge(p * vec2(2., 2.6) + 5.) * smoothstep(.0, .35, abs(p.x - ${RX})) + .05 * smoothstep(1.2, 1.5, abs(p.x)); }
float chan(float x) { return -.13 - .05 * sin(smoothstep(-.5, .6, x) * 3.1); }
float surf(vec2 p) {
  float h = plain(p), d = abs(p.x - rx(p.y)); float low = -.275 + max(d - .10, 0.) * 1.15; float a = mix(min(h, low), h, smoothstep(.22, .42, d));
  float bank = .262 - max(abs(d - .235) - .03, 0.) * 1.5, hi = d < .20 ? max(.085, .262 - max(.205 - d, 0.) * 1.5) : bank; float b = max(h, d < .235 ? hi : bank); h = mix(a, b, uPerch);
  if (uLakeK > 0.) { float q = length((p - vec2(${LX}, .36)) / vec2(.56, .80)) + .08 * (fbm(p * 3.) - .5); float l = mix(-.40, .05, smoothstep(.25, 1.02, q)); h = mix(h, min(h, l), uLakeK * smoothstep(1.12, .98, q));
    float zc = chan(p.x), e = p.y - zc, in_ = smoothstep(-.84, -.62, p.x) * step(p.x, .70); h = min(h, mix(h, -.250 + (e > 0. ? max(e - .05, 0.) * .52 : max(-e - .05, 0.) * 1.5), uLakeK * in_)); }
  return h;
}
float wat(vec2 p) { float d = abs(p.x - rx(p.y)); if (d < .34 && (uPerch < .5 || d < .24)) { float l = uRiver; return p.x < rx(p.y) - .20 && uPerch < .5 ? mix(l, l, 1.) : l; } if (uPerch > .5 || uLakeK < .5) return -9.; float t = clamp((p.x + .36) / .86, 0., 1.); return p.x < -.36 ? uLake : p.x < .5 && p.y > .52 ? -9. : mix(uLake, uRiver, t); }
#define FLOWC(p) (abs(p.x - rx(p.z)) < .3 ? vec2(p.x, p.z * .8 - uTime * .07) : p.x > -.36 && p.x < .5 ? vec2(p.z, p.x * .8 - uTime * .06 * uDir) : p.xz * 1.6 + uTime * .008)
float tableY(float x) { float r = uPerch > .5 ? uTop : uRiver, d = x - ${RX}, e = x - (${LX}), wR = exp(-max(abs(d) - .12, 0.) / .30), wL = exp(-max(abs(e) - .50, 0.) / .26) * (1. - uPerch) * uLakeK, g = ${YG} + uPerch * .0; float s = wR + wL; return g + ((r - g) * wR + (uLake - g) * wL) / max(1., s); }
vec3 topc(vec3 p, vec3 n) { float a = fbm(p.xz * 6.), b = vn(p.xz * 60.), st = smoothstep(.82, .55, n.y); vec3 c = mix(grassy(p.xz), mix(vec3(.58, .63, .28), vec3(.38, .54, .20), step(.5, h2(floor(p.xz * vec2(8., 12.))))), .45 * step(p.y, .12) * step(-.36, p.z)); c = mix(c, mix(vec3(.52, .46, .38), vec3(.66, .59, .48), b), max(st * .7, smoothstep(.02, -.03, p.y) * .9)); return mix(c, vec3(.60, .50, .34) * (.9 + .2 * b), uPerch * smoothstep(.10, .14, p.y) * step(abs(p.x - ${RX}), .42) * step(-.5, p.z) * .7); }
vec3 cutc(vec3 p, float t) {
  float d = t - p.y, g = vn(p.xy * vec2(95., 120.) + p.z * 60.), g2 = vn(p.xy * vec2(42., 55.) + p.z * 33.), wt = min(tableY(p.x), t + .0), b = -.44 + .015 * sin(p.x * 3.); vec3 sandy = mix(vec3(.72, .59, .41), vec3(.84, .72, .52), g2) * (.84 + .28 * g), rock = mix(vec3(.36, .32, .31), vec3(.47, .42, .39), vn(vec2(p.x * 3., p.y * 30.))) * (.9 + .14 * g);
  float sat = smoothstep(wt + .005, wt - .005, p.y); vec3 c = mix(sandy, mix(vec3(.20, .47, .74), vec3(.34, .63, .86), g2 * .7 + .3 * g), sat * .86); c = mix(c, rock, smoothstep(b + .005, b - .005, p.y));
  c = mix(c, vec3(.90, .98, 1.), smoothstep(.0055, .0025, abs(p.y - wt)) * step(.012, d)); c = mix(c, vec3(.42, .31, .20), smoothstep(.034, .026, d) * step(-.02, t) * (1. - sat) * .85); return mix(c, vec3(.34, .46, .19), smoothstep(.013, .007, d) * step(.0, t)); }
`;
export function valley({ lake = 1, perch = 0, r = 0 } = {}) {
  const { stage } = ctx; backdrop(); const m = solid({ box: BOX, glsl: GLSL, uniforms: { uRiver: yRiver(r), uLake: yLake(r), uLakeK: lake, uPerch: perch, uTop: -.04, uDir: 1 }, res: [380, 190] }), R = random(17), trees = [], houses = [];
  for (let i = 0; i < 2600 && trees.length < 300; i++) { const x = -BOX.x + .04 + 2 * (BOX.x - .04) * R(), z = -BOX.z + .03 + 2 * (BOX.z - .05) * R(), d = Math.abs(x - RX); if (d < (perch ? .50 : .42) || Math.hypot((x - LX) / .62, (z - .36) / .86) < 1.1 * lake || (lake && x > -.6 && x < .5 && z > -.44 && z < .58)) continue; if (z > -.34 && R() < .6) continue; trees.push([x, z, .046 + .026 * R(), 0]); }
  for (const [x, z] of perch ? [[-.25, .30], [-.15, .36], [-.3, .42], [1.28, .2]] : [[.02, .62], [.10, .66], [1.30, .18], [1.36, .26]]) houses.push([x, z, .085, 0]); plant(m, 'tree', trees); plant(m, 'house', houses); stage.tick((dt) => { m.u.uTime.value += dt; }); m.u.uFast.value = .3;
  const F = BOX.z + .012, A = {}, mk = (k, list, color, o = {}) => { A[k] = list.map((p) => { const f = flow(p, { color, width: .034, head: .12, n: 24, speed: .13, spread: .024, size: 9, ...o }); f.on(0, 0); return f; }); }, rev = (l) => l.map((p) => p.slice().reverse());
  const G = perch ? [[[RX - .20, .02, F], [RX - .38, -.09, F], [RX - .62, -.17, F]], [[RX + .20, .02, F], [RX + .36, -.09, F], [RX + .56, -.17, F]]] : [[[RX - .13, -.235, F], [RX - .30, -.245, F], [RX - .52, -.235, F]], [[RX + .13, -.235, F], [RX + .30, -.245, F], [RX + .52, -.235, F]]];
  mk('out', G, '#ffd24a'); mk('in', rev(G), '#ffd24a'); const ch = [[.46, -.10, -.13], [.20, -.10, -.16], [-.10, -.10, -.17], [-.46, -.10, -.08]]; mk('toLake', [ch], C.river, { depth: false, width: .040, n: 30, speed: .3 }); mk('toRiver', rev([ch]), C.lake, { depth: false, width: .040, n: 30, speed: .3 });
  const o = { m, A, r, set(v) { o.r = v; const y = perch ? yPerch(v) : yRiver(v); m.u.uRiver.value = y; m.u.uLake.value = yLake(v); m.u.uTop.value = perch ? -.045 + .03 * v : 0; m.u.uDir.value = v > 0 ? -1 : 1; stage.touch(); }, show(g, l, dur = .35) { const k = `${Math.sign(g)},${Math.sign(l)}`; if (k === o.k) return; o.k = k; A.out.forEach((f) => f.on(g > 0 ? 1 : 0, dur)); A.in.forEach((f) => f.on(g < 0 ? 1 : 0, dur)); A.toLake[0].on(l > 0 ? 1 : 0, dur); A.toRiver[0].on(l < 0 ? 1 : 0, dur); } }; o.set(r); return o;
}
export const VALLEY_VIEW = { lat: 27, lon: -90, fit: .95, offX: 0, offY: 1.5 };
export function valleyRig(o = {}) { Object.assign(ctx.stage.rig, { wide: 1.72, latMin: 4, latMax: 62, min: .7, max: 2.4, ...o }); ctx.stage.rig.target.set(0, -.08, 0); }
export { C };
