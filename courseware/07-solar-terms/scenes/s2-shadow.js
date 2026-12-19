import { h, button, segmented, grid } from '../../../shared/shell/ui.js';
import { THREE } from '../../../shared/globe/stage.js';
import { declination, dayLength, shadowRatio, noonAltitude, D2R } from '../../../shared/globe/geo.js';
import { svg, text, line, INK, SOFT, SUN, RED } from '../../../shared/globe/diagram.js';
import { ctx, S, termSlider } from '../common.js';
import { TERMS, term, nearest, dateAt, posOf, norm } from '../terms.js';
import { enterLand, dress, relight, trees, sunVec, mat, U, LIGHT, NOISE } from '../land.js';

const LAT = 35, PH = 1.6, SLAB = .16, D = 4.3, SX0 = -.5, SX1 = 3.05, SW = .56; // 纬度；竿高；圭面离地高度；太阳画在多远处
const dec = (l) => declination(l), half = (l) => dayLength(LAT, dec(l)) * 7.5, ratio = (l) => shadowRatio(LAT, dec(l));
const RMAX = ratio(270), RMIN = ratio(90);

// ---------- 圭表：立着的石柱叫“表”，平放在南北方向的石板叫“圭” ----------
const TREES = [[-16, -9, 1.1, 0], [-12.5, -14, 1.15, 1, 1], [-5, -17, 1.1, 2], [4, -17.5, 1.2, 0, 1], [-20, -3, 1.2, 1], [-19, -17, 1.4, 2], [-1, -24, 1.4, 1], [-26, -10, 1.5, 0], [9, -25, 1.5, 2], [-11, -27, 1.5, 0, 1]];
let M = null;
function model() {
  const g = new THREE.Group(), u = { uBase: { value: new THREE.Vector2(0, 0) }, uTrees: { value: TREES.slice(0, 5).map((t) => new THREE.Vector3(t[0], t[1], t[2])) }, uMark: { value: null } };
  const SHADOW = /* glsl */`uniform vec3 uTrees[5];
float caster(vec3 p) { // 竿影：按太阳方向算出的长条，离竿越远边缘越虚
  float t = max(uSun.y, .01), k = length(uSun.xz); vec2 d = -uSun.xz / max(k, 1e-4), q = p.xz; float a = dot(q, d), L = max(${(SLAB + PH).toFixed(3)} - p.y, 0.) * k / t, b = abs(dot(q, vec2(-d.y, d.x)));
  float w = mix(.085, .045, abs(d.y)), e = .004 + a * .007; float s = smoothstep(-.06, -.02, a) * smoothstep(L + e, L - e, a) * smoothstep(w + e, w - e, b);
  float tr = 0.; for (int i = 0; i < 5; i++) { vec3 c = vec3(uTrees[i].x, 2.5 * uTrees[i].z, uTrees[i].y) - p; float r = length(cross(c, uSun)); if (dot(c, uSun) > 0.) tr = max(tr, smoothstep(1.75 * uTrees[i].z, .9 * uTrees[i].z, r)); }
  return (1. - .92 * s) * (1. - tr * (.35 + .4 * uLeafAmt)); }`;
  const vs = 'varying vec3 n, p, o; void main(){ o = position; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 72), mat({ uniforms: u, vertexShader: vs, fragmentShader: `precision highp float; varying vec3 n, p, o; uniform vec3 uGrassA, uGrassB; uniform float uLeafAmt;${NOISE}${LIGHT}${SHADOW}
void main() {
  float r = length(p.xz), d = length(p - cameraPosition), a = fbm(p.xz * .5), b = fbm(p.xz * 3.1), e = n2(p.xz * 30.) * exp(-d * .035);
  vec3 c = mix(uGrassA, uGrassB, a * .9 + .15) * (.72 + b * .42 + (e - .4) * .34);
  // 铺石的圆台
  if (r < 4.2) { float ring = floor(r / .52), seg = floor((ring + 1.) * 6.), an = (atan(p.z, p.x) / 6.28318 + .5) * seg + ring * .37, id = h2(vec2(floor(an), ring));
  float gr = min(min(fract(r / .52), 1. - fract(r / .52)) * .52, min(fract(an), 1. - fract(an)) * 6.283 * r / seg);
  vec3 st = mix(vec3(.60, .57, .52), vec3(.74, .71, .65), id) * (.84 + .22 * fbm(p.xz * 7.) + .10 * n2(p.xz * 44.)); st *= mix(.62, 1., smoothstep(.004, .022, gr));
  float in1 = smoothstep(4.16, 4.11, r); c = mix(c, st, in1); }
  float in1 = smoothstep(4.16, 4.11, r); c *= 1. - .38 * smoothstep(.16, .0, abs(r - 4.2)) * (1. - in1);
  c = mix(c, vec3(.93, .95, .98) * (.9 + .12 * b), smoothstep(.30, .62, a * .6 + b * .5 + uSnow * .55 - .22) * uSnow * mix(1., .35, in1));
  float ao = 1. - .45 * smoothstep(.16, .0, max(abs(p.z) - ${(SW/2+.02).toFixed(3)}, max(${SX0.toFixed(2)} - p.x, p.x - ${SX1.toFixed(2)})));
  gl_FragColor = vec4(air(shade(c, vec3(0., 1., 0.), caster(p)) * ao, d), 1.);
}` })); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -15; g.add(ground);
  // 圭面上的刻线
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 320; const x = cv.getContext('2d'), X0 = SX0, X1 = SX1, px = (v) => (v - X0) / (X1 - X0) * 2048; x.fillStyle = '#fff'; x.fillRect(0, 0, 2048, 320); x.strokeStyle = '#4b443c';
  TERMS.forEach((t) => { if (t.i > 9 && t.i < 21) return; const v = px(ratio(t.lambda) * PH), main = t.lambda % 90 === 0; x.lineWidth = main ? 9 : 4; x.beginPath(); x.moveTo(v, main ? 22 : 190); x.lineTo(v, 298); x.stroke(); });
  x.lineWidth = 4; x.strokeRect(px(.14), 20, px(2.94) - px(.14), 280); const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; u.uMark.value = tex;
  const stone = (c, marks) => mat({ uniforms: { ...u, c: { value: new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace) } }, vertexShader: vs, fragmentShader: `precision highp float; varying vec3 n, p, o; uniform vec3 c; uniform sampler2D uMark; uniform float uLeafAmt;${NOISE}${LIGHT}${SHADOW}
void main() { vec3 m = normalize(n); vec3 k = c * (.86 + .18 * fbm(p.xz * 9. + p.y * 7.) + .10 * n2(p.xz * 70. + p.yy * 50.)); float s = 1.; ${marks ? `if (m.y > .5) { s = caster(p); k *= mix(.35, 1., texture2D(uMark, vec2((p.x - ${X0}) / ${X1 - X0}, (p.z + ${SW / 2}) / ${SW})).r); }` : ''}
  gl_FragColor = vec4(air(shade(k, m, s) * mix(.72, 1., smoothstep(0., .1, p.y)), length(p - cameraPosition)), 1.); }` });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, SLAB, SW), stone('#cfc6b4', true)); slab.position.set((X0 + X1) / 2, SLAB / 2, 0); g.add(slab);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(.09, PH + SLAB, .17), stone('#a88a5e')); pole.position.set(-.045, (PH + SLAB) / 2, 0); g.add(pole);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(.28, .1, .36), stone('#8f7850')); foot.position.set(-.16, SLAB + .05, 0); g.add(foot);
  g.add(trees(TREES)); M = { g };
}

const LOWER = { lat: 9, lon: -50, fit: .186, offX: 8, offY: 14.5 };
/** 放进画面。S.lambda 决定日期，api.H 是时角（度，正午为 0） */
const VIEW = { lat: 9, lon: -50, fit: .196, offX: 8, offY: 23 };
function gnomon({ view = VIEW, bottom = 0, refs = true } = {}) {
  const { stage, shell } = ctx, T = THREE; if (!M) model();
  stage.setInset({ bottom: 10.8 + bottom }); stage.own({ remove() { stage.setInset({}); } }); enterLand(); stage.add(M.g);
  Object.assign(stage.rig, { latMin: 5, latMax: 62, min: .16, max: 1.1, wide: 1.2 }); stage.rig.target.set(0, 0, 0); stage.home(view, 0);
  const o = { H: 0, playing: false, marks: [] }, C = new T.Vector3(), P = new T.Vector3(), tip = new T.Vector3();
  const place = (l, H, out) => { const v = sunVec(LAT, dec(l), H), a = Math.asin(v[1]) / D2R; C.set(0, (SLAB + PH) * Math.tanh(Math.max(a, 0) / 15), 0); return out.set(v[0], v[1], v[2]).multiplyScalar(D).add(C); };
  const arc = (l) => { const a = half(l), p = [], v = new T.Vector3(); for (let i = 0; i <= 72; i++) { place(l, -a + 2 * a * i / 72, v); p.push(v.x, v.y, v.z); } return p; };
  o.arc = (l, opt) => stage.worldLine(arc(l), opt);
  if (refs) for (const [l, c, n] of [[90, '#ff8a4d', '夏至'], [0, '#ffffff', '春分、秋分'], [270, '#4aa3ff', '冬至']]) { o.arc(l, { color: c, width: 4, opacity: .85 }); stage.label({ text: n, cls: 'arcname', color: c, at: (v) => { place(l, 0, v); v.y += l === 90 ? .42 : .06; v.x -= l === 90 ? .1 : .55; } }); }
  const cur = stage.worldLine(arc(S.lambda), { color: '#ffc846', width: 8 }), ray = stage.worldLine([0, 0, 0, 1, 1, 1], { color: '#ffc846', width: 4, dashed: true, dash: [.12, .08] });
  const sun = stage.sun({ radius: .26 });
  for (const [t, x] of [['南', -3.6], ['北', 3.75]]) stage.label({ text: t, cls: 'dirn', at: (v) => v.set(x, .02, 0) });
  o.tipLabel = stage.label({ text: '正午的影子', cls: 'tag up', color: '#ffc846', textColor: '#231a02', at: (v) => v.set(tip.x, SLAB, 0), shown: true });
  const mk = (l, n, c) => stage.label({ text: n, cls: 'slabname', color: c, at: (v) => v.set(ratio(l) * PH - (l === 90 ? .16 : 0), .0, .46) });
  if (refs && !bottom) { mk(90, '夏至', '#ff9c66'); mk(0, '春秋分', '#fff'); mk(270, '冬至', '#7dbdff'); }
  let k = null;
  stage.onFrame(() => {
    const l = S.lambda, v = sunVec(LAT, dec(l), o.H), a = Math.asin(v[1]) / D2R, up = a > 0;
    U.uSun.value.set(...v); U.uAlt.value = a; dress(posOf(l), { snow: .75 }); relight(); if (o.clear !== false) U.uCover.value = Math.min(U.uCover.value, .34);
    place(l, o.H, P); sun.position.copy(P); sun.visible = a > -2.5;
    const L = (PH) / Math.tan(Math.max(a, .5) * D2R), kx = Math.hypot(v[0], v[2]) || 1; tip.set(-v[0] / kx * L, SLAB, -v[2] / kx * L);
    const noon = Math.abs(o.H) < 1; ray.obj.visible = up && a > 6; if (ray.obj.visible) ray.setPoints([P.x, P.y, P.z, 0, SLAB + PH, 0, tip.x, Math.abs(tip.z) < SW / 2 && tip.x < SX1 ? SLAB : .01, tip.z]);
    o.tipLabel.show(noon && o.tipOn !== false); if (k !== l) { k = l; cur.setPoints(arc(l)); if (o.onMove) o.onMove(l); }
    if (o.onHour) o.onHour(o.H, a);
  });
  stage.grab({ // 拖着太阳走一天
    reach: 9, xy: () => (sun.visible && o.dayDrag ? stage.project(P.clone()) : null), start: () => o.stop(),
    move(x) { let best = 0, bd = 1e9; const a = half(S.lambda), v = new T.Vector3(); for (let H = -a; H <= a; H += 1) { const q = stage.project(place(S.lambda, H, v)), d = Math.abs(q.x - x); if (d < bd) { bd = d; best = H; } } o.H = best; stage.touch(); },
  });
  o.stop = () => { stage.tween('go', 0, () => {}); stage.tween('day', 0, () => {}); };
  o.go = (l, dur = 1.6, opt = {}) => { o.stop(); const a = S.lambda, d = norm(l - a); o.H = 0; stage.tween('go', d < .01 ? 0 : dur, (t) => { S.lambda = norm(a + d * t); }, opt); };
  o.run = (deg, dur, done) => { o.stop(); o.H = 0; const a = S.lambda; stage.tween('go', dur, (t) => { S.lambda = norm(a + deg * t); }, { easing: (t) => t, done }); };
  /** 播放一天：从日出前到日落后，再回到正午 */
  o.day = (dur = 9, done) => { o.stop(); const a = half(S.lambda) + 7; stage.tween('day', dur, (t) => { o.H = -a + 2 * a * t; }, { easing: (t) => t, done: () => { if (done) done(); } }); };
  stage.overlay(h('div.tag-note', { style: { right: '3rem', top: '2.4rem' } }, '北纬 35°；太阳的远近未按真实比例')); void shell;
  return o;
}

// ---------- 下方的卡片 ----------
const hours = (l) => Math.round(dayLength(LAT, dec(l)));
const dayWord = (l) => { const n = dayLength(LAT, dec(l)); return nearest(l, 1.2).on && nearest(l).term.name === '夏至' ? '白昼最长' : nearest(l, 1.2).on && nearest(l).term.name === '冬至' ? '白昼最短' : Math.abs(n - 12) < .12 ? '昼夜等长' : n > 12 ? '昼长夜短' : '昼短夜长'; };
const shWord = (l) => { const n = nearest(l, 1.2); return n.on && n.term.name === '夏至' ? '最短' : n.on && n.term.name === '冬至' ? '最长' : norm(l - 90) < 180 ? '越来越长' : '越来越短'; };
const dayBar = (l) => { const n = dayLength(LAT, dec(l)), w = 388 * n / 24, x = 6 + (388 - w) / 2; return `<svg viewBox="0 0 400 104"><defs><clipPath id="db"><rect x="6" y="4" width="388" height="52" rx="14"/></clipPath></defs><g clip-path="url(#db)"><rect x="6" y="4" width="388" height="52" fill="#0a1226"/><rect x="${x.toFixed(1)}" y="4" width="${w.toFixed(1)}" height="52" fill="#ffd978"/></g><text x="200" y="31" font-size="30" font-weight="700" fill="#2a1e00" text-anchor="middle" dominant-baseline="central">昼</text>${[[6, '0时', 'start'], [200, '12时', 'middle'], [394, '24时', 'end']].map(([a, t, c]) => `<text x="${a}" y="84" font-size="28" fill="#b9c8df" text-anchor="${c}" dominant-baseline="central">${t}</text>`).join('')}</svg>`; };
const shBar = (l) => { const w = 250 * ratio(l) / RMAX; return `<svg viewBox="0 0 400 104"><path d="M20 70H390" stroke="#5d7397" stroke-width="4"/><path d="M62 62h${w.toFixed(1)}" stroke="#8ea2c6" stroke-width="16"/><path d="M60 70V4" stroke="#e0b873" stroke-width="9"/><path d="M${62 + 250} 52v28M${(62 + 250 * RMIN / RMAX).toFixed(1)} 52v28" stroke="#b9c8df" stroke-width="3"/><text x="${62 + 250}" y="92" font-size="28" fill="#b9c8df" text-anchor="middle" dominant-baseline="central">冬至</text><text x="${62 + 250 * RMIN / RMAX + 6}" y="92" font-size="28" fill="#b9c8df" text-anchor="middle" dominant-baseline="central">夏至</text></svg>`; };
function cards() {
  const mk = (k) => { const v = h('div.v'), p = h('div.pic'); return { v, p, el: h('div.card', null, h('div.k', null, k), v, p) }; }, a = mk('节气'), b = mk('白昼'), c = mk('正午的影子');
  ctx.stage.overlay(h('div.cards.trio', null, a.el, b.el, c.el)); let k = '';
  return (l) => {
    const q = l.toFixed(2); if (q === k) return; k = q; const n = nearest(l, 1.2);
    a.v.textContent = n.on ? n.term.name : `${TERMS[Math.floor(posOf(l))].name}之后`; a.p.innerHTML = `<p>${n.on ? n.term.date : dateAt(l).text}</p>`; a.el.classList.toggle('hit', n.on);
    b.v.innerHTML = `${dayWord(l)}<small>约 ${hours(l)} 小时</small>`; b.p.innerHTML = dayBar(l); c.v.textContent = shWord(l); c.p.innerHTML = shBar(l);
  };
}
const CLOCK_NOTE = '图上的钟点以当地太阳升到最高时为 12 时，不是北京时间';
// ---------- 一年的昼夜和影子 ----------
export function yearStrip({ picked = [], w = 1260, hh = 912, title = true } = {}) {
  const L = 118, W = (w - L - 24) / 24, T0 = title ? 92 : 34, HD = 380, B0 = T0 + HD + 150, HS = hh - B0 - 92, bw = W * .74, y = (t) => T0 + HD * t / 24; let s = `<rect width="${w}" height="${hh}" fill="#f5f8fb"/>` + (title ? text(w / 2, 40, '北纬 35° 各节气的昼夜长短和正午影子', { size: 36, w: 700 }) : '');
  for (const t of [0, 6, 12, 18, 24]) s += line(L - 8, y(t), w - 18, y(t), '#d3dce6', 2) + text(L - 18, y(t), `${t}时`, { size: 28, c: SOFT, anchor: 'end' });
  TERMS.forEach((t) => {
    const x = L + W * t.i + (W - bw) / 2, n = dayLength(LAT, dec(t.lambda)), on = picked.includes(t.i), c = x + bw / 2;
    if (on) s += `<rect x="${(L + W * t.i).toFixed(1)}" y="${T0 - 14}" width="${W.toFixed(1)}" height="${hh - T0 + 2}" rx="8" fill="#ffdf9a"/>`;
    s += `<rect x="${x.toFixed(1)}" y="${T0}" width="${bw.toFixed(1)}" height="${HD}" fill="#33435c"/><rect x="${x.toFixed(1)}" y="${y(12 - n / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${(HD * n / 24).toFixed(1)}" fill="#ffd05e"/>`;
    [...t.name].forEach((k, i) => { s += text(c, T0 + HD + 32 + i * 34, k, { size: 32, w: t.lambda % 90 ? 600 : 700, c: t.lambda % 90 ? INK : RED }); });
    const H = HS * ratio(t.lambda) / RMAX; s += `<rect x="${(c - bw * .3).toFixed(1)}" y="${B0}" width="${(bw * .6).toFixed(1)}" height="${H.toFixed(1)}" fill="#56677f"/>`;
  });
  s += line(L - 8, B0, w - 18, B0, INK, 4) + text(L - 18, B0 + 24, '影子', { size: 28, anchor: 'end', w: 700 }) + text(L - 18, B0 + 58, '长短', { size: 28, anchor: 'end', w: 700 }) + text(L - 14, y(9), '白昼', { size: 28, anchor: 'end', w: 700, c: '#b87900' }) + text(L - 14, y(3), '黑夜', { size: 28, anchor: 'end', w: 700, c: '#33435c' });
  s += text(w / 2, hh - 30, CLOCK_NOTE, { size: 28, c: SOFT });
  return `<svg viewBox="0 0 ${w} ${hh}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
/** 点一根柱子，看这个节气的昼长和影子 */
function strip() {
  const { stage, shell } = ctx; stage.globe.root.visible = false; stage.rig.drag = false;
  shell.app.classList.add('no-view'); stage.own({ remove() { shell.app.classList.remove('no-view'); stage.globe.root.visible = true; } });
  const box = stage.overlay(h('div.chart-fill.strip')), card = h('div.side-card');
  const pick = (...list) => {
    const t = TERMS[list[0]], l = t.lambda; box.innerHTML = yearStrip({ picked: list }); const p = (a, b) => h('p', null, h('i', null, a), h('span', null, b));
    card.replaceChildren(h('div.top', null, h('b', null, list.map((i) => TERMS[i].name).join('、')), list.length > 1 ? null : h('span', null, t.date)), h('div.lore', null, p('白昼', `${dayWord(l)}，约 ${hours(l)} 小时`), p('影子', list.length > 1 ? '两天一样长' : shWord(l))));
  };
  const at = (e) => { const r = box.firstChild.getScreenCTM().inverse(), i = Math.floor((e.clientX * r.a + r.e - 118) / ((1260 - 142) / 24)); if (i >= 0 && i < 24) pick(i); };
  let down = false; box.addEventListener('pointerdown', (e) => { down = true; try { box.setPointerCapture(e.pointerId); } catch { /* 没有也能用 */ } at(e); }); box.addEventListener('pointermove', (e) => { if (down) at(e); }); for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, () => { down = false; });
  const reset = () => pick(term('夏至').i); reset();
  shell.controls(card, grid(2, button('夏至', () => pick(9)), button('冬至', () => pick(21))), button('春分和秋分', () => pick(3, 15))); return shell.on('reset', reset);
}

