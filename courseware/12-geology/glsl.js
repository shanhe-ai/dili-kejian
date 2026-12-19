// 着色器：岩石的颜色和花纹、地质历史的倒推、河谷的冲积物。倒推的公式与 model.js、valley.js 一致。
export const MAXE = 12, MAXL = 14, MAXC = 8;
export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uH; uniform vec2 uHN; uniform float uHalf, uT, uFlat, uYb, uPxk; uniform vec2 uBoxZ; uniform int uModel;
uniform int uN; uniform vec4 uA[${MAXE}], uB[${MAXE}], uC[${MAXE}]; uniform vec4 uL[${MAXL}]; uniform vec4 uLC[${MAXL}];
uniform vec4 uCut[${MAXC}]; uniform int uCN; uniform float uU, uDip; uniform vec3 uFC[${MAXC}]; uniform float uHiFloor;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// 高度图：x 从 −uHalf 到 uHalf，z 从 −uBoxZ.x 到 uBoxZ.x
float hAt(vec2 p) { vec2 q = (vec2(p.x / uHalf, p.y / uBoxZ.x) * .5 + .5) * (uHN - 1.) + .5; return texture(uH, q / uHN).r; }
float wob(float k, vec2 p) { return .006 * sin(p.x * 3.1 + k * 1.7) + .004 * sin(p.x * 7.3 + p.y * 5. + k * 2.9); }
float rough(vec2 p) { return .34 * sin(p.x * 4.1 + p.y * 2.3 + .6) + .26 * sin(p.x * -6.7 + p.y * 7.9 + 2.1) + .2 * sin(p.x * 13.1 + p.y * 6.1 + 4.) + .12 * sin(p.x * -17.3 + p.y * 21.7 + 1.2) + .08 * sin(p.x * 33.1 + p.y * 29.3 + 5.1); }
// 最近的小圆点：xy 偏移，z 随机数
vec3 cell(vec2 p) { vec2 i = floor(p), f = fract(p); vec3 b = vec3(9.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h2(i + g), h2(i + g + 7.3)) * .7 + .15, r = g + o - f; float d = dot(r, r); if (d < b.x) { b.y = b.x; b.x = d; b.z = h2(i + g + 3.1); } else if (d < b.y) b.y = d; } return vec3(sqrt(b.x), sqrt(b.y), b.z); }
float ln(float d, float w, float px) { return 1. - smoothstep(w - px * .5, w + px, abs(d)); }
/** 岩石花纹，q 是沉积时的位置，花纹跟着岩层一起弯曲、错动。type：0 砾岩 1 砂岩 2 页岩 3 石灰岩 4 泥岩 9 岩浆岩 10 河流冲积物 */
vec3 lith(float type, vec2 q, vec3 c, float px) {
  if (uFlat > .5) { // 平面剖面图：课本和试卷上的岩性符号
    float a = 0.; vec2 s;
    if (type < .5) { s = q * vec2(17., 22.); s.x += .5 * mod(floor(s.y), 2.); vec2 f = fract(s) - .5; a = ln(length(f * vec2(1.25, 1.)) - .27, .035, px * 22.); }
    else if (type < 1.5) { s = q * vec2(26., 34.); s.x += .5 * mod(floor(s.y), 2.); a = 1. - smoothstep(.1, .1 + px * 34., length(fract(s) - .5)); }
    else if (type < 2.5) { a = .8 * ln(fract(q.y * 46.) - .5, .045, px * 46.); } // 页岩：成组的平行长线
    else if (type < 3.5) { s = q * vec2(9., 17.); float r = floor(s.y); s.x += .5 * mod(r, 2.); a = max(ln(fract(s.y) - .5, .022, px * 17.), ln(abs(fract(s.x) - .5), .012, px * 9.) ); float u = fract(s.y - .5); a = max(ln(fract(s.y) - .5, .022, px * 17.), ln(fract(q.x * 9. + .5 * mod(floor(s.y - .5), 2.)) - .5, .012, px * 9.)); }
    else if (type < 4.5) { s = q * vec2(11., 30.); s.x += .5 * mod(floor(s.y), 2.); vec2 f = fract(s) - .5; a = ln(f.y, .04, px * 30.) * step(abs(f.x), .3); } // 泥岩：错开的短横线
    else if (type < 9.5) { s = q * 13.; s.x += .5 * mod(floor(s.y), 2.); vec2 f = fract(s) - .5; a = max(ln(f.y, .035, px * 13.) * step(abs(f.x), .24), ln(f.x, .035, px * 13.) * step(abs(f.y), .24)); }
    else { vec3 e = cell(q * vec2(34., 44.)); a = ln(e.x - .26, .05, px * 44.); }
    return mix(mix(c, vec3(1.), .30), vec3(.11, .17, .25), a * .62);
  }
  float g = vn(q * 190.), n = fbm(q * vec2(9., 26.)), fade = 1. - smoothstep(.002, .006, px);
  if (type < .5) { vec3 e = cell(q * vec2(34., 42.)); float p = 1. - smoothstep(.30, .42, e.x); c = mix(c * .80, mix(c * 1.22, vec3(.86, .83, .78), e.z * .35) * (.82 + .3 * e.z), p); c *= 1. - .25 * ln(e.x - .40, .03, .04); }
  else if (type < 1.5) { float b = q.y * 60. + 3. * vn(q * vec2(5., 2.)); c *= .95 + .10 * sin(b) * .5 + .14 * (g - .5) * fade; c = mix(c, c * 1.12, step(.86, vn(q * 120.)) * fade); }
  else if (type < 2.5) { float b = vn(vec2(q.x * 2.5, q.y * 130.)); c *= .78 + .40 * b; c *= 1. - .22 * ln(fract(q.y * 34. + .4 * vn(q * vec2(3., 9.))) - .5, .05, .08); }
  else if (type < 3.5) { float r = floor(q.y * 17.), sh = h2(vec2(r, 2.)), jx = q.x * 6. + sh * 5. + .06 * sin(q.y * 70.); c *= .97 + .13 * (h2(vec2(floor(jx), r)) - .5) + .1 * (n - .5); c *= 1. - .30 * ln(fract(q.y * 17.) - .02, .03, .05); c *= 1. - .26 * ln(fract(jx) - .5, .008, .014); }
  else if (type < 4.5) { c *= .90 + .18 * n + .05 * (g - .5); c *= 1. - .10 * ln(fract(q.y * 26.) - .5, .05, .1); }
  else if (type < 9.5) { float k = vn(q * 95.), m = vn(q * 60. + 9.); c *= .86 + .3 * n; c = mix(c, vec3(.88, .92, .90), smoothstep(.70, .82, k) * .55 * fade); c = mix(c, c * .42, smoothstep(.72, .82, m) * fade); }
  else { vec3 e = cell(q * vec2(40., 52.)); float p = 1. - smoothstep(.28, .40, e.x); c = mix(c * .86, mix(c * 1.12, vec3(.72, .70, .66), e.z * .6) * (.84 + .28 * e.z), p); }
  return c * (.93 + .14 * n);
}
vec3 lava(vec2 q) { return mix(vec3(.90, .22, .04), vec3(1., .80, .30), vn(q * 18. - vec2(0., uT * 1.1)) * .7 + .3 * vn(q * 41. + vec2(uT * .5, 0.))); }
float inside(int i, vec3 p) {
  vec4 a = uA[i], b = uB[i], c = uC[i];
  if (a.x < 5.5) { float w = b.x * (1. + .16 * sin(p.y * 13. + a.z * 9.) + .1 * sin(p.y * 29. + p.z * 7.)); return max(abs(p.x - a.z - a.w * p.y - b.z * p.z - .012 * sin(p.y * 9.)) / sqrt(1. + a.w * a.w) - w, p.y - mix(c.x, b.y, a.y)); }
  float s = .25 + .75 * a.y, cy = a.w - (1. - a.y) * (b.y + .35); vec2 q = vec2((p.x - a.z - .1 * p.z) / (b.x * s), (p.y - cy) / (b.y * s));
  return (length(q) - 1. - .07 * sin(p.x * 11. + p.y * 5.) - .05 * sin(p.y * 17. + p.z * 6.)) * min(b.x, b.y) * s;
}
float ground(int i, vec3 p) { return uB[i].x > 90. ? -9. : uA[i].z + uA[i].w * cos(6.2832 * (p.x - uB[i].x) / uB[i].y) + uB[i].z * p.x + uB[i].w * rough(p.xz); }
/** 倒推：p 处是什么岩石。dark：界线（层面、断层、侵入边界、侵蚀面）的浓度 */
vec3 strata(vec3 p, float px, out float dark) {
  dark = 0.; float bake = 0.; vec3 ink = vec3(.10, .07, .07); float W = uFlat > .5 ? .0026 : .0014;
  for (int i = uN - 1; i >= 0; i--) {
    vec4 a = uA[i], b = uB[i]; if (a.y <= 0.) continue;
    if (a.x < 1.5) { // 沉积
      float under = -9.; int f = int(a.z), l = int(a.w);
      if (b.x > .5) { int j = int(b.y); if (uA[j].x > 3.5) under = ground(j, p); else under = uL[f - 1].x + wob(float(f - 1), p.xz); dark = max(dark, ln(p.y - under, W * 2., px)); }
      if (p.y < under) continue;
      int k = f; for (int m = f; m < l; m++) { if (p.y <= uL[m].x + wob(float(m), p.xz)) break; k = m + 1; }
      float up = uL[k].x + wob(float(k), p.xz); if (k < l) dark = max(dark, .62 * ln(p.y - up, W, px)); if (k > f) dark = max(dark, .62 * ln(p.y - uL[k - 1].x - wob(float(k - 1), p.xz), W, px));
      vec3 c = lith(uL[k].y, p.xy + vec2(p.z * .6, 0.), uLC[k].rgb, px); c = mix(c, c * vec3(.62, .46, .42), bake * .6);
      float hi = uL[k].w; c = mix(c, c * 1.25 + vec3(.16, .13, .05), hi * (.65 + .35 * sin(uT * 5.))); return c;
    }
    if (a.x < 2.5) { p.x /= 1. - a.z * a.y; p.y -= a.y * (a.w * cos(6.2832 * (p.x - b.x) / b.y) * (1. + b.z * p.z) + b.w * p.x + uC[i].x); }
    else if (a.x < 3.5) { float d = p.x - a.z - b.z * p.z - a.w * p.y; dark = max(dark, 1. * ln(d / sqrt(1. + a.w * a.w), W * 2.6, px) * smoothstep(0., .12, a.y)); if (b.y * d > 0.) { p.y -= b.x * a.y; p.x -= a.w * b.x * a.y; } }
    else if (a.x > 4.5) { float d = inside(i, p); if (d < px * 8. + .01) dark = max(dark, ln(d, W * 1.6, px)); if (d < 0.) { vec3 c = lith(9., p.xy, uLC[int(uC[i].z)].rgb, px); return mix(c, lava(p.xy), uC[i].y * (uFlat > .5 ? .75 : 1.)); } bake = max(bake, (1. - smoothstep(0., .05, d))); }
  }
  return vec3(.2);
}
float axis(float z) { return .05 * sin(z * 3.1 + .7) + .018 * sin(z * 8.3 + 2.); }
const float YR = ${'-.2'};
/** 河谷里的岩石：基岩加各期谷底的冲积物。fl：在哪一期谷底上 */
vec3 valley(vec3 p, float px, out float dark, out float fl) {
  dark = 0.; fl = -1.; float ax = axis(p.z), d = abs(p.x - ax), W = uFlat > .5 ? .0026 : .0014; bool L = p.x < ax;
  for (int i = uCN - 1; i >= 0; i--) { vec4 c = uCut[i]; if (c.w < -.5) continue; float top = YR + .022 - c.x + uU, w = (L ? c.y : c.z) + .02, bot = top - .05 - .004 * sin(p.x * 23. + c.x * 50.);
    float e = max(max(bot - p.y, p.y - top - .022), d - w); if (e < px * 4. + .004 && p.y > bot - .01) dark = max(dark, .8 * ln(max(bot - p.y, d - w), W * 1.4, px)); if (e < 0.) { fl = c.w; return lith(10., p.xy - vec2(0., uU), uFC[int(c.w)], px); } }
  float b = (p.y - uU - uDip * p.x + 3.) / .13, k = floor(b), r = h2(vec2(k, 5.)); dark = max(dark, .5 * ln((fract(b + .5) - .5) * .13, W, px));
  vec3 c = mod(k, 2.) < .5 ? vec3(.50, .52, .53) : vec3(.62, .61, .58); c *= .9 + .2 * r; return lith(mod(k, 3.) + 1., vec2(p.x, p.y - uU - uDip * p.x), c, px);
}
vec3 rockAt(vec3 p, float px, out float dark, out float fl) { fl = -1.; return uModel == 0 ? strata(p, px, dark) : valley(p, px, dark, fl); }
`;

// aP.x：−1 到 1 的左右位置；aP.y：0 底、1 顶；aP.z：真实的 z
export const VERT = `${HEAD}
attribute vec3 aP; uniform int uKind; uniform float uSea, uPlanY, uPlanK; varying vec3 vP; varying float vTop;
void main() {
  float x = aP.x * uHalf, t = hAt(vec2(x, aP.z)); vTop = t;
  float y = uKind == 0 ? t : uKind == 1 ? mix(uYb, t, aP.y) : uKind == 2 ? uSea : mix(min(t, uSea), uSea, aP.y); vP = vec3(x, y, aP.z); vec3 q = vP;
  if (uKind == 4) { vP.y = t; q = vec3(x, uPlanY - aP.z * uPlanK, uBoxZ.x); } // 平面图：把地面铺平，画在剖面上方
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.);
}`;

export const TOP = `${HEAD} varying vec3 vP; varying float vTop; uniform float uVeg, uWet, uSeaY, uShadow; uniform int uKind;
const vec3 SUN = vec3(-.52, .66, .54);
void main() {
  vec2 p = vP.xz; float e = uHalf * 2. / (uHN.x - 1.), h = hAt(p), px = length(fwidth(vP)) * uPxk, dark, fl;
  vec3 n = normalize(vec3(hAt(p - vec2(e, 0.)) - hAt(p + vec2(e, 0.)), 2. * e, hAt(p - vec2(0., e)) - hAt(p + vec2(0., e)))); float sl = 1. - n.y;
  vec3 c = rockAt(vec3(p.x, min(h, vP.y) - .004, p.y), max(px, .0004), dark, fl);
  if (uKind == 4) { // 平面图：只要岩层的颜色和界线，加一点地形的明暗
    float l = dot(n, normalize(vec3(-.6, .75, -.5))); gl_FragColor = vec4(mix(c, vec3(.11, .17, .25), dark) * mix(1., .62 + .5 * l, .55), 1.); return; }
  float f = fbm(p * 15.), g = vn(p * 70.);
  if (uModel == 0) {
    c = mix(c * (.80 + .36 * f), vec3(.20, .15, .12), dark * .55); // 露出地面的岩层
    float v = uVeg * smoothstep(.36, .62, f + .16 - sl * 1.6); vec3 gr = mix(vec3(.30, .42, .20), vec3(.47, .55, .28), vn(p * 24.)) * (.82 + .34 * g); c = mix(c, gr, v);
    c = mix(c, mix(c, vec3(.80, .72, .55), .25) * .92, uWet);
  } else {
    float ax = axis(p.y), d = abs(p.x - ax), flat_ = 1. - smoothstep(.03, .14, sl); vec3 gr = mix(vec3(.26, .40, .18), vec3(.44, .54, .25), vn(p * 22.)) * (.80 + .38 * g), rk = c * (.78 + .4 * f);
    c = mix(rk, gr, (1. - smoothstep(.20, .46, sl + .10 * (f - .5))) * .94);
    float age = 0.; for (int i = 0; i < uCN; i++) { vec4 k = uCut[i]; if (k.w < -.5) continue; if (abs(vP.y - (YR + .022 - k.x + uU)) < .02 && d < (p.x < ax ? k.y : k.z) + .02) { age = uU - k.x; fl = k.w; } }
    if (fl > -.5 && flat_ > 0.) {
      float T = smoothstep(.03, .13, age); // 阶地上开成农田；河漫滩上是沙和砾石
      vec2 q = vec2(p.x - ax, p.y) * mat2(.985, -.17, .17, .985), s = q * vec2(10.5, 6.5); s.x += .35 * h2(vec2(floor(s.y), 3.)); vec2 id = floor(s), b = abs(fract(s) - .5); float r = h2(id + 11.);
      vec3 crop = r < .3 ? vec3(.86, .72, .32) : r < .55 ? vec3(.52, .66, .26) : r < .8 ? vec3(.36, .55, .24) : vec3(.66, .50, .32); crop *= .88 + .20 * step(.5, fract((r < .5 ? q.x : q.y) * 62.)); crop = mix(crop, vec3(.40, .48, .24), step(.45, max(b.x, b.y)));
      vec3 bar = mix(vec3(.80, .74, .60), gr * 1.08, smoothstep(.40, .62, fbm(p * 7. + 3.) + .14 * T)); vec3 pe = cell(p * 55.); bar *= .90 + .18 * pe.z; c = mix(c, mix(bar, crop, T), flat_);
    }
    if (uHiFloor > -.5 && abs(fl - uHiFloor) < .5) c = mix(c, vec3(1., .80, .30), flat_ * (.42 + .16 * sin(uT * 4.)));
    c = mix(c, vec3(.62, .56, .44), (1. - smoothstep(-.005, .012, vP.y - YR)) * .85);
  }
  float lit = max(dot(n, normalize(SUN)), 0.), sh = 1.; // 沿阳光方向在高度图上走几步，得到影子
  if (uShadow > .5) { vec3 d = normalize(SUN); float m = 1.; for (int i = 1; i <= 14; i++) { float s = .006 + .0032 * float(i * i) ; vec2 q = p + d.xz / d.y * s * .9; if (abs(q.x) > uHalf || abs(q.y) > uBoxZ.x) break; m = min(m, 1. - smoothstep(0., .02 + s * .10, hAt(q) - h - s * .9)); } sh = mix(.45, 1., m); }
  float ao = 0.; for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; vec2 q = p + vec2(cos(a), sin(a)) * .045; ao += clamp((hAt(clamp(q, -vec2(uHalf, uBoxZ.x), vec2(uHalf, uBoxZ.x))) - h) / .045, 0., 1.2); } ao = 1. - .085 * ao;
  c *= (vec3(.46, .49, .56) + vec3(.16, .14, .10) * max(n.z, 0.) + vec3(.80, .74, .62) * lit * sh) * ao;
  if (uSeaY > h) c = mix(c, c * vec3(.55, .78, .90), .6);
  gl_FragColor = vec4(c, 1.);
}`;

export const SIDE = `${HEAD} varying vec3 vP; varying float vTop; uniform float uShade, uVeg; uniform vec2 uFaceN;
void main() {
  if (vP.y > vTop + .0005) discard; float px = length(fwidth(vP)) * uPxk, dark, fl; vec3 c = rockAt(vP, max(px, .0003), dark, fl); float d = vTop - vP.y;
  if (uFlat > .5) { c = mix(c, vec3(.10, .16, .24), dark); c = mix(c, vec3(.10, .16, .24), ln(d, .0042, px)); gl_FragColor = vec4(c, 1.); return; }
  vec2 q = vec2(vP.x + vP.z * 1.3, vP.y); float b = fbm(q * 26.) - fbm(q * 26. + vec2(.10, -.16)); c *= 1. + b * .55; // 轻微的凹凸
  c = mix(c, vec3(.13, .09, .08), dark * .8);
  if (uModel == 1 || uVeg > .05) c = mix(c, vec3(.28, .36, .17), (1. - smoothstep(.004, .010, d)) * (uModel == 1 ? .9 : uVeg));
  c *= mix(.72, 1.04, smoothstep(uYb, uYb + .5, vP.y)); gl_FragColor = vec4(c * uShade, 1.);
}`;

/** 被侵蚀掉的部分：地面以上的虚影，画在正面 */
export const GHOST = `${HEAD} varying vec3 vP; varying float vTop; uniform float uGhost;
void main() { float px = length(fwidth(vP)) * uPxk, dark, fl; vec3 c = rockAt(vP, max(px, .0003), dark, fl); float st = step(.42, fract((vP.x + vP.y * .6) * 22.));
  float a = uFlat > .5 ? dark * st * .85 : mix(.26, .85, dark * st); c = uFlat > .5 ? vec3(.30, .38, .48) : mix(c * 1.1, vec3(1.), dark * .6); if (uGhost * a < .01) discard; gl_FragColor = vec4(c, a * uGhost); }`;

export const SEA = `${HEAD} varying vec3 vP; varying float vTop; uniform int uKind; uniform float uSeaA, uFlow;
void main() {
  float t = hAt(vP.xz), d = vP.y - t; if (uKind == 2 && d < .0005) discard; if (uKind == 3 && vP.y < vTop) discard;
  if (uFlat > .5) { gl_FragColor = vec4(.55, .78, .93, .9); return; }
  float w; vec3 c;
  if (uFlow > .5) { // 河水：沿河道流动的亮纹
    float s = fbm(vec2(vP.x * 30. + 2. * sin(vP.z * 5.), vP.z * 7. - uT * 1.1)); c = mix(vec3(.26, .56, .70), vec3(.12, .36, .56), smoothstep(0., .05, d)); c += .22 * smoothstep(.55, .75, s); gl_FragColor = vec4(uKind == 2 ? c : c * .85, uKind == 2 ? mix(.72, .93, smoothstep(0., .04, d)) : .86); return; }
  w = .05 * (fbm(vP.xz * 16. + vec2(uT * .35, uT * .2)) - .45); c = mix(vec3(.34, .72, .86), vec3(.08, .36, .62), smoothstep(0., .3, d)) + w * 1.6;
  gl_FragColor = vec4(c, (uKind == 2 ? mix(.40, .66, smoothstep(0., .2, d)) : .42) * uSeaA);
}`;

/** 水里往下落的泥沙 */
export const RAINV = `${HEAD} attribute vec4 aS; uniform float uSea, uRain, uPx; varying float vA; varying float vK;
void main() { float x = aS.x * uHalf * .985, t = hAt(vec2(x, aS.y * uBoxZ.x)), f = fract(aS.z + uT * (.16 + .12 * aS.w)); float y = mix(uSea, t, f); vK = aS.w; vA = uRain * smoothstep(0., .08, f) * (1. - smoothstep(.93, 1., f)) * step(t, uSea); vec4 q = modelViewMatrix * vec4(x + .012 * sin(uT * 2. + aS.z * 30.), y, aS.y * uBoxZ.x, 1.); gl_PointSize = uPx * (2.6 + 3. * aS.w); gl_Position = projectionMatrix * q; }`;
export const RAINF = `precision highp float; varying float vA, vK; uniform vec3 uCol; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1. || vA < .01) discard; gl_FragColor = vec4(mix(uCol, vec3(1., .95, .8), vK * .5), vA * .9 * (1. - smoothstep(.6, 1., d))); }`;

/** 衬底：深蓝渐变；切到平面剖面图时，演示区里铺一张图纸 */
export const BACK = `precision highp float; varying vec2 q; uniform float uFlat; uniform vec4 uRect; uniform float uRad;
void main() { float r = length((q - vec2(.3, -.05)) * vec2(.95, .85)); vec3 c = mix(vec3(.125, .22, .37), vec3(.02, .04, .087), smoothstep(0., 1.15, r)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  if (uFlat > .001) { vec2 a = abs(gl_FragCoord.xy - uRect.xy) - uRect.zw + uRad; float d = length(max(a, 0.)) - uRad; c = mix(c, vec3(.961, .973, .984), (1. - smoothstep(-.7, .7, d)) * uFlat); }
  gl_FragColor = vec4(c, 1.); }`;
