import { h, button, toggle, slider, grid, readout } from '../../../shared/shell/ui.js';
import { ctx, O, sea, sst, flow, globeAt, places, note, CREDIT, named, facts, picks, playButton, go, board, write, pointer, stops, ramp, paint, layer, legend, drifters, clock, span, unfold, bytes, once } from '../common.js';
import chlBin from '../assets/chl.bin';

const chl = /* @__PURE__ */ once(() => O.scalarGrid(bytes(chlBin), 0, O.decChl));
const CREDIT_CHL = '叶绿素：NASA MODIS 卫星，2003—2007 年平均', C_STOPS = stops([[-1.5, '#0a1f5c'], [-1, '#12508f'], [-.6, '#1c8c8c'], [-.2, '#4fb356'], [.2, '#c9d84a'], [.7, '#f4a63a']]);
const chlCanvas = /* @__PURE__ */ once(() => paint(document.createElement('canvas'), (i, j) => { const c = chl().raw(i, j); return c === c ? ramp(C_STOPS, Math.log10(c)) : null; }));

// ---------- 海水剖面里共用的画法 ----------
const SY = 250, YOU = '#ffd84d', GREEN = '#63d46a';
const near = (a, b, dt, s) => a + (b - a) * Math.min(1, dt / s);
function fish(g, x, y, dir, s, c) { g.save(); g.translate(x, y); g.scale(dir * s, s); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 26, 11, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-20, 0); g.lineTo(-40, -13); g.lineTo(-40, 13); g.fill(); g.fillStyle = '#10243a'; g.beginPath(); g.arc(15, -3, 2.6, 0, 7); g.fill(); g.restore(); }
function sky(g, v) { const a = g.createLinearGradient(0, v.y0, 0, SY); a.addColorStop(0, '#7fb4de'); a.addColorStop(1, '#dcebf4'); g.fillStyle = a; g.fillRect(v.x0, v.y0, v.x1 - v.x0, SY - v.y0 + 2); }
function boat(g, x, t) { const y = SY - 4 + Math.sin(t * 1.4) * 4; g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.1) * .03); g.fillStyle = '#b8402f'; g.beginPath(); g.moveTo(-70, -26); g.lineTo(76, -26); g.lineTo(52, 12); g.lineTo(-54, 12); g.fill(); g.fillStyle = '#f4f7fa'; g.fillRect(-44, -62, 46, 36); g.fillStyle = '#4d6b86'; g.fillRect(-34, -54, 26, 14); g.strokeStyle = '#5c4630'; g.lineWidth = 5; g.beginPath(); g.moveTo(28, -26); g.lineTo(28, -96); g.moveTo(28, -90); g.lineTo(70, -34); g.stroke(); g.restore(); }
/** 营养盐 → 浮游生物 → 鱼，后一个比前一个来得慢 */
function chain() {
  const row = (t, c) => { const i = h('i', { style: { '--c': c } }); return [h('div', null, t, h('span', null, i)), i]; }, R = [row('表层营养盐', YOU), row('浮游生物', GREEN), row('鱼', '#ff9d7a')], el = h('div.bars', null, R.map((r) => r[0])); let N = 0, P = 0, F = 0, acc = 1;
  return { el, get p() { return P; }, get f() { return F; }, run(n, dt) { N = near(N, n, dt, .8); P = near(P, N, dt, 2); F = near(F, P, dt, 2.6); if ((acc += dt) > .15) { acc = 0; [N, P, F].forEach((v, i) => { R[i][1].style.width = `${Math.round(6 + 94 * v)}%`; }); } } };
}
const rest = (n, seed, f) => { const r = O.random(seed); return Array.from({ length: n }, (_, i) => f(r, i)); };

