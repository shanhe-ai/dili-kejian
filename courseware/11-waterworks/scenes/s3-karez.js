import { h, button, slider, segmented } from '../../../shared/shell/ui.js';
import { svg, text, arrow, INK, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, note, fact, verdict, player, tap } from '../common.js';
import { prepareKarez, karez, VIEWS, SPOT } from '../karez.js';
import { evaporate, outlet, KZ } from '../calc.js';

const SIGN = '示意图，竖直方向夸大约 10 倍，竖井只画了一部分', W_ = '#6cc6ff';
const NAME = { mountain: ['高山冰雪', '#ffffff'], shaft: ['竖井', '#ffc846'], tunnel: ['暗渠', W_], canal: ['明渠', '#4fd18b'], pond: ['涝坝', '#ff9c7a'], water: ['地下水', '#2f9be0'], oasis: ['绿洲', '#a6d46a'], gobi: ['戈壁', '#e2b878'], open: ['地面上的明渠', '#4fd18b'] };
const tags = (list) => list.map((k) => ctx.view.label({ text: NAME[k][0], color: NAME[k][1], cls: 'part', x: SPOT[k][0], y: SPOT[k][1], e: SPOT[k][2], through: true }));
function open(o, v = VIEWS.all, sign = SIGN) { const { view } = ctx; view.setInset(); const m = karez(o); way = o.mode || 'under'; view.home(v, 1.1); Object.assign(view.rig, { elMin: 6, elMax: 85, min: .8, max: 5 }); note(sign); return m; }

let way = 'under'; // 现在画面上是暗渠还是明渠，平面图跟着变
const turn = (m, v, o) => { way = v; m.set({ mode: v, ...o }); ctx.shell.redrawFlat(); };
/** 课本式剖面示意图 */
function flat(step) {
  const t = (x, y, s, o) => text(x, y, s, { size: 36, w: 700, halo: true, ...o }), g = (x) => 190 + (x - 270) * .42, u = (x) => 470 + (x - 300) * .037, known = way === 'under', top = `L270 ${g(270)}L1085 ${g(1085)}L1096 ${g(1085) + 34}H1150L1162 ${g(1162)}L1230 ${g(1230)}`, red = (x, y, s, x2, y2) => `<path d="M${x} ${y + (y2 > y ? 20 : -22)}L${x2} ${y2}" stroke="${RED}" stroke-width="3"/>` + t(x, y, s, { c: RED });
  let s = `<path d="M30 800V120L90 70L150 130L200 92${top}V800Z" fill="#e3c796"/><path d="M36 115L90 70L150 130L200 92L232 137L196 150L160 172L118 150L74 168L36 150Z" fill="#fff" stroke="#9fb3c8" stroke-width="3"/><path d="M30 400Q190 404 420 ${u(420) - 4}T1230 712V800H30Z" fill="#8cc6ee" opacity=".85"/><path d="M30 120L90 70L150 130L200 92${top}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M1089 ${g(1085) + 12}L1096 ${g(1085) + 34}H1150L1156 ${g(1085) + 12}Z" fill="#3f9fdc"/>`;
  if (known) { for (let x = 350; x < 900; x += 90) s += `<path d="M${x - 9} ${g(x) - 8}V${u(x) - 18}H${x + 9}V${g(x) - 2}" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M${x - 36} ${g(x) - 14}L${x - 12} ${g(x) - 24}V${g(x) - 4}ZM${x + 36} ${g(x) + 14}L${x + 12} ${g(x) - 12}V${g(x) + 6}Z" fill="#a97c45"/>`; s += `<path d="M300 ${u(300) - 24}L960 ${u(960) - 14}L1004 ${g(1004)}L300 ${u(300)}Z" fill="#3f9fdc" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M1000 ${g(1000) - 3}L1088 ${g(1088) - 3}" stroke="#3f9fdc" stroke-width="9"/>` + arrow([[560, u(560) - 10], [670, u(670) - 10]], { c: '#ffffff', w: 5, head: 20 }) + red(640, 250, '竖井', 621, g(621) - 14) + red(560, 590, '暗渠', 560, u(560)) + red(960, 600, '明渠', 1040, g(1040) + 4) + red(1110, 660, '涝坝', 1122, g(1085) + 36); } else s += `<path d="M290 ${g(290) - 4}L1088 ${g(1088) - 4}" stroke="#3f9fdc" stroke-width="12"/>` + red(640, 240, '地面上的明渠', 660, g(660) - 12);
  for (const x of [1172, 1194, 1216]) s += `<ellipse cx="${x}" cy="${g(x) - 42}" rx="11" ry="44" fill="#5f9440"/>`; s += t(92, 40, '冰雪融水') + arrow([[90, 190], [110, 380]], { c: BLUE, w: 7, head: 26 }) + arrow([[170, 200], [220, 390]], { c: BLUE, w: 7, head: 26 }) + t(200, 620, '地下水', { c: BLUE }) + t(900, 330, '戈壁') + t(1180, 440, '绿洲', { c: '#3c7a2a' });
  return svg(s + text(630, 846, known ? (step > 1 ? '暗渠比地面平缓，地下的水就能自己流出地面。' : '从山麓到绿洲的剖面') : '从山麓到绿洲，引水要走很远的路', { size: 32 }) + text(1230, 890, '示意图，未按真实比例', { size: 28, c: '#56677f', anchor: 'end' }));
}

