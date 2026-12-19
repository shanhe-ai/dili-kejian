// 太阳系：太阳、八颗行星、轨道、小行星带、彗星。场景一和场景二共用。
import mercury from './assets/mercury.jpg';
import venus from './assets/venus.jpg';
import mars from './assets/mars.jpg';
import jupiter from './assets/jupiter.jpg';
import saturn from './assets/saturn.jpg';
import uranus from './assets/uranus.jpg';
import neptune from './assets/neptune.jpg';
import rings from './assets/rings.jpg';
import { ctx, THREE, tex, random } from './common.js';
import { ball, bodyMaterial, ringMesh, makeSun, starPoints } from './body.js';
import { PLANETS, SUN } from './data.js';

const MAPS = { mercury: tex(mercury), venus: tex(venus), mars: tex(mars), jupiter: tex(jupiter), saturn: tex(saturn), uranus: tex(uranus), neptune: tex(neptune) }, RINGS = tex(rings, { wrap: false });
const AIR = { venus: [.35, .22, .08], earth: [.25, .5, 1], mars: [.25, .12, .06], uranus: [.1, .2, .22], neptune: [.08, .2, .4] };
const START = [95, 185, 266, 62, 138, 350, 212, 38]; // 开始时各行星在轨道上的位置（度），只为画面好看
const V = new THREE.Vector3();
/** 轨道上的位置：从北极上空看，逆时针方向 */
export const onOrbit = (R, deg, out = new THREE.Vector3()) => out.set(R * Math.cos(deg * Math.PI / 180), 0, -R * Math.sin(deg * Math.PI / 180));

/** 一颗行星（半径为 1 的组，土星带环）。light：太阳的世界坐标 */
export function makePlanet(p, light, night) {
  const g = new THREE.Group(), tilt = new THREE.Group(), m = new THREE.Mesh(ball, bodyMaterial(p.key === 'earth' ? ctx.stage.textures.day : MAPS[p.key], { light, night, air: AIR[p.key] }));
  tilt.rotation.z = -p.tilt * Math.PI / 180; tilt.add(m); if (p.key === 'saturn') tilt.add(ringMesh(RINGS, light)); g.add(tilt); g.ball = m; g.tiltGroup = tilt;
  return g;
}

