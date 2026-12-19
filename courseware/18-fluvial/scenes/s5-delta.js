import { Field } from '../../../shared/terrain/field.js';
import { ctx, begin, panel, timeline, tag, lerp, photo, years, picks, say, animate } from '../common.js';
import { Film, carve, channels } from '../film.js';
import { fan, floodplain, FP } from '../model.js';
import { N, NX, NZ, DX, SX, SY, at, smooth } from '../core.js';
import { page, T, P, go, lines, lens, ground, sectionSvg, INK, WATER, WATER_L, ERO, DEP, frame, path2 } from '../draw.js';
import META from '../assets/delta.json'; import PNG from '../assets/delta.png';
import y87 from '../assets/yellow1987.jpg'; import y95 from '../assets/yellow1995.jpg'; import y00 from '../assets/yellow2000.jpg'; import y05 from '../assets/yellow2005.jpg'; import y10 from '../assets/yellow2010.jpg'; import y15 from '../assets/yellow2015.jpg'; import y20 from '../assets/yellow2020.jpg'; import y25 from '../assets/yellow2025.jpg';

const PHOTO = [[1987, y87], [1995, y95], [2000, y00], [2005, y05], [2010, y10], [2015, y15], [2020, y20], [2025, y25]].map(([year, url]) => ({ year, url })), SEA = META.sea;
const SAY = { 1987: '黄河带来大量泥沙，河口的陆地伸向大海。', 1995: '河口继续向东南伸展，河道两侧都是新堆积的陆地。', 2000: '1996 年河口改道，转向东北，新的河口开始伸展。', 2005: '新河口不断向海推进。', 2010: '旧河口没有泥沙补给，受海水侵蚀，逐渐后退。', 2015: '新河口两侧的植被明显增多，北端略向北伸展。', 2020: '新河口又分出汊道。', 2025: '新河口继续伸展，旧河口比 1995 年短了很多。' };
let film = null; const S = { t: 0 };
function setDelta(t) {
  const { L } = ctx; film.at(t); L.clear(); L.h.set(film.h); L.fresh.set(film.fresh); for (let k = 0; k < N; k++) { if (L.h[k] < SEA) { L.water[k] = SEA; L.fx[k] = .12; L.fy[k] = .05; } L.base[k] = Math.min(L.h[k], .150 + .012 * (1 - (k % NX) * DX / SX)); }
  for (const b of channels(META.branches, t, film.h, SEA)) carve(L, b.pts, { w: b.w, level: SEA + .0012, depth: .028, flow: 1, bend: 0, reach: 1.5, soft: .8, sand: .5 }); ctx.block.set(L); S.t = t;
}
const DV = { az: 34, el: 38, fit: .95, ty: .03, offX: 1, offY: 2 };
const openDelta = (cam, o) => begin({ ...DV, ...cam }, { theme: 'delta', floor: .05, trees: { density: .35, size: .018, oak: true }, ...o });
/** 洪水的涨落：第三阶段里涨落两次 */
const floodOf = (t) => (t < 1 ? .34 : t < 2 ? .34 * (1 - smooth(1, 1.35, t)) : t < 3 ? .5 - .5 * Math.cos((t - 2) * 4 * Math.PI) : 0);
function setPlain(t, f = floodOf(t)) { const r = floodplain(ctx.L, t, f); ctx.block.set(ctx.L); S.f = r; return r; }
const PV = { az: 14, el: 27, fit: 1.0, ty: .10, offX: 1, offY: 2 }, openPlain = (cam) => begin({ ...PV, ...cam }, { trees: { density: .5, size: .024, oak: true }, floor: .03 });
const frontSec = () => { const r = []; for (let i = 0; i <= 160; i++) r.push([SX * i / 160, at(ctx.L.h, SX * i / 160, SY)]); return r; };

