// 地块的着色器：地面、侧壁、剖切面、水面。高度、水位等每格的数据放在浮点纹理里，按格点精确读取。
const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uA, uC, uM, uNoise, uBake; uniform vec2 uGrid, uSize; uniform float uTime, uFloor, uPx;
uniform vec4 uCut; uniform float uCutOn;
ivec2 cellOf(vec2 p) { return ivec2(floor((p / uSize + .5) * (uGrid - 1.) + .5)); }
vec4 A(ivec2 c) { return texelFetch(uA, clamp(c, ivec2(0), ivec2(uGrid) - 1), 0); }
vec2 uvOf(vec2 p) { return ((p / uSize + .5) * (uGrid - 1.) + .5) / uGrid; }
vec4 tn(vec2 p) { return texture(uNoise, p); }
#define cutAway(p) if (uCutOn > .5 && dot(uCut.xy, (p).xz) > uCut.z) discard
`;
const STRATA = /* glsl */`
uniform vec3 uRock[4]; uniform float uTilt, uMix;
vec3 strata(vec3 p) { // 基岩：厚薄不一的岩层，微微倾斜
  float y = p.y - uTilt * p.x - .02 * p.z + .010 * (tn(p.xz * .35).r - .5) + .012 * (tn(vec2(p.x * .5 + p.z * .3, .3)).g - .5), k = y * 21. + 40., a = fract(sin(floor(k) * 12.9898) * 43758.5), b = fract(sin(floor(k + 1.) * 12.9898) * 43758.5), f = smoothstep(.82, 1., fract(k)), q = mix(a, b, f);
  vec3 c = q < .33 ? mix(uRock[0], uRock[1], q * 3.) : q < .66 ? mix(uRock[1], uRock[2], q * 3. - 1.) : mix(uRock[2], uRock[3], q * 3. - 2.);
  float fine = tn(vec2(p.x * .9 + p.z * .7, y * 9.)).b; c *= .84 + .32 * fine; c *= 1. - .30 * smoothstep(.90, .99, fract(k)) * smoothstep(1.02, .99, fract(k) + .0); return c * (.90 + .2 * tn(vec2(p.x + p.z, p.y) * 3.1).a); }
