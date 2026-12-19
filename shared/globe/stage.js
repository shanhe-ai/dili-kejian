// 演示台：渲染器、镜头、触控、线、标注、动画。课件的场景只和它打交道。
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { h } from '../shell/ui.js';
import { wheelZoom } from '../shell/input.js';
import { layers, GEO_GLSL, geoUniforms } from './layers.js';
import { Globe, ZONE_COLORS } from './globe.js';
import { airVert, sunFrag } from './shaders.js';
import { D2R, llToVec, wrapLon, clamp, lerp } from './geo.js';
import dayUrl from '../assets/earth_day_july.jpg';
import winterUrl from '../assets/earth_day_january.jpg';
import nightUrl from '../assets/earth_night.jpg';
import milkyUrl from '../assets/milkyway.jpg';

THREE.ColorManagement.enabled = false; // 颜色一律按 sRGB 数值直接用
export { THREE, GEO_GLSL, geoUniforms };
export const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const FOV = 26, T = Math.tan(FOV / 2 * D2R);

/** 打包时用 omit 省掉的素材是空字符串，这里换成 1×1 的占位贴图 */
function loadTexture(url, aniso) {
  if (!url) { const t = new THREE.DataTexture(new Uint8Array([40, 48, 64, 255]), 1, 1); t.needsUpdate = true; t.omitted = true; return Promise.resolve(t); }
  return new Promise((ok, bad) => new THREE.TextureLoader().load(url, (t) => {
    t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; ok(t);
  }, undefined, () => bad(new Error('贴图加载失败'))));
}

