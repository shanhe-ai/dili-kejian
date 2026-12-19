// 水库模型：山谷、大坝、下游的农田和村镇。示意地形，由程序生成，不对应真实地点。单位：米。
import { ctx } from './common.js';
import { view, model, stand, bake, Geo, solidMat, trees, water, ribbon, dots, fbm, random, rgb } from './kit.js';
import { clamp, lerp, smooth, table, RES } from './calc.js';

const W = 1500, H = 1200, DAM = 500, CREST = 112, GATES = 5;
const cx = (y) => 750 + 60 * Math.sin(y / 260), X0 = cx(DAM), bed = (y) => (y < DAM ? lerp(14, 2, y / DAM) : lerp(2, -2, smooth(DAM, 700, y)));
function ground(x, y) {
  const d = Math.abs(x - cx(y)), R = y < DAM ? lerp(500, 235, smooth(150, 470, y)) : lerp(235, 900, smooth(520, 900, y)), n = fbm(x / 170 + 3, y / 170), g = smooth(480, 800, y);
  const k = smooth(lerp(48, 350, smooth(600, 830, y)), R, d + 110 * (fbm(x / 120, y / 120 + 8) - .47) * smooth(60, 200, d)), hill = lerp(225, 210, g) * k * (.62 + .76 * n);
  return lerp(bed(y), 9.5 + .012 * d + hill + 1.2 * (n - .5), smooth(34, 50, d));
}
/** 下游水位：流量 → 高度。150 是最低用水线，500 时水面与岸边齐平，再多就漫出来 */
const LEVEL = [[0, -1.6], [55, .2], [150, 2.6], [500, 9], [700, 11.6], [1000, 15]];
export const riverLevel = (q) => table(LEVEL, q);
/** 存水 → 坝前水位 */
export const lakeLevel = (v) => lerp(40, CREST - 8, Math.pow(clamp((v - RES.dead) / (RES.cap - RES.dead), 0, 1), .8));

const PAINT = (dam) => /* glsl */`
vec3 ground(vec2 p, float h, vec3 n) {
  float a = fbm(p / 60.), b = fbm(p / 14.), s = 1. - n.y, plain = 1. - smoothstep(14., 34., h);
  vec3 grass = mix(vec3(.42, .55, .28), vec3(.60, .66, .36), a * .9 + b * .3 - .2), wood = mix(vec3(.26, .39, .20), vec3(.40, .52, .28), b);
  vec3 c = mix(wood, grass, max(plain, smoothstep(.55, .75, a))); c = mix(c, mix(vec3(.52, .47, .40), vec3(.66, .60, .50), b), smoothstep(.22, .42, s + b * .08));
  ${dam ? 'if (p.y < 500.) { float m = 1. - smoothstep(101., 106., h + b * 3.); vec3 bare = mix(vec3(.66, .55, .40), vec3(.78, .68, .52), b) * (.94 + .06 * sin(h * 1.6)); c = mix(c, bare, m); }' : ''}
  float bank = 1. - smoothstep(6.5, 9.4, h + b * 1.2); c = mix(c, mix(vec3(.60, .55, .46), vec3(.76, .71, .60), b), bank * step(500., p.y) + bank * ${dam ? '0.' : '1.'} * step(p.y, 500.) * step(h, 20.)); return c;
}`;

