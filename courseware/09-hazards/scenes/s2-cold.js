// 场景 2：2016 年 1 月的一次真实寒潮，冷空气怎样自北向南推进。
import { button, player, slider, segmented, readout, grid, tip } from '../../../shared/shell/ui.js';
import { ctx, h, mode, note, say, clip } from '../common.js';
import { prepareGlobe, names, region, setRegion } from '../globe.js';
import { airAt, paint, AIR, DROP, rampCss, zeroLine, PLACES, when, BASE } from '../cold.js';

const SRC = '气温：ERA5 再分析资料（哥白尼气候变化服务）<br>2016 年 1 月，前后 24 小时平均，北京时间';
const HOME = { lat: 34, lon: 111, fit: 1.3 }, FLAT = { lat: 36, lon: 112, fit: 1.62 }, LAND = ['太平洋', '印度洋', '西伯利亚', '北冰洋'];
const start = (v = HOME, f = FLAT) => { const { stage } = ctx; stage.base({ uSeason: 1 }, .4); stage.home(v); setRegion(f); };

/** 会随时间变化的气温图。kind：'air' 气温，'drop' 比 20 日降了多少 */
function field(i0 = 0, kind = 'air') {
  const { stage } = ctx, cv = document.createElement('canvas'); paint(cv, i0, kind); const L = stage.layer(cv, { opacity: .8, relief: .55 }); const line = stage.lines(zeroLine(i0), { color: '#ffffff', width: 6, r: 1.006, order: 5 }), tag = stage.label({ text: '0 ℃', cls: 'tag zero', color: '#ffffff', textColor: '#12305c', lat: 30, lon: 112, shown: false });
  const bar = h('div.scale'); stage.overlay(bar); const clock = stage.overlay(h('div.big-tag.time')); let li = -9;
  const o = { i: i0, kind, zero: true,
    set(i) { o.i = i; paint(cv, i, o.kind); L.update(); if (Math.abs(i - li) > .24) { li = i; const z = zeroLine(i); line.set(z); let best = null; for (const p of z) for (const q of p) if (Math.abs(q[1] - 107) < .8 && q[0] < 45 && (!best || q[0] < best[0])) best = q; if (best) { tag.lat = best[0]; tag.lon = best[1]; } tag.show(o.zero && o.kind === 'air' && !!best); } line.show(o.zero && o.kind === 'air'); const t = when(Math.round(i)); clock.innerHTML = `1 月 ${t.d} 日<small>${t.h} 时</small>`; return o; },
    mode(k) { o.kind = k; bar.replaceChildren(...(k === 'air' ? ['气温', h('i', { style: { background: rampCss(AIR, -30, 30) } }), h('div', null, h('span', null, '−30 ℃'), h('span', null, '0 ℃'), h('span', null, '30 ℃'))] : ['比 1 月 20 日降了多少', h('i', { style: { background: rampCss(DROP, 0, 20) } }), h('div', null, h('span', null, '0'), h('span', null, '10 ℃'), h('span', null, '20 ℃'))])); li = -9; return o.set(o.i); } };
  return o.mode(kind);
}
const A0 = 8, A1 = 30; // 1 月 20 日 8 时到 25 日 20 时
const spots = (list = PLACES) => list.map((p) => ctx.stage.label({ html: `${p.name}<em></em>`, cls: 'temp', lat: p.lat, lon: p.lon, color: p.c, edge: .05 }));
// 看气温时标气温，看降温幅度时标比 20 日降了多少，和右上角的图例一致
const tell = (L, i, list = PLACES, kind = 'air') => L.forEach((l, k) => { const p = list[k], at = p.at || ((j) => airAt(j, p.lat, p.lon)), drop = kind === 'drop', v = Math.round(drop ? at(BASE) - at(i) : at(i)), e = l.el.querySelector('em'), t = drop ? (v ? `${v < 0 ? '升' : '降'} ${Math.abs(v)} ℃` : '气温基本没变') : `${String(v === 0 ? 0 : v).replace('-', '−')} ℃`; if (e.textContent !== t) e.textContent = t; });

