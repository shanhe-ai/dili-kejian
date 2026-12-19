// 等压线图：平面图（SVG）和立体纸图用同一份图形。立体版把 SVG 的图形画到画布上当贴图，所以两种看法完全一致。
import { THREE } from '../../shared/globe/stage.js';
import { ctx, backdrop } from './common.js';
import { MX, MY, contours, bandOf, inPoly, wind, BAND } from './field.js';
import { frontSym, text, line, arrow, INK, RED, BLUE, SOFT } from './section.js';
import { mix } from './core.js';
import { puffTexture, quads, seeded } from './puff.js';

export const CW = 1200, CH = 800;
const X = (x) => (x + MX) * 100, Y = (y) => (MY - y) * 100, P = (p) => [X(p[0]), Y(p[1])];
const path = (pts, close) => `M${pts.map((p) => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('L')}${close ? 'Z' : ''}`;
/** 数值标在哪里：离别的字越远越好；播放时尽量跟着原来的位置走 */
function place(lines, avoid, memo, s) {
  const put = avoid.map((p) => [...p, 1]), out = [];
  for (const l of lines) {
    let n = 0; for (let i = 1; i < l.pts.length; i++) n += Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]); if (n < 2.2) continue;
    const st = Math.max(1, Math.floor(l.pts.length / 36)), old = memo && memo[l.v]; let best = -9, at = null;
    for (let i = 0; i < l.pts.length; i += st) { const p = l.pts[i]; if (Math.abs(p[0]) > MX - .55 || Math.abs(p[1]) > MY - .4) continue; let d = 2.2; for (const q of put) d = Math.min(d, Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.5)); if (old) d -= 1.2 * Math.hypot(p[0] - old[0] - s + old[2], p[1] - old[1]); if (d > best) { best = d; at = p; } }
    if (at && best > (old ? -2 : .55)) { put.push(at); out.push([l.v, at]); if (memo) memo[l.v] = [at[0], at[1], s]; }
  }
  return out;
}
/**
 * 一幅图的图形，1200 × 800。s：系统已经向东移动多远
 * pts：[[名字, x, y]]；trough：画槽线；rain：画雨区；air：写冷暖气团；
 * field：各地的风；arrows：[{ at:[x,y], dir:[x,y], c, t, len }]；sym：画锋的符号；centers：写高、低
 */