/** maps：换掉全套课件共用的影像，{ day, winter, night }，都是等距圆柱投影的图片网址 */
export async function createStage(shell, { maps = {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x050a16, 1);
  shell.canvasLayer.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .05, 200);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const [day, winter, night, milky] = await Promise.all([loadTexture(maps.day || dayUrl, aniso), loadTexture(maps.winter || winterUrl, aniso), loadTexture(maps.night || nightUrl, aniso), loadTexture(milkyUrl, 1)]);
  const textures = { day, winter, night };
  const globe = new Globe({ textures });
  scene.add(globe.root);

  // ---------- 星空 ----------
  const sky = new THREE.Group(); scene.add(sky);
  {
    const back = new THREE.Mesh(new THREE.SphereGeometry(90, 40, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: milky } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'precision highp float; varying vec2 v; uniform sampler2D t; void main(){ vec3 c = texture2D(t, v, 1.).rgb; gl_FragColor = vec4(vec3(.020, .039, .086) + c * vec3(.34, .40, .55), 1.); }',
    }));
    back.rotation.set(.5, 2.2, 1.0); back.renderOrder = -10; sky.add(back);
    const N = 9000, p = [], s = [], c = []; let seed = 7; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < N; i++) {
      const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); p.push(80 * r * Math.cos(a), 80 * z, 80 * r * Math.sin(a));
      const m = Math.pow(rnd(), 7); s.push(1.5 + m * 3.4);
      const w = rnd(), b = .42 + m * .58; c.push(b * (w > .7 ? 1 : .82), b * .9, b * (w > .7 ? .78 : 1));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('c', new THREE.Float32BufferAttribute(c, 3));
    const stars = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } },
      vertexShader: 'attribute float s; attribute vec3 c; varying vec3 vc; uniform float k; void main(){ vc = c; gl_PointSize = s * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'precision highp float; varying vec3 vc; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vc * smoothstep(1., .25, d), 1.); }',
    }));
    stars.renderOrder = -9; sky.add(stars); sky.userData.k = stars.material.uniforms.k;
  }

  // ---------- 版面：演示区是讲解栏右边、操作条上面的部分 ----------
  const size = { w: 1, h: 1, rem: 10 }; let inset = { left: 60, right: 0, top: 0, bottom: 10.8 }; const region = { x: 0, y: 0, w: 1, h: 1 };
  let ratio = 1, quality = 1;
  function layout() {
    size.w = innerWidth; size.h = innerHeight; size.rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const i = shell.inCover ? { left: 62, right: -6, top: 0, bottom: -10 } : inset, R = size.rem;
    Object.assign(region, { x: i.left * R, y: i.top * R, w: size.w - (i.left + i.right) * R, h: size.h - (i.top + i.bottom) * R });
    const px = size.w * size.h;
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / px)) * quality; // 限制总像素，集成显卡也能跑
    renderer.setPixelRatio(ratio); renderer.setSize(size.w, size.h, false);
    sky.userData.k.value = ratio * R / 10 * 1.25;
    dirty = true;
  }

  // ---------- 镜头 ----------
  // lat/lon：镜头在哪个经纬度上方；roll：地轴在画面上向右倾的角度；fit：单位球直径占演示区短边的比例
  const rig = { lat: 15, lon: 100, roll: 0, fit: .86, ox: 0, oy: 0, dist: 5, min: .5, max: 2.4, drag: true, dragY: true, vx: 0, vy: 0, target: new THREE.Vector3(), skyFixed: false, latMin: -90, latMax: 90, offX: 0, offY: 0, wide: 1 };
  // wide：画面内容的宽高比。轨道这类横向内容设成大于 1，窄屏上就按宽度缩小，不会出界
  const short = () => Math.min(region.w / rig.wide, region.h);
  const distOf = (fit) => { const r = fit * short() / 2; return Math.sqrt(1 + Math.pow(size.h / 2 / (T * r), 2)); };
  const fitOf = (d) => size.h / 2 / (T * Math.sqrt(d * d - 1)) * 2 / short();
  rig.globePx = () => rig.fit * short() / 2;
  /** 展开成平面时，让整张图刚好放进演示区 */
  rig.fitFlat = (m = .95) => fitOf(1 + Math.max(2 * Math.PI / (region.w * m), Math.PI / (region.h * m * .96)) * size.h / 2 / T);
  const tmp = { d: new THREE.Vector3(), n: new THREE.Vector3(), e: new THREE.Vector3(), m: new THREE.Matrix4() };
  function placeCamera() {
    const la = clamp(rig.lat, -89.99, 89.99);
    rig.dist = distOf(rig.fit);
    tmp.d.set(...llToVec(la, rig.lon)); tmp.n.set(...llToVec(la + 90 > 90 ? 90 - la : la + 90, la > 0 ? rig.lon + 180 : rig.lon)); tmp.e.set(...llToVec(0, rig.lon + 90));
    const r = rig.roll * D2R;
    camera.position.copy(rig.target).addScaledVector(tmp.d, rig.dist);
    camera.up.copy(tmp.n).multiplyScalar(Math.cos(r)).addScaledVector(tmp.e, -Math.sin(r));
    camera.lookAt(rig.target);
    camera.aspect = size.w / size.h;
    const cx = region.x + region.w / 2 + rig.offX * size.rem, cy = region.y + region.h / 2 + rig.offY * size.rem;
    camera.setViewOffset(size.w, size.h, size.w / 2 - cx, size.h / 2 - cy, size.w, size.h);
    camera.updateMatrixWorld(true);
    if (!rig.skyFixed) { sky.quaternion.copy(camera.quaternion); sky.rotateY(rig.lon * .0016); sky.rotateX(-rig.lat * .004); }
    sky.position.copy(camera.position);
  }

  // ---------- 动画 ----------
  const tweens = new Map(); let uid = 0, dirty = true;
  /** 同名动画互相取代。fn 收到 0–1 的进度 */
  function tween(key, dur, fn, { easing = ease, delay = 0, done } = {}) {
    key = key || `t${uid++}`;
    if (dur <= 0) { tweens.delete(key); fn(1); dirty = true; if (done) done(); return; }
    tweens.set(key, { t0: performance.now() + delay * 1000, dur: dur * 1000, fn, easing, done });
  }
  let goal = {};
  /** 手指接管镜头的某几项，其余继续走完 */
  const release = (...keys) => {
    if (!tweens.has('view')) return; const g = { ...goal }; keys.forEach((k) => delete g[k]); tweens.delete('view');
    if (Object.keys(g).length) view(g, .4);
  };
  const view = (v, dur = 1.3, opt) => {
    rig.vx = rig.vy = 0;
    const a = {}, b = { ...(tweens.has('view') ? goal : null), ...v }; goal = b; // 没走完的目标并进来，不会停在半路
    if (b.lon !== undefined) b.lon = rig.lon + wrapLon(b.lon - rig.lon);
    for (const k in b) a[k] = rig[k];
    tween('view', dur, (t) => { for (const k in b) rig[k] = k === 'fit' ? Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), t)) : lerp(a[k], b[k], t); }, opt);
  };
  /** 渐变着色器里的数值：look({ uLight: 1, uBands: .8 }, .8) */
  const look = (o, dur = .8) => {
    for (const k in o) { const u = globe.u[k], a = u.value; tween('u' + k, dur, (t) => { u.value = lerp(a, o[k], t); }); }
  };
  let unfoldOn = false, home = { lat: 20, lon: 105, roll: 0, fit: .86 };
  /** 展开成平面（true）或收回成球 */
  function unfold(on, dur = 2.2, back = {}) {
    if (unfoldOn === on) return; unfoldOn = on;
    const a = globe.unfold, b = on ? 1 : 0;
    if (on) view({ lat: 0, lon: globe.lon0, roll: 0, fit: rig.fitFlat(), offX: 0, offY: 0 }, dur); else view({ fit: .86, ...home, ...back }, dur);
    tween('unfold', dur, (t) => { globe.unfold = lerp(a, b, t); rebuild(); });
  }

  // ---------- 线 ----------
  const lines = new Set(), widths = new Set(), temp = [];
  const color = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);
  function makeLine(points, { color: col = '#ffffff', width = 4, opacity = 1, ghost = 0, dashed = false, dash = [.035, .03], parent = scene, order = 2 } = {}) {
    const g = new LineGeometry(); g.setPositions(points);
    const mat = new LineMaterial({ color: color(col), linewidth: width * size.rem / 10, transparent: true, opacity, dashed, dashSize: dash[0], gapSize: dash[1], alphaToCoverage: false });
    const l = new Line2(g, mat); l.computeLineDistances(); l.frustumCulled = false; l.renderOrder = order; parent.add(l);
    const o = { obj: l, n: points.length / 3 - 1, width, total: points.length / 3 - 1 };
    if (ghost) {
      const gm = mat.clone(); gm.opacity = ghost; gm.depthTest = false; gm.depthWrite = false;
      o.ghost = new Line2(g, gm); o.ghost.frustumCulled = false; o.ghost.renderOrder = order - 1; parent.add(o.ghost);
    }
    o.setPoints = (p) => { g.setPositions(p); g._maxInstanceCount = undefined; /* three 会缓存初始段数 */ o.total = p.length / 3 - 1; g.instanceCount = Math.round(o.total * o.p); l.computeLineDistances(); dirty = true; };
    o.p = 1; o.progress = (t) => { o.p = t; const c = Math.round(o.total * t); g.instanceCount = c; l.visible = c > 0; if (o.ghost) o.ghost.visible = c > 0; dirty = true; };
    o.grow = (dur = 1.2, opt) => { o.progress(0); tween(null, dur, (t) => o.progress(t), opt); return o; };
    o.fade = (v, dur = .4) => { const a = mat.opacity; tween(null, dur, (t) => { mat.opacity = lerp(a, v, t); }); return o; };
    o.resize = () => { mat.linewidth = width * size.rem / 10; if (o.ghost) o.ghost.material.linewidth = mat.linewidth; }; widths.add(o);
    o.remove = () => { widths.delete(o); l.parent && l.parent.remove(l); o.ghost && o.ghost.parent && o.ghost.parent.remove(o.ghost); g.dispose(); mat.dispose(); lines.delete(o); dirty = true; };
    temp.push(o);
    return o;
  }
  /** 地球表面的线。spec：{ lat } 纬线，{ lon } 经线，{ ring: 经度 } 经线圈，{ path: [[lat, lon], …] } */
  function geoLine(spec, opt = {}) {
    const g = opt.globe || globe, r = opt.r || 1.004, v = new THREE.Vector3();
    const calc = () => {
      const out = [], N = spec.path ? 0 : spec.lat !== undefined ? 180 : 90;
      if (spec.lat !== undefined) {
        const s0 = g.unfold > 0 || spec.from === undefined ? -180 : wrapLon(spec.from - g.lon0);
        for (let i = 0; i <= N; i++) { g.local(spec.lat, s0 + g.lon0 + 360 * i / N, r, v, s0 + 360 * i / N); out.push(v.x, v.y, v.z); }
      } else if (spec.lon !== undefined) {
        const a = wrapLon(spec.lon - g.lon0);
        for (let i = 0; i <= N; i++) { g.local(90 - 180 * i / N, spec.lon, r, v, a); out.push(v.x, v.y, v.z); }
      } else if (spec.ring !== undefined) {
        for (let i = 0; i <= 180; i++) { const d = i * 2, la = d <= 180 ? 90 - d : d - 270; g.local(la, d <= 180 ? spec.ring : spec.ring + 180, r, v); out.push(v.x, v.y, v.z); }
      } else for (const [la, lo] of spec.path) { g.local(la, lo, r, v); out.push(v.x, v.y, v.z); }
      return out;
    };
    const o = makeLine(calc(), { parent: g.root, ghost: 0, ...opt });
    o.rebuild = () => o.setPoints(calc()); o.set = (s) => { Object.assign(spec, s); o.rebuild(); }; o.spec = spec;
    lines.add(o); return o;
  }
  const rebuild = () => { lines.forEach((l) => l.rebuild()); dirty = true; };

  // ---------- 标注 ----------
  const labels = new Set();
  /** 标注。用 lat/lon 定位，或用 at(v) 给出世界坐标。place: true 表示受“地名”开关控制 */
  function label(o) {
    const el = h('div.label', { class: o.cls || '' }, o.html ? h('span', { html: o.html }) : h('span', null, o.text || ''));
    if (o.color) el.style.setProperty('--c', o.color);
    if (o.textColor) el.style.setProperty('--tc', o.textColor);
    shell.labelLayer.append(el);
    const L = { ...o, el, shown: o.shown !== false, globe: o.globe || globe, r: o.r || 1.004, xy: null };
    L.set = (t) => { if (L._t !== t) { L._t = t; el.firstChild.textContent = t; } return L; };
    L.color_ = (c, tc) => { el.style.setProperty('--c', c); if (tc) el.style.setProperty('--tc', tc); return L; };
    L.show = (v) => { L.shown = v; dirty = true; return L; };
    L.remove = () => { el.remove(); labels.delete(L); };
    labels.add(L); temp.push(L); dirty = true; el.classList.add('hide');
    return L;
  }
  const lv = new THREE.Vector3(), ln = new THREE.Vector3(), lc = new THREE.Vector3(), ld = new THREE.Vector3();
  const project = (w) => { ln.copy(w).project(camera); return { x: (ln.x + 1) / 2 * size.w, y: (1 - ln.y) / 2 * size.h, z: ln.z }; };
  function occluded(p, g) { // 视线是否被这个地球挡住
    g.root.getWorldPosition(lc); const R = g.root.scale.x * .995;
    ld.copy(p).sub(camera.position); const len = ld.length(); ld.divideScalar(len);
    lc.sub(camera.position); const t = lc.dot(ld); if (t < 0 || t > len) return false;
    return lc.lengthSq() - t * t < R * R;
  }
  function placeLabels() {
    for (const L of labels) {
      let vis = L.shown && (!L.place || shell.labels);
      if (vis) {
        const g = L.globe;
        if (L.at) { L.at(lv); if (L.occlude && occluded(lv, g)) vis = false; } else {
          g.local(L.lat, L.lon, L.r, lv, L.a).applyMatrix4(g.root.matrixWorld);
          if (g.unfold < .98) { g.normal(L.lat, L.lon, lc).transformDirection(g.root.matrixWorld); ld.copy(camera.position).sub(lv).normalize(); vis = lc.dot(ld) > (L.edge === undefined ? .1 : L.edge); }
        }
        const q = project(lv); L.xy = q;
        if (q.z > 1 || q.x < region.x - size.rem * 2 || q.x > size.w + 20 || q.y < -20 || q.y > region.y + region.h + (L.low ? 99 : 4) * size.rem) vis = false;
        L.el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`;
      }
      L.el.classList.toggle('hide', !vis); L.visible = vis;
    }
  }

  // ---------- 触控 ----------
  const ray = new THREE.Raycaster(), el = shell.canvasLayer, ptr = new Map();
  let grab = null, down = null, pinch = 0; const taps = new Set(), grabs = new Set(), ticks = new Set();
  const rayAt = (x, y) => { ray.setFromCamera(new THREE.Vector2(x / size.w * 2 - 1, 1 - y / size.h * 2), camera); return ray.ray; };
  const pick = (x, y, g = globe) => g.pick(rayAt(x, y));
  const zoom = (k) => {
    if (shell.inCover || globe.unfold > 0) return;
    rig.fit = clamp(rig.fit * k, rig.min, rig.max); if (tweens.has('view') && 'fit' in goal) release('fit'); dirty = true;
  };
  wheelZoom(el, zoom, { skip: () => ptr.size > 1 });
  el.addEventListener('pointerdown', (e) => {
    if (shell.inCover) return;
    el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); rig.vx = rig.vy = 0;
    if (ptr.size === 1) {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      let best = 1e9; grab = null;
      for (const g of grabs) { const p = g.xy(); if (!p) continue; const d = Math.hypot(p.x - e.clientX, p.y - e.clientY) / size.rem; if (d < g.reach && d < best) { best = d; grab = g; } }
      if (grab && grab.start) grab.start();
    } else { pinch = 0; grab = null; if (down) down.moved = true; }
  });
  el.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoom(d / pinch);
      pinch = d; return;
    }
    if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 1.2 * size.rem) down.moved = true;
    if (grab) { grab.move(e.clientX, e.clientY); dirty = true; return; }
    if (!rig.drag || globe.unfold > 0) return;
    const k = rig.degPerPx || 57.3 / rig.globePx(); if (tweens.has('view') && ('lat' in goal || 'lon' in goal)) release('lat', 'lon');
    const now = performance.now(), dt = Math.max(8, now - (rig.tm || 0)); rig.tm = now;
    rig.lon -= dx * k; if (rig.dragY) rig.lat = clamp(rig.lat + dy * k, rig.latMin, rig.latMax);
    rig.vx = lerp(rig.vx, -dx * k / dt, .5); rig.vy = rig.dragY ? lerp(rig.vy, dy * k / dt, .5) : 0; dirty = true;
  });
  const up = (e) => {
    if (!ptr.delete(e.pointerId)) return;
    if (ptr.size) { pinch = 0; return; }
    if (grab) { if (grab.end) grab.end(); grab = null; down = null; rig.vx = rig.vy = 0; return; }
    if (down && !down.moved && performance.now() - down.t < 600 && e.type === 'pointerup') { rig.vx = rig.vy = 0; const ll = pick(e.clientX, e.clientY); taps.forEach((f) => f(ll, e.clientX, e.clientY)); }
    if (performance.now() - (rig.tm || 0) > 90) rig.vx = rig.vy = 0;
    down = null;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);

  // ---------- 主循环 ----------
  let last = performance.now(), slow = 0, frames = 0, lost = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (lost) return;
    // 第一帧的 now 可能比 last 还早一点，时间差不能是负数
    const dt = clamp((now - last) / 1000, 0, .05), raw = now - last; last = now;
    let busy = dirty; dirty = false;
    for (const [k, w] of tweens) {
      busy = true; if (now < w.t0) continue;
      const t = Math.min(1, (now - w.t0) / w.dur); w.fn(w.easing(t), t);
      if (t >= 1 && tweens.get(k) === w) { tweens.delete(k); if (w.done) w.done(); }
    }
    for (const f of ticks) { busy = true; f(dt, now / 1000); }
    if (!ptr.size && (Math.abs(rig.vx) > .002 || Math.abs(rig.vy) > .002)) {
      rig.lon += rig.vx * dt * 1000; rig.lat = clamp(rig.lat + rig.vy * dt * 1000, rig.latMin, rig.latMax);
      const f = Math.exp(-dt * 2.6); rig.vx *= f; rig.vy *= f; busy = true;
    }
    if (!busy) return;
    placeCamera();
    for (const f of frameHooks) f();
    for (const f of syncs) f();
    for (const [k, t] of [['uLight', 'uNight'], ['uSeason', 'uWinter']]) if (globe.u[k].value > .001 && globe.u[t].value.omitted && !warned) { warned = true; console.error(`这个场景用到了 ${t === 'uNight' ? 'earth_night.jpg' : 'earth_day_january.jpg'}，请从 course.json 的 omit 里去掉它`); }
    scene.updateMatrixWorld(); globes.forEach((g) => { g.sync(); g.u.uPx.value = .95 * ratio * size.rem / 10; });
    renderer.render(scene, camera); placeLabels();
    // 连续卡顿时自动降低分辨率
    if (raw < 200) { frames++; if (raw > 30) slow++; if (frames >= 90) { if (slow > 55 && quality > .6) { quality *= .82; layout(); } frames = slow = 0; } }
  }
  let warned = false; const syncs = new Set(), frameHooks = new Set(), globes = new Set([globe]);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  renderer.domElement.addEventListener('webglcontextrestored', () => { lost = false; dirty = true; });
  shell.on('layout', () => { layout(); widths.forEach((o) => o.resize()); if (unfoldOn) view({ fit: rig.fitFlat() }, .4); });
  shell.on('labels', () => { dirty = true; });
  shell.on('reset', () => view(unfoldOn ? { lat: 0, lon: globe.lon0, roll: 0, fit: rig.fitFlat() } : home, .9));

  const stage = {
    THREE, renderer, scene, camera, globe, textures, rig, region, size, sky,
    view, look, tween, unfold, label, line: geoLine, worldLine: makeLine, pick, project, rayAt, rebuild, color,
    /** 改演示区四周留白（rem） */
    setInset(o) { inset = { left: 60, right: 0, top: 0, bottom: 10.8, ...o }; layout(); },
    /** 以下都在离开步骤时由 clear() 自动撤销 */
    tick(f) { ticks.add(f); temp.push({ remove: () => ticks.delete(f) }); return () => ticks.delete(f); },
    onFrame(f) { frameHooks.add(f); temp.push({ remove: () => frameHooks.delete(f) }); dirty = true; },
    onTap(f) { taps.add(f); temp.push({ remove: () => taps.delete(f) }); },
    /** 可拖动的东西：{ xy(), reach(rem), move(x, y) } */
    grab(g) { grabs.add(g); temp.push({ remove: () => grabs.delete(g) }); return g; },
    add(obj, parent = scene) { parent.add(obj); temp.push({ remove: () => parent.remove(obj) }); dirty = true; return obj; },
    /** 演示区里的 HTML 浮层 */
    overlay(node) { shell.stageUi.append(node); temp.push({ remove: () => node.remove() }); return node; },
    newGlobe(o) { const g = new Globe({ textures, segment: 4, ...o }); globes.add(g); scene.add(g.root); temp.push({ remove: () => { scene.remove(g.root); globes.delete(g); } }); return g; },
    touch() { dirty = true; },
    /** 登记一个带 remove() 的东西，离开步骤时自动撤掉 */
    own(o) { temp.push(o); return o; },
    /** 1080p 下的 1 像素在画布上是多少像素（含屏幕密度）；rem10 不含屏幕密度 */
    get px() { return ratio * size.rem / 10; }, get rem10() { return size.rem / 10; },
    /** 清掉本步骤加的一切，把地球恢复成默认状态 */
    clear() {
      for (const k of [...tweens.keys()]) if (k !== 'view' && k !== 'unfold' && k[0] !== 'u') tweens.delete(k);
      temp.splice(0).forEach((t) => t.remove());
      Object.assign(rig, { drag: true, dragY: true, degPerPx: 0, skyFixed: false, latMin: -90, latMax: 90, min: .5, max: 2.4, vx: 0, vy: 0, wide: 1 });
      rig.target.set(0, 0, 0); globe.root.visible = true; globe.root.position.set(0, 0, 0); globe.root.quaternion.identity(); globe.root.scale.setScalar(1);
      globe.u.uBandOn.value = [1, 1, 1, 1, 1]; stage.bandColors(ZONE_COLORS); globe.u.uBandLim.value.set(23.5, 66.5); globe.u.uLatCol.value = color('#ffffff'); globe.u.uLonCol.value = color('#ffffff');
      globe.u.uGridStep.value.set(30, 30); globe.u.uGrow.value.set(1, 1); globe.setCut(null);
      dirty = true;
    },
    get unfolded() { return unfoldOn; },
    /** 还有动画在播（自动检查用它判断何时截图） */
    get busy() { return tweens.size > 0; },
    /** 这一步的默认视角；“重置”会回到这里 */
    home(v, dur = 1.3) { home = { roll: 0, offX: 0, offY: 0, ...v }; v = home; if (!unfoldOn) view(v, dur); },
    /** 一次给出地球外观，没写到的恢复默认 */
    base(o = {}, dur = .8) { look({ uGrid: 0, uLight: 0, uBands: 0, uSeason: 0, uDim: 1, ...o }, dur); },
    bandColors(list) { globe.u.uBandCol.value = list.map(color); dirty = true; },
    /** 太阳方向在画面上的角度（度，逆时针），给光线箭头用 */
    screenAngle(dir) { tmp.d.set(...dir); const e = camera.matrixWorld.elements; return Math.atan2(tmp.d.x * e[4] + tmp.d.y * e[5] + tmp.d.z * e[6], tmp.d.x * e[0] + tmp.d.y * e[1] + tmp.d.z * e[2]) / D2R; },
  };
  Object.assign(stage, parts(stage), layers(stage, { aniso, base: () => textures.day, onSync: (f) => { syncs.add(f); return () => syncs.delete(f); } }));
  layout(); requestAnimationFrame(frame);
  return stage;
}

// ---------- 常用立体部件 ----------
function parts(stage) {
  const solid = (c) => new THREE.MeshBasicMaterial({ color: stage.color(c) });
  return {
    /** 地轴。返回 Group，可设 visible */
    axis({ len = 1.42, color = '#ffe3a0', thick = .011, parent } = {}) {
      const g = new THREE.Group();
      const c = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, len * 2, 16), solid(color)); g.add(c);
      for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(thick * 1.9, 16, 12), solid(color)); b.position.y = s * len; g.add(b); }
      return stage.add(g, parent || stage.globe.root);
    },
    /** 绕地轴的弧形箭头，跟着镜头走，指示自转方向（自西向东） */
    spinArrow({ r = 1.22, from = -62, to = 58, color = '#ffc846', width = 9, parent, y = 0, follow = true } = {}) {
      const g = new THREE.Group(), p = [];
      for (let i = 0; i <= 60; i++) { const v = llToVec(0, from + (to - from) * i / 60, r); p.push(v[0], y, v[2]); }
      stage.worldLine(p, { color, width, parent: g, order: 4 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.052, .15, 24), solid(color)), e = llToVec(0, to + 2.5, r), t = llToVec(0, to + 92.5);
      cone.position.set(e[0], y, e[2]); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...t)); g.add(cone);
      stage.add(g, parent || stage.globe.root);
      if (follow) stage.onFrame(() => { g.rotation.y = stage.rig.lon * D2R; });
      return g;
    },
    /** 太阳：表面 + 光晕 */
    sun({ radius = .7 } = {}) {
      const g = new THREE.Group(), u = { uCenter: { value: new THREE.Vector3() }, uTime: { value: 0 } };
      g.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), new THREE.ShaderMaterial({ uniforms: u, vertexShader: airVert, fragmentShader: sunFrag })));
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 7, radius * 7), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'precision highp float; varying vec2 v; void main(){ float r = length(v) * 3.5; float a = exp(-max(r - 1., 0.) * 2.6) * .85 + exp(-max(r - 1., 0.) * .95) * .3; a *= smoothstep(3.5, 2., r); gl_FragColor = vec4(vec3(1., .72, .30) * a, 1.); }',
      }));
      glow.renderOrder = -2; g.add(glow);
      stage.onFrame(() => { g.getWorldPosition(u.uCenter.value); u.uTime.value = performance.now() / 1000; glow.quaternion.copy(stage.camera.quaternion); });
      return stage.add(g);
    },
  };
}
