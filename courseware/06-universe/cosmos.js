// 从地球到宇宙：四级场景套在一起，一个数 z（0 地球，1 太阳系，2 银河系，3 宇宙）控制远近。
import galaxyUrl from './assets/galaxy.jpg';
import galaxiesUrl from './assets/galaxies.jpg';
import moonUrl from './assets/moon.jpg';
import { llToVec } from '../../shared/globe/geo.js';
import { ctx, THREE, giveWay, spread, tex, random, smooth, clamp } from './common.js';
import { ball, bodyMaterial, starPoints, starColor } from './body.js';
import { makeSolar, onOrbit } from './solar.js';

const galaxyTex = tex(galaxyUrl, { wrap: false }), galaxiesTex = tex(galaxiesUrl, { wrap: false }), moonTex = tex(moonUrl);
/** 相邻两级的大小之比（示意，远小于真实差别） */
const RATIO = [.056, .012, .07], C = [0]; RATIO.forEach((r, i) => C.push(C[i] + Math.log(r)));
const cum = (z) => { const k = Math.min(2, Math.floor(z)); return C[k] + (C[k + 1] - C[k]) * (z - k); };
const HALF = 2.7; // 银河系俯视图的半宽
// 太阳在图上的位置：对照同一作者带标注的银河系图（PIA19341）量出
const SUN_IN_GALAXY = new THREE.Vector3((.512 - .5) * 2 * HALF, 0, (.682 - .5) * 2 * HALF), US = new THREE.Vector3(.5, -.1, .35);

/** 太阳附近的恒星（位置示意） */
export function nearStars(N = 1500, R = 7) {
  const rnd = random(5), L = [];
  for (let i = 0; i < N; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.2832, q = Math.sqrt(1 - z * z), r = .5 + R * Math.cbrt(rnd()), c = starColor(rnd() * 1.6 - .2), m = Math.pow(rnd(), 5); L.push([r * q * Math.cos(a), r * z, r * q * Math.sin(a), 3 + m * 9, ...c.map((v) => v * (.55 + m * .45))]); }
  return starPoints(L, { near: 9.7 });
}
/** 银河系：按 NASA 的俯视图撒出六万多颗星点，中间厚、边缘薄 */
export function makeGalaxy() {
  const g = new THREE.Group(), n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(galaxyTex.image, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, acc = []; let sum = 0;
  for (let i = 0; i < n * n; i++) { const l = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; sum += l < .05 ? 0 : Math.pow(l, 1.7); acc.push(sum); }
  const rnd = random(23), L = [], gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
  for (let k = 0; k < 62000; k++) {
    const t = rnd() * sum; let a = 0, b = n * n - 1; while (a < b) { const m = (a + b) >> 1; if (acc[m] < t) a = m + 1; else b = m; }
    const px = a % n + rnd(), py = Math.floor(a / n) + rnd(), X = (px / n - .5) * 2 * HALF, Z = (py / n - .5) * 2 * HALF, r = Math.hypot(X, Z), hgt = .022 + .20 * Math.exp(-r * r / .16), big = Math.pow(rnd(), 14), w = .30 + rnd() * .35 + big;
    L.push([X, gauss() * hgt, Z, 1.5 + rnd() * 1.3 + big * 3, ...[0, 1, 2].map((j) => Math.min(1, (d[a * 4 + j] / 255 * .75 + .22) * w))]);
  }
  const stars = starPoints(L, { near: 9.7 }), disc = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: galaxyTex }, fade: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 v; uniform sampler2D t; uniform float fade; void main(){ vec3 c = texture2D(t, v).rgb; gl_FragColor = vec4(c * c * 1.25 * fade, 1.); }',
  }));
  disc.rotation.x = -Math.PI / 2; g.add(disc, stars); g.fade = (v, s) => { disc.material.uniforms.fade.value = v * (1 + .9 * (1 - Math.min(1, s))); stars.u.fade.value = v * Math.pow(Math.min(1, s), 1.9); g.visible = v > .004; }; return g;
}
/** 宇宙中的许多星系：哈勃望远镜拍到的 16 个真实星系，位置示意 */
function makeUniverse() {
  const rnd = random(91), N = 2600, p = [], a = [], hubs = Array.from({ length: 26 }, () => [0, 1, 2].map(() => (rnd() - .5) * 13));
  const eye = new THREE.Vector3(...llToVec(14, 157)), w = new THREE.Vector3(), offAxis = (v) => w.set(v[0] - US.x, v[1] - US.y, v[2] - US.z).addScaledVector(eye, -w.dot(eye)).length(); // 默认视角下不让别的星系挡在银河系前面
  while (a.length < N * 4) {
    const h = hubs[Math.floor(rnd() * hubs.length)], far = rnd() < .55, v = far ? [0, 1, 2].map(() => (rnd() - .5) * 16) : h.map((c) => c + (rnd() + rnd() + rnd() - 1.5) * 2.2);
    if (Math.hypot(v[0] - US.x, v[1] - US.y, v[2] - US.z) < .55 || offAxis(v) < .42) continue; p.push(...v); const b = Math.pow(rnd(), 4); a.push(Math.floor(rnd() * 16), 13 + b * 60, rnd() * 6.2832, .5 + rnd() * .5);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 4));
  const u = { t: { value: galaxiesTex }, fade: { value: 1 }, k: { value: 1 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: 'attribute vec4 a; varying vec4 v; varying float f; uniform float k; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); v = a; f = smoothstep(.6, 2.2, -q.z) * smoothstep(19., 12., -q.z); gl_PointSize = a.y * k * clamp(9.7 / max(-q.z, .1), .4, 4.); gl_Position = projectionMatrix * q; }',
    fragmentShader: 'precision highp float; varying vec4 v; varying float f; uniform sampler2D t; uniform float fade; void main(){ vec2 p = gl_PointCoord - .5; float c = cos(v.z), s = sin(v.z); p = mat2(c, s, -s, c) * p; if (max(abs(p.x), abs(p.y)) > .49) discard; float i = floor(v.x + .5); vec2 w = (vec2(mod(i, 4.), floor(i / 4.)) + p + .5) / 4.; gl_FragColor = vec4(texture2D(t, vec2(w.x, 1. - w.y)).rgb * 1.15 * v.w * fade * f, 1.); }' }));
  m.frustumCulled = false; m.onBeforeRender = () => { u.k.value = ctx.stage.px; }; m.fade = (v) => { u.fade.value = v; m.visible = v > .004; }; return m;
}