export function chartBody(m, { s = 0, pts = [], rain = false, air = false, field = false, arrows = [], sym = true, trough = false, centers = true, memo = null, names = true } = {}) {
  let o = `<rect x="0" y="0" width="${CW}" height="${CH}" fill="#eef4ea"/>`; const W = contours(m), L = s ? W.map((l) => ({ v: l.v, pts: l.pts.map((p) => [p[0] + s, p[1]]) })) : W, C = m.c.filter((c) => Math.abs(c[2]) > 14 || (m.f.length && c[2] > 10)).map((c) => [c[0] + s, c[1], c[2]]).filter((c) => Math.abs(c[0]) < MX - .3 && Math.abs(c[1]) < MY - .2);
  for (const y of [-2.6, 0, 2.6]) o += line(0, Y(y), CW, Y(y), '#c3d0c4', 2, '3 9'); for (const x of [-4, 0, 4]) o += line(X(x), 0, X(x), CH, '#c3d0c4', 2, '3 9');
  if (rain) for (const f of m.f) { // 雨区：斜线
    const b = bandOf(f).map((p) => [p[0] + s, p[1]]); o += `<path d="${path(b, true)}" fill="#b9dcf3"/>`; const lo = Math.max(-MY, Math.min(...b.map((p) => p[1]))), hi = Math.min(MY, Math.max(...b.map((p) => p[1])));
    for (let k = -12; k < 14; k += .30) { let run = null; for (let y = lo; y <= hi + .01; y += .05) { const x = k + y * .6, ins = y < hi && inPoly(b, x, y); if (ins && !run) run = [x, y]; if (!ins && run) { const e = [x - .03, y - .05]; if (e[1] - run[1] > .12) o += line(X(run[0]), Y(run[1]), X(e[0]), Y(e[1]), '#3d8fcb', 4); run = null; } } }
  }
  o += L.map((l) => `<path d="${path(l.pts)}" fill="none" stroke="${INK}" stroke-width="${l.v % 20 === 0 ? 5 : 3.5}" stroke-linejoin="round"/>`).join('');
  if (field) for (let y = -3.4; y <= 3.5; y += 1.14) for (let x = -5.4; x <= 5.5; x += 1.2) { const w = wind(m, x, y, s); if (w.k < .7 || pts.some((p) => Math.hypot(p[1] - x, p[2] - y) < .7)) continue; const q = 24 + Math.min(w.k, 9) * 4, a = X(x), b = Y(y), [u, v] = w.dir; o += arrow([[a - u * q, b + v * q], [a + u * q, b - v * q]], { c: '#1f78c1', w: 6, head: 24 }); }
  if (trough) for (const f of m.f) { const q = f.pts.map((p) => P([p[0] + s, p[1]]).map((v) => v.toFixed(1)).join(' ')).join('L'), k = f.pts[Math.round(f.pts.length * .72)]; o += `<path d="M${q}" fill="none" stroke="#c96a00" stroke-width="8" stroke-dasharray="26 16"/>` + text(X(k[0] + s) + 30, Y(k[1]) + 10, '槽线', { size: 40, w: 800, c: '#c96a00', anchor: 'start', halo: true }); }
  for (const f of m.f) if (sym) { const q = f.pts.map((p) => P([p[0] + s, p[1]])); o += frontSym(q, f.kind, f.kind === 'warm' ? -f.warm : f.warm, { w: 7, size: 19, gap: 74 }); }
  // “水平气压梯度力”写在箭头旁边：先试风向偏转的另一侧，再试别的位置，避开“高”“低”、地名、别的箭头和图框
  const beside = (a, q) => {
    const [x, y] = P(a.at), [u, v] = a.dir, w = 122, h = 24, n = [-v, -u], list = [];
    const block = [...C.map((c) => [X(c[0]), Y(c[1]), 40, 40, 5]), ...pts.map((p) => [X(p[1]) - 6, Y(p[2]) + 20, 30, 48, 3]), [CW - 52, 60, 34, 46, 3], [95, 774, 85, 24, 3]];
    for (const r of arrows) for (let i = 1; i <= 8; i++) { const l = (r.len || 1.35) * 100 * i / 8; block.push([x + r.dir[0] * l, y - r.dir[1] * l, 12, 12, .6]); }
    const cost = ([cx, cy]) => block.reduce((t, b) => t + (Math.abs(cx - b[0]) < w + b[2] && Math.abs(cy - b[1]) < h + b[3] ? b[4] : 0), 0) + (cx < w + 12 || cx > CW - w - 12 || cy < h + 12 || cy > CH - h - 12 ? 9 : 0);
    for (const far of [1, 1.7]) for (const k of [.5, .1, .9, -.3, 1.2]) for (const z of [1, -1]) { const d = (Math.abs(n[0]) * w + Math.abs(n[1]) * h + 20) * far * z; list.push([x + u * q * k + n[0] * d, y - v * q * k + n[1] * d]); }
    return list.reduce((m, p) => (cost(p) < cost(m) - 1e-6 ? p : m));
  };
  arrows = arrows.map((a) => (a.t && a.beside ? { ...a, xy: beside(a, (a.len || 1.35) * 100) } : a)); const said = arrows.filter((a) => a.xy).flatMap(({ xy: [x, y] }) => [-90, 0, 90].map((d) => [(x + d) / 100 - MX, MY - y / 100]));
  const lab = place(L, [...said, ...C.map((c) => [c[0], c[1]]), ...pts.map((p) => [p[1], p[2]]), ...arrows.map((a) => [a.at[0] + a.dir[0], a.at[1] + a.dir[1]]), ...m.f.flatMap((f) => f.pts.filter((_, i) => i % 5 === 0).map((p) => [p[0] + s, p[1]]))], memo, s);
  if (names) o += lab.map(([v, p]) => text(X(p[0]), Y(p[1]), String(v), { size: 32, w: 600, halo: true })).join('');
  if (centers) C.forEach((c) => { const h = c[2] > 0, k = h ? BLUE : RED, main = m.c.length < 3 || Math.abs(c[2]) > 14; o += text(X(c[0]), Y(c[1]), h ? '高' : '低', { size: main ? 56 : 46, w: 800, c: k, halo: true }); });
  if (air && m.f.length) { const put = (t, x, y, c) => { if (Math.abs(x + s) < MX - .4) o += text(X(x + s), Y(y), t, { size: 40, w: 800, c, halo: true }); }; m.f.forEach((f, i) => { const k = f.pts[Math.round((f.pts.length - 1) * .62)], a = f.pts[0], b = f.pts[f.pts.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * f.warm, ny = (b[0] - a[0]) / l * f.warm, e = BAND[f.kind][1] + .62; put('冷', k[0] - nx * e, k[1] - ny * e, BLUE); if (!i) put('暖', k[0] + nx * 1.15, k[1] + ny * 1.15, RED); }); }
  for (const a of arrows) { const [x, y] = P(a.at), q = (a.len || 1.35) * 100, e = [x + a.dir[0] * q, y - a.dir[1] * q]; o += arrow([[x, y], e], { c: '#ffffff', w: 19, head: 52 }) + arrow([[x, y], e], { c: a.c, w: 10, head: 40 }); if (a.xy) o += text(...a.xy, a.t, { size: 34, w: 700, c: a.c, halo: true }); else if (a.t) { const r = q + 34, tx = Math.min(Math.max(x + a.dir[0] * r + (a.dir[0] < -.2 ? -18 : a.dir[0] > .2 ? 18 : 0), 120), CW - 120); o += text(tx, y - a.dir[1] * r, a.t, { size: 34, w: 700, c: a.c, halo: true, anchor: a.dir[0] < -.3 ? 'end' : a.dir[0] > .3 ? 'start' : 'middle' }); } }
  for (const [n, x, y] of pts) o += `<circle cx="${X(x)}" cy="${Y(y)}" r="14" fill="${INK}" stroke="#fff" stroke-width="5"/>` + text(X(x) - 6, Y(y) + 42, n, { size: 42, w: 800, halo: true });
  return o + `<rect x="0" y="0" width="${CW}" height="${CH}" fill="none" stroke="${INK}" stroke-width="6"/>` + `<path d="M1148 22l15 38-15-9-15 9z" fill="${INK}"/>` + text(1148, 84, '北', { size: 32, w: 700, halo: true }) + text(24, 774, '单位：百帕', { size: 30, w: 600, c: SOFT, anchor: 'start', halo: true });
}
/** 放进 1260 × 912 的平面图纸 */
export const chartFlat = (m, o, title) => `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg" role="img">${text(630, 48, title, { size: 38, w: 700 })}<svg x="42" y="86" width="1176" height="784" viewBox="0 0 ${CW} ${CH}">${chartBody(m, o)}</svg>${text(1218, 893, '虚构的示意图，不对应真实地点', { size: 28, c: SOFT, anchor: 'end' })}</svg>`;

/** 把上面的 SVG 图形画到画布上。只认这里用到的几种图形 */
function paint(g, body, k) {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`, 'image/svg+xml'), A = (e, n, d = 0) => (e.hasAttribute(n) ? +e.getAttribute(n) : d); g.setTransform(k, 0, 0, k, 0, 0); g.setLineDash([]);
  const fs = (e, p) => { const f = e.getAttribute('fill'), s = e.getAttribute('stroke'); if (f && f !== 'none') { g.fillStyle = f; g.fill(p); } else if (!f && e.tagName !== 'line') { g.fillStyle = '#000'; g.fill(p); } if (s && s !== 'none') { g.strokeStyle = s; g.lineWidth = A(e, 'stroke-width', 1); g.lineCap = e.getAttribute('stroke-linecap') || 'butt'; g.lineJoin = e.getAttribute('stroke-linejoin') || 'miter'; g.setLineDash((e.getAttribute('stroke-dasharray') || '').split(/[ ,]+/).filter(Boolean).map(Number)); g.lineDashOffset = A(e, 'stroke-dashoffset'); g.stroke(p); } };
  for (const e of doc.documentElement.children) {
    if (e.tagName === 'path') fs(e, new Path2D(e.getAttribute('d'))); else if (e.tagName === 'rect') { const p = new Path2D(); p.rect(A(e, 'x'), A(e, 'y'), A(e, 'width'), A(e, 'height')); fs(e, p); } else if (e.tagName === 'circle') { const p = new Path2D(); p.arc(A(e, 'cx'), A(e, 'cy'), A(e, 'r'), 0, 7); fs(e, p); } else if (e.tagName === 'line') { const p = new Path2D(); p.moveTo(A(e, 'x1'), A(e, 'y1')); p.lineTo(A(e, 'x2'), A(e, 'y2')); fs(e, p); }
    else if (e.tagName === 'text') { g.font = `${e.getAttribute('font-weight')} ${e.getAttribute('font-size')}px "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif`; g.textAlign = { middle: 'center', end: 'right', start: 'left' }[e.getAttribute('text-anchor')]; g.textBaseline = 'middle'; if (e.hasAttribute('stroke')) { g.strokeStyle = e.getAttribute('stroke'); g.lineWidth = A(e, 'stroke-width'); g.lineJoin = 'round'; g.setLineDash([]); g.strokeText(e.textContent, A(e, 'x'), A(e, 'y')); } g.fillStyle = e.getAttribute('fill'); g.fillText(e.textContent, A(e, 'x'), A(e, 'y')); }
  }
}

