import { slider, segmented, player, toggle } from '../../../shared/shell/ui.js';
import { ctx, begin, timeline, segsOf, layerTags, legend, tag, verdict, rockName, tapLayers, CN, VIEW } from '../common.js';
import { photoToggle } from '../photos.js';
import layersPic from '../assets/layers.jpg';
import { History, deposit, tilt, erode, idle } from '../model.js';
import { ageColor, NUM } from '../palette.js';

const TOPS = [-.47, -.33, -.22, -.07, .04, .16], ROCK = [0, 1, 2, 3, 4, 1];
const layers = (tops = TOPS, rock = ROCK) => tops.map((top, i) => ({ top, rock: rock[i] }));
/** 一层一件事，时间轴上一格一层 */
const pile = () => new History({ layers: layers(), events: [...TOPS.map((_, i) => ({ ...deposit(i, i, 2.2), name: `第${CN[i]}层` })), idle('海退', 1.6)] });
const pileSegs = (H) => segsOf(H).map((s, i) => ({ ...s, color: i < TOPS.length ? ageColor(i, TOPS.length) : '#6f86ab' }));
const tilted = () => new History({ layers: layers(), events: [deposit(0, 5, 5), idle('海退', 1.4), tilt(.26, { u: .2 }, 3), erode({ b: 0, r: .022 }, 4)] });

/** 三摞岩层，从老到新依次亮起 */
const PILES = {
  a: { name: '水平', say: '没有颠倒的岩层，越往下越老，越往上越新。', H: () => new History({ layers: layers([-.44, -.26, -.14, .02, .16], [3, 2, 1, 4, 0]), events: [deposit(0, 4, 1)] }) },
  b: { name: '倾斜', x: (k) => .56 + (k % 2) * .11, say: '岩层倾斜以后，还是下面的老、上面的新。', H: () => new History({ layers: layers([-.46, -.32, -.2, -.04, .16], [1, 4, 0, 2, 3]), events: [deposit(0, 4, 1), tilt(-.24, { u: .1 }, 1), erode({ b: .03, r: .02 }, 1)] }) },
  c: { name: '层数多', x: (k) => -.78 + (k % 2) * .11, say: '有几层岩石看起来一样。分新老看上下位置，不看岩石的样子。', H: () => new History({ layers: layers([-.48, -.36, -.28, -.15, -.06, .06, .17], [2, 1, 2, 3, 1, 4, 3]), events: [deposit(0, 6, 1), tilt(.14, { u: .04 }, 1), erode({ b: .04, r: .03 }, 1)] }) },
};

