// 都江堰渠首模型。三个部分的先后顺序、相对位置和左右岸照《都江堰志》的尺寸（鱼嘴到飞沙堰 710 米，
// 飞沙堰宽 240 米，再到宝瓶口 120 米，宝瓶口宽约 20 米），沿水流方向压短、竖直方向夸大，没有描图。
// 坐标：x 从上游到下游，y 从左岸（山脚）到右岸；高度是示意单位，约 5 = 1 米。
import { view, model, stand, bake, Geo, trees, water, path, dots, fbm, random } from './kit.js';
import { clamp, lerp, smooth, table, split, sand, QMAX } from './calc.js';

const W = 1600, H = 1060, CREST = 10;
export const INNER = path([[430, 418], [520, 368], [680, 338], [850, 346], [1010, 388], [1150, 430], [1290, 440], [1440, 405], [1640, 350]], 90);
export const OUTER = path([[430, 500], [560, 545], [740, 590], [960, 660], [1200, 770], [1420, 900], [1580, 1100]], 80);
export const MAIN = path([[-60, 700], [90, 575], [250, 490], [430, 452]], 50);
export const wi = (x) => (x < 1090 ? lerp(32, lerp(52, 46, smooth(450, 900, x)), smooth(440, 640, x)) : x < 1200 ? lerp(46, 17, smooth(1095, 1130, x)) : lerp(17, 34, smooth(1200, 1280, x)));
export const wo = (x) => lerp(42, lerp(66, 96, smooth(450, 1300, x)), smooth(440, 640, x));
export const wm = (x) => lerp(120, 98, smooth(0, 400, x));
export const WEIR = { x0: 850, x1: 1035 };
/** 飞沙堰一带：0 在内江一侧，1 在外江一侧；不在堰上时返回 null */
function onWeir(x, y, A, B) { const w = smooth(WEIR.x0 - 10, WEIR.x0 + 6, x) * (1 - smooth(WEIR.x1 - 6, WEIR.x1 + 10, x)); if (!w || A.side < 0 && A.d > wi(x) || B.side > 0) return null; const p = A.d - wi(x) + 10, q = B.d - wo(x); return { w, t: clamp(p / Math.max(1, p + q), 0, 1) }; }
/** 堰面的高度：堰顶一小段是平的，往外江一侧斜下去 */
const slope = (t) => (t < .12 ? CREST : lerp(CREST, 1, smooth(.12, 1, t))), blend = (t) => smooth(0, .42, t);
function ground(x, y) {
  const a = INNER.near(x, y), b = OUTER.near(x, y), m = MAIN.near(x, y), n = fbm(x / 110, y / 110 + 4), left = a.side < 0 || x < 430 && m.side < 0 ? Math.min(Math.max(0, m.d - wm(x)), Math.max(0, a.d - wi(x))) : 0;
  // 左岸是山（玉垒山），右岸和下游是平原
  let h = 30 + 3 * (n - .5); const far = left * smooth(1340, 1120, x); if (far > 0) h += Math.min(230, far * 1.05) * (.55 + .9 * n) * smooth(6, 60, far);
  // 山嘴：宝瓶口把它凿断，靠河的一半是离堆
  const s = Math.hypot((x - 1158) / 72, (y - 440) / 118); h = Math.max(h, lerp(30, 92 + 16 * n, smooth(1.02, .62, s)));
  // 分水堤：鱼嘴尖端低一些，往下游略高
  const dike = a.side > 0 && b.side < 0 && x > 425 && x < 1110; if (dike) h = 27 + 2 * n;
  const on = dike ? onWeir(x, y, a, b) : null; if (on) h = lerp(h, slope(on.t), on.w);
  if (dike && x >= WEIR.x1 + 8) h = 24;
  const cut = (d, w, e, soft) => { h = Math.min(h, lerp(e, Math.max(h, e), smooth(w - soft * .4, w + soft, d))); };
  if (x < 470) cut(m.d, wm(x), lerp(3, 1, smooth(0, 430, x)), 16); if (x > 415) { cut(a.d, wi(x), 0, x > 1105 && x < 1215 ? 5 : 11); cut(b.d, wo(x), 1, 14); }
  return h;
}
const PAINT = /* glsl */`
vec3 ground(vec2 p, float h, vec3 n) {
  float a = fbm(p / 70.), b = fbm(p / 9.), s = 1. - n.y; vec3 plain = mix(vec3(.50, .60, .33), vec3(.66, .70, .42), a * .8 + b * .4 - .1), wood = mix(vec3(.25, .38, .20), vec3(.40, .52, .28), b);
  vec3 c = mix(plain, wood, smoothstep(36., 60., h)); c = mix(c, mix(vec3(.48, .42, .36), vec3(.68, .60, .51), fbm(p / 18.)), smoothstep(.34, .58, s) * smoothstep(34., 46., h));
  float near = 1. - smoothstep(0., 200., length((p - vec2(1158., 440.)) / vec2(1., 1.3))); c = mix(c, mix(vec3(.50, .40, .33), vec3(.70, .58, .47), b) * (.9 + .12 * sin(h * .9 + b * 3.)), near * smoothstep(.30, .55, s));
  float g = vn(p / 3.4) * .6 + vn(p / 1.8) * .4; vec3 cobble = mix(vec3(.50, .48, .44), vec3(.83, .80, .73), g); float bed = 1. - smoothstep(21., 28.6, h + b * 1.5); c = mix(c, cobble, bed); return c;
}`;
/** 三个水位：内江、外江、宝瓶口以下的干渠。由流量定，鱼嘴处两边接近 */
const LIN = [[0, 1], [170, 6], [330, CREST], [550, 12.5], [1020, 15.5], [1800, 19], [2800, 22]], LOUT = [[0, 1.4], [130, 4], [450, 7], [980, 10.5], [2200, 15.5], [4200, 21]], LCAN = [[0, 1], [170, 5], [330, 8], [700, 14], [1500, 26]];

