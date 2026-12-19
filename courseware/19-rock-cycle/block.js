// 立体剖面模型的画面。两种内容：world 是固定的地形（火山、山地、海洋和地下深处），evolve 是会演化的地表（sim.js）。
// 同一块模型可以切成平面剖面图：正对正面、铺白底、换成岩性符号。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';
import { BOX, clamp, lerp, smooth } from './sim.js';
import { kindAt } from './strata.js';
import { HEAD, VERT, TOP, SIDE, SEA, BACK, DOTV, DOTF } from './glsl.js';
import worldUrl from './assets/world.bin';
import W from './assets/world.json';

export const V = { x: -.92, z: .6 }; // 火山口
export const RIVER = W.river;
const bytes = (url) => { const b = atob(url.slice(url.indexOf(',') + 1)), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o.buffer; };
function sheet(n, m, f) {
  const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
const PROPV = 'attribute vec3 aC; varying vec3 vC; varying vec3 vN; void main() { vC = aC; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }';
const PROPF = 'precision highp float; uniform float uDim; varying vec3 vC, vN; void main() { float l = max(dot(normalize(vN), normalize(vec3(-.52, .66, .54))), 0.); gl_FragColor = vec4(vC * (vec3(.42, .46, .54) + vec3(.80, .74, .62) * l) * uDim, 1.); }';
function solid(list) {
  const P = [], N = [], C = []; for (const [g0, c, o] of list) { const g = g0.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, k = ctx.stage.color(c); for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(k.r, k.g, k.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); return g;
}
/** 火山锥比原来的地面高多少 */
const cone = (x, z, v) => { const r = Math.hypot(x - V.x, z - V.z); return r > .38 ? 0 : v * (.35 * Math.pow(1 - r / .38, 1.4) - .075 * (1 - smooth(.008, .05, r))); };
const START = { vol: 1, bur: 0, hot: 1, melt: 0, pipe: 1, lava: 0, lavaHot: 1 };

export function createBlock() {
  const { stage } = ctx, Z = BOX.z, linear = !!stage.renderer.extensions.get('OES_texture_float_linear');
  // ---------- 两张高度图 ----------
  const tex = (nx, nz) => {
    const data = new Float32Array(nx * nz * 4), half = linear ? null : new Uint16Array(nx * nz * 4), t = new THREE.DataTexture(linear ? data : half, nx, nz, THREE.RGBAFormat, linear ? THREE.FloatType : THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; return { t, data, nx, nz, push() { if (half) for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]); t.needsUpdate = true; } };
  };
  const raw = new Uint16Array(bytes(worldUrl)), nw = W.nx * W.nz, g0 = new Float32Array(nw), tw = tex(W.nx, W.nz); let te = null;
  const wetness = new Float32Array(nw), offRiver = (x, z) => { let m = 9; for (let i = 0; i < RIVER.length - 1; i++) { const [ax, az] = RIVER[i], bx = RIVER[i + 1][0] - ax, bz = RIVER[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)), d = Math.hypot(x - ax - bx * t, z - az - bz * t) / lerp(.5, 1.5, (i + t) / RIVER.length); if (d < m) m = d; } return m; };
  for (let j = 0, i = 0; j < W.nz; j++) for (let k = 0; k < W.nx; k++, i++) wetness[i] = Math.max(Math.min(raw[nw + i] / 65535, .5), .72 * (1 - smooth(.009, .026, offRiver((k / (W.nx - 1) * 2 - 1) * BOX.x, (j / (W.nz - 1) * 2 - 1) * Z)))); // 主河道画得清楚一点
  for (let i = 0; i < nw; i++) { const v = lerp(W.lo, W.hi, raw[i] / 65535); g0[i] = v > 0 ? v * .84 : v; }
  const u = {
    uH: { value: tw.t }, uHN: { value: new THREE.Vector2(W.nx, W.nz) }, uBox: { value: new THREE.Vector2(BOX.x, BOX.z) }, uT: { value: 0 }, uFlat: { value: 0 }, uYb: { value: BOX.y }, uPxk: { value: .6 }, uPx: { value: 1 }, uModel: { value: 0 },
    uHot: { value: 1 }, uMelt: { value: 0 }, uPipe: { value: 1 }, uVol: { value: 1 }, uLava: { value: 0 }, uLavaHot: { value: 1 }, uHi: { value: -1 }, uHiK: { value: 0 }, uBare: { value: 0 }, uMark: { value: new THREE.Vector4() },
  };
  const root = new THREE.Group(), parts = {};
  const add = (name, geo, fs, kind, o, ex) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, uKind: { value: kind }, ...ex }, vertexShader: VERT, fragmentShader: fs, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; root.add(m); parts[name] = m; };
  const NX = 360, NZ = 150, G = { top: sheet(NX, NZ, (a, b) => [a * 2 - 1, 1, b * 2 - 1]), front: sheet(NX, 1, (a, b) => [a * 2 - 1, b, 1]), back: sheet(NX, 1, (a, b) => [1 - a * 2, b, -1]), left: sheet(NZ, 1, (a, b) => [-1, b, a * 2 - 1]), right: sheet(NZ, 1, (a, b) => [1, b, 1 - a * 2]) };
  add('top', G.top, TOP, 0); for (const [k, s] of [['front', 1], ['back', .62], ['left', .80], ['right', .74]]) add(k, G[k], SIDE, 1, {}, { uShade: { value: s } });
  const wet = { transparent: true, depthWrite: false }; add('sea', G.top, SEA, 2, wet); parts.sea.renderOrder = 4; for (const k of ['front', 'back', 'left', 'right']) { add('sea_' + k, G[k], SEA, 3, wet); parts['sea_' + k].renderOrder = 3; }
  // 树
  const cg = (r, h) => new THREE.ConeGeometry(r, h, 7, 1), pu = { uDim: { value: 1 } }, trees = new THREE.InstancedMesh(solid([[new THREE.CylinderGeometry(.08, .1, .4, 5), '#6b4a30', [0, .2, 0]], [cg(.42, .9), '#3f6b35', [0, .8, 0]], [cg(.30, .7), '#54833f', [0, 1.2, 0]]]), new THREE.ShaderMaterial({ uniforms: pu, vertexShader: PROPV, fragmentShader: PROPF }), 620); trees.frustumCulled = false; trees.count = 0; root.add(trees);
  // 衬底
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uFlat: { value: 0 }, uRect: { value: new THREE.Vector4() }, uRad: { value: 20 } }, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: BACK })); back.frustumCulled = false; back.renderOrder = -100;
  stage.scene.add(root, back);

  const S = { ...START }; let land = null, flat = false, hiId = -1;
  const sampleW = (a, x, z, off = 0, st = 1) => { const p = clamp((x / BOX.x + 1) / 2) * (W.nx - 1), q = clamp((z / Z + 1) / 2) * (W.nz - 1), i = Math.min(W.nx - 2, p | 0), j = Math.min(W.nz - 2, q | 0), f = p - i, g = q - j, k = j * W.nx + i, A = (n) => a[n * st + off]; return lerp(lerp(A(k), A(k + 1), f), lerp(A(k + W.nx), A(k + W.nx + 1), f), g); };
  function pushWorld() {
    const d = tw.data; for (let j = 0, i = 0; j < W.nz; j++) { const z = (j / (W.nz - 1) * 2 - 1) * Z; for (let k = 0; k < W.nx; k++, i++) { const x = (k / (W.nx - 1) * 2 - 1) * BOX.x, b = g0[i], s = b < 0 ? -b * .93 * S.bur : 0; d[i * 4] = b + s + (S.vol > 0 ? cone(x, z, S.vol) : 0); d[i * 4 + 1] = s; d[i * 4 + 2] = b; d[i * 4 + 3] = wetness[i]; } } tw.push();
  }
  function plant() { // 树只种在平缓的低坡上，离河、离火山远一点
    let q = 41, n = 0; const r = () => ((q = q * 16807 % 2147483647) - 1) / 2147483646, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), K = new THREE.Vector3();
    for (let i = 0; i < 4200 && n < 620; i++) { const x = (r() * 2 - 1) * BOX.x * .985, z = (r() * 2 - 1) * Z * .97, s = .7 + r() * .6, a = r() * 6.28, h = sampleW(g0, x, z); if (h < .016 || h > .30 + .06 * r() || Math.hypot(x - V.x, z - V.z) < .42) continue; const e = .012, sl = Math.hypot(sampleW(g0, x + e, z) - h, sampleW(g0, x, z + e) - h) / e; if (sl > .75 || sampleW(wetness, x, z) > .42 || offRiver(x, z) < .05) continue; P.set(x, h - .002, z); Q.setFromAxisAngle(U, a); K.setScalar(s * .034); M.compose(P, Q, K); trees.setMatrixAt(n++, M); }
    trees.count = n; trees.instanceMatrix.needsUpdate = true;
  }
  plant();
  const o = {
    root, u, parts, S, trees, get model() { return land ? 'evolve' : 'world'; }, get isFlat() { return flat; },
    /** 固定的地形。参数：vol 火山大小，bur 新沉积物的厚度，hot 岩浆房的热度，pipe 通道里有没有岩浆，lava 熔岩流的长度，lavaHot 熔岩的热度 */
    world(p = {}) { land = null; u.uModel.value = 0; u.uH.value = tw.t; u.uHN.value.set(W.nx, W.nz); trees.visible = !flat; u.uBare.value = 0; Object.assign(S, START, p); pushWorld(); return o.set({}); },
    set(p) { const old = S.vol + S.bur * 7; Object.assign(S, p); if (S.vol + S.bur * 7 !== old) pushWorld(); u.uHot.value = S.hot; u.uMelt.value = S.melt; u.uPipe.value = S.pipe; u.uVol.value = S.vol; u.uLava.value = S.lava; u.uLavaHot.value = S.lavaHot; stage.touch(); return o; },
    /** 渐变到一组参数 */
    to(p, dur = 2, opt) { const a = {}; for (const k in p) a[k] = S[k]; stage.tween('block', dur, (t) => { const v = {}; for (const k in p) v[k] = lerp(a[k], p[k], t); o.set(v); }, opt); return o; },
    /** 会演化的地表。land 是 sim.js 的 Land */
    evolve(l, { bare = 0 } = {}) { land = l; u.uModel.value = 1; if (!te || te.nx !== l.nx || te.nz !== l.nz) te = tex(l.nx, l.nz); u.uH.value = te.t; u.uHN.value.set(l.nx, l.nz); trees.visible = false; u.uBare.value = bare; o.sync(); return o; },
    sync() { const d = te.data, l = land, sc = l.nx / 150; for (let i = 0; i < l.n; i++) { d[i * 4] = l.h[i]; d[i * 4 + 1] = l.sed[i]; d[i * 4 + 2] = l.up[i]; d[i * 4 + 3] = l.wet ? Math.log2(l.area[i] / (sc * sc)) / 14 : 0; } te.push(); stage.touch(); },
    height(x, z = Z) { return land ? land.height(x, z) : sampleW(tw.data, x, z, 0, 4); },
    ground(x, z = Z) { return sampleW(g0, x, z); },
    /** 突出一类岩石：0 岩浆 1 岩浆岩 2 沉积岩 3 变质岩 4 松散沉积物；null 取消 */
    hi(k, dur = .5) { const a = u.uHiK.value, on = k !== null && k !== undefined; if (on) { u.uHi.value = k; } hiId = on ? k : -1; stage.tween('hi', dur, (t) => { u.uHiK.value = lerp(a, on ? 1 : 0, t); pu.uDim.value = 1 - .5 * u.uHiK.value; }, { done: () => { if (hiId < 0) u.uHi.value = -1; } }); },
    flat(v) { flat = v; u.uFlat.value = back.material.uniforms.uFlat.value = v ? 1 : 0; for (const k in parts) if (k !== 'front' && k !== 'sea_front') parts[k].visible = !v; trees.visible = !v && !land; stage.touch(); },
    show(v) { root.visible = v; stage.touch(); },
    /** 点在正面的哪里 */
    pick(px, py) { const r = stage.rayAt(px, py), t = (Z - r.origin.z) / r.direction.z, x = r.origin.x + r.direction.x * t, y = r.origin.y + r.direction.y * t; return Math.abs(x) < BOX.x && y > BOX.y && y < o.height(x, Z) ? { x, y, kind: kindAt(x, y, o.height(x, Z), o.ground(x, Z)) } : null; },
    resize() {
      const R = stage.size.rem, d = stage.renderer.getPixelRatio(), w = stage.size.w, hh = stage.size.h, L = 63 * R, T = 3 * R, Rr = 3 * R, B = (10.8 + (ctx.bottom ? ctx.bottom + 2 : 3)) * R;
      back.material.uniforms.uRect.value.set((L + w - Rr) / 2 * d, (B + hh - T) / 2 * d, (w - Rr - L) / 2 * d, (hh - T - B) / 2 * d); back.material.uniforms.uRad.value = 2.2 * R * d; u.uPx.value = stage.px; stage.touch();
    },
  };
  o.world(); return o;
}

