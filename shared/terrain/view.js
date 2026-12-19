// 三维地形台：把一个高程场画成一块立体地形，带等高线、分层设色、影像、水面、剖切、标注、镜头和触控。
// 用法见同目录 README.md。接口的叫法与地球引擎 shared/globe/stage.js 一致。
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { h } from '../shell/ui.js';
import { wheelZoom } from '../shell/input.js';
import { groundVert, groundFrag, wallVert, wallFrag, waterVert, waterFrag } from './shaders.js';
import { ATLAS } from './tint.js';

THREE.ColorManagement.enabled = false; // 颜色一律按 sRGB 数值直接用
export { THREE };
const D2R = Math.PI / 180, FOV = 24;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const col = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);

/** 天空遮挡：谷底和崖脚暗一些，立体感更清楚。隔两格算一次 */
function occlusion(f, zoom) {
  const s = 2, w = Math.ceil(f.w / s), hh = Math.ceil(f.h / s), o = new Float32Array(w * hh), dirs = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const a = Math.min(f.w - 1, i * s), b = Math.min(f.h - 1, j * s), z = f.data[b * f.w + a]; let sum = 0;
    for (const [p, q] of dirs) { let m = 0; for (const r of [2, 5, 10, 18, 32]) { const x = Math.round(a + p * r), y = Math.round(b + q * r); if (x < 0 || y < 0 || x >= f.w || y >= f.h) break; const t = (f.data[y * f.w + x] - z) * zoom / (r * f.dx); if (t > m) m = t; } sum += 1 - m / Math.sqrt(1 + m * m); }
    o[j * w + i] = sum / 8;
  }
  return (i, j) => { const u = i / s, v = j / s, a = Math.min(w - 1, u | 0), b = Math.min(hh - 1, v | 0), c = Math.min(w - 1, a + 1), d = Math.min(hh - 1, b + 1), p = u - a, q = v - b; return (o[b * w + a] * (1 - p) + o[b * w + c] * p) * (1 - q) + (o[d * w + a] * (1 - p) + o[d * w + c] * p) * q; };
}

