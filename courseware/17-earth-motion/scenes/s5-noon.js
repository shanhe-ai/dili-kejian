import { button, toggle, slider, grid, segmented } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import * as C from '../calc.js';
import * as F from '../flat.js';
import { gnomon, plaza, block, poly } from '../ground.js';
import { ctx, auto, autoId, TERM, C_EQ, C_LAT, C_LON, C_SUN, sunRays, yearControl, plot, panel, rows, formula, liveFlat, corner, MONTHS } from '../common.js';

const E = C.EPS, SUMMER = TERM('summer').day, WINTER = TERM('winter').day, cur = { dec: E, lat: 40, day: SUMMER };
const HT = .17, LATS = [66.5667, 40, E, 0, -E, -40];

// ---------- 正午这条经线上，一排同样高的竿子 ----------
function poles({ dec = E, list = LATS, view, rays = true, shadows = true, len, label = true } = {}) {
  const { stage } = ctx, sun = 115, o = { dec, shadows }; stage.base({ uLight: 1 }); stage.home({ lat: 6, lon: sun - 74, fit: .66, offX: -6, ...view }); stage.axis({ len: 1.18 });
  stage.line({ lon: sun }, { color: '#ffffff', width: 3, opacity: .7 }); stage.onFrame(() => stage.globe.setSunLl(o.dec, sun)); if (rays) sunRays(() => G.llToVec(o.dec, sun), { wide: 1.3, len, label });
  const seg = (c, w, order) => stage.worldLine([0, 0, 0, 0, 1, 0], { parent: stage.globe.root, color: c, width: w, order });
  const items = list.map((lat) => ({ lat, pole: seg('#ffffff', 9, 5), sh: seg('#ff5f57', 12, 4), ray: seg(C_SUN, 4, 4) }));
  list.forEach((lat) => { stage.line({ lat }, { color: lat ? '#cfe0fb' : C_EQ, width: 2.5, opacity: .7 }); stage.label({ text: lat ? C.latText(lat) : '赤道', cls: 'small above', lat, lon: sun - 58, edge: .05 }); });
  o.draw = () => {
    const s = G.llToVec(o.dec, sun); items.forEach((it) => {
      const u = G.llToVec(it.lat, sun), P = u.map((x) => x * (1 + HT)); it.pole.setPoints([...u, ...P]); const up = C.noon(it.lat, o.dec) > .3, B = P[0] * s[0] + P[1] * s[1] + P[2] * s[2], D = B * B - (1 + HT) ** 2 + 1;
      const t = D > 0 ? B - Math.sqrt(D) : 0, on = up && D > 0, e = on ? G.vecToLl(P.map((x, i) => x - s[i] * t)) : { lat: it.lat + Math.sign(it.lat - o.dec) * 26 }, pts = []; // 影子沿正午经线落在球面上
      for (let i = 0; i <= 14; i++) { const la = it.lat + (e.lat - it.lat) * i / 14; pts.push(...G.llToVec(Math.max(-90, Math.min(90, la)), sun, 1.012)); } it.sh.setPoints(pts); it.sh.obj.visible = o.shadows && up && Math.abs(e.lat - it.lat) > .3;
      const q = G.llToVec(e.lat, sun); it.ray.setPoints([...P.map((x, i) => x + s[i] * .2), ...(on ? q : P)]); it.ray.obj.visible = o.shadows && up;
    }); stage.touch();
  };
  o.draw(); return o;
}
const altPts = (dec) => Array.from({ length: 181 }, (_, i) => [Math.max(0, C.noon(i - 90, dec)), i - 90]);
const yearAlt = (lat) => Array.from({ length: 122 }, (_, i) => [1 + i * 3, Math.max(0, C.noon(lat, C.decSmooth(1 + i * 3)))]);
const PLACES = [[0, '赤道', C_EQ], [E, '北回归线', C_SUN], [40, '40°N', C_LAT], [-40, '40°S', C_LON]];
const SIDE = { zero: '没有影子', north: '朝北', south: '朝南', none: '太阳不升起' };
const lenText = (lat, dec) => { const H = C.noon(lat, dec); return H <= 0 ? '无' : Math.abs(lat - dec) < .05 ? '0' : `竿高的 ${(1 / Math.tan(H * G.D2R)).toFixed(2)} 倍`; };

