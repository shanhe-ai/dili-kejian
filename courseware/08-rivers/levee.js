// 场景 3 的两个立体模型：地上河的横剖面；河流从山里流到平原的纵剖面。竖直方向 1 米 = 0.042。
import { ctx, clamp, lerp } from './common.js';
import { solid, plant, random, dots } from './solid.js';
import { BED } from './calc.js';

export const M = .042, LV = { x: 1.5, z: .62, y: -.46, half: .40, crest: .58 }; // half：河槽半宽；crest：堤顶中线到河心
const GLSL = /* glsl */`
float mid(float z) { return .05 * sin(z * 3.4 + 1.2); }
float shape(float a, float top) { return top - .95 * max(abs(a - ${LV.crest}) - .045, 0.); }
float base(float a) { return mix(${(BED.start * M).toFixed(3)}, 0., smoothstep(.24, ${LV.half.toFixed(2)}, a)); }
float gap(float z) { return uBreach * smoothstep(.17, .07, abs(z - .10 - .012 * sin(z * 60.))); }
float surf(vec2 p) {
  float x = p.x - mid(p.y), a = abs(x), top = uLevee; if (x > 0.) top = mix(top, min(top, .045), gap(p.y));
  float h = base(a); if (a < ${LV.crest}) h = max(h, uBed - .010 * smoothstep(.30, .0, a) - .012 * vn(vec2(p.x * 9., p.y * 7.)) * smoothstep(.0, .05, uBed - ${(BED.start * M).toFixed(3)}));
  h = max(h, shape(a, top) + .004 * (vn(p * 30.) - .5)); if (a > ${LV.crest} + .05) h += .016 * (fbm(p * 5.) - .45) * smoothstep(.68, .85, a); return h;
}
float wat(vec2 p) {
  float x = p.x - mid(p.y), w = uBed + uDeep; if (abs(x) < ${LV.crest}) return w;
  if (x < 0. || uFlood <= 0.) return -9.; float d = length(vec2(x - ${LV.crest}, (p.y - .10) * .9)), f = .060 * (1. - .25 * d) * smoothstep(0., .06, uFlood * 1.5 - d + .05 * (fbm(p * 5.) - .5)) - .02 * (1. - uFlood);
  return max(mix(f, w - .02, gap(p.y) * smoothstep(.26, .0, x - ${LV.crest} + .02)), f);
}
#define FLOWC(p) ((p.x - mid(p.z)) > ${LV.crest} ? vec2(p.z * .9, p.x * .9 - uTime * .22) : vec2((p.x - mid(p.z)) * 1.9, (p.z - uAdv) * .36))
vec3 topc(vec3 p, vec3 n) {
  float x = p.x - mid(p.z), a = abs(x), g = fbm(p.xz * 6.), b = vn(p.xz * 60.); vec3 c = grassy(p.xz);
  vec2 f = p.xz * vec2(5.2, 4.4); vec2 i = floor(f), q = fract(f); float k = h2(i + 3.); vec3 crop = k < .35 ? vec3(.74, .68, .28) : k < .7 ? vec3(.42, .58, .22) : vec3(.55, .63, .30); crop *= .90 + .12 * sin((k < .5 ? q.x : q.y) * 60.); float ridgeL = smoothstep(.05, .02, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y)));
  c = mix(c, mix(crop, vec3(.40, .46, .22), ridgeL) * (.9 + .16 * b), smoothstep(.86, .92, a));
  vec3 lv = mix(vec3(.56, .50, .30), vec3(.44, .52, .24), g) * (.9 + .2 * b); float onL = smoothstep(-.006, .006, shape(a, uLevee) - max(0., uBed) * step(a, ${LV.crest}) + .004); lv = mix(lv, vec3(.74, .66, .50), smoothstep(.05, .035, abs(a - ${LV.crest})) * .8); c = mix(c, lv, onL * step(.30, a));
  vec3 sandc = mix(vec3(.74, .62, .42), vec3(.84, .72, .52), g) * (.92 + .12 * b); c = mix(c, sandc, (1. - onL) * step(a, ${LV.crest}));
  c = mix(c, vec3(.55, .42, .27), gap(p.z) * step(0., x) * smoothstep(.24, .0, abs(a - ${LV.crest}))); c = mix(c, c * .62, smoothstep(.02, .0, p.y - wat(p.xz)) * step(0., wat(p.xz) + 2.)); return c;
}
vec3 cutc(vec3 p, float t) {
  float x = p.x - mid(p.z), a = abs(x), y = p.y, b0 = a < ${LV.crest} ? base(a) : 0.; vec3 c = strata(y, vec2(p.x + p.z, y));
  if (y > b0 && a < ${LV.crest} + .5) {
    float L = y + .95 * max(abs(a - ${LV.crest}) - .045, 0.), dl = ${(BED.lift * M).toFixed(4)}, k = (L - ${(1.2 * M).toFixed(4)}) / dl; float silt = (y - ${(BED.start * M).toFixed(3)}) / .034; bool lev = L <= uLevee + .01 && (a > ${LV.crest} || y > uBed || y > -.02 && shape(a, ${(1.2 * M).toFixed(4)} + dl * max(0., ceil((y + ${((BED.water + BED.spare - 1.2) * M - .012).toFixed(4)}) / dl))) > y);
    if (lev) { float i = floor(max(k, -1.)), f = fract(k); c = mix(vec3(.52, .40, .27), vec3(.64, .50, .33), mod(i + 2., 2.)); c *= (.93 + .12 * vn(p.xy * vec2(60., 60.))); if (k > 0.) c *= 1. - .35 * (1. - smoothstep(.0, .10, f)); }
    else { float i = floor(silt + .25 * vn(vec2(p.x * 5., 1.))), f = fract(silt + .25 * vn(vec2(p.x * 5., 1.))); c = mix(vec3(.90, .76, .50), vec3(.80, .62, .36), mod(i, 2.)) * (.92 + .16 * vn(p.xy * vec2(120., 160.))); c *= 1. - .16 * (1. - smoothstep(0., .14, f)); }
  }
  float g = smoothstep(.014, .007, t - y) * step(${LV.crest} + .1, a); return mix(c, vec3(.36, .46, .20), g);
}
`;
export function levee() {
  const { stage } = ctx, m = solid({ box: LV, glsl: GLSL, uniforms: { uBed: BED.start * M, uLevee: 1.2 * M, uDeep: BED.water * M, uBreach: 0, uFlood: 0 }, res: [360, 150] }), R = random(8), T = [], H = [];
  for (let i = 0; i < 400 && H.length < 15; i++) { const s = i % 2 ? 1 : -1, x = s * (.98 + .44 * R()), z = -.52 + 1.04 * R(); if (H.every((q) => Math.hypot(q[0] - x, q[1] - z) > .12)) H.push([x, z, .075, 0]); }
  for (let i = 0; i < 300 && T.length < 46; i++) { const s = i % 2 ? 1 : -1, x = s * (.90 + .56 * R()), z = -.58 + 1.14 * R(); if (H.every((q) => Math.hypot(q[0] - x, q[1] - z) > .085)) T.push([x, z, .058 + .022 * R(), 0]); }
  plant(m, 'house', H); plant(m, 'tree', T); let fast = .3; stage.tick((dt) => { m.u.uTime.value += dt; m.u.uAdv.value += dt * (.04 + .55 * fast); });
  return { ...m, speed(v) { fast = v; m.u.uFast.value = .15 + .55 * v; }, /** 河床、堤顶，单位米 */ put(bed, lev) { m.u.uBed.value = bed * M; m.u.uLevee.value = lev * M; stage.touch(); } };
}