export default {
  title: '岩层怎样记录时间', card: '岩层怎样<br>记录时间', question: '沉积物一层层堆积，下面的老，上面的新。',
  steps: [
    {
      title: '沉积物一层层堆积，\n下面的老，上面的新', text: '<p>先沉积的在下，后沉积的在上。拖动时间轴，可以让时间倒流。</p>',
      enter() {
        begin(VIEW, { tl: true }); const { block, shell } = ctx, H = pile(); block.load(H); layerTags(); legend(); const box = verdict();
        const now = () => { if (tap.busy) return; const i = H.events.findIndex((e) => e.kind === 1 && e.s > 0 && e.s < 1); box.say(i >= 0 ? `正在沉积第${CN[i]}层：${rockName(H, i)}` : H.t < .1 ? '最早的时候，这里是一片海。' : '海水退去，岩层露出来。点一下岩层看看。'); }, tap = tapLayers(box, () => now());
        timeline(pileSegs(H), { label: '沉积的过程', on: now }).play();
        shell.controls(box, toggle('用颜色表示新老', true, (v) => block.colorAll(v ? 1 : 0)), photoToggle([{ url: layersPic, text: '美国大峡谷：一层一层的岩石，越往下越老。', by: '美国国家公园管理局 Michael Quinn，CC BY 2.0（有裁切）' }]));
      },
    },
    {
      title: '三摞岩层，\n从老到新依次亮起', text: '<p>从最下面一层开始，一层一层往上数。点岩层，可以单独看。</p>',
      enter() {
        begin(); const { block, stage, shell } = ctx, box = verdict(), DW = 1.25; let P = PILES.a, H = null, T = null, n = 0, c = 0, on = true; legend({ ages: 7 });
        const say = () => box.say(n === 0 ? '从最下面一层开始。' : n < H.layers.length ? `第 ${n} 个形成：${rockName(H, n - 1)}。` : P.say);
        const show = (k) => { P = PILES[k]; H = P.H(); if (T) T.remove(); block.load(H, { plain: true, t: 99 }); T = layerTags({ x: P.x, text: (i) => (i < n ? NUM[i] : ''), min: .02 }); reset(); }, reset = () => { n = 0; c = DW * .4; block.colorAll(0, .2); T.sync(); say(); play.put(on = true); };
        const play = player('从头亮一遍', true, (v) => { if (v && n >= H.layers.length) { reset(); return; } on = v; });
        const tap = tapLayers(box, say); stage.onTap((_, x, y) => { const p = block.pick(x, y); if (p && p.rock && on) play.put(on = false); });
        stage.tick((dt) => { if (!on || (c += dt) < DW) return; c = 0; tap.stop(); n++; block.color(n - 1, 1, .5); block.light(n - 1, 1); T.sync(); say(); if (n >= H.layers.length) play.put(on = false); });
        shell.controls(box, segmented(Object.entries(PILES).map(([k, p]) => [k, p.name]), 'a', show), play); show('a');
      },
    },
    {
      title: '岩层斜了又被削平：\n往右走，越走越老', text: '<p>往右走，踩到的是原来埋得更深的岩层。</p>',
      enter() {
        begin({ ...VIEW, lat: 24 }, { tl: true }); const { block, stage, shell } = ctx, H = tilted(), box = verdict(); block.load(H); layerTags({ x: -.62 }); legend(); let x = -1.2, run = false;
        const man = tag('', (m) => [x, m.height(x, .2), .2], (m) => m.t >= m.end - .1, { cls: 'num up' }), stop = () => stage.tween('walk', 0, () => {});
        const put = (v) => { x = v; const r = H.rock(x, H.height(x, .2) - .004, .2); if (!r) return; man.set(`第${CN[r.k]}层`); man.color_(ageColor(r.k, 6), r.k > 2 ? '#1c1408' : '#ffffff'); man.sync(); if (H.t >= H.end - .1) box.say(`脚下是第${CN[r.k]}层${r.k === 0 ? '，最老' : ''}。`); };
        const s = slider({ label: '沿地面走', min: -1.2, max: 1.2, step: .01, value: -1.2, format: (v) => (v < -.4 ? '左边' : v > .4 ? '右边' : '中间'), ends: ['左', '右'], onInput: (v) => { stop(); run = true; if (tl.t < H.end) tl.pause().set(H.total); put(v); } });
        shell.controls(box, s); const tl = timeline(segsOf(H), { on: (t) => { if (t < H.end - .1) { run = false; stop(); box.say(t < H.events[1].t0 ? '岩层在水底一层层沉积。' : t < H.events[2].t0 ? '海水退去。' : t < H.events[3].t0 ? '地壳运动，岩层倾斜。' : '地面慢慢被侵蚀削平。'); } } }); tl.play();
        stage.tick(() => { if (!run && tl.t >= H.end) { run = true; s.set(-1.2); put(-1.2); stage.tween('walk', 7, (t) => { const v = -1.2 + 2.4 * t; s.set(v); put(v); }, { easing: (t) => t }); } });
      },
    },
    {
      title: '三句话记住', text: '<p><b>1</b>　先沉积的在下，后沉积的在上。</p><p><b>2</b>　岩层倾斜以后，这个顺序不变。</p><p><b>3</b>　前提是岩层没有上下颠倒。地壳运动特别剧烈的地方，岩层会整个翻过来。</p>',
      enter() { begin(VIEW, { tl: true }); const H = tilted(); ctx.block.load(H); layerTags({ x: -.62 }); legend(); timeline(segsOf(H)).play(); },
    },
  ],
};
