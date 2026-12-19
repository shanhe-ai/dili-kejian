// 把地球仪的表面剥成 12 瓣、摊平、再拉成长方形的三维画面（只给场景 3 用）。
// 每一瓣宽 30°。a：经线方向的弯曲（1 是球，0 是摊平）；b：赤道方向的弯曲；c：把每条纬线拉到和赤道一样长；d：椭圆形投影（摩尔魏德，面积不变）
import * as THREE from 'three';
import { h } from '../../shared/shell/ui.js';
import { ctx, clamp, lerp, ease } from './common.js';

THREE.ColorManagement.enabled = false;
const R = Math.PI / 180, GORES = 12;
/** 摩尔魏德投影的辅助角 θ：2θ + sin2θ = π·sinφ */
const theta = (p) => { if (Math.abs(p) > 89.99 * R) return Math.sign(p) * Math.PI / 2; let t = p; for (let i = 0; i < 30; i++) { const e = (2 * t + Math.sin(2 * t) - Math.PI * Math.sin(p)) / (2 + 2 * Math.cos(2 * t)); t -= e; if (Math.abs(e) < 1e-7) break; } return t; };
const PLACE = `uniform float uA,uB,uC,uD,uLift; const float PI=3.14159265;
float ss(float x,float k){ return k<1e-3 ? x : sin(k*x)/k; } float cc(float x,float k){ return k<1e-3 ? 0. : (1.-cos(k*x))/k; }
vec3 place(float lon,float lat,float mid,float th,float lift){ float d=lon-mid, cs=cos(lat);
  vec3 ball=vec3(cs*sin(d),sin(lat),cs*cos(d)-1.); float u=d*mix(cs,1.,uC); vec3 flat_=vec3(u,ss(lat,uA),-cc(lat,uA)); vec3 q=mix(flat_,ball,uA*uA*(3.-2.*uA)*step(.0001,uA)); q.z+=lift;
  float t=uB*mid; vec3 o=vec3(ss(mid,uB),0.,-cc(mid,uB)); vec3 p=o+vec3(q.x*cos(t)+q.z*sin(t),q.y,-q.x*sin(t)+q.z*cos(t)); p.z+=uB;
  vec3 el=vec3(2.*sqrt(2.)/PI*lon*cos(th),sqrt(2.)*sin(th),lift); return mix(p,el,uD); }`;