/** 寒暖流交汇 */
function meeting() {
  const C = chain(), S = { warm: 1, cold: 1 }; let w = 0, c = 0, t = 0;
  const front = (y) => 690 - (y - SY) * .55, floor = (x) => 800 - 60 * Math.sin((x + 200) / 420), rnd = O.random(9);
  const E = [[640, 350, 1], [520, 500, -1], [700, 520, 1], [430, 640, 1]], vel = (x, y) => { // 暖水从左来，冷水从右来、沉到下面，交界处打漩
    const m = w * c, d = x - front(y), k = Math.min(1, Math.abs(d) / 170), deep = (y - SY) / 500; let u = d < 0 ? 85 * w * (m > .1 ? k : 1) * (1 - deep * .6) : -80 * c * (m > .1 ? .35 + .65 * k : 1), v = d > 0 ? 22 * c * m : -8 * w * m;
    for (const [a, b, s] of E) { const p = x - a, q = y - b, r = Math.hypot(p, q) + 1, f = s * m * 130 * (r / 70) * Math.exp(1 - r / 70) / r; u += -q * f; v += p * f; } return [u, v];
  };
  const P = rest(230, 3, (r) => ({ x: r() * 1260, y: SY + 20 + r() * 480, l: r() * 4 })), low = (x, k) => floor(x) - 26 - k * 190, Y = rest(110, 4, (r) => { const x = 240 + r() * 760, k = r(); return { x, y: low(x, k), k, a: r() * 6 }; }), G = rest(130, 5, (r) => [400 + r() * 480, 268 + r() * 130, r() * 6]), F = rest(26, 6, (r, i) => ({ hx: 440 + r() * 380, hy: 340 + r() * 240, fx: i % 2 ? r() * 320 : 900 + r() * 340, fy: 340 + r() * 320, a: r() * 6, c: i % 2 ? '#ffb08a' : '#bfe0ff' }));
  board((g, dt, v) => {
    t += dt; w = near(w, S.warm, dt, .7); c = near(c, S.cold, dt, .7); const m = w * c; C.run(m, dt); sky(g, v); g.fillStyle = '#2c6f9e'; g.fillRect(v.x0, SY, v.x1 - v.x0, v.y1 - SY);
    const side = (l, col, a) => { if (a < .01) return; const q = g.createLinearGradient(0, SY, 0, 800); q.addColorStop(0, col[0]); q.addColorStop(1, col[1]); g.globalAlpha = a; g.fillStyle = q; g.beginPath(); g.moveTo(l ? v.x0 : v.x1, SY); for (let y = SY; y <= 912; y += 22) g.lineTo(front(y) + Math.sin(y / 46 + t * 1.6) * 14 * m, y); g.lineTo(l ? v.x0 : v.x1, 912); g.fill(); g.globalAlpha = 1; }; side(true, ['#dd6a48', '#a1556b'], w); side(false, ['#2d72d2', '#173f94'], c);
    g.lineWidth = 4; for (const p of P) { const [a, b] = vel(p.x, p.y), s = Math.hypot(a, b); p.x += a * dt; p.y += b * dt; p.l -= dt; if (p.l < 0 || p.y < SY + 8 || p.y > floor(p.x) - 10 || p.x < -20 || p.x > 1280) { p.x = rnd() * 1260; p.y = SY + 20 + rnd() * 480; p.l = 2 + rnd() * 3; continue; } if (s < 6) continue; g.strokeStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - a * .22, p.y - b * .22); g.stroke(); }
    g.fillStyle = '#8a7048'; g.beginPath(); g.moveTo(v.x0, 912); for (let x = v.x0; x <= v.x1 + 20; x += 20) g.lineTo(x, floor(x)); g.lineTo(v.x1 + 20, 912); g.fill();
    g.fillStyle = YOU; for (const p of Y) { const [a, b] = vel(p.x, p.y); if (m > .15) { p.x += (a * .6 + (560 - p.x) * .05) * dt; p.y += (Math.min(b * .6, 12) - 62 * m * (.5 + p.k)) * dt; if (p.y < 285) { p.x = 240 + rnd() * 760; p.y = low(p.x, rnd()); } } else { p.x += Math.cos(t * .5 + p.a) * 6 * dt; p.y += (low(p.x, p.k) - p.y) * Math.min(1, dt * .9) + Math.sin(t * .8 + p.a) * 5 * dt; } p.y = Math.min(p.y, floor(p.x) - 14); g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fill(); }
    g.fillStyle = GREEN; G.forEach(([x, y, a], i) => { if (i > C.p * 130) return; g.beginPath(); g.arc(x + Math.sin(t * .7 + a) * 12, y + Math.cos(t * .9 + a) * 7, 5, 0, 7); g.fill(); });
    F.forEach((f, i) => { const k = Math.max(0, Math.min(1, C.f * 1.3 - i / 90)), x = f.fx + (f.hx - f.fx) * k + Math.sin(t * .6 + f.a) * 46, y = f.fy + (f.hy - f.fy) * k + Math.cos(t * .8 + f.a) * 14; g.globalAlpha = i < 6 ? 1 : k; if (g.globalAlpha > .03) fish(g, x, y, Math.cos(t * .6 + f.a) > 0 ? 1 : -1, 1, f.c); g.globalAlpha = 1; });
    boat(g, 640, t); if (w > .5) write(g, '暖流', 130, 300, { size: 44, halo: 'rgba(90,30,20,.7)' }); if (c > .5) write(g, '寒流', 1130, 300, { size: 44, halo: 'rgba(10,30,90,.7)' }); write(g, '下层海水里的营养盐', 1010, 700, { size: 30, c: '#fff3c4', halo: 'rgba(10,30,80,.85)' });
    if (w > .3) pointer(g, 60, 360, 170 * w, 0, 14, '#ffd9cc'); if (c > .3) pointer(g, 1200, 360, -170 * c, 22 * c, 14, '#cfe4ff');
  });
  return { S, el: C.el };
}