const S = 1 / MX;
const GL = `precision highp float; uniform float uT, uS, uOn; varying vec2 q; varying float o, l, id;`;
/** 桌面上的一张天气图，上面可以浮出云和雨。返回 { show(图, 选项), to 云雨(0–1), at(x, y, z, v) } */
export function chartBoard({ lat = 58, fit = 1.40, offY = 0 } = {}) {
  const { stage } = ctx, g = new THREE.Group(), keep = []; backdrop(); Object.assign(stage.rig, { wide: 1.60, latMin: 24, latMax: 89.9, min: .6, max: 3 }); stage.rig.target.set(0, 0, 0);
  const K = 1.4, cv = document.createElement('canvas'); cv.width = CW * K; cv.height = CH * K; const g2 = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const u = { uT: { value: 0 }, uS: { value: 0 }, uOn: { value: 0 }, uPuff: { value: puffTexture() }, uMap: { value: tex } }, mat = (o) => { const m = new THREE.ShaderMaterial({ uniforms: u, ...o }); keep.push(m); return m; };
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.85), mat({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main() { vec2 d = max(abs(v) - vec2(.98, .65), 0.); gl_FragColor = vec4(0., 0., .02, .62 * smoothstep(.22, 0., length(d))); }' })); sh.rotation.x = -Math.PI / 2; sh.position.set(.02, -.07, .05); sh.renderOrder = -5;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.03, .045, 1.3633), mat({ vertexShader: 'varying vec3 n; void main() { n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 n; void main() { gl_FragColor = vec4(vec3(.80, .85, .90) * (.6 + .4 * n.y + .18 * n.z), 1.); }' })); slab.position.y = -.0245;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2, 4 / 3), mat({ vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D uMap; void main() { gl_FragColor = vec4(texture2D(uMap, v).rgb, 1.); }' })); top.rotation.x = -Math.PI / 2; top.renderOrder = 1;
  g.add(sh, slab, top); keep.push(sh.geometry, slab.geometry, top.geometry, tex);
  let sky = []; const clearSky = () => { sky.forEach((m) => { g.remove(m); m.geometry.dispose(); }); sky = []; };
  const cloudMat = mat({ transparent: true, depthWrite: false, depthTest: false, vertexShader: `${GL} attribute vec4 a; attribute vec4 b; void main() { vec3 p = vec3(b.x + uS, b.z, -b.y); q = position.xy; id = floor(a.w * 3.99); l = a.y; o = uOn * smoothstep(6.1, 5.5, abs(p.x)) * smoothstep(4.1, 3.6, abs(p.z)); vec4 c = modelViewMatrix * vec4((p + vec3(.06 * sin(uT * .5 + a.x * 40.), 0., 0.)) * ${S.toFixed(5)}, 1.); c.xy += position.xy * b.w * vec2(1.25, .92) * ${S.toFixed(5)}; gl_Position = projectionMatrix * c; }`, fragmentShader: `${GL} uniform sampler2D uPuff; void main() { if (o < .01) discard; vec4 t = texture2D(uPuff, (q * .5 + .5 + vec2(mod(id, 2.), floor(id / 2.))) * .5); gl_FragColor = vec4(mix(vec3(.50, .56, .66), vec3(1.03), clamp(l * .62 + t.r * .6 - .12, 0., 1.)), t.a * o * .62); }` });
  const rainMat = mat({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, vertexShader: `${GL} attribute vec4 a; attribute vec4 b; void main() { float y = b.z * (1. - fract(a.y + uT * .9)); vec3 p = vec3(b.x + uS, y, -b.y); q = position.xy; id = l = 0.; o = uOn * step(abs(p.x), 5.95) * step(abs(p.z), 3.95); vec4 c = modelViewMatrix * vec4(p * ${S.toFixed(5)}, 1.); c.xy += vec2(position.x * .018, position.y * .24) * ${S.toFixed(5)}; gl_Position = projectionMatrix * c; }`, fragmentShader: `${GL} void main() { if (o < .01) discard; gl_FragColor = vec4(.08, .36, .84, o * smoothstep(0., .4, q.y) * .8); }` });
  /** 云和雨的位置：锋线旁边的雨区里，低压中心附近 */
  const build = (m) => {
    clearSky(); const R = seeded(23), cl = [], rn = []; if (!m) return;
    const spots = m.f.map((f) => { const b = bandOf(f, BAND[f.kind][0] - .12, BAND[f.kind][1]), n = f.pts.length; return () => { const i = Math.min(n - 1, Math.floor(R() * n)), e = R(), p = b[i], z = b[b.length - 1 - i]; return [mix(p[0], z[0], e) + (R() - .5) * .2, mix(p[1], z[1], e) + (R() - .5) * .2, e, f.kind]; }; });
    for (const f of spots) { const N = 130; for (let i = 0; i < N; i++) { const [x, y, e, k] = f(), th = k === 'cold' ? .95 : .55, a = R(); cl.push([x, y, 1.0 + a * th + (k === 'cold' ? 0 : e * .45), mix(.52, .36, e) * (.7 + R() * .6)]); } for (let i = 0; i < 260; i++) { const [x, y, , ] = f(); rn.push([x, y, 1.1, 0]); } }
    for (const c of m.c) if (c[2] < -15) { for (let i = 0; i < (m.f.length ? 24 : 190); i++) { const r = Math.sqrt(R()) * (m.f.length ? .8 : 1.35), t = R() * 6.283; cl.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t), 1.0 + R() * .8 * (1 - r * .4), .5 * (.7 + R() * .6)]); if (i % 2) rn.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t), 1.1, 0]); } }
    cl.sort((a, b) => b[1] - a[1]); for (const [L, M, n, ord] of [[cl, cloudMat, false, 6], [rn, rainMat, true, 5]]) { if (!L.length) continue; const q = quads(L.length, 7, { line: n }); q.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(L.flat()), 4)); const e = new THREE.Mesh(q, M); e.frustumCulled = false; e.renderOrder = ord; g.add(e); sky.push(e); }
  };
  let last = null, when = 0, pend = null, memo = {};
  const draw = (m, o) => { paint(g2, chartBody(m, { ...o, memo }), K); tex.needsUpdate = true; when = performance.now(); stage.touch(); };
  stage.tick((dt) => { u.uT.value += dt; if (pend && performance.now() - when > 65) { const [m, o] = pend; pend = null; draw(m, o); } });
  stage.add(g); stage.home({ lat, lon: -90, roll: 0, fit, offX: 0, offY }, 0);
  stage.own({ remove() { clearSky(); keep.forEach((k) => k.dispose()); } });
  const o = {
    group: g, u, /** 换一幅图或换选项。播放时每秒重画十几次，云雨由显卡平移 */
    show(m, opt = {}) { if (m !== last) { last = m; memo = {}; build(m); } u.uS.value = opt.s || 0; if (performance.now() - when > 65) { pend = null; draw(m, opt); } else pend = [m, opt]; },
    sky(v, dur = 1) { const a = u.uOn.value; stage.tween('sky', dur, (t) => { u.uOn.value = a + (v - a) * t; }); },
    at: (x, y, z = 0, v = new THREE.Vector3()) => v.set(x * S, z * S, -y * S),
    /** 屏幕上的一点对应图上哪里；不在图上返回 null */
    pick(x, y) { const r = stage.rayAt(x, y), t = -r.origin.y / r.direction.y, a = (r.origin.x + r.direction.x * t) / S, b = -(r.origin.z + r.direction.z * t) / S; return t > 0 && Math.abs(a) < MX && Math.abs(b) < MY ? [a, b] : null; },
  };
  return o;
}