export default {
  title: '寒潮', question: '跟着一次真实的寒潮，看冷空气一步步往南推', flat: true, onFlat: (v) => region(v),
  prepare: prepareGlobe, enter() { mode('globe'); }, leave() { ctx.stage.clear(); },
  steps: [
    {
      title: '冬天的冷空气\n来自高纬度内陆', text: '<p>颜色是寒潮到来以前的气温：越蓝越冷，越红越暖。</p>',
      enter() {
        const { stage, shell } = ctx; start({ ...HOME, lat: 44, lon: 106, fit: 1.22 }, { lat: 46, lon: 108, fit: 1.4 }); const F = field(0); F.zero = false; names(['太平洋', '印度洋', '北冰洋', '贝加尔湖', '青藏高原']); note(SRC); stage.label({ text: '冷空气的老家', lat: 60, lon: 108, cls: 'tag', color: '#1f3f9c', textColor: '#fff' });
        shell.controls(say('冬天，北边的高纬度内陆最冷。冷空气在那里聚集，强大时就会向南爆发。'), clip(5, (t) => F.set(t * (A0 - 1))));
      },
    },
    {
      title: '冷空气自北向南\n一步步推进', text: '<p>这是 2016 年 1 月的一次真实寒潮。白线是 0 ℃ 等温线。</p>',
      enter() { start(); const F = field(A0); names(LAND); note(SRC); ctx.shell.controls(say('蓝色一天天往南扩，0 ℃ 线也跟着往南移。'), clip(8, (t) => F.set(A0 + (26 - A0) * t))); },
    },
    {
      title: '拖动时间，\n跟着冷空气走', text: '<p>也可以换成“降温幅度”，或者点地球上任何一处，看那里有多冷、降了多少。</p>',
      enter() {
        const { stage, shell } = ctx; start(); const F = field(A0), S = spots(); names(['太平洋', '印度洋']); note(SRC); let my = null;
        const put = (i) => { F.set(i); tell(S, i, PLACES, F.kind); if (my) tell([my.l], i, [my], F.kind); const k = Math.round(i); if (sl.value !== k) sl.set(k); };
        const sl = slider({ label: '时间', min: A0, max: A1, value: A0, format: (i) => `${when(i).d} 日 ${when(i).h} 时`, marks: [[8, '20 日'], [16, '22 日'], [24, '24 日']], ticks: [8, 12, 16, 20, 24, 28], onInput: (i) => play.seek((i - A0) / (A1 - A0)) }), play = clip(10, (t) => put(A0 + (A1 - A0) * t));
        stage.onTap((p) => { if (!p) return; if (my) my.l.remove(); my = { lat: p.lat, lon: p.lon, l: stage.label({ html: '这里<em></em>', cls: 'temp', lat: p.lat, lon: p.lon, color: '#ffffff', edge: .05 }) }; tell([my.l], F.i, [my], F.kind); });
        shell.controls(segmented([['air', '气温'], ['drop', '降温幅度']], 'air', (k) => { F.mode(k); put(F.i); }), sl, play); put(A0);
      },
    },
    {
      title: '北边先冷到最低，\n南边晚一两天', text: '',
      enter() {
        const { shell } = ctx; start({ ...HOME, lat: 30, fit: 1.36 }); const F = field(A0), S = spots(); names(['太平洋', '印度洋']); note(SRC); const L = PLACES.slice().sort((a, b) => when(a.low).d - when(b.low).d || b.lat - a.lat), low = (p) => Math.max(...L.filter((q) => when(q.low).d === when(p.low).d).map((q) => q.low)); // 同一天的算一起
        const bs = L.map((p) => { const b = button(p.name, () => play.seek((low(p) - A0) / (28 - A0)), { color: p.c, cls: 'low' }), d = h('em', null, `${when(p.low).d} 日`); b.append(d); return b; });
        const put = (i) => { F.set(i); tell(S, i); L.forEach((p, k) => { const on = i >= low(p) - .01; bs[k].classList.toggle('hit', on); S[PLACES.indexOf(p)].el.classList.toggle('hit', on); }); }, play = clip(8, (t) => put(A0 + (28 - A0) * t));
        shell.controls(tip('气温降到最低的日子。点地名，跳到那一天。'), grid(1, ...bs), play); put(A0);
      },
    },
    {
      title: '寒潮影响范围广，\n最南可达海南岛', text: '',
      enter() {
        const { shell } = ctx, H = PLACES.slice(-1); start({ lat: 25, lon: 111, fit: 1.8 }, { lat: 25, lon: 112, fit: 2.2 }); const F = field(A0); F.zero = false; F.mode('drop'); names(['太平洋', '印度洋', '中南半岛', '青藏高原']); note(SRC); const S = spots(H), r = readout('海南岛一带的气温', '', { unit: '℃' });
        shell.controls(say('颜色越深，降温越多。连海南岛也明显降温。'), r, clip(6, (t) => { const i = A0 + (25 - A0) * t; F.set(i); tell(S, i, H, 'drop'); r.set(Math.round(H[0].at(i))); }));
      },
    },
  ],
};