let made = null;
/** 整套只建一次，各步骤重复使用 */
function build() {
  if (made) return made;
  const solar = makeSolar(), near = nearStars(), galaxy = makeGalaxy(), universe = makeUniverse(), moon = new THREE.Mesh(ball, bodyMaterial(moonTex, { light: solar.light, night: .09 })), dot = starPoints([[0, 0, 0, 17, 1, .84, .46]]);
  solar.planets[2].g.visible = false; // 地球用地球引擎画
  return (made = { solar, near, galaxy, universe, moon, dot });
}
export const LEVELS = [
  { name: '地球', here: '地球', lat: 16, html: '地球是人类的家园。月球绕着地球转。' },
  { name: '太阳系', here: '地球', lat: 31, html: '太阳和围绕它运行的<b>行星、小行星、彗星</b>等组成太阳系。阳光照到地球，大约要 8 分钟。' },
  { name: '银河系', here: '太阳系', lat: 46, html: '太阳系只是银河系的一小部分。光从银河系的一头跑到另一头，大约要 10 万年。' },
  { name: '宇宙', here: '银河系', lat: 14, html: '银河系只是宇宙的一小部分。画面上每一个光斑，都是由许许多多恒星组成的。' },
];

/** 把整套场景放进当前步骤。labels：是否带标注；onLevel(i)：到了哪一级 */
export function cosmos({ z = 0, labels = true, onLevel } = {}) {
  const { stage } = ctx, { solar, near, galaxy, universe, moon, dot } = build(), g = stage.globe, S = { z, spin: 52, moon: 20, at: -1 };
  for (const o of [solar.root, near, galaxy, universe, moon, dot]) stage.add(o);
  solar.addOrbits(.6); stage.base({ uLight: 1 }, .4); stage.rig.wide = 1.3; stage.rig.skyFixed = true; stage.rig.latMin = -80; stage.rig.latMax = 88; stage.rig.degPerPx = .16;
  const moonRing = (() => { const a = []; for (let i = 0; i <= 120; i++) a.push(...onOrbit(2.25, i * 3).toArray()); const h = new THREE.Group(); stage.add(h); return Object.assign(stage.worldLine(a, { color: '#c9d3e4', width: 2, opacity: .4, parent: h }), { holder: h }); })();
  const O = [0, 1, 2, 3].map(() => new THREE.Vector3()), H = [new THREE.Vector3(), SUN_IN_GALAXY, US], scale = (i) => Math.exp(cum(S.z) - C[i]), up = new THREE.Vector3(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -23.4 * Math.PI / 180), Y = new THREE.Vector3(0, 1, 0), sunDir = new THREE.Vector3();
  stage.tick((dt) => { solar.speed = .004; solar.step(dt); S.spin += dt * 12; S.moon += dt * 2; });
  stage.onFrame(() => {
    const zz = S.z, k = Math.min(2, Math.floor(zz)), t = zz - k, s = [0, 1, 2, 3].map(scale), e = t * t * (3 - 2 * t);
    onOrbit(solar.planets[2].R, solar.planets[2].a, H[0]);
    O[k].copy(H[k]).multiplyScalar(e); O[k + 1].copy(O[k]).addScaledVector(H[k], -s[k + 1]);
    for (let j = k - 1; j >= 0; j--) O[j].copy(O[j + 1]).addScaledVector(H[j], s[j + 1]);
    for (let j = k + 2; j < 4; j++) O[j].copy(O[j - 1]).addScaledVector(H[j - 1], -s[j]);
    g.root.position.copy(O[0]); g.root.scale.setScalar(s[0]); g.root.quaternion.copy(tilt).multiply(q.setFromAxisAngle(Y, S.spin * Math.PI / 180)); g.root.visible = zz < 1.7; g.root.updateMatrixWorld(true);
    g.setSunWorld(sunDir.copy(O[1]).sub(O[0]).normalize()); g.u.uDim.value = 1 - smooth(1.35, 1.65, zz);
    onOrbit(2.25, S.moon, moon.position).multiplyScalar(s[0]).add(O[0]); moon.scale.setScalar(s[0] * .27); moon.rotation.y = (S.moon + 180) * Math.PI / 180; moon.visible = zz < 1.3;
    moonRing.holder.position.copy(O[0]); moonRing.holder.scale.setScalar(s[0]); moonRing.obj.material.opacity = .4 * (1 - smooth(.3, .7, zz)); moonRing.obj.visible = zz < .7;
    solar.root.position.copy(O[1]); solar.root.scale.setScalar(s[1]); solar.root.visible = zz < 2.1; solar.planets.forEach((p, i) => { p.g.visible = i !== 2 && zz > .25 && zz < 1.6; });
    solar.belt.u.fade.value = smooth(.45, .9, zz) * (1 - smooth(1.15, 1.4, zz)); solar.tail.material.uniforms.a.value = solar.belt.u.fade.value; solar.orbitFade(.6 * smooth(.2, .7, zz) * (1 - smooth(1.15, 1.5, zz)));
    solar.sun.visible = zz < 1.75; solar.sync();
    const ns = Math.exp(cum(zz) - C[1] - .45 * Math.log(RATIO[1])); near.position.copy(O[1]); near.scale.setScalar(ns); near.u.fade.value = smooth(1.12, 1.4, zz) * (1 - smooth(1.7, 1.95, zz)); near.visible = near.u.fade.value > .01;
    dot.position.copy(O[1]); dot.u.fade.value = smooth(1.15, 1.45, zz) * (1 - smooth(2.3, 2.7, zz)); dot.visible = dot.u.fade.value > .01;
    galaxy.position.copy(O[2]); galaxy.scale.setScalar(s[2]); galaxy.fade(smooth(1.4, 1.88, zz), s[2]);
    universe.position.copy(O[3]); universe.scale.setScalar(s[3]); universe.fade(smooth(2.05, 2.55, zz));
    stage.sky.visible = zz < 2.05; stage.sky.userData.k.value = stage.px * 1.25 * (1 - smooth(1.5, 2.05, zz));
    const i = Math.round(zz); if (i !== S.at) { S.at = i; if (here) here.set('我们在这里：' + LEVELS[i].here); if (onLevel) onLevel(i); }
  });
  stage.own({ remove() { stage.sky.visible = true; g.u.uDim.value = 1; stage.sky.userData.k.value = stage.px * 1.25; } });
  // 标注
  const U = () => { const e = stage.camera.matrixWorld.elements; return up.set(e[4], e[5], e[6]); };
  const here = labels && stage.label({ text: '', cls: 'tag up here', color: '#ff5f57', textColor: '#fff', at: (v) => { const i = Math.round(S.z); v.copy(O[i < 2 ? 0 : i - 1]).addScaledVector(U(), i < 2 ? scale(0) * 1.03 : i === 2 ? .03 : .1); } });
  if (labels) {
    const only = (L, a, b) => { stage.onFrame(() => { L.shown = S.z > a && S.z < b; }); return L; };
    only(stage.label({ text: '月球', cls: '', at: (v) => v.copy(moon.position).addScaledVector(U(), -scale(0) * .46), place: true }), -1, .2);
    const names = []; solar.planets.forEach((p, i) => { if (i !== 2) only(names[names.length] = stage.label({ text: p.name, cls: 'planet', at: (v) => v.copy(p.g.position).multiplyScalar(scale(1)).add(O[1]).addScaledVector(U(), (i === 0 ? p.r + .075 : -(p.r + .085)) * scale(1)), place: true }), .8, 1.14); });
    let sunL; only(sunL = stage.label({ text: '太阳', cls: 'strong', color: '#ffd978', at: (v) => v.copy(O[1]).addScaledVector(U(), S.z > 1.2 ? -.14 : 0) }), .6, 1.82); spread(names); giveWay(sunL, names);
    only(stage.label({ text: '小行星', cls: 'planet', color: '#c9bfae', at: (v) => onOrbit(1.36, 222, v).multiplyScalar(scale(1)).add(O[1]), place: true }), .86, 1.12);
    only(stage.label({ text: '彗星', cls: 'planet', at: (v) => v.copy(solar.comet.position).multiplyScalar(scale(1)).add(O[1]).addScaledVector(U(), .1), place: true }), .86, 1.12);
  }
  S.set = (v) => { const a = LEVELS, old = S.z; S.z = clamp(v, 0, 3); const la = (x) => { const k = Math.min(2, Math.floor(x)); return a[k].lat + (a[k + 1].lat - a[k].lat) * (x - k); }; stage.rig.lat = clamp(stage.rig.lat + la(S.z) - la(old), -80, 88); stage.touch(); };
  S.level = () => Math.round(S.z);
  return S;
}
