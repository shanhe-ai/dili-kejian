// 坎儿井模型：从山麓到绿洲的一块地，正面切开，看得见地下水、竖井和暗渠。
// 地面坡度 1/40、起点埋深 90 米照资料取；竖直方向夸大 10 倍，竖井只画一部分，井和渠的粗细放大了。单位：米。
import { THREE, view, model, stand, bake, Geo, trees, ribbon, dots, fbm, ridge, random, vn } from './kit.js';
import { clamp, lerp, smooth, outlet, KZ } from './calc.js';

const W = 5400, H = 1750, TOP = 135, X0 = 420, FLOOR = -62, EX = 10, HIGH = 14, GAP = 238; // X0 暗渠起点；HIGH 暗渠画多高
export const line = (x) => TOP - x * KZ.ground;
const E0 = line(X0) - KZ.depth, table = (x) => E0 + 17 - (x - X0) * .0213; // 地下水面，坡度和地面相差不大
const shafts = Array.from({ length: 17 }, (_, i) => X0 + 60 + i * GAP), OUT = X0 + outlet(.0015), POND = { x0: 4480, x1: 4760, y0: 1330, y1: 1500 };
const CANAL = 1180;
function ground(x, y) {
  const n = fbm(x / 420, y / 420), oasis = smooth(4150, 4420, x), m = smooth(820, -60, x + 260 * (vn(y / 330, 2) - .5)); let h = line(x) + lerp(3.4, .8, oasis) * (n - .5) + m * (34 + 78 * ridge(x / 900 + 1.7, y / 760 + .4) + 26 * (fbm(x / 170, y / 170) - .5));
  h = lerp(line(x), h, smooth(H - 4, H - 160, y) * .85 + .15 + m * 0);
  for (const s of shafts) if (s < OUT - 120 && Math.abs(x - s) < 90 && y > H - 100) { const r = Math.hypot(x - s, y - H); h += 2.9 * Math.exp(-(((r - 40) / 15) ** 2)); }
  for (let k = 1; k < 4; k++) if (x > 700 && x < 4100) { const yy = H - k * 400 + 90 * (vn(k, 3) - .5), s = Math.round((x - 640 - k * 70) / GAP) * GAP + 640 + k * 70, r = Math.hypot(x - s, y - yy); if (yy > CANAL + 130 || yy < CANAL - 130) h += 2.6 * Math.exp(-(((r - 38) / 15) ** 2)); } // 旁边另外几条坎儿井的土堆
  const px = Math.max(POND.x0 - x, x - POND.x1, 0), py = Math.max(POND.y0 - y, y - POND.y1, 0), d = Math.hypot(px, py); if (d < 80) h = lerp(line((POND.x0 + POND.x1) / 2) - 2.6, Math.max(h, line((POND.x0 + POND.x1) / 2) + 1.4), smooth(2, 34, d)); return h;
}
const PAINT = /* glsl */`
vec3 ground(vec2 p, float h, vec3 n) {
  float a = fbm(p / 300.), b = fbm(p / 40.), g = vn(p / 14.); float base = 135. - p.x * .025, up = h - base; vec3 gobi = mix(vec3(.70, .55, .38), vec3(.85, .71, .50), a * .8 + b * .35 - .1) * (.92 + .16 * g);
  float wash = smoothstep(.58, .66, fbm(vec2(p.x / 900., p.y / 130.) + 3.)); gobi = mix(gobi, vec3(.90, .79, .60), wash * .5); vec3 rock = mix(vec3(.46, .38, .33), vec3(.66, .56, .47), b); vec3 c = mix(gobi, rock, smoothstep(7., 26., up)); c = mix(c, vec3(.95, .97, 1.), smoothstep(50., 62., up + b * 14. - 7.));
  float edge = 4330. + 260. * (fbm(p / 240. + 7.) - .5) + 90. * sin(p.y / 210.); float o = smoothstep(edge - 30., edge + 30., p.x); vec3 gr = mix(vec3(.40, .54, .24), vec3(.58, .66, .34), b); c = mix(c, gr, o); c = mix(c, vec3(.92, .80, .58), smoothstep(1.4, 2.6, up) * (1. - smoothstep(4., 8., up)) * (1. - o) * .7); return c;
}`;

