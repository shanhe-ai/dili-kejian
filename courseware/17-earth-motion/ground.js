// 地面场景：一块广场、一根竿子、太阳一天的路线。X 朝东，Y 朝天，-Z 朝北；镜头从东侧看，左南右北。
import { THREE as T } from '../../shared/globe/stage.js';
import * as G from '../../shared/globe/geo.js';
import * as C from './calc.js';
import { ctx, C_SUN } from './common.js';

function tiles() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); let seed = 5; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const v = 176 + rnd() * 22; g.fillStyle = `rgb(${v | 0},${v * .965 | 0},${v * .9 | 0})`; g.fillRect(i * 32, j * 32, 31, 31); g.fillStyle = 'rgba(70,62,50,.35)'; g.fillRect(i * 32 + 31, j * 32, 1, 32); g.fillRect(i * 32, j * 32 + 31, 32, 1); }
  g.strokeStyle = 'rgba(150,60,40,.75)'; g.lineWidth = 5; g.beginPath(); g.moveTo(512, 40); g.lineTo(512, 984); g.stroke(); g.strokeStyle = 'rgba(60,70,90,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 512); g.lineTo(984, 512); g.stroke();
  for (let r = 1; r < 5; r++) { g.beginPath(); g.arc(512, 512, r * 110, 0, 7); g.stroke(); }
  const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
}
/** 地面。labels：东南西北 */
export function plaza({ R = 1.15, labels = true } = {}) {
  const { stage } = ctx; stage.globe.root.visible = false; stage.base({});
  const m = new T.MeshBasicMaterial({ map: tiles() }), top = stage.add(new T.Mesh(new T.CircleGeometry(R, 96), m)); top.rotation.x = -Math.PI / 2; top.rotation.z = 0;
  const side = stage.add(new T.Mesh(new T.CylinderGeometry(R, R * .97, .07, 96, 1, true), new T.MeshBasicMaterial({ color: stage.color('#6d675c') }))); side.position.y = -.036;
  if (labels) [['东', R + .09, 0], ['西', -R - .09, 0], ['南', 0, R + .09], ['北', 0, -R - .09]].forEach(([text, x, z]) => stage.label({ text, cls: 'strong', at: (v) => v.set(x, 0, z) }));
  const u = { k: { value: 1 } }, sky = stage.add(new T.Mesh(new T.SphereGeometry(60, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 v; void main(){ v = normalize((modelMatrix * vec4(position, 1.)).xyz - cameraPosition); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec3 v; uniform float k; void main(){ float y = normalize(v).y; vec3 c = y > 0. ? mix(vec3(.52, .68, .84), vec3(.12, .29, .55), pow(min(y * 2.6, 1.), .7)) : mix(vec3(.52, .68, .84), vec3(.10, .17, .30), pow(min(-y * 3., 1.), .6)); gl_FragColor = vec4(mix(vec3(.02, .04, .09), c * .86, k), 1.); }' }))); sky.renderOrder = -8; sky.frustumCulled = false;
  const night = stage.sky.visible; stage.sky.visible = false; // 白天的地面，不显示星空
  stage.own({ remove() { stage.sky.visible = night; m.map.dispose(); m.dispose(); sky.geometry.dispose(); sky.material.dispose(); } });
  return { R, shade: (k) => { m.color.setScalar(k); u.k.value = G.clamp((k - .3) / .5, 0, 1); } };
}
/** 可改形状的平面多边形（影子、阳光） */
export function poly(color, opacity, order = 3) {
  const { stage } = ctx, g = new T.BufferGeometry(), m = new T.MeshBasicMaterial({ color: stage.color(color), transparent: true, opacity, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), o = stage.add(new T.Mesh(g, m)); o.renderOrder = order; o.frustumCulled = false;
  o.put = (pts) => { const p = []; for (let i = 1; i < pts.length - 1; i++) p.push(...pts[0], ...pts[i], ...pts[i + 1]); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.visible = pts.length > 2; stage.touch(); };
  return o;
}
/** 竿子、影子、太阳和它一天的路线 */
export function gnomon({ height = .4, dist = 1.0 } = {}) {
  const { stage } = ctx, P = plaza(), o = { lat: 40, dec: 0, hour: 12 }, top = new T.Vector3(0, height, 0);
  const pole = stage.add(new T.Mesh(new T.CylinderGeometry(.013, .013, height, 20), new T.MeshBasicMaterial({ color: stage.color('#f3f7fd') }))); pole.position.y = height / 2;
  const cap = stage.add(new T.Mesh(new T.SphereGeometry(.024, 20, 14), new T.MeshBasicMaterial({ color: stage.color('#ff5f57') }))); cap.position.copy(top);
  const shadow = poly('#0a0f1c', .72), sun = stage.sun({ radius: .065 }), path = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#ffe0a0', width: 5, opacity: .8 }), ray = stage.worldLine([0, 0, 0, 1, 0, 0], { color: C_SUN, width: 6, order: 5 }), arc = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#ff5f57', width: 7, order: 6 });
  const dir = (h) => { const [e, u, n] = C.sunENU(o.lat, o.dec, h); return new T.Vector3(e, u, -n); }, A = new T.Vector3(0, .1, .4);
  const al = stage.label({ text: '', cls: 'strong', color: '#ff9d96', at: (v) => v.copy(A) }), ls = stage.label({ text: '', cls: 'small', color: '#ffe0a0', at: (v) => v.copy(sun.position).add(new T.Vector3(0, .15, 0)) });
  const lsh = stage.label({ text: '影子', cls: 'small', color: '#dfe8f7', at: (v) => { v.copy(o.mid || A); v.y = -.06; } });
  o.draw = () => {
    const pts = []; for (let i = 0; i <= 96; i++) { const d = dir(i / 4).multiplyScalar(dist).add(top); if (d.y >= 0) pts.push(d.toArray()); else if (pts.length && pts[pts.length - 1]) pts.push(null); }
    const runs = [[]]; pts.forEach((p) => { if (p) runs[runs.length - 1].push(p); else runs.push([]); }); if (runs.length > 1 && runs[0].length) { const a = runs.shift(); runs[runs.length - 1].push(...a); } // 极昼时路线是一整圈
    const best = runs.sort((a, b) => b.length - a.length)[0]; path.obj.visible = best.length > 1; if (best.length > 1) path.setPoints([].concat(...best));
    const d = dir(o.hour), up = d.y > .002; sun.position.copy(top).addScaledVector(d, dist); sun.visible = up; P.shade(up ? .5 + .5 * Math.sqrt(d.y) : .3); shadow.visible = ray.obj.visible = arc.obj.visible = up; al.shown = up; lsh.shown = false; ls.set(o.hour === 12 ? '正午的太阳' : (o.about || '') + C.hm(o.hour)).show(up);
    if (!up) { stage.touch(); return; }
    const hl = Math.hypot(d.x, d.z), len = height * hl / d.y, ux = hl > 1e-6 ? -d.x / hl : 0, uz = hl > 1e-6 ? -d.z / hl : 0, L = Math.min(len, P.R * .97), w = .014, tip = [ux * L, .004, uz * L];
    shadow.put(L > .004 ? [[-uz * w, .004, ux * w], [tip[0] - uz * w, .004, tip[2] + ux * w], [tip[0] + uz * w, .004, tip[2] - ux * w], [uz * w, .004, -ux * w]] : []);
    // 太阳高度：光线和地面的夹角，画在影子末端；影子太长、超出地面时画在竿顶，从水平线量起
    const far = len >= P.R * .97, q = far ? top.clone() : new T.Vector3(...tip); ray.setPoints([...q.toArray(), ...sun.position.toArray()]);
    const f = new T.Vector3(-ux, 0, -uz), a1 = Math.atan2(d.y, hl), r = far ? .42 : .26, p = far ? q.toArray() : []; if (hl < 1e-6) f.set(0, 0, 1);
    for (let i = 0; i <= 20; i++) { const a = a1 * i / 20; p.push(q.x + f.x * r * Math.cos(a), q.y + r * Math.sin(a), q.z + f.z * r * Math.cos(a)); } arc.setPoints(p);
    A.set(q.x - f.x * .22, far ? height + .08 : .13, q.z - f.z * .22); al.set(o.text ? o.text(a1 * G.R2D) : `${Math.round(a1 * G.R2D)}°`); o.mid = new T.Vector3(tip[0] / 2, 0, tip[2] / 2); lsh.shown = len > .16; stage.touch();
  };
  return o;
}
/** 一栋楼。w 东西宽，d 南北厚；z 是楼南墙的位置 */
export function block({ w = .9, d = .2, color = '#d9cfc0' } = {}) {
  const { stage } = ctx, c = document.createElement('canvas'), cv = c.getContext('2d'); c.width = 512; c.height = 512; const t = new T.CanvasTexture(c), o = { floors: 0 }; t.anisotropy = 8;
  const face = new T.MeshBasicMaterial({ map: t }), m = (k) => new T.MeshBasicMaterial({ color: stage.color(k) }), box = stage.add(new T.Mesh(new T.BoxGeometry(1, 1, 1), [m('#a89d8e'), m('#a89d8e'), m('#8d8478'), m('#777'), face, m('#7d756a')]));
  o.paint = (n) => { if (n === o.floors) return; o.floors = n; cv.fillStyle = color; cv.fillRect(0, 0, 512, 512); const hh = 512 / n; for (let f = 0; f < n; f++) { cv.fillStyle = 'rgba(90,80,66,.5)'; cv.fillRect(0, f * hh, 512, 2); for (let i = 0; i < 8; i++) { cv.fillStyle = '#5f86a8'; cv.fillRect(14 + i * 62, f * hh + hh * .24, 38, hh * .5); cv.fillStyle = 'rgba(255,255,255,.5)'; cv.fillRect(14 + i * 62, f * hh + hh * .24, 38, Math.max(1, hh * .06)); } } t.needsUpdate = true; };
  o.put = (height, zSouth, floors) => { box.scale.set(w, height, d); box.position.set(0, height / 2, zSouth - d / 2); o.h = height; o.z = zSouth; o.paint(floors); stage.touch(); }; o.box = box; o.w = w; o.d = d; stage.own({ remove() { t.dispose(); } }); return o;
}
