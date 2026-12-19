import { slider, player } from '../../../shared/shell/ui.js';
import { ctx, begin, tag, lerp, clamp, h, button, picks, say, animate } from '../common.js';
import { SITE, site, judge, settle, under, drowned, PLAIN, plainland, village, along } from '../model.js';
import { V, loadValley, setValley } from '../valley.js';
import { SX, SY, at, smooth } from '../core.js';
import { page, T, P, go, lines, ground, INK, WATER, WATER_L, frame } from '../draw.js';

const VIEW = { az: 18, el: 36, fit: .98, ty: .07, offX: 1, offY: 1 }, S = { flood: SITE.level, farm: 1, glow: 0 };
function set(v) { Object.assign(S, v); site(ctx.L, S); ctx.block.set(ctx.L); }
function open(v, cam, o) { begin({ ...VIEW, ...cam }, { trees: { density: .5, size: .024, oak: true }, floor: .04, ...o }); Object.assign(S, { flood: SITE.level, farm: 1, glow: 0 }, v); set({}); }
/** 水位滑块和“播放洪水”：涨上来再退下去 */
function floodUi(on, hi = SITE.max) {
  const name = (v) => (v < .12 ? '平时' : lerp(SITE.level, SITE.max, v) <= SITE.years + 1e-6 ? '一般洪水' : '大洪水'), lv = (v) => lerp(SITE.level, hi, v), put = (v) => { sl.set(v); on(lv(v), v); }; let run = null;
  const sl = slider({ label: '河水水位', min: 0, max: 1, step: .02, value: 0, format: name, ends: ['平时', '大洪水'], onInput: (v) => { stop(); on(lv(v), v); } }), stop = () => { run = null; b.put(false); }, b = player('播放洪水', false, (v) => { run = v ? (run === null ? 0 : run) : null; }, { kind: 'primary' });
  ctx.view.tick((dt) => { if (run === null) return; run += dt / 9; if (run >= 1) { put(0); stop(); return; } put(run < .45 ? smooth(0, .45, run) : run < .62 ? 1 : 1 - smooth(.62, 1, run)); }); return { slider: sl, button: b, play() { run = 0; b.put(true); } };
}
const line = () => SITE.line, riverAt = (s, d = 0) => along(line(), s, d);
/** 来往的船 */
function sail(n = 3, w = .012) { const M = line().length / 2, q = Array.from({ length: n }, (_, i) => ({ s: 8 + i * (M - 16) / n, d: i % 2 ? w : -w, v: i % 2 ? -1 : 1 })); ctx.view.tick((dt) => { q.forEach((b) => { b.s += b.v * dt * 3.2; if (b.s > M - 6) b.s = 5; if (b.s < 5) b.s = M - 6; }); ctx.block.boats(q.map((b) => { const p = riverAt(b.s, b.d); return { x: p.x, y: p.y, h: S.flood - .002, s: .028, a: Math.atan2(-p.ty * b.v, p.tx * b.v) }; })); }); }

// ---------- 平面图 ----------
const hut = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-20 0V-24H20V0Z" fill="#f7efe0" stroke="${INK}" stroke-width="3"/><path d="M-27 -22L0 -46L27 -22Z" fill="#b04a32" stroke="${INK}" stroke-width="3"/></g>`;
function flatValley(flood) {
  const f = [[60, 200], [150, 330], [240, 470], [290, 540], [470, 552], [500, 600], [600, 600], [630, 552], [790, 546], [850, 478], [1200, 464]], lv = flood ? 500 : 566; let b = P([[60, lv], [1200, lv], [1200, 640], [60, 640]], { f: WATER, z: 1 }) + ground(f, 760); b += hut(720, 546) + hut(950, 474) + hut(1010, 472) + hut(290, 520, .9);
  return page(flood ? '洪水时' : '河边的村落（剖面图）', b + T(550, lv - 14, flood ? '洪水位' : '河流', { size: 32, a: 'middle', c: '#1f5f8d', w: 600 }) + T(720, 680, '河漫滩', { size: 34, w: 600, a: 'middle', halo: '#d9c5a3' }) + T(1010, 590, '地势较高的平地', { size: 34, w: 600, a: 'middle', halo: '#d9c5a3' }) + T(150, 640, '陡坡', { size: 34, w: 600, halo: '#d9c5a3' }) + lines(60, 815, [flood ? '河漫滩上的村落被淹；较高处平地上的村落淹不到。' : '离河近，取水、耕种、行船方便；但河漫滩在洪水时会被淹没。'], { size: 32 }));
}
function flatMount() {
  const f = [[60, 140], [200, 300], [330, 480], [400, 540], [470, 560], [580, 566], [600, 610], [680, 610], [700, 566], [820, 560], [890, 536], [950, 470], [1080, 300], [1200, 160]]; return page('山区河谷的聚落（剖面图）', P([[580, 580], [700, 580], [700, 630], [580, 630]], { f: WATER, z: 1 }) + ground(f, 760) + P([[300, 548], [980, 548]], { dash: '16 10', s: WATER_L, w: 4 }) + T(640, 530, '洪水位', { size: 30, c: '#1f5f8d', a: 'middle' }) + hut(388, 536) + hut(884, 538) + T(640, 690, '冲积平原', { size: 34, w: 600, a: 'middle', halo: '#d9c5a3' }) + T(200, 480, '山坡', { size: 34, w: 600, halo: '#d9c5a3' }) + go(300, 300, 372, 470, 'k', 5) + T(170, 270, '村落在平原向山坡过渡的地方', { size: 32 }).replace('x="170"', 'x="280"') + lines(60, 815, ['高于洪水位，又靠近耕地和水源；还要避开滑坡、崩塌、泥石流多的地方。'], { size: 32 }));
}
const flatPlainland = () => page('耕地的分布与村落的规模（俯视图）', ['big', 'net'].map((k, n) => {
  const q = PLAIN[k], x = 50 + n * 600, y = 140, s = 280; let b = '<rect x="0" y="0" width="1260" height="912" fill="#dfe6a8"/>'; for (const [l, v] of [[q.rivers, 0], [q.cross || [], 1]]) for (const r of l) { const p = []; for (let t = -.05; t <= (v ? 2.1 : 2.05); t += .05) p.push(v ? [x + r.f(t) * s, y + t * s] : [x + t * s, y + r.f(t) * s * 1.5]); b += P(p, { c: 1, s: WATER_L, w: r.w * s * 1.1 }); } q.towns.forEach(([tx, ty, m]) => { b += `<circle cx="${x + tx * s}" cy="${y + ty * s * 1.5}" r="${5.2 * Math.sqrt(m)}" fill="#b04a32" stroke="${INK}" stroke-width="3"/>`; }); return frame(x, y, 560, 525, b, '#dfe6a8') + T(x + 280, y + 580, ['耕地连片：村落大，数量少', '河网密布：村落小，数量多'][n], { size: 34, w: 600, a: 'middle' });
}).join('') + lines(50, 800, ['例如：华北平原的村落规模较大，江南水乡的村落规模较小。'], { size: 32 }));