/** 离岸风和上升流 */
function upwelling() {
  const C = chain(), S = { wind: 1 }; let w = 0, t = 0; const PATH = [[-120, 720], [420, 712], [640, 660], [770, 540], [850, 400], [872, 310], [790, 284], [480, 282], [-160, 282]], seg = PATH.slice(1).map((b, i) => Math.hypot(b[0] - PATH[i][0], b[1] - PATH[i][1])), LEN = seg.reduce((a, b) => a + b, 0);
  const at = (s, k) => { let d = s * LEN, i = 0; while (i < seg.length - 1 && d > seg[i]) d -= seg[i++]; const a = PATH[i], b = PATH[i + 1], f = d / seg[i], ux = (b[0] - a[0]) / seg[i], uy = (b[1] - a[1]) / seg[i]; return [a[0] + (b[0] - a[0]) * f + uy * k, a[1] + (b[1] - a[1]) * f - ux * k, ux, uy]; };
  const P = rest(150, 3, (r) => ({ s: r(), k: r() * 70 - 22 })), N = rest(110, 4, (r) => ({ s: .08 + r() * .6, k: r() * 76 - 24 })), G = rest(130, 5, (r) => [330 + r() * 520, 266 + r() * 90, r() * 6]), F = rest(24, 6, (r) => ({ x: 330 + r() * 420, y: 350 + r() * 130, a: r() * 6 }));
  board((g, dt, v) => {
    t += dt; w = near(w, S.wind, dt, 1); C.run(w, dt); sky(g, v); let q = g.createLinearGradient(0, SY, 0, 820); q.addColorStop(0, '#2f7fb8'); q.addColorStop(1, '#0d2c66'); g.fillStyle = q; g.fillRect(v.x0, SY, v.x1 - v.x0, v.y1 - SY);
    const D = 60 + 190 * (1 - w); q = g.createLinearGradient(0, SY, 0, SY + D * 1.5); q.addColorStop(0, '#e8845a'); q.addColorStop(1, 'rgba(232,132,90,0)'); g.globalAlpha = .9; g.fillStyle = q; g.beginPath(); g.moveTo(v.x0, SY); const edge = 960 - 560 * w; g.lineTo(edge, SY); g.quadraticCurveTo(edge - 30, SY + D * .8, edge - 260 * (.3 + w), SY + D * 1.5); g.lineTo(v.x0, SY + D * 1.5); g.fill(); g.globalAlpha = 1; // 表层的暖水：风大时被推向外海，风小时铺满并变厚
    g.lineWidth = 4; for (const p of P) { p.s = (p.s + dt * .085 * w) % 1; if (w < .04) continue; const [x, y, a, b] = at(p.s, p.k); g.strokeStyle = `rgba(200,232,255,${(.65 * Math.min(1, w * 2)).toFixed(2)})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x - a * 40 * w, y - b * 40 * w); g.stroke(); }
    g.fillStyle = YOU; for (const p of N) { p.s += dt * .085 * w; if (p.s > .74) p.s = .08; const [x, y] = at(p.s, p.k); g.globalAlpha = p.s > .62 ? (.74 - p.s) / .12 : 1; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#b98f55'; g.beginPath(); g.moveTo(v.x0, 912); g.lineTo(v.x0, 806); g.bezierCurveTo(420, 806, 620, 790, 730, 690); g.bezierCurveTo(850, 570, 900, 400, 935, SY); g.bezierCurveTo(1000, 200, 1050, 130, 1130, 84); g.lineTo(v.x1 + 5, 40); g.lineTo(v.x1 + 5, 912); g.fill();
    g.fillStyle = GREEN; G.forEach(([x, y, a], i) => { if (i > C.p * 130) return; g.beginPath(); g.arc(x + Math.sin(t * .7 + a) * 12, y + Math.cos(t * .9 + a) * 6, 5, 0, 7); g.fill(); }); F.forEach((f, i) => { if (i > C.f * 24 + 1) return; fish(g, f.x + Math.sin(t * .5 + f.a) * 70, f.y + Math.cos(t * .8 + f.a) * 14, Math.cos(t * .5 + f.a) > 0 ? 1 : -1, .95, '#d7e6f2'); });
    for (let i = 0; i < 3; i++) { const p = (t * .22 * Math.max(.2, w) + i / 3) % 1, L = 60 + 110 * w; g.globalAlpha = Math.sin(Math.PI * p) * Math.min(1, w * 2.4); pointer(g, 900 - p * 560, 150 - (1 - p) * 34, -L, 12, 12, '#3a5674'); } g.globalAlpha = 1; boat(g, 300, t);
    if (w > .08) write(g, '离岸风（东南信风）', 560, 60, { size: 32, c: '#24405c' }); write(g, '外海', 80, 780 - 460 + 120, { size: 30, halo: 'rgba(10,30,70,.6)' }); write(g, '秘鲁沿岸', 1110, 320, { size: 34, c: '#3d2a0e', w: 700 });
    if (w > .25) { pointer(g, 770, 620, 86 * w, -150 * w, 18, '#9fd4ff'); write(g, '上升流', 660, 520, { size: 40, halo: 'rgba(10,30,70,.8)' }); pointer(g, 700, 300, -190 * w, 0, 14, '#d8efff'); } write(g, '深处的冷海水，营养盐多', 330, 850, { size: 30, c: '#fff3c4', halo: 'rgba(60,45,20,.8)' });
  });
  return { S, el: C.el };
}

const SHIP = (c) => `<svg viewBox="0 0 72 44" width="100%"><path d="M4 22h64l-10 18H14z" fill="${c}" stroke="#fff" stroke-width="3"/><path d="M18 10h22v12H18zM44 4h8v18h-8z" fill="#fff"/></svg>`;
const ICE = '<svg viewBox="0 0 64 56" width="100%"><path d="M4 42l12-24 10 6L38 4l10 18 12 20-10 10H14z" fill="#eaf6ff" stroke="#7fb6dc" stroke-width="3" stroke-linejoin="round"/><path d="M38 4l-4 24 10 14M16 18l6 18" stroke="#a9cfe8" stroke-width="3" fill="none"/></svg>';
export const ROUTE = [[26, -79.8], [31, -79.2], [35, -74.8], [37.8, -69], [39.5, -60], [41, -50], [44, -40], [48, -25], [49.5, -8]]; // 佛罗里达外海 → 英吉利海峡口，沿墨西哥湾暖流和北大西洋暖流

export default {
  title: '渔场与航行', card: '渔场与航行', question: '寒暖流交汇、上升流养出大渔场，洋流还影响航行和污染', flat: true, onFlat: unfold,
  steps: [
    {
      title: '大渔场都在\n营养丰富的海区', text: '<p>颜色表示海水里浮游植物的多少：黄绿色多，深蓝色少。鱼靠它们为生。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 40, lon: 152, fit: 1.25 }); places(['太平洋', '大西洋']); layer(chlCanvas(), 0).fade(.88, 1); legend('浮游植物（按叶绿素浓度）', C_STOPS, -1.5, .7, ['少', '多']); note(CREDIT_CHL); const f = facts(); let live = [];
        const put = (v, name, la, lo, ids, ...say) => () => { live.forEach((k) => k()); go(v); const N = named(ids, { w: 1.9, each: .8 }), l = stage.label({ text: name, lat: la, lon: lo, cls: 'tag up', color: '#ffc846', textColor: '#231a02' }); live = [() => N.show(false), () => l.remove()]; f.set(...say); };
        shell.controls(f, picks([
          ['北海道渔场', put({ lat: 40, lon: 152, fit: 1.25 }, '北海道渔场', 42.5, 145, ['kuroshio', 'oyashio'], ['寒暖流交汇', '<i class="w">日本暖流</i> 和 <i class="c">千岛寒流</i>'])],
          ['北海渔场', put({ lat: 55, lon: -8, fit: 1.4 }, '北海渔场', 56.5, 3, ['nac'], ['寒暖流交汇', '<i class="w">北大西洋暖流</i> 和 <i class="c">北冰洋南下的冷海水</i>'])],
          ['纽芬兰渔场', put({ lat: 44, lon: -56, fit: 1.4 }, '纽芬兰渔场', 47, -51.5, ['gulf', 'labrador'], ['寒暖流交汇', '<i class="w">墨西哥湾暖流</i> 和 <i class="c">拉布拉多寒流</i>'])],
          ['秘鲁渔场', put({ lat: -14, lon: -84, fit: 1.4 }, '秘鲁渔场', -10, -79, ['peru'], ['上升流', '东南信风把表层海水吹离海岸，深处的冷海水上升'])],
        ]), h('p.tip', null, '这里讲的是自然条件。过度捕捞已经使一些渔场的鱼明显减少，例如纽芬兰渔场。'));
      },
    },
    {
      title: '寒暖流交汇，\n把营养盐搅上来', text: '<p>海水受到扰动，下层的营养盐被带到表层，浮游生物大量繁殖，鱼就聚过来。冷暖海水的交界还像一道墙，鱼群不易穿过，更加集中。</p>',
      enter() { const { shell } = ctx, D = meeting(), t = (k, s) => toggle(`${s}：有`, true, function (v) { D.S[k] = v ? 1 : 0; B[k].set(`${s}：${v ? '有' : '没有'}`); }), B = {}; B.warm = t('warm', '暖流'); B.cold = t('cold', '寒流'); note('示意图，未按真实比例', 'in-box'); shell.controls(D.el, grid(2, B.warm, B.cold), h('p.tip', null, '关掉其中一支，看营养盐还能不能上来。')); },
    },
    {
      title: '离岸风吹走表层水，\n深层冷水升上来', text: '<p>秘鲁沿岸的东南信风从陆地吹向海洋，表层海水离开海岸，深处的冷海水上升补充，叫<b>上升流</b>，它带来大量营养盐。</p>',
      enter() { const { shell } = ctx, D = upwelling(), f = facts(), say = (v) => f.set(['沿岸表层海水', v > 65 ? '水温低，营养盐多' : v > 25 ? '水温升高，营养盐变少' : '暖水盖住海面，营养盐很少']), s = slider({ label: '离岸风', min: 0, max: 100, step: 5, value: 100, format: (v) => (v > 65 ? '强' : v > 25 ? '弱' : v ? '很弱' : '没有风'), ends: ['没有风', '强'], onInput: (v) => { D.S.wind = v / 100; say(v); } }); note('示意图，未按真实比例', 'in-box'); say(100); shell.controls(f, D.el, s); },
    },
    {
      title: '顺着洋流航行\n更快更省油', text: '<p>两艘船航速一样，走同一条航线：一艘从北美洲开往欧洲，顺着暖流；另一艘相反，逆着洋流。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 38, lon: -46, fit: 1.35 }); places(['大西洋']); note(`${CREDIT}<br>沿图中航线按平均流速计算，不计风浪`); const L = flow({ count: 2600, box: { lat: 38, lon: -45, dlat: 18, dlon: 42 }, share: .75, width: 5 }); stage.lines([ROUTE], { color: '#ffffff', width: 4, opacity: .7, dashed: true, r: 1.008, order: 4 });
        let kn = 10, on = true, cur = true, day = 0, A, B; const r = clock('航行时间', '0 天'), f = facts(), mk = (c) => stage.label({ html: `<i class="drop ship">${SHIP(c)}</i>`, lat: 0, lon: 0, cls: 'bottle', r: 1.012, edge: .05 }), a = mk('#e8543f'), b = mk('#2f7fe0');
        const calc = () => { A = O.voyage(sea(), ROUTE, kn, cur ? 1 : 0); B = O.voyage(sea(), ROUTE.slice().reverse(), kn, cur ? 1 : 0); f.set([cur ? '顺流，开往欧洲' : '没有洋流，开往欧洲', `<i class="w">${A.days.toFixed(1)} 天</i>`], [cur ? '逆流，开往北美洲' : '没有洋流，开往北美洲', `<i class="c">${B.days.toFixed(1)} 天</i>`]); }, end = () => Math.max(A.days, B.days);
        const p = playButton(true, (v) => { if (v && day >= end()) day = 0; on = v; }), start = () => { day = 0; on = true; p.put(true); };
        const c = toggle('洋流：有', true, (v) => { cur = v; c.set(v ? '洋流：有' : '洋流：没有'); L.show(v); calc(); start(); });
        shell.controls(f, slider({ label: '船速', min: 6, max: 16, step: 1, value: 10, format: (v) => `${v} 节（每小时 ${Math.round(v * 1.852)} 千米）`, onInput: (v) => { kn = v; calc(); start(); } }), grid(2, p, c)); calc();
        stage.tick((dt) => { if (on) { day += dt * 1.5; if (day >= end()) { day = end(); on = false; p.put(false); } } const q = A.at(day), s = B.at(day); a.lat = q[0]; a.lon = q[1]; b.lat = s[0]; b.lon = s[1]; stage.touch(); r.set(`${day.toFixed(1)} 天`); });
      },
    },
    {
      title: '寒流带来冰山，\n寒暖流相遇多海雾', text: '<p>格陵兰岛冰川断裂形成的冰山，随<span class="c">拉布拉多寒流</span>南下，漂到纽芬兰岛外海，在暖水里融化。暖湿空气经过冷海面，又常形成海雾。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 49, lon: -48, fit: 1.6 }); places(['大西洋', '北冰洋']); note(`${CREDIT}<br>按平均流速推算；海雾范围为示意`); flow({ count: 2400, box: { lat: 50, lon: -48, dlat: 16, dlon: 26 }, share: .8, width: 5.5, opacity: .7 }); named(['labrador', 'gulf'], { w: 1.8 }); stage.label({ text: '纽芬兰岛', lat: 48.6, lon: -56, cls: 'strong' });
        const fog = layer(paint(document.createElement('canvas'), (i, j) => { const la = 89.75 - i * .5, lo = -179.75 + j * .5, d = Math.hypot((la - 45.5) / 4.5, (lo + 50) / 7.5), n = .75 + .25 * Math.sin(la * 2.3 + lo) * Math.cos(lo * 1.7 - la * .6); return d < 1.35 && sea().at(la, lo) ? [240, 245, 250, 235 * Math.max(0, 1 - (d / 1.35) ** 2) * n] : null; }), 0); let foggy = true, next = 0, k = 0, on = true; fog.fade(.95, 2);
        const tag = stage.label({ text: '多海雾', lat: 43.2, lon: -46, cls: 'tag', color: '#eef4f9', textColor: '#23364c' }), r = clock('冰山漂流', '0 天'), D = drifters({ rate: 14, jitter: .1, limit: 12, onTime: (d) => r.set(`${d} 天`) }), rnd = O.random(21), drop = () => D.drop(60 + rnd() * 1.4, -61.6 + rnd() * 2, { icon: ICE, seed: 100 + k++ }); drop();
        stage.tick(() => { if (!on) return; if (D.days > next + 22) { next = D.days; drop(); } for (const e of D.list.slice()) { const T = sst(0).at(e.la, e.lo), m = Math.max(0, Math.min(1, (13 - T) / 7)); e.mark.el && (e.mark.el.style.opacity = m); if (m <= .02) D.take(e); } });
        const p = playButton(true, (v) => { on = D.playing = v; }), t = toggle('海雾', true, (v) => { foggy = v; fog.fade(foggy ? .95 : 0, .6); tag.show(v); }); shell.controls(facts(['对航行的影响', '冰山和海雾都威胁船只安全。1912 年，泰坦尼克号就在这片海区撞上冰山沉没']), grid(2, p, t));
      },
    },
    {
      title: '洋流把污染物\n带向远处', text: '<p>点一下海面，倒下一片污染物。洋流使它变淡，<b>加快净化</b>；同时也把它带到别处，<b>扩大污染范围</b>。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 28, lon: -68, fit: 1.05 }); places(); note(`${CREDIT}<br>按平均流速推算，加入了涡旋的随机扰动`); flow({ opacity: .5, width: 4.5 }); const N = 260, P = stage.points(Array.from({ length: N }, () => ({ lat: 0, lon: 0, size: 13, color: '#ff8fd0' })), { opacity: .9, soft: true, r: 1.01 }), E = []; let day = 0, run = 0, on = true, rate = 20, acc = 0, o = null;
        const r = clock('倒入以后', '0 天'), far = readout('最远漂到', '0 千米'), home = stage.label({ text: '倒入的地方', lat: 0, lon: 0, cls: 'dot strong', color: '#ffc846' });
        const show = () => { let m = 0; E.forEach((e, i) => { P.data[i * 3] = e.la; P.data[i * 3 + 1] = e.lo; m = Math.max(m, Math.hypot(e.la - o[0], (((e.lo - o[1] + 540) % 360) - 180) * Math.cos(o[0] * O.D2R)) * O.KM); }); P.update(); r.set(day < 60 ? `${day} 天` : span(day)); far.set(`${(Math.round(m / 50) * 50).toLocaleString('en-US').replace(',', ' ')} 千米`); };
        const spill = (la, lo) => { const q = O.random(5); o = [la, lo]; E.length = 0; for (let i = 0; i < N; i++) E.push({ la, lo, rnd: O.random(Math.floor(q() * 1e6) + 1) }); day = run = 0; home.lat = la; home.lon = lo; on = true; p.put(true); show(); };
        stage.onTap((q) => { if (q && sea().at(q.lat, q.lon)) spill(q.lat, q.lon); });
        stage.tick((dt) => { if (!on || !o) return; run += dt * rate; let n = 0; while (run >= 1 && n++ < 8) { run--; day++; const f = sea(); for (const e of E) O.drift(f, e, 1, { jitter: .3, rnd: e.rnd }); } acc += dt; if (acc > .05) { acc = 0; show(); } if (day >= 730) { on = false; p.put(false); } });
        const p = playButton(true, (v) => { if (v && day >= 730) spill(...o); else on = v; }); shell.controls(far, slider({ label: '快慢', min: 5, max: 60, step: 5, value: 20, format: (v) => `1 秒漂 ${v} 天`, onInput: (v) => { rate = v; } }), grid(2, p, button('从头再放', () => spill(...o), { icon: 'reset' })), grid(2, button('墨西哥湾', () => { go({ lat: 28, lon: -68, fit: 1.05 }); spill(27.5, -88); }), button('北太平洋西部', () => { go({ lat: 34, lon: 168, fit: 1.05 }); spill(34, 146); }))); spill(27.5, -88);
      },
    },
  ],
};