let made = null;
const CW = 2400, PXE = CW / W * EX, CH = Math.round((170 - FLOOR) * PXE), cx = (x) => x / W * CW, cy = (e) => (170 - e) * PXE; // 剖面画布
function strata() {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'), r = random(21), grd = g.createLinearGradient(0, 0, 0, CH); grd.addColorStop(0, '#c99f68'); grd.addColorStop(1, '#94693f'); g.fillStyle = grd; g.fillRect(0, 0, CW, CH);
  const K = [['rgba(120,82,46,.30)', 15], ['rgba(226,190,138,.32)', 33], ['rgba(110,74,42,.28)', 52], ['rgba(214,176,124,.26)', 78], ['rgba(96,64,36,.30)', 104]]; for (const [col, d] of K) { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 80; i++) { const x = i / 80 * W; g.lineTo(cx(x), cy(line(x) - d + 2.2 * Math.sin(x / 350 + d))); } for (let i = 80; i >= 0; i--) { const x = i / 80 * W; g.lineTo(cx(x), cy(line(x) - d - 8 + 2 * Math.sin(x / 270 + d * 2))); } g.fill(); }
  for (let i = 0; i < 3600; i++) { const x = r() * CW, y = r() * CH, s = 1.6 + r() * r() * 7, k = r(); g.fillStyle = k < .4 ? 'rgba(236,212,172,.55)' : k < .75 ? 'rgba(104,74,48,.45)' : 'rgba(172,140,104,.7)'; g.beginPath(); g.ellipse(x, y, s * 1.35, s, r() * .7 - .35, 0, 6.3); g.fill(); }
  // 含水层：地下水面以下
  g.beginPath(); for (let i = 0; i <= 80; i++) { const x = i / 80 * W; g.lineTo(cx(x), cy(table(x))); } g.lineTo(CW, CH); g.lineTo(0, CH); g.closePath(); const w = g.createLinearGradient(0, cy(60), 0, CH); w.addColorStop(0, 'rgba(58,150,205,.62)'); w.addColorStop(1, 'rgba(24,84,140,.78)'); g.fillStyle = w; g.fill();
  g.strokeStyle = '#bfe8ff'; g.lineWidth = 4; g.setLineDash([22, 13]); g.beginPath(); for (let i = 0; i <= 80; i++) { const x = i / 80 * W; g.lineTo(cx(x), cy(table(x))); } g.stroke(); g.setLineDash([]); return c;
}
export function prepareKarez() {
  const M = bake(model({ W, H, nx: 560, ny: 182, exag: EX, base: 30, floor: FLOOR }, ground), PAINT, { w: 2800, shadow: .40, scale: 5 }), r = random(17), back = strata(), face = document.createElement('canvas'); face.width = CW; face.height = CH;
  const tex = new THREE.CanvasTexture(face); tex.anisotropy = 4; const n = 540, p = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const x = i / n * W, e = M.at(x, H); for (const q of [FLOOR, e]) { p.push(...M.to(x, H + 7, q)); uv.push(x / W, (q - (170 - CH / PXE)) / (CH / PXE)); } if (i) { const k = i * 2 - 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(ix); const wall = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); wall.frustumCulled = false; wall.renderOrder = 1;
  // ---------- 绿洲：涝坝、葡萄地、晾房和民居、杨树 ----------
  const g = new Geo(M), mouths = new Geo(M), z = (x, y, o = 0) => M.at(x, y) + o, K = EX, pop = [], bush = []; // 竖直方向夸大了，房子和树的高度按画面大小给
  for (let a = 0; a < 8; a++) for (let b = 0; b < 9; b++) { const x0 = 4500 + a * 108, y0 = 90 + b * 132; if (y0 > 1240 && x0 < 4860 || x0 > 5290) continue; for (let i = 0; i < 5; i++) { const y = y0 + i * 22; g.quad([x0, y, z(x0, y, .7)], [x0 + 92, y, z(x0 + 92, y, .7)], [x0 + 92, y + 12, z(x0 + 92, y + 12, .7)], [x0, y + 12, z(x0, y + 12, .7)], ['#5f9a38', '#6dab42', '#558f34'][(a + b) % 3]); } }
  for (let i = 0; i < 17; i++) { const x = 4880 + (i % 6) * 84 + r() * 18, y = 1330 + (i / 6 | 0) * 120 + r() * 26; if (x > 5340 || y > H - 40) continue; g.house(x, y, z(x, y), { w: 58, d: 40, h: 30 / K, r: 0, wall: '#d9b98a', roof: '#c3a070' }); }
  for (let i = 0; i < 46; i++) pop.push([4440 + i * 20, 1272 + r() * 8, 88 + r() * 26]); for (let i = 0; i < 20; i++) pop.push([4462 + r() * 14, 80 + i * 60, 88 + r() * 26]); for (let i = 0; i < 400 && bush.length < 70; i++) { const x = 4400 + r() * 960, y = r() * H; if (x < POND.x1 + 40 && y > POND.y0 - 60 && y < POND.y1 + 60 || y < 1290) continue; bush.push([x, y, 52 + r() * 24]); }
  for (const s of shafts) if (s < OUT - 120) mouths.box(s - 17, H - 24, M.at(s, H - 10) - 1, s + 17, H + 2, M.at(s, H) + 1.2, '#5a4632', '#2a1d12');
  const holes = mouths.build(), oasis = [g.build(), trees(M, 'poplar', pop, 5), trees(M, 'round', bush, 6)];
  // ---------- 水 ----------
  const strip = (f, n2) => Array.from({ length: n2 + 1 }, (_, i) => f(i / n2)), top = (a, b, w) => (t) => { const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L * w(t), dy = (b[1] - a[1]) / L * w(t), e = M.at(x, y) + .9; return [[x - dy, y + dx, e], [x + dy, y - dx, e]]; };
  const tunnel = ribbon(M, strip((t) => [[X0 + t, H + 10, 0], [X0 + t, H + 10, 1]], 1), { color: '#39a6e6', tile: 420, speed: .55, order: 5 }), tail = ribbon(M, strip(top([OUT - 20, H - 4], [POND.x0 - 6, 1440], () => 15), 24), { color: '#39a6e6', tile: 220, speed: .8, order: 5 });
  const bedRow = strip(top([560, CANAL], [POND.x0 + 40, 1335], () => 27), 70), canalBed = ribbon(M, bedRow, { color: '#7d5f3d', tile: 900, speed: 0, order: 4, alpha: 1 }), canal = ribbon(M, bedRow, { color: '#39a6e6', tile: 300, speed: .8, order: 5 }), buried = ribbon(M, strip(top([560, CANAL], [POND.x0 + 40, 1335], () => 34), 70), { color: '#d9b57a', tile: 260, speed: 0, order: 6, alpha: 1 });
  const pe = line((POND.x0 + POND.x1) / 2) + .4, pond = ribbon(M, strip((t) => [[lerp(POND.x0 - 14, POND.x1 + 14, t), POND.y0 - 14, pe], [lerp(POND.x0 - 14, POND.x1 + 14, t), POND.y1 + 14, pe]], 8), { color: '#2f93c4', tile: 420, speed: .07, order: 4 });
  made = { M, holes, wall, tex, back, face, oasis, tunnel, tail, canal, canalBed, buried, pond, strip, top };
}
const tap = (x, end) => lerp(1, .16, smooth(end - 620, end, x)); // 快到出水口时越来越矮
/** 在剖面上画暗渠和竖井。i 是暗渠坡度 */
function dig(i, on) {
  const { face, back, tex } = made, g = face.getContext('2d'); g.drawImage(back, 0, 0); const end = Math.min(W, X0 + outlet(i)), inv = (x) => E0 - (x - X0) * i; if (!on) { tex.needsUpdate = true; return; }
  g.fillStyle = '#23170d'; const hole = () => { for (const s of shafts) { if (s > end - 120) break; g.fillRect(cx(s) - 6, cy(made.M.at(s, H) + 2), 12, cy(inv(s) + HIGH - 3) - cy(made.M.at(s, H) + 2)); } g.beginPath(); g.moveTo(cx(X0), cy(inv(X0))); g.lineTo(cx(X0) - 8, cy(inv(X0) + HIGH * .6)); g.lineTo(cx(X0), cy(inv(X0) + HIGH)); const xt = Math.min(end, W); for (let k = 0; k <= 60; k++) { const x = lerp(X0, xt, k / 60); g.lineTo(cx(x), cy(inv(x) + HIGH * tap(x, end))); } g.lineTo(cx(xt), cy(inv(xt))); g.closePath(); }; hole(); g.fill();
  g.strokeStyle = '#f0cf98'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx(X0), cy(inv(X0) + HIGH)); for (let k = 0; k <= 60; k++) { const x = lerp(X0, Math.min(end, W), k / 60); g.lineTo(cx(x), cy(inv(x) + HIGH * tap(x, end))); } g.stroke(); g.strokeStyle = 'rgba(240,207,152,.75)'; for (const s of shafts) { if (s > end - 120) break; g.strokeRect(cx(s) - 6, cy(made.M.at(s, H) + 2), 12, cy(inv(s) + HIGH - 1) - cy(made.M.at(s, H) + 2)); } tex.needsUpdate = true;
}
export const VIEWS = { all: { az: 9, el: 23, fit: 1.10, ty: .10, tz: .12 }, shaft: { az: 4, el: 15, fit: 2.4, tx: -.42, ty: .05, tz: .3 }, tunnel: { az: 5, el: 13, fit: 1.9, tx: -.1, ty: -.05, tz: .3 }, canal: { az: 16, el: 24, fit: 3, tx: .62, ty: -.09, tz: .24 }, pond: { az: 20, el: 34, fit: 3.1, tx: .74, ty: -.09, tz: .14 }, source: { az: 12, el: 18, fit: 2.1, tx: -.62, ty: .16, tz: .16 }, top: { az: 8, el: 34, fit: 1.13, tx: -.02, ty: .08, tz: .04 } };
/** 放上舞台。mode：'under' 暗渠，'open' 明渠，'none' 都没有 */
export function karez({ mode = 'under', slope = .0015 } = {}) {
  const { M, holes, wall, oasis, tunnel, tail, canal, canalBed, buried, pond, strip } = made, v = stand(M); v.add(wall); v.add(holes); oasis.forEach((m) => v.add(m)); [pond, canalBed, canal, buried, tunnel, tail].forEach((m) => m.run());
  const seep = dots(M, 90, { color: '#cfeeff', edge: '#2a7fb8', order: 7, through: true }).run(), vap = dots(M, 260, { color: '#ffffff', soft: 1, order: 8 }).run(), sand = dots(M, 420, { color: '#e2b878', soft: .7, order: 9, through: true }).run(); const S = Array.from({ length: 420 }, () => [Math.random(), Math.random(), Math.random()]); let m = mode, i = slope, lost = .1, storm = 0, hot = true;
  const o = { v, M, get mode() { return m; }, get end() { return X0 + outlet(i); },
    set(a = {}) { const was = `${m}${i}`; if (a.mode) m = a.mode; if (a.slope !== undefined) i = a.slope; if (a.lost !== undefined) lost = a.lost; const u = m === 'under', end = Math.min(W, X0 + outlet(i)), f = (x) => E0 - (x - X0) * i; tunnel.visible = holes.visible = u; tail.visible = u && i > 0 && i < .0032 && end < POND.x0; canal.visible = canalBed.visible = m === 'open'; if (m !== 'open') buried.visible = false;
      if (u) { const still = i < .0002; tunnel.set(strip((t) => { const x = lerp(X0, still ? end : end, t); return [[x, H + 10, f(x) + .6], [x, H + 10, f(x) + HIGH * .56 * tap(x, end)]]; }, 60)); tunnel.u.uSpeed.value = still ? 0 : .35 + i * 90; if (tail.visible) tail.set(strip(made.top([end - 20, H - 4], [POND.x0 - 6, 1440], () => 15), 24)); }
      if (m === 'open') { canal.set(strip(made.top([560, CANAL], [POND.x0 + 40, 1335], (t) => Math.max(1.5, 24 * Math.sqrt(Math.max(0, 1 - lost * t)))), 70)); canal.u.uGrow.value = 1; }
      pond.u.uAlpha.value = m === 'open' ? lerp(.95, .35, clamp(lost, 0, 1)) : u && !tail.visible ? .25 : .95; if (was !== `${m}${i}` || !o.dug) { dig(i, u); o.dug = true; } v.touch(); return o; },
    /** 刮一场风沙 */
    storm(sec = 5) { storm = sec; buried.visible = m === 'open'; buried.u.uAlpha.value = 0; v.tween('storm', sec, (t) => { buried.u.uAlpha.value = m === 'open' ? t : 0; }, { easing: (t) => t }); }, clean() { storm = 0; v.tween('storm', 0, () => {}); buried.visible = false; }, heat(x) { hot = x; },
  };
  buried.visible = false;
  v.tick((dt) => {
    for (let k = 0; k < 90; k++) { const s = S[k]; s[0] += dt * (.10 + .05 * s[2]); if (s[0] > 1) { s[0] = 0; s[1] = Math.random(); } const t = s[0], x = lerp(60 + 260 * s[1], 620 + 900 * s[2], t), g0 = M.at(Math.min(x, W), H), e = lerp(g0 - 3, table(x) - 2 - 6 * s[1], Math.min(1, t * 1.5)); seep.put(k, x, H + 12, e, 11, Math.min(1, t * 8, (1 - t) * 5) * .9); } seep.flush(); // 融水下渗
    const n = m === 'open' && hot ? Math.round(260 * clamp(.16 + lost * 1.3, 0, 1)) : 0; for (let k = 0; k < 260; k++) { if (k >= n) { vap.hide(k); continue; } const s = S[k + 90]; s[2] += dt * .45; if (s[2] > 1) { s[2] = 0; s[0] = Math.random(); } const x = lerp(600, POND.x0, s[0]), y = lerp(CANAL, 1335, (x - 560) / (POND.x0 - 520)); vap.put(k, x + 40 * Math.sin(s[2] * 5 + k), y, M.at(x, y) + 2 + 17 * s[2], 18 + 30 * s[2], .42 * Math.sin(s[2] * 3.14)); } vap.flush();
    if (storm > 0) storm -= dt; for (let k = 0; k < 420; k++) { if (storm <= 0) { sand.hide(k); continue; } const s = S[k]; s[0] += dt * (.5 + .4 * s[2]); if (s[0] > 1) { s[0] -= 1; s[1] = Math.random(); } const x = s[0] * W, y = s[1] * H; sand.put(k, x, y, M.at(x, y) + 2 + 30 * s[2] * s[2], 14 + 16 * s[2], .75); } sand.flush();
  });
  return o.set({});
}
export const SPOT = { mountain: [230, 900, 225], shaft: [shafts[2], H, line(shafts[2]) - 30], tunnel: [2500, H, E0 - 2080 * .0015 - 4], canal: [4330, H, line(4330) - 13], pond: [4640, 1330, line(4640) + 13], water: [1050, H, -14], oasis: [5060, 420, line(5060) + 10], gobi: [2400, 700, line(2400) + 6], open: [2300, 1255, line(2300) + 5] };
