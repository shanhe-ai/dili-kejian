import { h, button, slider, segmented } from '../../../shared/shell/ui.js';
import { svg, text, arrow, INK, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, SIGN, note, fact, verdict, bar, player, tap } from '../common.js';
import { prepareDujiangyan, dujiangyan, VIEWS, SPOT, INNER, OUTER, MAIN, wi, wo, wm } from '../dujiangyan.js';
import { lerp, smooth, split, QMIN, QMAX, NEED, SAND_IN, sand } from '../calc.js';

const CI = '#5cc8ff', CO = '#ffb36b', CM = '#4fd18b', SRC = '数据：《都江堰志》，没有算现代修建的水闸', r10 = (v) => Math.round(v / 10) * 10, cheng = (v) => (v * 10).toFixed(1).replace('.0', '');
const NAME = { yuzui: ['鱼嘴', '#ffc846'], weir: ['飞沙堰', '#ff9c7a'], mouth: ['宝瓶口', CM], inner: ['内江', CI], outer: ['外江', CO], main: ['岷江', '#ffffff'], lidui: ['离堆', '#d9c7a8'], plain: ['成都平原', '#cfe39a'], hill: ['玉垒山', '#cfe0c0'] };
const tags = (list) => list.map((k) => ctx.view.label({ html: ['yuzui', 'weir', 'mouth'].includes(k) ? `<b>${NAME[k][0]}</b>` : NAME[k][0], color: NAME[k][1], cls: ['yuzui', 'weir', 'mouth'].includes(k) ? 'pin' : 'part', x: SPOT[k][0], y: SPOT[k][1], e: SPOT[k][2], through: true }));
function open(q, v = VIEWS.all, sign = SIGN) { const { view } = ctx; view.setInset(); const m = dujiangyan(q); view.home(v, 1.1); Object.assign(view.rig, { elMin: 16, elMax: 88, min: .8, max: 4.5 }); note(sign); return m; }
const flow = (m, q, put, label = '岷江来水（立方米/秒）') => { const s = slider({ label, min: QMIN, max: QMAX, step: 50, value: q, color: CI, format: (v) => `${v}`, marks: [[700, '水少'], [2800, '涨水'], [6200, '大洪水']], onInput: (v) => { ctx.view.tween('flow', 0, () => {}); if (m.pl) m.pl.stop(); m.set(v); put(v); } }); m.onSet = (v) => { s.set(Math.round(v / 50) * 50); put(v); }; return s; };
/** 播放一次洪水：来水从 lo 涨到 hi，停一会儿，再退下去 */
const flood = (m, lo, hi, sec = 14) => { m.pl = player(sec, (t) => { const q = lerp(lo, hi, smooth(0, .42, t) * (1 - smooth(.64, 1, t))); m.set(q); if (m.onSet) m.onSet(q); }, { label: '播放一次洪水' }); return m.pl; };