/** 这时的三个水位和漫过堰面的水层厚度。翻不翻水和文字用同一个判断：翻过去的水不到 1 立方米/秒就是没有翻 */
export function levels(q, crest = 2) {
  const s = split(q, crest), L = [table(LIN, s.inner), table(LOUT, s.outer + s.weir), table(LCAN, s.mouth)], film = s.weir < 1 ? 0 : .9 + 3.6 * Math.pow(s.weir / 1780, 2 / 3);
  L[0] = film ? Math.max(L[0], CREST + film) : Math.min(L[0], CREST - .3); return { s, L, film };
}
/** 堰面上的水深（示意单位），给测试用：top 堰顶最浅处，min 整个堰面最浅处 */
export function weirDepth(q, crest = 2) {
  const { L, film } = levels(q, crest); let top = 1e9, min = 1e9, n = 0;
  for (let x = WEIR.x0 + 8; x <= WEIR.x1 - 8; x += 4) for (let y = 360; y < 640; y += 2) { const a = INNER.near(x, y), b = OUTER.near(x, y), on = a.side > 0 && b.side < 0 ? onWeir(x, y, a, b) : null; if (!on || on.w < .999 || a.d < wi(x) + 8 || b.d < wo(x) + 8) continue; const t = blend(on.t), h = ground(x, y), e = Math.max(lerp(L[0], L[1], t), film ? slope(on.t) + film : -1e4) - h; n++; min = Math.min(min, e); if (on.t < .2) top = Math.min(top, e); }
  return { top, min, n };
}