const PART = {
  source: ['水从哪里来', '高山上的冰雪融水和雨水渗入地下，成为<b>地下水</b>，顺着地势流向盆地。'],
  shaft: ['竖井', '挖渠时用来运土、通风。一般每隔 20—70 米一口，越靠近山越深，最深的有 <b>90 多米</b>。'],
  tunnel: ['暗渠', '坎儿井的主体，是<b>地下的水渠</b>。上段汇集地下水，下段把水送出去。一般高约 1.7 米、宽约 1.2 米。'],
  canal: ['明渠', '水流出地面以后走的一小段水渠，通到涝坝和农田。'],
  pond: ['涝坝', '就是<b>蓄水池</b>。把水存起来，晒暖了再去浇地。'],
};
const steps = [
    {
      title: '渠修在地下，\n水少蒸发', text: '<p>新疆吐鲁番又干又热，一年的蒸发量远远超过降水量。</p>',
      enter() {
        const { view, shell } = ctx, m = open({ mode: 'open' }, VIEWS.top); m.set({ lost: .55 }); tags(['mountain', 'gobi', 'oasis']); const T = tags(['open']), U = tags(['tunnel', 'shaft']), say = verdict(), box = (k, v, c) => h('div.readout', { style: { '--c': c } }, h('div.k', null, k), h('div.v', null, v, h('small', null, '毫米')));
        const put = (v) => { turn(m, v); T.forEach((l) => l.show(v === 'open')); U.forEach((l) => l.show(v !== 'open')); say.put(v === 'open' ? '明渠在地面上：太阳晒、热风吹，水在路上就蒸发了。' : '暗渠在地下：晒不到、吹不到，水蒸发得少。', v === 'open' ? 'bad' : 'ok'); };
        const sg = segmented([['open', '明渠'], ['under', '暗渠']], 'open', (v) => { view.tween('auto', 0, () => {}); put(v); }); put('open'); shell.controls(h('div.duo', null, box('一年降水', `约 ${KZ.rain}`, W_), box('一年蒸发', '约 3000', '#ff8a5c')), say, sg); view.tween('auto', 6, () => {}, { done: () => { sg.put('under'); put('under'); } });
      },
    },
    {
      title: '坎儿井由\n四个部分组成', text: '<p>点按钮或画面上的名字，走近看一看。</p>',
      enter() {
        const { view, shell } = ctx; open({}); const T = tags(['mountain', 'water', 'shaft', 'tunnel', 'canal', 'pond', 'oasis']); const box = h('div'), bs = {}; const pick = (k) => { view.home(VIEWS[k], 1.5); for (const x in bs) bs[x].classList.toggle('on', x === k); box.replaceChildren(k === 'all' ? fact('补充', '坎儿井由<b>竖井、暗渠、明渠、涝坝</b>四部分组成。水从山上一直流到绿洲。') : fact('补充', `<b>${PART[k][0]}</b>。${PART[k][1]}`)); };
        for (const [k, t] of [['source', '水源'], ['shaft', '竖井'], ['tunnel', '暗渠'], ['canal', '明渠'], ['pond', '涝坝'], ['all', '全景']]) bs[k] = button(t, () => pick(k), NAME[k] ? { color: NAME[k][1] } : {}); const order = ['source', 'shaft', 'tunnel', 'canal', 'pond', 'all']; let cur = 'all'; const show = (k) => { cur = k; pick(k); }, pl = player(26, (t) => { const k = order[Math.min(5, Math.floor(t * 6))]; if (k !== cur) show(k); }, { label: '跟着水走一遍' });
        for (const k in bs) bs[k].addEventListener('click', () => { cur = k; pl.reset(); }); ['source', 'source', 'shaft', 'tunnel', 'canal', 'pond'].forEach((k, i) => tap(T[i], () => { pl.reset(); show(k); })); shell.controls(box, h('div.trio', null, Object.values(bs)), pl.el); show('all');
      },
    },    {
      title: '暗渠坡度缓，\n水自己流出地面', text: '<p>暗渠最上游的一头在山前地下约 90 米深处。改变暗渠的坡度，看水从哪里流出地面。挖的时候是从出水口往山的方向挖。</p>',
      enter() {
        const { shell, view } = ctx, m = open({}), say = verdict(), put = (k) => { const i = k / 1000, L = outlet(i); m.set({ slope: i }); say.put(k < .25 ? '渠是平的，水流不动。' : k >= 25 ? '和地面一样陡，甚至更陡：水永远在地下，出不来。' : L > KZ.longest ? '暗渠的坡度和地面太接近，要挖很长才能出水。' : L < 4400 ? `水顺着缓坡自己流，暗渠长 ${(L / 1000).toFixed(1)} 千米就露出地面。` : `渠越陡，露出地面的地方越远：暗渠要长 ${(L / 1000).toFixed(1)} 千米。`, k < .25 || k >= 25 ? 'bad' : L < 4400 ? 'ok' : ''); };
        tags(['mountain', 'water', 'tunnel', 'oasis']); put(0); const sl = slider({ label: '每 1000 米下降', min: 0, max: 30, step: .5, value: 0, color: W_, format: (v) => `${v} 米`, ticks: [25], marks: [[0, '平的'], [25, '和地面一样']], onInput: (k) => { view.tween('slope', 0, () => {}); put(k); } }); shell.controls(say, sl, fact('补充', '地面坡度约 1/40，比暗渠陡得多，所以两条线会相交，水就自己流出来。')); view.tween('slope', 5, (t) => { const k = Math.round(t * 3) / 2; if (k !== sl.value) { sl.set(k); put(k); } }, { delay: 1, easing: (t) => t });
      },
    },    {
      title: '暗渠改成明渠，\n水在路上蒸发', text: '',
      enter() {
        const { shell } = ctx, m = open({ mode: 'open' }, VIEWS.top, `${SIGN}<br>粗略推算，偏大：水面宽 1.2 米，年蒸发量 3000 毫米，没有算渗漏`), T = tags(['open']), U = tags(['tunnel', 'shaft']); let km = 5, ls = 20, mode = 'open'; const a = h('span'), b = h('span'), box = (k, v, u, c) => h('div.readout', { style: { '--c': c } }, h('div.k', null, k), h('div.v', null, v, h('small', null, u))), say = verdict();
        const put = () => { const e = evaporate(km, ls), o = mode === 'open'; m.set({ lost: e.share }); if (way !== mode || m.mode !== mode) turn(m, mode); T.forEach((l) => l.show(o)); U.forEach((l) => l.show(!o)); a.textContent = o ? (e.share * 100).toFixed(e.share < .1 ? 1 : 0) : '很少'; a.nextSibling.textContent = o ? '%' : ''; b.textContent = o ? (e.lost / 1e4).toFixed(1) : '很少'; b.nextSibling.textContent = o ? '万立方米' : ''; say.put(o ? '渠越长、水越少，损失的比例越大。' : '水在地下流，太阳晒不到，热风吹不到，蒸发很少。', o ? '' : 'ok'); };
        const els = [segmented([['open', '明渠'], ['under', '暗渠']], 'open', (v) => { mode = v; put(); }), h('div.duo', null, box('路上蒸发掉', a, '%', '#ff8a5c'), box('一年损失', b, '万立方米', '#ff8a5c')), say, slider({ label: '渠长', min: 1, max: 25, step: 1, value: 5, color: '#4fd18b', format: (v) => `${v} 千米`, onInput: (v) => { km = v; put(); } }), slider({ label: '水量', min: 3, max: 40, step: 1, value: 20, color: W_, format: (v) => `每秒 ${v} 升`, onInput: (v) => { ls = v; put(); } })]; put(); shell.controls(...els);
      },
    },    {
      title: '大风沙埋明渠，\n埋不住暗渠', text: '<p>吐鲁番一年里刮大风的日子很多。</p>',
      enter() {
        const { shell, view } = ctx, m = open({ mode: 'open' }, VIEWS.top), dust = view.overlay(h('div.dust')), say = verdict(), T = tags(['open']), U = tags(['tunnel', 'shaft']); U.forEach((l) => l.show(false)); m.set({ lost: .1 });
        const calm = () => { m.clean(); dust.classList.remove('on'); view.tween('calm', 0, () => {}); }, run = () => { calm(); dust.classList.add('on'); say.put('风沙来了……'); m.storm(4.5); view.tween('calm', 4.6, () => {}, { done: () => { dust.classList.remove('on'); say.put(m.mode === 'open' ? '沙子埋住了明渠，要重新挖开。' : '暗渠在地下，水照样流。井口堆一圈土，能挡住吹来的沙。', m.mode === 'open' ? 'bad' : 'ok'); } }); }, blow = button('再刮一场', run, { kind: 'primary' });
        shell.controls(say, segmented([['open', '明渠'], ['under', '暗渠']], 'open', (v) => { calm(); turn(m, v); T.forEach((l) => l.show(v === 'open')); U.forEach((l) => l.show(v !== 'open')); run(); }), blow); run(); return calm;
      },
    },    {
      title: '坎儿井适应\n当地的自然环境', text: '',
      enter() {
        const { view, shell } = ctx; open({}); tags(['mountain', 'water', 'tunnel', 'shaft', 'oasis']); const box = h('div'), E = [['降水少，蒸发强', 'tunnel', '渠修在<b>地下</b>，水在路上蒸发得少。'], ['冰雪融水渗入地下', 'source', '高山冰雪融水是主要水源，坎儿井把<b>地下水</b>引出来。'], ['地面向盆地倾斜', 'all', '暗渠比地面平缓，水能<b>自己流</b>出地面，不用动力。'], ['砂砾和黏土很结实', 'shaft', '砂砾和黏土胶结在一起，<b>不容易塌</b>，能挖出深井和长渠。']]; let cur = -1;
        const show = (i) => { cur = i; view.home(VIEWS[E[i][1]], 1.4); bs.forEach((b, k) => b.classList.toggle('on', k === i)); box.replaceChildren(fact('补充', E[i][2])); }, pl = player(20, (t) => { const i = Math.min(3, Math.floor(t * 4)); if (i !== cur) show(i); }, { label: '依次播放' }), bs = E.map((e, i) => button(e[0], () => { pl.reset(); show(i); }));
        shell.controls(box, ...bs, pl.el); pl.go();
      },
    },
];
export default {
  title: '坎儿井为什么修在地下', card: '坎儿井为什么<br>修在地下', question: '渠在地下，水少蒸发，还能自己流到绿洲。', flat, prepare: prepareKarez,
  cover() { const { view } = ctx; view.show(true); view.setInset(); karez(); view.home(VIEWS.all, 1); }, enter() { ctx.view.show(true); }, leave() { ctx.view.show(false); },
  steps,
};