/** 弯道横剖面：表层水往弯道外侧（内江），底层水带着沙石往弯道内侧（外江） */
const BEND = () => { const t = (x, y, s, c, a = 'middle') => `<text x="${x}" y="${y}" font-size="30" font-weight="700" fill="${c}" text-anchor="${a}">${s}</text>`, a = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" marker-end="url(#m${c.slice(1)})"/>`, mk = (c) => `<marker id="m${c.slice(1)}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.200" markerHeight="4.200" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${c}"/></marker>`; let st = ''; for (let i = 0; i < 26; i++) { const x = 330 + i * 8.5, y = 232 - Math.max(0, i - 6) * 3.3 - (i % 3) * 9; st += `<circle cx="${x}" cy="${y}" r="${6 + i % 3 * 2}" fill="#ffb347" stroke="#6b3508" stroke-width="2"/>`; }
  return `<svg viewBox="0 -38 570 358"><defs>${mk('#eefaff')}${mk('#ffb347')}</defs><path d="M0 60H50Q70 236 170 246Q300 256 400 200Q480 150 530 92H570V320H0Z" fill="#8a7357"/><path d="M53 92Q74 236 170 246Q300 256 400 200Q480 150 530 92Z" fill="#2f86b5"/>${st}${a('M470 116H110', '#eefaff')}${a('M150 222Q260 236 352 200', '#ffb347')}${t(300, 152, '表层：水清', '#eefaff')}${t(140, 2, '内江一侧', CI)}${t(140, 42, '（弯道外侧）', CI)}${t(430, 2, '外江一侧', CO)}${t(430, 42, '（弯道内侧）', CO)}${t(215, 298, '底层：带着沙石', '#ffd9a0')}</svg>`; };

/** 平面示意图：按模型的中心线画 */
function flat() {
  const k = .74, X = (x) => 30 + x * k, Y = (y) => 60 + (y - 60) * k, t = (x, y, s, o) => text(X(x), Y(y), s, { size: 36, w: 700, halo: true, ...o });
  const bank = (P, w, sd, a = 0, b = 1) => Array.from({ length: 61 }, (_, i) => { const c = a + (b - a) * i / 60, q = P.at(c), e = P.at(c, sd * w(q.x, sd)); return `${X(e.x).toFixed(1)} ${Y(e.y).toFixed(1)}`; }), river = (P, w) => `M${[...bank(P, w, -1), ...bank(P, w, 1).reverse()].join('L')}Z`, mw = (x, sd) => lerp(wm(x), sd < 0 ? 66 : 91, smooth(250, 425, x)), all = [river(MAIN, mw), river(OUTER, wo), river(INNER, wi)];
  let s = `<clipPath id="djy"><rect x="30" y="30" width="1200" height="690" rx="14"/></clipPath><g clip-path="url(#djy)"><path d="M0 0H1260V912H0Z" fill="#e6eed3"/><path d="M0 0L${[...bank(MAIN, mw, -1), ...bank(INNER, wi, -1, .02, .74)].join('L')}Q${X(1262)} ${Y(330)} ${X(1222)} ${Y(230)}T${X(1250)} 0Z" fill="#d9c499"/><path d="M${X(1108)} ${Y(430)}L${X(1216)} ${Y(430)}Q${X(1238)} ${Y(520)} ${X(1190)} ${Y(552)}Q${X(1120)} ${Y(566)} ${X(1104)} ${Y(470)}Z" fill="#c9a878" stroke="${INK}" stroke-width="3"/>` + all.map((d) => `<path d="${d}" fill="none" stroke="#1f78c1" stroke-width="7" stroke-linejoin="round"/>`).join('') + all.map((d) => `<path d="${d}" fill="#a9d8f3" stroke="#a9d8f3" stroke-width="2"/>`).join('') + '</g>';
  const names = t(660, 200, '玉垒山') + t(170, 530, '岷江', { c: BLUE }) + t(700, 340, '内江', { c: BLUE }) + t(740, 596, '外江', { c: BLUE }) + t(1290, 530, '离堆', { size: 32 }) + t(1480, 290, '成都平原', { size: 34 }) + arrow([[X(120), Y(640)], [X(202), Y(588)]], { c: BLUE, w: 8, head: 28 }) + arrow([[X(1390), Y(420)], [X(1500), Y(392)]], { c: BLUE, w: 8, head: 28 }) + arrow([[X(1180), Y(764)], [X(1270), Y(812)]], { c: BLUE, w: 8, head: 28 });
  s += `<path d="M${X(850)} ${Y(394)}L${X(1034)} ${Y(440)}L${X(1034)} ${Y(606)}L${X(850)} ${Y(546)}Z" fill="#cfe9f7" stroke="#1f78c1" stroke-width="4" stroke-dasharray="10 7"/>`;
  s += names;
  s += arrow([[X(930), Y(440)], [X(980), Y(570)]], { c: RED, w: 8, head: 28 }) + t(395, 452, '鱼嘴', { c: RED, anchor: 'end' }) + `<circle cx="${X(446)}" cy="${Y(455)}" r="10" fill="${RED}"/>` + t(950, 372 - 70, '飞沙堰', { c: RED }) + `<path d="M${X(950)} ${Y(326)}L${X(942)} ${Y(424)}" stroke="${RED}" stroke-width="3"/>` + t(1170, 330, '宝瓶口', { c: RED }) + `<path d="M${X(1166)} ${Y(354)}L${X(1156)} ${Y(414)}" stroke="${RED}" stroke-width="3"/>`;
  const row = (y, a, b) => text(60, y, a, { size: 32, w: 700, c: RED, anchor: 'start' }) + text(200, y, b, { size: 32, anchor: 'start' });
  return svg(s + (row(762, '鱼嘴', '分水：枯水时内江约六成，洪水时外江约六成') + row(806, '飞沙堰', '泄洪、排沙：多余的水和沙石翻过堰顶，回到外江') + row(850, '宝瓶口', '控制进水：口子窄，洪水再大也进不了太多')) + text(1230, 892, SIGN, { size: 28, c: '#56677f', anchor: 'end' }));
}

const PART = {
  yuzui: ['分水', '建在江心的堤，前端像鱼嘴，把岷江分成<b>内江</b>和<b>外江</b>。内江引水灌溉，外江是原来的河道，主要排洪。'],
  weir: ['泄洪、排沙', '内江旁边一段低矮的堰，只有约<b>2 米</b>高。内江水太多时，多余的水带着沙石翻过堰顶，回到外江。'],
  mouth: ['控制进水', '在山嘴上凿开的口子，平均宽约<b>20 米</b>，像瓶颈一样限制进水。水从这里流向成都平原。'],
};
const steps = [
  {
    title: '在江心分水，\n引水又防洪', text: '<p>两千多年前没有水泥和闸门，人们用堤和堰来管水。</p>',
    enter() {
      const { shell } = ctx, m = open(500); m.show('water'); tags(['main', 'hill', 'plain', 'yuzui', 'weir', 'mouth', 'inner', 'outer']); const say = verdict(), put = (q) => say.put(split(q).weir < 1 ? '水少：内江的水都去灌溉平原。' : q < 3000 ? '水多了：内江多余的水翻过飞沙堰。' : '洪水：多数水走外江，平原少受灾。'), s = flow(m, 500, put);
      put(500); shell.controls(fact('课本', '都江堰<b>防洪、灌溉并举</b>。'), say, s, flood(m, 500, 6000).el); m.pl.go();
    },
  },
  {
    title: '鱼嘴、飞沙堰、\n宝瓶口三个部分', text: '<p>点按钮或画面上的名字，走近看一看。</p>',
    enter() {
      const { view, shell } = ctx, m = open(1500); m.show('water'); const L = tags(['yuzui', 'weir', 'mouth', 'inner', 'outer', 'lidui']); const box = h('div'), bs = {};
      const pick = (k) => { view.home(VIEWS[k], 1.4); for (const x in bs) bs[x].classList.toggle('on', x === k); box.replaceChildren(k === 'all' ? fact('课本', '都江堰两千多年来<b>防洪、灌溉并举</b>，使成都平原成为“<b>天府之国</b>”。') : fact('补充', `<b>${PART[k][0]}</b>。${PART[k][1]}`)); };
      for (const [k, t] of [['yuzui', '鱼嘴'], ['weir', '飞沙堰'], ['mouth', '宝瓶口'], ['all', '看全景']]) bs[k] = button(t, () => pick(k), k === 'all' ? {} : { color: NAME[k][1] }); shell.controls(box, h('div.quad', null, Object.values(bs))); pick('all'); ['yuzui', 'weir', 'mouth'].forEach((k, i) => tap(L[i], () => pick(k)));
    },
  },
  {
    title: '鱼嘴分水：\n洪水多数走外江', text: '',
    enter() {
      const { shell } = ctx, m = open(500, VIEWS.yuzui, `${SIGN}　${SRC}`); m.show('water'); tags(['yuzui', 'inner', 'outer', 'main']);
      const b = bar('内江', '外江', CI, CO), say = verdict(), put = (q) => { const s = split(q), a = s.inner / q, n = cheng(a); b.put(a, `内江 ${n} 成`, `外江 ${cheng(1 - n / 10)} 成`); say.put(q < 1000 ? '水少：内江分到的水比外江多。' : +n === 5 ? '内江、外江分到的水差不多。' : a > .5 ? '水在涨：外江分到的越来越多。' : '水大：多数水走外江，平原少受灾。'); }, s = flow(m, 500, put);
      put(500); shell.controls(fact('补充', '枯水时内江约占六成，洪水时外江约占六成。'), b, say, s, flood(m, 500, 6000).el); m.pl.go();
    },
  },
  {
    title: '鱼嘴排沙：\n沙石多数去外江', text: '<p>鱼嘴建在岷江拐弯的地方。</p>',
    enter() {
      const { shell, view } = ctx, m = open(2600, VIEWS.bend, `${SIGN}　${SRC}`); tags(['yuzui', 'inner', 'outer', 'main']); view.overlay(h('div.inset', null, h('div', { html: BEND() }), h('div.cap', null, '弯道的横剖面（示意）'))); view.home({ ...VIEWS.bend, offY: 24, offX: -4 }, 1.2); m.show('sand'); const box = h('div');
      const put = (k) => { m.show(k); box.replaceChildren(fact('补充', k === 'sand' ? `底层的水带着<b>沙石</b>去外江一侧。每 100 份卵石，只有约 ${SAND_IN} 份进内江。` : '江水拐弯时，表层的<b>清水</b>冲向内江一侧。')); }; put('sand'); shell.controls(box, segmented([['sand', '看沙石'], ['water', '看水']], 'sand', put));
    },
  },
  {
    title: '飞沙堰：\n水多了自己翻出去', text: '',
    enter() {
      const { shell } = ctx, m = open(500, VIEWS.weir, `${SIGN}　${SRC}`); tags(['weir', 'inner', 'outer', 'mouth']); m.show('water'); const b = bar('', '', '#ff9c7a', CM), say = verdict(); let k = 'water';
      const put = (q) => { const s = split(q), a = k === 'sand' ? sand(q).weir / SAND_IN : s.weir / s.inner, w = k === 'sand' ? '沙石' : '水'; b.put(a, a < .12 ? '' : `${Math.round(a * 100)}%`, `${Math.round((1 - a) * 100)}%`); say.put(s.weir < 1 ? '水面低于堰顶：水都被拦向宝瓶口。' : k === 'sand' ? (a > .7 ? '水翻过堰顶，把大部分沙石也甩了出去。' : '翻出去的水还少，沙石会留在河底。') : a > .5 ? '内江一半以上的水翻过堰顶，回到外江。' : '水面高过堰顶，多余的水开始翻出去。'); };
      const s = flow(m, 500, put); put(500); shell.controls(h('p.tip', { html: '内江里的：<b style="color:#ff9c7a">翻出去</b>，<b style="color:#4fd18b">进宝瓶口</b>' }), b, say, segmented([['water', '看水'], ['sand', '看沙石']], 'water', (v) => { k = v; m.show(v); put(m.q); }), s, flood(m, 500, 5000).el); m.pl.go();
    },
  },
  {
    title: '飞沙堰只修\n约 2 米高', text: '',
    enter() {
      const { shell } = ctx, m = open(600, VIEWS.weir, `${SIGN}　堰高改变后的水量是推算`); tags(['weir', 'inner', 'outer', 'mouth']); m.show('water'); let c = 2, q = 600; const say = verdict(), v = h('b'), tried = new Set();
      const put = () => { const s = m.set(q, c), dry = q < 1000 && s.mouth < NEED * .98, wet = s.mouth > 1000, low = q > 1000 && c < 2; v.textContent = low ? '不到 680' : r10(s.mouth); tried.add(`${c}${q}`); say.put(q < 1000 ? (dry ? '水翻走太多，进宝瓶口的水不够灌溉。' : '进宝瓶口的水够灌溉。') : wet ? '洪水翻不出去，涌进平原，要成灾！' : low ? '堰太低：洪水能翻出去，平原平安；可是到了春天存不住水。' : '多余的洪水翻了出去，平原平安。', dry || wet ? 'bad' : 'ok'); };
      const g = h('div.readout', null, h('div.k', null, '进宝瓶口（立方米/秒）'), h('div.v', null, v)); shell.controls(fact('补充', '古人说：“<b>深淘滩，低作堰</b>”。堰太低不够灌溉，太高排不了洪。'), segmented([[600, '春天灌溉'], [6000, '夏天洪水']], 600, (x) => { q = x; put(); }), segmented([[1, '1 米'], [2, '2 米'], [4, '4 米']], 2, (x) => { c = x; put(); }), g, say); put();
    },
  },
  {
    title: '宝瓶口：\n洪水再大也进不多', text: '<p>来水涨得很快，进宝瓶口的水只多一点。</p>',
    enter() {
      const { shell, view } = ctx, m = open(1000, VIEWS.mouth, `${SIGN}　${SRC}`); m.show('water'); tags(['mouth', 'lidui', 'inner', 'weir', 'plain']); view.home({ ...VIEWS.mouth, offY: 10 }, 1.1);
      const X = (q) => 62 + q / QMAX * 480, Y = (q) => 262 - q / QMAX * 225, T = (x, y, s, c, a) => `<text x="${x}" y="${y}" font-size="28" font-weight="600" fill="${c}" text-anchor="${a || 'start'}">${s}</text>`; let a = '', b = ''; for (let q = 0; q <= QMAX; q += 100) { a += `${q ? 'L' : 'M'}${X(q)} ${Y(q)}`; b += `${q ? 'L' : 'M'}${X(q)} ${Y(split(q).mouth)}`; }
      const el = h('div.inset', { html: `<svg viewBox="0 0 570 312"><path d="M62 24V262H556" fill="none" stroke="#b9c8df" stroke-width="3"/><path d="${a}" fill="none" stroke="${CI}" stroke-width="6"/><path d="${b}" fill="none" stroke="${CM}" stroke-width="6"/><line class="n" y1="24" y2="262" stroke="#fff" stroke-width="2"/><circle class="p" r="10" fill="${CI}" stroke="#fff" stroke-width="3"/><circle class="q" r="10" fill="${CM}" stroke="#fff" stroke-width="3"/>${T(250, 110, '岷江来水', CI, 'end')}${T(330, 222, '进宝瓶口', CM)}${T(556, 300, '岷江来水越来越大', '#b9c8df', 'end')}</svg>` }); view.overlay(el);
      const A = h('b'), B = h('b'), box = (k, v, c) => h('div.readout', { style: { '--c': c } }, h('div.k', null, k), h('div.v', null, v)), say = verdict(), Q = (s) => el.querySelector(s), put = (q) => { const s = split(q); A.textContent = Math.round(q / 50) * 50; B.textContent = r10(s.mouth); for (const [c, v] of [['.p', q], ['.q', s.mouth]]) { Q(c).setAttribute('cx', X(q)); Q(c).setAttribute('cy', Y(v)); } Q('.n').setAttribute('x1', X(q)); Q('.n').setAttribute('x2', X(q)); say.put(s.mouth < NEED ? '来水少：内江的水都进了宝瓶口。' : q < 1500 ? '进宝瓶口的水够灌溉了。' : q < 4500 ? '来水涨得快，进水涨得慢。' : '来水涨到很大，进水还是只有六七百。'); };
      const s = flow(m, 1000, put, '岷江来水'); put(1000); shell.controls(h('div.duo', null, box('岷江来水', A, CI), box('进宝瓶口', B, CM)), say, s, h('p.tip', null, '单位：立方米/秒'), flood(m, 1000, 6500).el); m.pl.go();
    },
  },
  {
    title: '三个部分\n一起管水', text: '',
    enter() {
      const { shell } = ctx, m = open(QMIN, VIEWS.all, `${SIGN}　${SRC}`); m.show('water'); tags(['yuzui', 'weir', 'mouth', 'inner', 'outer']); const row = (k) => { const t = h('span'), el = h('div.part-row', { style: { '--c': NAME[k][1] } }, h('b', null, NAME[k][0]), t); return { el, t }; }, A = row('yuzui'), B = row('weir'), C = row('mouth');
      const put = (q) => { const s = split(q), a = s.inner / q; A.t.textContent = `内江分到 ${cheng(a)} 成的水`; B.t.textContent = s.weir < 1 ? '水面低于堰顶，不翻水' : `内江的水翻出去 ${Math.round(s.weir / s.inner * 100)}%`; C.t.textContent = `进水每秒约 ${r10(s.mouth)} 立方米`; }; m.onSet = put; put(QMIN);
      shell.controls(A.el, B.el, C.el, segmented([[QMIN, '枯水期'], [6000, '洪水期']], QMIN, (q) => m.to(q, 3.5)));
    },
  },
];
export default {
  title: '都江堰怎样分水排沙', card: '都江堰怎样<br>分水排沙', question: '鱼嘴分水，飞沙堰泄洪排沙，宝瓶口控制进水。', flat, steps, prepare: prepareDujiangyan, cover() { const { view } = ctx; view.show(true); view.setInset(); const m = dujiangyan(1800); m.show('water'); view.home({ ...VIEWS.all, fit: 1.3, el: 34 }, 1.2); },
  enter() { ctx.view.show(true); }, leave() { ctx.view.show(false); },
};
