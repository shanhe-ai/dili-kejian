// 放大镜：一块圆形的显微画面，画在立体模型上面，用细线指向被放大的地方。
// 画面由着色器算出：晶体、颗粒、重结晶、片理。mode 见 LENS，a、b、c 是 0–1 的调节量。
import { THREE } from '../../shared/globe/stage.js';
import { ctx, h } from './common.js';
export const LENS = { crystal: 0, basalt: 1, grains: 2, marble: 3, slate: 4, melt: 5, block: 6, stream: 7 };
const FRAG = /* glsl */`
precision highp float; varying vec2 q; uniform int uMode; uniform float uA, uB, uC, uT, uAl, uPx;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// 最近的种子点：x 到它的距离，y 到边界的距离，z 随机数，w 第二个随机数；id 偏移
vec4 vor(vec2 p, float j, out vec2 r0) { vec2 i = floor(p), f = fract(p), g0 = vec2(0.); float b = 9.; r0 = vec2(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = .5 + j * (vec2(h2(i + g), h2(i + g + 7.3)) - .5), r = g + o - f; float d = dot(r, r); if (d < b) { b = d; r0 = r; g0 = g; } }
  float e = 9.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = g0 + vec2(x, y), o = .5 + j * (vec2(h2(i + g), h2(i + g + 7.3)) - .5), r = g + o - f, d = r - r0; if (dot(d, d) > 1e-5) e = min(e, dot(.5 * (r + r0), normalize(d))); } return vec4(sqrt(b), e, h2(i + g0 + 3.1), h2(i + g0 + 5.7)); }
vec3 melt(vec2 p) { float n = fbm(p * 2.2 + vec2(uT * .10, -uT * .16)); return mix(vec3(.80, .16, .03), vec3(1., .80, .30), smoothstep(.25, .75, n)); }
vec3 mineral(vec4 v, vec2 r, float k) { vec3 c = v.z < .20 ? vec3(.15, .14, .16) : v.z < .50 ? vec3(.86, .60, .54) : v.z < .78 ? vec3(.93, .90, .87) : vec3(.62, .62, .67); float a = v.w * 6.28; c *= .84 + .22 * step(0., dot(r, vec2(cos(a), sin(a)))) + .10 * vn(r * 24. + v.z * 40.); return c; }
// 立体的石块。mode 6：岩块沿裂隙裂开，a 裂开的程度；mode 7：跟着河水滚动的石块，a 已经滚了多远，b 磨圆的程度，c 大小
float h3(vec3 p) { return h2(p.xy + p.z * 17.3 + 2.1); }
mat2 ro(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float bx(vec3 p, vec3 b, float r) { vec3 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, max(d.y, d.z)), 0.) - r; }
vec3 loc; float bed, rid;
float pebble(vec3 l, float s, float k, float rd) { float n = .5 * (vn(l.xy * 5. / s + k * 9.) + vn(l.zy * 5. / s + k * 5.)) - .5; float bxx = bx(l, vec3(s, s * .72, s * .84), s * mix(.06, .5, rd)); float sp = (length(l / vec3(1., .74, .88)) - s) * .8; return mix(bxx, sp, rd * .8) + n * s * mix(.22, .04, rd); }
float map(vec3 p) {
  if (uMode == 6) { float g = uA, w = .52 * (1. + .34 * g); vec3 id = clamp(floor(p / w + .5), -1., 1.), l = p - id * w; float k = h3(id), k2 = h3(id + 4.); l.xz -= (vec2(k, k2) - .5) * .22 * g; l.y += g * .16 * (k2 + .6 * (id.y + 1.)); l.xz = ro((k - .5) * 1.1 * g) * l.xz; l.xy = ro((k2 - .5) * .8 * g) * l.xy; loc = l + id * .52; rid = k; float n = vn(loc.xy * 7.) + vn(loc.zy * 7.) - 1.; float d = bx(l, vec3(.262), .012 + .07 * g) + n * .016; bed = p.y + .80; return min(d, bed); }
  vec3 b = p + vec3(uA * 14., 0., 0.); vec2 id = floor(b.xz / .34 + .5); float k = h2(id), k2 = h2(id + 9.); vec3 l = vec3(b.x - id.x * .34 + (k - .5) * .10, p.y + .62, b.z - id.y * .34 + (k2 - .5) * .10); float d1 = (length(l / vec3(1., .62, .86)) - .10 - .07 * k) * .7; float r = mix(.16, .60, uC); vec3 m = p - vec3(0., -.56 + r * .72, 0.); m.xy = ro(uA * 14. / r * .55) * m.xy; float d2 = pebble(m, r, 3., uB); bed = p.y + .62; if (d2 < min(d1, bed)) { loc = m; rid = 2.; return d2; } loc = l + k * 7.; rid = k; return min(d1, bed);
}
vec3 stones(vec2 p) {
  vec3 o = vec3(0., .95, -3.1), d = normalize(vec3(p * .74, 1.5)); d.yz = ro(-.30) * d.yz; float a = uMode == 6 ? .62 : .0; o.xz = ro(a) * o.xz; d.xz = ro(a) * d.xz; float t = 1.2, m = 0.; for (int i = 0; i < 64; i++) { m = map(o + d * t); if (m < .003 || t > 8.) break; t += m * .72; }
  vec3 P = o + d * t, sk = uMode == 6 ? mix(vec3(.62, .76, .90), vec3(.30, .50, .76), clamp(p.y * .5 + .5, 0., 1.)) : vec3(.20, .48, .62); if (t > 8.) return sk; map(P); bool g = bed < .006; vec3 L = loc; float id = rid; vec2 e = vec2(.006, 0.); float m0 = map(P); vec3 n = normalize(vec3(map(P + e.xyy) - m0, map(P + e.yxy) - m0, map(P + e.yyx) - m0) + 1e-6), s = normalize(vec3(-.5, .85, -.45)); vec2 r;
  vec3 c; if (g) c = uMode == 6 ? mix(vec3(.46, .40, .30), vec3(.36, .42, .20), vn(P.xz * 3.)) * (.75 + .5 * vn(P.xz * 18.)) : vec3(.40, .33, .24) * (.7 + .6 * vn((P.xz + vec2(uA * 14., 0.)) * 14.));
  else if (uMode == 6 || id > 1.5) { vec3 w = abs(n); vec2 tq = uMode == 7 ? L.xy + L.z * .7 : w.y > .6 ? L.xz : w.x > w.z ? L.zy : L.xy; vec4 v = vor(tq * 13., .9, r); c = mineral(v, r, 13.) * .92; } else c = mix(vec3(.58, .50, .42), vec3(.42, .44, .46), id) * (.8 + .4 * vn(L.xy * 20.));
  float li = max(dot(n, s), 0.), sh = 1., q = .04; for (int i = 0; i < 14; i++) { float v = map(P + n * .012 + s * q); sh = min(sh, 7. * v / q); q += clamp(v, .03, .18); if (sh < .02 || q > 2.) break; } c *= vec3(.38, .42, .50) + vec3(.92, .84, .70) * li * clamp(sh, 0., 1.);
  if (uMode == 7) { float wv = vn(vec2(P.x * 3. + uA * 20., P.z * 7.)); c = mix(c, vec3(.16, .46, .62), .24 + .10 * smoothstep(3., 5., t)) + .16 * smoothstep(.62, .80, wv); } return c;
}
void main() {
  float R = length(q); if (R > 1.) discard; vec3 c = vec3(0.); vec2 r, p = q; float aa = 1.6 / uPx;
  if (uMode == 0 || uMode == 1) { // 结晶：a 晶体大小，b 已经结晶的比例，c 气孔
    float s = mix(20., 3.1, uA); vec4 v = vor(p * s + 3., .85, r); float grow = smoothstep(0., 1., clamp(uB * 1.5 - v.w * .5, 0., 1.)), w = aa * s; vec3 m = uMode == 0 ? mineral(v, r, s) : mix(vec3(.20, .19, .21), vec3(.42, .40, .42), v.z) * (.8 + .4 * vn(p * 40.));
    float inC = (1. - smoothstep(grow * .95 - w, grow * .95 + w, v.x)) * smoothstep(.0, .02 + w, v.y); inC = mix(inC, smoothstep(0., .02 + w, v.y), smoothstep(.85, 1., grow)); vec3 gap = mix(melt(p), m * .45, smoothstep(.9, 1., uB)); c = mix(gap, m, inC * step(.01, grow)); c = mix(c, c * vec3(1.35, .75, .55), (1. - uB) * .5);
    if (uC > .01) { vec4 b = vor(p * 3.4 + 11., .8, r); float rr = (.16 + .24 * b.z) * uC * step(.25, b.w), d = length(r * vec2(1., 1.25)); float k = 1. - smoothstep(rr - aa * 3.4, rr + aa * 3.4, d); c = mix(c, mix(vec3(.05), vec3(.22, .18, .18), smoothstep(rr * .3, rr, d - r.y * .25)), k); c += .25 * (1. - smoothstep(0., .03, abs(d - rr))) * step(r.y, 0.) * step(.01, rr); }
  } else if (uMode == 2) { // 沉积物：a 颗粒大小，b 压实，c 胶结
    float s = mix(13., 3.4, uA), sq = mix(1., 1.42, uB); vec2 g = p * vec2(1., sq) * s + vec2(0., uT * 0.); vec4 v = vor(g + 5., mix(.9, .72, uB), r); float fill = mix(.30 + .10 * v.z, .62, uB * .9), w = aa * s; float d = min(fill - v.x * (1. + .10 * sin(atan(r.y, r.x) * 3. + v.z * 20.)), v.y - mix(.055, .012, uB));
    vec3 k = v.z < .3 ? vec3(.93, .80, .56) : v.z < .6 ? vec3(.82, .62, .40) : v.z < .8 ? vec3(.74, .72, .68) : vec3(.62, .44, .34); k *= .80 + .34 * smoothstep(.5, -.3, r.x * .6 + r.y * -.8) + .08 * vn(r * 16. + v.w * 30.); vec3 water = mix(vec3(.16, .42, .58), vec3(.26, .58, .72), vn(p * 5. + uT * .25)), cem = vec3(.72, .52, .32) * (.85 + .3 * vn(p * 34.)); c = mix(mix(water, cem, uC), k, smoothstep(-w, w, d));
  } else if (uMode == 3) { // 石灰岩 → 大理岩：a 变质程度，b 熔化
    float lay = fract(p.y * 2.6 + .10 * sin(p.x * 5.)), n = fbm(p * 9.); vec3 L = mix(vec3(.80, .74, .60), vec3(.68, .62, .50), smoothstep(.4, .6, lay)) * (.82 + .34 * n); L *= 1. - .3 * (1. - smoothstep(.0, .05, abs(lay - .5)));
    vec4 f = vor(p * 2.3 + 1.7, .7, r); float a = f.w * 6.28; vec2 t = mat2(cos(a), -sin(a), sin(a), cos(a)) * r; float d = length(t * vec2(1., 1.35)), sh = (1. - smoothstep(.27, .27 + aa * 3., d)) * step(-.10, t.y) * step(.30, f.z); float rib = .5 + .5 * sin(atan(t.x, t.y + .12) * 26.); L = mix(L, mix(vec3(.96, .93, .84), vec3(.62, .52, .40), rib * .7), sh * (1. - smoothstep(.12, .62, uA)));
    float s = mix(11., 3.6, uA); vec4 v = vor(p * s, .9, r); float w = aa * s, an = v.w * 6.28, pl = dot(r, vec2(cos(an), sin(an))); vec3 M = mix(vec3(.80, .82, .86), vec3(.99, .98, .97), v.z) * (.90 + .12 * step(0., pl)) * (1. - .10 * smoothstep(.42, .5, abs(fract(pl * 7.) - .5))); M *= smoothstep(-.01, .02 + w, v.y) * .3 + .7; M = mix(M, M * vec3(.62, .68, .80), smoothstep(.52, .70, fbm(p * 1.6 + 4.)) * .6);
    c = mix(L, M, smoothstep(.15, .75, uA + .30 * (v.z - .5))); c = mix(c, melt(p), smoothstep(0., 1., uB * 1.7 - .7 * fbm(p * 4.)));
  } else if (uMode == 4) { // 页岩 → 板岩：a 变质程度，b 熔化
    // 板岩：细密、平直、互相平行的劈理面，颗粒太细，看不出来
    float an = mix(0., .62, smoothstep(.1, .9, uA)); vec2 t = mat2(cos(an), -sin(an), sin(an), cos(an)) * p; float g = t.y * 46. + 90., id = floor(g), f = fract(g), w = aa * 46., tn = .45 * h2(vec2(id, 2.)) + .35 * vn(vec2(t.y * 7. + 20., 6.)) + .20 * vn(vec2(t.x * .8, t.y * 60.));
    c = mix(vec3(.24, .31, .42), vec3(.46, .56, .70), smoothstep(.15, .85, tn)); c *= 1. - (.15 + .45 * h2(vec2(id, 9.))) * (1. - smoothstep(.05, .14 + w, f)); c += .10 * uA * smoothstep(.75, 1., sin(t.y * 9. + 2.));
    // 页岩：很薄的平行纹层，颗粒太细，看不出来
    float yy = p.y + .020 * sin(p.x * 2.4 + 1.) + .006 * sin(p.x * 6.5), n1 = yy * 27. + 60. + .8 * vn(vec2(yy * 5., 4.)), i1 = floor(n1), f1 = fract(n1), tone = .40 * h2(vec2(i1, 5.)) + .35 * vn(vec2(yy * 9., 2.)) + .25 * vn(vec2(p.x * 1.3, yy * 52.));
    vec3 sh = mix(vec3(.36, .30, .25), vec3(.74, .65, .53), smoothstep(.15, .85, tone)); float w1 = aa * 27.; sh *= 1. - (.20 + .45 * h2(vec2(i1, 8.))) * (1. - smoothstep(.04, .10 + w1, f1)); sh += .07 * smoothstep(.80, .98, f1);
    c = mix(sh, c, smoothstep(.32, .66, uA)); c = mix(c, melt(p), smoothstep(0., 1., uB * 1.7 - .7 * fbm(p * 4.)));
  } else if (uMode == 6 || uMode == 7) c = stones(p);
  else c = melt(p);
  c *= 1. - .34 * smoothstep(.72, 1., R); c = mix(c, vec3(1.), smoothstep(.955 - aa, .955, R)); gl_FragColor = vec4(c, (1. - smoothstep(1. - 2. * aa, 1., R)) * uAl);
}`;
/**
 * 放大镜。x、y：圆心离演示区左上角多少 rem；r：半径；at(v)：指向模型上的哪一点；text：下方的字；small：指针的圈画小一点
 * 返回 { set({ mode, a, b, c }), text(字), show(v), at(f) }
 */
