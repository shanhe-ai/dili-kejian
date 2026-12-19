// 水的流动：沿一条路径的半透明箭头带，加上在带子里流动的水粒子。一条路径就是水循环的一个环节。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { random } from './solid.js';

/** 经过给定各点的平滑曲线，等距取 n+1 个点 */
export function path(pts, n = 72) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), P = c.getSpacedPoints(n); return { P, len: c.getLength(), at(t, v) { const u = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(u); return v.copy(P[i]).lerp(P[i + 1], u - i); } }; }

const VERT = /* glsl */`attribute vec3 nxt; attribute vec2 st; uniform float uW, uHead, uLen, uGrow; varying vec2 q; varying float vS;
void main() { float s = st.x; q = vec2(s, st.y); vS = s; vec4 a = modelViewMatrix * vec4(position, 1.), b = modelViewMatrix * vec4(nxt, 1.); vec2 d = b.xy - a.xy; d = normalize(d + vec2(1e-6, 0.));
  float left = (uGrow - s) * uLen, w = left < uHead ? max(left, 0.) / uHead * 2.1 : 1.; a.xy += vec2(-d.y, d.x) * st.y * uW * w; gl_Position = projectionMatrix * a; }`;
const FRAG = /* glsl */`precision highp float; varying vec2 q; varying float vS; uniform vec3 uC; uniform float uO, uT, uLen, uGrow, uHead, uW;
void main() { if (vS > uGrow) discard; float left = (uGrow - vS) * uLen, head = step(left, uHead), s = vS * uLen / uW, w = abs(q.y);
  float chev = fract((s - uT * 3.2 + w * .9) * .30), k = smoothstep(.0, .12, chev) * smoothstep(.62, .40, chev);
  float edge = smoothstep(1., .86, w); vec3 c = mix(uC, vec3(1.), k * .42 * (1. - head)); float a = mix(.42 + .36 * k, .95, head) * edge * mix(smoothstep(0., .10, vS), 1., head); gl_FragColor = vec4(c, a * uO); }`;

/**
 * pts：[[x, y, z], …]；color；width 带子半宽；n 粒子数；size 粒子大小（1080p 像素）；speed 每秒走多远；spread 粒子离开中线多远
 * 返回 { on(0—1, 秒) 显隐, grow(秒) 从头长出来, at(t, v) }
 */
export function flow(pts, { color = '#4aa8ff', width = .030, head = .11, n = 40, size = 9, speed = .34, spread = .030, opacity = 1, order = 9, depth = true, ribbon = true, dot = color, wave = 0, shown = true } = {}) {
  const { stage } = ctx, L = path(pts), P = L.P, N = P.length, g = new THREE.Group(), made = [], u = { uC: { value: stage.color(color) }, uO: { value: shown ? opacity : 0 }, uT: { value: 0 }, uLen: { value: L.len }, uGrow: { value: 1 }, uHead: { value: head }, uW: { value: width } };
  if (ribbon) {
    const p = [], q = [], st = [], ix = []; for (let i = 0; i < N; i++) { const a = P[i], b = i < N - 1 ? P[i + 1] : a.clone().multiplyScalar(2).sub(P[i - 1]); for (const s of [-1, 1]) { p.push(a.x, a.y, a.z); q.push(b.x, b.y, b.z); st.push(i / (N - 1), s); } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('nxt', new THREE.Float32BufferAttribute(q, 3)); geo.setAttribute('st', new THREE.Float32BufferAttribute(st, 2)); geo.setIndex(ix);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = order; g.add(m); made.push(geo, m.material);
  }
  const R = random(Math.round(Math.abs(pts[0][0] * 971 + pts[0][1] * 577) + 11 + n)), seed = Array.from({ length: n }, () => [R(), R() * 2 - 1, R() * 2 - 1, .6 + .6 * R()]);
  if (n) {
    const geo = new THREE.BufferGeometry(), d = new Float32Array(n * 3), a = new Float32Array(n); geo.setAttribute('position', new THREE.BufferAttribute(d, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('s', new THREE.BufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage));
    const k = { value: 1 }, m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { uO: u.uO, c: { value: stage.color(dot) }, k }, transparent: true, depthWrite: false, depthTest: depth, vertexShader: 'attribute float s; uniform float k; varying float v; void main() { v = s; gl_PointSize = k * s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); if (s <= .02) gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: 'precision highp float; uniform vec3 c; uniform float uO; varying float v; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = length(p), hi = smoothstep(.55, .0, length(p + vec2(.28, .30))); gl_FragColor = vec4(mix(mix(c, vec3(1.), .25) * mix(.72, 1.1, 1. - d), vec3(1.), hi), uO * smoothstep(1., .72, d)); }' }));
    m.frustumCulled = false; m.renderOrder = order + 1; g.add(m); made.push(geo, m.material); const v = new THREE.Vector3(); let t = 0;
    stage.onFrame(() => { k.value = size * stage.px; });
    stage.tick((dt) => { u.uT.value += dt; if (u.uO.value < .01) return; t += dt * speed / L.len; for (let i = 0; i < n; i++) { const [a0, b, c, w] = seed[i], s = (a0 + t * (.85 + .3 * w)) % 1; L.at(s, v); const o = wave ? wave * Math.sin(s * L.len * 16 + c * 6 + t * 5) : 0; d[i * 3] = v.x + b * spread + o; d[i * 3 + 1] = v.y + c * spread * .6; d[i * 3 + 2] = v.z + (c * .7 - b * .3) * spread; a[i] = s > u.uGrow.value ? 0 : w * 1.3 * Math.min(1, s * 12, (1 - s) * 12); } geo.attributes.position.needsUpdate = geo.attributes.s.needsUpdate = true; });
  } else stage.tick((dt) => { u.uT.value += dt; });
  stage.add(g); stage.own({ remove() { made.forEach((m) => m.dispose()); } }); const key = 'fl' + g.id; g.visible = shown;
  return { group: g, u, L, at: (t, v) => L.at(t, v), mid: (t = .5) => { const v = new THREE.Vector3(); L.at(t, v); return [v.x, v.y, v.z]; }, get value() { return u.uO.value; },
    on(v, dur = .5) { const a = u.uO.value; if (v > 0) g.visible = true; stage.tween(key, dur, (t) => { u.uO.value = a + (v * opacity - a) * t; if (t >= 1 && !v) g.visible = false; }); },
    grow(dur = 1.2, opt) { g.visible = true; u.uO.value = opacity; stage.tween(key + 'g', dur, (t) => { u.uGrow.value = t; }, opt); } };
}
