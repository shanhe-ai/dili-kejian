import { segmented } from '../../../shared/shell/ui.js';
import { ctx, C, P, note, verdict, reflat, playback } from '../common.js';
import { world, view, ground, slope } from '../world.js';
import { ring, loop } from '../flow.js';
import { svg, text, map, groundSvg, cell, hl, sign, sunSvg, moonSvg } from '../flat.js';

const LANES = [.50, .04, -.40];
/** 山坡实际起伏里最高的一排，气流从它上面走 */
const bed = (() => { let t = null; return (x) => { if (!t) t = Array.from({ length: 121 }, (_, i) => Math.max(...LANES.map((z) => ground('valley', -1.5 + i / 40, z)))); let s = 0, n = 0; const c = (x + 1.5) * 40; for (let i = Math.max(0, Math.round(c) - 4); i <= Math.min(120, Math.round(c) + 4); i++) { s += t[i]; n++; } return s / n + .03; }; })();
const V = 1.06, M0 = .32;
/**
 * 三个例子。cells(夜)：每一圈环流的热处和冷处；warm(夜)：哪些地点热。spots：[名字, x, 高度, 说法]，说法是冷、热两个词，省略时就写“冷”“热”
 * wind(夜)：[风名, 标签位置, 旗子朝向（1 向右，−1 向左）]
 */
const CASES = {
  coast: {
    name: '海陆风', kind: 'coast', cells: (n) => [n ? { hot: -.82, cold: .82 } : { hot: .82, cold: -.82 }], spots: [['海洋', -.95, -.17], ['陆地', .95, -.17]], warm: (n) => (n ? [1, 0] : [0, 1]), hi: .93, flag: [.16, .30],
    wind: (n) => (n ? ['陆风', [0, .27], -1] : ['海风', [0, .27], 1]), why: (n) => (n ? '夜晚，陆地降温快，海洋降温慢，陆地比海洋冷。近地面陆地气压高，风从陆地吹向海洋，叫陆风。' : '白天，陆地升温快，海洋升温慢，陆地比海洋热。近地面陆地气压低，风从海洋吹向陆地，叫海风。'),
  },
  valley: {
    name: '山谷风', kind: 'valley', cells: (n) => [-1, 1].map((s) => (n ? { hot: s * M0, cold: s * V } : { hot: s * V, cold: s * M0 })), spots: [['山坡', -1.24, .30], ['山谷上空', 0, .56, ['较冷', '较暖']], ['山坡', 1.24, .30]], warm: (n) => (n ? [0, 1, 0] : [1, 0, 1]), hi: 1.22, floor: bed, flatFloor: slope, flag: [.50, .46],
    wind: (n) => (n ? ['山风', [.60, .60], -1] : ['谷风', [.60, .60], 1]), why: (n) => (n ? '夜晚，山坡上的空气降温快，比山谷上空同一高度的空气冷，沿山坡下沉，风从山坡吹向山谷，叫山风。' : '白天，山坡上的空气升温快，比山谷上空同一高度的空气热，沿山坡上升，风从山谷吹向山坡，叫谷风。'),
  },
  city: {
    name: '城市热岛环流', kind: 'city', cells: () => [{ hot: -.17, cold: -1.14 }, { hot: .17, cold: 1.14 }], spots: [['郊区', -1.14, -.17], ['城市', 0, -.17], ['郊区', 1.14, -.17]], warm: () => [0, 1, 0], hi: .95, flag: [.72, .48],
    wind: () => ['风吹向城市', [.70, .70], -1], why: (n) => `城市人口多、建筑密集，生产、生活和交通放出大量热，气温比郊区高，像一座“热岛”。${n ? '夜晚建筑慢慢放热，城区仍比郊区热，' : ''}近地面风从郊区吹向城市。`,
  },
};
const S = { k: 'coast', night: false }, word = (s, hot) => (s[3] || ['冷', '热'])[hot ? 1 : 0];

function place(k, { night = false } = {}) {
  const { stage } = ctx, K = CASES[k], w = world(K.kind, { day: night ? 0 : 1 }); Object.assign(S, { k, night }); view(k === 'valley' ? { lat: 11, lon: -84, fit: 1.12, target: [0, .50, 0] } : { lat: 10, lon: -82 }); note();
  const paths = (n) => K.cells(n).map((c) => loop({ ...c, lo: k === 'valley' ? .06 : k === 'city' ? .07 : .09, hi: K.hi, floor: K.floor, r: k === 'city' ? .14 : .16 })), R = paths(night).map((p) => ring({ path: p, lanes: k === 'city' ? [.535, .0, -.535] : LANES, width: .076 }));
  const L = K.spots.map(([t, x, y, two]) => stage.label({ text: t, cls: two ? 'big two' : 'big', place: true, at: (v) => v.set(x, y, .56) })), W = stage.label({ text: '', cls: 'big', color: '#ffffff', textColor: C.dark, place: true, at: (v) => { const q = K.wind(S.night)[1]; v.set(q[0], q[1], .5); } });
  const o = { w, R };
  const tint = () => { const h = K.warm(S.night); L.forEach((l, i) => { const q = K.spots[i]; l.set(`${q[0]}：${q[3] ? '\n' : ''}${word(q, h[i])}`).color_(h[i] ? C.hot : C.cold, C.dark); }); const q = K.wind(S.night); W.set(q[0]); w.flag(K.flag[0], K.flag[1], q[2], 1); reflat(); };
  o.night = (n, dur = 1.8) => { if (n === S.night) return; S.night = n; w.sun(.62, .12, !n, n); w.day(n ? 0 : 1, dur); R.forEach((r) => r.fade(0, dur * .4)); stage.tween('swap', dur * .55, () => {}, { done: () => { paths(S.night).forEach((p, i) => R[i].set(p)); R.forEach((r) => r.fade(1, dur * .5)); tint(); } }); };
  w.sun(.62, .12, !night, night); tint(); return o;
}