export function lens({ x = 102, y = 24, r = 18, mode = 0, a = 0, b = 0, c = 0, at = null, text = '', small = false } = {}) {
  const { stage } = ctx, U = { uMode: { value: mode }, uA: { value: a }, uB: { value: b }, uC: { value: c }, uT: { value: 0 }, uAl: { value: 0 }, uPx: { value: 200 }, uP: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; uniform vec2 uP, uR; void main() { q = position.xy; gl_Position = vec4(uP + position.xy * uR, 0., 1.); }', fragmentShader: FRAG }));
  m.frustumCulled = false; m.renderOrder = 50; stage.add(m); stage.own({ remove() { m.geometry.dispose(); m.material.dispose(); } });
  const cap = h('div.lens-cap'), line = h('div.lens-line'), dot = h(`div.lens-dot${small ? '.sm' : ''}`); cap.innerHTML = text; let vis = true, aim = at; const v = new THREE.Vector3();
  stage.overlay(line); stage.overlay(dot); stage.overlay(cap);
  stage.tick((dt) => { U.uT.value += dt; });
  stage.onFrame(() => {
    const R = stage.size.rem, w = stage.size.w, H = stage.size.h, cx = (62 + x) * R, cy = y * R; U.uP.value.set(cx / w * 2 - 1, 1 - cy / H * 2); U.uR.value.set(r * R / w * 2, r * R / H * 2); U.uPx.value = r * R * stage.renderer.getPixelRatio(); m.visible = vis;
    cap.style.left = `${x}rem`; cap.style.top = `${y + r + .8}rem`; cap.style.display = vis && cap.innerHTML ? '' : 'none'; const on = vis && aim; line.style.display = dot.style.display = on ? '' : 'none';
    if (on) { aim(v); const p = stage.project(v), px = p.x / R - 62, py = p.y / R, d = Math.hypot(px - x, py - y), an = Math.atan2(py - y, px - x); line.style.width = `${Math.max(0, d - r)}rem`; line.style.transform = `translate(${x + Math.cos(an) * r}rem, ${y + Math.sin(an) * r}rem) rotate(${an}rad)`; dot.style.transform = `translate(${px}rem, ${py}rem)`; if (d < r) line.style.display = 'none'; }
  });
  stage.tween('lens' + (lens.n = (lens.n || 0) + 1), .5, (t) => { U.uAl.value = t; });
  return { set(o) { if ('mode' in o) U.uMode.value = o.mode; if ('a' in o) U.uA.value = o.a; if ('b' in o) U.uB.value = o.b; if ('c' in o) U.uC.value = o.c; stage.touch(); return this; }, text(t) { if (cap.innerHTML !== t) cap.innerHTML = t; return this; }, show(v_) { vis = v_; stage.touch(); return this; }, at(f) { aim = f; return this; }, u: U };
}
