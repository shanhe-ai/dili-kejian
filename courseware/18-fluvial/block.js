// 河流地块：一块随时间变化的立体地形。镜头、触控和标注用共用的地形引擎，地面、水面、树和房子在这里画。
// 坐标与 core.js 一致：图上 x 0–2，y 0–1.25（向后到前），高度同单位。
import { THREE } from '../../shared/terrain/view.js';
import { Field } from '../../shared/terrain/field.js';
import { NX, NZ, N, DX, SX, SY, at, clamp, rng, fbm, noise } from './core.js';
import { groundVert, groundFrag, wallVert, wallFrag, waterVert, waterFrag, bakeFrag, propVert, propFrag } from './glsl.js';

const V3 = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace), DS = THREE.DoubleSide;
/** 可以无缝平铺的噪声贴图：r、g、b 是不同的细碎起伏，a 是颗粒 */
function noiseTex(n = 256) {
  const d = new Uint8Array(n * n * 4), T = 6.28318, per = (i, j, f, s) => { const u = i / n, v = j / n, a = fbm(u * f + s, v * f, 4), b = fbm((u - 1) * f + s, v * f, 4), c = fbm(u * f + s, (v - 1) * f, 4), e = fbm((u - 1) * f + s, (v - 1) * f, 4); return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v; };
  const r = rng(5), cells = Array.from({ length: 22 * 22 }, () => [r(), r()]), grain = (i, j) => { const x = i / n * 22, y = j / n * 22, a = Math.floor(x), b = Math.floor(y); let m = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = cells[((b + q + 22) % 22) * 22 + (a + p + 22) % 22], e = Math.hypot(a + p + c[0] - x, b + q + c[1] - y); if (e < m) m = e; } return clamp(1.05 - m * 1.2, 0, 1); };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { d[k] = clamp(.5 + per(i, j, 6, 3) * 1.5, 0, 1) * 255; d[k + 1] = clamp(.5 + per(i, j, 7, 31) * 1.5, 0, 1) * 255; d[k + 2] = clamp(.5 + per(i, j, 9, 57) * 1.5, 0, 1) * 255; d[k + 3] = grain(i, j) * 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** 几个简单形体拼成一个：[几何体, 颜色, [x, y, z]] */
function solid(list) {
  const P = [], Q = [], C = []; for (const [g0, c, o] of list) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, k = V3(c); for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); Q.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(k.r, k.g, k.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); return g;
}
/** 地块的高程场：读数、等高线、剖面沿用共用的 Field，数据随时换 */
class Live extends Field { constructor(data) { super({ w: NX, h: NZ, data, width: SX, height: SY }); } at(x, y) { return at(this.data, x, y); } }
export const THEME = {
  green: { uGrassA: '#6f8f45', uGrassB: '#93a957', uForest: '#4c6d36', uSand: '#d9c493', uMudC: '#7d7458', uDry: 0, rock: ['#8c6a4f', '#b08d68', '#c9ad86', '#7c6656'], water: '#2d6f96', shallow: '#6fb0bd', murk: .25 },
  dry: { uGrassA: '#a98e63', uGrassB: '#bfa577', uForest: '#8c7c52', uSand: '#d8bf93', uMudC: '#8d7652', uDry: 1, rock: ['#8a5a45', '#b27a58', '#c99a74', '#6f5148'], water: '#4d7f93', shallow: '#93b3a9', murk: .5 },
  delta: { uGrassA: '#7c9a4e', uGrassB: '#a0b264', uForest: '#567a3e', uSand: '#d6bd88', uMudC: '#a08a5e', uDry: 0, rock: ['#8c6a4f', '#b08d68', '#c9ad86', '#7c6656'], water: '#2a6c94', shallow: '#8bb0a0', murk: .35 },
};