let made = null;
export function prepareDujiangyan() {
  const M = bake(model({ W, H, nx: 500, ny: 331, base: 20, floor: -55 }, ground), PAINT, { w: 2800, shadow: .42 }), r = random(9), g = new Geo(M);
  // ---------- 堤岸的卵石护坡（竹笼）：沿堤一段一段的 ----------
  const roll = (P, off, from, to, n, w, e0) => { for (let i = 0; i < n; i++) { const a = P.at(lerp(from, to, i / n), off(lerp(from, to, i / n))), b = P.at(lerp(from, to, (i + .86) / n), off(lerp(from, to, (i + .86) / n))), q = e0 === undefined ? M.at(a.x, a.y) : e0, c = ['#b9a27c', '#a8926d', '#c5b08a'][r() * 3 | 0], k = w / 2; const v = (u, s, z) => [u.x - u.dy * s, u.y + u.dx * s, q + z]; g.quad(v(a, -k, 1), v(b, -k, 1), v(b, -k * .5, 5), v(a, -k * .5, 5), c).quad(v(a, -k * .5, 5), v(b, -k * .5, 5), v(b, k * .5, 5), v(a, k * .5, 5), c).quad(v(a, k * .5, 5), v(b, k * .5, 5), v(b, k, 1), v(a, k, 1), c); } };
  const tAt = (P, x) => { let k = 0; for (let i = 0; i <= 200; i++) if (P.at(i / 200).x <= x) k = i / 200; return k; };
  roll(INNER, (t) => wi(INNER.at(t).x) + 13, tAt(INNER, 468), tAt(INNER, WEIR.x0 - 14), 34, 11); roll(OUTER, (t) => -wo(OUTER.at(t).x) - 15, tAt(OUTER, 468), tAt(OUTER, 812), 32, 11);
  // ---------- 离堆上的楼阁、山脚的庙、平原上的村镇 ----------
  const hall = (x, y, e, w, d, a) => g.house(x, y, e, { w, d, h: 13, r: 9, a, wall: '#b5483a', roof: '#566069' }).house(x, y, e + 15, { w: w * .62, d: d * .62, h: 9, r: 8, a, wall: '#c4604a', roof: '#4b555e' });
  const e1 = M.at(1168, 500); hall(1168, 500, e1, 40, 26, .12); hall(1140, 528, M.at(1140, 528), 22, 16, .3); hall(700, 262, M.at(700, 262), 46, 26, -.05); hall(756, 244, M.at(756, 244), 30, 20, .1); hall(650, 248, M.at(650, 248), 28, 18, -.15);
  const homes = []; for (let k = 0; k < 900 && homes.length < 110; k++) { const x = 1240 + r() * 340, y = 180 + r() * 620, a = INNER.near(x, y), b = OUTER.near(x, y); if (a.d < 62 || b.d < 130 || b.side > 0 || M.at(x, y) > 37 || homes.some((q) => Math.hypot(q[0] - x, q[1] - y) < 30)) continue; homes.push([x, y]); if (r() > .42) g.house(x, y, M.at(x, y), { w: 22, d: 14, h: 9, r: 7, a: (r() - .5) * .8, wall: ['#efe7d8', '#e3d8c4'][r() * 2 | 0], roof: ['#5d666e', '#8c5a44', '#6f5348'][r() * 3 | 0] }); }
  for (let a = 0; a < 9; a++) for (let b = 0; b < 8; b++) { const x0 = 60 + a * 62 + b * 22, y0 = 770 + b * 38, c = ['#86b04b', '#9cbf58', '#b9b65a', '#74a344'][r() * 4 | 0], q = [[x0, y0], [x0 + 56, y0 + 6], [x0 + 74, y0 + 40], [x0 + 18, y0 + 34]]; if (q.some(([x, y]) => y > H - 6 || x > W || OUTER.near(x, y).d < 130 || MAIN.near(x, y).d < 150 || M.at(x, y) < 27)) continue; g.quad(...q.map(([x, y]) => [x, y, M.at(x, y) + 1.4]), c); }
  const solid = g.build(), wood = [], leaf = []; for (let k = 0; k < 8000 && wood.length < 900; k++) { const x = r() * W, y = r() * 420, e = M.at(x, y); if (e < 44 || fbm(x / 50, y / 50) < .38 || Math.hypot(x - 700, y - 258) < 62 || Math.hypot(x - 1158, y - 500) < 46) continue; wood.push([x, y, 15 + r() * 9]); }
  for (let k = 0; k < 2500 && leaf.length < 210; k++) { const x = r() * W, y = r() * H, e = M.at(x, y); if (e < 24 || e > 40 || INNER.near(x, y).d < 60 || OUTER.near(x, y).d < 112 && !(x > 560 && x < 820) || x < 480 && MAIN.near(x, y).d < 140 || x > 840 && x < 1110 && y < 640 || homes.some((q) => Math.hypot(q[0] - x, q[1] - y) < 16) || fbm(x / 44, y / 44 + 9) < .5) continue; leaf.push([x, y, 13 + r() * 7]); }
  // ---------- 水面 ----------
  const w = water(M, 300, 198, (x, y) => {
    const a = INNER.near(x, y), b = OUTER.near(x, y), m = MAIN.near(x, y), dike = a.side > 0 && b.side < 0, on = dike && x > 430 ? onWeir(x, y, a, b) : null, tip = .6 * Math.exp(-(((x - 462) / 20) ** 2) - ((y - 450) / 30) ** 2);
    if (x < 440 && m.d < wm(x) + 42) { const k = smooth(330, 450, x), u = clamp(.5 + m.side * m.d / 60, 0, 1), o = lerp(.5, u, k); return { w: [1 - o, o, 0], l: (440 - x) * .004, v: [m.dx, m.dy], f: .12 + tip }; }
    if (on && a.d > wi(x) - 14) { const t = blend(on.t); return { w: [1 - t, t, 0], b: slope(on.t), v: [.62, .78], f: .60 * smooth(.02, .2, on.t) * (1 - .6 * smooth(.6, 1, on.t)) }; }
    const gap = smooth(1100, 1135, x) * (1 - smooth(1215, 1300, x)); if (a.d < wi(x) + 26 && (a.side < 0 || a.d - wi(x) <= b.d - wo(x))) { const c = smooth(1110, 1230, x); return { w: [1 - c, 0, c], v: [a.dx * (1 + .4 * gap), a.dy], f: .10 + .5 * gap + tip }; }
    if (b.d < wo(x) + 26) return { w: [0, 1, 0], l: -(x - 440) * .0006, v: [b.dx, b.dy], f: .16 + tip }; return null;
  }, { deep: 8, tile: 190, speed: .6, shore: 1.6, shallow: '#62b3bd', dark: '#1f6c8c' });
  made = { M, keep: [solid, trees(M, 'round', wood, 4), trees(M, 'round', leaf, 8)], w };
}