`;
export const groundVert = /* glsl */`${HEAD}
varying vec3 vP, vN; varying vec4 vA, vC, vM;
void main() { ivec2 c = cellOf(position.xz); vA = A(c); vC = texelFetch(uC, c, 0); vM = texelFetch(uM, c, 0); vec2 e = uSize / (uGrid - 1.);
  float l = A(c - ivec2(1, 0)).r, r = A(c + ivec2(1, 0)).r, t = A(c - ivec2(0, 1)).r, b = A(c + ivec2(0, 1)).r; vN = normalize(vec3((l - r) / (2. * e.x), 1., (t - b) / (2. * e.y)));
  vP = vec3(position.x, vA.r, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
// uA：地面、基岩面、水面、新近堆积；uC：流速 x、流速 z、植被、农田；uM：侵蚀高亮、堆积高亮、粗颗粒、湿润
export const groundFrag = /* glsl */`${HEAD}${STRATA}
varying vec3 vP, vN; varying vec4 vA, vC, vM; uniform vec3 uGrassA, uGrassB, uForest, uSand, uMudC, uSun; uniform float uDry, uLine, uStep, uPulse, uPlain; uniform vec3 uEro, uDep;
float ln(float v, float w) { float f = max(fwidth(vP.y), 1e-6); return 1. - smoothstep(w * uPx - .5, w * uPx + .6, abs(v) / f); }
void main() {
  cutAway(vP); vec2 p = vP.xz; vec4 a = tn(p * .55), b = tn(p * 2.3 + .31), d = tn(p * 7.7 + .17); vec3 n = normalize(vN + vec3(d.r + b.r - 1., 0., d.g + b.g - 1.) * .30); float sl = 1. - normalize(vN).y, under = smoothstep(-.001, .004, vA.b - vP.y);
  vec3 rock = strata(vP) * (.86 + .3 * b.b);
  vec3 grass = mix(uGrassA, uGrassB, smoothstep(.30, .70, a.r * .6 + b.g * .4)); grass = mix(grass, uForest, smoothstep(.46, .66, a.b * .55 + b.r * .45) * .75 * vC.b); grass *= .84 + .32 * d.b;
  vec3 scrub = mix(vec3(.70, .58, .42), vec3(.60, .48, .34), a.g); scrub *= .86 + .28 * d.b; scrub = mix(scrub, vec3(.40, .42, .28), smoothstep(.66, .78, d.r) * .5); grass = mix(grass, scrub, uDry);
  float rk = smoothstep(.10, .26, sl + (b.r - .5) * .16 + (d.g - .5) * .06) * (1. - .8 * vA.a); vec3 c = mix(grass, rock, rk);
  vec3 sand = mix(uSand, uSand * vec3(.86, .84, .80), b.b) * (.86 + .28 * d.r); float peb = smoothstep(.60, .74, d.a) * vM.b; sand = mix(sand, vec3(.58, .56, .53) * (.8 + .5 * d.r), peb * .85); float s = smoothstep(.22, .60, vA.a + (b.g - .5) * .38 + (d.b - .5) * .14); c = mix(c, sand, s * (1. - smoothstep(.22, .40, sl)));
  if (vC.a > .01) { // 农田
    vec2 q = p * mat2(.96, -.28, .28, .96) * vec2(27., 17.); q.x += .5 * floor(mod(q.y, 2.)); vec2 id = floor(q), g = abs(fract(q) - .5); float r = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5), r2 = fract(r * 17.3);
    vec3 f = r < .24 ? vec3(.74, .68, .38) : r < .58 ? vec3(.52, .62, .30) : r < .86 ? vec3(.41, .55, .27) : vec3(.62, .53, .36); f *= .90 + .10 * step(.5, fract((r2 < .5 ? q.x : q.y) * 6.)); f = mix(f, vec3(.36, .42, .22), step(.45, max(g.x, g.y))); c = mix(c, f * (.9 + .2 * d.b), smoothstep(.45, .55, vC.a) * (1. - rk) * (1. - s)); }
  vec3 bed = mix(uMudC, uMudC * 1.25, b.r) * (.8 + .35 * d.r); c = mix(c, bed, under * .85); c = mix(c, c * .70, vM.a * (1. - under));
  float near = smoothstep(.0075, .0, abs(vP.y - vA.b)) * step(vA.b, vP.y + .02); c = mix(c, c * .78, near * .8); // 水边的湿土
  vec4 k = texture(uBake, uvOf(p)); float lit = max(dot(n, uSun), 0.) * k.g, ao = k.r;
  float fill = max(dot(n, normalize(vec3(.55, .35, .75))), 0.);
  c *= (vec3(.50, .53, .60) * (.45 + .55 * ao) + vec3(.80, .73, .60) * lit + vec3(.36, .31, .25) * fill * (.35 + .65 * ao) * (.35 + .65 * rk)) * mix(.80, 1., ao) * 1.08;
  float gl = .60 + .40 * sin(uTime * 4.2) * uPulse; c = mix(c, uEro, clamp(vM.r, 0., 1.) * gl * .80); c = mix(c, uDep, clamp(vM.g, 0., 1.) * gl * .78);
  if (uLine > 0.) { float m = (fract(vP.y / uStep + .5) - .5) * uStep, M = (fract(vP.y / uStep / 5. + .5) - .5) * uStep * 5.; c = mix(c, vec3(1., .95, .82), max(ln(m, 1.) * smoothstep(4., 9., uStep / max(fwidth(vP.y), 1e-6) / uPx), ln(M, 1.9)) * uLine); }
  gl_FragColor = vec4(c, 1.); }`;
// 侧壁和剖切面：position.xz 平面位置，aV 从底到顶；剖切面的顶面高度由 aT（地面、基岩、水面）给出
export const wallVert = /* glsl */`${HEAD}
attribute float aV; attribute vec3 aT; uniform float uFace, uWater; varying vec3 vP, vT;
void main() { vT = uFace > .5 ? aT : A(cellOf(position.xz)).rgb; float lo = uWater > .5 ? min(vT.r, vT.b) : uFloor, hi = uWater > .5 ? max(vT.r, vT.b) : vT.r; vP = vec3(position.x, mix(lo, hi, aV), position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
export const wallFrag = /* glsl */`${HEAD}${STRATA}
varying vec3 vP, vT; uniform float uFace, uWater, uShade, uCoarse, uBands; uniform vec3 uAllu, uAlluB; uniform vec4 uWaterC;
void main() {
  if (uFace < .5) cutAway(vP); float d = vT.r - vP.y;
  if (uWater > .5) { if (vT.b <= vT.r + .0004) discard; float f = (vT.b - vP.y); gl_FragColor = vec4(mix(uWaterC.rgb * 1.5, uWaterC.rgb * .72, smoothstep(0., .05, f)) + .10 * smoothstep(.0035, .0, f), .90); return; }
  vec3 c = strata(vP); float up = vP.y - vT.g; vec2 q = vec2(vP.x + vP.z * 1.31, vP.y);
  if (up > 0.) { // 松散的河流堆积物：粗的砾石和细的泥沙，一层一层
    vec4 e = tn(q * vec2(6., 9.)), g = tn(q * vec2(11., 17.)); float k = up * uBands + .5 * (tn(vec2(q.x * .6, .7)).r - .5), y = fract(k), band = fract(sin(floor(k) * 78.233) * 43758.5);
    vec3 fine = mix(uAllu, uAlluB, band) * (.88 + .22 * tn(vec2(q.x * 1.2, q.y * 26.)).r); fine *= 1. - .28 * smoothstep(.86, .98, y); vec3 coarse = mix(vec3(.50, .45, .38), mix(vec3(.74, .70, .64), vec3(.58, .60, .62), e.g), smoothstep(.48, .60, e.a * .6 + g.a * .4)) * (.8 + .4 * g.r);
    c = mix(fine, coarse, smoothstep(uCoarse + .003, uCoarse - .003, vP.y)); c = mix(c, vec3(.16, .12, .10), .7 * smoothstep(.0018, .0, up)); }
  c = mix(c, vec3(.27, .33, .16), .85 * smoothstep(.0065, .003, d) * step(vT.b, vT.r)); c = mix(c, vec3(1., .88, .58), smoothstep(.0020, .0008, d) * uFace * .9);
  c *= uShade * mix(.62, 1., smoothstep(uFloor, uFloor + .14, vP.y)); gl_FragColor = vec4(c, 1.); }`;
export const waterVert = /* glsl */`${HEAD}
varying vec3 vP; varying float vG; varying vec2 vF;
void main() { ivec2 c = cellOf(position.xz); vec4 a = A(c); vG = a.r; vF = texelFetch(uC, c, 0).rg; vP = vec3(position.x, a.b, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
export const waterFrag = /* glsl */`${HEAD}
varying vec3 vP; varying float vG; varying vec2 vF; uniform vec3 uEye, uSun; uniform vec4 uWaterC; uniform vec3 uShallow; uniform float uSpeed, uMurk;
void main() {
  cutAway(vP); float d = vP.y - vG; if (d <= 0.) discard; vec2 f = vF * uSpeed, p = vP.xz; float sp = length(vF);
  float t = uTime * .55, h0 = fract(t), h1 = fract(t + .5), w = abs(h0 * 2. - 1.); vec2 dir = sp > .001 ? vF / sp : vec2(1., 0.);
  vec2 q = vec2(dot(p, dir), dot(p, vec2(-dir.y, dir.x))); // 波纹顺着水流拉长
  vec4 a = tn((p - f * (h0 - .5) * .10) * 5.1), b = tn((p - f * (h1 - .5) * .10) * 5.1 + .37); vec4 m = mix(a, b, w); vec4 s = mix(tn((p - f * (h0 - .5) * .12) * 13.), tn((p - f * (h1 - .5) * .12) * 13. + .21), w);
  vec3 n = normalize(vec3((m.r + s.r - 1.) * .34, 1., (m.g + s.g - 1.) * .34)), e = normalize(uEye - vP); float fr = pow(1. - max(dot(e, n), 0.), 4.), k = 1. - exp(-d / mix(.022, .008, uMurk));
  vec3 c = mix(uShallow, uWaterC.rgb, k); c *= .90 + .24 * m.b; c = mix(c, vec3(.62, .76, .90), fr * .55); c += vec3(1., .95, .8) * pow(max(dot(reflect(-uSun, n), e), 0.), 70.) * .5;
  c = mix(c, vec3(.93, .97, 1.), smoothstep(.60, .76, s.b * .5 + m.a * .5) * smoothstep(.25, 1.1, sp) * .55); c = mix(c, vec3(.95), smoothstep(.0022, .0, d) * .35);
  gl_FragColor = vec4(c, mix(.62, .95, max(k, uMurk * .8)) * uWaterC.a); }`;
/** 阴影和凹处的明暗，高度变了才算一次。r：天空遮挡，g：阳光 */
export const bakeFrag = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uA; uniform vec2 uGrid; uniform vec3 uSun; uniform float uCell; varying vec2 vUv;
float H(vec2 c) { return texelFetch(uA, ivec2(clamp(c, vec2(0.), uGrid - 1.)), 0).r; }
void main() { vec2 c = floor(vUv * uGrid); float h = H(c) + .0015, o = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .3; vec2 v = vec2(cos(a), sin(a)); float m = 0.; for (int j = 0; j < 4; j++) { float r = j == 0 ? 2. : j == 1 ? 5. : j == 2 ? 11. : 22.; m = max(m, (H(c + floor(v * r + .5)) - h) / (r * uCell)); } o += 1. - m / sqrt(1. + m * m); }
  vec2 s = uSun.xz / length(uSun.xz); float tn = uSun.y / length(uSun.xz), l = 1.; for (int i = 1; i <= 34; i++) { float r = float(i) * 1.7; l = min(l, 1. - smoothstep(0., .010 + r * uCell * .06, H(c + floor(s * r + .5)) - h - r * uCell * tn)); }
  gl_FragColor = vec4(o / 8., mix(.22, 1., l), 0., 1.); }`;
export const propVert = /* glsl */`attribute vec3 aC; varying vec3 vC, vN; varying float vY; void main() { vec4 q = instanceMatrix * vec4(position, 1.); vY = q.y; vC = aC;
#ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
#endif
  vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * q; }`;
export const propFrag = /* glsl */`precision highp float; varying vec3 vC, vN; uniform vec3 uSun; void main() { float l = max(dot(normalize(vN), uSun), 0.); gl_FragColor = vec4(vC * (vec3(.46, .52, .62) + vec3(.86, .78, .64) * l), 1.); }`;
