import { button, slider, grid } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import * as C from '../calc.js';
import * as F from '../flat.js';
import { ctx, auto, TERM, C_EQ, C_LAT, C_LON, C_SUN, yearControl, plot, panel, cards, rows, corner, liveFlat, MONTHS } from '../common.js';

let eps = C.EPS, sunDay = 80; // 平面图跟着滑块变
const km = (v) => `${Math.round(v)} 千米`, kmh = (lat) => Math.round(C.linearSpeed(lat));

// ---------- 自转：几个地点在空间里转过的弧 ----------
const SIDE = { lat: 26, lon: 118, fit: .74 };
/** 镜头不动，地球转。turn：已经转过的角度 */
function racers(list) {
  const { stage } = ctx, R = { turn: 0 }, lon0 = 92; let cam = null;
  stage.base({ uLight: 0, uGrid: .22 }); stage.axis({ len: 1.28 }); stage.spinArrow({ r: 1.0, y: -.72, from: -44, to: 40, width: 8 });
  const items = list.map((p) => ({ p, ln: stage.line({ path: [[p.lat, lon0], [p.lat, lon0 + .01]] }, { color: p.c, width: 11, r: 1.008 }), dot: stage.label({ text: p.name, lat: p.lat, lon: lon0, cls: 'dot strong', color: p.c, edge: -.02 }) }));
  const start = stage.line({ lon: lon0 }, { color: '#ffffff', width: 3, dashed: true });
  stage.line({ lon: lon0 }, { color: '#ffffff', width: 5 });
  R.put = (deg) => {
    const d = deg - R.turn; R.turn = deg; if (cam === null) cam = stage.rig.lon; stage.rig.lon -= d; // 地球向东转 = 镜头相对地面向西
    const from = lon0 - deg; start.set({ lon: from });
    items.forEach((o) => { const n = Math.max(1, Math.ceil(deg / 3)); o.ln.set({ path: Array.from({ length: n + 1 }, (_, i) => [o.p.lat, from + deg * i / n]) }); });
    if (R.onTurn) R.onTurn(deg);
  };
  R.set = (i, lat, name) => { const o = items[i]; o.p.lat = lat; o.dot.lat = lat; o.dot.set(name); R.put(R.turn); };
  R.run = (dur = 4, then) => { stage.tween('turn', 0, () => {}); R.put(0); stage.tween('turn', dur, (t) => R.put(60 * t), { done: then }); };
  return R;
}