export function createBlock(view) { // 一个课件只建一个
  const R = view.renderer, A = new Float32Array(N * 4), C = new Float32Array(N * 4), M = new Uint8Array(N * 4), H = new Float32Array(N);
  const tex = (d, t) => { const x = new THREE.DataTexture(d, NX, NZ, THREE.RGBAFormat, t); x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true; return x; };
  const tA = tex(A, THREE.FloatType), tC = tex(C, THREE.FloatType), tM = tex(M, THREE.UnsignedByteType), bake = new THREE.WebGLRenderTarget(NX, NZ, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const sun = new THREE.Vector3(-.56, .62, -.40).normalize();
  const u = { uA: { value: tA }, uC: { value: tC }, uM: { value: tM }, uNoise: { value: noiseTex() }, uBake: { value: bake.texture }, uGrid: { value: new THREE.Vector2(NX, NZ) }, uSize: { value: new THREE.Vector2(SX, SY) }, uTime: { value: 0 }, uFloor: { value: -.12 }, uPx: { value: 1 }, uCut: { value: new THREE.Vector4() }, uCutOn: { value: 0 }, uSun: { value: sun }, uEye: { value: new THREE.Vector3() },
    uRock: { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, uTilt: { value: .03 }, uMix: { value: 0 }, uGrassA: { value: new THREE.Color() }, uGrassB: { value: new THREE.Color() }, uForest: { value: new THREE.Color() }, uSand: { value: new THREE.Color() }, uMudC: { value: new THREE.Color() }, uDry: { value: 0 }, uLine: { value: 0 }, uStep: { value: .02 }, uPulse: { value: 1 }, uPlain: { value: 0 }, uEro: { value: V3('#ff5a3c') }, uDep: { value: V3('#ffd23f') },
    uCoarse: { value: -9 }, uBands: { value: 70 }, uAllu: { value: V3('#cdb07c') }, uAlluB: { value: V3('#a98957') }, uWaterC: { value: new THREE.Vector4(.18, .43, .58, 1) }, uShallow: { value: new THREE.Color() }, uSpeed: { value: 1 }, uMurk: { value: .3 } };
  const root = new THREE.Group(); root.visible = false; view.root.add(root);
  const mat = (v, f, ex, o) => new THREE.ShaderMaterial({ uniforms: { ...u, ...ex }, vertexShader: v, fragmentShader: f, side: DS, ...o }), mesh = (g, m, order) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; root.add(x); return x; };
  const sheet = () => { const p = new Float32Array(N * 3), ix = new Uint32Array((NX - 1) * (NZ - 1) * 6); for (let j = 0, k = 0, t = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { p[k * 3] = i * DX - SX / 2; p[k * 3 + 2] = j * DX - SY / 2; if (i < NX - 1 && j < NZ - 1) { ix[t++] = k; ix[t++] = k + NX; ix[t++] = k + 1; ix[t++] = k + 1; ix[t++] = k + NX; ix[t++] = k + NX + 1; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
  const strip = (pts) => { const p = [], v = [], ix = []; pts.forEach(([x, y], i) => { for (const k of [0, 1]) { p.push(x - SX / 2, 0, y - SY / 2); v.push(k); } if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 1)); g.setAttribute('aT', new THREE.Float32BufferAttribute(new Float32Array(v.length * 3), 3)); g.setIndex(ix); return g; };
  const G = sheet(), wet = { transparent: true, depthWrite: false };
  mesh(G, mat(groundVert, groundFrag), 0);
  const I = Array.from({ length: NX }, (_, i) => i * DX), J = Array.from({ length: NZ }, (_, j) => j * DX);
  for (const [pts, sh] of [[I.map((x) => [x, SY]), 1], [I.map((x) => [x, 0]), .6], [J.map((y) => [0, y]), .72], [J.map((y) => [SX, y]), .92]]) { const g = strip(pts); mesh(g, mat(wallVert, wallFrag, { uFace: { value: 0 }, uWater: { value: 0 }, uShade: { value: sh } }), 0); mesh(g, mat(wallVert, wallFrag, { uFace: { value: 0 }, uWater: { value: 1 }, uShade: { value: sh } }, wet), 3); }
  const faceG = strip(Array.from({ length: 361 }, () => [0, 0])), faces = [mesh(faceG, mat(wallVert, wallFrag, { uFace: { value: 1 }, uWater: { value: 0 }, uShade: { value: 1.04 } }), 1), mesh(faceG, mat(wallVert, wallFrag, { uFace: { value: 1 }, uWater: { value: 1 }, uShade: { value: 1 } }, wet), 3)]; faces.forEach((f) => { f.visible = false; });
  mesh(G, mat(waterVert, waterFrag, {}, wet), 4);
  const bs = new THREE.Scene(), bc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uA: u.uA, uGrid: u.uGrid, uSun: u.uSun, uCell: { value: DX } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: bakeFrag, depthTest: false, depthWrite: false })); bq.frustumCulled = false; bs.add(bq);

  // ---------- 树、房子、船 ----------
  const cone = (r, h, n) => new THREE.ConeGeometry(r, h, n, 1), box = (a, b, c) => new THREE.BoxGeometry(a, b, c), roof = new THREE.CylinderGeometry(.62, .62, 1.16, 3, 1); roof.rotateX(Math.PI / 2); roof.rotateZ(Math.PI / 6 + Math.PI); roof.scale(1, .6, 1);
  const pm = new THREE.ShaderMaterial({ uniforms: { uSun: u.uSun }, vertexShader: propVert, fragmentShader: propFrag }), inst = (g, n) => { const m = new THREE.InstancedMesh(g, pm, n); m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); root.add(m); return m; };
  const blob = (r, y) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, y, 1); return g; };
  const pine = inst(solid([[new THREE.CylinderGeometry(.07, .1, .4, 5), '#6b4a30', [0, .2, 0]], [cone(.40, .85, 7), '#3f6a35', [0, .75, 0]], [cone(.30, .70, 7), '#517f40', [0, 1.15, 0]]]), 1500), oak = inst(solid([[new THREE.CylinderGeometry(.07, .1, .5, 5), '#6b4a30', [0, .25, 0]], [blob(.42, .85), '#587f39', [0, .80, 0]], [blob(.28, .9), '#6d9344', [.12, 1.06, .08]]]), 1500);
  const house = inst(solid([[box(1, .7, 1), '#f3e9d8', [0, .35, 0]], [roof, '#b04a32', [0, .88, 0]]]), 420), boat = inst(solid([[box(1.9, .28, .6), '#8a3b2a', [0, .10, 0]], [box(.7, .42, .46), '#f4efe4', [-.35, .42, 0]], [cone(.22, .7, 4), '#8a3b2a', [1.05, .10, 0]]]), 24);
  const pier = new THREE.Mesh(solid([[box(1, .10, .34), '#b98f5e', [0, 0, 0]], [box(.08, .5, .08), '#6d5238', [-.4, -.22, .12]], [box(.08, .5, .08), '#6d5238', [-.4, -.22, -.12]], [box(.08, .5, .08), '#6d5238', [.4, -.22, .12]], [box(.08, .5, .08), '#6d5238', [.4, -.22, -.12]], [box(.5, .34, .5), '#e9ddc6', [-.75, .18, 0]], [box(.58, .1, .58), '#3d6f9c', [-.75, .40, 0]]]), new THREE.ShaderMaterial({ uniforms: { uSun: u.uSun }, vertexShader: 'attribute vec3 aC; varying vec3 vC, vN; void main() { vC = aC; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: propFrag })); pier.visible = false; pier.frustumCulled = false; root.add(pier);
  const SEED = []; { const r = rng(41); while (SEED.length < 2400) { const x = r() * SX, y = r() * SY; SEED.push([x, y, .7 + r() * .65, r() * 6.28, r(), noise(x * 3.1, y * 3.1) + .35 * noise(x * 9, y * 9), .82 + r() * .36]); } }
  const X4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(), K0 = new THREE.Color();
  const put = (m, i, x, y, h, s, a, c) => { P0.set(x - SX / 2, h, y - SY / 2); Q4.setFromAxisAngle(UP, a); S0.setScalar(s); X4.compose(P0, Q4, S0); m.setMatrixAt(i, X4); if (c) m.setColorAt(i, c); };
  let trees = { density: .5, size: .022 }, houses = [], cut = null, field = new Live(H), dirtyProps = true;
  const gone = (x, y) => cut && u.uCut.value.x * (x - SX / 2) + u.uCut.value.y * (y - SY / 2) > u.uCut.value.z;
  function placeProps() {
    let a = 0, b = 0; const d = trees.density; for (const [x, y, s, r, q, n, c] of SEED) { if (q > .25 + d * .75 || n < .30 - d * .62 || gone(x, y)) continue; const i = clamp(Math.round(x / DX), 1, NX - 2), j = clamp(Math.round(y / DX), 1, NZ - 2), k = j * NX + i, h = A[k * 4]; if (A[k * 4 + 2] > h - .003 || A[k * 4 + 3] > .24 || C[k * 4 + 2] < .5 || C[k * 4 + 3] > .4) continue; const sl = Math.hypot(H[k + 1] - H[k - 1], H[k + NX] - H[k - NX]) / (2 * DX); if (sl > .62) continue; let near = false; for (const o of houses) if (Math.abs(o.x - x) < .03 && Math.abs(o.y - y) < .03) { near = true; break; } if (near) continue; K0.setRGB(c, c, c * .95); const hh = at(H, x, y) - .001; if (trees.oak || n > .25) { if (b < 1500) put(oak, b++, x, y, hh, trees.size * s, r, K0); } else if (a < 1500) put(pine, a++, x, y, hh, trees.size * s * 1.05, r, K0); }
    pine.count = a; oak.count = b; let n = 0; for (const o of houses) { if (gone(o.x, o.y) || n >= 420) continue; const h = at(H, o.x, o.y), wetH = at(field.water, o.x, o.y) - h; K0.setStyle(o.wet || wetH > .003 ? '#7f93a8' : '#ffffff', THREE.LinearSRGBColorSpace); put(house, n++, o.x, o.y, h - .002, o.s || .02, o.a || 0, K0); } house.count = n;
    for (const m of [pine, oak, house]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  field.water = new Float32Array(N);
  function cutFace() { if (!cut) return; const [a, b] = cut, n = 361, p = faceG.attributes.position, t = faceG.attributes.aT; for (let i = 0; i < n; i++) { const f = i / (n - 1), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, h = at(H, x, y), g = at(field.base, x, y), w = Math.max(at(field.water, x, y), h - .02); for (const k of [0, 1]) { p.setXYZ(i * 2 + k, x - SX / 2, 0, y - SY / 2); t.setXYZ(i * 2 + k, h, g, w); } } p.needsUpdate = t.needsUpdate = true; }
  field.base = new Float32Array(N);

  const o = {
    view, u, root, A, C, M, H, field, pier, boat,
    /** 把算好的网格交给画面。data：{ h 地面, base 基岩面, water 水面, fresh 新近堆积, fx fy 流速, veg 植被, farm 农田, ero dep 高亮, coarse 粗颗粒, wet 湿润 }，都可以省略 */
    set(d, { props = true } = {}) {
      const { h, base, water, fresh, fx, fy, veg, farm, ero, dep, coarse, wet: W } = d; let lo = 9, hi = -9;
      for (let k = 0, q = 0; k < N; k++, q += 4) { const v = h[k]; H[k] = v; if (v < lo) lo = v; if (v > hi) hi = v; const w = water ? water[k] : -9, g = base ? base[k] : v - .006; field.water[k] = w; field.base[k] = g; A[q] = v; A[q + 1] = g; A[q + 2] = w < -1 ? v - .05 : w; A[q + 3] = fresh ? fresh[k] : 0; C[q] = fx ? fx[k] : 0; C[q + 1] = fy ? fy[k] : 0; C[q + 2] = veg ? veg[k] : 1; C[q + 3] = farm ? farm[k] : 0; M[q] = ero ? clamp(ero[k], 0, 1) * 255 : 0; M[q + 1] = dep ? clamp(dep[k], 0, 1) * 255 : 0; M[q + 2] = coarse ? clamp(coarse[k], 0, 1) * 255 : 0; M[q + 3] = W ? clamp(W[k], 0, 1) * 255 : 0; }
      field.min = lo; field.max = hi; tA.needsUpdate = tC.needsUpdate = tM.needsUpdate = true; cutFace(); if (props) placeProps(); else dirtyProps = true;
      const old = R.getRenderTarget(); R.setRenderTarget(bake); R.render(bs, bc); R.setRenderTarget(old); view.touch(); return o;
    },
    props() { placeProps(); view.touch(); },
    trees(t) { trees = { ...trees, ...t }; },
    houses(list) { houses = list; placeProps(); view.touch(); },
    boats(list) { list.forEach((b, i) => put(boat, i, b.x, b.y, b.h, b.s || .03, b.a || 0)); boat.count = list.length; boat.instanceMatrix.needsUpdate = true; view.touch(); },
    pierAt(x, y, h, a, s = .07) { if (x === null) { pier.visible = false; return; } pier.visible = true; pier.position.set(x - SX / 2, h, y - SY / 2); pier.rotation.y = a; pier.scale.setScalar(s); view.touch(); },
    theme(t, over = {}) { const c = { ...THEME[t], ...over }; for (const k of ['uGrassA', 'uGrassB', 'uForest', 'uSand', 'uMudC']) u[k].value.copy(V3(c[k])); u.uDry.value = c.uDry; c.rock.forEach((v, i) => u.uRock.value[i].copy(V3(v))); const w = V3(c.water); u.uWaterC.value.set(w.r, w.g, w.b, 1); u.uShallow.value.copy(V3(c.shallow)); u.uMurk.value = c.murk; view.touch(); },
    /** 沿 a→b 的竖直面切开，去掉前进方向右手边的一半；null 合上 */
    cut(a, b) { cut = a ? [a, b] : null; u.uCutOn.value = cut ? 1 : 0; faces.forEach((f) => { f.visible = !!cut; }); if (cut) { const ax = a[0] - SX / 2, az = a[1] - SY / 2, ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez), nx = -ez / L, nz = ex / L; u.uCut.value.set(nx, nz, nx * ax + nz * az, 0); let t0 = -1e9, t1 = 1e9; for (const [d, s, m] of [[ex, a[0], SX], [ez, a[1], SY]]) { if (Math.abs(d) < 1e-6) continue; const p = -s / d, q = (m - s) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } cut = [[a[0] + ex * t0, a[1] + ez * t0], [a[0] + ex * t1, a[1] + ez * t1]]; cutFace(); } placeProps(); view.touch(); },
    gone, get cutLine() { return cut; },
    /** 进入用到地块的步骤：换上地块，藏起地形引擎自己的地面 */
    show(v) { root.visible = v; view.solid(!v); if (v) { view.setField(dummy, { exag: 1, base: 0, floor: u.uFloor.value }); view.solid(false); } },
    /** 每一步开始时：清掉剖切、房子、船 */
    reset() { o.cut(null); houses = []; boat.count = 0; pier.visible = false; u.uLine.value = 0; u.uCoarse.value = -9; u.uBands.value = 70; u.uFloor.value = -.12; trees = { density: .5, size: .022, oak: false }; },
  };
  // 给地形引擎一块很小的假地形，只用来换算坐标；读高度时转到这里的数据
  const dummy = new Field({ w: 3, h: 3, data: new Float32Array([0, 0, 0, 0, .001, 0, 0, 0, 0]), width: SX, height: SY }); dummy.at = (x, y) => at(H, x, y); Object.defineProperty(dummy, 'max', { get: () => field.max, set() {} }); Object.defineProperty(dummy, 'min', { get: () => field.min, set() {} }); dummy.profile = (a, b, n) => Field.prototype.profile.call(field, a, b, n);
  const before = { f() { if (!root.visible) return; u.uTime.value = performance.now() / 1000 % 1000; u.uEye.value.copy(view.camera.position); u.uPx.value = view.uniforms.uPx.value; } }; root.children[0].onBeforeRender = before.f;
  return o;
}