export function createTerrainView(shell) {
  const layer = h('div.layer.layer-canvas.terrain-layer', { style: { display: 'none' } });
  shell.canvasLayer.after(layer);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0x000000, 0); layer.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .05, 60), root = new THREE.Group(); scene.add(root);
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;

  const shared = { // 几个材质共用的数值
    uScale: { value: 1 }, uExag: { value: 1 }, uBase: { value: 0 }, uFloor: { value: 0 }, uTop: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, uDim: { value: 1 },
    uLv: { value: new Float32Array(12) }, uCol: { value: Array.from({ length: 13 }, () => new THREE.Color()) }, uN: { value: 0 }, uTint: { value: 1 },
    uLine: { value: 0 }, uStep: { value: 100 }, uBold: { value: 500 }, uLineMin: { value: -1e6 }, uLineMax: { value: 1e6 }, uLineCol: { value: col('#5a2a10') },
    uLevel: { value: 0 }, uShore: { value: 0 }, uMark: { value: 0 }, uMarkAmt: { value: 0 }, uCut: { value: new THREE.Vector3(1, 0, 0) }, uCutOn: { value: 0 },
  };
  const gU = { ...shared, uImage: { value: blank }, uOver: { value: blank }, uImg: { value: 0 }, uOverAmt: { value: 0 }, uPlain: { value: col('#cdbb96') }, uRelief: { value: 1 } };
  const wU = { ...shared, uFace: { value: 0 }, uA: { value: col('#4a3a30') }, uB: { value: col('#a98560') } }, fU = { ...wU, uFace: { value: 1 }, uA: { value: col('#6b4c38') }, uB: { value: col('#d2a877') } };
  const waU = { ...shared, uDepth: { value: blank }, uSide: { value: 0 }, uTime: { value: 0 }, uDeep: { value: 160 }, uLow: { value: 0 }, uEye: { value: new THREE.Vector3() } }, wsU = { ...waU, uSide: { value: 1 } };
  const SM = (o) => new THREE.ShaderMaterial(o), D = THREE.DoubleSide;
  const mats = { ground: SM({ uniforms: gU, vertexShader: groundVert, fragmentShader: groundFrag, side: D }), wall: SM({ uniforms: wU, vertexShader: wallVert, fragmentShader: wallFrag, side: D }), face: SM({ uniforms: fU, vertexShader: wallVert, fragmentShader: wallFrag, side: D }),
    water: SM({ uniforms: waU, vertexShader: waterVert, fragmentShader: waterFrag, transparent: true, depthWrite: false, side: D }), side: SM({ uniforms: wsU, vertexShader: waterVert, fragmentShader: waterFrag, transparent: true, depthWrite: false, side: D }) };
  const mesh = (m, o) => { const x = new THREE.Mesh(new THREE.BufferGeometry(), mats[m]); x.frustumCulled = false; x.renderOrder = o; root.add(x); return x; };
  const ground = mesh('ground', 0), wall = mesh('wall', 0), face = mesh('face', 1), wside = mesh('side', 3), water = mesh('water', 4);
  face.visible = water.visible = wside.visible = false;

  let field = null, sx = 1, sz = 1, depthTex = null, cut = null;
  // ---------- 坐标 ----------
  const X = (x) => x / field.width * 2 * sx - sx, Z = (y) => y / field.height * 2 * sz - sz, Y = (e) => (e - shared.uBase.value) * shared.uScale.value * shared.uExag.value;
  const world = (x, y, e, out = new THREE.Vector3()) => out.set(X(x), Y(e === undefined ? field.at(x, y) : e), Z(y));

  function strip(pts) { // pts：[{ x, y, h }]，竖直的墙
    const pos = [], T = [], V = [], idx = []; pts.forEach((p, i) => { for (const v of [0, 1]) { pos.push(X(p.x), 0, Z(p.y)); T.push(p.h); V.push(v); } if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setAttribute('aV', new THREE.Float32BufferAttribute(V, 1)); g.setIndex(idx); return g;
  }
  const cache = new WeakMap();
  /** 换一块地形。base 是底座的高度（默认略低于最低处），exag 是竖直夸大倍数 */
  function setField(f, { exag = 1, base, floor, bands = ATLAS } = {}) {
    field = f; const m = Math.max(f.width, f.height); sx = f.width / m; sz = f.height / m; shared.uSize.value.set(sx, sz); shared.uScale.value = 2 / m;
    shared.uBase.value = base === undefined ? f.min : base; shared.uFloor.value = floor === undefined ? shared.uBase.value - (f.max - f.min) * .12 : floor; shared.uTop.value = f.max; shared.uExag.value = exag; setBands(bands);
    let g = cache.get(f);
    if (!g) {
      const n = f.w * f.h, pos = new Float32Array(n * 3), H = new Float32Array(n), G = new Float32Array(n * 2), O = new Float32Array(n), ao = occlusion(f, exag), idx = new Uint32Array((f.w - 1) * (f.h - 1) * 6), d = f.data;
      for (let j = 0, k = 0, t = 0; j < f.h; j++) for (let i = 0; i < f.w; i++, k++) {
        pos[k * 3] = i / (f.w - 1) * 2 * sx - sx; pos[k * 3 + 2] = j / (f.h - 1) * 2 * sz - sz; H[k] = d[k]; O[k] = ao(i, j);
        const a = Math.max(0, i - 1), b = Math.min(f.w - 1, i + 1), p = Math.max(0, j - 1), q = Math.min(f.h - 1, j + 1);
        G[k * 2] = (d[j * f.w + b] - d[j * f.w + a]) / ((b - a) * f.dx); G[k * 2 + 1] = (d[q * f.w + i] - d[p * f.w + i]) / ((q - p) * f.dy);
        if (i < f.w - 1 && j < f.h - 1) { idx[t++] = k; idx[t++] = k + f.w; idx[t++] = k + 1; idx[t++] = k + 1; idx[t++] = k + f.w; idx[t++] = k + f.w + 1; }
      }
      g = { ground: new THREE.BufferGeometry() }; const A = (a, s) => new THREE.BufferAttribute(a, s);
      g.ground.setAttribute('position', A(pos, 3)); g.ground.setAttribute('aH', A(H, 1)); g.ground.setAttribute('aG', A(G, 2)); g.ground.setAttribute('aO', A(O, 1)); g.ground.setIndex(A(idx, 1));
      const ring = []; const P = (i, j) => ring.push({ x: i * f.dx, y: j * f.dy, h: d[j * f.w + i] });
      for (let i = 0; i < f.w; i++) P(i, 0); for (let j = 1; j < f.h; j++) P(f.w - 1, j); for (let i = f.w - 2; i >= 0; i--) P(i, f.h - 1); for (let j = f.h - 2; j >= 0; j--) P(0, j);
      g.wall = strip(ring); cache.set(f, g);
    }
    ground.geometry = g.ground; wall.geometry = wside.geometry = g.wall;
    const q = new THREE.PlaneGeometry(2 * sx, 2 * sz); q.rotateX(-Math.PI / 2); water.geometry = q; // 缺少的 aT、aV 按 0 处理
    if (depthTex) depthTex.dispose(); const hf = new Uint16Array(f.data.length); for (let i = 0; i < hf.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(f.data[i] - f.min);
    depthTex = new THREE.DataTexture(hf, f.w, f.h, THREE.RedFormat, THREE.HalfFloatType); depthTex.minFilter = depthTex.magFilter = THREE.LinearFilter; depthTex.needsUpdate = true; waU.uDepth.value = depthTex; waU.uLow.value = f.min; waU.uDeep.value = (f.max - f.min) * .12;
    setCut(null); dirty = true;
  }
  function setBands(b) { b.levels.forEach((l, i) => { shared.uLv.value[i] = l; }); b.colors.forEach((c, i) => shared.uCol.value[i].copy(col(c))); shared.uN.value = b.levels.length; dirty = true; }
  const loadImage = (url) => new Promise((ok, bad) => new THREE.TextureLoader().load(url, (t) => { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); renderer.initTexture(t); ok(t); }, undefined, () => bad(new Error('影像加载失败'))));
  const setImage = (t) => { gU.uImage.value = t || blank; dirty = true; };
  let overTex = null;
  /** 在地面上盖一层画（canvas，铺满整幅图，透明处露出地面）。null 撤掉 */
  function drape(canvas, amt = 1) { if (overTex) { overTex.dispose(); overTex = null; } if (canvas) { overTex = new THREE.CanvasTexture(canvas); overTex.premultiplyAlpha = false; } gU.uOver.value = overTex || blank; gU.uOverAmt.value = canvas ? amt : 0; dirty = true; }

  /** 沿 a、b 两点的竖直面切开，去掉 a→b 前进方向右手边那一半。null 合上 */
  function setCut(a, b) {
    cut = a ? [a, b] : null; shared.uCutOn.value = cut ? 1 : 0; face.visible = !!cut; dirty = true; if (!cut) return;
    const ax = X(a[0]), az = Z(a[1]), ex = X(b[0]) - ax, ez = Z(b[1]) - az, L = Math.hypot(ex, ez) || 1, nx = -ez / L, nz = ex / L; shared.uCut.value.set(nx, nz, nx * ax + nz * az);
    let t0 = -1e9, t1 = 1e9; const E = [(b[0] - a[0]), (b[1] - a[1])]; [[E[0], a[0], field.width], [E[1], a[1], field.height]].forEach(([d, o, m]) => { if (Math.abs(d) < 1e-6) return; const p = -o / d, q = (m - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }); // 延长到地形边缘
    face.geometry.dispose(); face.geometry = strip(field.profile([a[0] + E[0] * t0, a[1] + E[1] * t0], [a[0] + E[0] * t1, a[1] + E[1] * t1], 400));
  }

  // ---------- 版面 ----------
  const size = { w: 1, h: 1, rem: 10 }, region = { x: 0, y: 0, w: 1, h: 1 }; let inset = {}, quality = 1, ratio = 1, dirty = true, on = false;
  const INSET = { left: 60, right: 0, top: 0, bottom: 10.8 };
  function layout() {
    size.w = innerWidth; size.h = innerHeight; size.rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const i = shell.inCover ? { left: 50, right: -4, top: 2, bottom: 10 } : { ...INSET, ...inset }, R = size.rem, bottom = i.bottom, left = i.left * R + (i.leftPart || 0) * (size.w - 60 * R), right = i.right * R + (i.rightPart || 0) * (size.w - 60 * R);
    Object.assign(region, { x: left, y: i.top * R, w: Math.max(10, size.w - left - right), h: Math.max(10, size.h - (i.top + bottom) * R) });
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (size.w * size.h))) * quality; renderer.setPixelRatio(ratio); renderer.setSize(size.w, size.h, false); shared.uPx.value = ratio * R / 10; dirty = true;
  }

  // ---------- 镜头 ----------
  // fov：视角，俯视时用 4，近似平行投影，平面图不变形
  // az：从哪个方向看，0 表示从南往北看（上北下南），正数表示镜头绕到东边；el：俯角，90 为正上方；fit：地形边长占演示区的比例
  const rig = { az: 0, el: 40, fit: .9, tx: 0, ty: 0, tz: 0, offX: 0, offY: 0, fov: FOV, min: .5, max: 3, elMin: 8, elMax: 90, drag: true, va: 0 };
  function placeCamera() {
    const az = rig.az * D2R, el = clamp(rig.el, 1, 89.999) * D2R, fit = rig.fit * Math.min(region.w, region.h * 1.25) / 2.35, dist = size.h / 2 / (Math.tan(rig.fov / 2 * D2R) * fit); camera.fov = rig.fov;
    camera.position.set(rig.tx + Math.sin(az) * Math.cos(el) * dist, rig.ty + Math.sin(el) * dist, rig.tz + Math.cos(az) * Math.cos(el) * dist);
    camera.up.set(-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el)); camera.lookAt(rig.tx, rig.ty, rig.tz); camera.aspect = size.w / size.h; camera.near = Math.max(.05, dist - 4); camera.far = dist + 8;
    camera.setViewOffset(size.w, size.h, size.w / 2 - (region.x + region.w / 2 + rig.offX * size.rem), size.h / 2 - (region.y + region.h / 2 + rig.offY * size.rem), size.w, size.h); camera.updateMatrixWorld(true); waU.uEye.value.copy(camera.position);
  }
  // ---------- 动画 ----------
  const tweens = new Map(); let uid = 0, goal = {}, home = { az: 0, el: 40, fit: .9, fov: FOV };
  function tween(key, dur, fn, { easing = ease, delay = 0, done } = {}) { key = key || `t${uid++}`; if (dur <= 0) { tweens.delete(key); fn(1); dirty = true; if (done) done(); return; } tweens.set(key, { t0: performance.now() + delay * 1000, dur: dur * 1000, fn, easing, done }); }
  function view(v, dur = 1.2, opt) {
    rig.va = 0; const a = {}, b = { ...(tweens.has('view') ? goal : null), ...v }; goal = b; if (b.az !== undefined) b.az = rig.az + ((b.az - rig.az + 540) % 360 + 360) % 360 - 180; for (const k in b) a[k] = rig[k];
    tween('view', dur, (t) => { for (const k in b) rig[k] = lerp(a[k], b[k], t); }, opt);
  }
  const NUM = { tint: shared.uTint, image: gU.uImg, line: shared.uLine, lineMin: shared.uLineMin, lineMax: shared.uLineMax, level: shared.uLevel, water: shared.uShore, exag: shared.uExag, dim: shared.uDim, over: gU.uOverAmt, mark: shared.uMarkAmt, markAt: shared.uMark, base: shared.uBase, floor: shared.uFloor, relief: gU.uRelief };
  /** 渐变外观：tint 分层设色、image 影像、line 等高线、lineMax 画到多高、water 水面、level 水位、exag 竖直夸大、mark/markAt 高亮某条等高线 */
  function look(o, dur = .7) { for (const k in o) { const u = NUM[k], a = u.value; if (!u) continue; tween('u' + k, dur, (t) => { u.value = lerp(a, o[k], t); if (k === 'water') water.visible = wside.visible = u.value > .001; }, k === 'level' ? { easing: (t) => t } : undefined); } }

  // ---------- 本步骤加的东西 ----------
  const temp = [], ticks = new Set(), hooks = new Set(), taps = new Set(), grabs = new Set(), labels = new Set(), lines = new Set(); let scaleKey = '';
  const keep = (o) => { temp.push(o); return o; };
  /** 空间里的线。pts：[[x, y, 海拔], …]（米；海拔省略则贴着地面）；seg: true 表示每两点一段 */
  function line(pts, { color = '#ffc846', width = 5, opacity = 1, lift = .004, seg = false, through = 0, dashed = false, order = 6 } = {}) {
    const g = new LineSegmentsGeometry(), v = new THREE.Vector3(), calc = (P) => { const q = []; const put = (p) => { world(p[0], p[1], p[2], v); q.push(v.x, v.y + lift, v.z); }; if (seg) P.forEach(put); else for (let i = 1; i < P.length; i++) { put(P[i - 1]); put(P[i]); } return q; };
    g.setPositions(calc(pts)); const M = (op, dt) => new LineMaterial({ color: col(color), linewidth: width * size.rem / 10, transparent: true, opacity: op, dashed, dashSize: .03, gapSize: .022, depthTest: dt, depthWrite: false });
    const mat = M(opacity, true), obj = new LineSegments2(g, mat); obj.frustumCulled = false; obj.renderOrder = order; if (dashed) obj.computeLineDistances(); root.add(obj); let ghost = null; if (through) { ghost = new LineSegments2(g, M(through, false)); ghost.frustumCulled = false; ghost.renderOrder = order - 1; if (dashed) ghost.computeLineDistances(); root.add(ghost); }
    let n = g.instanceCount; const o = { obj, mat, refresh() { g.setPositions(calc(pts)); dirty = true; }, show(s) { obj.visible = s; if (ghost) ghost.visible = s; dirty = true; return o; }, set(P) { pts = P; g.setPositions(calc(P)); g._maxInstanceCount = undefined; n = g.instanceCount = seg ? P.length / 2 : P.length - 1; if (dashed) obj.computeLineDistances(); dirty = true; return o; }, progress(t) { g.instanceCount = Math.round(n * t); obj.visible = g.instanceCount > 0; if (ghost) ghost.visible = obj.visible; dirty = true; }, grow(dur = 1, opt) { o.progress(0); tween(null, dur, o.progress, opt); return o; }, fade(a, dur = .4) { const b = mat.opacity; tween(null, dur, (t) => { mat.opacity = lerp(b, a, t); }); return o; }, remove() { lines.delete(o); root.remove(obj); if (ghost) root.remove(ghost); g.dispose(); mat.dispose(); dirty = true; } };
    lines.add(o); return keep(o);
  }
  /** 一层等高线，自己是一个物体，可以整层上下移动：layer.y(海拔) 或 layer.at(世界高度) */
  function contourLayer(level, { color = '#8a4a1e', width = 4, tol = field.dx * .4 } = {}) {
    const seg = []; for (const c of field.contour(level, { tol, minLen: field.width * .02 })) for (let i = 1; i < c.pts.length; i++) seg.push(X(c.pts[i - 1][0]), 0, Z(c.pts[i - 1][1]), X(c.pts[i][0]), 0, Z(c.pts[i][1]));
    const g = new LineSegmentsGeometry(); g.setPositions(seg.length ? seg : [0, -99, 0, 0, -99, 0]); const mat = new LineMaterial({ color: col(color), linewidth: width * size.rem / 10, transparent: true, depthWrite: false }), obj = new LineSegments2(g, mat); obj.frustumCulled = false; obj.renderOrder = 7; root.add(obj);
    const o = { level, obj, mat, at(y) { obj.position.y = y; dirty = true; return o; }, y(e) { return o.at(Y(e) + .003); }, show(v) { obj.visible = v; dirty = true; return o; }, color(c) { mat.color.copy(col(c)); dirty = true; return o; }, remove() { root.remove(obj); g.dispose(); mat.dispose(); dirty = true; } };
    o.y(level); return keep(o);
  }
  /** 标注，定位在图上 (x, y) 米处；e 是海拔，省略则贴地；dy 是再抬高的世界高度；through: true 不被山挡住 */
  function label(o) {
    const el = h('div.label', { class: o.cls || '' }, o.html ? h('span', { html: o.html }) : h('span', null, o.text || '')); if (o.color) el.style.setProperty('--c', o.color); if (o.textColor) el.style.setProperty('--tc', o.textColor); shell.labelLayer.append(el); el.classList.add('hide');
    const L = { ...o, el, shown: o.shown !== false, xy: null, set(t) { if (L._t !== t) { L._t = t; el.firstChild.textContent = t; } return L; }, show(v) { L.shown = v; dirty = true; return L; }, move(x, y, e) { L.x = x; L.y = y; L.e = e; dirty = true; return L; }, remove() { el.remove(); labels.delete(L); } }; labels.add(L); dirty = true; return keep(L);
  }
  const pv = new THREE.Vector3(), pq = new THREE.Vector3(), pd = new THREE.Vector3();
  const project = (w) => { pq.copy(w).project(camera); return { x: (pq.x + 1) / 2 * size.w, y: (1 - pq.y) / 2 * size.h, z: pq.z }; };
  const removed = (p) => cut && shared.uCut.value.x * p.x + shared.uCut.value.y * p.z > shared.uCut.value.z + 1e-4;
  function hidden(p) { pd.copy(camera.position).sub(p).normalize(); const top = Y(field.max); for (let s = .03; s < 3.2; s += .02) { const x = p.x + pd.x * s, y = p.y + pd.y * s, z = p.z + pd.z * s; if (y > top || Math.abs(x) > sx || Math.abs(z) > sz) return false; if (removed({ x, z })) continue; if (Y(field.at((x + sx) / (2 * sx) * field.width, (z + sz) / (2 * sz) * field.height)) > y + .012) return true; } return false; }
  function placeLabels() {
    for (const L of labels) {
      let vis = L.shown && (!L.place || shell.labels); if (vis) { if (L.at) L.at(pv); else { world(L.x, L.y, L.e, pv); pv.y += L.dy || 0; } if (!L.through && (removed(pv) || hidden(pv))) vis = false; const q = project(pv); L.xy = q; if (q.x < region.x - size.rem || q.x > region.x + region.w + size.rem || q.y < -20 || q.y > region.y + region.h + 4 * size.rem) vis = false; L.el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`; }
      L.el.classList.toggle('hide', !vis); L.visible = vis;
    }
  }
  // ---------- 触控 ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  /** 屏幕位置 → { x, y, h }（米），没碰到地形返回 null */
  function pick(px, py) {
    ray.setFromCamera(ndc.set(px / size.w * 2 - 1, 1 - py / size.h * 2), camera); const { origin: o, direction: d } = ray.ray, top = Y(field.max) + .01, t0 = d.y < 0 ? Math.max(0, (top - o.y) / d.y) : 0; let prev = null;
    const F = (t) => { const x = o.x + d.x * t, z = o.z + d.z * t; if (Math.abs(x) > sx || Math.abs(z) > sz) return null; return o.y + d.y * t - Y(field.at((x + sx) / (2 * sx) * field.width, (z + sz) / (2 * sz) * field.height)); };
    for (let t = t0, i = 0; i < 1600; i++, t += .004) { const f = F(t); if (f !== null && f < 0) { if (prev === null) return null; let a = t - .004, b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2, g = F(m); if (g === null || g > 0) a = m; else b = m; } const x = o.x + d.x * b, z = o.z + d.z * b, mx = (x + sx) / (2 * sx) * field.width, my = (z + sz) / (2 * sz) * field.height; return removed({ x, z }) ? null : { x: mx, y: my, h: field.at(mx, my) }; } prev = f; }
    return null;
  }
  const ptr = new Map(); let grab = null, down = null, pinch = 0;
  const release = () => { if (tweens.has('view')) tweens.delete('view'); };
  const zoom = (k) => { release(); rig.fit = clamp(rig.fit * k, rig.min, rig.max); dirty = true; };
  layer.addEventListener('pointerdown', (e) => {
    if (shell.inCover) return; layer.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); rig.va = 0;
    if (ptr.size === 1) { down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; grab = null; let best = 1e9; for (const g of grabs) { const p = g.xy(); if (!p) continue; const d = Math.hypot(p.x - e.clientX, p.y - e.clientY) / size.rem; if (d < (g.reach || 6) && d < best) { best = d; grab = g; } } if (grab && grab.start) grab.start(); } else { pinch = 0; grab = null; if (down) down.moved = true; }
  });
  layer.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && rig.drag) zoom(d / pinch); pinch = d; return; }
    if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 1.2 * size.rem) down.moved = true;
    if (grab) { grab.move(e.clientX, e.clientY); dirty = true; return; } if (!rig.drag || !down || !down.moved) return; release();
    const now = performance.now(), dt = Math.max(8, now - (rig.tm || 0)); rig.tm = now; const k = 170 / Math.max(200, region.w); rig.az -= dx * k; rig.el = clamp(rig.el + dy * k * .8, rig.elMin, rig.elMax); rig.va = lerp(rig.va, -dx * k / dt, .5); dirty = true;
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; if (ptr.size) { pinch = 0; return; } if (grab) { if (grab.end) grab.end(); grab = null; down = null; return; } if (down && !down.moved && performance.now() - down.t < 600 && e.type === 'pointerup') { const p = pick(e.clientX, e.clientY); taps.forEach((f) => f(p, e.clientX, e.clientY)); } if (performance.now() - (rig.tm || 0) > 90) rig.va = 0; down = null; };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  wheelZoom(layer, (k) => { if (!shell.inCover && rig.drag) zoom(k); }, { skip: () => ptr.size > 1 });

  // ---------- 主循环 ----------
  let last = performance.now(), slow = 0, frames = 0, lost = false;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.max(0, Math.min(.05, (now - last) / 1000)), raw = now - last; last = now; if (!on || lost || !field) return;
    let busy = dirty; dirty = false;
    for (const [k, w] of tweens) { busy = true; if (now < w.t0) continue; const t = Math.min(1, (now - w.t0) / w.dur); w.fn(w.easing(t), t); if (t >= 1 && tweens.get(k) === w) { tweens.delete(k); if (w.done) w.done(); } }
    for (const f of ticks) { busy = true; f(dt, now / 1000); }
    if (!ptr.size && Math.abs(rig.va) > .002) { rig.az += rig.va * dt * 1000; rig.va *= Math.exp(-dt * 3); busy = true; }
    if (!busy) return; waU.uTime.value = now / 1000;
    const sk = `${shared.uBase.value}|${shared.uExag.value}`; if (sk !== scaleKey) { scaleKey = sk; lines.forEach((l) => l.refresh()); } // 底座高度或竖直夸大变了，线要跟着走
    placeCamera(); for (const f of hooks) f(); renderer.render(scene, camera); placeLabels();
    if (raw < 200) { frames++; if (raw > 30) slow++; if (frames >= 90) { if (slow > 55 && quality > .6) { quality *= .82; layout(); } frames = slow = 0; } } // 连续卡顿时自动降低分辨率
  }
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); renderer.domElement.addEventListener('webglcontextrestored', () => { lost = false; dirty = true; });
  shell.on('layout', layout); shell.on('labels', () => { dirty = true; }); shell.on('reset', () => { if (on) view(home, .9); });
  const on_ = (set) => (f) => { set.add(f); temp.push({ remove: () => set.delete(f) }); dirty = true; return () => set.delete(f); };
  layout(); requestAnimationFrame(frame);

  const api = {
    THREE, renderer, scene, root, camera, rig, region, size, layer, uniforms: shared,
    setField, setBands, loadImage, setImage, drape, setCut, view, look, tween, line, contourLayer, label, pick, project, world, Y,
    get field() { return field; }, get busy() { return on && tweens.size > 0; }, get cut() { return cut; },
    /** 显示或隐藏整个三维层；隐藏时不渲染 */
    show(v) { on = v; layer.style.display = v ? '' : 'none'; if (v) layout(); else labels.forEach((L) => L.el.classList.add('hide')); },
    /** 演示区四周留白（rem）；leftPart、rightPart 按演示区宽度的比例留白 */
    setInset(o = {}) { inset = o; layout(); },
    tick: on_(ticks), onFrame: on_(hooks), onTap: on_(taps), grab(g) { on_(grabs)(g); return g; },
    add(obj) { root.add(obj); keep({ remove: () => root.remove(obj) }); dirty = true; return obj; },
    overlay(node) { shell.stageUi.append(node); keep({ remove: () => node.remove() }); return node; },
    own: keep, touch() { dirty = true; },
    home(v, dur = 1.2) { home = { tx: 0, ty: 0, tz: 0, offX: 0, offY: 0, fov: FOV, ...v }; view(home, dur); },
    /** 清掉本步骤加的一切，外观回到默认（外观数值由下一步的 look 渐变过去） */
    clear() { for (const k of [...tweens.keys()]) if (k !== 'view' && k[0] !== 'u') tweens.delete(k); temp.splice(0).forEach((t) => t.remove()); Object.assign(rig, { drag: true, min: .5, max: 3, elMin: 8, elMax: 90, va: 0 }); if (cut) setCut(null); drape(null); ground.visible = wall.visible = true; dirty = true; },
    /** 藏起地形本身，只留下线和标注 */
    solid(v) { ground.visible = wall.visible = v; dirty = true; },
  };
  return api;
}
