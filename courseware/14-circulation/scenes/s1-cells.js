import { button, toggle, slider, segmented, player, grid } from '../../../shared/shell/ui.js';
import { ctx, sketch, card, after, latLines, bigArrow, centerLon, flatState } from '../common.js';
import { curtain, belts, windArrows, LOW, HIGH } from '../air3d.js';
import { upperPath, CELLS } from '../model.js';
import { globeFigure } from '../flat.js';

const VIEW = { lat: 7, lon: 100, roll: 0, fit: .66 };
const set = (view) => { const { stage } = ctx; centerLon(0); stage.base({ uDim: .82 }); stage.home({ ...VIEW, ...view }); stage.rig.latMin = -24; stage.rig.latMax = 24; stage.rig.max = 1.1; sketch(); };
/** 近地面的风：单圈时从两极直吹赤道 */
const direct = () => [1, -1].flatMap((k) => [0, 60, 120, 180, 240, 300].map((lo) => bigArrow([[k * 66, lo + 10], [k * 40, lo + 10], [k * 14, lo + 10]], { color: '#ffffff', w: 5, opacity: .85 }).full()));
const tag = (c, low, o) => ({ color: low ? LOW : HIGH, textColor: '#0c1a2e', ...o });
const fig = flatState(); // 平面图画什么，跟着演示走
const cellNames = (c, shown) => CELLS.map((q) => c.label(q.name, (q.lat[0] + q.lat[1]) / 2, q.id === 'high' ? .5 : 1.3, { shown, color: '#f3f7fd', textColor: '#0c1a2e' }));