const VERT = `attribute vec4 aP; varying vec2 vP; varying vec3 vW; ${PLACE} void main(){ vP=aP.xy; vec3 p=place(aP.x,aP.y,aP.z,aP.w,uLift); vW=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const FRAG = `uniform sampler2D uMap; uniform float uNet,uLand,uA; varying vec2 vP; varying vec3 vW; const float PI=3.14159265;
void main(){ vec2 uv=vec2(vP.x/(2.*PI)+.5,vP.y/PI+.5); vec3 c=texture2D(uMap,uv).rgb; vec2 g=vP*180./PI, f=abs(fract(g/30.+.5)-.5)*30., w=max(fwidth(g),vec2(1e-4)); w.x=min(w.x,8.); float n=max(1.-smoothstep(.8,2.,f.x/w.x),1.-smoothstep(.8,2.,f.y/w.y)); float eq=1.-smoothstep(1.6,3.,abs(g.y)/w.y);
 vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); c=c*1.12+.02; c=mix(c,vec3(1.),n*uNet*.62); c=mix(c,vec3(1.,.42,.36),eq*uNet);
 if(!gl_FrontFacing){ c=vec3(.97,.93,.84); } float l=mix(1.,.62+.42*max(0.,abs(dot(N,normalize(vec3(-.3,.5,.85))))),uA); gl_FragColor=vec4(c*l,1.); }`;
const DOTF = 'uniform vec3 uCol; uniform float uOp; void main(){ if(!gl_FrontFacing) discard; gl_FragColor=vec4(uCol,uOp); }';

export function createPeel(shell, url) {
  const layer = h('div.layer.layer-canvas.terrain-layer', { style: { display: 'none' } }); shell.canvasLayer.after(layer);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 0); layer.append(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 100), root = new THREE.Group(); scene.add(root);
  const S = { a: 1, b: 1, c: 0, d: 0, yaw: -100, el: 14, net: 1, fit: 1 }, U = { uA: { value: 1 }, uB: { value: 1 }, uC: { value: 0 }, uD: { value: 0 }, uNet: { value: 1 }, uMap: { value: null } };
  const geo = (P, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.Float32BufferAttribute(P, 4)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(P.length / 4 * 3), 3)); g.setIndex(idx); return g; };
  const P = [], I = []; for (let k = 0; k < GORES; k++) { const mid = (-165 + k * 30) * R, n0 = P.length / 4, nx = 8, ny = 72; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const la = (-90 + j * 180 / ny) * R; P.push(mid + (i / nx - .5) * 30 * R, la, mid, theta(la)); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = n0 + j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } }
  const mesh = (g, f, u, o) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uLift: { value: 0 }, ...u }, vertexShader: VERT, fragmentShader: f, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; root.add(m); return m; };
  const skin = mesh(geo(P, I), FRAG, {}, {});
  const temp = [], labels = new Set(); let on = false, dirty = true, tw = null; const size = { w: 1, h: 1, rem: 10 };
  /** 球面上半径 r 度的圆，圆心 (lat, lon)。跨过瓣的边缘也各归各的瓣 */
  function circlePoints(lat, lon, r, n = 48) { const p0 = lat * R, l0 = lon * R, q = r * R, out = [[l0, p0]]; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, p = Math.asin(Math.sin(p0) * Math.cos(q) + Math.cos(p0) * Math.sin(q) * Math.cos(t)), l = l0 + Math.atan2(Math.sin(t) * Math.sin(q) * Math.cos(p0), Math.cos(q) - Math.sin(p0) * Math.sin(p)); out.push([l, p]); } return out; }
  const midOf = (lon) => (Math.floor(((lon + 180) % 360 + 360) % 360 / 30) * 30 - 165) * R;
  function disc(lat, lon, r, color = '#ff5a4f', op = .62) { const mk = (la, lo, rr) => { const mid = midOf(lo), q = circlePoints(la, lo, rr), A = [], B = []; q.forEach(([l, p], i) => { A.push(l, p, mid, theta(p)); if (i > 1) B.push(0, i, i - 1); }); return geo(A, B); }; const m = mesh(mk(lat, lon, r), DOTF, { uLift: { value: .006 }, uCol: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, uOp: { value: op } }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); m.renderOrder = 3; const o = { move(la, lo) { m.geometry.dispose(); m.geometry = mk(la, lo, r); dirty = true; }, show(v) { m.visible = v; dirty = true; }, remove() { root.remove(m); m.geometry.dispose(); m.material.dispose(); dirty = true; } }; temp.push(o); dirty = true; return o; }
  // 与着色器同一套算式，给标注和点选用
  const ss = (x, k) => (k < 1e-3 ? x : Math.sin(k * x) / k), cc = (x, k) => (k < 1e-3 ? 0 : (1 - Math.cos(k * x)) / k);
  function place(lat, lon, out = new THREE.Vector3()) { const l = lon * R, p = lat * R, mid = midOf(lon), d = l - mid, cs = Math.cos(p), e = S.a * S.a * (3 - 2 * S.a), x = lerp(d * lerp(cs, 1, S.c), cs * Math.sin(d), e), y = lerp(ss(p, S.a), Math.sin(p), e), z = lerp(-cc(p, S.a), cs * Math.cos(d) - 1, e), t = S.b * mid, th = theta(p); out.set(ss(mid, S.b) + x * Math.cos(t) + z * Math.sin(t), y, -cc(mid, S.b) - x * Math.sin(t) + z * Math.cos(t) + S.b); return out.lerp(new THREE.Vector3(2 * Math.SQRT2 / Math.PI * l * Math.cos(th), Math.SQRT2 * Math.sin(th), 0), S.d); }
  function camera() {
    const rem = size.rem, x0 = 62 * rem, rw = size.w - x0 - 2 * rem, rh = size.h - 13 * rem, flat = 1 - S.b, wide = lerp(lerp(1.16, 2.3, 1 - S.a), Math.PI * 1.03, flat), tall = lerp(1.16, lerp(1.72, 2.1, S.b), 1 - S.a), k = Math.min(rw / 2 / wide, rh / 2 / tall) * S.fit; // 每单位多少像素
    root.rotation.y = -S.yaw * R * S.b; const el = S.el * R * S.b, dist = size.h / 2 / (Math.tan(10 * R) * k); cam.position.set(0, Math.sin(el) * dist, Math.cos(el) * dist); cam.lookAt(0, 0, 0); cam.aspect = size.w / size.h; cam.near = Math.max(.1, dist - 6); cam.far = dist + 6; cam.setViewOffset(size.w, size.h, size.w / 2 - (x0 + rw / 2), size.h / 2 - (rh / 2 + 1 * rem), size.w, size.h); cam.updateMatrixWorld(true); root.updateMatrixWorld(true); api.k = k;
  }
  const v = new THREE.Vector3(), screen = (lat, lon) => { place(lat, lon, v); root.localToWorld(v); const dep = v.z; v.project(cam); return { x: (v.x + 1) / 2 * size.w, y: (1 - v.y) / 2 * size.h, z: dep }; };
  function frame(now) {
    requestAnimationFrame(frame); if (!on) return; if (tw) { const t = Math.min(1, (now - tw.t0) / tw.dur), e = ease(t); for (const k in tw.to) S[k] = lerp(tw.from[k], tw.to[k], e); dirty = true; if (t >= 1) { const d = tw.done; tw = null; if (d) d(); } }
    if (!dirty) return; dirty = false; U.uA.value = S.a; U.uB.value = S.b; U.uC.value = S.c; U.uD.value = S.d; U.uNet.value = S.net; camera(); renderer.render(scene, cam); if (api.onDraw) api.onDraw();
    for (const L of labels) { const q = screen(L.lat, L.lon), ok = L.shown && (S.b < .5 || q.z > .1); L.el.classList.toggle('hide', !ok); L.el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`; }
  }
  function layout() { size.w = innerWidth; size.h = innerHeight; size.rem = parseFloat(getComputedStyle(document.documentElement).fontSize); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (size.w * size.h)))); renderer.setSize(size.w, size.h, false); dirty = true; }
  shell.on('layout', layout); layout(); requestAnimationFrame(frame); renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault()); renderer.domElement.addEventListener('webglcontextrestored', () => { dirty = true; });
  // 拖动：球状时转动地球仪；api.onPoint 有值时改为报告经纬度
  let id = null, lx = 0, ly = 0; layer.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; layer.setPointerCapture(id); lx = e.clientX; ly = e.clientY; if (api.onPoint) point(e); }); layer.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (api.onPoint) { point(e); return; } S.yaw -= (e.clientX - lx) * .18 * 10 / size.rem; S.el = clamp(S.el + (e.clientY - ly) * .12 * 10 / size.rem, -60, 75); lx = e.clientX; ly = e.clientY; dirty = true; }); const end = (e) => { if (e.pointerId === id) id = null; }; layer.addEventListener('pointerup', end); layer.addEventListener('pointercancel', end);
  const point = (e) => { const c = screen(0, 0), lon = (e.clientX - c.x) / api.k / R, lat = (c.y - e.clientY) / api.k / R; api.onPoint(clamp(lat, -90, 90), clamp(lon, -179.9, 179.9)); };
  const api = {
    S, layer, screen, disc, onPoint: null, onDraw: null, k: 1, get busy() { return on && !!tw; }, show(x) { on = x; layer.style.display = x ? '' : 'none'; if (x) layout(); else labels.forEach((L) => L.el.classList.add('hide')); },
    to(o, sec = 1.6, done) { if (sec <= 0) { tw = null; Object.assign(S, o); dirty = true; if (done) done(); return; } const from = {}; if (o.yaw !== undefined) S.yaw = o.yaw + (((S.yaw - o.yaw) + 540) % 360 + 360) % 360 - 180; for (const k in o) from[k] = S[k]; tw = { t0: performance.now(), dur: sec * 1000, from, to: o, done }; },
    set(o) { tw = null; Object.assign(S, o); dirty = true; },
    label(text, lat, lon, cls = 'tag up', color = '#ff5a4f') { const el = h('div.label', { class: cls }, h('span', null, text)); el.style.setProperty('--c', color); el.style.setProperty('--tc', '#fff'); shell.labelLayer.append(el); const L = { el, lat, lon, shown: true, set(t) { el.firstChild.textContent = t; }, move(a, b) { L.lat = a; L.lon = b; dirty = true; }, show(x) { L.shown = x; dirty = true; }, remove() { el.remove(); labels.delete(L); } }; labels.add(L); temp.push(L); dirty = true; return L; },
    clear() { temp.splice(0).forEach((t) => t.remove()); api.onPoint = api.onDraw = null; dirty = true; },
    load: () => new Promise((ok, bad) => new THREE.TextureLoader().load(url, (t) => { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.wrapS = THREE.ClampToEdgeWrapping; U.uMap.value = t; renderer.initTexture(t); ok(); }, undefined, () => bad(new Error('影像加载失败')))),
  };
  ctx.views.add(api); ctx.cleaners.add(() => api.clear()); return api;
}