/** 平面图：地面剖面、四支箭头、冷热、高低压、风名 */
function diagram() {
  const K = CASES[S.k], v = S.k === 'valley', M = map(385, v ? 780 : 742, v ? 520 : 600), n = S.night, h = K.warm(n), ff = K.flatFloor; let s = `<rect width="1260" height="912" fill="${n ? '#dfe5ee' : '#f5f8fb'}"/>` + groundSvg(K.kind, M) + (n ? moonSvg(1160, 86) : sunSvg(1160, 86));
  for (const c of K.cells(n)) s += cell({ ...c, lo: v ? .09 : .10, hi: K.hi, floor: ff }, M);
  for (const c of K.cells(n)) { const e = Math.sign(c.cold - c.hot) || 1, out = S.k === 'city' ? 0 : e, hy = (x) => (ff ? ff(x) : 0) + (v ? .20 : .06); const px = (x, d) => M.X(x) + d * 64; if (!v) { s += hl(px(c.cold, S.k === 'city' ? e : out), M.Y(hy(c.cold)), true); if (S.k !== 'city' || e > 0) s += hl(S.k === 'city' ? 630 : px(c.hot, -out), M.Y(S.k === 'city' ? .30 : hy(c.hot)), false); } }
  K.spots.forEach((q, i) => { const [t, x, y0] = q, o = { size: 34, w: 700, c: h[i] ? P.hot : P.cold }; if (q[3]) { s += text(M.X(x), M.Y(y0) - 22, t, o) + text(M.X(x), M.Y(y0) + 22, `（${word(q, h[i])}）`, o); return; } const y = v ? M.Y(slope(x)) + 70 : t === '海洋' ? 786 : 812; s += text(M.X(x), y, `${t}（${word(q, h[i])}）`, o); });
  { const q = K.wind(n)[0], at = { coast: [630, M.Y(.10) - 36], valley: [M.X(.50), M.Y(slope(.50) + .36)], city: [M.X(-.68), M.Y(.10) - 40] }[S.k]; s += text(at[0], at[1], q, { size: 38, w: 700, halo: true }); }
  return svg(s + sign(884));
}

let cur;
/** 白天和夜晚的切换，加一个自动播放一昼夜 */
function dayNight(say) {
  const set = (n) => { seg.put(n); cur.night(n); say(); }, seg = segmented([[false, '白天'], [true, '夜晚']], false, (n) => { p.stop(); set(n); }), p = playback({ label: '播放一昼夜', sec: 14, draw: (t) => { const n = t > .38 && t < .86; if (n !== S.night) set(n); } });
  return { seg, p, start() { seg.put(false); say(); p.play(0); } };
}
const labStep = (k, title) => ({ title, text: '', enter() {
  const { shell } = ctx; cur = place(k); const v = verdict(), d = dayNight(() => v.say(CASES[k].why(S.night))); shell.controls(v, d.seg, d.p.el); d.start(); return shell.on('reset', () => d.p.play(0));
} });

export default {
  title: '海陆风、山谷风和城市热岛', card: '海陆风、山谷风<br>和城市热岛', question: '海边和山里，白天和夜晚的风向相反', flat: diagram,
  steps: [
    labStep('coast', '海陆风：\n白天和夜晚相反'),
    labStep('valley', '山谷风：\n白天上山，夜晚下山'),
    labStep('city', '城市热岛：\n白天夜晚方向相同'),
    {
      title: '放在一起看：\n都是冷处吹向热处', text: '<p>三种风都是热力环流。近地面，风总是从冷的地方吹向热的地方。</p>',
      enter() {
        const { stage, shell } = ctx, v = verdict(), say = () => v.say(CASES[S.k].why(S.night)), three = segmented([['coast', '海陆风'], ['valley', '山谷风'], ['city', '城市热岛']], 'coast', (k) => { open(k); });
        // 换地形要先撤掉上一个画面，再重新摆；播放器也跟着重建
        const open = (k) => { stage.clear(); cur = place(k); const d = dayNight(say); shell.controls(v, three, d.seg, d.p.el); d.start(); }; open('coast'); return shell.on('reset', () => { three.put('coast'); open('coast'); });
      },
    },
  ],
};