// ---------- 纵剖面：从山里到平原 ----------
export const RUN = { x: 1.5, z: .55, y: -.40 };
const LONG = /* glsl */`
float bedLine(float x) { float u = clamp((x + 1.5) / 3., 0., 1.); return mix(.52 * pow(1. - smoothstep(-.05, .52, u), 1.35), .52 * pow(1. - u, 1.5), uTilt * .72) - .02; }
float silt(float x) { return uSilt * smoothstep(-.28 + uTilt * .7, .25 + uTilt * .9, x) * (1. - .35 * smoothstep(.6, 1.5, x)) * (1. - .10 * vn(vec2(x * 9., 1.))); }
float bank(float z) { return smoothstep(.06, -.10, z + .03 * sin(z * 9.)); } // 靠正面的一半是河，后面是岸
float surf(vec2 p) { float b = bedLine(p.x), w = .02 * sin(p.x * 5.), r = smoothstep(.10 + w, -.06 + w, p.y); float hill = smoothstep(.15, -1.1, p.x) * smoothstep(.1, -.5, p.y); return mix(b + silt(p.x) - .004 * vn(p * 30.), b + .155 + .02 * fbm(p * 5.) + hill * (.10 + .42 * ridge(p * vec2(2.1, 2.6) + 2.)), r); }
float wat(vec2 p) { return bedLine(p.x) + silt(p.x) + .115 - .03 * smoothstep(0., -1., p.x); }
#define FLOWC(p) vec2(p.z * 1.2, p.x * .8 - uAdv * mix(1.6, .55, smoothstep(-.4, .25, p.x) * (1. - uTilt)))
vec3 topc(vec3 p, vec3 n) { float g = fbm(p.xz * 6.), b = vn(p.xz * 60.), up = smoothstep(.1, -.9, p.x); vec3 c = mix(grassy(p.xz), bare(p.xz), up * .85); c = mix(c, mix(vec3(.54, .44, .33), vec3(.68, .56, .42), b), smoothstep(.82, .55, n.y) * .7); float w = wat(p.xz); return mix(c, vec3(.78, .66, .46) * (.9 + .16 * b), smoothstep(.035, .0, p.y - w)); }
vec3 cutc(vec3 p, float t) { float b = bedLine(p.x); vec3 c = strata(p.y - b * .8, vec2(p.x, p.y)); if (p.z > .1 && p.y > b) { float k = (p.y - b) / .026 + .3 * vn(vec2(p.x * 6., 1.)); c = mix(vec3(.90, .76, .50), vec3(.80, .62, .36), mod(floor(k), 2.)) * (.92 + .16 * vn(p.xy * vec2(120., 160.))); } else if (p.z < .1) c = mix(c, vec3(.40, .46, .22), smoothstep(.014, .007, t - p.y)); return c; }
`;
export function longRun() {
  const { stage } = ctx, m = solid({ box: RUN, glsl: LONG, uniforms: { uTilt: 0, uSilt: 0 }, res: [360, 110] }), R = random(12), u = m.u; u.uMud.value = .75; u.uFast.value = .8;
  const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bed = (x) => { const k = clamp((x + 1.5) / 3, 0, 1); return lerp(.52 * Math.pow(1 - ss(-.05, .52, k), 1.35), .52 * Math.pow(1 - k, 1.5), u.uTilt.value * .72) - .02; }, silt = (x) => u.uSilt.value * ss(-.28 + u.uTilt.value * .7, .25 + u.uTilt.value * .9, x) * (1 - .35 * ss(.6, 1.5, x)) * .95;
  /** 各处的流速，0—1 */ const speed = (x) => lerp(1, lerp(.26, .86, u.uTilt.value), ss(-.45, .30, x));
  const N = 620, d = dots(N, { size: 8, color: '#f6cf86', edge: .4 }), P = Array.from({ length: N }, () => ({ x: -1.5 + 3 * R(), h: .08 + .84 * R(), w: R(), rest: 0, v: R() })); let load = 1;
  stage.tick((dt) => {
    u.uTime.value += dt; u.uAdv.value += dt * .5; let settled = 0;
    for (let i = 0; i < N; i++) {
      const p = P[i], s = speed(p.x), deep = .115 - .03 * ss(0, -1, p.x); if (i >= N * load) { d.size[i] = 0; continue; }
      if (p.rest > 0) { p.rest -= dt; if (p.rest <= 0) { p.x = -1.5; p.h = .1 + .8 * R(); } } else { p.x += dt * .55 * s * (.8 + .4 * p.v); const fall = clamp((.62 - s) * 1.1, 0, 1); p.h += dt * (-fall * (.35 + .5 * p.w) + (fall > 0 ? 0 : .5 * (R() - .5))); p.h = clamp(p.h, 0, .92); if (p.h <= 0 && fall > 0) { p.rest = 2.2 + 2 * R(); settled++; } if (p.h <= 0.04 && fall <= 0) p.h = .06; if (p.x > 1.5) { p.x = -1.5; p.h = .1 + .8 * R(); } }
      d.size[i] = .8 + .5 * p.w; d.data[i * 3] = p.x; d.data[i * 3 + 1] = bed(p.x) + silt(p.x) + .008 + p.h * (deep - .014); d.data[i * 3 + 2] = RUN.z + .006;
    }
    d.update(); if (m.onSettle) m.onSettle(dt, settled);
  });
  return Object.assign(m, { bed, silt, speed, load(v) { load = v; } });
}
