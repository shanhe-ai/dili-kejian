import { h, button, grid, segmented } from '../../../shared/shell/ui.js';
import { chart, point } from '../../../shared/charts/charts.js';
import { ctx, C, centerLon, climatePanel, flatOk, player, round, typeLayer, unfoldUp, verdict } from '../common.js';
import { STATION } from '../assets/data.js';

const dark = (t) => (t === 1 ? '#ffffff' : '#10202c');
const back = () => { flatOk(false); ctx.stage.base({ uDim: .2 }); };
/** 十二个真实台站，每种类型三个 */
const GROUP = { 1: ['singapore', 'pontianak', 'belem'], 2: ['bamako', 'kano', 'tindal'], 7: ['beijing', 'harbin', 'seoul'], 10: ['barrow', 'dikson', 'resolute'] };
const ALL = C.TYPICAL.flatMap((t) => GROUP[t.id].map((p) => ({ p, t }))), short = (p) => C.PLACE[p].replace(/（.*/, '');

export default {
  title: '读气候图判类型', card: '读气候图，<br>判断类型', question: '先看气温曲线，再看降水量柱，就能认出四种典型气候。', flat: true, onFlat: unfoldUp(),
  steps: [
    {
      title: '第一步看气温，\n第二步看降水', text: '<p>红色曲线是气温，蓝色柱是降水量。两步合起来，就得出气候类型。</p>',
      enter() {
        back(); const { stage, shell } = ctx; let k = 0, step = 0, words = [];
        const c = chart({ title: ' ', note: '1991—2020 年平均', temp: STATION.singapore.temp, rain: STATION.singapore.rain, tAxis: { min: -30, max: 40, step: 10 }, rAxis: { min: 0, max: 350, step: 50 } }); stage.overlay(h('div.chart-fill', null, c));
        const rows = ['第一步：气温曲线', '第二步：降水量柱状图', '得出类型'].map((n, i) => { const v = h('div.v'), el = h('button.read', { type: 'button', onClick: () => { play.stop(); go(i + 1); } }, h('div.k', null, n), v); el.v = v; return el; });
        const play = player(() => { if (step >= 3) { if (k >= 3) return false; load(k + 1); return true; } go(step + 1); return k < 3 || step < 3; }, { label: '逐步播放', sec: 2.6, begin: () => { if (step >= 3) load(k < 3 ? k + 1 : 0); } });
        const seg = segmented(C.TYPICAL.map((t, i) => [i, short(t.place)]), 0, (v) => { load(v); play.start(1.2); });
        function load(v) { k = v; seg.put(v); const t = C.TYPICAL[k], s = STATION[t.place], j = C.judge(s.temp, s.rain); words = [j.heat, j.rain, C.TYPES[t.id].name]; c.bands([]); c.set({ title: C.PLACE[t.place], temp: s.temp, rain: s.rain }, .7); go(0); }
        function go(n) {
          step = n; const t = C.TYPICAL[k], s = STATION[t.place], x = C.hi(s.temp), y = C.lo(s.temp), r = t.id === 1 ? C.lo(s.rain) : C.hi(s.rain); rows.forEach((e, i) => { e.v.textContent = i < n ? words[i] : '……'; e.classList.toggle('now', i === n - 1); });
          rows[2].style.setProperty('--c', n > 2 ? C.TYPES[t.id].c : 'var(--surface)'); rows[2].style.setProperty('--tc', n > 2 ? dark(t.id) : 'var(--text)');
          const T = C.spread(s.temp) > 6 ? [point('temp', x, `最热 ${round(s.temp[x], 1)} ℃`), point('temp', y, `最冷 ${round(s.temp[y], 1)} ℃`, k === 3 ? 1 : -1)] : [point('temp', x, `各月都在 ${Math.floor(Math.min(...s.temp))} ℃ 以上`)];
          c.marks(...(n === 1 ? T : n >= 2 && t.id !== 2 ? [point('rain', r, `${r + 1} 月最${t.id === 1 ? '少，也有' : '多，'} ${round(s.rain[r])} 毫米`)] : []));
          c.bands(n >= 2 && t.id === 2 ? [{ from: 0, to: 3, text: '干季', color: '#c9a23a' }, { from: 4, to: 8, text: '湿季', color: '#2b83cb' }, { from: 9, to: 11, text: '干季', color: '#c9a23a' }] : []);
        }
        shell.controls(seg, h('div.steps2', null, rows), play); load(0); c.play({ each: .08 }); play.start(2.6);
      },
    },
    {
      title: '四种典型气候，\n放在一起比', text: '<p>四张图用同样的刻度，可以直接比高低。</p>',
      enter() {
        back(); const { stage, shell } = ctx, ss = C.TYPICAL.map((t) => STATION[t.place]), cards = C.TYPICAL.map((t, i) => { const c = chart({ w: 620, h: 366, temp: ss[i].temp, rain: ss[i].rain, tAxis: { min: -40, max: 40, step: 20 }, rAxis: { min: 0, max: 400, step: 100 } }); return h('div', null, h('h3', null, C.TYPES[t.id].name.replace('气候', '')), c, h('p', null, h('b', null, t.say), `${t.where}，${t.plant}`)); });
        stage.overlay(h('div.four', null, cards)); let cur = -1;
        const bs = C.TYPICAL.map((t, i) => button(C.TYPES[t.id].name, () => { cur = cur === i ? -1 : i; cards.forEach((d, j) => { d.classList.toggle('dim', cur >= 0 && cur !== j); }); bs.forEach((b, j) => b.classList.toggle('on', j === cur)); }, { color: C.TYPES[t.id].c }));
        shell.controls(grid(1, ...bs), h('p.tip', null, `资料来自四个台站：${C.TYPICAL.map((t) => C.PLACE[t.place]).join('、')}。`));
      },
    },
    {
      title: '同一种气候，\n图的形状也相似', text: '<p>十二个真实的地点，每种气候三个。点地球上的点，看那里的气候图。</p>',
      enter() {
        const { stage, shell } = ctx; centerLon(0); stage.base({}); stage.home({ lat: 20, lon: 60, roll: 0, fit: .74, offX: -31 }); let cur = -1, only = 0; const L = typeLayer([1]), res = verdict();
        const p = climatePanel({ tAxis: { min: -40, max: 40, step: 20 }, rAxis: { min: 0, max: 600, step: 150 } }), tags = ALL.map(({ p: n }) => stage.label({ text: short(n), lat: STATION[n].lat, lon: STATION[n].lon, cls: ['singapore', 'beijing', 'bamako'].includes(n) ? 'dot left' : 'dot', color: '#ffffff' }));
        const mark = (i, on) => { tags[i].color_(on ? '#ffc846' : '#ffffff').el.classList.toggle('strong', on); };
        const put = (i) => {
          if (cur >= 0) mark(cur, false); cur = i; mark(i, true); const { p: name, t } = ALL[i], s = STATION[name], j = C.judge(s.temp, s.rain); if (only !== t.id) { only = t.id; L.only([only]); } bs.forEach((b, k) => b.classList.toggle('on', C.TYPICAL[k].id === t.id));
          p.put({ type: t.id, title: C.PLACE[name], where: C.TYPES[t.id].name, temp: s.temp, rain: s.rain }, .5); res.put(C.TYPES[t.id].name, t.id === 10 ? `${j.heat}，常被冰雪覆盖。` : `${j.heat}，${j.rain}。`, C.TYPES[t.id].c, dark(t.id)); if (!stage.unfolded) stage.view({ lat: s.lat * .6, lon: s.lon + 14 }, 1.3);
        };
        const play = player(() => { put((cur + 1) % 12); return cur < 11; }, { label: '逐个播放', sec: 3.2 }), bs = C.TYPICAL.map((t, k) => button(C.TYPES[t.id].name.replace('气候', ''), () => { play.stop(); put(k * 3); }, { color: C.TYPES[t.id].c }));
        stage.onTap((q) => { if (!q) return; const r = Math.PI / 180; let best = -1, d = 12; ALL.forEach(({ p: n }, i) => { const s = STATION[n], a = Math.acos(Math.min(1, Math.sin(q.lat * r) * Math.sin(s.lat * r) + Math.cos(q.lat * r) * Math.cos(s.lat * r) * Math.cos((q.lon - s.lon) * r))) / r; if (a < d) { d = a; best = i; } }); if (best >= 0) { play.stop(); put(best); } });
        shell.controls(grid(2, ...bs), res, play); put(0);
      },
    },
    {
      title: '调气温和降水，\n看类型跟着变', text: '<p>拖动红点和蓝柱。这里只分四种典型的气候类型。</p>',
      enter() {
        back(); const { stage, shell } = ctx, s = STATION.beijing, a = h('div.v'), b = h('div.v'), res = verdict();
        const tell = () => { const v = c.values(), j = C.judge(v.temp, v.rain); a.textContent = j.heat; b.textContent = j.rain; if (j.type) res.put(C.TYPES[j.type].name, '', C.TYPES[j.type].c, dark(j.type)); else res.put('不是这四种典型气候'); };
        const c = chart({ title: '拖动图上的点和柱', temp: s.temp, rain: s.rain, tAxis: { min: -40, max: 40, step: 10 }, rAxis: { min: 0, max: 400, step: 50 }, edit: { temp: true, rain: true }, snap: { temp: 1, rain: 5 }, onEdit: tell }); stage.overlay(h('div.chart-fill', null, c));
        s.temp.forEach((v, i) => { c.fill('temp', i, Math.round(v)); c.fill('rain', i, Math.round(s.rain[i] / 5) * 5); });
        const load = (p) => { const d = { temp: STATION[p].temp.map(Math.round), rain: STATION[p].rain.map((r) => Math.round(r / 5) * 5) }; c.set(d, .6); setTimeout(tell, 660); };
        const shift = (f) => { const v = c.values(); c.set(f(v), .3); setTimeout(tell, 360); }, lim = (x, p, q) => Math.max(p, Math.min(q, x));
        shell.controls(h('div.steps2', null, h('div', null, h('div.k', null, '气温'), a), h('div', null, h('div.k', null, '降水'), b)), res, grid(2, button('整体升温 5 ℃', () => shift((v) => ({ temp: v.temp.map((t) => lim(t + 5, -40, 40)), rain: v.rain }))), button('整体降温 5 ℃', () => shift((v) => ({ temp: v.temp.map((t) => lim(t - 5, -40, 40)), rain: v.rain }))), ...C.TYPICAL.map((t) => button(C.TYPES[t.id].name.replace('气候', ''), () => load(t.place), { color: C.TYPES[t.id].c })))); tell();
      },
    },
  ],
};
