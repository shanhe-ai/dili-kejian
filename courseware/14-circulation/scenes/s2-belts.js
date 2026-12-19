import { button, toggle, slider, segmented, player, grid } from '../../../shared/shell/ui.js';
import { ctx, sketch, card, after, latLines, centerLon, flatState } from '../common.js';
import { curtain, belts, beltLabel, windArrows, LOW, HIGH } from '../air3d.js';
import { BELTS, beltOf } from '../model.js';
import { globeFigure } from '../flat.js';

const set = (view) => { const { stage } = ctx; centerLon(0); stage.base({ uDim: .8 }); stage.home({ lat: 7, lon: 200, roll: 0, fit: .68, ...view }); stage.rig.latMin = -30; stage.rig.latMax = 30; stage.rig.max = 1.2; };
const fig = flatState(); // 平面图画什么，跟着步骤走
const PB = BELTS.filter((b) => b.kind !== 'W'), WB = BELTS.filter((b) => b.kind === 'W');
const WHY = {
  el: ['赤道低压带', '赤道附近受热最多，空气上升，近地面气压低。这是热力原因。'],
  sh: ['副热带高压带', '高空的空气在 30° 附近堆积下沉，近地面气压高。这是动力原因。'],
  sl: ['副极地低压带', '西风和极地东风在 60° 附近相遇，暖空气爬升，近地面气压低。这是动力原因。'],
  ph: ['极地高压带', '极地寒冷，空气下沉，近地面气压高。这是热力原因。'],
};
const BLOW = { tr: ['信风带', '从副热带高压带吹向赤道低压带。北半球是东北信风，南半球是东南信风。'], we: ['西风带', '从副热带高压带吹向副极地低压带。北半球是西南风，南半球是西北风。'], pe: ['极地东风带', '从极地高压带吹向副极地低压带。北半球是东北风，南半球是东南风。'] };
/** 没有地转偏向力时：风沿经线直吹，不出现风带的名称 */
const STRAIGHT = { '': ['没有地转偏向力', '风从高气压带直接吹向低气压带，沿经线方向吹。'], tr: ['低纬度：沿经线直吹', '从副热带高压带吹向赤道低压带。北半球吹北风，南半球吹南风。'], we: ['中纬度：沿经线直吹', '从副热带高压带吹向副极地低压带。北半球吹南风，南半球吹北风。'], pe: ['高纬度：沿经线直吹', '从极地高压带吹向副极地低压带。北半球吹北风，南半球吹南风。'] };
const pair = (id) => BELTS.filter((b) => b.id === id || b.id.slice(0, 2) === id).map((b) => b.id);

/** 平面图里的写法：四种气压带的纬度，三种风带两侧的气压带 */
const AT = { el: 0, sh: 30, sl: 60, ph: 90 }, SIDE = { tr: ['sh', 'el'], we: ['sh', 'sl'], pe: ['ph', 'sl'] }, CELL = { el: [0, 1, .2, .2], sh: [0, 1, 1, .2], sl: [0, .2, 1, 1], ph: [0, .2, .2, 1], tr: [0, 1, .2, .2], we: [0, .2, 1, .2], pe: [0, .2, .2, 1] };
const tint = (k) => (WHY[k] ? (beltOf(pair(k)[0]).kind === 'L' ? LOW : HIGH) : '#e8f0fc');

