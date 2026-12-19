import { slider, grid, segmented, toggle, player } from '../../../shared/shell/ui.js';
import { ctx, begin, cam, look, timeline, segsOf, layerTags, legend, tag, forces, verdict, browse, tapLayers, VIEW } from '../common.js';
import { photoToggle } from '../photos.js';
import upPic from '../assets/anticline.jpg';
import downPic from '../assets/syncline.jpg';
import { BOX } from '../model.js';
import { F_TOPS, K, UP, DOWN, plain, flatCut, inverted, FOLDS } from '../cases.js';

const Z = BOX.z + .01;
/** 剖面上的构造名称 */
const names = (on = () => true) => [tag('背斜', (H) => [UP, H.height(UP) + .07, Z], on, { color: '#ffc846', cls: 'big' }), tag('向斜', (H) => [DOWN, H.height(DOWN) + .07, Z], on, { color: '#7fd0ff', cls: 'big' })];
const folded = (H) => H.events[2].s > .5;
/** 地面上的“老、新”标签 */
function surface(on) {
  const at = (x, z = -.1) => (H) => [x, H.height(x, z) + .02, z], C = { old: '#d98a95', young: '#ffe9a0' };
  return [[UP, '老', C.old], [UP - .40, '新', C.young], [UP + .40, '新', C.young], [DOWN, '新', C.young], [DOWN + .60, '老', C.old]].map(([x, t, c]) => tag(t, at(x), on, { color: c, cls: 'big' }));
}
/** 背斜顶部的裂隙 */
function cracks(on) {
  const { stage, block } = ctx, X0 = [-.16, -.09, -.03, .03, .10, .17].map((d) => UP / (1 - K) + d), ls = X0.map(() => stage.worldLine([0, 0, 0, 0, 0, 0], { color: '#160d0c', width: 6, order: 7 }));
  const sync = () => { const H = block.model, s = on(H); ls.forEach((l, i) => { const p = [], top = F_TOPS[6] + .004, n = 8, dep = (.13 + .05 * Math.sin(i * 2.3)) * s; for (let j = 0; j <= n; j++) { const q = H.forward(X0[i] + .012 * Math.sin(j * 2 + i), top - dep * j / n, Z, 1); p.push(q[0], Math.min(q[1], H.height(q[0])), Z + .004); } l.obj.visible = s > .02; l.setPoints(p); if (s <= .02) l.obj.visible = false; }); };
  const off = block.onSet(sync); stage.own({ remove: off });
}
const tail = (H) => H.events[4].s;