let made = null;
export function prepareReservoir() {
  const M = model({ W, H, nx: 420, ny: 336, base: 40, floor: -70 }, ground); bake(M, PAINT(false), { w: 2048 }); M.plain = M.image; bake(M, PAINT(true), { w: 2048 }); M.dammed = M.image;
  const r = random(5), y = (e) => DAM + 8 + (CREST - e) * .68, C1 = '#c9ccce', C2 = '#bcc0c3';
  // ---------- 大坝 ----------
  const g = new Geo(M), L = X0 - 205, R = X0 + 205; for (let e = -4; e < CREST; e += 8) { const t = Math.min(CREST, e + 8), c = (e / 8 | 0) % 2 ? C1 : C2; g.quad([L, y(e), e], [R, y(e), e], [R, y(t), t], [L, y(t), t], c); }
  g.quad([L, DAM - 6, -4], [R, DAM - 6, -4], [R, DAM - 6, CREST], [L, DAM - 6, CREST], '#aeb4b8').box(L, DAM - 7, CREST, R, DAM + 9, CREST + 2.5, '#d8dbdc', '#8f979c').box(L, DAM - 8, CREST + 2, R, DAM - 6, CREST + 6, '#e8eaea').box(L, DAM + 8, CREST + 2, R, DAM + 10, CREST + 6, '#e8eaea');
  const gx = (i) => X0 + (i - (GATES - 1) / 2) * 34, yg = y(34) + 22; // 泄水孔的出口
  for (let i = 0; i <= GATES; i++) { const x = gx(i) - 17; g.box(x - 5, y(64), -4, x + 5, yg, 58, '#d5d8d9', '#e4e6e6').box(x - 4, DAM - 10, CREST, x + 4, DAM + 10, CREST + 15, '#d5d8d9'); }
  for (let i = 0; i < GATES; i++) { const x = gx(i); g.quad([x - 12, yg - 4, 22], [x + 12, yg - 4, 22], [x + 12, yg - 4, 50], [x - 12, yg - 4, 50], '#16202c').box(x - 12, y(60), 50, x + 12, yg, 58, '#cfd3d4').box(x - 12, y(40), -4, x + 12, yg, 22, '#b4b9bc').box(x - 13, DAM - 12, CREST + 15, x + 13, DAM + 12, CREST + 19, '#7d8b99'); }
  const px = X0 + 112; g.box(px, y(12), -2, px + 78, y(12) + 46, 30, '#ece7da', '#5d7f97'); for (let i = 0; i < 5; i++) g.quad([px + 7 + i * 14, y(12) + 46.6, 9], [px + 16 + i * 14, y(12) + 46.6, 9], [px + 16 + i * 14, y(12) + 46.6, 23], [px + 7 + i * 14, y(12) + 46.6, 23], '#2f4b63'); // 电站厂房
  const dam = g.build(), gates = Array.from({ length: GATES }, (_, i) => new Geo(M).box(gx(i) - 12, yg - 3, 22, gx(i) + 12, yg - 1, 48, '#c8503c', '#e07a5f').build());
  // ---------- 下游：村镇、桥、农田 ----------
  const t = new Geo(M), homes = []; for (let k = 0; k < 400 && homes.length < 46; k++) { const x = lerp(900, 1270, r()), yy = lerp(800, 1150, r()); if (x - cx(yy) < 85 || Math.abs(yy - 985) < 22 || homes.some((q) => Math.hypot(q[0] - x, q[1] - yy) < 34) || M.at(x, yy) > 26) continue; homes.push([x, yy]); const big = r() > .85; t.house(x, yy, M.at(x, yy), { w: big ? 34 : 24, d: big ? 20 : 16, h: big ? 20 : 11, r: 8, a: (r() - .5) * .5, wall: ['#efe7d8', '#e6dccb', '#f3efe6'][r() * 3 | 0], roof: ['#a2533c', '#8c5a44', '#5f6f7d'][r() * 3 | 0] }); }
  const bx = cx(985); t.box(bx - 75, 978, 14, bx + 75, 992, 17, '#d9d4c8', '#6f777d'); for (const o of [-40, 0, 40]) t.box(bx + o - 4, 980, -6, bx + o + 4, 990, 14, '#c4beb0');
  t.quad([bx + 75, 978, 17], [bx + 75, 992, 17], [bx + 420, 992, M.at(bx + 420, 985) + 1], [bx + 420, 978, M.at(bx + 420, 985) + 1], '#8b8f92').quad([bx - 75, 978, 17], [bx - 75, 992, 17], [bx - 520, 992, M.at(bx - 520, 985) + 1], [bx - 520, 978, M.at(bx - 520, 985) + 1], '#8b8f92');
  const town = t.build(), f = new Geo(M), green = ['#6fa83f', '#86b74a', '#5c9638', '#9cc356', '#78ae52']; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const x0 = 290 + a * 56, y0 = 800 + b * 47, x1 = x0 + 51, y1 = y0 + 42; if (cx(y0) - x1 < 62 || cx(y1) - x1 < 62 || Math.abs((y0 + y1) / 2 - 985) < 30) continue; const e = (x, z) => M.at(x, z) + 1.1; if (e(x0, y0) > 22 || e(x0, y1) > 22) continue; const c = green[r() * 5 | 0], n = 6; for (let i = 0; i < n; i++) { const p = x0 + (x1 - x0) * i / n, q = x0 + (x1 - x0) * (i + .62) / n, s = x0 + (x1 - x0) * (i + 1) / n; f.quad([p, y0, e(p, y0)], [q, y0, e(q, y0)], [q, y1, e(q, y1)], [p, y1, e(p, y1)], c).quad([q, y0, e(q, y0)], [s, y0, e(s, y0)], [s, y1, e(s, y1)], [q, y1, e(q, y1)], '#a58f5c'); } }
  const uDry = { value: 0 }, fields = f.build(solidMat({ uDry }, 'uniform float uDry;//main c = mix(c, vec3(.76, .63, .34) * (.75 + c.g * .5), uDry);'));
  // ---------- 树 ----------
  const hi = [], low = [], wide = []; for (let k = 0; k < 9000 && hi.length < 1150; k++) { const x = r() * W, yy = r() * H, e = M.at(x, yy); if (fbm(x / 60, yy / 60) < .40 || e < 24) continue; if (Math.abs(yy - DAM - 20) < 60 && Math.abs(x - X0) < 240) continue; (yy < DAM && e < CREST - 2 ? low : hi).push([x, yy, 17 + r() * 9]); }
  for (let k = 0; k < 900 && wide.length < 120; k++) { const x = 250 + r() * 1150, yy = 740 + r() * 450, e = M.at(x, yy); if (e > 24 || Math.abs(x - cx(yy)) < 66 || (x < cx(yy) - 60 && x > 285 && yy > 795) || homes.some((q) => Math.hypot(q[0] - x, q[1] - yy) < 22)) continue; wide.push([x, yy, 13 + r() * 6]); }
  const still = [trees(M, 'pine', hi), trees(M, 'round', wide, 9), town, fields], wild = [trees(M, 'pine', low, 5)];
  // ---------- 水 ----------
  const river = water(M, 190, 150, (x, yy) => { const d = Math.abs(x - cx(yy)), e = M.at(x, yy); if (yy < DAM ? d > 70 : e > 24 && d > 60) return null; const s = (cx(yy + 4) - cx(yy - 4)) / 8, q = smooth(110, 40, d); return { w: [1, 0, 0], l: yy < DAM ? bed(yy) + 2 : bed(yy) + 2 > 0 ? bed(yy) + 2 : 0, v: [s * q, .25 + .75 * q], f: yy > DAM ? Math.max(0, 1 - (yy - DAM - 60) / 130) : .18 }; }, { deep: 7, tile: 210, speed: .55, shore: 1.6 });
  const lake = water(M, 120, 60, (x, yy) => (yy > DAM - 2 || M.at(x, yy) > CREST + 4 ? null : { w: [1, 0, 0], v: [.05, .16], f: 0 }), { deep: 26, tile: 260, speed: .12, shore: 2.5, shallow: '#4b9db4', dark: '#134a72' });
  // ---------- 泄洪闸放出的水 ----------
  const jet = (x, w, a) => Array.from({ length: 13 }, (_, i) => { const u = i / 12, yy = yg - 3 + u * (34 + 46 * a), e = 24 + 18 * a - (26 + 18 * a) * u * u; return [[x - w * (1 + u * .25), yy, e], [x + w * (1 + u * .25), yy, e]]; });
  const jets = Array.from({ length: GATES }, (_, i) => ribbon(M, jet(gx(i), 11, .5), { color: '#8fc6da', foam: .75, tile: 46, speed: 2.4, order: 5 }));
  made = { M, dam, gates, still, wild, river, lake, jets, jet, gx, yg, uDry, homes };
}