export default {
  title: '气压带和风带', question: '从三圈环流推出 7 个气压带、6 个风带。',
  flat: () => globeFigure(fig.now),
  steps: [
    {
      title: '三圈环流在地面\n留下 7 个气压带', text: '<p>空气上升的地方，近地面气压低；空气下沉的地方，近地面气压高。</p>',
      enter() {
        set(); sketch(); latLines(undefined, { labels: false }); const c = curtain({}), B = belts({ only: [], opacity: .66 }), L = PB.map((b) => [b, beltLabel(b, { shown: false })]), say = card();
        const T = [['el', '赤道上升 → 赤道低压带', '1 个。'], ['sh', '30° 附近下沉 → 副热带高压带', '南北半球各 1 个。'], ['sl', '60° 附近上升 → 副极地低压带', '南北半球各 1 个。'], ['ph', '极地下沉 → 极地高压带', '南北半球各 1 个。']];
        const look = (ids) => { B.put({ only: ids.flatMap(pair) }); L.forEach(([b, l]) => l.show(ids.flatMap(pair).includes(b.id))); fig.put({ winds: false, at: ids.map((q) => AT[q]) }); };
        const go = (i) => { if (i < 4) { after(3, () => go(i + 1), 'next'); look(T.slice(0, i + 1).map((t) => t[0])); say.put(T[i][1], T[i][2], tint(T[i][0])); c.on(CELL[T[i][0]], .5); } else { say.put('一共 7 个，高低相间', '4 个高压带，3 个低压带，南北对称。'); c.on([0, 1, 1, 1], .5); } };
        ctx.shell.controls(say, button('重播', () => go(0), { icon: 'play' })); go(0);
      },
    },
    {
      title: '7 个气压带的成因', text: '<p>点按钮，或者直接点地球上的气压带，看它是怎样形成的。橙色是低压，蓝色是高压。</p>',
      enter() {
        set(); sketch(); latLines(); const c = curtain({}), B = belts({ opacity: .66 }), L = PB.map((b) => [b, beltLabel(b)]), say = card(), ids = ['el', 'sh', 'sl', 'ph'];
        const pick = (k) => { const on = k ? pair(k) : null; B.put({ only: on }); L.forEach(([b, l]) => l.show(!on || on.includes(b.id))); c.on(k ? CELL[k] : [0, 1, 1, 1], .5); say.put(...(k ? WHY[k] : ['高低相间，南北对称', '4 个高压带，3 个低压带。']), k ? tint(k) : ''); bs.forEach((b, i) => b.put(ids[i] === k)); fig.put({ winds: false, ...(k ? { at: [AT[k]] } : {}) }); };
        const bs = ids.map((k) => toggle(WHY[k][0], false, (v) => pick(v ? k : ''), { color: tint(k) }));
        ctx.stage.onTap((ll) => { const b = ll && PB.find((q) => ll.lat >= q.lat[0] && ll.lat <= q.lat[1]); if (ll) pick(b ? b.id.slice(0, 2) : ''); });
        ctx.shell.controls(say, grid(1, ...bs)); pick('');
      },
    },
    {
      title: '风从高压吹向低压，\n在自转中偏转', text: '<p>以赤道两侧为例。气压差把空气推向赤道，地转偏向力又使它偏转，这就是信风。</p>',
      enter() {
        set({ lat: 4, fit: .84 }); latLines([0, 30, -30]); belts({ only: ['el', 'sh-n', 'sh-s'], opacity: .6 }); ['el', 'sh-n', 'sh-s'].forEach((id) => beltLabel(beltOf(id)));
        const A = windArrows({ k: 0, on: ['tr-n', 'tr-s'], width: 3.2 }), L = ['tr-n', 'tr-s'].map((id) => beltLabel(beltOf(id), { shown: false })), say = card(), F = { at: [0, 30], blow: ['tr'], loops: ['low'] };
        const go = (v) => {
          sw.put(v); sw.set(v ? '自转：开' : '自转：关'); L.forEach((l) => l.show(false)); A.turn(v ? 1 : 0, 2.2); fig.put(v ? F : { ...F, rotate: 0, windNames: false });
          if (v) { say.put('向右偏，向左偏', '北半球向右偏，北风成为东北信风。南半球向左偏，南风成为东南信风。', 'var(--accent)'); after(2, () => L.forEach((l) => l.show(true))); } else { say.put('没有地转偏向力', '风沿经线直吹赤道：北半球是北风，南半球是南风。'); after(0, () => {}); }
        };
        const play = () => { go(false); after(2.6, () => go(true), 'play'); }, stop = () => after(0, () => {}, 'play');
        const sw = toggle('自转：关', false, (v) => { stop(); go(v); }); ctx.shell.controls(say, grid(2, sw, button('重播', play, { icon: 'play' }))); play();
      },
    },
    {
      title: '6 个风带', text: '<p>拖动滑块，看地转偏向力怎样把风吹偏。</p>',
      enter() {
        set({ fit: .84, lat: 4 }); latLines(); const B = belts({ opacity: .5 }), A = windArrows({ width: 3 }), L = WB.map((b) => [b, beltLabel(b)]), say = card(); let F = {}, r = 1, on = null, at = ''; const names = () => L.forEach(([b, l]) => l.show(r > 0 && (!on || on.includes(b.id)))), draw = () => fig.put({ ...F, rotate: r, windNames: r > 0, outer: true }); // 没有偏转时吹的是北风、南风，不写风带的名称
        const ZONE = [['全部', '全部'], ['信风', '低纬度'], ['西风', '中纬度'], ['极地东风', '高纬度']];
        const tell = () => { say.put(...(r === 0 ? STRAIGHT[at] : at ? BLOW[at] : ['风带夹在气压带之间', '7 个气压带，中间 6 个风带，南北对称。'])); [...sel.children].forEach((b, i) => { b.lastChild.textContent = ZONE[i][r === 0 ? 1 : 0]; }); };
        const pick = (k) => { at = k; on = k ? pair(k) : null; ctx.stage.home({ lat: k === 'pe' ? 30 : 4, lon: 200, fit: .84 }); A.only(on); names(); tell(); B.put({ only: k ? SIDE[k].flatMap(pair) : null }); F = k ? { at: SIDE[k].map((q) => AT[q]), blow: [k] } : {}; draw(); };
        const sl = slider({ label: '地转偏向力', min: 0, max: 100, step: 5, value: 100, format: (v) => (v === 0 ? '没有' : v === 100 ? '实际' : '减弱'), ticks: [0, 100], marks: [[8, '不自转'], [90, '实际情况']], onInput: (v) => { r = v / 100; A.put({ k: r }); names(); tell(); draw(); } });
        const sel = segmented([['', '全部'], ['tr', '信风'], ['we', '西风'], ['pe', '极地东风']], '', pick); ctx.shell.controls(say, sel, sl); pick('');
      },
    },
    {
      title: '气压带和风带全图', text: '<p>点地球上任意一处，看那里的名称、成因和风向。</p>',
      enter() {
        set({ fit: .68 }); sketch(); latLines(); const c = curtain({}), B = belts({ opacity: .62 }), A = windArrows({ width: 3 }), L = BELTS.map((b) => [b, beltLabel(b, { shown: false })]), say = card(), keys = ['', 'ph', 'pe', 'sl', 'we', 'sh', 'tr', 'el'];
        const pick = (k, one) => {
          const on = k ? (one ? [one] : pair(k)) : null, w = k && BLOW[k]; B.put({ only: w ? SIDE[k].flatMap(pair) : on }); A.only(w ? on : k ? [] : null); c.on(k ? CELL[k] : [0, 1, 1, 1], .5);
          L.forEach(([b, l]) => l.show(on ? on.includes(b.id) : b.kind !== 'W')); bs.forEach((b, i) => b.put(keys[i] === k)); fig.put({ ...(k ? (w ? { at: SIDE[k].map((q) => AT[q]), blow: [k] } : { at: [AT[k]], winds: false }) : {}), outer: true });
          if (!k) say.put('7 个气压带，6 个风带', '从赤道到两极，气压带和风带相间排列。'); else if (one && w) { const b = beltOf(one); say.put(`${b.name}（${one.endsWith('n') ? '北' : '南'}半球）`, `吹${b.wind}，${one.endsWith('n') ? '向右' : '向左'}偏转形成。从${WHY[SIDE[k][0]][0]}吹向${WHY[SIDE[k][1]][0]}。`, tint(k)); } else say.put(...(w || WHY[k]), tint(k));
        };
        const bs = ['全部', '极地高压带', '极地东风带', '副极地低压带', '西风带', '副热带高压带', '信风带', '赤道低压带'].map((t, i) => toggle(t, false, () => pick(keys[i]), keys[i] ? { color: tint(keys[i]) } : {}));
        ctx.stage.onTap((ll) => { const b = ll && BELTS.find((q) => ll.lat >= q.lat[0] && ll.lat <= q.lat[1]); if (b) pick(b.id.slice(0, 2), b.id); });
        ctx.shell.controls(say, grid(2, ...bs)); pick('');
      },
    },
  ],
};
