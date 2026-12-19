import { slider, segmented, player, grid } from '../../../shared/shell/ui.js';
import { ctx, begin, timeline, segsOfValley, terraceTags, valleyArrows, tapTerrace, verdict, browse, allu, CN, VALLEY_VIEW } from '../common.js';
import { PROFILES, threeSteps } from '../cases.js';

const V = { ...VALLEY_VIEW, lat: 20 };

export default {
  title: '读阶地剖面图', card: '读阶地<br>剖面图', question: '数级数、比先后，推出地壳抬升过几次。',
  steps: [
    {
      title: '从河漫滩往上数', text: '<p>高出河漫滩、一般洪水淹不到的第一级，是<b>一级阶地</b>。再往上是二级、三级。</p><p>编号从低到高，形成的先后正好相反。</p>',
      enter() {
        begin(V); const { block, shell } = ctx, H = threeSteps(); block.load(H, { t: 99 }); terraceTags(); allu(); const box = verdict(), F = { f: 3, a: 2, b: 1, c: 0 };
        const SAY = { f: '河漫滩：现在的谷底，最晚形成，洪水时会被淹没。', a: '一级阶地：位置最低，在各级阶地里形成最晚。', b: '二级阶地：比一级早，比三级晚。', c: '三级阶地：位置最高，形成最早。' }, set = (k) => { block.hiFloor(F[k]); box.say(SAY[k]); }, seg = segmented([['f', '河漫滩'], ['a', '一级'], ['b', '二级'], ['c', '三级']], 'f', set);
        shell.controls(box, seg); set('f'); tapTerrace((T) => { const k = T === 'flood' ? 'f' : 'abc'[T.no - 1]; seg.put(k); set(k); });
      },
    },
    {
      title: '读剖面图分三步：\n数、比、推', text: '<p>只考虑地壳抬升：一次抬升、下切，对应一级阶地。</p>',
      enter() {
        begin(V); const { block, stage, shell } = ctx, box = verdict(), ORD = ['n', 'o', 'u'], DW = 1.3; let P = null, st = 'n', T = null, A = null, tl = null, n = 0, c = 0, on = true, live = true, rest = 0; allu();
        const room = (v) => { ctx.tlOn = v; stage.setInset({ bottom: 10.8 + (v ? 16.5 : 0) }); shell.stageUi.classList.toggle('has-tl', v); block.resize(); };
        const clear = () => { if (T) T.remove(); if (A) A.remove(); if (tl) tl.close(); T = A = tl = null; block.hiFloor(null); };
        const run = (k) => { // k：n 数级数，o 比先后，u 推抬升次数
          st = k; seg.put(k); clear(); n = 0; c = DW * .5; live = true; rest = 0; block.load(P.H(), { t: k === 'u' ? 0 : 99 }); room(k === 'u');
          if (k === 'n') { T = terraceTags({ both: true, text: (t) => (t.no <= n ? `${CN[t.no - 1]}级阶地` : ''), flood: '河漫滩' }); box.say('从河漫滩往上数。'); }
          else if (k === 'o') { T = terraceTags({ both: true, text: (t) => (t.floor < n ? `第${CN[t.floor]}个形成` : ''), flood: () => (n > P.n ? '最晚形成' : '') }); box.say('位置越高，形成越早。从最高的一级看起。'); }
          else { T = terraceTags(); A = valleyArrows(); const H = block.model; tl = timeline(segsOfValley(H), { t: 0, speed: H.total > 24 ? 2 : 1.5, label: '回放' }); tl.play(); box.say(`${P.n} 级阶地，对应地壳抬升 ${P.n} 次。看回放。`); }
        };
        stage.tick((dt) => {
          if (!live) { if (!on || (rest += dt) < 2.6) return; const i = ORD.indexOf(st); if (i < 2) run(ORD[i + 1]); else play.put(on = false); return; }
          if (st === 'u') { if (tl && !tl.dir && tl.t >= tl.total - .02) live = false; return; }
          if ((c += dt) < DW) return; c = 0; n++; const Q = block.model.terraces(), F = P.n; T.sync();
          if (st === 'n') { block.hiFloor(n <= F ? Q[n - 1].floor : null); if (n > F) { live = false; box.say(P.odd || `河漫滩以上的台阶有 ${F} 级，河漫滩本身不算。`); } }
          else { block.hiFloor(n - 1); if (n > F) { live = false; box.say(F > 1 ? `最高的${CN[F - 1]}级阶地形成最早，河漫滩形成最晚。` : '一级阶地比河漫滩形成早。'); } }
        });
        const seg = segmented([['n', '数级数'], ['o', '比先后'], ['u', '推抬升']], 'n', (k) => { play.put(on = false); run(k); }), play = player('自动讲解', true, (v) => { on = v; if (tl) { if (!v) tl.pause(); else if (tl.t < tl.total - .02) tl.play(); } if (v && st === 'u' && !live) run('n'); });
        tapTerrace((t) => { if (st === 'u' && tl && tl.t < tl.total - .02) return; play.put(on = false); live = false; n = P.n + 1; T.sync(); if (t === 'flood') { block.hiFloor(P.n); box.say('河漫滩：现在的谷底，形成最晚。'); } else { block.hiFloor(t.floor); box.say(`${CN[t.no - 1]}级阶地：从河漫滩往上数第 ${t.no} 级，第${CN[t.floor]}个形成。`); } });
        const B = browse(PROFILES.length, (i) => { P = PROFILES[i]; play.put(on = true); run('n'); });
        shell.controls(box, seg, grid(3, B.prev, play, B.next)); B.start();
      },
    },
    {
      title: '村庄和农田，\n常在阶地上', text: '<p>阶地平坦，土质较肥沃，取水方便，一般的洪水又淹不到。</p><p>西安的半坡遗址，就在浐河边的阶地上。</p>',
      enter() {
        begin({ ...V, lat: 24 }); const { block, stage, shell } = ctx, box = verdict(); block.load(threeSteps(), { t: 99 }); let f = 0; const T = terraceTags({ flood: () => (f > .3 ? '河漫滩被淹没' : '河漫滩') }), stop = () => stage.tween('flood', 0, () => {});
        const put = (v) => { f = v; block.flood(v * .125); T.sync(); box.say(v < .12 ? '平时，河水只在河道里流。' : v < .6 ? '涨水了，河水漫上河漫滩。' : '大洪水淹没了河漫滩，阶地上的村庄和农田没有被淹。'); };
        const s = slider({ label: '洪水水位', min: 0, max: 1, step: .01, value: 0, color: '#5ccbff', format: (v) => (v < .12 ? '平时' : v < .6 ? '涨水' : '大洪水'), onInput: (v) => { stop(); play.put(false); put(v); } });
        const rise = () => stage.tween('flood', 4.5, (t) => { put(t); s.set(t); }, { delay: .6, easing: (t) => t, done: () => play.put(false) }), play = player('播放涨水', true, (v) => { if (v) { put(0); s.set(0); rise(); } else stop(); });
        shell.controls(box, s, play); put(0); rise();
      },
    },
  ],
};
