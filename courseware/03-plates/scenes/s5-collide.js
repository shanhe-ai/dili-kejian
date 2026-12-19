import { h, button, toggle, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { svg, text, arrow, INK, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, note, player, tour } from '../common.js';
import { block, backdrop, blockRig, BLOCK_VIEW, BOX } from '../block.js';
import { terrain, loadPatches } from '../terrain.js';

const SIGN = '示意图，未按真实比例';
const ARROW = (c, left) => `<svg viewBox="0 0 170 70"><path d="${left ? 'M165 24H62V6L6 35l56 29V46h103z' : 'M5 24h103V6l56 29-56 29V46H5z'}" fill="${c}" stroke="#10182a" stroke-width="4" stroke-linejoin="round"/></svg>`;
const RED_ = '#ff8a5c', CY = '#5ccbff';
/** 板块名和运动方向，贴在剖面正面 */
function plates(a, b, pull) {
  const { stage } = ctx, y = -.54, L = [], put = (o) => { L.push(stage.label(o)); };
  [[a, -1], [b, 1]].forEach(([t, k]) => put({ html: `<b>${t}</b>${ARROW(pull ? CY : RED_, pull ? k < 0 : k > 0)}`, cls: 'push', at: (v) => v.set(k * .96, y, BOX.z + .02) }));
  return { show: (v) => L.forEach((l) => l.show(v)) };
}
/** 随进度出现的部位标注。f(s) 返回 [x, y, z]，on(s) 决定什么时候显示 */
function tags(b, list) {
  const { stage } = ctx, L = list.map(([t, f, on, c]) => stage.label({ text: t, cls: 'part', color: c, shown: false, at: (v) => v.set(...f(b.s)) })); let vis = true;
  const sync = () => L.forEach((l, i) => l.show(vis && list[i][2](b.s))); sync(); return { sync, show(v) { vis = v; sync(); } };
}
const F = BOX.z + .01;
const TAG = [
  [['海洋', () => [0, .06, .2], (s) => s < .28, '#5aa9ec'], ['高大的山脉', () => [-.03, .60, 0], (s) => s > .72, '#ffffff'], ['高原', () => [-.72, .30, 0], (s) => s > .85, '#f2c86a'], ['岩层弯曲、地壳变厚', () => [-.02, -.60, F], (s) => s > .6, '#ffb58c']],
  [['海沟', () => [-.14, .06, .1], (s) => s > .25, '#b9a0ff'], ['高大的山脉', (s) => [.46, .22 + .42 * s, -.1], (s) => s > .62, '#ffffff'], ['火山', () => [.74, .40, .34], (s) => s > .92, '#ff7a4a'], ['拓展：大洋板块俯冲到大陆板块下面', () => [.14, -.60, F], (s) => s > .3, '#8fb6d8']],
  [['裂谷', () => [0, .25, .1], (s) => s > .16 && s < .45, '#ffc846'], ['狭长的海', () => [0, .22, .1], (s) => s >= .52 && s < .74, '#5aa9ec'], ['海洋', () => [-.62, .10, .1], (s) => s >= .82, '#5aa9ec'], ['洋中脊', () => [0, .05, F], (s) => s >= .82, '#ff8f8f'], ['拓展：岩浆涌上来', () => [0, -.36, F], (s) => s > .3, '#ff9a4a']],
];
/** 真实地形对照 */
const REAL = {
  himalaya: { name: '喜马拉雅山脉', view: { lat: 40, lon: -82, fit: 1.16 }, ex: 24, tags: [['喜马拉雅山脉', 28.2, 84.5, '#ffffff'], ['青藏高原', 33, 87.5, '#f2c86a'], ['印度半岛', 23.6, 79, '#a8d08a']], text: '印度洋板块与亚欧板块碰撞，形成喜马拉雅山脉。' },
  andes: { name: '安第斯山脉', view: { lat: 36, lon: -82, fit: 1.14 }, ex: 24, tags: [['安第斯山脉', -20, -67.5, '#ffffff'], ['海沟', -22, -71.2, '#b9a0ff'], ['太平洋', -20, -79, '#5aa9ec']], text: '南极洲板块与美洲板块碰撞，形成安第斯山脉。紧挨着山脉的海底是很深的海沟。' },
  rift: { name: '大裂谷', full: '东非大裂谷', view: { lat: 44, lon: -90, fit: 1.12 }, ex: 34, tags: [['东非大裂谷', -5.2, 29.6, '#ffc846'], ['', 2.5, 36.1, '#ffc846'], ['埃塞俄比亚高原', 9.8, 38.6, '#f2c86a']], text: '大陆正在这里裂开，形成又长又深的谷地。' },
  redsea: { name: '红海', view: { lat: 46, lon: -90, fit: 1.12 }, ex: 26, tags: [['红海', 20.5, 38.4, '#5aa9ec'], ['非洲板块', 25, 29.5, '#6fb7ee'], ['印度洋板块', 22, 45.5, '#c58ae0']], text: '非洲板块与印度洋板块张裂，海水灌进来，形成狭长的红海。' },
  atlantic: { name: '大西洋', view: { lat: 48, lon: -90, fit: 1.2 }, ex: 60, tags: [['洋中脊', -18, -12.6, '#ff8f8f'], ['南美洲', -12, -42, '#c58ae0'], ['非洲', -14, 16, '#ee7f4c']], text: '板块继续张裂，大洋越来越宽。拓展：大洋中部的洋中脊，是新海底诞生的地方。' },
};

/** 一个可调模型 + 若干真实地形 */
function lab(mode, { label, names, real, marks, say, pull }) {
  const { stage, shell } = ctx; stage.base(); blockRig(); stage.home(BLOCK_VIEW, 1); const b = block(mode), P = plates(names[0], names[1], pull), T = tags(b, TAG[mode]), n = note(SIGN); let pic = null, extra = [], cur = 'model';
  const box = h('div.verdict', null, say(0)), put = (s, quiet) => { b.set(s); T.sync(); box.textContent = say(s); if (!quiet) sl.set(s); };
  const play = player('block', 9, put, () => b.s), stop = play.stop;
  const sl = slider({ label, min: 0, max: 1, step: .005, value: 0, color: pull ? CY : '#ff8a5c', format: (v) => `${Math.round(v * 100)}%`, marks, onInput: (v) => { stop(); put(v, true); } });
  const ctl = h('div.grid', null, sl, grid(2, play, button('还原', () => { stop(); put(0); })));
  const show = (k) => {
    cur = k; stop(); extra.forEach((x) => x.remove()); extra = []; if (pic) { pic.remove(); pic = null; } const m = k === 'model'; b.group.visible = m; P.show(m); T.show(m); ctl.style.display = m ? '' : 'none';
    if (m) { stage.home(BLOCK_VIEW, .9); box.textContent = say(b.s); n.textContent = SIGN; blockRig(); } else {
      const R = REAL[k]; pic = terrain(k, { ex: R.ex }); Object.assign(stage.rig, { wide: 1.55, latMin: 12, latMax: 88, max: 2.2 }); stage.home({ roll: 0, offY: 3, ...R.view }, .9); box.textContent = R.text; n.textContent = `真实地形，垂直方向夸大约 ${R.ex} 倍`;
      extra = R.tags.filter((t) => t[0]).map(([t, la, lo, c]) => { const p = pic.at(la, lo, .02); return stage.label({ text: t, cls: 'dot real', color: c, at: (v) => v.copy(p) }); });
    }
    stage.touch();
  };
  shell.controls(box, ctl, segmented([['model', '模型'], ...real.map((k) => [k, REAL[k].name])], 'model', show)); play.start(1.2);
  return { b, put, show, get cur() { return cur; } };
}

/** 课本式剖面示意图 */
function diagram() {
  const t = (x, y, s, o) => text(x, y, s, { size: 34, w: 700, ...o });
  const A = `<path d="M60 250H430L520 215L585 130L625 175L665 96L710 180L760 150L820 235L880 250H1200V350H60Z" fill="#dcbf93" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M60 300H430Q540 300 560 270T640 268T720 280T800 298H1200" fill="none" stroke="#9c7449" stroke-width="3"/><path d="M640 350L690 180" stroke="${INK}" stroke-width="3" stroke-dasharray="10 7"/>`;
  const a = A + t(210, 222, '板块') + t(1060, 222, '板块') + t(700, 62, '山脉', { c: RED }) + arrow([[110, 325], [330, 325]], { c: RED, w: 9, head: 32 }) + arrow([[1150, 325], [930, 325]], { c: RED, w: 9, head: 32 }) + t(630, 400, '碰撞挤压：在陆地上常形成山脉', { size: 36 });
  const y = 480, R = `<path d="M60 ${y + 60}H420L450 ${y + 105}H510L540 ${y + 150}H720L750 ${y + 105}H810L840 ${y + 60}H1200V${y + 240}H60Z" fill="#dcbf93" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M523 ${y + 125}H737L721 ${y + 148}H539Z" fill="#8cc6ee"/><path d="M606 ${y + 240}L622 ${y + 152}H638L654 ${y + 240}Z" fill="#f0683c"/>`;
  const r = R + t(220, y + 30, '板块') + t(1040, y + 30, '板块') + t(630, y + 62, '裂谷或海洋', { c: BLUE }) + arrow([[380, y + 200], [150, y + 200]], { c: BLUE, w: 9, head: 32 }) + arrow([[880, y + 200], [1110, y + 200]], { c: BLUE, w: 9, head: 32 }) + t(560, y + 196, '岩浆', { size: 30, c: '#b23a15', anchor: 'end' }) + t(630, y + 292, '张裂拉开：常形成裂谷或海洋', { size: 36 });
  return svg(a + r + text(630, 872, SIGN, { size: 28, c: '#56677f' }));
}

export default {
  title: '造山和裂谷', question: '板块碰撞隆起山脉，张裂形成裂谷和海洋', flat: diagram, load: loadPatches,
  steps: [
    {
      title: '大陆碰大陆，\n隆起高大的山脉', text: '<p>岩层受到挤压，弯曲、变厚、隆起。拖动滑块可以自己挤。</p>',
      enter() { lab(0, { label: '挤压', names: ['亚欧板块', '印度洋板块'], real: ['himalaya'], marks: [[.42, '相撞'], [1, '隆起']], say: (s) => (s < .4 ? '两块大陆之间还隔着海洋，正在靠近。' : s < .55 ? '海洋消失，两块大陆撞上了。' : s < .85 ? '岩层弯曲、变厚，地面隆起。' : '形成了高大的山脉。山上的岩石里有海洋生物化石，因为这里以前是海洋。') }); },
    },
    {
      title: '板块碰撞挤压，\n常形成山脉', text: '<p>一边是大洋板块，一边是大陆板块，碰撞挤压的地方也会隆起山脉。</p>',
      enter() { lab(1, { label: '挤压', names: ['大洋板块', '大陆板块'], real: ['andes'], marks: [[.3, '海沟'], [.68, '山脉'], [1, '火山']], say: (s) => (s < .22 ? '大洋板块和大陆板块相互挤压。拓展：海底已经开始向大陆下面俯冲。' : s < .6 ? '拓展：大洋板块俯冲到大陆板块下面，边缘出现很深的海沟。' : s < .9 ? '大陆边缘受到碰撞挤压，隆起成山脉。' : '形成了高大的山脉。拓展：地下的岩浆上升，形成火山。') }); },
    },
    {
      title: '板块张裂，\n形成裂谷和海洋', text: '<p>地面先断裂下陷，再灌进海水，变成海洋。</p>',
      enter() { lab(2, { pull: true, label: '张裂', names: ['板块', '板块'], real: ['rift', 'redsea', 'atlantic'], marks: [[.3, '裂谷'], [.62, '窄海'], [1, '大洋']], say: (s) => (s < .14 ? '一整块大陆。' : s < .47 ? '地面断裂下陷，形成裂谷。' : s < .76 ? '继续拉开，海水灌进来，形成狭长的海。' : '海越来越宽，变成大洋，中间是洋中脊。') }); },
    },
    {
      title: '五处真实地形，\n对照碰撞和张裂', text: '<p>碰撞常形成山脉，张裂常形成裂谷或海洋。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); backdrop(); const n = note(''), say = h('div.verdict'), K = ['himalaya', 'andes', 'rift', 'redsea', 'atlantic'], tone = (i) => (i < 2 ? RED_ : CY); let pic = null, tag = [];
        const show = (i) => {
          const R = REAL[K[i]]; if (pic) pic.remove(); tag.forEach((t) => t.remove()); pic = terrain(K[i], { ex: R.ex }); Object.assign(stage.rig, { wide: 1.55, latMin: 12, latMax: 88, max: 2.2 }); stage.home({ roll: 0, offY: 3, ...R.view }, .9); n.textContent = `真实地形，垂直方向夸大约 ${R.ex} 倍`;
          tag = R.tags.filter((t) => t[0]).map(([t, la, lo, c]) => { const p = pic.at(la, lo, .02); return stage.label({ text: t, cls: 'dot real', color: c, at: (v) => v.copy(p) }); });
          say.innerHTML = `<span style="color:${tone(i)}">${i < 2 ? '碰撞' : '张裂'}</span>　${R.text}`; say.style.boxShadow = `inset .9rem 0 0 ${tone(i)}`; bs.forEach((b, k) => b.put(k === i)); stage.touch();
        };
        const bs = K.map((k, i) => toggle(REAL[k].full || REAL[k].name, false, () => { play.stop(); show(i); }, { color: tone(i) })), play = tour(K.length, 6, show);
        shell.controls(say, grid(2, ...bs, play)); show(0);
      },
    },
  ],
};