// ---------- 平面图 ----------
const coast = {};
function coastAt(t) { if (!coast[t]) { film.at(t); coast[t] = new Field({ w: NX, h: NZ, data: film.h.slice(), width: SX, height: SY }).contour(SEA - .0004, { tol: .003, minLen: .25 }).map((c) => c.pts); } return coast[t]; }
function deltaPlan(k, ox, oy, t, old = []) { const M = (p) => [ox + p[0] * k, oy + p[1] * k]; film.at(t); const h0 = film.h, rivers = channels(META.branches, t, h0, SEA), rows = []; for (let j = 0; j < NZ; j += 3) { let s = null; for (let i = 0; i <= NX; i += 2) { const land = i < NX && h0[j * NX + Math.min(i, NX - 1)] >= SEA - .0004; if (land && s === null) s = i; if (!land && s !== null) { rows.push(`M${(ox + s * DX * k).toFixed(1)} ${(oy + j * DX * k).toFixed(1)}h${((i - s) * DX * k).toFixed(1)}`); s = null; } } } let b = `<path d="${rows.join('')}" stroke="#f0dca6" stroke-width="${(3 * DX * k + 1.5).toFixed(1)}" fill="none"/>`; b += coastAt(t).map((l) => P(l.map(M), { w: 4 })).join(''); old.forEach((o) => { b += coastAt(o).map((l) => P(l.map(M), { w: 4, dash: '16 10', s: ERO })).join(''); }); rivers.forEach((q) => { b += P(path2(q.pts, k, ox, oy), { s: WATER_L, w: Math.max(3, q.w * k * .8) }); }); return b; }
const flatGrow = () => page('三角洲的形成（俯视图）', [.02, .45, 1].map((t, i) => { const k = 216, x = 40 + i * 400; return frame(x, 220, 380, SY * k, deltaPlan(k, x - 40, 220, t), WATER) + T(x + 190, 560, ['河流入海', '河口泥沙堆积', '汊道增多，陆地向海伸展'][i], { size: 32, w: 600, a: 'middle' }); }).join('') + lines(50, 680, ['条件：泥沙多；入海处水下坡度平缓；入海后流速减慢'], { size: 32 }));
const flatBig = () => page('三角洲（俯视图）', frame(60, 110, 1140, 640, deltaPlan(570, 60, 90, 1, [.02]), WATER) + T(150, 200, '陆地', { size: 34, w: 600 }) + T(1160, 180, '海洋', { size: 34, w: 600, a: 'end' }) + P([[70, 800], [150, 800]], { dash: '16 10', s: ERO }) + T(166, 811, '原来的海岸线', { size: 30 }));
function flatSort() {
  const top = [[60, 330], [420, 340], [520, 352], [640, 420], [800, 520], [980, 610], [1200, 660]], old = [[60, 400], [420, 470], [640, 590], [800, 650], [980, 690], [1200, 710]]; let b = P([[430, 346], [1200, 346], [1200, 700], [420, 700]], { f: WATER, z: 1 }) + P([...top, ...old.slice().reverse()], { f: '#f0dca6', z: 1 }) + P([...top, ...old.slice().reverse()], { f: 'url(#dots)', z: 1, s: DEP, w: 3 }) + ground(old, 780) + P(top, { w: 6 });
  return page('三角洲的剖面：颗粒由粗变细', b + T(120, 290, '陆地', { size: 34, w: 600 }) + T(1160, 330, '海洋', { size: 34, w: 600, a: 'end' }) + go(160, 220, 400, 220, 'w', 9) + T(180, 190, '河水流向', { size: 30 }) + T(480, 480, '沙', { size: 36, w: 700, a: 'middle', halo: '#f0dca6' }) + T(740, 580, '粉沙', { size: 36, w: 700, a: 'middle', halo: '#f0dca6' }) + T(1040, 680, '黏土', { size: 34, w: 700, a: 'middle', halo: '#f0dca6' }));
}
function flatPlain() {
  const S4 = [['水下堆积', 0], ['枯水季节露出水面', 1], ['洪水季节继续堆积', 2], ['河流改道，河漫滩被废弃，连成平原', 3]]; return page('河漫滩平原的形成（横剖面）', S4.map(([t, i]) => {
    const x = 50 + (i % 2) * 600, y = 130 + (i >> 1) * 370, f = ctxSection(i), lv = [150, 176, 104, 176][i], X = (v) => x + v / 2 * 560, Y = (v) => y + 250 - (v - .08) / .2 * 220; void lv; const L = f.h.map((p) => [X(p[0]), Y(p[1])]), R = f.b.map((p) => [X(p[0]), Y(p[1])]); let b = P([...L, [x + 560, y + 262], [x, y + 262]], { f: '#f0dca6', z: 1 }) + P([...R, [x + 560, y + 262], [x, y + 262]], { f: '#d9c5a3', z: 1 }) + P([...R, [x + 560, y + 262], [x, y + 262]], { f: 'url(#rock)', z: 1 }); const wl = Y(f.lev), w = L.filter((p) => p[1] > wl); if (w.length) b = `<rect x="${w[0][0]}" y="${wl}" width="${w[w.length - 1][0] - w[0][0]}" height="${y + 262 - wl}" fill="${WATER}"/>` + b; return frame(x, y - 10, 560, 272, b + P(L, { w: 5 }), '#fbfaf4') + T(x, y + 306, `${i + 1}．${t}`, { size: i === 3 ? 30 : 33, w: 600 });
  }).join(''));
}
/** 平面图用的剖面：临时算一遍模型，不影响正在显示的画面 */
const secs = []; let spare = null;
function ctxSection(i) { if (secs[i]) return secs[i]; spare = spare || Object.fromEntries(['h', 'base', 'water', 'fresh', 'fx', 'fy', 'veg', 'farm', 'ero', 'dep', 'coarse', 'wet'].map((k) => [k, new Float32Array(N)])); spare.clear = () => { for (const k in spare) if (k !== 'clear') spare[k].fill(k === 'water' ? -9 : 0); }; const t = [.9, 1.7, 2.75, 4][i], r = floodplain(spare, t, floodOf([.9, 1.7, 2.75, 4][i])), g = (a) => Array.from({ length: 101 }, (_, k) => [SX * k / 100, at(a, SX * k / 100, SY)]); return (secs[i] = { h: g(spare.h), b: g(spare.base), lev: r.lev }); }
function flatKinds() {
  let b = P([[60, 120], [300, 120], [330, 260], [290, 420], [330, 560], [290, 700], [320, 800], [60, 800]], { f: '#c9b08a', z: 1 }) + P([[60, 120], [300, 120], [330, 260], [290, 420], [330, 560], [290, 700], [320, 800], [60, 800]], { f: 'url(#rock)', z: 1 }); b += `<path d="M1000 120C960 260 990 320 1010 380C1090 400 1110 440 1112 470C1110 510 1080 540 1010 560C980 640 1000 720 980 800H1200V120Z" fill="${WATER}" stroke="${INK}" stroke-width="4"/>`;
  const FANS = [250, 460, 670], fanD = (y) => `M305 ${y}L412 ${y - 122}Q482 ${y} 412 ${y + 122}Z`; b += FANS.map((y) => `<path d="${fanD(y)}" fill="#f0dca6" stroke="${DEP}" stroke-width="8" stroke-linejoin="round"/>`).join('') + FANS.map((y) => `<path d="${fanD(y)}" fill="#f0dca6"/>`).join(''); b += `<path d="M420 440C520 400 600 420 700 440S880 420 1000 400L1000 540C880 520 800 530 700 530S520 520 420 490Z" fill="#dfe6a8" stroke="${DEP}" stroke-width="3"/>` + `<path d="M1000 400L1112 440Q1126 470 1112 505L1000 540Z" fill="#f0dca6" stroke="${DEP}" stroke-width="4"/>` + P([[70, 470], [200, 450], [310, 460], [470, 450], [560, 490], [660, 450], [760, 500], [870, 450], [960, 474], [1110, 470]], { c: 1, s: WATER_L, w: 11 }) + P([[1000, 472], [1060, 440], [1104, 430]], { s: WATER_L, w: 6 }) + P([[1000, 472], [1060, 500], [1100, 515]], { s: WATER_L, w: 6 }); for (const y of [250, 670]) b += P([[70, y - 10], [200, y + 10], [306, y], [440, y + 10]], { c: 1, s: WATER_L, w: 7 });
  return page('冲积平原的三种类型', frame(60, 120, 1140, 680, b) + T(490, 200, '山前冲积平原', { size: 34, w: 700, halo: '#eef3e2' }) + T(700, 600, '河漫滩平原', { size: 34, w: 700, a: 'middle', halo: '#eef3e2' }) + T(1186, 330, '三角洲平原', { size: 34, w: 700, a: 'end', halo: WATER }) + P([[1080, 346], [1034, 424]], { w: 4 }) + `<circle cx="1032" cy="427" r="8" fill="${INK}"/>` + P([[482, 212], [442, 232]], { w: 4 }) + `<circle cx="440" cy="233" r="8" fill="${INK}"/>` + T(90, 170, '山地', { size: 32, w: 600, halo: '#c9b08a' }) + T(1180, 170, '海洋', { size: 32, w: 600, a: 'end' }));
}

