// 航天器身后的背景：地球、月球、金星、太阳、小行星，以及月面和火星表面。
import moonUrl from './assets/moon.jpg';
import venusUrl from './assets/venus.jpg';
import { ctx, THREE, tex, random } from './common.js';
import { ball, bodyMaterial, makeSun } from './body.js';
import { makeLab } from './planetlab.js';
import { asteroid, mat } from './models.js';

const MOON = tex(moonUrl), VENUS = tex(venusUrl), LIGHT = new THREE.Vector3(-.74, .50, .46).normalize(), made = {};

/** 能无缝拼接的地表小图：起伏、环形坑，光照直接画进去 */
function groundTexture(kind) {
  const N = 512, H = new Float32Array(N * N), r = random(kind === 'mars' ? 9 : 4), w = (v) => (v % N + N) % N;
  for (let o = 0, f = 4, a = 1; o < 7; o++, f *= 2, a *= .52) { const g = new Float32Array(f * f).map(() => r()), s = f / N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * s, y = j * s, xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), A = g[yi * f + xi], B = g[yi * f + (xi + 1) % f], C = g[((yi + 1) % f) * f + xi], E = g[((yi + 1) % f) * f + (xi + 1) % f]; H[j * N + i] += a * (A + (B - A) * p + (C - A) * q + (A - B - C + E) * p * q) * 9; } }
  for (let k = 0; k < (kind === 'mars' ? 60 : 420); k++) { const R = 2.5 + Math.pow(r(), 4) * 34, cx = r() * N, cy = r() * N, e = Math.ceil(R * 1.6); for (let j = -e; j <= e; j++) for (let i = -e; i <= e; i++) { const d = Math.hypot(i, j) / R; if (d > 1.6) continue; H[w(Math.round(cy + j)) * N + w(Math.round(cx + i))] += R * (d < 1 ? (d * d - 1) * .32 + .07 * d : .07 * (1.6 - d) / .6); } }
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), base = kind === 'mars' ? [196, 112, 66] : [150, 147, 142];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h0 = H[j * N + i], dx = H[j * N + (i + 1) % N] - h0, dy = H[((j + 1) % N) * N + i] - h0, L = (-dx * LIGHT.x - dy * LIGHT.z + LIGHT.y * 1.25) / Math.hypot(dx, dy, 1.25), k = .30 + Math.max(0, L) * 1.05 + (r() - .5) * .05, q = (j * N + i) * 4; for (let b = 0; b < 3; b++) im.data[q + b] = Math.min(255, base[b] * k); im.data[q + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function ground(kind) {
  const g = new THREE.Group(), p = [], ix = [], A = 96, B = 60, rnd = random(12), mars = kind === 'mars';
  const hh = (x, z) => { const r = Math.hypot(x, z), s = Math.min(1, Math.max(0, (r - 3) / 5)); return -r * r / 130 + s * (Math.sin(x * .55 + 1) * Math.sin(z * .43 + 2) * .34 + Math.sin(x * .21 + z * .31) * .55 + Math.sin(x * 1.3 - z * 1.1) * .10); };
  for (let i = 0; i <= B; i++) { const r = 26 * Math.pow(i / B, 1.8); for (let j = 0; j <= A; j++) { const a = j / A * 6.28319, x = r * Math.cos(a), z = r * Math.sin(a); p.push(x, hh(x, z), z); if (i < B && j < A) { const k = i * (A + 1) + j; ix.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  const sky = new THREE.Vector3(...(mars ? [.80, .62, .45] : [0, 0, 0]));
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: groundTexture(kind) }, uL: { value: LIGHT }, uSky: { value: sky }, uF: { value: mars ? 1 : 0 } },
    vertexShader: 'varying vec3 v, n; void main(){ v = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 v, n; uniform sampler2D t; uniform vec3 uL, uSky; uniform float uF;
void main(){ vec3 a = texture2D(t, v.xz / 2.6).rgb, b = texture2D(t, v.zx * vec2(1., -1.) / 11.3 + .37).rgb; float r = length(v.xz); vec3 c = a * mix(1., dot(b, vec3(.33)) * 2.3, .72); float s = abs(dot(normalize(n), uL)); c *= .55 + s * .95;
 vec2 q = v.xz - vec2(.42, -.30); q = mat2(.85, -.52, .52, .85) * q; c *= 1. - .62 * exp(-dot(q * vec2(.95, 1.75), q * vec2(.95, 1.75)) * 1.3); // 着陆器的影子
 c = mix(c, uSky, uF * smoothstep(3., 26., r) * .9); c *= mix(1. - .35 * smoothstep(8., 26., r), 1., uF); gl_FragColor = vec4(c, 1.); }` })); g.add(m);
  // 石块
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat('rock').clone(), 150), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(); rocks.material.color.setStyle(mars ? '#a5623c' : '#8b8883', THREE.LinearSRGBColorSpace);
  for (let i = 0; i < 150; i++) { const a = rnd() * 6.283, r = 1.5 + Math.pow(rnd(), 1.6) * 12, s = .012 + Math.pow(rnd(), 4) * .11 * (1 + r * .12), x = r * Math.cos(a), z = r * Math.sin(a); q.setFromEuler(E.set(rnd() * 6, rnd() * 6, rnd() * 6)); rocks.setMatrixAt(i, M.compose(P.set(x, hh(x, z) + s * .25, z), q, S.set(s * (1 + rnd()), s * .8, s * (1 + rnd() * .6)))); } rocks.frustumCulled = false; g.add(rocks);
  if (mars) { const d = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { s: { value: sky } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec3 v; uniform vec3 s; void main(){ float h = max(normalize(v).y, 0.); gl_FragColor = vec4(mix(s, s * vec3(.50, .46, .50), pow(h, .6)), 1.); }' })); d.renderOrder = -8; g.add(d); g.dome = d; }
  return g;
}
/** 白天的天空 */
const daySky = () => { const d = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec3 v; void main(){ float h = max(normalize(v).y, 0.); gl_FragColor = vec4(mix(vec3(.62, .74, .84), vec3(.20, .40, .68), pow(h, .55)), 1.); }' })); d.renderOrder = -8; return d; };
const get = (k, f) => made[k] || (made[k] = f());

/** 换背景。返回 { obj, ground, light, frame(画面信息) } */
export function backdrop(bg) {
  if (bg === 'moonGround' || bg === 'moonFar' || bg === 'marsGround') {
    const g = new THREE.Group(), gr = get(bg === 'marsGround' ? 'gMars' : 'gMoon', () => ground(bg === 'marsGround' ? 'mars' : 'moon')); g.add(gr);
    // 月球正面能看到地球，背面看不到
    const e = bg === 'moonGround' ? get('farEarth', () => new THREE.Mesh(ball, bodyMaterial(ctx.stage.textures.day, { light: { value: new THREE.Vector3() }, night: .12, air: [.25, .5, 1], gain: 1.5 }))) : null; if (e) g.add(e);
    return { obj: g, ground: true, light: LIGHT, frame(f) { if (gr.dome) gr.dome.position.copy(ctx.stage.camera.position); if (e) { f.put(e, .62, .74, 9, .115); e.rotation.y = -1.7; e.material.uniforms.uSun.value.copy(e.position).addScaledVector(LIGHT, 100); } } };
  }
  if (bg === 'karst') { const d = get('karst', daySky); return { obj: d, ground: true, light: LIGHT, lat: 27, latMin: 15, up: .08, frame() { d.position.copy(ctx.stage.camera.position); } }; }
  if (bg === 'earth') { const g = get('lab', makeLab), u = g.u; return { obj: g, frame(f) { f.put(g, .62, -1.5, 3.2, 1.72); u.uDry.value = u.uIce.value = u.uHeat.value = u.uHaze.value = u.uSteam.value = 0; u.uAir.value = 1; g.gas.uAmt.value = 0; u.uSun.value.copy(f.light); g.ball.rotation.y = -2.75 + performance.now() / 90000; g.ball.rotation.x = .30; g.sync(); } }; }
  if (bg === 'moon' || bg === 'venus') { const m = get(bg, () => new THREE.Mesh(ball, bodyMaterial(bg === 'moon' ? MOON : VENUS, { light: { value: new THREE.Vector3() }, night: .03, gain: 1.25, air: bg === 'venus' ? [.35, .22, .08] : [0, 0, 0] }))); return { obj: m, frame(f) { f.put(m, .66, -1.05, 3.2, 1.22); m.rotation.y = 3.4; m.material.uniforms.uSun.value.copy(m.position).addScaledVector(f.light, 300); } }; }
  if (bg === 'sun') { const s = get('sun', () => makeSun({ glow: 5 })); return { obj: s, frame(f) { f.put(s, -.60, .34, 3.2, .50); s.face(); } }; }
  if (bg === 'asteroid') { const a = get('rock', asteroid); return { obj: a, frame(f) { f.put(a, .74, -.86, 2.2, .62); a.rotation.y = performance.now() / 16000; a.rotation.x = .3; } }; }
  return { obj: new THREE.Group(), frame() {} };
}
