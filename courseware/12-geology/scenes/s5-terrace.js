import { button, grid, player, readout } from '../../../shared/shell/ui.js';
import { ctx, begin, timeline, segsOfValley, terraceTags, valleyArrows, tapTerrace, verdict, allu, CN, VALLEY_VIEW } from '../common.js';
import { Valley, stable, uplift, WIDE } from '../valley.js';

const run = (n, o) => new Valley({ phases: Array.from({ length: n }, (_, i) => (i % 2 ? uplift() : stable(WIDE[i / 2]))), ...o });
const V = VALLEY_VIEW, MAX = 9;
export default {
  title: '河流阶地的形成', card: '河流阶地<br>的形成', question: '地壳抬升、河流下切，旧谷底成为台阶。',
  steps: [
    {
      title: '河流加上地壳抬升，\n造出一级级阶地', text: '<p>地壳稳定时，河流把谷底拓宽。</p><p>地壳抬升时，河流向下切，原来的谷底留在高处，成为<b>阶地</b>。</p>',
      enter() { begin(V, { tl: true }); const M = run(7); ctx.block.load(M); terraceTags(); valleyArrows(); allu(); timeline(segsOfValley(M), { speed: 1.25, label: '河谷的历史' }).play(); },
    },
    {
      title: '地壳稳定：\n谷底越来越宽', text: '<p>河流左右摆动，向两侧侵蚀，谷底越来越宽。泥沙也在谷底堆积下来。</p><p>河床两侧，平时露出水面、洪水时被淹没的平坦谷底，叫<b>河漫滩</b>。</p>',
      enter() { begin(V, { tl: true }); const M = run(1); ctx.block.load(M); terraceTags(); valleyArrows(); allu(); timeline(segsOfValley(M), { speed: .7, label: '河谷的历史' }).play(); },
    },
    {
      title: '地壳抬升，\n旧谷底留在高处', text: '<p>地面升高，河流在原来的谷底上往下切。</p><p>没有切掉的谷底高出河面，一般的洪水淹不到，这就是<b>河流阶地</b>。</p>',
      enter() { begin(V, { tl: true }); const M = run(3); ctx.block.load(M); terraceTags(); valleyArrows(); allu(); timeline(segsOfValley(M), { t: M.phases[1].t0 - .8, speed: .8, label: '河谷的历史' }).play(); },
    },
    {
      title: '自己造阶地', text: '',
      enter() {
        begin(V, { tl: true }); const { block, shell } = ctx, box = verdict(), n = readout('现在有', '0', { unit: '级阶地' }); let ph = [], tl = null; block.load(run(1)); terraceTags(); valleyArrows(); allu();
        const floors = () => { let c = 0, open = false; for (const p of ph) { if (p === 'S' && !open) { c++; open = true; } else if (p === 'U') open = false; } return c; };
        const build = () => { let i = -1, ext = 0, open = false; return new Valley({ phases: ph.map((p) => { if (p === 'U') { open = false; return uplift(ph.length > 7 ? .14 : .17); } if (!open) { i++; ext = 0; open = true; } else ext += .07; return stable(WIDE[i] + ext); }) }); };
        const add = (p) => () => { ph.push(p); go(true); }, bS = button('稳定一段时间', add('S'), { color: '#7fb8e6' }), bU = button('抬升一次', add('U'), { color: '#ff8a5c' });
        const undo = button('撤销', () => { if (ph.length > 1) { ph.pop(); go(false); } }), clear = button('重来', () => { ph = ['S']; go(true); });
        const go = (play) => {
          const M = build(), k = M.phases.length - 1, last = ph[k], pre = ph[k - 1], count = M.at(M.total).terraces().length; block.load(M, { keep: true }); if (tl) tl.close(); tl = timeline(segsOfValley(M), { t: play ? M.phases[k].t0 : M.total, label: '你造的河谷', on: () => n.set(String(M.terraces().length)) }); if (play) tl.play();
          bU.disabled = ph.length >= MAX; bS.disabled = ph.length >= MAX || (last === 'S' && pre === 'S') || (last === 'U' && floors() >= WIDE.length);
          box.say(ph.length >= MAX ? `一共 ${count} 级阶地。拖动时间轴，从头看一遍。` : last === 'S' ? (count ? `谷底拓宽了。现在有 ${count} 级阶地，位置越高，形成越早。` : '谷底很宽，但还没有阶地。试试抬升。') : pre === 'U' ? '连着抬升，中间没有稳定。河谷更深，但没有多出一级阶地。' : '河流向下切，原来的谷底留在了高处。再稳定一段时间。');
        };
        shell.controls(box, n, grid(2, bS, bU), grid(2, undo, clear)); ph = ['S']; go(true);
      },
    },
    {
      title: '位置越高的阶地，\n形成越早', text: '<p>最高的一级最先是谷底，也最先被抬高。同一段河谷里，阶地位置越高，形成越早。</p><p>点一级阶地，可以单独看。</p>',
      enter() {
        begin(V); const { block, stage, shell } = ctx, M = run(7), box = verdict(), DW = 2.4; block.load(M, { t: 99 }); allu(); const S = M.terraces().sort((a, b) => a.floor - b.floor); let n = 0, c = DW - 1.2, on = true;
        const T = terraceTags({ both: true, text: (t) => (t.floor < n ? `第${CN[t.floor]}个形成` : ''), flood: () => (n > S.length ? '现在的谷底' : '') });
        const say = (f) => { block.hiFloor(f); box.say(f >= S.length ? '现在的谷底，最晚形成。' : `第${CN[f]}个形成：${CN[S[f].no - 1]}级阶地${f === 0 ? '，位置最高。' : f === S.length - 1 ? '，位置最低。' : '。'}`); };
        const play = player('从头亮一遍', true, (v) => { if (v && n > S.length) { n = 0; c = DW - .5; T.sync(); } on = v; });
        stage.tick((dt) => { if (!on || (c += dt) < DW) return; c = 0; n++; T.sync(); say(n - 1); if (n > S.length) play.put(on = false); });
        tapTerrace((t) => { play.put(on = false); n = S.length + 1; T.sync(); say(t === 'flood' ? S.length : t.floor); }); box.say('从最早形成的一级开始。'); shell.controls(box, play);
      },
    },
    {
      title: '从头到尾看一遍', text: '<p><b>稳定</b>：向两侧侵蚀，谷底变宽。</p><p><b>抬升</b>：向下侵蚀，旧谷底成为阶地。</p><p>这里只考虑地壳抬升。气候变化等原因，也能让河流下切，形成阶地。</p>',
      enter() { begin(V, { tl: true }); const M = run(7); ctx.block.load(M); terraceTags(); valleyArrows(); allu(); timeline(segsOfValley(M), { label: '河谷的历史' }).play(); },
    },
  ],
};