export default {
  title: '三圈环流', question: '从不自转的地球，一步一步推出三圈环流。',
  flat: () => globeFigure(fig.now),
  steps: [
    {
      title: '假设地球不自转：\n单圈环流', text: '<p>假设地球不自转，地表处处一样。赤道热，空气上升；两极冷，空气下沉。</p>',
      enter() {
        set(); fig.put({ cells: 1 }); latLines([0]); const c = curtain({ on: [0, 0, 0, 0] }), arrows = direct(), say = card();
        const L = [c.label('赤道低压', 0, 1.25, tag(c, true, { shown: false })), c.label('极地高压', 74, 1.12, tag(c, false, { shown: false })), c.label('极地高压', -74, 1.12, tag(c, false, { shown: false }))];
        let T = 40; const wind = (v) => arrows.forEach((a) => a.show(v)), put = (v) => { T = v; c.speed(v / 40); const on = v > 0; say.put(on ? (v > 45 ? '温差大，环流强' : v < 25 ? '温差小，环流弱' : '赤道和两极之间的一个大圈') : '没有温差，就没有环流', on ? '高空：赤道流向两极。近地面：两极流向赤道。' : '空气没有冷热差别，不会升降。'); c.on([on ? 1 : .25, 0, 0, 0], .3); wind(on); };
        const play = () => { if (!T) { T = 40; sl.set(40); put(40); } wind(false); L.forEach((l) => l.show(false)); c.grow(0, 3.2, { done: () => { wind(T > 0); } }); after(.5, () => L[0].show(true), 'a'); after(1.8, () => L.slice(1).forEach((l) => l.show(true)), 'b'); };
        const sl = slider({ label: '赤道和两极的温度差', min: 0, max: 60, step: 5, value: 40, format: (v) => (v === 0 ? '没有' : v < 40 ? '较小' : v === 40 ? '实际情况' : '更大'), ticks: [0, 40, 60], marks: [[0, '没有'], [40, '实际情况'], [60, '更大']], onInput: put });
        ctx.shell.controls(say, sl, button('重播', play, { icon: 'play' })); put(40); play();
      },
    },
    {
      title: '地球自转，\n高空气流偏成西风', text: '<p>看赤道上空、正流向两极的空气。地转偏向力使北半球的空气向右偏，南半球向左偏。</p>',
      enter() {
        const { stage } = ctx; set({ lat: 18, fit: .74 }); latLines([0, 30, -30]); const say = card(), spin = stage.spinArrow({ r: 1.5, from: -40, to: 40 });
        const at = [20, 80, 140, 200, 260, 320], mk = (path, o) => at.map((lo) => bigArrow(path.map(([a, b]) => [a, b + lo]), { w: 4.2, r: 1.13, ...o }).show(false));
        const st = [1, -1].flatMap((k) => mk([[k * 2, 0], [k * 25, 0], [k * 50, 0], [k * 74, 0]], { color: '#ffffff' })), cu = [1, -1].flatMap((k) => mk(upperPath(k, 8), { color: '#ffd27a' }));
        const L = [[30, '30°N 高空变成西风，空气堆积下沉'], [-30, '30°S 也一样']].map(([la, t]) => stage.label({ text: t, cls: 'tag', color: HIGH, textColor: '#0c1a2e', shown: false, at: (v) => stage.globe.local(la + (la > 0 ? 10 : -10), stage.rig.lon, 1.02, v) }));
        const go = (v) => {
          st.forEach((a) => a.show(!v)); cu.forEach((a) => a.show(v)); (v ? cu : st).forEach((a) => a.grow(3)); L.forEach((l) => l.show(false)); spin.visible = v; stage.touch(); sw.set(v ? '自转：开' : '自转：关'); fig.put(v ? { loops: ['low'], belts: false, winds: false } : { cells: 1 });
          if (v) { say.put('到 30° 附近变成向东流', '空气不再流向两极，在这里堆积、下沉。', '#ffd27a'); after(2.4, () => L.forEach((l) => l.show(true))); } else { say.put('没有地转偏向力', '空气一直流到两极，又变回单圈环流。', '#ffffff'); after(0, () => {}); }
        };
        const sw = toggle('自转：开', true, (v) => go(v)); ctx.shell.controls(say, grid(2, sw, button('重播', () => go(sw.state), { icon: 'play' }))); go(true);
      },
    },
    {
      title: '一步一步，\n推出三圈环流', text: '<p>从赤道开始，依次看五个过程。可以自动播放，也可以自己点。</p>',
      enter() {
        set(); latLines(); const c = curtain({ on: [0, 0, 0, 0] }), B = belts({ opacity: 0 }), W = windArrows({ on: [] }), names = cellNames(c, false);
        const T = [
          ['赤道受热，空气上升，到 30° 附近堆积下沉', '近地面：赤道形成低压，30° 附近形成高压。下沉的空气一部分流回赤道。这一圈叫低纬环流。', () => { c.on([0, 1, 0, 0], .1); c.grow(1, 2.6); B.put({ only: ['el', 'sh-n', 'sh-s'] }).fade(.62, 1.4); W.only(['tr-n', 'tr-s'], 1.6); names[0].show(true); }, { loops: ['low'], at: [0, 30], blow: ['tr'] }],
          ['30° 下沉的另一部分空气，近地面流向高纬', '受地转偏向力影响，偏成西风。', () => { W.only(['tr-n', 'tr-s', 'we-n', 'we-s'], 1.2); }, { loops: ['low'], at: [0, 30], blow: ['tr', 'we'] }],
          ['极地寒冷，空气下沉，近地面流向低纬', '极地形成高压。流出的空气偏成东风。', () => { B.put({ only: ['el', 'sh-n', 'sh-s', 'ph-n', 'ph-s'] }); W.only(null, 1.2); }, { loops: ['low'], at: [0, 30, 90] }],
          ['西风和极地东风在 60° 附近相遇', '暖而轻的空气爬升到冷而重的空气之上，近地面形成低压。', () => { B.put({ only: null }); c.grow(2, 2.2); names[1].show(true); }, { loops: ['low', 'mid'] }],
          ['上升的空气到高空，分别流向副热带和极地', '中纬环流和高纬环流也形成了。南北半球各有三圈。', () => { c.grow(3, 2.2); names[2].show(true); }, {}],
        ];
        let k = -1; const say = card();
        const go = (i) => { if (i === 0) { c.on([0, 0, 0, 0], .2); B.fade(0, .3); names.forEach((n) => n.show(false)); W.only([], .1); } k = i; say.put(`${k + 1}. ${T[k][0]}`, T[k][1], 'var(--accent)'); T[k][2](); fig.put({ ...T[k][3], outer: true }); next.set(k < T.length - 1 ? `看过程 ${k + 2}` : '从头再看'); wait(); };
        const wait = () => after(6, () => { if (!auto.state) return; if (k < T.length - 1) go(k + 1); if (k === T.length - 1) auto.put(false); }, 'next');
        const next = button('看过程 2', () => { auto.put(false); go((k + 1) % T.length); }), auto = player('自动播放', true, (v) => { if (v && k === T.length - 1) go(0); else wait(); });
        ctx.shell.controls(say, grid(2, auto, next)); go(0);
      },
    },
    {
      title: '南北半球\n各有三圈环流', text: '<p>橙色是上升气流，蓝色是下沉气流。关掉自转，可以和单圈环流比较。</p>',
      enter() {
        set(); fig.put({ outer: true }); latLines(); const c = curtain({}), B = belts({ opacity: .5 }), W = windArrows({}), names = cellNames(c, true), say = card(); let one = [];
        const INFO = { low: ['低纬环流', '赤道上升，30° 附近下沉。近地面吹信风。', 'tr', [0, 30]], mid: ['中纬环流', '60° 附近上升，30° 附近下沉。近地面吹西风。', 'we', [30, 60]], high: ['高纬环流', '60° 附近上升，极地下沉。近地面吹极地东风。', 'pe', [60, 90]] };
        const pick = (id) => { const i = INFO[id]; say.put(...(i || ['南北半球各三圈', '点下面的按钮，单独看一圈。'])); if (i) say.put(i[0], i[1]); c.on([0, ...CELLS.map((q) => (!i || q.id === id ? 1 : .28))], .5); W.only(i ? [`${i[2]}-n`, `${i[2]}-s`] : null); fig.put({ ...(i ? { loops: [id], at: i[3], blow: [i[2]] } : {}), outer: true }); };
        const sel = segmented([['', '全部'], ['low', '低纬'], ['mid', '中纬'], ['high', '高纬']], '', pick);
        const spin = toggle('自转：开', true, (v) => {
          spin.set(v ? '自转：开' : '自转：关'); sel.style.visibility = v ? '' : 'hidden'; names.forEach((n) => n.show(v)); B.fade(v ? .5 : 0, .8); W.show(v); one.forEach((a) => a.show(!v));
          if (v) { sel.put(''); pick(''); } else { if (!one.length) one = direct(); c.on([1, 0, 0, 0], .8); fig.put({ cells: 1 }); say.put('变回单圈环流', '没有地转偏向力，空气一直流到极地。'); }
        });
        ctx.shell.controls(say, sel, spin); pick('');
      },
    },
    {
      title: '空气上升和下沉的原因', text: '<p>点下面的按钮，或者直接点地球上的纬度带。</p>',
      enter() {
        set(); latLines(); const c = curtain({}), B = belts({ opacity: .6 }), W = windArrows({}), say = card(); let L = [];
        const D = [
          ['赤道附近：上升', '全年得到的太阳热量多，空气受热上升。这是热力原因。', LOW, [0, 1, .25, .25], ['el'], ['tr-n', 'tr-s'], [[0, 1.25, '受热上升']], { loops: ['low'], at: [0], blow: ['tr'] }],
          ['30° 附近：下沉', '这里并不冷。高空气流偏成西风，空气越积越多，只能下沉。这是动力原因。', HIGH, [0, 1, 1, .25], ['sh-n', 'sh-s'], [], [[30, 1.25, '堆积下沉'], [-30, 1.25, '堆积下沉']], { loops: ['low', 'mid'], at: [30], winds: false }],
          ['60° 附近：上升', '西风带来的空气暖而轻，爬到极地东风带来的冷空气之上。这是动力原因。', LOW, [0, .25, 1, 1], ['sl-n', 'sl-s'], ['we-n', 'we-s', 'pe-n', 'pe-s'], [[60, 1.25, '冷暖相遇，爬升'], [-60, 1.25, '冷暖相遇，爬升']], { loops: ['mid', 'high'], at: [60], blow: ['we', 'pe'] }],
          ['极地：下沉', '全年寒冷，空气冷而重，向下沉。这是热力原因。', HIGH, [0, .25, .25, 1], ['ph-n', 'ph-s'], ['pe-n', 'pe-s'], [[82, 1.2, '冷却下沉'], [-82, 1.2, '冷却下沉']], { loops: ['high'], at: [90], blow: ['pe'] }],
        ];
        const pick = (i) => { const d = D[i]; say.put(d[0], d[1], d[2]); c.on(d[3], .5); B.put({ only: d[4] }); W.only(d[5]); L.forEach((l) => l.remove()); L = d[6].map(([la, hh, t]) => c.label(t, la, hh, { color: d[2], textColor: '#0c1a2e' })); fig.put({ ...d[7], outer: true }); };
        const sel = segmented([[0, '赤道'], [1, '30°'], [2, '60°'], [3, '极地']], 0, pick);
        ctx.stage.onTap((ll) => { if (!ll) return; const i = Math.min(3, Math.round(Math.abs(ll.lat) / 30)); sel.put(i); pick(i); });
        ctx.shell.controls(say, sel); pick(0);
      },
    },
  ],
};
