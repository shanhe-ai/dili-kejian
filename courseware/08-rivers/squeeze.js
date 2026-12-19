// 场景 5 的河段：两道堤把河水夹在中间，堤可以左右移，河床会被冲深或淤高。竖直 1 米 = 0.05，水平 1 米 = 1/560。
import { ctx, clamp } from './common.js';
import { solid, plant, random, dots } from './solid.js';
import { SQ } from './calc.js';

export const VM = .05, HM = 1 / 560, SZ = { x: 1.5, z: .62, y: -.50, bed: -.07, slope: 1.5, crest: .035 };
export const halfOf = (b) => b / 2 * HM; // 河底宽 → 河底半宽
/** 堤顶中线到河心的距离 */
export const crestAt = (b, top) => halfOf(b) + (top - SZ.bed) / SZ.slope + SZ.crest;
const GLSL = /* glsl */`
float dike(float a, float c, float top, float k) { return top - k * max(abs(a - c) - ${SZ.crest.toFixed(3)}, 0.); }
float inner() { return uHalf + (uTop - (${SZ.bed.toFixed(3)})) / ${SZ.slope.toFixed(2)} + ${SZ.crest.toFixed(3)}; }
float surf(vec2 p) {
  float a = abs(p.x), c = inner(), n = fbm(p * vec2(6., 4.)), h;
  if (a < c) h = max(uBed + .012 * (n - .5) * smoothstep(0., .05, uHalf - a + .05), ${SZ.bed.toFixed(3)} + (a - uHalf) * ${SZ.slope.toFixed(2)}); else h = .014 * (fbm(p * 5.) - .45);
  h = a < c ? min(h, uTop) : max(h, dike(a, c, uTop, 1.25)); if (uOuter > 0.) h = max(h, dike(a, 1.26, uOuter, 1.3)); return h;
}
float wat(vec2 p) { float a = abs(p.x), c = inner(); if (a < c) return uLevel; return uSide > -.5 && a < 1.26 ? uSide : -9.; }
#define FLOWC(p) vec2(p.x * 1.9, (p.z - uAdv) * .34)
vec3 topc(vec3 p, vec3 n) {
  float a = abs(p.x), c = inner(), g = fbm(p.xz * 6.), b = vn(p.xz * 60.); vec2 f = p.xz * vec2(5.2, 4.4), i = floor(f), q = fract(f); float k = h2(i + 3.); vec3 crop = k < .35 ? vec3(.74, .68, .28) : k < .7 ? vec3(.42, .58, .22) : vec3(.55, .63, .30); crop *= .9 + .12 * sin((k < .5 ? q.x : q.y) * 60.);
  float far = uOuter > 0. ? 1.40 : c + .28; vec3 land = mix(grassy(p.xz), crop * (.9 + .16 * b), smoothstep(.0, .06, a - far) * .9); vec3 lv = mix(vec3(.56, .50, .30), vec3(.44, .53, .24), g) * (.9 + .2 * b); lv = mix(lv, vec3(.76, .68, .52), smoothstep(.034, .022, abs(a - c)) * .9);
  vec3 col = mix(land, lv, step(a, c + .26) * step(.012, p.y)); if (uOuter > 0.) { vec3 l2 = mix(lv, vec3(.76, .68, .52), smoothstep(.034, .022, abs(a - 1.26)) * .9); col = mix(col, l2, step(abs(a - 1.26), .24) * step(.012, p.y)); }
  vec3 sandc = mix(vec3(.74, .62, .42), vec3(.86, .74, .53), g) * (.9 + .14 * b); col = mix(col, sandc, step(a, c) * smoothstep(.04, .0, p.y - uBed)); float w = wat(p.xz); return mix(col, col * .66, smoothstep(.02, .0, p.y - w) * step(-1., w));
}
vec3 cutc(vec3 p, float t) {
  float a = abs(p.x), c = inner(), y = p.y; vec3 col = strata(y, vec2(p.x + p.z, y)); float bowl = -.40 + .05 * fbm(vec2(p.x * 2., 3.)) + .42 * smoothstep(1.0, 1.36, a);
  if (y > bowl && y < .0) { float k = (y + .6) / .036 + .3 * vn(vec2(p.x * 5., 1.)); col = mix(vec3(.90, .76, .50), vec3(.80, .62, .36), mod(floor(k), 2.)) * (.92 + .16 * vn(p.xy * vec2(120., 160.))); col *= 1. - .14 * (1. - smoothstep(0., .14, fract(k))); }
  if (y > .0) { float k = y / .05; col = mix(vec3(.52, .40, .27), vec3(.62, .48, .32), mod(floor(k), 2.)) * (.93 + .12 * vn(p.xy * 60.)); }
  return mix(col, vec3(.38, .46, .21), smoothstep(.014, .007, t - y) * step(c - .02, a));
}
`;
export function channel({ outer = 0, top = .24, trees = true } = {}) {
  const { stage } = ctx, m = solid({ box: SZ, glsl: GLSL, uniforms: { uHalf: 1, uBed: SZ.bed, uLevel: 0, uTop: top, uOuter: outer, uSide: -1 }, res: [380, 110] }), u = m.u, R = random(14), T = [], H = [];
  if (trees && outer) for (let i = 0; i < 200 && T.length < 14; i++) { const s = i % 2 ? 1 : -1; T.push([s * (1.43 + .05 * R()), -.56 + 1.1 * R(), .06, 0]); } if (T.length) plant(m, 'tree', T); if (H.length) plant(m, 'house', H);
  u.uMud.value = .5; const st = { v: 1.5, act: 0 };
  // 泥沙：冲刷时从河底卷起来被带走，淤积时往下沉
  const N = 420, d = dots(N, { size: 8, color: '#f7d28c', edge: .4 }), P = Array.from({ length: N }, () => ({ x: R() * 2 - 1, h: R(), w: R(), p: R() * 6.28 }));
  stage.tick((dt) => {
    u.uTime.value += dt; u.uAdv.value += dt * .16 * Math.pow(st.v, 1.7); u.uFast.value = clamp((st.v - .9) / 2.2, .1, .75); const bed = u.uBed.value, lv = u.uLevel.value, lift = clamp(st.act, 0, 1), sink = clamp(-st.act, 0, 1);
    for (let i = 0; i < N; i++) { const q = P[i], on = i < N * (.16 + .84 * Math.max(lift, sink * .6)); if (!on) { d.size[i] = 0; continue; }
      if (lift > .02) { q.h += dt * (.25 + .8 * q.w) * (.4 + lift); if (q.h > .96) { q.h = 0; q.x = Math.random() * 2 - 1; } } else if (sink > .02) { q.h -= dt * (.12 + .25 * q.w); if (q.h < 0) { q.h = .95; q.x = Math.random() * 2 - 1; } } else q.h += (clamp(.06 + .10 * q.w, 0, 1) - q.h) * dt * 1.5;
      const y = bed + .012 + q.h * (lv - bed - .026), w = u.uHalf.value + Math.max(0, y - SZ.bed) / SZ.slope - .02, below = SZ.bed - y; d.size[i] = .75 + .5 * q.w; d.data[i * 3] = q.x * (below > 0 ? Math.max(.02, u.uHalf.value - .02 - below / SZ.slope) : w) + .008 * Math.sin(u.uTime.value * 3 + q.p) * lift; d.data[i * 3 + 1] = y; d.data[i * 3 + 2] = SZ.z + .006; }
    d.update();
  });
  return Object.assign(m, { st, /** 河底宽、河床升降、水面高度（米） */ put(b, bed, level) { u.uHalf.value = halfOf(b); u.uBed.value = SZ.bed + bed * VM; u.uLevel.value = SZ.bed + level * VM; stage.touch(); } });
}