const scene = {
  title: '河漫滩和三角洲', card: '河漫滩<br>和三角洲', question: '泥沙堆积，陆地一点点“长”出来',
  async prepare() { film = await Film.load(PNG, META); META.branches.forEach((b) => { b.pts = Float32Array.from(b.pts); }); },
  flat: (step) => { const r = [flatBig, flatGrow, flatBig, flatSort, flatPlain, flatKinds][step](); return r; },
  steps: [
    {
      title: '黄河口的陆地，\n向大海伸展', text: '<p>同一片河口、不同年份的卫星影像。黄河泥沙多，河口的陆地变化很快。</p>',
      enter() { const ph = photo(PHOTO, { km: 38.8, bar: 10, credit: '影像：Landsat，USGS、NASA' }), box = say(), y = years(ph, PHOTO, { on: (i) => box.set(`<b>${PHOTO[i].year} 年</b>：${SAY[PHOTO[i].year]}`), wait: 2200 }); ctx.shell.controls(box, y.slider, y.button); y.play(); },
    },
    {
      title: '三角洲这样\n形成', text: '<p>河流入海处水下坡度<b>平缓</b>，入海后流速<b>减慢</b>，大量<b>泥沙</b>在河口堆积，露出水面，河道在上面不断分汊，陆地向海伸展。</p>',
      enter() { openDelta(); const a = tag('原来的海岸', .5, .16, { color: '#b9c8e0' }), b = tag('三角洲', 1.1, .62, { shown: false }); timeline([{ name: '入海口', to: .12 }, { name: '泥沙堆积', to: .5 }, { name: '分汊、伸展', to: 1 }], { speed: .085, on(t) { setDelta(t); b.show(t > .55); a.show(t > .1); } }).play(); },
    },
    {
      title: '来沙越多，\n陆地长得越快', text: '<p>让三条河流流过<b>同样长</b>的时间，比较来沙多少对三角洲的影响。</p>',
      enter() { openDelta({ az: 20, el: 48 }); const box = say(); let cur = 0; setDelta(0); ctx.shell.controls(box, picks([{ name: '来沙少', to: .2, t: '泥沙少，堆积得慢，只在河口长出一小块陆地。' }, { name: '来沙中等', to: .52, t: '陆地向海伸展，分汊的河道增多。' }, { name: '来沙多', to: 1, t: '泥沙大量堆积，三角洲迅速扩大。' }], (it) => { box.set(`<b>${it.name}</b>：${it.t}`); animate(6, (k) => { cur = it.to * k; setDelta(cur); }, null, 'grow'); }, { cols: 3, first: 2 })); },
    },
    {
      title: '由河口向海，\n颗粒由粗变细', text: '<p>离河口越远，水流越慢。粗的沙先沉下来，细的粉沙、黏土被带到更远的海里。</p>',
      enter() {
        openDelta({ az: 14, el: 48, fit: .84, offX: -10, offY: 10 }); setDelta(.62); const p = panel('', { w: 44 }); let m = null; const box = say(); p.body.insertAdjacentHTML('afterend', '<div class="fl-cap">放大示意，颗粒大小未按比例</div>');
        ctx.shell.controls(box, picks([{ name: '河口附近', g: '沙', r: 17, x: .86, y: .62, t: '流速刚开始减慢，较粗的沙先沉积。' }, { name: '向海一侧', g: '粉沙', r: 9, x: 1.24, y: .74, t: '流速更慢，粉沙沉积。' }, { name: '离岸较远', g: '黏土', r: 4.5, x: 1.52, y: 1.0, t: '水流很慢，最细的黏土才沉下来。' }], (it) => { p.title(`${it.name}：${it.g}`); p.draw(`<svg viewBox="0 0 440 400">${lens(220, 205, 180, it.r, 8)}</svg>`); box.set(`<b>${it.g}</b>：${it.t}`); if (m) m.remove(); m = tag(it.g, it.x, it.y, { e: Math.max(SEA, at(ctx.L.h, it.x, it.y)) }); }));
      },
    },
    {
      title: '洪水一次次堆积，\n形成河漫滩', text: '<p>凸岸先在水下堆积；<b>枯水季节</b>露出水面，成为河漫滩；<b>洪水季节</b>被淹没，又盖上一层泥沙。河流改道或继续向下侵蚀以后，河漫滩被<b>废弃</b>；多个被废弃的河漫滩连在一起，就是河漫滩平原。</p>',
      enter() {
        openPlain(); const p = panel('河流的横剖面', { w: 50 }), a = tag('凸岸', .62, .9), l = tag('河漫滩', .86, .95, { color: '#57d18c', shown: false }), w = tag('洪水', 1.0, .4, { color: '#5ccbff', shown: false });
        timeline(FP.stages.map((name, i) => ({ name, to: i + 1 })), { speed: .27, on(t) { const r = setPlain(t), f = floodOf(t); p.draw(sectionSvg(frontSec(), { w: 480, h: 210, y0: .07, y1: .30, level: r.lev })); const x = lerp(.62, .95, smooth(0, 4, t)); l.move(x, .95, at(ctx.L.h, x, .95)).show(t > 1.25 && f < .4); a.show(t < 1.25); w.move(1.0, .4, r.lev).show(t > 2 && f > .55); } }).play();
      },
    },
    {
      title: '冲积平原的\n三种类型', text: '<p>被河流搬运的泥沙沉积下来，形成地势平坦的<b>冲积平原</b>。按所在的位置，分成三种。</p>',
      enter() {
        const box = say(), show = { a() { begin({ az: 66, el: 36, fit: .9, ty: .08, offX: 2, offY: 2 }, { over: { uGrassA: '#93985a', uGrassB: '#b3ad6c', uForest: '#6f7f45', uDry: .3 }, floor: .02, trees: { density: .35, size: .02 } }); fan(ctx.L, { vol: 1, turn: 12, apexes: [.16, .47, .79, 1.10], size: .78 }); ctx.block.set(ctx.L); }, b() { openPlain({ fit: .92 }); setPlain(4, 0); }, c() { openDelta({ fit: .9 }); setDelta(1); } };
        ctx.shell.controls(box, picks([{ name: '山前冲积平原', k: 'a', t: '在山前，由许多冲积扇连接而成。' }, { name: '河漫滩平原', k: 'b', t: '在河流中下游，由许多河漫滩连接而成，是冲积平原的主体。' }, { name: '三角洲平原', k: 'c', t: '在河流入海口附近，由三角洲发育而成。' }], (it) => { box.set(`<b>${it.name}</b>：${it.t}`); document.querySelectorAll('.fl-note').forEach((e) => e.remove()); show[it.k](); }));
      },
    },
  ],
};
export default scene;