// ---------- 恒星日与太阳日：从北极上空看，公转的角度夸大 ----------
const TH = 36, RR = 3, S0 = 360, S1 = 360 + TH;
function sidereal() {
  const { stage } = ctx, T = stage.THREE, g = stage.globe, o = { turn: 0 }; corner('示意图，未按真实比例，公转的角度已夸大');
  stage.base({ uLight: 1 }, .4); stage.sun({ radius: .5 }); g.root.scale.setScalar(.5);
  Object.assign(stage.rig, { skyFixed: true, drag: false, min: .3, max: .9, wide: 1.3 }); stage.home({ lat: 89.9, lon: -90, fit: .44 }, 0);
  stage.rig.target.set(1.55, 0, -.75);
  const arc = []; for (let a = -12; a <= 60; a += 2) arc.push(RR * Math.cos(a * G.D2R), 0, -RR * Math.sin(a * G.D2R)); stage.worldLine(arc, { color: '#8fa9d6', width: 4, opacity: .8 });
  const ghost = stage.newGlobe({ segment: 6, atmosphere: false }); ghost.root.scale.setScalar(.5); ghost.root.position.set(RR, 0, 0); ghost.u.uLight.value = 1; ghost.u.uDim.value = .5; ghost.setSunLl(0, 120); ghost.root.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), 60 * G.D2R);
  const mk = (c, w, opt) => stage.worldLine([0, 0, 0, 1, 0, 0], { color: c, width: w, order: 5, ...opt });
  const star = mk('#ffffff', 5, { dashed: true, dash: [.1, .08] }), star0 = mk('#ffffff', 5, { dashed: true, dash: [.1, .08] }), sun = mk(C_SUN, 5), man = mk(C_EQ, 11), man0 = mk(C_EQ, 8, { opacity: .6 }), ang = mk(C_LAT, 7);
  const pos = new T.Vector3(), U = (a, r) => [pos.x + r * Math.cos(a * G.D2R), .56, pos.z - r * Math.sin(a * G.D2R)];
  star0.setPoints([RR - 3.7, .56, 0, RR, .56, 0]); man0.setPoints([RR, .57, 0, RR - .78, .57, 0]);
  stage.label({ text: '遥远的恒星方向', cls: 'small', at: (v) => v.set(pos.x - 1.55, .56, pos.z - .2) });
  stage.label({ text: '某地', cls: 'strong', color: C_EQ, at: (v) => v.set(...U(180 + o.turn, .98)) });
  const la = stage.label({ text: '', cls: 'small', color: C_LAT, shown: false, at: (v) => v.set(...U(180 + TH * .5, 1.5)) });
  o.put = (turn) => {
    o.turn = turn; const a = turn * TH / S1; pos.set(RR * Math.cos(a * G.D2R), 0, -RR * Math.sin(a * G.D2R)); g.root.position.copy(pos);
    g.root.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), (60 + turn) * G.D2R); g.root.updateMatrixWorld(true); g.setSunWorld(pos.clone().multiplyScalar(-1).normalize());
    star.setPoints([pos.x - 2.5, .56, pos.z, pos.x, .56, pos.z]); sun.setPoints([0, .55, 0, pos.x, .55, pos.z]); man.setPoints([pos.x, .57, pos.z, ...U(180 + turn, .78)]);
    const show = a > 4, p = []; if (show) for (let i = 0; i <= 12; i++) p.push(...U(180 + a * i / 12, 1.12)); else p.push(...U(180, 1), ...U(180.1, 1)); ang.setPoints(p); ang.obj.visible = show;
    ghost.root.visible = man0.obj.visible = star0.obj.visible = a > 9; if (o.onTurn) o.onTurn(turn); stage.touch();
  };
  o.play = (from, to, dur, then) => stage.tween('sid', dur, (t) => o.put(from + (to - from) * t), { done: then });
  o.more = la; o.put(0); return o;
}

// ---------- 公转：椭圆画扁 ----------
const A = 3.4, E = .2, HOME = { lat: 30, lon: -90, fit: .3, offX: 5 };
const rOf = (l) => A * (1 - E * E) / (1 + E * Math.cos((l - C.PERI) * G.D2R)), posOf = (l) => G.orbitPosition(l, rOf(l));
function orbit({ day = 45, bottom = 0 } = {}) {
  const { stage } = ctx, T = stage.THREE, g = stage.globe, o = { day, lambda: () => G.sunLongitude(o.day) }; let spin = 2;
  corner('示意图，未按真实比例，椭圆已画扁'); stage.setInset({ bottom: 10.8 + bottom, top: 2 }); stage.base({ uLight: 1 }, .5); g.root.scale.setScalar(.6); stage.sun({ radius: .5 });
  Object.assign(stage.rig, { skyFixed: true, latMin: 8, latMax: 89, min: .18, max: .9, degPerPx: .16, wide: bottom ? 1.75 : 1.36 }); stage.home(HOME);
  const ring = []; for (let i = 0; i <= 180; i++) ring.push(...posOf(i * 2)); stage.worldLine(ring, { color: '#8fa9d6', width: 4, opacity: .8 });
  for (const l0 of [40, 215]) { const p = []; for (let i = 0; i <= 20; i++) p.push(...posOf(l0 - 10 + i)); stage.worldLine(p, { color: C_SUN, width: 9, order: 3 }); const c = stage.add(new T.Mesh(new T.ConeGeometry(.12, .34, 20), new T.MeshBasicMaterial({ color: stage.color(C_SUN) }))), a = new T.Vector3(...posOf(l0 + 11)), b = new T.Vector3(...posOf(l0 + 12)); c.position.copy(a); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); }
  stage.axis({ len: 1.45, thick: .022 }); stage.line({ lat: 0 }, { color: C_EQ, width: 4 });
  const P = C.PERI, dot = (l, name, date, dx) => { const a = posOf(l); stage.worldLine([0, 0, 0, ...a], { color: '#cfe0fb', width: 4, dashed: true, dash: [.14, .1], opacity: .8 }); stage.label({ html: `${name}<br><small class="dt">${date}</small>`, cls: 'strong', at: (v) => v.set(a[0] + dx, -.95, a[2]) }).el.style.textAlign = 'center'; };
  dot(P, '近日点', '1月初', .1); dot(P + 180, '远日点', '7月初', -.1);
  const pos = new T.Vector3(), q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0);
  stage.onFrame(() => { const l = o.lambda(); pos.set(...posOf(l)); g.root.position.copy(pos); g.root.quaternion.setFromAxisAngle(Z, -C.EPS * G.D2R).multiply(q.setFromAxisAngle(Y, spin)); g.root.updateMatrixWorld(true); g.setSunWorld(pos.clone().multiplyScalar(-1).normalize()); });
  stage.tick((dt) => { spin += dt * .5; });
  stage.grab({ reach: 11, xy: () => stage.project(pos.clone()), start: () => o.grab && o.grab(), move(x, y) { const p = new T.Vector3(); if (stage.rayAt(x, y).intersectPlane(new T.Plane(Y, 0), p)) { const d = Math.floor(G.dayOfLongitude(((Math.atan2(-p.z, p.x) * G.R2D - 90) % 360 + 360) % 360)); if (o.drag) o.drag(G.clamp(d, 1, 365)); } } });
  return o;
}

