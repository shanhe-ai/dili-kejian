import { h, button, toggle, slider, grid } from '../../../shared/shell/ui.js';
import { llToVec, vecToLl, D2R } from '../../../shared/globe/geo.js';
import { ctx, cam, PLATE, paint, note, bytes, player } from '../common.js';
import { tex, loadMaps, loadPlate, plateAt } from '../maps.js';
import quakeUrl from '../assets/quakes.bin';
import BOUND from '../assets/boundaries.json';
import VOLC from '../assets/volcanoes.json';

const HOME = { lat: 8, lon: 150, roll: 0, fit: .86 }, Y0 = 1976, YEARS = 50;
const C = { quake: '#ffb02e', volc: '#ff4a3d', conv: '#ff6a5e' };
let Q = null, job = null;
const load = () => (job = job || Promise.all([loadMaps(), loadPlate(), bytes(quakeUrl).then((b) => {
  const n = b.byteLength / 6, la = new Int16Array(b, 0, n), lo = new Int16Array(b, n * 2, n), m = new Uint8Array(b, n * 4, n), y = new Uint8Array(b, n * 5, n); Q = { n, lat: new Float32Array(n), lon: new Float32Array(n), size: new Float32Array(n), color: new Array(n), t: new Float32Array(n), m, y };
  const ramp = ['#ffd45e', '#ffb02e', '#ff8425', '#ff5520', '#f02a2a']; // 震级越大颜色越红、点越大
  for (let i = 0; i < n; i++) { const v = m[i] / 10; Q.lat[i] = la[i] / 360; Q.lon[i] = lo[i] / 180; Q.size[i] = 2.6 + Math.pow(v - 4.6, 1.45) * 2.5; Q.color[i] = ramp[v < 5.5 ? 0 : v < 6 ? 1 : v < 7 ? 2 : v < 8 ? 3 : 4]; Q.t[i] = (i + 1) / n; }
  Q.upto = Array.from({ length: YEARS + 1 }, (_, k) => { let j = 0; while (j < n && y[j] < k) j++; return j; });
  Q.big = []; for (let i = 0; i < n; i++) if (m[i] >= 70) Q.big.push(i);
})]));
export const quakes = () => Q;

const dots = (o) => ctx.stage.points(Q, { opacity: .62, r: 1.006, ...o });
const volcanoes = () => ctx.stage.points(VOLC.map(([lat, lon]) => ({ lat, lon })), { color: C.volc, size: 15, outline: 2.4, r: 1.008, order: 5 });
/** 六大板块的界线。小板块的界线课本不讲，不画 */
function bounds({ width = 6 } = {}) {
  const { stage } = ctx, L = [], put = (k, o) => { const l = stage.lines(BOUND[k], o); L.push(l); return l; };
  for (const k of ['t', 'd', 'c']) put(k, { color: '#ffffff', width, r: 1.0045, dense: 4, order: 3 });
  return { show: (v) => L.forEach((l) => l.show(v)), grow: (d) => L.forEach((l) => l.grow(d)), fade: (v, d) => L.forEach((l) => l.fade(v, d)) };
}
const plateNames = (ids = [1, 2, 3, 4, 5, 6]) => ids.map((i) => ctx.stage.label({ text: PLATE[i].name, lat: PLATE[i].lat, lon: PLATE[i].lon, cls: 'plate', edge: .25 }));