// ---------- 平面图 ----------
function flat() {
  const gx = 700, gy = 560, H = 230; let s = text(630, 48, '正午的太阳和竿影（北纬 35°）', { size: 38, w: 700 }) + line(70, gy, 1190, gy, INK, 5) + text(90, gy + 36, '南', { w: 700 }) + text(1170, gy + 36, '北', { w: 700 });
  const days = [[90, '夏至', '#d8572a', 130], [0, '春分、秋分', '#b87900', 165], [270, '冬至', '#1f78c1', 215]];
  days.forEach(([l, n, c, sy], i) => {
    const a = noonAltitude(LAT, dec(l)) * D2R, kx = gx - (gy - H - sy) / Math.tan(a), L = H / Math.tan(a);
    s += line(kx, sy, gx + L, gy, c, 4, '14 9') + `<circle cx="${kx.toFixed(1)}" cy="${sy.toFixed(1)}" r="30" fill="${SUN}" stroke="${c}" stroke-width="5"/>` + text(l === 90 ? kx + 46 : kx - 46, sy, n, { size: 34, w: 700, c, anchor: l === 90 ? 'start' : 'end', halo: true });
    const yy = gy + 22 + i * 46; s += line(gx, yy + 8, gx + L, yy + 8, c, 12) + text(gx - 16, yy + 8, n, { size: 30, c, w: 700, anchor: 'end' });
  });
  s += line(gx, gy, gx, gy - H, INK, 12) + text(gx + 26, gy - H + 20, '竿', { w: 700, anchor: 'start' }) + text(gx - 190, gy + 76, '影子长短：', { size: 30, c: SOFT, anchor: 'end' });
  days.forEach(([l, n, c], i) => { const x = 60 + i * 400, w = 340, d = dayLength(LAT, dec(l)), b = w * d / 24; s += `<rect x="${x}" y="770" width="${w}" height="56" fill="#33435c"/><rect x="${(x + (w - b) / 2).toFixed(1)}" y="770" width="${b.toFixed(1)}" height="56" fill="#ffd05e"/>` + text(x + w / 2, 798, '昼', { size: 32, w: 700 }) + text(x + 24, 798, '夜', { size: 28, c: '#fff' }) + text(x + w / 2, 742, n, { size: 32, w: 700, c }) + text(x + w / 2, 856, `白昼约 ${Math.round(d)} 小时`, { size: 30, c: SOFT }); });
  return svg(s);
}

