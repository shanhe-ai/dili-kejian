// 天体的外观：带昼夜的球体、太阳、星点。
import sunUrl from './assets/sun.jpg';
import { ctx, THREE, tex } from './common.js';

const sunTex = tex(sunUrl);
export const ball = new THREE.SphereGeometry(1, 64, 32);
const ballVert = 'varying vec2 vU; varying vec3 vN, vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }';

/** 行星、月球。light：{ value: 太阳的世界坐标 }，可以几颗共用；night：背光面的亮度；air：边缘泛光的颜色 */
export function bodyMaterial(map, { light, night = .07, air = [0, 0, 0], gain = 1.08 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: map }, uSun: light || { value: new THREE.Vector3(-50, 10, 20) }, uNight: { value: night }, uAir: { value: new THREE.Vector3(...air) }, uGain: { value: gain } }, vertexShader: ballVert,
    fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vN, vW; uniform sampler2D t; uniform vec3 uSun, uAir; uniform float uNight, uGain;
void main(){ vec3 n = normalize(vN), l = normalize(uSun - vW), v = normalize(cameraPosition - vW); float s = dot(n, l), f = max(dot(n, v), 0.);
 vec3 c = texture2D(t, vU).rgb * (uNight + uGain * pow(max(s, 0.), .6) * smoothstep(-.04, .16, s)) * (.72 + .28 * pow(f, .6));
 c += uAir * pow(1. - f, 3.) * smoothstep(-.25, .5, s); gl_FragColor = vec4(c, 1.); }`,
  });
}
/** 土星环。半径以土星半径为 1 */
export function ringMesh(map, light) {
  const A = 1.237, B = 2.327, g = new THREE.RingGeometry(A, B, 128, 1), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - A) / (B - A), .5);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { t: { value: map }, uSun: light, uC: { value: new THREE.Vector3() }, uR: { value: 1 } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vW; uniform sampler2D t; uniform vec3 uSun, uC; uniform float uR;
void main(){ vec3 c = texture2D(t, vec2(clamp(vU.x, .004, .996), .5)).rgb; float a = smoothstep(.02, .42, c.g) * .95;
 vec3 d = normalize(vW - uSun), q = vW - uC; float k = dot(q, d), e = length(q - d * k); float sh = k > 0. ? smoothstep(uR * .97, uR * 1.03, e) : 1.; // 土星投在环上的影子
 gl_FragColor = vec4(c * 1.15 * mix(.1, 1., sh), a); }`,
  }));
  m.renderOrder = 2; m.onBeforeRender = () => { m.getWorldPosition(m.material.uniforms.uC.value); m.material.uniforms.uR.value = m.matrixWorld.getMaxScaleOnAxis(); };
  return m;
}
const billboard = new THREE.PlaneGeometry(1, 1);
/** 太阳：NASA 的 SDO 卫星影像 + 光晕。正面一直朝向镜头。glow：光晕大小 */
export function makeSun({ glow = 7 } = {}) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 64, 32); geo.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { t: { value: sunTex }, a: { value: 1 } }, vertexShader: ballVert,
    fragmentShader: 'precision highp float; varying vec2 vU; varying vec3 vN, vW; uniform sampler2D t; void main(){ float f = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.); vec3 c = texture2D(t, vU).rgb; c = c * (.82 + .3 * f) + vec3(.30, .20, .06) * f; gl_FragColor = vec4(mix(vec3(1., .78, .36), c, smoothstep(0., .38, f)), 1.); }' }));
  const halo = new THREE.Mesh(billboard, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: glow / 2 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec2 v; uniform float k; void main(){ float r = length(v) * k, e = max(r - 1., 0.); float a = exp(-e * 2.8) * .8 + exp(-e * .9) * .3; a *= smoothstep(k, k * .5, r); gl_FragColor = vec4(vec3(1., .70, .30) * a, 1.); }',
  }));
  halo.scale.setScalar(glow); halo.renderOrder = -2; g.add(halo, m); g.core = m; g.halo = halo;
  const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  g.face = () => { // 每帧调用
    const { stage } = ctx; g.getWorldQuaternion(q).invert(); halo.quaternion.copy(q).multiply(stage.camera.quaternion);
    m.quaternion.copy(halo.quaternion).multiply(q.setFromAxisAngle(Y, Math.sin(performance.now() / 14000) * .45));
  };
  return g;
}

/** 一批星点。list：[x, y, z, 直径（1080p 像素）, r, g, b]。fade：整体亮度；twinkle：闪烁幅度 */
export function starPoints(list, { twinkle = 0, near = 0 } = {}) {
  const N = list.length, p = new Float32Array(N * 3), s = new Float32Array(N), c = new Float32Array(N * 3);
  list.forEach((v, i) => { p.set(v.slice(0, 3), i * 3); s[i] = v[3]; c.set(v.slice(4, 7), i * 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); g.setAttribute('c', new THREE.BufferAttribute(c, 3));
  const u = { k: { value: 1 }, fade: { value: 1 }, time: { value: 0 }, tw: { value: twinkle }, near: { value: near } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    // near 大于 0 时近大远小，值是“大小不变”的那个距离
    vertexShader: `attribute float s; attribute vec3 c; varying vec3 vc; uniform float k, time, tw, near;
void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); float z = near > 0. ? clamp(near / max(-q.z, .01), .3, 5.) : 1.; float h = fract(sin(dot(position, vec3(12.98, 78.23, 37.72))) * 4375.5);
 vc = c * (1. - tw * (.5 + .5 * sin(time * (2. + h * 5.) + h * 40.))); gl_PointSize = max(s * k * z, 1.2); gl_Position = projectionMatrix * q; }`,
    fragmentShader: 'precision highp float; varying vec3 vc; uniform float fade; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 4.) * .55 + smoothstep(.62, .22, d) * .85; gl_FragColor = vec4(vc * a * smoothstep(1., .8, d) * fade, 1.); }',
  }));
  m.frustumCulled = false; m.u = u; m.onBeforeRender = () => { u.k.value = ctx.stage.px; u.time.value = performance.now() / 1000; };
  return m;
}
/** 恒星的色指数 → 颜色（蓝白到橙红） */
export function starColor(bv) { const t = Math.min(1, Math.max(0, (bv + .3) / 2)); return t < .4 ? [.68 + t * .8, .80 + t * .5, 1] : [1, 1 - (t - .4) * .55, 1 - (t - .4) * 1.15]; }