// ---------- 黄赤交角 ----------
function planes() {
  const { stage } = ctx, T = stage.THREE, g = stage.globe, o = { tilt: C.EPS }; let spin = 1.2;
  stage.base({ uLight: 1 }, .5); Object.assign(stage.rig, { latMin: 2, latMax: 60, dragY: true }); stage.home({ lat: 11, lon: -90, fit: .54, offX: -2 });
  const disc = (c, parent) => { const r0 = 1.02, r1 = 1.62, m = stage.add(new T.Mesh(new T.RingGeometry(r0, r1, 96), new T.MeshBasicMaterial({ color: stage.color(c), transparent: true, opacity: .34, side: T.DoubleSide, depthWrite: false })), parent); m.rotation.x = -Math.PI / 2; const p = []; for (let i = 0; i <= 120; i++) p.push(...G.llToVec(0, i * 3, r1)); stage.worldLine(p, { color: c, width: 4, parent: parent || stage.scene }); return m; };
  disc(C_SUN); disc(C_EQ, g.root); stage.axis({ len: 1.34 });
  stage.worldLine([0, -1.5, 0, 0, 1.5, 0], { color: '#ffffff', width: 3, dashed: true, dash: [.07, .06], opacity: .75 });
  const tr = [1, -1].map((k) => stage.line({ lat: k * o.tilt }, { color: '#ffd2b0', width: 4 })), po = [1, -1].map((k) => stage.line({ lat: k * (90 - o.tilt) }, { color: '#b7dcff', width: 4 })); stage.line({ lat: 0 }, { color: C_EQ, width: 5 });
  const arc = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#ffffff', width: 6, order: 6 });
  stage.label({ text: '黄道平面', cls: 'strong', color: C_SUN, at: (v) => v.set(-1.95, .06, 0) });
  stage.label({ text: '赤道平面', cls: 'strong', color: '#ff8a80', at: (v) => { const a = (180 - o.tilt) * G.D2R; v.set(1.95 * Math.cos(a), 1.95 * Math.sin(a) + .06, 0); } });
  const al = stage.label({ text: '', cls: 'strong', at: (v) => { const a = -o.tilt / 2 * G.D2R; v.set(2.08 * Math.cos(a), 2.08 * Math.sin(a) - .02, 0); } });
  const q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0);
  o.put = (t) => {
    o.tilt = t; tr.forEach((l, i) => l.set({ lat: (i ? -1 : 1) * t })); po.forEach((l, i) => l.set({ lat: (i ? -1 : 1) * (90 - t) })); g.u.uBandLim.value.set(t, 90 - t); al.set(t < 1 ? '' : C.dm(t));
    const p = []; for (let i = 0; i <= 20; i++) { const a = -t * i / 20 * G.D2R; p.push(1.72 * Math.cos(a), 1.72 * Math.sin(a), .02); } arc.setPoints(p); arc.obj.visible = t >= 1; if (o.onTilt) o.onTilt(t); stage.touch();
  };
  o.to = (t, dur = 1.4) => { const a = o.tilt; stage.tween('tilt', dur, (k) => o.put(a + (t - a) * k)); };
  stage.onFrame(() => { g.root.quaternion.setFromAxisAngle(Z, -o.tilt * G.D2R).multiply(q.setFromAxisAngle(Y, spin)); g.root.updateMatrixWorld(true); g.setSunWorld(new T.Vector3(1, 0, 0)); });
  stage.tick((dt) => { spin += dt * .22; }); o.put(C.EPS); return o;
}