export default {
  title: '节气与昼长、影子', card: '节气与<br>昼长、影子', question: '夏至白昼最长、影子最短，冬至正好相反',
  flat(i) { return i === 4 ? yearStrip() : flat(); },
  steps: [
    {
      title: '正午的影子，\n冬至最长夏至最短', text: '<p>古人立一根竿，量正午的影子，来定节气。这种仪器叫<b>圭表</b>。</p><p>夏至太阳最高，影子最短；冬至太阳最低，影子最长。</p>',
      enter() {
        S.lambda = 0; const { stage, shell } = ctx, o = gnomon(), play = () => { S.lambda = 0; o.go(90, 3, { delay: .8, done: () => stage.tween('go', 1.4, () => {}, { done: () => o.go(270, 7) }) }); };
        shell.controls(grid(2, button('夏至', () => o.go(90)), button('冬至', () => o.go(270)), button('春分', () => o.go(0)), button('秋分', () => o.go(180))), button('播放', play, { icon: 'play', kind: 'primary' })); play(); return shell.on('reset', play);
      },
    },
    {
      title: '拖动节气，看白昼\n和影子怎样变', text: '<p>在同一个地方，一年里正午的太阳越高，影子越短，白昼也越长。</p>',
      enter() {
        S.lambda = 90; const o = gnomon({ bottom: 27, view: LOWER }), c = cards(), s = termSlider(o); o.onMove = (l) => { c(l); s.sync(l); }; c(S.lambda);
        ctx.shell.controls(s, grid(2, button('夏至', () => o.go(90)), button('冬至', () => o.go(270))), button('播放一年', () => o.run(360, 16), { icon: 'play', kind: 'primary' }));
      },
    },
    {
      title: '冬至过后，\n白昼一天比一天长', text: '<p>冬至是转折点。从冬至到夏至，白昼越来越长，影子越来越短；过了夏至再反过来。</p>',
      enter() {
        const { shell } = ctx, o = gnomon({ bottom: 27, view: LOWER }), c = cards(); o.onMove = c; const run = (l) => { o.stop(); S.lambda = l; o.run(180, 11); }, play = () => run(270);
        shell.controls(button('从冬至到夏至', play, { icon: 'play', kind: 'primary' }), button('从夏至到冬至', () => run(90), { icon: 'play' })); play(); c(S.lambda); return shell.on('reset', play);
      },
    },
    {
      title: '比一比：\n三种日子的一天', text: '<p>太阳在天空走过的弧线越长，白昼就越长。</p><p>拖动太阳，看影子怎样转。</p>',
      enter() {
        S.lambda = 90; const o = gnomon({ view: { ...VIEW, lon: -44, lat: 11 } }); o.dayDrag = true; const clock = h('div.hour'); ctx.stage.overlay(clock); ctx.stage.overlay(h('div.clock-note', null, h('div.tag-note', null, CLOCK_NOTE)));
        o.onHour = (H) => { const a = half(S.lambda), t = 12 + H / 15, m = Math.round(t * 60 / 10) * 10, s = H < -a ? '日出前' : H > a ? '日落后' : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; if (clock.textContent !== s) clock.textContent = s; };
        const day = () => o.day(8, () => { o.H = 0; }), seg = segmented([[90, '夏至'], [0, '春秋分'], [270, '冬至']], 90, (l) => { o.stop(); o.go(l, 1.2, { done: day }); });
        ctx.shell.controls(seg, button('播放一天', day, { kind: 'primary', icon: 'play' })); day(); return ctx.shell.on('reset', day);
      },
    },
    { title: '一年里昼夜\n和影子的变化', text: '<p>黄色是白昼，深色是黑夜，灰色是正午影子的长短。在图上点一个节气，或拖着手指看。</p>', enter: strip },
  ],
};
