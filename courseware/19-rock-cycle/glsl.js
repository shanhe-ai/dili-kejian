// 着色器：地面、剖面、海水。同一组函数给顶面和剖面上色，所以处处对得上。
// 高度图四个通道：r 地面高度，g 松散沉积物的厚度，b（模型 0 世界）没有火山和新沉积物时的地面 /（模型 1 演化）累计抬升量，a 汇水量。
export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uH; uniform vec2 uHN; uniform float uT, uFlat, uYb, uPxk, uPx; uniform vec2 uBox; uniform int uModel;
uniform float uHot, uVol, uHi, uHiK, uMelt, uPipe; uniform vec4 uMark;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
vec4 at4(vec2 p) { vec2 q = (p / uBox * .5 + .5) * (uHN - 1.) + .5; return texture(uH, q / uHN); }
float hAt(vec2 p) { return at4(p).r; }
float bell(float x, float c, float w) { x = (x - c) / w; return exp(-x * x); }
float ln(float d, float w, float px) { return 1. - smoothstep(w - px * .5, w + px, abs(d)); }
vec3 cell(vec2 p) { vec2 i = floor(p), f = fract(p); vec3 b = vec3(9.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h2(i + g), h2(i + g + 7.3)) * .7 + .15, r = g + o - f; float d = dot(r, r); if (d < b.x) { b.y = b.x; b.x = d; b.z = h2(i + g + 3.1); } else if (d < b.y) b.y = d; } return vec3(sqrt(b.x), sqrt(b.y), b.z); }
// 岩石花纹。type：0 砾岩 1 砂岩 2 页岩 3 石灰岩 5 花岗岩 6 玄武岩和火山灰 7 变质岩 8 松散沉积物
vec3 lith(float type, vec2 q, vec3 c, float px) {
  if (uFlat > .5) { // 平面剖面图：教材和试卷上的岩性符号
    float a = 0.; vec2 s, f;
    if (type < .5) { s = q * vec2(17., 22.); s.x += .5 * mod(floor(s.y), 2.); f = fract(s) - .5; a = ln(length(f * vec2(1.25, 1.)) - .27, .035, px * 22.); }
    else if (type < 1.5) { s = q * vec2(26., 34.); s.x += .5 * mod(floor(s.y), 2.); a = 1. - smoothstep(.1, .1 + px * 34., length(fract(s) - .5)); }
    else if (type < 2.5) { s = q * vec2(11., 30.); s.x += .5 * mod(floor(s.y), 2.); f = fract(s) - .5; a = ln(f.y, .04, px * 30.) * step(abs(f.x), .3); }
    else if (type < 3.5) { s = q * vec2(9., 17.); a = max(ln(fract(s.y) - .5, .022, px * 17.), ln(fract(q.x * 9. + .5 * mod(floor(s.y - .5), 2.)) - .5, .012, px * 9.)); }
    else if (type < 5.5) { s = q * 13.; s.x += .5 * mod(floor(s.y), 2.); f = fract(s) - .5; a = max(ln(f.y, .035, px * 13.) * step(abs(f.x), .24), ln(f.x, .035, px * 13.) * step(abs(f.y), .24)); }
    else if (type < 6.5) { s = q * vec2(14., 15.); s.x += .5 * mod(floor(s.y), 2.); f = fract(s) - .5; a = ln(abs(f.x) * 1.5 - f.y - .18, .05, px * 20.) * step(abs(f.x), .22); }
    else if (type < 7.5) { float w = q.y * 22. + .9 * sin(q.x * 16.); a = ln(fract(w) - .5, .04, px * 24.) * step(.22, fract(q.x * 5. + floor(w) * .37)); }
    else { vec3 e = cell(q * vec2(40., 50.)); a = 1. - smoothstep(.16, .16 + px * 50., e.x); }
    return mix(mix(c, vec3(1.), .34), vec3(.11, .17, .25), a * .6);
  }
  float g = vn(q * 190.), n = fbm(q * vec2(9., 26.)), fade = 1. - smoothstep(.002, .006, px);
  if (type < .5) { vec3 e = cell(q * vec2(34., 42.)); float p = 1. - smoothstep(.30, .42, e.x); c = mix(c * .80, mix(c * 1.2, vec3(.86, .83, .78), e.z * .35) * (.82 + .3 * e.z), p); }
  else if (type < 1.5) { c *= .97 + .05 * sin(q.y * 60. + 3. * vn(q * vec2(5., 2.))) + .14 * (g - .5) * fade; }
  else if (type < 2.5) { c *= .80 + .36 * vn(vec2(q.x * 2.5, q.y * 130.)); }
  else if (type < 3.5) { float r = floor(q.y * 17.), jx = q.x * 6. + h2(vec2(r, 2.)) * 5.; c *= .97 + .13 * (h2(vec2(floor(jx), r)) - .5) + .1 * (n - .5); c *= 1. - .24 * ln(fract(q.y * 17.) - .02, .03, .05); c *= 1. - .22 * ln(fract(jx) - .5, .008, .014); }
  else if (type < 5.5) { // 花岗岩：肉眼看得见的晶体
    vec3 e = cell(q * 78.); vec3 k = e.z < .20 ? vec3(.16, .15, .17) : e.z < .50 ? c * 1.16 : e.z < .78 ? vec3(.90, .86, .84) : vec3(.66, .65, .68); c = mix(c * .96, k * (.86 + .24 * n), fade * .85); c *= 1. - .12 * smoothstep(.1, 0., e.y - e.x) * fade; c *= .90 + .2 * n; }
  else if (type < 6.5) { float m = vn(q * 80. + 9.); c *= .84 + .32 * n; c = mix(c, c * .40, smoothstep(.70, .80, m) * fade); }
  else if (type < 7.5) { float w = q.y * 46. + 2.2 * sin(q.x * 9. + 3. * vn(q * 3.)) + 1.6 * vn(q * vec2(7., 12.)); float b = h2(vec2(floor(w), 4.)); c *= .80 + .42 * b; c = mix(c, vec3(.90, .90, .88), step(.80, b) * .55); c *= 1. - .25 * ln(fract(w) - .02, .04, .10); }
  else { vec3 e = cell(q * vec2(90., 110.)); c *= .82 + .30 * e.z * fade + .1 * (g - .5); c *= 1. - .3 * smoothstep(.42, .6, e.x) * fade; }
  return c * (.93 + .14 * n);
}
vec3 lava(vec2 q) { float n = fbm(q * 7. + vec2(uT * .05, -uT * .09)), m = vn(q * 30. - vec2(0., uT * .7)); return mix(vec3(.78, .16, .04), vec3(1., .72, .24), smoothstep(.22, .78, n + .22 * (m - .5))); }
const vec3 SEDC = vec3(.86, .70, .42), IGN = vec3(.80, .58, .56), META = vec3(.44, .55, .68);
const vec2 VC = vec2(-.92, .6); // 火山中心，正好被正面切开
float yMet(vec3 p) { return -.35 - .09 * smoothstep(.3, .85, p.x) + .05 * bell(p.x, -.2, .4) + .016 * sin(p.x * 7. + p.z * 2.) + .009 * sin(p.x * 17. + 1.); }
float yMag(vec3 p) { return -.615 + .05 * bell(p.x, -.92, .34) + .04 * bell(p.x, -.2, .3) + .014 * sin(p.x * 6. + p.z * 3. + 1.) + .007 * sin(p.x * 19.); }
float pluton(vec3 p) { float y = p.y, w = .055 + .20 * (1. - smoothstep(-.34, .50, y)) + .014 * sin(y * 23. + p.z * 5.) + .010 * sin(y * 51.); return max(abs(p.x + .21 - .04 * sin(p.z * 4.)) - w, -.40 + 1.1 * (p.x + .21) * (p.x + .21) - y); }
float chamber(vec3 p) { vec3 q = (p - vec3(VC.x, -.385, VC.y)) / vec3(.205, .105, .3); return (length(q) - 1. - .06 * sin(p.x * 23.) - .04 * sin(p.y * 41. + p.x * 13.)) * .11; }
float pipe(vec3 p) { float w = .013 + .010 * smoothstep(.1, -.3, p.y); return max(length(vec2(p.x - VC.x - .012 * sin(p.y * 15.), (p.z - VC.y) * .6)) - w, -.36 - p.y); }
/** 世界剖面：p 处是什么。kind：0 岩浆 1 岩浆岩 2 沉积岩 3 变质岩 4 松散沉积物 */
vec3 world(vec3 p, float px, out float dark, out float kind) {
  vec4 s = at4(p.xz); dark = 0.; float W = uFlat > .5 ? .0026 : .0014, d = s.r - p.y; vec3 c; vec2 q = p.xy + vec2(p.z * .6, 0.);
  if (s.g > .0015 && d < s.g) { // 新的沉积物：一层一层，埋深了就固结成岩
    float y = s.g - d, b = y / .042, hard = smoothstep(.05, .085, d); kind = d > .068 ? 2. : 4.; dark = max(ln((fract(b + .5) - .5) * .042, W, px) * .7, ln(y, W * 1.5, px)); float r = h2(vec2(floor(b), 9.)); c = mix(vec3(.93, .80, .54), vec3(.80, .62, .40), r); return lith(hard > .5 ? (r < .5 ? 1. : 2.) : 8., q, mix(c, c * .90, hard), px); }
  if (s.r - s.b > .004 && p.y > s.b) { // 火山锥：熔岩和火山灰一层层堆起来
    kind = 1.; float pp = pipe(p); if (pp < 0.) { kind = mix(1., 0., step(.35, uPipe)); return mix(lith(6., q, vec3(.45, .36, .36), px), lava(p.xy), uPipe); }
    float b = (s.r - p.y) / .05; dark = max(.5 * ln((fract(b) - .5) * .05, W, px), ln(p.y - s.b, W * 1.5, px)); float r = h2(vec2(floor(b + .5), 5.)); return lith(6., q, mix(vec3(.40, .34, .35), vec3(.58, .46, .43), r), px); }
  float ym = yMet(p), yg = yMag(p), ch = chamber(p), pp = uVol > .02 ? pipe(p) : 9., pl = pluton(p), e = px * 2. + .002;
  float g = p.y - yg; 
  if (pp < 0. && ch > 0. && uPipe > .0) { kind = uPipe > .35 ? 0. : 1.; dark = ln(pp, W, px); return mix(lith(5., q, IGN, px), lava(p.xy), uPipe); }
  if (ch < 0.) { float k = uHot; kind = k > .4 ? 0. : 1.; dark = ln(ch, W * 1.6, px); c = lith(5., q, IGN, px); return mix(c, lava(p.xy) , uMelt > 0. ? smoothstep(0., .25, k * 1.25 - .25 * vn(q * 24.) - .9 * clamp(1. + ch / .11, 0., 1.) * (1. - k)) : k); }
  if (g < 0.) { kind = 0.; dark = ln(g, W * 1.6, px); return lava(p.xy) * (uFlat > .5 ? 1. : .78 + .22 * smoothstep(-.14, 0., g)); }
  if (pl < 0.) { kind = 1.; dark = ln(pl, W * 1.6, px); return lith(5., q, IGN, px); }
  float bake = min(pl, min(ch, 9.)); dark = max(dark, ln(bake, W * 1.6, px));
  bool me = p.y < ym || bake < .030 + .010 * sin(p.y * 31. + p.x * 17.);
  if (me) { kind = 3.; dark = max(dark, ln(p.y - ym, W * 1.6, px) * step(.035, bake)); float f = p.y - .25 * bell(p.x, -.2, .4) + .02 * sin(p.x * 13. + p.z * 4.); c = lith(7., vec2(q.x, f), META, px); return mix(c, c * vec3(1.3, .72, .60), (1. - smoothstep(0., .09, g)) * .7 + .25 * (1. - smoothstep(0., .05, bake)) * step(ym, p.y)); }
  float F = .40 * bell(p.x, -.2, .34) - .20 * smoothstep(.36, 1.02, p.x) + .012 * sin(p.x * 9. + p.z * 3.), b = (p.y - F) / .066, i = floor(b), r = h2(vec2(i, 5.)), t = mod(i + 40., 4.); dark = max(dark, .62 * ln((fract(b + .5) - .5) * .066, W, px)); kind = 2.;
  if (s.b < -.01 && d < .020) { kind = 4.; dark = max(dark, ln(d - .020, W, px)); return lith(8., q, vec3(.93, .80, .54), px); }
  c = t < .5 ? vec3(.87, .70, .42) : t < 1.5 ? vec3(.68, .58, .42) : t < 2.5 ? vec3(.83, .79, .63) : vec3(.79, .58, .37); return lith(t < .5 ? 1. : t < 1.5 ? 2. : t < 2.5 ? 3. : 0., vec2(q.x, p.y - F), c * (.92 + .16 * r), px);
}
/** 演化模型的剖面：基岩跟着抬升弯起来，低处堆着从山上搬来的泥沙 */
vec3 evolve(vec3 p, float px, out float dark, out float kind) {
  vec4 s = at4(p.xz); float W = uFlat > .5 ? .0026 : .0014, d = s.r - p.y; dark = 0.; vec2 q = p.xy + vec2(p.z * .6, 0.);
  if (d < s.g && s.g > .003) { float b = (p.y - .25 * (s.r - s.g)) / .045; dark = max(.45 * ln((fract(b) - .5) * .045, W, px), ln(d - s.g, W * 1.6, px)); kind = 4.; float r = h2(vec2(floor(b + .5), 3.)); return lith(8., q, mix(vec3(.95, .83, .55), vec3(.86, .70, .42), r), px); }
  float f = p.y - s.b + .010 * sin(p.x * 5. + p.z * 3.), b = f / .085, i = floor(b), t = mod(i + 400., 5.); kind = 2.; dark = .62 * ln((fract(b + .5) - .5) * .085, W, px);
  vec3 c = t < .5 ? vec3(.72, .50, .40) : t < 1.5 ? vec3(.56, .52, .52) : t < 2.5 ? vec3(.66, .64, .58) : t < 3.5 ? vec3(.60, .42, .38) : vec3(.50, .47, .50); return lith(mod(t, 4.), vec2(q.x, f), c, px);
}
vec3 rockAt(vec3 p, float px, out float dark, out float kind) { return uModel == 0 ? world(p, px, dark, kind) : evolve(p, px, dark, kind); }
/** 突出某一类岩石，其余压暗 */
vec3 pickHi(vec3 c, float kind) { if (uHi < -.5) return c; float on = 1. - step(.4, abs(kind - uHi)), g = dot(c, vec3(.3, .6, .1)); vec3 off = uFlat > .5 ? mix(c, vec3(.94, .95, .97), .72) : mix(vec3(g), c, .35) * .42; return mix(c, mix(off, c * (1.06 + .12 * sin(uT * 4.)) + .03, on), uHiK); }
`;
export const VERT = `${HEAD}
attribute vec3 aP; uniform int uKind; varying vec3 vP; varying float vTop;
void main() { // aP.x、aP.z：−1 到 1 的水平位置；aP.y：0 底、1 顶。uKind：0 地面 1 剖面 2 海面 3 海水的侧面
  vec2 p = aP.xz * uBox; float t = hAt(p); vTop = t; vP = vec3(p.x, uKind == 0 ? t : uKind == 1 ? mix(uYb, t, aP.y) : uKind == 2 ? 0. : mix(min(t, 0.), 0., aP.y), p.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.);
}`;
export const TOP = `${HEAD} varying vec3 vP; varying float vTop; uniform float uLava, uLavaHot, uBare;
const vec3 SUN = vec3(-.52, .66, .54);
// 熔岩流：从火山口沿山坡往右后方流下去
float flow(vec2 p, out float s) { vec2 d = normalize(vec2(.80, -.60)), r = p - VC; s = dot(r, d); float w = dot(r, vec2(-d.y, d.x)) + .022 * sin(s * 21.) + .012 * sin(s * 47.); return abs(w) - .020 - .040 * smoothstep(.05, .40, s); }
void main() {
  vec2 p = vP.xz; vec2 e = uBox * 2. / (uHN - 1.); vec4 s = at4(p); float h = s.r, px = length(fwidth(vP)) * uPxk, dark, kind;
  vec3 n = normalize(vec3((hAt(p - vec2(e.x, 0.)) - hAt(p + vec2(e.x, 0.))) / (2. * e.x), 1., (hAt(p - vec2(0., e.y)) - hAt(p + vec2(0., e.y))) / (2. * e.y))); float sl = 1. - n.y;
  float nb = fbm(p * 42.) - fbm(p * 42. + vec2(.35, .2)); n = normalize(n + vec3(nb, 0., -nb) * .55 * smoothstep(.06, .3, sl));
  vec3 c = rockAt(vec3(p.x, h - .003, p.y), max(px, .0004), dark, kind); float f = fbm(p * 15.), g = vn(p * 70.);
  vec3 gr = mix(vec3(.25, .39, .17), vec3(.45, .55, .26), vn(p * 22.)) * (.80 + .38 * g);
  if (uModel == 0) {
    c = mix(c * (.80 + .40 * f), vec3(.24, .18, .15), dark * .4); if (kind == 1. && s.r - s.b < .004) c = mix(c, vec3(.74, .68, .66) * (.78 + .44 * f), .45);
    float cone = smoothstep(.002, .03, s.r - s.b) * step(.0, h), v = smoothstep(.34, .60, f + .30 - sl * 1.15 - smoothstep(.22, .42, h) * .55) * step(.002, h) * (1. - cone * .85); c = mix(c, gr, v * .95);
    c = mix(c, mix(c, vec3(.34, .29, .29) * (.7 + .6 * f), .7), cone);
    float fs, fl = flow(p, fs), on = cone > 0. || fs > 0. ? (1. - smoothstep(-.004, .006, fl)) * step(0., fs + .03) * (1. - smoothstep(uLava * .62 - .03, uLava * .62, fs)) : 0.; on *= step(.01, uLava);
    vec3 crust = vec3(.17, .15, .16) * (.7 + .7 * fbm(p * 60.)), hot = lava(p * 3. - normalize(vec2(.8, -.6)) * uT * .10); float cr = smoothstep(.40, .62, fbm(p * 26. - vec2(uT * .03, 0.)) + .5 * (1. - uLavaHot)); c = mix(c, mix(hot * 1.1, crust, cr), on); 
    float cr2 = length(p - VC); float gl = (1. - smoothstep(.018, .036, cr2)) * uPipe * step(.05, uVol); c = mix(c, lava(p * 4.), gl);
    float em = max(on * (1. - cr) , gl) ; c += vec3(.5, .12, .02) * em * .6;
  } else {
    float loose = smoothstep(.004, .034, s.g + .022 * (f - .5) + .010 * (g - .5)); vec3 rk = c * (.82 + .42 * f); c = mix(rk, gr, (1. - smoothstep(.10, .40, sl + .16 * (f - .5) + .30 * smoothstep(.30, .60, h))) * .9 * (1. - uBare) * step(.0, h)); c = mix(c, vec3(.86, .76, .52) * (.82 + .3 * f), loose * mix(.34, .62, smoothstep(.45, .62, f)));
  }
  float beach = (1. - smoothstep(.004, .022, h + .010 * (f - .5))) * step(sl, .5); c = mix(c, mix(vec3(.93, .84, .62), vec3(.78, .68, .48), smoothstep(0., -.1, h)), beach * .92);
  float rv = smoothstep(.50, .60, s.a) * smoothstep(-.002, .004, h); c = mix(c, vec3(.16, .42, .62) + .10 * vn(p * 60. - vec2(uT * .8, 0.)), rv * .9); // 河
  float lit = max(dot(n, normalize(SUN)), 0.), sh = 1.; { vec3 d = normalize(SUN); float m = 1.; for (int i = 1; i <= 12; i++) { float t = .006 + .0042 * float(i * i); vec2 q = p + d.xz / d.y * t * .9; if (abs(q.x) > uBox.x || abs(q.y) > uBox.y) break; m = min(m, 1. - smoothstep(0., .02 + t * .10, hAt(q) - h - t * .9)); } sh = mix(.42, 1., m); }
  float ao = 0.; for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; vec2 q = clamp(p + vec2(cos(a), sin(a)) * .05, -uBox, uBox); ao += clamp((hAt(q) - h) / .05, 0., 1.2); } ao = 1. - .085 * ao;
  c *= (vec3(.46, .49, .56) + vec3(.16, .14, .10) * max(n.z, 0.) + vec3(.86, .80, .68) * lit * sh) * ao; if (h < 0.) c = mix(c, c * vec3(.55, .78, .90), .6);
  if (uHi > -.5) { float k2 = dot(c, vec3(.3, .6, .1)); c = mix(c, mix(vec3(k2), c, .4) * .5, uHiK * (1. - (1. - step(.4, abs(kind - uHi))) * .9)); }
  gl_FragColor = vec4(c, 1.);
}`;
export const SIDE = `${HEAD} varying vec3 vP; varying float vTop; uniform float uShade;
void main() {
  float px = length(fwidth(vP)) * uPxk, dark, kind; vec3 c = rockAt(vP, max(px, .0003), dark, kind); float d = vTop - vP.y; c = pickHi(c, kind);
  if (uFlat > .5) { c = mix(c, vec3(.10, .16, .24), dark * (uHi > -.5 ? .6 : 1.)); c = mix(c, vec3(.10, .16, .24), ln(d, .0042, px)); gl_FragColor = vec4(c, 1.); return; }
  bool melt = kind == 0.; vec2 q = vec2(vP.x + vP.z * 1.3, vP.y); float b = fbm(q * 26.) - fbm(q * 26. + vec2(.10, -.16)); if (!melt) c *= 1. + b * .5;
  c = mix(c, vec3(.13, .09, .08), dark * (melt ? .3 : .75)); if (vTop > .002 && kind != 4.) c = mix(c, vec3(.28, .36, .17), (1. - smoothstep(.004, .010, d)) * .85 * step(vTop, .34));
  if (!melt) c *= mix(.80, 1.04, smoothstep(uYb, uYb + .5, vP.y)); gl_FragColor = vec4(c * (melt ? mix(uShade, 1., .55) : uShade), 1.);
}`;
export const SEA = `${HEAD} varying vec3 vP; varying float vTop; uniform int uKind;
void main() { float t = hAt(vP.xz), d = vP.y - t; if (uKind == 2 && t > -.0005) discard; if (uKind == 3 && vP.y < vTop) discard; if (uFlat > .5) { gl_FragColor = vec4(.55, .78, .93, .9); return; }
  float w = .05 * (fbm(vP.xz * 16. + vec2(uT * .35, uT * .2)) - .45), foam = (1. - smoothstep(.002, .012, -t + .004 * sin(uT * 1.4 + vP.z * 20.))) * step(float(uKind), 2.5); vec3 c = mix(vec3(.34, .72, .86), vec3(.08, .36, .62), smoothstep(0., .22, d)) + w * 1.6 + foam * .35; float k = uHi > -.5 ? uHiK * .5 : 0.;
  gl_FragColor = vec4(c * (1. - k), uKind == 2 ? mix(.45, .74, smoothstep(0., .18, d)) : .50); }`;
/** 衬底：深蓝渐变；切到平面剖面图时，演示区里铺一张图纸 */
export const BACK = `precision highp float; varying vec2 q; uniform float uFlat; uniform vec4 uRect; uniform float uRad;
void main() { float r = length((q - vec2(.3, -.05)) * vec2(.95, .85)); vec3 c = mix(vec3(.125, .22, .37), vec3(.02, .04, .087), smoothstep(0., 1.15, r)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  if (uFlat > .001) { vec2 a = abs(gl_FragCoord.xy - uRect.xy) - uRect.zw + uRad; float d = length(max(a, 0.)) - uRad; c = mix(c, vec3(.961, .973, .984), (1. - smoothstep(-.7, .7, d)) * uFlat); } gl_FragColor = vec4(c, 1.); }`;
/** 小颗粒：泥沙、火山灰、熔岩。aS：大小、透明度、软硬 */
export const DOTV = 'attribute vec3 aC; attribute vec3 aS; uniform float uPx; varying vec3 vC; varying vec2 vS; void main() { vC = aC; vS = aS.yz; gl_PointSize = aS.x * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
export const DOTF = 'precision highp float; varying vec3 vC; varying vec2 vS; void main() { vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; if (d > 1. || vS.x < .01) discard; float a = mix(1. - smoothstep(.72, 1., d), pow(1. - d, 1.4), vS.y); vec3 c = vC * (vS.y > .5 ? 1. : 1.08 - .5 * max(0., q.x + q.y)); gl_FragColor = vec4(c, a * vS.x); }';