// ---------- 平面图 ----------
const { svg, text, line, arrow, INK, RED, SOFT, SUN } = F;
function speedFlat() {
  const o = F.orb({ cx: 360, cy: 470, r: 270 }); let s = o.disc() + [30, 60, -30, -60].map((l) => o.parallel(l, { w: 2.5, back: false })).join('') + o.parallel(0, { c: RED, w: 4, back: false }); for (let l = 0; l < 360; l += 30) s += o.meridian(l, { w: 1.4, back: false });
  s += o.rim() + o.axis(1.16);
  for (const l of [60, 30, 0, -30, -60]) { const p = o.at(l, 90), v = C.linearSpeed(l); s += arrow([[p.x + 14, p.y], [p.x + 14 + v / 1670 * 250, p.y]], { c: l ? F.DAYC : RED, w: 7, head: 24 }) + text(930, p.y, `${l ? Math.abs(l) + '°' : '赤道'}　约 ${kmh(l)} 千米/时`, { anchor: 'start', size: 30, w: l ? 500 : 700 }); }
  return svg(s + text(360, 122, '极点：0', { size: 30 }) + text(630, 838, '线速度：从赤道向两极递减　　角速度：除极点外都约为 15°/时', { size: 32, w: 700 }), '地球自转的线速度随纬度变化');
}
function sidFlat() {
  const sx = 210, sy = 640, R = 800, P = (a) => [sx + R * Math.cos(a * G.D2R), sy - R * Math.sin(a * G.D2R)], a0 = 2, a1 = 32, r = 74; let s = `<circle cx="${sx}" cy="${sy}" r="56" fill="${SUN}"/>` + text(sx, sy, '太阳', { c: '#fff', w: 700 });
  const pts = []; for (let a = -6; a <= 44; a++) pts.push(P(a)); s += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  [[a0, '第一天', 0], [a1, '第二天', 1]].forEach(([a, n, k]) => { const [x, y] = P(a), u = [Math.cos((180 + a) * G.D2R), -Math.sin((180 + a) * G.D2R)], v = [Math.cos((180 + a0) * G.D2R), -Math.sin((180 + a0) * G.D2R)]; s += line(sx + 60 * Math.cos(a * G.D2R), sy - 60 * Math.sin(a * G.D2R), x, y, SUN, 4) + line(x, y, x + v[0] * 330, y + v[1] * 330, INK, 3, '10 8') + `<circle cx="${x}" cy="${y}" r="${r}" fill="${F.orb ? '#d8ebf6' : ''}" stroke="${INK}" stroke-width="3.5"/>` + arrow([[x, y], [x + v[0] * r * 1.25, y + v[1] * r * 1.25]], { c: RED, w: 6 }) + (k ? arrow([[x, y], [x + u[0] * r * 1.25, y + u[1] * r * 1.25]], { c: F.DAYC, w: 6 }) : '') + text(x + 98, y + (k ? -40 : 30), n, { anchor: 'start', w: 700 }); if (k) s += text(x + v[0] * 350, y + v[1] * 350 - 30, '恒星方向', { size: 30 }) + F.arcArrow(x, y, 150, 150, 180 + a0, 180 + a1, { c: F.DAYC, w: 5 }) + text(x - 205, y + 66, '约 1°', { size: 30, w: 700, c: '#a86400', halo: true }); });
  return svg(s + text(60, 790, '恒星日：自转 360°，约 23 时 56 分 4 秒，是自转的真正周期', { anchor: 'start', w: 600 }) + text(60, 846, '太阳日：自转约 360°59′，24 小时，是昼夜交替的周期', { anchor: 'start', w: 600 }) + text(1200, 120, '角度已夸大', { anchor: 'end', size: 30, c: SOFT }), '恒星日和太阳日');
}
function orbitFlat() {
  const cx = 630, cy = 430, a = 420, b = 300, fx = cx + 90; let s = `<ellipse cx="${cx}" cy="${cy}" rx="${a}" ry="${b}" fill="none" stroke="${INK}" stroke-width="3.5"/><circle cx="${fx}" cy="${cy}" r="46" fill="${SUN}"/>` + text(fx, cy, '太阳', { c: '#fff', w: 700, size: 30 });
  const pt = (t) => [cx + a * Math.cos(t * G.D2R), cy - b * Math.sin(t * G.D2R)];
  for (const t of [50, 135, 230, 315]) s += arrow(Array.from({ length: 10 }, (_, i) => pt(t - 6 + i * 1.3)), { c: RED, w: 6, head: 26 });
  s += line(cx - a + 34, cy, fx - 50, cy, SOFT, 3, '10 8') + line(fx + 50, cy, cx + a - 34, cy, SOFT, 3, '10 8');
  for (const [x, n, d, v, w, k] of [[cx + a, '近日点', '1月初', '约 1.471 亿千米', '约 30.3 千米/秒', 'start'], [cx - a, '远日点', '7月初', '约 1.521 亿千米', '约 29.3 千米/秒', 'end']]) { const o = F.orb({ cx: x, cy, r: 34, lat: 0, lon: -90, tilt: C.EPS }); s += o.disc() + o.parallel(0, { c: RED, w: 3, back: false }) + o.rim(3) + o.axis(1.5, INK, 3); s += text(x, cy - 92, n, { w: 700, size: 36, halo: true }) + text(x, cy + 86, d, { size: 32, halo: true }); s += text(k === 'start' ? 905 : 355, cy - 34, v, { size: 28, halo: true }) + text(k === 'start' ? 905 : 355, cy + 34, w, { size: 28, halo: true, w: 700 }); }
  return svg(s + text(630, 806, '近日点附近公转较快，远日点附近公转较慢', { w: 700, size: 34 }) + text(630, 862, '方向自西向东；图中椭圆已画扁', { size: 30, c: SOFT }), '地球公转轨道');
}
function tiltFlat() {
  const cx = 600, cy = 460, r = 210, e = eps, o = F.orb({ cx, cy, r, lat: 0, lon: -90, tilt: e }), ux = Math.cos(e * G.D2R), uy = Math.sin(e * G.D2R); let s = line(cx - 470, cy, cx + 470, cy, SUN, 6) + line(cx - 470 * ux, cy - 470 * uy, cx + 470 * ux, cy + 470 * uy, RED, 5) + line(cx, cy - 330, cx, cy + 330, SOFT, 3, '10 8');
  s += o.disc() + [e, -e].map((l) => o.parallel(l, { w: 2.5, dash: '9 7', back: false })).join('') + [90 - e, e - 90].map((l) => o.parallel(l, { w: 2.5, dash: '4 6', back: false })).join('') + line(cx - r, cy, cx + r, cy, SUN, 4) + o.parallel(0, { c: RED, w: 5, back: false }) + o.rim() + o.axis(1.5);
  const p = []; for (let i = 0; i <= 16; i++) { const a = e * i / 16 * G.D2R; p.push([cx + 330 * Math.cos(a), cy + 330 * Math.sin(a)]); } s += `<path d="${p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('')}" fill="none" stroke="${INK}" stroke-width="4"/>`;
  const n = o.at(90, 0, 1.66), m = []; for (let i = 0; i <= 12; i++) { const a = e * i / 12 * G.D2R; m.push([cx + 285 * Math.sin(a), cy - 285 * Math.cos(a)]); }
  s += arrow([[1130, cy], [1080, cy]], { c: SUN, w: 5 });
  return svg(s + text(n.x + 30, n.y, '地轴', { w: 700 }) + text(cx + 356 * Math.cos(e / 2 * G.D2R), cy + 356 * Math.sin(e / 2 * G.D2R) + (e < 4 ? 40 : 0), e < .3 ? '0°' : C.dm(e), { w: 700, size: 38, halo: true, anchor: 'start' }) + text(150, cy + 40, '黄道平面', { w: 700, c: '#a86400' }) + text(cx - 470 * ux + 50, cy - 470 * uy - 44, '赤道平面', { w: 700, c: RED }) + text(1160, cy - 40, '太阳光', { size: 30, c: '#a86400' }) + text(630, 838, '回归线的度数＝黄赤交角　　极圈的度数＝90°－黄赤交角', { w: 700, size: 34 }), '黄赤交角');
}