export default {
  title: '褶皱：背斜和向斜', card: '褶皱：<br>背斜和向斜', question: '挤压使岩层弯曲，看岩层分出背斜和向斜。',
  steps: [
    {
      title: '用力挤压：\n岩层弯了', text: '<p>岩层受到水平方向的挤压，发生弯曲，形成<b>褶皱</b>。</p><p>向上拱起的是<b>背斜</b>，向下弯曲的是<b>向斜</b>。</p>',
      enter() {
        begin(VIEW, { tl: true }); const { block, stage } = ctx, H = plain(); block.load(H); layerTags(); legend(); names(folded);
        const F = forces('挤压'); stage.own({ remove: block.onSet(() => F.show(H.events[2].s > 0 && H.t < H.end)) }); timeline(segsOf(H), { t: 3.6 }).play();
        ctx.shell.controls(photoToggle([{ url: upPic, text: '背斜：岩层向上拱', by: 'Jstuby，CC0，美国宾夕法尼亚州' }, { url: downPic, text: '向斜：岩层向下弯', by: 'Mark A. Wilson，公有领域，美国加利福尼亚州' }]));
      },
    },
    {
      title: '背斜被削平，\n中间露出老岩层', text: '<p>背斜中间拱得高，削得也多，底下的老岩层露了出来：<b>中间老、两翼新</b>。</p><p>向斜正好相反：<b>中间新、两翼老</b>。</p>',
      enter() {
        begin(VIEW, { tl: true }); const { block } = ctx, H = flatCut(); block.load(H); legend(); let up = false; surface((m) => m.events[3].s >= 1); names((m) => folded(m) && m.events[3].s < .9); block.ghost(true);
        timeline(segsOf(H), { t: H.events[2].t0, on: (t) => { const v = t >= H.end; if (v !== up) { up = v; cam(v ? { lat: 62, lon: -84, offY: -1 } : { ...VIEW }, 2); } } }).play();
      },
    },
    {
      title: '挤一挤，削一削', text: '<p>先挤压，再侵蚀，然后从正上方看。</p>',
      enter() {
        const V = { ...VIEW, fit: .98, offX: 2 }; begin(V); const { block, shell, stage } = ctx, H = flatCut(); block.load(H, { t: 99 }); block.plan(true); look(0); legend(); block.ghost(true, 0); const s = { 2: 0, 3: 0 }, box = verdict();
        const cutOn = (m) => m.events[3].s > .85 && m.events[2].s > .6; names((m) => m.events[2].s > .25 && !cutOn(m)); surface(cutOn); const nums = layerTags({ x: .93, min: .06 }); let top = false;
        const put = () => { H.manual({ ...s }); block.set(H.total); box.say(s[2] < .25 ? '岩层还是水平的。地面上只能看到最新的一层。' : s[3] < .3 ? '岩层弯曲了：向上拱的是背斜，向下弯的是向斜。' : s[3] < .85 ? '地面越削越低，里面的老岩层开始露出来。' : '<b>背斜：中间老，两翼新。</b><br><b>向斜：中间新，两翼老。</b>'); };
        const a = slider({ label: '挤压', min: 0, max: 1, step: .01, value: 0, color: '#c98ad6', format: (v) => `${Math.round(v * 100)}%`, onInput: (v) => { hand(); s[2] = v; put(); } }), b = slider({ label: '侵蚀', min: 0, max: 1, step: .01, value: 0, color: '#7fc08a', format: (v) => `${Math.round(v * 100)}%`, onInput: (v) => { hand(); s[3] = v; put(); } });
        // 自动演示：先挤压，再侵蚀，再转到正上方；动手拖滑块就停下来
        const drive = (i, sl, dur, next) => { const from = s[i]; stage.tween('auto', dur * (1 - from) + .01, (t) => { s[i] = from + (1 - from) * t; sl.set(s[i]); put(); }, { easing: (t) => t, done: next }); };
        const hand = () => { stage.tween('auto', 0, () => {}); play.put(false); }, play = player('自动演示', true, (v) => { if (!v) { hand(); return; } if (s[2] >= 1 && s[3] >= 1) { s[2] = s[3] = 0; a.set(0); b.set(0); put(); } if (top) { view.put('s'); turn('s'); } run(); });
        const run = () => drive(2, a, 5, () => drive(3, b, 5, () => { play.put(false); view.put('t'); turn('t'); }));
        const turn = (k) => { top = k === 't'; nums.show(!top || shell.flat); cam(k === 's' ? V : { lat: 87, lon: -90, offY: 0, fit: 1.12, offX: 0 }, 1.4); }, view = segmented([['s', '侧面看'], ['t', '正上方看']], 's', turn); shell.controls(box, a, b, view, play); put(); run();
      },
    },
    {
      title: '背斜成谷，\n向斜成山', text: '<p>背斜顶部受张力，产生裂隙，容易被侵蚀，成了谷。向斜槽部受挤压，岩石致密，不易被侵蚀，留下来成了山。</p><p>所以不能只看地形高低，要看岩层的新老。</p>',
      enter() { begin(VIEW, { tl: true }); const H = inverted(); ctx.block.load(H, { veg: .45 }); names(folded); legend(); story(H.events[2].t0); ctx.shell.controls(toggle('补出被侵蚀的部分', true, (v) => ctx.block.ghost(v))); },
    },
    {
      title: '六幅剖面：\n看岩层认构造', text: '<p>中间老、两翼新是背斜；中间新、两翼老是向斜。</p>',
      enter() {
        begin(VIEW, { tl: true }); const { block, shell } = ctx, box = verdict(); let tl = null, old = [], q = null; legend({ ages: 7 });
        const say = () => box.say(q.why), tap = tapLayers(box, say);
        const B = browse(FOLDS.length, (i) => {
          q = FOLDS[i]; const H = q.H(); old.forEach((l) => l.remove()); if (tl) tl.close(); tap.stop(); block.load(H, { veg: .2 }); block.ghost(true, .1);
          old = [layerTags({ x: .93 }), tag(q.up ? '背斜' : '向斜', (m) => [q.x, m.height(q.x) + .07, Z], folded, { color: q.up ? '#ffc846' : '#7fd0ff', cls: 'big' })];
          tl = timeline(segsOf(H), { t: H.events[2].t0, label: `第 ${i + 1} 幅，共 ${FOLDS.length} 幅` }); tl.play(); say();
        });
        shell.controls(box, grid(2, B.prev, B.next)); B.start();
      },
    },
  ],
};
/** 背斜成谷的过程，带说明 */
function story(t) {
  const { block } = ctx, H = block.model, mid = (m) => m.t > m.events[3].t0 && m.t < m.events[4].t0 + 2.2; cracks((m) => m.events[3].s * (1 - Math.min(1, tail(m) * 1.6)));
  tag('受张力，产生裂隙', (m) => [UP, m.height(UP) + .20, Z], mid, { color: '#ffc846' }); tag('受挤压，岩石致密', (m) => [DOWN, -.40, Z], mid, { color: '#7fd0ff' });
  tag('背斜成谷', (m) => [UP, m.height(UP) + .2, Z], (m) => tail(m) > .85, { color: '#ffc846' }); tag('向斜成山', (m) => [DOWN, m.height(DOWN) + .2, Z], (m) => tail(m) > .85, { color: '#7fd0ff' }); block.ghost(true);
  timeline(segsOf(H), { t: t === undefined ? H.events[3].t0 : t }).play();
}