/** 一个村落：中心的位置和它的房子。A 是河边的村，B 是高处的村 */
const place = (x, y, i = 0, n = 15) => ({ x, y, huts: settle(x, y, n, i + 1) }), placeA = () => place(.78, .74), placeB = () => place(1.06, .98, 1);
/** 被淹的房子换颜色；改水位以前先调用 */
const soak = (list) => list.forEach((v) => v.huts.forEach((o) => { o.wet = under(o, S.flood); })), houses = (list) => { soak(list); ctx.block.houses(list.flatMap((v) => v.huts)); }, flood = (list, level) => { S.flood = level; soak(list); set({}); };
const wetAt = (v) => drowned(v.huts, S.flood), SOAK = ['', '：部分被淹', '：被淹'];

const scene = {
  title: '河流地貌与聚落', card: '河流地貌<br>与聚落', question: '村落喜欢靠近河流，又要避开洪水', prepare: loadValley,
  flat: (step) => (step === 0 ? flatValley(false) : step < 3 ? flatValley(true) : step === 3 ? flatMount() : flatPlainland()),
  steps: [
    {
      title: '人们喜欢\n住在河边', text: '<p>河流沿岸的平地，给人们的生产和生活带来许多方便。点一点，看每一种好处。</p>',
      enter() {
        open({}); const B = placeB(); houses([B, place(.44, .96, 1), place(1.62, .95, 2)]); sail(); const box = say(); let t = []; const lab = (...a) => { t.forEach((l) => l.remove()); t = a.map(([s, x, y, c]) => tag(s, x, y, { color: c })); }, glow = (v) => animate(.6, (k) => set({ glow: lerp(S.glow, v, k) }), null, 'glow');
        ctx.shell.controls(box, picks([{ name: '耕地', t: '河漫滩等冲积平原，地势平坦，土壤肥沃，适合耕种。', f() { glow(1); lab(['平坦肥沃的耕地', .60, .84, '#ffc846']); } }, { name: '用水', t: '离河近，生活用水、灌溉用水都方便。', f() { glow(0); const p = riverAt(52); lab(['取水方便', p.x, p.y, '#5ccbff']); } }, { name: '交通', t: '河上可以行船，方便来往和运输。', f() { glow(0); const p = riverAt(28); lab(['水上运输', p.x, p.y, '#57d18c']); } }], (it) => { box.set(`<b>${it.name}</b>：${it.t}`); it.f(); }, { cols: 3 }));
      },
    },
    {
      title: '离河太近，\n会被洪水淹没', text: '<p>洪水时，河漫滩被淹没。住在地势<b>较高</b>的地方，离河不远，又淹不到。</p>',
      enter() {
        open({}); const A = placeA(), B = placeB(); houses([A, B]); const la = tag('', A.x, A.y - .02, { color: '#ffc846' }), lb = tag('', B.x, B.y - .02, { color: '#57d18c' }); const on = (lv) => { flood([A, B], lv); la.set('河边的村' + SOAK[wetAt(A)]); lb.set('高处的村' + SOAK[wetAt(B)]); la.el.classList.toggle('wet', wetAt(A) > 0); }; on(SITE.level); const f = floodUi(on); ctx.shell.controls(f.slider, f.button); animate(1.3, () => {}, f.play, 'wait');
      },
    },
    {
      title: '把村落摆到\n河谷里看看', text: '<p>点地形上任何一处，就在那里建一个村落。再播放洪水，看它会怎样。</p>',
      enter() {
        open({}); const vs = [], tags = [], box = h('div.checks'), N3 = '甲乙丙'; const rows = (v) => { const R = v ? judge(v.x, v.y, v.huts).rows : [['点地形，建第一个村落', '']]; box.replaceChildren(...R.map(([a, b, k]) => h('div', null, a, h('b', { class: ['', 'mid', 'bad'][k || 0] }, b)))); };
        const names = () => tags.forEach((t, i) => t.set(`${N3[i]}村${SOAK[wetAt(vs[i])]}`)), draw = () => { houses(vs); names(); }, add = (x, y) => { x = clamp(x, .05, SX - .05); y = clamp(y, .05, SY - .05); if (judge(x, y).inRiver) return; if (vs.length === 3) { vs.shift(); tags.shift().remove(); } const v = place(x, y, vs.length, 13); vs.push(v); tags.push(tag('', v.x, v.y - .02)); draw(); rows(v); };
        ctx.view.onTap((p) => { if (p) add(p.x, p.y); }); const on = (lv) => { flood(vs, lv); names(); }, f = floodUi(on); ctx.shell.controls(box, f.slider, h('div.grid.c2', null, f.button, button('清除村落', () => { vs.length = 0; tags.splice(0).forEach((t) => t.remove()); draw(); rows(null); }))); rows(null); add(.62, .98); f.slider.classList.add('tight');
      },
    },
    {
      title: '山区河谷的村落，\n在平原与山坡之间', text: '<p>山区平地少，村落多在<b>冲积平原向山坡过渡</b>、高于洪水位的地方，把平地留作耕地，还要避开滑坡、崩塌、泥石流。</p><p class="soft">河流阶地上也常有村落，见课件《地质构造与河流阶地》。</p>',
      enter() {
        begin({ az: 62, el: 38, fit: .95, ty: .08, offX: 2, offY: 2 }, { trees: { density: .55, size: .02 }, floor: -.03 }); const T0 = .9, more = (L, r) => { for (let k = 0; k < L.h.length; k++) { const low = L.h[k] - r.z; if (low > .0065 && low < .020) L.farm[k] = 1; } }; setValley(T0, { more }); const z = V.z, H = ctx.L.h.slice(), pick = []; // 找河谷两侧刚高出洪水位、坡度不大的地方
        for (let x = .22; x < 1.85; x += .04) for (const dir of [1, -1]) { for (let y = dir > 0 ? .25 : 1.0; dir > 0 ? y < 1.15 : y > .1; y += dir * .01) { const a = at(H, x, y), b = at(H, x, y + dir * .05); if (dir > 0 ? (y > .62 && a > z + .030 && a < z + .055) : (y < .62 && a > z + .030 && a < z + .055)) { if (Math.abs(b - a) < .05) pick.push({ x, y, s: Math.abs(b - a) }); break; } } }
        const vs = []; pick.sort((a, b) => a.s - b.s).forEach((p) => { if (vs.length < 6 && vs.every((v) => Math.hypot(v.x - p.x, v.y - p.y) > .30)) vs.push({ ...p, n: 10 }); }); ctx.block.houses(vs.flatMap((v, i) => village(v.x, v.y, v.n, { seed: i + 1 }))); if (vs[0]) tag('村落', vs[0].x, vs[0].y - .02); const fl = floodUi((lv, v) => setValley(T0, { flood: v * .026, more })); ctx.shell.controls(fl.slider, fl.button);
      },
    },
    {
      title: '耕地连片的地方，\n村落规模较大', text: '<p>平原地区的村落，规模和耕地是否<b>连片</b>有关。换着看两种平原。</p>',
      enter() {
        begin({ az: 16, el: 46, fit: .98, ty: .05, offX: 1, offY: 1 }, { trees: { density: .22, size: .018, oak: true }, floor: .06 }); const box = say(); let l = null;
        const show = (it) => { box.set(it.t); const q = plainland(ctx.L, it.k); ctx.block.set(ctx.L); ctx.block.houses(q.towns.flatMap(([x, y, n], i) => village(x, y, n, { seed: i + 1, s: .022 }))); if (l) l.remove(); const [x, y] = q.towns[it.k === 'big' ? 1 : 7]; l = tag(it.l, x, y - .02); };
        ctx.shell.controls(box, picks([{ name: '耕地连片', k: 'big', l: '大村落', t: '<b>平坦开阔</b>：耕地连成一片，村落规模大、数量少，如华北平原。' }, { name: '河网密布', k: 'net', l: '小村落', t: '<b>耕地被河道分割</b>：村落规模小、数量多，如江南水乡。' }], show, { cols: 2 }));
      },
    },
  ],
};
export default scene;