export const VIEWS = { all: { az: 14, el: 28, fit: 1.27, tx: .02, ty: .05, tz: .15 }, dam: { az: 12, el: 24, fit: 2.05, tx: .06, ty: .05, tz: -.08 }, down: { az: 22, el: 30, fit: 1.75, tx: .05, ty: -.02, tz: .48 } };
/** 放上舞台。返回 { dam(有没有水库), set(来水, 下游流量, 存水) } */
export function reservoir({ dam = true } = {}) {
  const { M, gates, jets, river, lake } = made, v = stand(M); made.still.forEach((m) => v.add(m)); made.wild.forEach((m) => v.add(m)); v.add(made.dam); gates.forEach((m) => v.add(m)); river.run(); lake.run(); jets.forEach((m) => m.run());
  const splash = dots(M, 90, { color: '#f2f9fc', soft: 1 }).run(), sp = Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random()]); let now = { q: 300, out: 300, v: RES.start }, has = dam, lastA = -1;
  v.tick((dt) => { const a = has ? clamp(now.out / 500, 0, 1.4) : 0; sp.forEach((p, i) => { p[2] += dt * 1.5; if (p[2] > 1) { p[0] = Math.random(); p[1] = Math.random(); p[2] = 0; } const o = made.yg + 30 + 46 * Math.min(1, a) + (p[1] - .3) * 46; splash.put(i, X0 + (p[0] - .5) * 190, o, riverLevel(now.out) + 2 + 22 * p[2] * a, 26 + 40 * p[2], a < .12 ? 0 : (1 - p[2]) * .42 * Math.min(1, a * 1.4)); }); splash.flush(); });
  const o = {
    M, v,
    dam(on) { has = on; v.setImage(on ? M.dammed : M.plain); for (const m of [made.dam, lake, ...gates, ...jets]) m.visible = on; made.wild.forEach((m) => { m.visible = !on; }); river.u.uBox.value.y = on ? DAM + 20 : -1; lastA = -1; o.set(now); },
    /** q 来水，out 下游流量，v 存水。放出去的水全部从泄洪闸走，蓄满时也一样 */
    set(s) {
      now = { ...now, ...s }; const out = now.out, a = clamp(out / RES.max, 0, 1);
      river.level(riverLevel(has ? out : now.q)); river.u.uMud.value = .10 + .5 * smooth(350, 900, has ? out : now.q); river.u.uFoam.value = has ? .25 + .75 * smooth(60, 500, out) : .35; made.uDry.value = 1 - smooth(90, 150, has ? out : now.q);
      if (!has) return; lake.level(lakeLevel(now.v)); lake.u.uMud.value = .05 + .3 * smooth(400, 900, now.q);
      if (Math.abs(a - lastA) > .004) { lastA = a; jets.forEach((j, i) => { j.visible = a > .008; j.set(made.jet(made.gx(i), 5 + 6 * Math.min(1, a * 2.2), .12 + .88 * a)); }); gates.forEach((m) => { m.position.y = 24 * Math.min(1, .06 + a * 1.5) * M.S * (a > .008 ? 1 : 0); }); }
    },
  };
  o.dam(dam); return o;
}
export const SPOT = { lake: [X0 - 60, 170], town: [1090, 960], field: [450, 1000], dam: [X0 + 130, DAM], gate: [X0, made ? made.yg : 590], plant: [X0 + 150, 620] };