export default {
  title: '自转和公转的特征', card: '自转和公转<br>的特征', question: '转动的快慢、日地距离、黄赤交角和直射点',
  leave() { ctx.stage.setInset({}); },
  flat: (p) => [speedFlat, speedFlat, sidFlat, orbitFlat, tiltFlat, () => svg(F.subsolarChart({ day: sunDay }) + text(630, 806, '太阳直射点在南、北回归线之间往返，周期是一个回归年', { w: 700, size: 34 }) + text(630, 862, '约 365 日 5 时 48 分 46 秒', { size: 32, c: SOFT }), '太阳直射点的回归运动')][p](),
  steps: [
    {
      title: '角速度相同，\n线速度不同', text: '<p>赤道和 60°N 的两个点，从同一条经线上出发。4 小时里转过的角度相同，走过的路程不同。</p>',
      enter() {
        const { stage, shell } = ctx; stage.home(SIDE); const r = racers([{ lat: 0, name: '赤道', c: C_EQ }, { lat: 60, name: '60°N', c: C_LON }]), p = rows([['经过'], ['都转过', '#ffffff'], ['赤道走过', C_EQ], ['60°N 走过', C_LON]]);
        r.onTurn = (d) => p.put(`${(d / 15).toFixed(1)} 小时`, `${Math.round(d)}°`, km(C.linearSpeed(0) * d / 15), km(C.linearSpeed(60) * d / 15)); r.put(0);
        shell.controls(p, button('转 4 小时', () => r.run(4.5), { kind: 'primary' })); auto(1.2, () => r.run(4.5));
      },
    },
    {
      title: '线速度从赤道\n向两极递减', text: '<p><b>角速度</b>：除极点外都约 15°/时。</p><p><b>线速度</b>：从赤道向两极递减，极点为 0。</p>',
      enter() {
        const { stage, shell } = ctx; stage.home({ ...SIDE, fit: .6, offX: -31 }); stage.rig.wide = 1.15; const r = racers([{ lat: 0, name: '赤道', c: C_EQ }, { lat: 40, name: '40°N', c: C_LAT }]);
        const pn = panel('自转线速度（千米/时）', { right: 3, top: 9, width: 52, height: 66 }), info = rows([['角速度'], ['线速度'], ['转 4 小时走过', C_LAT]]); let lat = 40;
        const pts = Array.from({ length: 46 }, (_, i) => [C.linearSpeed(i * 2), i * 2]);
        const put = (v) => { lat = v; r.set(1, v, v === 90 ? '北极点' : v === 0 ? '赤道' : `${v}°N`); info.put(v === 90 ? '0' : '约 15°/时', v === 90 ? '0' : `约 ${kmh(v)} 千米/时`, km(C.linearSpeed(v) * 4)); pn.draw(plot({ w: 490, ht: 560, x: { min: 0, max: 1800, ticks: [[0, '0'], [837, '837'], [1447, ''], [1670, '1670']] }, y: { min: 0, max: 90, ticks: [[0, '0°'], [30, '30°'], [60, '60°'], [90, '90°']] }, lines: [{ pts, c: C_SUN }], dots: [[C.linearSpeed(v), v, C_LAT]], pad: [26, 40, 52, 70], notes: [[1447, 30, '1447', '#f3f7fd', -52]] })); };
        const sl = slider({ label: '纬度', min: 0, max: 90, step: 1, value: 40, ticks: [0, 30, 60, 90], marks: [[0, '赤道'], [30, '30°N'], [60, '60°N'], [90, '极点']], format: (v) => (v === 90 ? '90°' : `${v}°N`), onInput: put });
        shell.controls(info, sl, button('转 4 小时', () => r.run(3.5), { kind: 'primary' })); put(40); auto(1.2, () => r.run(3));
      },
    },
    {
      title: '自转 360° 是\n一个恒星日', text: '<p>自转的同时还在公转，转满 360° 还没有正对太阳，要再转约 59′ 才到第二天正午。</p><p>正午到正午是一个<b>太阳日</b>，24 小时。</p>',
      enter() {
        const { stage, shell } = ctx, o = sidereal(), p = rows([['某地自转了'], ['经过']]);
        o.onTurn = (t) => p.put(t < S0 + 1 ? `${Math.min(360, Math.round(t))}°` : t < S1 - .1 ? '360° 多一点' : '约 360°59′', t < S0 - .1 ? C.hm(t / 360 * 23.934).replace(':', ' 时 ') + ' 分' : t < S0 + 1 ? '23 时 56 分 4 秒' : t < S1 - .1 ? '再转一会儿' : '24 小时');
        const show = (t) => { stage.tween('sid', 0, () => {}); stage.tween('hold', 0, () => {}); o.more.set(t >= S1 ? '这里又是正午' : '还差这个角度').show(t >= S0); o.put(t); };
        const run = () => { show(0); o.play(0, S0, 6, () => { o.more.set('还差这个角度').show(true); stage.tween('hold', 2.2, () => {}, { done: () => o.play(S0, S1, 2, () => { o.more.set('这里又是正午'); }) }); }); };
        shell.controls(p, grid(2, button('恒星日', () => show(S0)), button('太阳日', () => show(S1))), button('从头播放', run, { kind: 'primary' })); run();
      },
    },
    {
      title: '近日点附近快，\n远日点附近慢', text: '<p>公转轨道是近似正圆的椭圆，日地距离一年里只差约 3%。</p><p>公转一周是 1 <b>恒星年</b>，365 日 6 时 9 分 10 秒。</p><p>春分到秋分约 186 天，秋分到次年春分约 179 天。</p>',
      enter() {
        const { shell } = ctx, o = orbit({ day: 3, bottom: 20 }), set = cards([['日期'], ['日地距离'], ['公转速度']]);
        const y = yearControl({ day: 3, buttons: false, onChange: () => draw() }); o.drag = (d) => { y.stop(); y.put(d); };
        const draw = () => { o.day = y.day + .5; const s = C.orbitState(o.lambda()), c = Math.cos((o.lambda() - C.PERI) * G.D2R), t = C.termOf(y.day); set(0, C.dateText(y.day), t ? t.name : c > .995 ? '近日点附近' : c < -.995 ? '远日点附近' : ''); set(1, `${(s.distance / 100).toFixed(3)} 亿千米`, c > .9 ? '较近' : c < -.9 ? '较远' : ''); set(2, `${s.speed.toFixed(1)} 千米/秒`, c > .9 ? '较快' : c < -.9 ? '较慢' : '平均约 30 千米/秒'); };
        shell.controls(y.slider, grid(2, button('近日点', () => y.go(3, 2)), button('远日点', () => y.go(185, 2))), y.play); draw(); y.start();
      },
    },
    {
      title: '黄赤交角决定\n五带的宽窄', text: '<p>赤道平面和黄道平面的夹角叫<b>黄赤交角</b>，目前约为 23°26′。交角变大，热带和寒带变宽，温带变窄。</p>',
      enter() {
        const { stage, shell } = ctx, o = planes(); stage.look({ uBands: .75 }, .8); const p = rows([['南、北回归线', '#ffd2b0'], ['南、北极圈', '#b7dcff']]);
        const sl = slider({ label: '黄赤交角', min: 0, max: 40, step: .5, value: C.EPS, ticks: [0, C.EPS], format: (v) => (Math.abs(v - C.EPS) < .3 ? '23°26′' : `${Math.round(v)}°`), onInput: (v) => { stage.tween('tilt', 0, () => {}); o.put(Math.abs(v - C.EPS) < .3 ? C.EPS : v); } });
        o.onTilt = (t) => { eps = t; liveFlat(); p.put(t < .3 ? '没有' : C.dm(t), t < .3 ? '没有' : C.dm(90 - t)); sl.set(t); };
        shell.controls(p, sl, grid(3, button('0°', () => o.to(0)), button('现在', () => o.to(C.EPS)), button('35°', () => o.to(35)))); o.put(C.EPS);
        auto(1.6, () => { o.to(35, 2.4); auto(4, () => o.to(C.EPS, 2)); });
      },
    },
    {
      title: '太阳直射点的\n回归运动', text: '<p>直射点在南、北回归线之间往返，周期是一个<b>回归年</b>，约 365 日 5 时 48 分 46 秒。</p>',
      enter() {
        const { stage, shell } = ctx, e = C.EPS; stage.setInset({ bottom: 10.8 + 33, top: 1 }); stage.base({ uLight: 1 }); stage.home({ lat: 0, lon: 60, fit: .88 }); Object.assign(stage.rig, { latMin: -30, latMax: 30 });
        [[e, '北回归线'], [0, '赤道'], [-e, '南回归线']].forEach(([l, n]) => { stage.line({ lat: l }, { color: l ? '#ffd2b0' : C_EQ, width: l ? 4 : 5 }); stage.label({ text: n, cls: 'small leftside', at: (v) => v.set(...G.llToVec(l, stage.rig.lon - 90, 1.02)) }); });
        const sunL = () => stage.rig.lon + 20; stage.axis({ len: 1.2 });
        const y = yearControl({ day: 80, onChange: () => draw() }), info = rows([['直射点', C_SUN], ['移动方向']]), pn = panel('', { left: 1, right: 3, bottom: 2.4, height: 31 });
        stage.label({ text: '太阳直射点', cls: 'dot strong', color: C_SUN, at: (v) => v.set(...G.llToVec(y.dec, sunL(), 1.005)) }); stage.onFrame(() => stage.globe.setSunLl(y.dec, sunL()));
        stage.tick((dt) => { stage.rig.lon -= dt * 6; });
        const pts = Array.from({ length: 74 }, (_, i) => [1 + i * 5, C.decSmooth(1 + i * 5)]);
        const draw = () => {
          sunDay = y.day; liveFlat(); const d = y.dec, t = C.termOf(y.day), north = C.northward(y.day); info.put(t ? C.latText(d) : `约 ${C.latText(d, false)}`, t && t.key === 'summer' ? '到最北，转向南' : t && t.key === 'winter' ? '到最南，转向北' : north ? '向北移' : '向南移');
          pn.draw(plot({ w: 1230, ht: 290, x: { min: 1, max: 366, ticks: MONTHS }, y: { min: -27, max: 27, ticks: [[e, '23°26′N', '#ffd2b0'], [0, '0°', C_EQ], [-e, '23°26′S', '#ffd2b0']] }, lines: [{ pts, c: C_SUN }], dots: [[y.day, d]], pad: [14, 30, 50, 140], notes: [[173, e, '夏至', '#f3f7fd', 0, 34], [356, -e, '冬至', '#f3f7fd', -70, -44], [80, 0, '春分', '#f3f7fd', 50, 24], [266, 0, '秋分', '#f3f7fd', 50, -22]] }));
        };
        shell.controls(info, ...y.els); draw(); y.start();
      },
    },
  ],
};
