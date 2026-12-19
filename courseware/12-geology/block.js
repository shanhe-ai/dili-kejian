// 立体剖面模型的画面。把 model.js 的 History 或 valley.js 的 Valley 画成一块可以转动的地块；同一块模型也能切成课本式的平面剖面图。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { BOX, DEP, FOLD, FAULT, ERO, DIKE, PLUTON, clamp, lerp, smooth } from './model.js';
import { Valley, YR } from './valley.js';
import { HEAD, VERT, TOP, SIDE, GHOST, SEA, RAINV, RAINF, BACK, MAXE, MAXL, MAXC } from './glsl.js';
import { ageColor, PLAIN, MAGMA, ALLU } from './palette.js';

const NX = 321, NZ = 97, Z = BOX.z, V4 = () => new THREE.Vector4();
const arr = (n) => Array.from({ length: n }, V4), rgb = (c) => ctx.stage.color(c);
function sheet(n, m, f) {
  const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
const PROPV = 'attribute vec3 aC; varying vec3 vC; varying vec3 vN; void main() { vC = aC; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }';
const PROPF = 'precision highp float; varying vec3 vC, vN; void main() { float l = max(dot(normalize(vN), normalize(vec3(-.52, .66, .54))), 0.); gl_FragColor = vec4(vC * (vec3(.42, .46, .54) + vec3(.80, .74, .62) * l), 1.); }';
/** 几个简单形体拼成一个：[几何体, 颜色, [x, y, z]] */
function solid(list) {
  const P = [], N = [], C = []; for (const [g0, c, o] of list) { const g = g0.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, k = rgb(c); for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(k.r, k.g, k.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); return g;
}

/** 整个课件只建一个 */
export function createBlock() {
  const { stage } = ctx, linear = !!stage.renderer.extensions.get('OES_texture_float_linear'), data = new Float32Array(NX * NZ), half = linear ? null : new Uint16Array(NX * NZ);
  const tex = new THREE.DataTexture(linear ? data : half, NX, NZ, THREE.RedFormat, linear ? THREE.FloatType : THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.internalFormat = linear ? 'R32F' : 'R16F'; tex.needsUpdate = true;
  const u = {
    uH: { value: tex }, uHN: { value: new THREE.Vector2(NX, NZ) }, uHalf: { value: BOX.x }, uBoxZ: { value: new THREE.Vector2(Z, 0) }, uT: { value: 0 }, uFlat: { value: 0 }, uYb: { value: BOX.y }, uPxk: { value: .6 }, uModel: { value: 0 },
    uN: { value: 0 }, uA: { value: arr(MAXE) }, uB: { value: arr(MAXE) }, uC: { value: arr(MAXE) }, uL: { value: arr(MAXL) }, uLC: { value: arr(MAXL) },
    uCut: { value: arr(MAXC) }, uCN: { value: 0 }, uU: { value: 0 }, uDip: { value: 0 }, uFC: { value: Array.from({ length: MAXC }, (_, i) => rgb(ALLU[Math.min(i, ALLU.length - 1)])) }, uHiFloor: { value: -1 },
    uSea: { value: -9 }, uSeaY: { value: -9 }, uSeaA: { value: 1 }, uFlow: { value: 0 }, uRain: { value: 0 }, uPx: { value: 1 }, uCol: { value: rgb('#d9b26a') },
    uVeg: { value: 0 }, uWet: { value: 0 }, uShadow: { value: 1 }, uGhost: { value: 0 }, uPlanY: { value: 1 }, uPlanK: { value: .45 },
  };
  const root = new THREE.Group(), parts = {};
  const add = (name, geo, vs, fs, kind, o, ex) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, uKind: { value: kind }, ...ex }, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; root.add(m); parts[name] = m; return m; };
  const G = { top: sheet(NX - 1, NZ - 1, (a, b) => [a * 2 - 1, 1, (b * 2 - 1) * Z]), front: sheet(NX - 1, 1, (a, b) => [a * 2 - 1, b, Z]), back: sheet(NX - 1, 1, (a, b) => [1 - a * 2, b, -Z]), left: sheet(NZ - 1, 1, (a, b) => [-1, b, (a * 2 - 1) * Z]), right: sheet(NZ - 1, 1, (a, b) => [1, b, (1 - a * 2) * Z]) };
  add('top', G.top, VERT, TOP, 0); for (const [k, s] of [['front', 1], ['back', .62], ['left', .80], ['right', .74]]) add(k, G[k], VERT, SIDE, 1, {}, { uShade: { value: s } });
  const wet = { transparent: true, depthWrite: false }; add('sea', G.top, VERT, SEA, 2, wet).renderOrder = 4; for (const k of ['front', 'back', 'left', 'right']) add('sea_' + k, G[k], VERT, SEA, 3, wet).renderOrder = 3;
  const gg = sheet(NX - 1, 1, (a, b) => [a * 2 - 1, b, Z + .001]); gg.setAttribute('aY', new THREE.Float32BufferAttribute(new Float32Array(NX * 2 * 2), 2));
  add('ghost', gg, `${HEAD} attribute vec3 aP; attribute vec2 aY; varying vec3 vP; varying float vTop; void main() { vTop = aY.x; vP = vec3(aP.x * uHalf, mix(aY.x, aY.y, aP.y), aP.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`, GHOST, 0, wet).renderOrder = 6;
  add('plan', G.top, VERT, TOP, 4).visible = false;
  { const N = 900, p = [], s = []; let q = 7; const r = () => ((q = q * 16807 % 2147483647) - 1) / 2147483646; for (let i = 0; i < N; i++) { p.push(0, 0, 0); s.push(r() * 2 - 1, r() * 2 - 1, r(), r()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: RAINV, fragmentShader: RAINF, ...wet })); m.frustumCulled = false; m.renderOrder = 2; root.add(m); parts.rain = m; }
  // 树和房子
  const cone = (r, h, n) => new THREE.ConeGeometry(r, h, n, 1), roof = new THREE.CylinderGeometry(.62, .62, 1.12, 3, 1); roof.rotateX(Math.PI / 2); roof.rotateZ(Math.PI / 6 + Math.PI); roof.scale(1, .55, 1);
  const treeG = solid([[new THREE.CylinderGeometry(.08, .1, .4, 5), '#6b4a30', [0, .2, 0]], [cone(.42, .9, 7), '#3f6b35', [0, .8, 0]], [cone(.30, .7, 7), '#54833f', [0, 1.2, 0]]]), houseG = solid([[new THREE.BoxGeometry(1, .7, 1), '#f2e8d6', [0, .35, 0]], [roof, '#a8442f', [0, .86, 0]]]);
  const pm = new THREE.ShaderMaterial({ vertexShader: PROPV, fragmentShader: PROPF }), trees = new THREE.InstancedMesh(treeG, pm, 420), houses = new THREE.InstancedMesh(houseG, pm, 90); for (const m of [trees, houses]) { m.frustumCulled = false; m.count = 0; root.add(m); }
  const SEED = []; { let q = 41; const r = () => ((q = q * 16807 % 2147483647) - 1) / 2147483646; while (SEED.length < 420) { const x = r() * 2 - 1, z = r() * 2 - 1; SEED.push([x * BOX.x * .98, z * Z * .96, .7 + r() * .6, r() * 6.28, r()]); } }
  const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P0 = new THREE.Vector3(), S0 = new THREE.Vector3();
  const put = (m, i, x, y, z, s, a) => { P0.set(x, y, z); Qt.setFromAxisAngle(UP, a); S0.setScalar(s); M.compose(P0, Qt, S0); m.setMatrixAt(i, M); };

  // 衬底
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uFlat: { value: 0 }, uRect: { value: V4() }, uRad: { value: 20 } }, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: BACK })); back.frustumCulled = false; back.renderOrder = -100;
  stage.scene.add(root, back); stage.sky.visible = false; stage.globe.root.visible = false;

  let H = null, valley = false, K = [], hi = [], painted = [], aim = [], watch = new Set(), props = true, flood = 0, plan = false, flat = false, veg = 0, rainOn = true;
  const o = {
    root, u, parts, stage, get model() { return H; }, get valley() { return valley; }, get t() { return H ? H.t : 0; },
    /** 换一段历史。plain: 岩层先用本色，不透露新老 */
    load(model, { plain = false, veg: v = 0, t = 0, houses: hs = true, keep = false } = {}) { // keep：换历史时保留已有的标签
      H = model; valley = model instanceof Valley; u.uModel.value = valley ? 1 : 0; veg = v; props = hs; flood = 0; if (!keep) watch.clear(); u.uGhost.value = 0; u.uHiFloor.value = -1; o.plan(false);
      if (!valley) { const n = H.layers.length; painted = H.layers.map(() => (plain ? 0 : 1)); aim = painted.slice(); hi = H.layers.map(() => 0); K = H.layers.map((l, i) => [rgb(PLAIN[l.rock]), rgb(ageColor(l.age === undefined ? i : l.age, H.ages || n))]); MAGMA.forEach((c, i) => { const k = rgb(c); u.uLC.value[MAXL - 2 + i].set(k.r, k.g, k.b, 1); }); paint(); }
      o.set(t); return o;
    },
    /** 拨到时间 t */
    set(t) {
      H.at(t); const W = valley ? BOX.x : H.w; u.uHalf.value = W;
      for (let j = 0, k = 0; j < NZ; j++) { const z = (j / (NZ - 1) * 2 - 1) * Z; for (let i = 0; i < NX; i++, k++) data[k] = H.height((i / (NX - 1) * 2 - 1) * W, z); }
      if (half) for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]); tex.needsUpdate = true;
      valley ? pushValley() : pushHistory(W); watch.forEach((f) => f(t)); stage.touch(); return o;
    },
    onSet(f) { watch.add(f); f(H.t); return () => watch.delete(f); },
    h(x, z = Z) { return H.height(x, z); },
    /** 涂上新老的颜色（v 1）或恢复本色（0） */
    color(k, v, dur = .6) { if (aim[k] === v) return; aim[k] = v; const a = painted[k]; stage.tween('paint' + k, dur, (t) => { painted[k] = lerp(a, v, t); paint(); }); },
    colorAll(v, dur) { painted.forEach((_, k) => o.color(k, v, dur)); },
    /** 高亮一层或几层（数组），null 取消 */
    light(k, sec) { hi.forEach((_, i) => { hi[i] = (Array.isArray(k) ? k.includes(i) : i === k) ? 1 : 0; }); paint(); if (sec) stage.tween('light', sec, () => {}, { done: () => { hi.fill(0); paint(); } }); },
    /** 把第 tone 种岩浆岩提亮，null 复原 */
    glow(tone) { MAGMA.forEach((c, i) => { const k = rgb(c), a = i === tone ? .38 : 0; u.uLC.value[MAXL - 2 + i].set(lerp(k.r, 1, a), lerp(k.g, 1, a), lerp(k.b, 1, a), 1); }); stage.touch(); },
    ghost(v, dur = .6) { const a = u.uGhost.value; stage.tween('ghost', dur, (t) => { u.uGhost.value = lerp(a, v ? 1 : 0, t); }); },
    veg(v, dur = .8) { const a = u.uVeg.value; veg = v; stage.tween('veg', dur, (t) => { u.uVeg.value = lerp(a, v, t); }); },
    rain(v) { rainOn = v; },
    /** 洪水位比平时高多少 */
    flood(v) { flood = v; u.uSea.value = YR + v; stage.touch(); },
    hiFloor(i) { u.uHiFloor.value = i === null || i === undefined ? -1 : i; stage.touch(); },
    plan(v) { plan = v; parts.plan.visible = v && flat; },
    get planOn() { return plan; },
    flat(v) {
      flat = v; u.uFlat.value = back.material.uniforms.uFlat.value = v ? 1 : 0; for (const k of ['top', 'back', 'left', 'right', 'sea', 'sea_back', 'sea_left', 'sea_right', 'rain']) parts[k].visible = !v; trees.visible = houses.visible = !v; parts.plan.visible = v && plan; stage.touch();
    },
    /** 屏幕上点到的岩石：{ x, y, z, rock } */
    pick(px, py) {
      const r = stage.rayAt(px, py), O = r.origin, D = r.direction, W = u.uHalf.value;
      if (D.z < 0) { const t = (Z - O.z) / D.z, x = O.x + D.x * t, y = O.y + D.y * t; if (Math.abs(x) < W && y > BOX.y && y < H.height(x, Z)) return { x, y, z: Z, front: true, rock: H.rock(x, y, Z) }; }
      if (flat) return null; let prev = null;
      for (let t = Math.max(0, (1.2 - O.y) / D.y), i = 0; i < 900; i++, t += .006) { const x = O.x + D.x * t, y = O.y + D.y * t, z = O.z + D.z * t; if (y < BOX.y) return null; if (Math.abs(x) > W || Math.abs(z) > Z) { prev = null; continue; } const h = H.height(x, z); if (y < h) { if (prev === null) { const s = Math.abs(x) > W - .02; if (s) return { x, y, z, rock: H.rock(x, y, z) }; } return { x, y: h, z, rock: H.rock(x, Math.min(y, h) - .004, z) }; } prev = y; }
      return null;
    },
    resize() {
      const R = stage.size.rem, d = stage.renderer.getPixelRatio(), w = stage.size.w, hh = stage.size.h, L = 63 * R, T = 3 * R, Rr = 3 * R, B = (10.8 + (ctx.tlOn ? 18.6 : 3)) * R;
      back.material.uniforms.uRect.value.set((L + w - Rr) / 2 * d, (B + hh - T) / 2 * d, (w - Rr - L) / 2 * d, (hh - T - B) / 2 * d); back.material.uniforms.uRad.value = 2.2 * R * d; u.uPx.value = stage.px; stage.touch();
    },
  };
  function paint() { K.forEach(([a, b], k) => { const p = painted[k]; u.uLC.value[k].set(lerp(a.r, b.r, p), lerp(a.g, b.g, p), lerp(a.b, b.b, p), 1); u.uL.value[k].set(H.layers[k].top, H.layers[k].rock, 0, hi[k]); }); stage.touch(); }
  function pushHistory(W) {
    const { uA, uB, uC } = u; u.uN.value = H.n + 1; const E = H.events; trees.count = houses.count = 0;
    for (let i = 0; i <= H.n; i++) {
      const e = E[i], a = uA.value[i], b = uB.value[i], c = uC.value[i]; a.set(e.kind, e.s, 0, 0); b.set(0, 0, 0, 0); c.set(0, 0, 0, 0);
      if (e.kind === DEP) { let j = i - 1; while (j >= 0 && E[j].kind !== ERO && E[j].kind !== DEP) j--; a.set(1, e.s, e.first, e.last); b.set(j >= 0 ? 1 : 0, j, 0, 0); }
      else if (e.kind === FOLD) { a.set(2, e.s, e.k, e.a); b.set(e.c, e.l, e.pz, e.g); c.set(e.u, 0, 0, 0); }
      else if (e.kind === FAULT) { a.set(3, e.s, e.px, e.m); b.set(e.dv, e.side, e.sl, 0); }
      else if (e.kind === ERO) { a.set(4, e.s, e.b, e.a); b.set(e.c, e.l, e.g, e.r); }
      else if (e.kind === DIKE) { a.set(5, e.s, e.px, e.m); b.set(e.w, e.top, e.sl, 0); c.set(e.bottom, e.heat, MAXL - 2 + e.tone, 0); }
      else if (e.kind === PLUTON) { a.set(6, e.s, e.cx, e.cy); b.set(e.rx, e.ry, 0, 0); c.set(0, e.heat, MAXL - 2 + e.tone, 0); }
      else a.set(0, 0, 0, 0);
    }
    const sea = H.sea(); u.uSea.value = sea === null ? -9 : sea; u.uSeaY.value = u.uSea.value; u.uFlow.value = 0; u.uSeaA.value = 1; const now = H.now; u.uRain.value = rainOn && now && now.kind === DEP && now.s < 1 ? 1 : 0; u.uWet.value = sea === null ? 0 : 1;
    const eroded = E.some((e) => e.kind === ERO && e.s > .02); u.uVeg.value = sea === null ? veg : 0;
    const A = parts.ghost.geometry.attributes.aY, on = eroded; parts.ghost.visible = on; if (on) { for (let i = 0; i < NX; i++) { const x = (i / (NX - 1) * 2 - 1) * W, a = H.height(x), b = Math.max(a, H.before(x)); A.setXY(i, a, b); A.setXY(i + NX, a, b); } A.needsUpdate = true; }
  }
  function pushValley() {
    const C = H.cuts.slice(-MAXC); u.uCN.value = C.length; C.forEach((c, i) => u.uCut.value[i].set(c.u, c.w[0], c.w[1], c.floor ? c.floor.i : -1)); u.uU.value = H.u; u.uDip.value = H.dip; u.uSea.value = YR + flood; u.uSeaY.value = -9; u.uFlow.value = 1; u.uSeaA.value = 1; u.uRain.value = 0; u.uWet.value = 0; parts.ghost.visible = false;
    let n = 0, m = 0; const last = C[C.length - 1];
    if (props) {
      for (const [x, z, s, a, r] of SEED) { // 树：老阶地的田边和山坡上
        const ax = H.axis(z), d = Math.abs(x - ax), k = x < ax ? 0 : 1; let g = 1; if (last && d < last.w[k] + (H.u - last.u) / 1.8 + .07) g = 0; let fl = null; for (const c of C) if (c.floor && d < c.w[k] + .03) fl = c; if (fl && g) { g = smooth(.05, .15, H.u - fl.u) * (r < .2 ? 1 : 0); } if (g < .05) continue;
        const h = H.height(x, z); put(trees, n++, x, h - .002, z, s * g * .044, a);
      }
      for (const T of H.terraces()) for (const s of T.spots) { const w = s.d1 - s.d0; if (w < .085) continue; const g = smooth(.06, .16, H.u - C.find((c) => c.floor && c.floor.i === T.floor).u); if (g < .05) continue; const z0 = [-.30, .26, -.05, .34, -.36][(T.floor * 2 + s.side) % 5];
        for (let i = 0; i < 9; i++) { const z = z0 + (i % 3 - 1) * .062, d = s.d0 + w * .62 + (Math.floor(i / 3) - 1) * .052 + .006 * Math.sin(i * 5); if (d > s.d1 - .02 || d < s.d0 + .045 || (i * 7 + T.floor) % 4 === 3) continue; const x = H.axis(z) + (s.side ? d : -d); put(houses, m++, x, H.height(x, z) - .002, z, g * .030, .2 * Math.sin(i * 3 + T.floor)); } }
    }
    trees.count = n; houses.count = m; trees.instanceMatrix.needsUpdate = houses.instanceMatrix.needsUpdate = true;
  }
  return o;
}
