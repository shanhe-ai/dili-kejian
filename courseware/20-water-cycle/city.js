// 场景 3 的立体模型：左边和后面是山坡，中间是城市，右边一条河从后往前流。正面切开，能看到雨水下渗。
import { ctx, C, smooth } from './common.js';
import { solid, plant, random, rain, backdrop } from './solid.js';
import { flow } from './flow.js';

export const BOX = { x: 1.40, z: .78, y: -.40 };
const CELL = .118, CX = -.22, CZ = .26, RX = .98, RZ = .66;
/** 这一格离城市中心多远（0—1）。硬化比例超过它，这一格就变成路面或房子 */
const far = (x, z) => Math.hypot((x - CX) / RX, (z - CZ) / RZ);
const GLSL = /* glsl */`
float rx(float z) { return .94 + .045 * sin(z * 3. + .6); }
float lakeK(float z) { return uDam * smoothstep(-.30, -.36, z); }
float half_(float z) { return .060; }
float ground(vec2 p) {
  float n = fbm(p * 4.), h = .10 + .010 * (n - .5) + .022 * smoothstep(.4, -1.4, p.x); float back = smoothstep(-.28, -.74, p.y), left = smoothstep(-.98, -1.36, p.x);
  h += back * (.07 + .40 * ridge(p * vec2(2.2, 2.6) + 2.4)) + left * (.04 + .24 * ridge(p * 2.4 + 7.)); return h;
}
float surf(vec2 p) {
  float h = ground(p), d = abs(p.x - rx(p.y)), w = half_(p.y), bed = -.055 + .05 * smoothstep(.78, -.78, p.y); float bk = smoothstep(-.28, -.40, p.y), c = bed + max(d - w, 0.) * mix(1.5, .62, bk); h = mix(min(h, c), h, smoothstep(mix(.10, .30, bk), mix(.34, .52, bk), d - w));
  float crest = smoothstep(.030, .018, abs(p.y + .325)) * step(d, .42); return mix(h, max(h, .235), crest * uDam);
}
float wat(vec2 p) { float d = abs(p.x - rx(p.y)); if (d > .46) return uFlood > 0. && p.x < .70 && p.x > -1.1 && p.y > -.26 ? .093 + uFlood : -9.; float b = -.055 + .05 * smoothstep(.78, -.78, p.y), r = b + .022 + uQ * .118;
  if (p.y < -.335) return d < .46 ? mix(r, .095 + .105 * uStore, uDam) : -9.; if (d < .26) return r; return uFlood > 0. && p.x < .70 ? .093 + uFlood : -9.; }
#define FLOWC(p) (abs(p.x - rx(p.z)) < .26 ? vec2(p.x, p.z * .8 - uTime * (.05 + .06 * uQ)) : p.xz * 2. + uTime * .01)
float paved(vec2 p) { vec2 q = (floor(p / ${CELL}) + .5) * ${CELL}; float f = length((q - vec2(${CX}, ${CZ})) / vec2(${RX}, ${RZ})); return step(f, uHard * 1.12 - .02) * step(p.x, .74) * step(-.30, p.y); }
vec3 topc(vec3 p, vec3 n) {
  vec2 q = p.xz; float a = fbm(q * 6.), b = vn(q * 60.), st = smoothstep(.80, .52, n.y); vec3 lush = mix(vec3(.22, .42, .14), vec3(.44, .58, .24), a) * (.86 + .26 * b), poor = mix(vec3(.64, .52, .33), vec3(.78, .66, .44), a) * (.88 + .22 * b);
  vec3 field = mix(vec3(.60, .64, .28), vec3(.38, .55, .21), step(.5, h2(floor(q * vec2(9., 14.))))); vec3 g = mix(lush, field, .5 * step(p.y, .14) * step(q.y, .9) * step(-.27, q.y)); vec3 c = mix(poor, g, clamp(uVeg * 1.1 + .25 * (a - .5), 0., 1.));
  vec2 f = fract(q / ${CELL}); float road = step(min(f.x, f.y), .20) , lane = step(abs(min(f.x, f.y) - .10), .012) * step(.5, fract((f.x + f.y) * 4.)), pv = paved(q);
  vec3 pave = mix(mix(vec3(.60, .61, .62), vec3(.69, .69, .68), b), mix(vec3(.28, .30, .33), vec3(.33, .35, .38), b), road); pave = mix(pave, vec3(.9), lane * road * .7);
  vec3 tile = mix(vec3(.66, .50, .40), vec3(.80, .64, .52), step(.5, fract(floor(q.x * 90.) * .5 + floor(q.y * 90.) * .5))); pave = mix(pave, tile, uPerm * road * .9); vec2 g2 = floor(q / ${CELL}); pave = mix(pave, lush * 1.08, uSunk * (1. - road) * step(.62, h2(g2 + 3.))); c = mix(c, pave, pv);
  c = mix(c, mix(vec3(.48, .43, .38), vec3(.62, .56, .49), b), st * .75 * (1. - pv)); float d = abs(q.x - rx(q.y)) - half_(q.y); c = mix(c, vec3(.62, .56, .42), smoothstep(.045, .0, d) * .8);
  float dam = smoothstep(.034, .028, abs(q.y + .325)) * step(abs(q.x - rx(q.y)), .42) * uDam * step(.10, p.y); c = mix(c, vec3(.80, .81, .80) * (.9 + .15 * b), dam); return c * (1. - .24 * uWet);
}
vec3 cutc(vec3 p, float t) {
  float d = t - p.y, g = vn(p.xy * vec2(95., 120.) + p.z * 60.), g2 = vn(p.xy * vec2(42., 55.) + p.z * 33.), pv = paved(vec2(p.x, min(p.z, ${BOX.z} - .02)));
  vec3 soil = mix(vec3(.52, .38, .25), vec3(.64, .48, .32), g2) * (.84 + .28 * g); float wt = -.225 + .075 * uTable + .02 * sin(p.x * 2.) - .05 * smoothstep(.5, .94, p.x) * (1. - uQ); wt = min(wt, t - .004);
  float depth = uSoak * mix(.24, .030, pv) * (.86 + .28 * vn(vec2(p.x * 11., 2.))), w = smoothstep(depth + .012, depth - .012, d) * step(.002, uSoak); vec3 c = mix(soil, soil * vec3(.42, .60, .86) + vec3(.02, .07, .14), w * .85);
  float sat = smoothstep(wt + .006, wt - .006, p.y); c = mix(c, mix(vec3(.20, .47, .74), vec3(.34, .63, .86), g2), sat * .88); c = mix(c, vec3(.86, .96, 1.), smoothstep(.005, .002, abs(p.y - wt)) * .9);
  c = mix(c, vec3(.27, .42, .16), smoothstep(.014, .008, d) * (1. - pv) * uVeg); c = mix(c, mix(vec3(.46, .47, .49), vec3(.74, .58, .47), uPerm * .9), smoothstep(.026, .020, d) * pv); return c;
}
`;
export function city({ hard = 0, veg = .7 } = {}) {
  const { stage } = ctx; backdrop(); const m = solid({ box: BOX, glsl: GLSL, uniforms: { uHard: hard, uVeg: veg, uDam: 0, uStore: 0, uQ: .1, uSoak: 0, uTable: 0, uFlood: 0, uWet: 0, uPerm: 0, uSunk: 0 }, res: [360, 200] });
  const R = random(41), T = { tower: [], block: [], house: [], tree: [], pine: [] }, rx = (z) => .94 + .045 * Math.sin(z * 3 + .6);
  for (let i = -12; i < 7; i++) for (let j = -3; j < 7; j++) { const x = (i + .5) * CELL + .010, z = (j + .5) * CELL + .010, f = far((i + .5) * CELL, (j + .5) * CELL); if (x > .68 || z > BOX.z - .05 || z < -.26 || x < -1.25) continue; const th = Math.min(.999, (f + .02) / 1.12), r = R(), s = .062 + .012 * R(); if (th > .98 || r < .14) { if (th <= .98) T.tree.push([x, z, .034, -1]); continue; } (f < .42 && r > .35 ? T.tower : f < .75 ? T.block : T.house).push([x, z, f < .42 && r > .35 ? s * (1.0 + .55 * R()) : s * .95, th]); }
  const A = plant(m, 'tower', T.tower, { amount: hard }), B = plant(m, 'block', T.block, { amount: hard }), D = plant(m, 'house', T.house, { amount: hard });
  // 树：山坡上的林子，和还没有硬化的平地上的树
  const woods = [], green = []; for (let k = 0; k < 3400 && woods.length < 620; k++) { const x = -BOX.x + .03 + 2 * (BOX.x - .03) * R(), z = -BOX.z + .03 + 2 * (BOX.z - .03) * R(), d = Math.abs(x - rx(z)); if (d < (z < -.3 ? .42 : .15)) continue; const hill = z < -.32 || x < -1.05 || x > 1.16; if (hill) woods.push([x, z, .040 + .026 * R(), R() * .96]); else if (green.length < 150 && x < .72) green.push([x, z, .034 + .018 * R(), far((Math.floor(x / CELL) + .5) * CELL, (Math.floor(z / CELL) + .5) * CELL) / 1.12]); }
  const W = plant(m, 'pine', woods.filter((_, i) => i % 2), { amount: veg }), V = plant(m, 'tree', woods.filter((_, i) => i % 2 === 0), { amount: veg });
  const G = plant(m, 'tree', green.map(([x, z, s, t]) => [x, z, s, Math.max(0, 1 - t)]), { amount: 1 - hard });
  stage.tick((dt) => { m.u.uTime.value += dt; }); m.u.uFast.value = .4;
  const sky = rain({ x0: -1.3, x1: 1.25, z0: -.6, z1: .7, top: 1.10, low: .02, n: 1300, puff: 110, size: .7 });
  // 下渗和地表径流的箭头
  const F = BOX.z + .012, soak = [-1.16, -.80, -.46, -.12, .20, .52].map((x) => flow([[x, .10, F], [x, -.10, F]], { color: C.soak, width: .024, head: .075, n: 8, speed: .13, spread: .014, size: 8 })), run = [[.60, -.10], [.42, -.10], [.24, -.10]].map(([z]) => flow([[-.62, .125, z], [0, .122, z], [.55, .118, z], [.80, .07, z]], { color: C.river, width: .020, head: .10, n: 26, speed: .5, spread: .016, size: 8 })); [...soak, ...run].forEach((f) => f.on(0, 0));
  return { m, u: m.u, sky, soak, run, hard(v) { m.u.uHard.value = v; [A, B, D].forEach((p) => p.amount(v)); G.amount(1 - v); }, veg(v) { m.u.uVeg.value = v; W.amount(v); V.amount(v); },
    /** 箭头的粗细跟着水量走：s 下渗、r 径流，0—1 */
    arrows(s, r, dur = .3) { soak.forEach((f) => { f.u.uW.value = .010 + .030 * s; if (f.lit !== s > .02) f.on((f.lit = s > .02) ? 1 : 0, dur); }); run.forEach((f) => { f.u.uW.value = .008 + .034 * r; if (f.lit !== r > .02) f.on((f.lit = r > .02) ? 1 : 0, dur); }); } };
}
export const CITY_VIEW = { lat: 26, lon: -88, fit: 1.30, offX: 0, offY: 2.2 };
export function cityRig() { Object.assign(ctx.stage.rig, { wide: 1.62, latMin: 6, latMax: 66, min: .8, max: 3 }); ctx.stage.rig.target.set(0, .12, 0); }
export { smooth };