// ---------- 水和沙石走哪条路 ----------
const bend = (P, from, to, n, off) => Array.from({ length: n }, (_, i) => { const t = lerp(from, to, i / (n - 1)), a = P.at(t); const q = P.at(t, off(a.x, t)); return [q.x, q.y]; });
const ROUTE = { // c 中心线，w 左右能偏多少
  outer: { P: path([...bend(MAIN, .02, .80, 5, () => 34), ...bend(OUTER, .06, .99, 8, () => 0)], 110), w: (x) => lerp(62, wo(x) - 10, smooth(330, 450, x)) },
  mouth: { P: path([...bend(MAIN, .02, .80, 5, () => -52), ...bend(INNER, .05, .99, 11, () => 0)], 120), w: (x) => x < 400 ? 46 : Math.min(40, wi(x) - 5) },
  weir: { P: path([...bend(MAIN, .02, .80, 5, () => -44), ...bend(INNER, .05, .42, 4, () => 14), [905, 398], [975, 490], [1060, 620], ...bend(OUTER, .62, .99, 4, () => -20)], 120), w: (x) => (x < 400 ? 46 : x < 860 ? 24 : x < 1060 ? 40 : 46) },
};
const height = (x, y, L) => { const a = INNER.near(x, y), b = OUTER.near(x, y), c = x < 440 ? (L[0] + L[1]) / 2 : x > 1170 && a.d < 60 ? L[2] : a.d - wi(x) < b.d - wo(x) ? L[0] : L[1]; return Math.max(c, made.M.at(x, y)); };
export const VIEWS = {
  all: { az: 6, el: 42, fit: 1.18, tx: -.02, ty: 0, tz: -.02 }, yuzui: { az: -18, el: 36, fit: 2.5, tx: -.40, ty: 0, tz: -.10 }, weir: { az: -14, el: 36, fit: 2.7, tx: .20, ty: 0, tz: -.04 }, mouth: { az: -42, el: 40, fit: 2.7, tx: .46, ty: .03, tz: -.10 }, bend: { az: -8, el: 52, fit: 2.1, tx: -.45, ty: 0, tz: -.02 },
};
/** 放上舞台。.set(来水, 堰高)；.show('water' | 'sand' | null) */
export function dujiangyan(q0 = 600) {
  const { M, keep, w } = made, v = stand(M); keep.forEach((m) => v.add(m)); w.run();
  const N = 620, blue = dots(M, N, { color: '#f2fbff', soft: .55 }).run(), brown = dots(M, N, { color: '#ffb347', edge: '#6b3508' }).run(); let q = q0, crest = 2, L = [0, 0, 0], kind = null;
  const P = Array.from({ length: N }, (_, i) => ({ t: Math.random(), u: Math.random() * 2 - 1, r: 'outer', s: Math.random(), k: .8 + Math.random() * .4, i }));
  const choose = (p) => { const k = Math.random(), z = split(q, crest); if (kind === 'sand') { const a = sand(q); p.r = k * 100 < a.outer ? 'outer' : k * 100 < a.outer + a.weir ? 'weir' : 'mouth'; } else p.r = k * q < z.outer ? 'outer' : k * q < z.outer + z.weir ? 'weir' : 'mouth'; };
  const o = {
    v, M, get q() { return q; },
    set(nq, c = crest) { q = nq; crest = c; const z = levels(q, crest), s = z.s; L = z.L; w.u.uFilm.value = z.film; w.level(...L); w.u.uMud.value = .06 + .62 * smooth(900, 6000, q); w.u.uFoam.value = .45 + .55 * smooth(300, 3000, q); return s; },
    to(nq, dur = 2.5) { const a = q; v.tween('flow', dur, (t) => { o.set(lerp(a, nq, t)); if (o.onSet) o.onSet(q); }); },
    show(k) { kind = k; P.forEach((p) => { p.t = Math.random(); choose(p); }); blue.visible = k === 'water'; brown.visible = k === 'sand'; },
  };
  v.tick((dt) => { if (!kind) return; const D = kind === 'sand' ? brown : blue, n = Math.round(N * (kind === 'sand' ? .75 : lerp(.28, 1, Math.pow(q / QMAX, .6)))), sp = lerp(90, 250, smooth(300, 5000, q)) * (kind === 'sand' ? .8 : 1);
    P.forEach((p, i) => { if (i >= n) { D.hide(i); return; } const R = ROUTE[p.r]; p.t += dt * sp * p.k / R.P.len; if (p.t >= 1) { p.t = 0; p.u = Math.random() * 2 - 1; choose(p); } const a = R.P.at(p.t), c = R.P.at(p.t, p.u * R.w(a.x)); if (c.x < 2 || c.y > H - 2 || c.x > W - 2) { D.hide(i); return; } D.put(i, c.x, c.y, height(c.x, c.y, L) + 1.6, kind === 'sand' ? 13 + 7 * p.s : 11, Math.min(1, p.t * 12, (1 - p.t) * 12)); }); D.flush(); });
  o.show(null); o.set(q0); return o;
}
export const SPOT = { yuzui: [446, 455, 34], weir: [940, 440, 16], mouth: [1150, 428, 100], inner: [650, 338, 24], outer: [720, 590, 24], main: [140, 545, 24], lidui: [1170, 520, 120], hill: [880, 200, 190], plain: [1400, 560, 46] };