export function makeSolar() {
  const root = new THREE.Group(), light = { value: new THREE.Vector3() }, sun = makeSun(); sun.scale.setScalar(SUN.r); root.add(sun);
  const planets = PLANETS.map((p, i) => { const g = makePlanet(p, light, .42); g.scale.setScalar(p.r); root.add(g); return { ...p, g, a: START[i], w: .5 + i * .9 }; });
  // 小行星带：在火星和木星的轨道之间
  const rnd = random(11), belt = starPoints(Array.from({ length: 900 }, () => { const a = rnd() * 360, R = 1.24 + (rnd() + rnd() + rnd()) / 3 * .20, b = .35 + rnd() * .4; onOrbit(R, a, V); return [V.x, (rnd() - .5) * .03, V.z, 1.6 + rnd() * 1.8, b, b * .92, b * .8]; }), { near: 9.7 }); root.add(belt);
  // 彗星：拉得很长的椭圆轨道，彗尾总是背向太阳
  const CA = 1.5, CE = .78, comet = new THREE.Group(), plane = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 1.95, .16)); let cm = 2.75;
  const cometAt = (E, out) => out.set(CA * (Math.cos(E) - CE), 0, CA * Math.sqrt(1 - CE * CE) * Math.sin(E)).applyMatrix4(plane);
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec2 v; uniform float a; void main(){ float w = mix(.10, 1., v.x), y = abs(v.y - .5) * 2. / w, h = length(vec2(v.x * 9., (v.y - .5) * 2.4)); float g = smoothstep(1., 0., y) * pow(1. - v.x, 1.8) * .75 + exp(-h * h * 9.) * 1.2; gl_FragColor = vec4(vec3(.62, .84, 1.) * g * a, 1.); }' }));
  tail.geometry.translate(.5, 0, 0); comet.add(tail); root.add(comet);
  const S = {
    root, sun, planets, belt, comet, light, tail, t: 0, speed: 1 / 24, orbits: [],
    /** 轨道线要在每一步重新加（离开时由 stage.clear() 撤掉） */
    addOrbits(opacity = .55) {
      S.orbits = planets.map((p) => { const a = []; for (let i = 0; i <= 160; i++) a.push(...onOrbit(p.R, i * 2.25, V).toArray()); return ctx.stage.worldLine(a, { color: p.key === 'earth' ? '#7db8ff' : '#8fa9d6', width: p.key === 'earth' ? 3.5 : 2.2, opacity, parent: root }); });
      const a = []; for (let i = 0; i <= 120; i++) a.push(...cometAt(i / 60 * Math.PI, V).toArray()); S.orbits.push(S.cometLine = ctx.stage.worldLine(a, { color: '#9fd8ff', width: 2, opacity: opacity * .6, dashed: true, dash: [.05, .05], parent: root }));
    },
    orbitFade(v) { S.orbits.forEach((o) => { o.obj.material.opacity = v * (o === S.cometLine ? .5 : 1); o.obj.visible = v > .01; }); },
    /** 推进 dt 秒。speed：每秒几圈地球公转 */
    step(dt) {
      const y = dt * S.speed; S.t += y;
      planets.forEach((p) => { p.a += y * 360 * 365.2 / p.year; p.w += dt * p.spin * .25; });
      const r = cometAt(cm, V).length(); cm += y * 1.6 / Math.max(.35, r * r); if (cm > Math.PI * 2) cm -= Math.PI * 2;
    },
    /** 摆好位置。place(p, i)：自己定位时返回 true */
    sync(place) {
      root.updateMatrixWorld(true); sun.getWorldPosition(light.value);
      planets.forEach((p, i) => { if (!(place && place(p, i))) onOrbit(p.R, p.a, p.g.position); p.g.ball.rotation.y = p.w; });
      cometAt(cm, comet.position); const d = comet.position.length(), L = .16 + .22 / Math.max(.3, d);
      const x = V.copy(comet.position).normalize().clone(), cam = new THREE.Vector3(0, 0, 1).applyQuaternion(ctx.stage.camera.quaternion), yv = cam.clone().cross(x).normalize(), z = x.clone().cross(yv);
      tail.matrixAutoUpdate = false; tail.matrix.makeBasis(x.multiplyScalar(L), yv.multiplyScalar(L * .42), z); tail.matrixWorldNeedsUpdate = true;
      sun.face();
    },
    /** 世界坐标 */
    at: (i) => (v) => { planets[i].g.getWorldPosition(v); return v; },
  };
  return S;
}

/** 把行星画成透明背景的小图（拖动排序、平面图用）。光从左边来，因为画面上太阳在左边 */
const pics = {};
export function planetPicture(key, N = 320) {
  if (pics[key]) return pics[key];
  const { renderer } = ctx.stage, p = PLANETS.find((x) => x.key === key), light = { value: new THREE.Vector3(-42, 18, 64) };
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 50), k = key === 'saturn' ? .46 : .94; cam.position.z = 10;
  const g = makePlanet(p, light, .28); g.scale.setScalar(k); g.ball.rotation.y = key === 'earth' ? -2.9 : 1; g.rotation.x = key === 'saturn' ? .34 : .12; sc.add(g);
  const rt = new THREE.WebGLRenderTarget(N * 2, N * 2), old = renderer.getRenderTarget(), col = new THREE.Color(), al = renderer.getClearAlpha(); renderer.getClearColor(col);
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam);
  const d = new Uint8Array(N * N * 16); renderer.readRenderTargetPixels(rt, 0, 0, N * 2, N * 2, d); renderer.setRenderTarget(old); renderer.setClearColor(col, al); rt.dispose();
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let q = 0; q < 4; q++) { // 2×2 平均，边缘平滑；上下颠倒过来
    const at = (a, b) => ((N * 2 - 1 - (j * 2 + b)) * N * 2 + i * 2 + a) * 4 + q; im.data[(j * N + i) * 4 + q] = (d[at(0, 0)] + d[at(1, 0)] + d[at(0, 1)] + d[at(1, 1)]) / 4;
  }
  // 半透明的边缘要除回透明度，否则会发黑
  for (let i = 0; i < im.data.length; i += 4) { const a = im.data[i + 3]; if (a > 0 && a < 255 && key !== 'saturn') for (let q = 0; q < 3; q++) im.data[i + q] = Math.min(255, im.data[i + q] * 255 / a); }
  x.putImageData(im, 0, 0); return (pics[key] = c.toDataURL('image/png'));
}
