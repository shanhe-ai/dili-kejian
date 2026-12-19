import { slider, grid, segmented, player } from '../../../shared/shell/ui.js';
import { ctx, begin, timeline, segsOf, layerTags, legend, tag, forces, verdict, browse, tapLayers, VIEW } from '../common.js';
import { photoToggle } from '../photos.js';
import faultPic from '../assets/fault.jpg';
import grabenPic from '../assets/graben.jpg';
import { BOX } from '../model.js';
import { M, single, graben, horst, FAULTS } from '../cases.js';

const Z = BOX.z + .01;

const moved = (H) => H.events[2].s > .35, yOf = (x) => (H) => [x, H.height(x) + .07, Z];
/** 同一层在断层两侧的标签 */
const same = (k, xs, on) => xs.map((x) => tag('同一层', (H) => { const b = H.bands(x).filter((q) => q.k === k)[0]; return [x, b ? (b.y0 + b.y1) / 2 : 0, Z]; }, on, { color: '#e8c673' }));
const EX = { graben: '例子：渭河平原、汾河谷地、东非大裂谷。', horst: '例子：庐山。' };

export default {
  title: '断层：地垒和地堑', card: '断层：<br>地垒和地堑', question: '岩层断开错动，同一层一边高、一边低。',
  steps: [
    {
      title: '岩层断开、错动，\n形成断层', text: '<p>岩层受力太大就会断裂。断裂面两侧的岩块沿着断裂面明显错动，这就是<b>断层</b>。</p><p>所以同一层岩石，一边高，一边低。</p>',
      enter() {
        begin(VIEW, { tl: true }); const H = single(); ctx.block.load(H); legend({ ages: 6 }); same(3, [-.62, .85], (m) => m.t > m.events[1].t0);
        tag('断层面', () => { const y = -.36; return [.05 - M * y + .078, y, Z]; }, moved, { color: '#ff8a5c' }); timeline(segsOf(H), { t: H.events[0].t1 - .6 }).play();
        ctx.shell.controls(photoToggle([{ url: faultPic, text: '同一层浅色岩石断成两段，右边低、左边高。', by: 'Luka Adikashvili，CC BY 3.0，格鲁吉亚' }]));
      },
    },
    {
      title: '拉一拉，挤一挤', text: '<p>左右拖动滑块，看同一层岩石怎样错开。</p>',
      enter() {
        begin(); const { block, shell, stage } = ctx, H = single(0), e = H.events[2]; block.load(H, { t: 99 }); legend({ ages: 6 }); layerTags({ x: .93 }); layerTags({ x: -.93 }); const box = verdict(), A = forces('拉张', true, -.5, .66), B = forces('挤压', false, -.5, .66);
        tag('断层面', (m) => [e.px - M * -.40 + e.sl * 0 + .06, -.40, Z], () => Math.abs(e.dv) > .02, { color: '#ff8a5c' }); tag('断层面上方的岩块', (m) => [.60, .07 + e.dv, Z], () => Math.abs(e.dv) > .02); tag('断层面下方的岩块', () => [-.48, -.02, Z], () => Math.abs(e.dv) > .02);
        const put = (v) => { e.dv = -v * .28; H.at(H.total); block.set(H.total); A.show(v > .04); B.show(v < -.04); box.say(v > .04 ? '<b>拉张</b>：断层面上方的岩块向下滑，同一层对不上了。' : v < -.04 ? '<b>挤压</b>：断层面上方的岩块被推上去，同一层对不上了。' : '岩层完整，两侧同一层连在一起。'); };
        let cur = 0; const go = (to, dur, next) => { const a = cur; stage.tween('auto', dur, (t) => { cur = a + (to - a) * t; sl.set(cur); put(cur); }, { done: next }); }, stop = () => { stage.tween('auto', 0, () => {}); play.put(false); };
        const run = () => go(.9, 3.5, () => stage.tween('auto', 1.2, () => {}, { done: () => go(-.9, 5, () => play.put(false)) })), play = player('自动演示', true, (v) => (v ? run() : stop()));
        const sl = slider({ label: '受力', min: -1, max: 1, step: .01, value: 0, ticks: [0], color: '#ff8a5c', marks: [[-.84, '挤压'], [0, '不动'], [.84, '拉张']], format: (v) => `${Math.round(Math.abs(v) * 100)}%`, onInput: (v) => { stop(); cur = v; put(v); } }); shell.controls(box, sl, play); put(0); run();
      },
    },
    {
      title: '中间上升成地垒，\n中间下降成地堑', text: '',
      enter() {
        begin(); const { block, shell } = ctx, box = verdict(); let k = 'horst', v = 0, T = [], off = []; legend({ ages: 6 });
        const name = tag('', (H) => [0, H.height(0) + .08, Z], () => v > .25, { cls: 'big' });
        const put = (x) => { v = x; const H = block.model; H.manual(Object.fromEntries(H.events.map((e, i) => [i, i < 2 ? 1 : v]))); block.set(H.total); box.say(v < .25 ? (k === 'horst' ? '两条断层已经裂开。拖滑块，让中间一块上升。' : '两条断层已经裂开。拖滑块，让中间一块下降。') : k === 'horst' ? `中间上升的岩块成为断块山，这种构造叫<b>地垒</b>。${EX.horst}` : `中间下降的岩块成为谷地或平原，这种构造叫<b>地堑</b>。${EX.graben}`); };
        const set = (n) => { k = n; block.load(n === 'horst' ? horst(.3) : graben(.3), { t: 99 }); name.set(n === 'horst' ? '地垒' : '地堑'); name.color_(n === 'horst' ? '#ffc846' : '#7fd0ff'); block.onSet(() => name.sync()); sl.set(0); put(0); ctx.stage.tween('make', 2.4, (t) => { put(t); sl.set(t); }, { delay: .5 }); };
        const sl = slider({ label: '错动', min: 0, max: 1, step: .01, value: 0, color: '#ff8a5c', format: (x) => `${Math.round(x * 100)}%`, onInput: (x) => { ctx.stage.tween('make', 0, () => {}); put(x); } });
        shell.controls(box, sl, segmented([['horst', '地垒'], ['graben', '地堑']], k, set), photoToggle([{ url: grabenPic, text: '两条断层之间的一块掉了下去，这是一个小型地堑。', by: 'Mohammad Goudarzi，CC BY 3.0，伊朗' }])); set(k);
      },
    },
    {
      title: '五幅剖面：\n看断层认构造', text: '<p>弯了没断是褶皱，断开错动是断层。</p>',
      enter() {
        begin(VIEW, { tl: true }); const { block, shell } = ctx, box = verdict(), NAME = ['地垒', '地堑', '背斜', '向斜']; let tl = null, old = [], q = null; legend({ ages: 6 });
        const say = () => box.say(q.t), tap = tapLayers(box, say);
        const B = browse(FAULTS.length, (i) => {
          q = FAULTS[i]; const H = q.H(), a = H.events[2]; old.forEach((l) => l.remove()); if (tl) tl.close(); tap.stop(); block.load(H, { veg: .15 }); block.ghost(true, .1);
          old = [layerTags({ x: .95 }), layerTags({ x: 0 }), tag(NAME[q.o], yOf(0), () => a.s > .35, { cls: 'big', color: q.o % 2 ? '#7fd0ff' : '#ffc846' })];
          tl = timeline(segsOf(H), { t: a.t0, label: `第 ${i + 1} 幅，共 ${FAULTS.length} 幅` }); tl.play(); say();
        });
        shell.controls(box, grid(2, B.prev, B.next)); B.start();
      },
    },
  ],
};