/** 两大火山地震带的走向，沿震中密集处取点 */
export const BELT = {
  pacific: { name: '环太平洋地带', c: '#ff5a4a', path: [[-45, 167], [-38, 178], [-30, -177.5], [-20, -174], [-15.5, -173.5], [-16, 180], [-21, 170], [-13, 167], [-8, 157], [-5.5, 151], [-4, 143], [-2, 137], [1, 127], [8, 127], [14, 124.5], [23, 122], [28, 130], [34, 139], [38, 143], [45, 151], [53, 160], [53, 172], [51, -178], [53, -166], [58, -152], [60, -146], [57, -136], [50, -129], [42, -125], [36, -121], [30, -115], [22, -108], [17, -101], [13, -90], [9, -84], [4, -78], [-2, -81], [-12, -78], [-20, -71], [-33, -72], [-45, -75]] },
  medi: { name: '地中海—喜马拉雅地带', c: '#ffc846', path: [[36, -9], [36, 0], [38, 14], [37, 22], [36, 28], [38, 38], [37, 45], [32, 50], [28, 56], [28, 62], [31, 68], [36, 71], [33, 78], [29, 85], [28, 93], [24, 95], [16, 94.5], [8, 94], [0, 98], [-6, 103], [-9, 112], [-9, 121], [-6, 129], [-1, 127]] },
};
function belts() { const { stage } = ctx, o = {}; for (const k in BELT) { const b = BELT[k]; o[k] = [stage.lines([b.path], { color: b.c, width: 44, opacity: .34, r: 1.003, dense: 2 }), stage.lines([b.path], { color: b.c, width: 5, opacity: .95, r: 1.0075, dense: 2, order: 4 })]; } return o; }
const R = 500, EARTH = 6371;
/** 以某地为圆心、半径 500 千米的圆 */
function circle(lat, lon) {
  const c = llToVec(lat, lon), e = llToVec(0, lon + 90), n = llToVec(lat + 90 > 90 ? 90 - lat : lat + 90, lat > 0 ? lon + 180 : lon), k = Math.cos(R / EARTH), s = Math.sin(R / EARTH);
  return Array.from({ length: 73 }, (_, i) => { const a = i * 5 * D2R, p = vecToLl([0, 1, 2].map((j) => c[j] * k + (e[j] * Math.cos(a) + n[j] * Math.sin(a)) * s)); return [p.lat, p.lon]; });
}
let edge = null;
/** 附近 500 千米内的地震次数，以及离六大板块的边界最近多少千米 */
export function near(lat, lon) {
  if (!edge) { edge = []; for (const k in BOUND) for (const l of BOUND[k]) for (let i = 0; i + 1 < l.length; i++) { const a = llToVec(...l[i]), b = llToVec(...l[i + 1]), m = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / .015)); for (let j = 0; j <= m; j++) edge.push(a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m, a[2] + (b[2] - a[2]) * j / m); } }
  const [x, y, z] = llToVec(lat, lon), lim = Math.cos(R / EARTH); let n = 0, best = -1;
  for (let i = 0; i < Q.n; i++) { if (Math.abs(Q.lat[i] - lat) > 4.6) continue; const p = llToVec(Q.lat[i], Q.lon[i]); if (p[0] * x + p[1] * y + p[2] * z > lim) n++; }
  for (let i = 0; i < edge.length; i += 3) best = Math.max(best, edge[i] * x + edge[i + 1] * y + edge[i + 2] * z);
  return { n, km: Math.acos(Math.min(1, best)) * EARTH };
}
const SRC = '1976—2025 年 5 级以上地震，共 83 467 次';
const MINOR = '板块边界：Bird 2003（ODC-BY），按课本的六大板块归并、调整';
/** 小板块的边界密集、地震很多，但离六大板块的边界较远的几处：[南, 北, 西, 东] */
const SMALL = [[-27, -8, 160, 180], [8, 33, 137, 149], [-9, 7, 116, 129]];
const small = (lat, lon) => SMALL.some(([a, b, c, d]) => lat > a && lat < b && lon > c && lon < d);
const FAR = '这里离板块边界较远。板块内部也会发生地震，但总体上比交界地带少。', FAR_SMALL = '这一带有较小的板块，它们的边界上地震也很多。课本把小板块归入六大板块，图上没有画出。';