// ---------- 地面上的楼和热水器 ----------
const U = 60; // 1 个单位 = 60 米
const isWinter = (dec) => Math.abs(dec + E) < .05; // 只有冬至日正午的影长才是楼间距的下限
function buildings() {
  const { stage } = ctx, P = plaza({ R: 1.62, labels: false }), o = { lat: 40, dec: -E, floors: 10, gap: 40 }; Object.assign(stage.rig, { latMin: 3, latMax: 80, wide: 1.5, min: .3, max: 1.6 }); stage.home({ lat: 15, lon: -24, fit: .62, offY: 10 });
  const a = block({ color: '#d6cbb9' }), b = block({ color: '#e0d6c6' }), g = poly('#0a0f1c', .62), f = poly('#0a0f1c', .62), ray = stage.worldLine([0, 0, 0, 1, 0, 0], { color: C_SUN, width: 6, order: 5 }), need = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#4fd18b', width: 8, order: 5 });
  [['南', 1.72], ['北', -1.72]].forEach(([text, z]) => stage.label({ text, cls: 'strong', at: (v) => v.set(0, 0, z) })); const A0 = .62; // 前楼北墙的位置
  const lh = stage.label({ text: '', cls: 'strong', color: '#ffe0a0', at: (v) => v.set(...(o.sunAt || [0, 1, 0])) }), hl = stage.label({ text: '', cls: 'small', at: (v) => v.set(a.w / 2, o.floors * 3 / U + .1, A0 - o.gap / U - .1) });
  const lg = stage.label({ text: '', cls: 'strong', at: (v) => v.set(a.w / 2 + .2, 0, A0 - o.gap / U / 2) }), ln = stage.label({ text: '', cls: 'small rightside', color: '#7be0a3', at: (v) => v.set(a.w / 2 + .6, 0, A0 - Math.min(2.1, C.minGap(o.floors * 3, o.lat, o.dec) / U)) }), gap = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#ffffff', width: 5, order: 5 });
  o.draw = () => {
    cur.gap = { h: o.floors * 3, gap: o.gap, H: C.noon(o.lat, o.dec), win: isWinter(o.dec) }; liveFlat(); const hh = o.floors * 3 / U, D = o.gap / U, H = C.noon(o.lat, o.dec), t = Math.tan(H * G.D2R), north = o.lat > o.dec, x = a.w / 2, len = H > 0 ? hh / t : 9; a.put(hh, A0 + a.d, o.floors); b.put(hh, A0 - D, o.floors); P.shade(.55 + .45 * Math.sqrt(Math.max(0, Math.sin(H * G.D2R))));
    const L = north ? Math.min(len, D) : 0, z1 = A0 - L, up = north ? Math.max(0, Math.min(hh, hh - D * t)) : 0; o.blocked = up * U; g.put(L > .002 ? [[-x, .004, A0], [x, .004, A0], [x, .004, z1], [-x, .004, z1]] : []); f.put(up > .002 ? [[-x, .004, A0 - D + .004], [x, .004, A0 - D + .004], [x, up, A0 - D + .004], [-x, up, A0 - D + .004]] : []);
    const d = [0, Math.sin(H * G.D2R), (north ? 1 : -1) * Math.cos(H * G.D2R)], z2 = A0 - (up > 0 ? D : L), y2 = up > 0 ? up : 0, k = Math.hypot(hh - y2, A0 - z2) + .75; ray.setPoints([x, y2, z2, x, y2 + d[1] * k, z2 + d[2] * k]); o.sunAt = [x, y2 + d[1] * k + .1, z2 + d[2] * k]; lh.set(`正午太阳高度 ${C.dm(H)}`); hl.set(`楼高 ${o.floors * 3} 米`);
    gap.setPoints([x + .06, .006, A0, x + .06, .006, A0 - D]); lg.set(`间距 ${Math.round(o.gap)} 米`); const m = C.minGap(o.floors * 3, o.lat, o.dec) / U, mz = A0 - Math.min(m, 2.1); need.setPoints([x, .006, mz, x + .6, .006, mz]); need.obj.visible = north && m < 2.1; ln.set(north && m < 2.1 ? isWinter(o.dec) ? `楼间距至少 ${Math.ceil(m * U)} 米` : `这一天正午影长 ${Math.round(m * U)} 米` : ''); if (o.sync) o.sync(); stage.touch();
  };
  return o;
}
function heater() {
  const { stage } = ctx, T = stage.THREE, P = plaza({ R: 1.05 }), o = { lat: 40, dec: -E, tilt: 40 }; Object.assign(stage.rig, { latMin: 3, latMax: 80, wide: 1.25, min: .4, max: 1.4 }); stage.home({ lat: 13, lon: -26, fit: .76, offY: 14 });
  const g = stage.add(new T.Group()), c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#c9d3e0'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 14; i++) { const x = 12 + i * 17; const k = q.createLinearGradient(x, 0, x + 13, 0); k.addColorStop(0, '#0b1a44'); k.addColorStop(.45, '#3a5cc0'); k.addColorStop(1, '#0b1a44'); q.fillStyle = k; q.fillRect(x, 20, 13, 222); }
  const tx = new T.CanvasTexture(c); stage.own({ remove() { tx.dispose(); } }); const LEN = .62, mat = (k) => new T.MeshBasicMaterial({ color: stage.color(k) }), plate = new T.Mesh(new T.BoxGeometry(.7, .025, LEN), [mat('#8794a8'), mat('#8794a8'), new T.MeshBasicMaterial({ map: tx }), mat('#556'), mat('#8794a8'), mat('#8794a8')]); plate.position.z = -LEN / 2; g.add(plate); g.position.set(0, .015, .3); // 南缘着地，北端抬起
  const tank = new T.Mesh(new T.CylinderGeometry(.06, .06, .78, 28), mat('#e3e9f1')); tank.rotation.z = Math.PI / 2; tank.position.set(0, .03, -LEN - .03); g.add(tank);
  const legs = [-.3, .3].map((x) => { const l = stage.add(new T.Mesh(new T.CylinderGeometry(.012, .012, 1, 12), mat('#9aa7ba'))); l.position.x = x; return l; }), rays = [0, 1, 2].map(() => stage.worldLine([0, 0, 0, 1, 0, 0], { color: C_SUN, width: 6, order: 5 })), cones = rays.map(() => stage.add(new T.Mesh(new T.ConeGeometry(.025, .075, 18), mat(C_SUN)))), arc = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#ff5f57', width: 6, order: 6 }), norm = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#ffffff', width: 4, dashed: true, dash: [.04, .03], order: 5 });
  const lh = stage.label({ text: '', cls: 'strong', color: '#ffe0a0', at: (v) => v.copy(o.sunAt || v.set(0, 1, 0)) });
  const lab = stage.label({ text: '', cls: 'strong', color: '#ff9d96', at: (v) => { const a = o.tilt / 2 * G.D2R; v.set(.42, .03 + .3 * Math.sin(a), .3 - .34 * Math.cos(a)); } });
  o.draw = () => {
    cur.heat = { H: C.noon(o.lat, o.dec), t: o.tilt }; liveFlat(); const a = o.tilt * G.D2R, H = C.noon(o.lat, o.dec) * G.D2R, s = [0, Math.sin(H), Math.cos(H) * (o.lat >= o.dec ? 1 : -1)], pt = (k) => [0, .03 + LEN * k * Math.sin(a), .3 - LEN * k * Math.cos(a)]; g.rotation.x = a; P.shade(.6 + .4 * Math.sqrt(Math.max(0, s[1])));
    const e = pt(.96); legs.forEach((l) => { l.scale.y = Math.max(.01, e[1]); l.position.y = e[1] / 2; l.position.z = e[2]; });
    rays.forEach((r, i) => { const p = pt(.2 + i * .3); p[1] += .02 * Math.cos(a); p[2] += .02 * Math.sin(a); p[0] = .352; r.setPoints([...p.map((x, j) => x + s[j] * .07), ...p.map((x, j) => x + s[j] * .95)]); const c_ = cones[i]; c_.position.set(...p.map((x, j) => x + s[j] * .04)); c_.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...s.map((x) => -x))); });
    const ph = pt(.8).map((x, j) => x + s[j] * 1.06); ph[0] = .352; o.sunAt = new T.Vector3(...ph); lh.set(`正午太阳高度 ${C.dm(C.noon(o.lat, o.dec))}`); const m = pt(.5); m[0] = .352; norm.setPoints([...m, m[0], m[1] + .5 * Math.cos(a), m[2] + .5 * Math.sin(a)]); const p = []; for (let i = 0; i <= 16; i++) { const b = a * i / 16; p.push(.36, .03 + .22 * Math.sin(b), .3 - .22 * Math.cos(b)); } arc.setPoints(p); lab.set(`倾角 ${Math.round(o.tilt)}°`); if (o.sync) o.sync(); stage.touch();
  };
  return o;
}

