// 场景 2 的河谷：一条河从山里流出来。水位、冰、浑浊、积雪、树都能变。
import { ctx } from './common.js';
import { solid, plant, rain, random } from './solid.js';

export const VAL = { x: 1.35, z: .72, y: -.46, low: -.235, high: .012 };
const GLSL = /* glsl */`
float mid(float z) { return .10 * sin(z * 3.1 + .4) + .05 * sin(z * 6.7); }
float surf(vec2 p) {
  float a = abs(p.x - mid(p.y)), n = fbm(p * 4.), back = smoothstep(.1, -.72, p.y);
  float h = -.275 + .16 * smoothstep(.13, .30, a) + .125 * smoothstep(.30, .40, a + .05 * (n - .5)); h += .05 * smoothstep(.02, .20, p.x - mid(p.y)) * smoothstep(.34, .22, a) * vn(vec2(p.y * 3., 2.)); // 一侧有浅滩
  h += (n - .45) * .05 * smoothstep(.36, .6, a); float hill = smoothstep(.42, 1.35, a + .10 * back); h += hill * (.16 + .34 * ridge(p * vec2(1.7, 2.1) + 5.)) * (.5 + .8 * back); return h;
}
float wat(vec2 p) { return abs(p.x - mid(p.y)) < .62 ? uLevel : -9.; }
#define FLOWC(p) vec2((p.x - mid(p.z)) * .9, (p.z - uAdv) * .9)
vec3 topc(vec3 p, vec3 n) {
  float a = fbm(p.xz * 6.), b = vn(p.xz * 60.), st = smoothstep(.82, .55, n.y), g = smoothstep(a * .75, a * .75 + .25, uVeg * 1.02); vec3 gr = mix(mix(vec3(.60, .52, .30), vec3(.70, .62, .38), a) * (.86 + .24 * b), grassy(p.xz), uLeafy);
  vec3 c = mix(bare(p.xz), gr, g); float gully = smoothstep(.60, .80, 1. - abs(2. * vn(vec2(p.x * 13., p.z * 13. + p.x * 4.)) - 1.)) * smoothstep(.05, .18, p.y); c *= 1. - .30 * gully * (1. - g);
  c = mix(c, mix(vec3(.50, .43, .35), vec3(.64, .56, .46), b), st * .5 * (1. - .6 * g)); c = mix(c, mix(vec3(.66, .58, .44), vec3(.76, .69, .55), b), smoothstep(.0, -.05, p.y) * .9);
  c = mix(c, c * vec3(.62, .60, .58), smoothstep(.03, .0, p.y - uLevel)); c = mix(c, vec3(.93, .96, 1.) * (.94 + .08 * b), uSnow * smoothstep(.25, .6, n.y) * smoothstep(a * .6, a * .6 + .3, uSnow * 1.1) * step(uLevel + .008, p.y)); return c;
}
vec3 cutc(vec3 p, float t) { vec3 c = strata(p.y - t * .6, vec2(p.x + p.z, p.y)); float g = smoothstep(.018, .010, t - p.y); return mix(c, mix(mix(vec3(.72, .56, .34), vec3(.34, .42, .18), uVeg), vec3(.95, .97, 1.), uSnow), g * step(-.02, t)); }
`;
export function valley() {
  const { stage } = ctx, m = solid({ box: VAL, glsl: GLSL, uniforms: { uLevel: -.1, uVeg: .7, uSnow: 0, uLeafy: 1 }, res: [300, 150] }), R = random(21), T = [], P = [];
  const mid = (z) => .10 * Math.sin(z * 3.1 + .4) + .05 * Math.sin(z * 6.7);
  for (let i = 0; i < 520; i++) { const x = -1.32 + 2.64 * R(), z = -.70 + 1.38 * R(), a = Math.abs(x - mid(z)); if (a < .45) continue; (a > .85 && R() < .7 ? P : T).push([x, z, .062 + .034 * R(), R()]); }
  const t = plant(m, 'tree', T, { amount: .7 }), p = plant(m, 'pine', P, { amount: .7 }), r = rain({ x0: -1.3, x1: 1.3, z0: -.7, z1: .7, top: .86, low: -.2, n: 1100 }); let speed = .5;
  stage.tick((dt) => { m.u.uTime.value += dt; m.u.uAdv.value += dt * (.05 + .42 * speed) * (1 - m.u.uIce.value); });
  return { ...m, rain: r, veg(v) { m.u.uVeg.value = v; t.amount(v); p.amount(v); stage.touch(); },
    /** q：流量 0—100；t：气温；s：含沙量 0—1 */
    state({ q, t: deg, s, wet }) { const u = m.u, k = Math.pow(Math.min(1, q / 96), .75); speed = k; u.uLevel.value = VAL.low + (VAL.high - VAL.low) * k; u.uFast.value = .25 + .75 * k; u.uMud.value = s; u.uIce.value = Math.min(1, Math.max(0, (.8 - deg) / 2.2)); u.uSnow.value = Math.min(1, Math.max(0, (.5 - deg) / 4)) * .95; const L = Math.min(1, Math.max(0, (deg - 4) / 9)); u.uLeafy.value = L; t.leaf(L); r.amount(deg < 0 ? 0 : Math.min(1, Math.pow(wet / 240, .8))); stage.touch(); } };
}