export default {
  title: '板块与火山地震', card: '板块与<br>火山地震', question: '火山、地震集中在板块交界地带', load,
  flat: true, onFlat: (v) => ctx.stage.unfold(v),
  steps: [
    {
      title: '地震集中在\n几条长带上', text: '<p>50 年里的 8 万多次地震排成了几条长带，海底也有。大片地区几乎没有点。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uDim: .72 }); stage.home(HOME); const p = dots(); note(SRC); let v = 0, spin = 0; stage.tick((dt) => { spin += ((play.playing ? 1 : 0) - spin) * Math.min(1, dt * 2.5); if (!stage.unfolded) stage.rig.lon -= 34 * dt * spin; });
        const play = player('grow', 10, (t) => { v = t; p.progress(t * t + 1e-7); }, () => v); p.progress(1e-7); shell.controls(play); play.start(.8);
      },
    },
    {
      title: '50 年的地震，\n一年一年打上去', text: '<p>一个点是一次地震。震级越大，点越大、越红。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uDim: .72 }); stage.home(HOME); const p = dots(); let big = null, only = false, cur = 1; const n = h('b', null, '');
        const set = (k, quiet) => { cur = k; let i = Q.upto[k]; p.progress(i / Q.n + 1e-7); if (only) { i = Q.big.filter((x) => x < i).length; big.progress(i / Q.big.length + 1e-7); } n.textContent = i.toLocaleString('en-US').replace(/,/g, ' '); if (!quiet) sl.set(k); };
        const sl = slider({ label: '年份', min: 1, max: YEARS, value: 1, format: (k) => (k > 1 ? `${Y0}—${Y0 + k - 1}` : `${Y0}`), ends: ['1976', '2025'], onInput: (k) => { play.stop(); set(k, true); } });
        const play = player('year', 12, (t) => { const k = Math.round(1 + (YEARS - 1) * t); if (k !== cur) set(k); }, () => (cur - 1) / (YEARS - 1));
        const strong = toggle('只看 7 级以上', false, (v) => { if (!big) big = stage.points(Q.big.map((i, j) => ({ lat: Q.lat[i], lon: Q.lon[i], size: Q.size[i] * 1.5, color: Q.color[i], t: (j + 1) / Q.big.length })), { opacity: .95, outline: 1.6, r: 1.007, order: 4 }); only = v; big.show(v); p.show(!v); set(cur, true); });
        shell.controls(h('div.readout', null, h('div.k', null, '已经打上的地震'), h('div.v', null, n, h('small', null, '次'))), sl, grid(2, play, strong)); set(1); note(SRC); play.start(1.4);
      },
    },
    {
      title: '火山、地震集中在\n板块的交界地带', text: '<p>地球表层由<b>板块</b>拼合而成。打开板块边界，跟地震、火山的位置对照。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uDim: .72 }); stage.home(HOME); const p = dots(), v = volcanoes(), b = bounds({}); v.show(false); b.show(false); const nt = note(SRC);
        const say = h('div.verdict', null, '先看地震，再打开板块边界。');
        shell.controls(say, grid(2, toggle('地震', true, (x) => p.show(x), { color: C.quake }), toggle('火山', false, (x) => v.show(x), { color: C.volc })),
          toggle('板块边界', false, (x) => { b.show(x); if (x) { b.grow(2.4); say.textContent = '板块边界和地震带大多重合。'; } nt.innerHTML = x ? `${SRC}<br>${MINOR}` : SRC; }, { color: '#9fb4d6' }));
      },
    },
    {
      title: '全球六大板块', text: '<p>点一个板块，显示它的名字和范围。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uDim: .9 }); stage.home({ ...HOME, lon: 120 }); const p = paint(tex, 1, PLATE, { alpha: .74, sea: .82 }); bounds({ width: 5 }); plateNames(); note(MINOR);
        const T = ['', '包括亚洲大部分和欧洲。阿拉伯半岛和印度半岛不在这个板块上。', '包括非洲和它周围的海底。', '包括北美洲、南美洲和大西洋西部。', '几乎全部是海洋。', '包括阿拉伯半岛、印度半岛、澳大利亚大陆和周围的海底。', '包括南极洲和它周围的海底。'];
        const say = h('div.verdict', null, '点一个板块。'); let cur = 0;
        const pick = (k) => { cur = cur === k ? 0 : k; p.only(cur ? [cur] : null, .14); bs.forEach((b, i) => b.put(i + 1 === cur)); say.textContent = cur ? `${PLATE[k].name}${T[k]}` : '点一个板块。'; say.style.boxShadow = cur ? `inset .9rem 0 0 ${PLATE[k].c}` : ''; };
        const bs = [1, 2, 3, 4, 5, 6].map((k) => toggle(PLATE[k].name.replace('板块', ''), false, () => { pick(k); if (cur) cam({ lat: [0, 40, 2, 15, 8, -12, -58][k], lon: [0, 85, 18, -70, -155, 95, 60][k] }, 1.5); }, { color: PLATE[k].c }));
        stage.onTap((ll) => { if (ll) pick(plateAt(ll.lat, ll.lon)); });
        shell.controls(say, grid(2, ...bs));
      },
    },
    {
      title: '两个火山、地震\n集中的地带', text: '',
      enter() {
        const { stage, shell } = ctx; stage.base({ uDim: .72 }); stage.home(HOME); dots({ opacity: .4 }); const v = volcanoes(); v.show(false); const b = belts(); note(SRC);
        const tag = { pacific: [stage.label({ text: '环太平洋地带', lat: 56, lon: 178, cls: 'tag', color: '#ff5a4a', textColor: '#230401' }), stage.label({ text: '环太平洋地带', lat: -26, lon: -80, cls: 'tag', color: '#ff5a4a', textColor: '#230401' })], medi: [stage.label({ text: '地中海—喜马拉雅地带', lat: 44, lon: 62, cls: 'tag', color: '#ffc846', textColor: '#231a02' })] };
        const say = h('div.legend', null, h('div', null, '环太平洋地带：环绕太平洋的周围。'), h('div', null, '地中海—喜马拉雅地带：从地中海向东，经喜马拉雅山脉，到东南亚。'));
        const put = (k, on) => { b[k].forEach((l) => l.show(on)); tag[k].forEach((l) => l.show(on)); if (on) b[k].forEach((l) => l.grow(2.4)); }; put('pacific', false); put('medi', false);
        shell.controls(say, toggle('环太平洋地带', false, (x) => { put('pacific', x); if (x) cam({ lat: 8, lon: 178 }, 1.6); }, { color: '#ff5a4a' }), toggle('地中海—喜马拉雅地带', false, (x) => { put('medi', x); if (x) cam({ lat: 28, lon: 72 }, 1.6); }, { color: '#ffc846' }), toggle('火山', false, (x) => v.show(x), { color: C.volc }));
      },
    },
    {
      title: '板块内部较稳定，\n交界地带较活跃', text: '<p>点地球上任意一处，画面数出附近 500 千米内 50 年来的地震次数。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uDim: .85 }); stage.home(HOME); bounds({ width: 5 }); dots({ opacity: .7 }); note(SRC);
        const L = [['安第斯山脉', -20, -68], ['巴西高原', -12, -50], ['日本群岛', 36, 138], ['西伯利亚', 62, 98], ['喜马拉雅山脉', 28.5, 85], ['德干高原', 18, 77]];
        const ring = stage.lines([[[0, 0], [0, .1]]], { color: '#ffffff', width: 5, r: 1.009, order: 6 }), tag = stage.label({ text: '', cls: 'dot real', color: '#ffffff', lat: 0, lon: 0, shown: false }), say = h('div.verdict', null, '点一个地方。'); ring.progress(0);
        const show = (lat, lon, name) => {
          const r = near(lat, lon); ring.set([circle(lat, lon)]); ring.progress(1); tag.lat = lat; tag.lon = lon; tag.set(`${name ? name + '　' : ''}${r.n} 次`); tag.show(true); bs.forEach((b, i) => b.put(L[i][0] === name));
          say.textContent = `${name || '这里'}附近，50 年里有 ${r.n} 次 5 级以上地震。${r.km < 500 ? '这里靠近板块边界。' : r.n >= 150 && small(lat, lon) ? FAR_SMALL : r.n ? FAR : '这里离板块边界较远。'}`; say.style.boxShadow = `inset .9rem 0 0 ${r.km < 500 ? C.conv : '#5ccbff'}`; stage.touch();
        };
        const bs = L.map(([t, la, lo], i) => toggle(t, false, () => { show(la, lo, t); cam({ lat: la * .8, lon: lo }, 1.5); }, { color: i % 2 ? '#5ccbff' : C.conv }));
        stage.onTap((ll) => { if (ll) show(ll.lat, ll.lon); }); shell.controls(say, grid(2, ...bs)); show(L[0][1], L[0][2], L[0][0]); cam({ lat: -16, lon: -68 }, 1.8);
      },
    },
  ],
};