// ---------- 平面图 ----------
const { svg, text, line, arrow, INK, RED, SOFT, SUN } = F;
function altFlat() {
  const { dec, lat } = cur, g = 560, px = 560, hh = 190, H = C.noon(lat, dec), a = Math.max(0, H) * G.D2R, k = lat >= dec ? 1 : -1; let s = line(90, g, 1170, g, INK, 4) + text(120, g + 44, '南', { w: 700, size: 36 }) + text(1140, g + 44, '北', { w: 700, size: 36 }); // k：影子朝北为 1
  if (H > 0) {
    const len = hh / Math.tan(a), L = Math.min(len, 480), x = px + k * L, far = Math.min(330, 240 / Math.sin(a)), sx = px - k * Math.cos(a) * far, sy = g - hh - Math.sin(a) * far, bx = len > 480 ? px + k * 480 : x, by = len > 480 ? g - hh + Math.tan(a) * 480 : g; s += L > 2 ? line(px, g, x, g, '#31435c', 13) : ''; s += arrow([[sx, sy], [bx, by]], { c: SUN, w: 5 }) + `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="30" fill="${SUN}"/>`;
    const r = 84, q = len > 480 ? null : [x, g]; if (q) { const p = []; for (let i = 0; i <= 16; i++) { const b = a * i / 16; p.push([q[0] - k * r * Math.cos(b), g - r * Math.sin(b)]); } s += `<path d="${p.map((v, i) => `${i ? 'L' : 'M'}${v[0].toFixed(1)} ${v[1].toFixed(1)}`).join('')}" fill="none" stroke="${RED}" stroke-width="5"/>`; } s += text(len > 480 ? px + k * 300 : x + (L < 60 ? k * 40 : k * 70), L < 60 ? g - 60 : g - 48, `H＝${C.termOf(cur.day) ? C.dm(H) : '约' + Math.round(H) + '°'}`, { size: 36, w: 700, c: RED, halo: true, anchor: k > 0 ? 'start' : 'end' }); if (L > 90) s += text(px + k * L / 2, g + 44, '影子', { size: 32 });
  }
  s += line(px, g, px, g - hh, INK, 9) + text(px, g + 92, '竿', { size: 32 });
  return svg(s + text(630, 730, '正午太阳高度 H ＝ 90° － 当地与直射点的纬度差', { size: 38, w: 700 }) + text(630, 796, '同在一个半球，纬度差相减；分在两个半球，相加', { size: 32 }) + text(630, 856, `图中：${C.latText(lat)}，直射点 ${C.termOf(cur.day) ? C.latText(dec) : '约 ' + C.latText(dec, false)}`, { size: 32, c: SOFT }), '正午太阳高度和竿影');
}
function latFlat() {
  const X = (l) => 630 - l / 90 * 480, Y = (v) => 640 - v / 90 * 460; let s = line(150, 640, 1110, 640, INK, 3); // 横轴为纬度，左南右北
  const x = (l) => 1260 - X(l); for (const v of [30, 60, 90]) s += line(150, Y(v), 1110, Y(v), '#b8c4d3', 2, '6 6') + text(132, Y(v), `${v}°`, { size: 30, anchor: 'end' });
  for (const [l, t] of [[-66.5667, '66°34′S'], [-E, '23°26′S'], [0, '0°'], [E, '23°26′N'], [66.5667, '66°34′N']]) s += line(x(l), 180, x(l), 640, '#b8c4d3', 2, '6 6') + text(x(l), 674, t, { size: 28 });
  [['夏至日', E, '#d8362f'], ['春分日、秋分日', 0, '#2f8f4e'], ['冬至日', -E, '#1f78c1']].forEach(([n, d, c], i) => { const p = []; for (let l = -90; l <= 90; l += 1) { const v = C.noon(l, d); if (v >= 0) p.push([x(l), Y(v)]); } s += `<path d="${p.map((q, j) => `${j ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="6"/>` + line([220, 450, 830][i], 136, [220, 450, 830][i] + 50, 136, c, 7) + text([220, 450, 830][i] + 64, 136, n, { size: 30, w: 700, c, anchor: 'start' }); });
  return svg(s + text(630, 752, '从直射点所在纬线向南、北两侧递减', { size: 38, w: 700 }) + text(630, 816, '夏至日：北回归线及其以北达一年中最大，南半球各地达一年中最小', { size: 32 }) + text(630, 866, '冬至日：南回归线及其以南达一年中最大，北半球各地达一年中最小', { size: 32 }), '正午太阳高度的纬度变化');
}
function yearFlat() {
  const X = (d) => 170 + (d - 1) / 364 * 960, Y = (v) => 690 - v / 90 * 510; let s = '';
  for (let v = 0; v <= 90; v += 30) s += line(170, Y(v), 1130, Y(v), '#b8c4d3', 2, '6 6') + text(150, Y(v), `${v}°`, { size: 30, anchor: 'end' });
  C.TERMS.forEach((t) => { s += line(X(t.day), 180, X(t.day), 690, '#b8c4d3', 2, '6 6') + text(X(t.day), 726, t.name, { size: 32, w: 700 }); });
  [[0, '赤道', RED], [E, '北回归线', '#a86400'], [40, '40°N', '#2f8f4e'], [-40, '40°S', '#1f78c1']].forEach(([l, n, c], i) => { s += `<path d="${yearAlt(l).map((q, j) => `${j ? 'L' : 'M'}${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="6"/>` + line(200 + i * 235, 128, 244 + i * 235, 128, c, 7) + text(256 + i * 235, 128, n, { size: 30, w: 700, c, anchor: 'start' }); });
  return svg(s + line(X(cur.day), 180, X(cur.day), 690, INK, 4) + text(630, 790, '南、北回归线之间，一年两次直射；回归线上一次；其他地方没有直射', { size: 32, w: 700 }) + text(630, 850, '北半球中纬度夏至日最大、冬至日最小，南半球相反', { size: 32, c: SOFT }), '正午太阳高度的季节变化');
}
function gapFlat() {
  const { h: m, gap, H: hd, win } = cur.gap, k = Math.min(6, 760 / gap), g = 600, w = 110, hh = m * k, D = gap * k, H = hd * G.D2R, t = Math.tan(H), x0 = 640 - D / 2 - w, e = x0 + w, up = Math.max(0, hh - D * t), lx = up ? e + D : e + hh / t, ly = g - up, far = Math.min(300 / Math.cos(H), (g - hh - 100) / Math.sin(H)), B = (x) => `<rect x="${x}" y="${g - hh}" width="${w}" height="${hh}" fill="#e6ddcf" stroke="${INK}" stroke-width="3.5"/>`;
  let s = B(x0) + B(e + D) + line(60, g, 1200, g, INK, 4) + line(e, g - 5, Math.min(lx, e + D), g - 5, '#31435c', 12) + (up ? line(e + D + 5, g, e + D + 5, ly, '#31435c', 12) : '') + arrow([[e - far * Math.cos(H), g - hh - far * Math.sin(H)], [lx, ly]], { c: SUN, w: 6 });
  s += arrow([[e + D / 2, g + 46], [e + 6, g + 46]], { w: 3, head: 16 }) + arrow([[e + D / 2, g + 46], [e + D - 6, g + 46]], { w: 3, head: 16 }) + text(e + D / 2, g + 86, `楼间距 ${Math.round(gap)} 米`, { w: 700 }) + text(x0 - 16, g - hh / 2, `楼高 ${m} 米`, { w: 700, anchor: 'end' }) + text(84, g + 46, '南', { w: 700 }) + text(1176, g + 46, '北', { w: 700 });
  return svg(s + text(630, 766, '楼间距 L ＝ 楼高 h ÷ tan H，北半球按冬至日正午算', { size: 36, w: 700 }) + text(630, 832, `图中：正午太阳高度 H＝${C.dm(hd)}，${win ? `楼间距至少 ${Math.ceil(m / t)} 米` : `这一天正午影长 ${Math.round(m / t)} 米`}`, { size: 32, c: SOFT }), '楼间距的计算');
}
function heatFlat() {
  const { H: hd, t: td } = cur.heat, g = 600, x = 480, H = hd * G.D2R, t = td * G.D2R, L = 350, ex = x + L * Math.cos(t), ey = g - L * Math.sin(t), m = [x + L * .5 * Math.cos(t), g - L * .5 * Math.sin(t)]; let s = line(80, g, 1180, g, INK, 4) + line(x, g, ex, ey, '#2b4da8', 14) + line(ex, ey, ex, g, INK, 5);
  for (const k of [.2, .5, .8]) { const p = [x + L * k * Math.cos(t), g - L * k * Math.sin(t)]; s += arrow([[p[0] - 210 * Math.cos(H), p[1] - 210 * Math.sin(H)], [p[0] - 10 * Math.cos(H), p[1] - 10 * Math.sin(H)]], { c: SUN, w: 5 }); }
  const u = [-Math.cos(H), -Math.sin(H)], v = [Math.cos(t), -Math.sin(t)], z = 30; if (Math.abs(td + hd - 90) < .9) s += `<path d="M${m[0] + u[0] * z} ${m[1] + u[1] * z}L${m[0] + (u[0] + v[0]) * z} ${m[1] + (u[1] + v[1]) * z}L${m[0] + v[0] * z} ${m[1] + v[1] * z}" fill="none" stroke="${RED}" stroke-width="4"/>`;
  const arc = []; for (let i = 0; i <= 12; i++) arc.push([x + 92 * Math.cos(t * i / 12), g - 92 * Math.sin(t * i / 12)]); s += `<path d="${arc.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('')}" fill="none" stroke="${RED}" stroke-width="5"/>` + text(x + 20, g + 46, `倾角 α＝${Math.round(td)}°`, { w: 700, c: RED, anchor: 'start' }) + text(104, g + 46, '南', { w: 700 }) + text(1156, g + 46, '北', { w: 700 }) + text(ex + 30, Math.min(ey + 40, g - 34), '集热板', { anchor: 'start', w: 700 });
  return svg(s + text(630, 742, '阳光垂直照到集热板时：倾角 α ＝ 90° － 正午太阳高度 H', { size: 38, w: 700 }) + text(630, 812, `图中：正午太阳高度 H＝${C.dm(hd)}。冬季倾角大，夏季倾角小`, { size: 32, c: SOFT }), '太阳能热水器的倾角');
}

export default {
  title: '正午太阳高度的变化', card: '正午太阳高度<br>的变化', question: '竿影的长短，以及楼间距和集热板倾角',
  leave() { ctx.stage.setInset({}); },
  flat: (p) => [altFlat, altFlat, altFlat, latFlat, yearFlat, yearFlat, gapFlat, heatFlat][p](),
  steps: [
    {
      title: '直射点上没有竿影', text: '<p>同一条经线上立着一排同样高的竿子，都是正午。离直射点越远，太阳越低，影子越长。</p>',
      enter() {
        const { stage, shell } = ctx; Object.assign(cur, { dec: E, lat: 40, day: SUMMER }); const o = poles({ view: { lon: 115 - 66, fit: .74 } }), info = rows([['直射点', C_SUN]]); Object.assign(corner('红色是影子。示意图，竿高已放大', true).style, { right: 'auto', left: '1rem' });
        const put = (d) => { o.dec = d; o.draw(); cur.dec = d; liveFlat(); info.put(Math.abs(d) < .05 ? '赤道' : Math.abs(Math.abs(d) - E) < .05 ? C.latText(d) : C.latText(d, false)); }, seg = segmented([[E, '夏至日'], [0, '春秋分'], [-E, '冬至日']], E, (d) => { stage.tween('wait', 0, () => {}); to(d); });
        const to = (d, then) => { const a = o.dec; cur.day = TERM(d > 1 ? 'summer' : d < -1 ? 'winter' : 'spring').day; seg.put(d); stage.tween('dec', 2, (t) => put(a + (d - a) * t), { done: () => { shell.redrawFlat(); if (then) then(); } }); };
        const run = () => { const id = autoId(), pause = (f) => () => { if (autoId() === id) auto(1.6, f); }; put(E); seg.put(E); pause(() => to(0, pause(() => to(-E))))(); };
        shell.controls(info, seg, button('从夏至日播放到冬至日', run, { kind: 'primary' })); run();
      },
    },
    {
      title: '竿影和正午太阳高度', text: '<p>太阳越高，竿影越短。太阳在正南，影子朝北；太阳在正北，影子朝南。</p>',
      enter() {
        const { stage, shell } = ctx, o = gnomon(); Object.assign(stage.rig, { latMin: 4, latMax: 85, wide: 1.2, min: .35, max: 1.3 }); stage.home({ lat: 15, lon: 24, fit: .64, offY: 17 }); Object.assign(cur, { dec: E, lat: 40, day: SUMMER });
        let run; const noon = () => { stage.tween('day', 0, () => {}); o.hour = 12; }; // 改纬度或日期时停下正在走的一天
        const info = rows([['正午太阳高度', '#ff5f57'], ['正午竿影'], ['影子朝向']]), put = () => { o.dec = y.dec; o.about = C.about(o.lat, y.dec, y.day); Object.assign(cur, { dec: y.dec, lat: o.lat, day: y.day }); const H = C.noon(o.lat, y.dec), sd = C.shadowSide(o.lat, y.dec); info.put(H <= 0 ? '太阳在地平线下' : C.angleText(H, y.day), lenText(o.lat, y.dec), SIDE[sd]); o.text = (a) => (o.hour === 12 ? C.angleText(a, y.day) : `${Math.round(a)}°`); o.draw(); shell.redrawFlat(); };
        const y = yearControl({ day: SUMMER, buttons: false, play: false, onChange: () => { noon(); put(); } });
        const sl = slider({ label: '纬度', min: -90, max: 90, value: 40, ticks: [-66, -23, 0, 23, 66], format: (v) => C.latText(v), onInput: (v) => { o.lat = Math.abs(v) === 66 ? Math.sign(v) * 66.5667 : Math.abs(v) === 23 ? Math.sign(v) * E : v; sl.querySelector('.slider-head b').textContent = C.latText(o.lat); noon(); put(); } });
        shell.controls(info, sl, y.slider, grid(2, button('走一天', run = () => { const L = C.dayLen(o.lat, y.dec), a = 12 - L / 2, b = 12 + L / 2; if (L > .2) stage.tween('day', 6, (t) => { o.hour = a + (b - a) * t; o.draw(); }, { easing: (t) => t, done: () => { o.hour = 12; put(); } }); }), button('回到正午', () => { stage.tween('day', 0, () => {}); o.hour = 12; put(); }))); put(); auto(1.4, run);
      },
    },
    {
      title: '正午太阳高度的算法', text: '<p><b>正午太阳高度＝90°－纬度差</b></p><p>纬度差是当地与直射点相差的纬度。</p>',
      enter() {
        const { stage, shell } = ctx; stage.setInset({ bottom: 10.8 + 29, top: 0 }); const o = gnomon(), card = formula(['直射点', '纬度差', '正午太阳高度', '竿影'], { hi: 2 }); Object.assign(stage.rig, { latMin: 4, latMax: 85, wide: 1.2, min: .35, max: 1.3 }); stage.home({ lat: 14, lon: 24, fit: .66, offY: 17 });
        const s = { lat: 40, k: 'winter' }, dec = () => C.decOf(TERM(s.k).day); o.text = (a) => C.dm(a); o.dec = dec(); o.lat = 40; const keep = () => { Object.assign(cur, { lat: s.lat, dec: dec(), day: TERM(s.k).day }); shell.redrawFlat(); };
        const play = () => { const la = o.lat, d = o.dec, D = dec(); keep(); card.play(C.noonSteps(s.lat, D)); stage.tween('ver', 2, (t) => { o.lat = la + (s.lat - la) * t; o.dec = d + (D - d) * t; o.draw(); }); };
        const sl = slider({ label: '当地纬度', min: -60, max: 60, step: 5, value: 40, ticks: [-60, -30, 0, 30, 60], marks: [[-60, '60°S'], [0, '赤道'], [60, '60°N']], format: (v) => C.latText(v), onInput: (v) => { stage.tween('ver', 0, () => {}); s.lat = o.lat = v; o.dec = dec(); o.draw(); card.put(C.noonSteps(v, dec())); keep(); } });
        shell.controls(sl, segmented([['summer', '夏至日'], ['spring', '春秋分'], ['winter', '冬至日']], 'winter', (k) => { s.k = k; play(); }), button('一步一步算', play, { kind: 'primary' })); o.draw(); play();
      },
    },
    {
      title: '正午太阳高度\n随纬度的变化', text: '<p>同一天，从直射点所在纬线向南、北两侧<b>递减</b>。</p>',
      enter() {
        const { shell } = ctx, o = poles({ len: 1.5, view: { fit: .5, offX: -38 }, list: [66.5667, 40, E, 0, -E, -40] }), pn = panel('正午太阳高度', { right: 3, top: 6, width: 56, height: 76 }), y = yearControl({ day: SUMMER, onChange: () => draw() }), info = rows([['直射点', C_SUN], ['40°N', C_LAT], ['赤道', C_EQ]]);
        const draw = () => { const d = y.dec; o.dec = d; Object.assign(cur, { dec: d, day: y.day }); o.draw(); info.put(C.termOf(y.day) ? C.latText(d) : `约 ${C.latText(d, false)}`, C.angleText(C.noon(40, d), y.day), C.angleText(C.noon(0, d), y.day)); pn.draw(plot({ w: 530, ht: 660, x: { min: 0, max: 90, ticks: [[0, '0°'], [30, '30°'], [60, '60°'], [90, '90°']] }, y: { min: -90, max: 90, ticks: [[90, '90°N'], [66.5667, '66°34′N'], [E, '23°26′N'], [0, '0°', C_EQ], [-E, '23°26′S'], [-66.5667, '66°34′S'], [-90, '90°S']] }, lines: [{ pts: altPts(d), c: C_SUN, w: 7 }], dots: [[90, d], [C.noon(40, d), 40, C_LAT], [C.noon(0, d), 0, C_EQ]], notes: [[90, d, '直射点', C_SUN, -110, 0]], pad: [20, 34, 50, 128] })); shell.redrawFlat(); };
        shell.controls(info, ...y.els); draw();
      },
    },
    {
      title: '赤道上，一年有\n两次太阳最高', text: '<p>春分、秋分太阳直射赤道，正午太阳高度是 90°。</p><p>南、北回归线之间的地方，一年都有两次直射。</p>',
      enter() { const y = seasons([PLACES[0]], SUMMER); ctx.shell.controls(...y.els); y.start(); },
    },
    {
      title: '一年里，各地\n正午太阳高度的变化', text: '<p><b>夏至日</b>：北回归线及其以北达最大，南半球各地达最小。</p><p><b>冬至日</b>：南回归线及其以南达最大，北半球各地达最小。</p>',
      enter() { const y = seasons(PLACES, SUMMER, true); ctx.shell.controls(y.toggles, y.slider, y.play); y.start(); },
    },
    {
      title: '楼间距按\n冬至日正午算', text: '<p>北半球冬至日，正午影子最长。</p><p><b>楼间距＝楼高÷tan 正午太阳高度</b></p>',
      enter() {
        const { stage, shell } = ctx, o = buildings(), w = document.createElement('div'); corner('只考虑正午，建筑标准另有具体规定'); o.sync = () => { w.className = `verdict two ${o.blocked > .05 ? 'warn' : 'ok'}`; w.textContent = o.blocked > .05 ? C.shadeText(o.blocked) : '后楼每层都晒得到太阳'; };
        const to = (d, dur = 1.6) => { const a = o.dec; seg.put(d); stage.tween('dec', dur, (t) => { o.dec = a + (d - a) * t; o.draw(); }); }, seg = segmented([[E, '夏至日'], [0, '春秋分'], [-E, '冬至日']], E, (d) => { stage.tween('wait', 0, () => {}); to(d); });
        shell.controls(w, seg, segmented([[6, '6 层'], [10, '10 层'], [16, '16 层']], 10, (x) => { o.floors = x; o.draw(); }), slider({ label: '楼间距', min: 10, max: 120, step: 1, value: o.gap, format: (x) => `${x} 米`, onInput: (x) => { o.gap = x; o.draw(); } }), slider({ label: '纬度', min: 24, max: 52, step: 1, value: o.lat, ticks: [30, 40, 50], format: (x) => `${x}°N`, onInput: (x) => { o.lat = x; o.draw(); } }));
        o.dec = E; o.draw(); auto(1.8, () => to(-E, 3));
      },
    },
    {
      title: '集热板与阳光垂直\n时，得热最多', text: '<p><b>倾角＝90°－正午太阳高度</b></p>',
      enter() {
        let turn; const { stage, shell } = ctx, o = heater(), w = document.createElement('div'); const angle = () => { const best = C.bestTilt(o.lat, o.dec); return 90 - Math.abs(o.tilt - best); };
        o.sync = () => { const a = angle(); w.className = `verdict ${a > 89.2 ? 'ok' : ''}`; w.textContent = a > 89.2 ? `倾角 ${C.dm(C.bestTilt(o.lat, o.dec))}，阳光垂直照射` : `得热约为垂直时的 ${Math.round(Math.sin(a * G.D2R) * 100)}%`; };
        const sl = slider({ label: '倾角', min: 0, max: 85, step: 1, value: 40, format: (x) => `${Math.round(x)}°`, onInput: (x) => { stage.tween('tilt', 0, () => {}); o.tilt = x; o.draw(); } });
        shell.controls(w, segmented([[E, '夏至日'], [0, '春秋分'], [-E, '冬至日']], -E, (d) => { o.dec = d; o.draw(); }), slider({ label: '纬度', min: 24, max: 52, step: 1, value: 40, ticks: [30, 40, 50], format: (x) => `${x}°N`, onInput: (x) => { o.lat = x; o.draw(); } }), sl, button('转到垂直', turn = () => { const a = o.tilt, b = C.bestTilt(o.lat, o.dec); stage.tween('tilt', 1.2, (t) => { o.tilt = a + (b - a) * t; sl.set(o.tilt); o.draw(); }); }, { kind: 'primary' })); corner('北半球，集热板朝南；只比较正午直射光'); o.draw(); auto(2, turn);
      },
    },
  ],
};

/** 上面是地球和竿子，下面是全年曲线 */
function seasons(list, day, pick = false) {
  const { stage } = ctx; stage.setInset({ bottom: 10.8 + 37, top: 1 }); const o = poles({ label: false, view: { fit: .8, offX: -6 }, list: pick ? [40, E, 0, -40] : [0] }), pn = panel('', { left: 1, right: 3, bottom: 2.4, height: 35 }), on = list.map((c) => !pick || c[0] === 0 || c[0] === 40), y = yearControl({ day, onChange: () => draw() }), pts = list.map((c) => yearAlt(c[0]));
  const draw = () => {
    o.dec = y.dec; Object.assign(cur, { dec: y.dec, day: y.day }); liveFlat(); o.draw(); const show = list.map((c, i) => ({ c, i })).filter((x) => on[x.i]);
    pn.draw(plot({ w: 1230, ht: 330, x: { min: 1, max: 366, ticks: MONTHS }, y: { min: 0, max: 94, ticks: [[0, '0°'], [30, '30°'], [60, '60°'], [90, '90°', '#ffffff']] }, lines: show.map(({ c, i }) => ({ pts: pts[i], c: c[2] })), vline: y.day, dots: show.map(({ c }) => [y.day, C.noon(c[0], y.dec), c[2]]), pad: [18, 236, 50, 82], notes: show.map(({ c }, k) => [366, 92 - (k + .6) * 92 / Math.max(3, show.length), `${c[1]} ${Math.round(C.noon(c[0], y.dec))}°`, c[2], 14, 0, 'start']) }));
  };
  if (pick) y.toggles = grid(2, list.map((c, i) => toggle(c[1], on[i], (v) => { on[i] = v; draw(); }, { color: c[2] })));
  draw(); return y;
}