/** 一群小颗粒，离开步骤时自动撤掉。put(i, x, y, z, [r, g, b], 大小, 透明度, 软硬) */
export function dots(n, { order = 5, depth = true } = {}) {
  const { stage, block } = ctx, P = new Float32Array(n * 3), C = new Float32Array(n * 3), A = new Float32Array(n * 3), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setAttribute('aS', new THREE.BufferAttribute(A, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uPx: block.u.uPx }, vertexShader: DOTV, fragmentShader: DOTF, transparent: true, depthWrite: false, depthTest: depth })); m.frustumCulled = false; m.renderOrder = order; stage.add(m);
  stage.own({ remove() { g.dispose(); m.material.dispose(); } });
  return {
    n, mesh: m, put(i, x, y, z, c, size, a = 1, soft = 0) { const k = i * 3; P[k] = x; P[k + 1] = y; P[k + 2] = z; C[k] = c[0]; C[k + 1] = c[1]; C[k + 2] = c[2]; A[k] = size; A[k + 1] = a; A[k + 2] = soft; },
    off(i) { A[i * 3 + 1] = 0; }, flush() { for (const k of ['position', 'aC', 'aS']) g.attributes[k].needsUpdate = true; stage.touch(); },
  };
}
export const rand = (seed = 7) => { let q = seed; return () => ((q = q * 16807 % 2147483647) - 1) / 2147483646; };
/** 主河道上的一点，t 从 0（源头）到 1（入海口） */
export function river(t) { const n = RIVER.length - 1, f = clamp(t) * n, i = Math.min(n - 1, f | 0), k = f - i, x = lerp(RIVER[i][0], RIVER[i + 1][0], k), z = lerp(RIVER[i][1], RIVER[i + 1][1], k); return [x, ctx.block.height(x, z), z]; }
export { HEAD };
