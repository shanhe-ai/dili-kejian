// 外力作用的环节：跟着一块石头走完风化、侵蚀、搬运、堆积，再固结成岩
import { begin, ctx, tag, force, say, h, photos, timeline, TL, K, $, clamp, lerp } from '../common.js';
import { player, toggle, segmented, slider, grid, button } from '../../../shared/shell/ui.js';
import { lens, LENS } from '../lens.js';
import { river } from '../block.js';
import { debris } from '../debris.js';
import { BOX } from '../sim.js';
import { SKETCH } from '../sketch.js';
import joints from '../assets/joints.jpg'; import vvalley from '../assets/vvalley.jpg'; import fan from '../assets/fan.jpg'; import delta from '../assets/delta.jpg'; import mushroom from '../assets/mushroom.jpg'; import yardang from '../assets/yardang.jpg'; import dune from '../assets/dune.jpg';
import horn from '../assets/horn.jpg'; import uvalley from '../assets/uvalley.jpg'; import moraine from '../assets/moraine.jpg'; import stack from '../assets/stack.jpg'; import cliff from '../assets/cliff.jpg'; import beach from '../assets/beach.jpg';

const Z = BOX.z, NEAR = { lat: 27, lon: -70, roll: 0, fit: 1.2, offX: 4, offY: -9 }, FLAT = { fit: 1.22, offY: -8 };
const EX = [['#b9a7ff', '风化'], ['#ff9f7a', '侵蚀'], ['#5ccbff', '搬运'], ['#f0d27a', '堆积'], ['#c9a06a', '固结成岩']];
/** 在海底沉积物里取一点 */
const bed = (x = 1.02, d = .03) => [x, ctx.block.height(x, Z) - d, Z];

const LAND = [
  { name: '流水', c: '#5ccbff', cut: [{ k: 'vvalley', url: vvalley, n: 'V形谷', t: '流水向下侵蚀，河谷又深又窄', by: '美国黄石国家公园（公有领域）' }], pile: [{ k: 'fan', url: fan, n: '冲积扇', t: '河流出山口，流速变慢，泥沙堆积', by: 'NASA（公有领域）' }, { k: 'delta', url: delta, n: '三角洲', t: '河流入海口，流速变慢，泥沙堆积', by: 'NASA（公有领域）' }] },
  { name: '风', by: '风力', c: '#f0b45a', cut: [{ k: 'mushroom', url: mushroom, n: '风蚀蘑菇', t: '风沙贴近地面，磨蚀岩石下部', by: 'El Guanche，CC BY 2.0' }, { k: 'yardang', url: yardang, n: '雅丹', t: '风沿裂隙吹蚀，留下一道道土墩', by: 'lwtt93，CC BY 2.0' }], pile: [{ k: 'dune', url: dune, n: '沙丘', t: '风力减小，沙粒落下，越堆越高', by: 'NPS / Debra Miller（公有领域）' }] },
  { name: '冰川', c: '#bfe6ff', cut: [{ k: 'horn', url: horn, n: '角峰', t: '几条冰川从四周侵蚀，山峰变尖', by: 'Sam Ferrara（CC0）' }, { k: 'uvalley', url: uvalley, n: 'U形谷', t: '冰川刨蚀谷底和两侧，谷地又宽又平', by: 'Marine4（公有领域）' }], pile: [{ k: 'moraine', url: moraine, n: '冰碛丘陵', t: '冰川融化，带来的碎石、泥沙留在原地', by: 'AB87，CC BY 3.0' }] },
  { name: '海浪', c: '#7fb4ff', cut: [{ k: 'cliff', url: cliff, n: '海蚀崖', t: '海浪掏空崖脚，上面的岩石崩塌', by: 'Höstblomma，CC BY 3.0' }, { k: 'stack', url: stack, n: '海蚀柱', t: '海岸后退，坚硬的部分孤立在海里', by: '美国国家公园管理局（公有领域）' }], pile: [{ k: 'beach', url: beach, n: '沙滩', t: '海浪变弱，泥沙在岸边堆积', by: 'Erik Anestad，CC BY 2.0' }] },
];

export default {
  title: '外力作用的环节', question: '跟着一块石头，从山顶一直走到海底，变成新的岩石',
  steps: [
    { title: '风化、侵蚀、\n搬运、堆积', text: '<p>这几个环节前后相连，最后在海底固结成新的岩石。</p>', enter() {
      begin(NEAR, { bottom: TL, flat: FLAT }); const { block } = ctx, out = say(), D = debris({ n: 460 }); block.world({ bur: .12 });
      const L = lens({ x: 21, y: 22, r: 18.5, mode: LENS.block }); let now = [0, 0, 0]; L.at((v) => v.set(...now));
      const SAY = ['岩石在阳光、水和生物的作用下<b>破碎</b>，碎石留在原地', '流水<b>破坏地表</b>，把碎石和泥沙带走', '石块顺流而下，互相碰撞，<b>越来越小、越来越圆</b>', '入海以后<b>流速变慢</b>，泥沙沉到海底', '上面越埋越厚，泥沙被<b>压实、固结</b>，变成沉积岩'];
      timeline(EX.map(([color, name], i) => ({ name, color, dur: [5, 4, 8, 5, 6][i] })), { on: (t, i, k) => {
        out.say(SAY[i]); const w = $(0, 5, t), e = $(5, 9, t), m = $(9, 17, t), d = $(17, 22, t), f = $(22, 28, t);
        D.draw((n, q) => { const born = clamp(w * 1.5 - q.k * .5), go = clamp((t - 5 - q.k * 5) / 9); if (q.k > .985 && go === 0) return [0, born]; const p = go < 1 ? go * 1.0 : 1 + clamp((t - 14 - q.k * 5) / 4.5); return [p, born * (1 - clamp((p - 1.85) / .15) * f), 1.15]; });
        block.set({ bur: lerp(.12, .42, d) + .5 * f });
        if (i === 0) { L.set({ mode: LENS.block, a: Math.pow(w, 1.3) }).text('一块岩石'); now = [-.21, block.height(-.21, .05) + .01, .05]; }
        else if (i === 1) { L.set({ mode: LENS.stream, a: e * .16, b: .02, c: 1 }).text('刚被带走的石块，有棱角'); const p = river(e * .25); now = [p[0], p[1] + .01, p[2]]; }
        else if (i === 2) { L.set({ mode: LENS.stream, a: .16 + m * .84, b: smoothK(m), c: 1 - .86 * m }).text(m < .4 ? '滚动、碰撞' : m < .75 ? '棱角磨掉了' : '又小又圆'); const p = river(.25 + m * .75); now = [p[0], p[1] + .01, p[2]]; }
        else if (i === 3) { L.set({ mode: LENS.grains, a: .35, b: 0, c: 0 }).text('松散的泥沙，颗粒之间有水'); now = bed(1.02, .006); }
        else { L.set({ mode: LENS.grains, a: .35, b: clamp(f * 1.7), c: $(.35, 1, f) }).text(f < .5 ? '压实：颗粒靠紧，水被挤出' : '固结：颗粒粘结成坚硬的岩石'); now = bed(1.02, .02 + .05 * f); }
      } }); ctx.shell.controls(out);
    } },
    { title: '风化的碎屑留在原地，\n侵蚀把它们带走', text: '', enter() {
      begin({ ...NEAR, lat: 33, lon: -62, fit: 1.62, at: [.0, .22, .08], offX: 3, offY: -5 }, { flat: FLAT }); const { block, stage } = ctx, out = h('div'), D = debris({ n: 460, size: 13 }); block.world({ bur: .12 });
      let on = 0, t = 0, g = 0; const L = lens({ x: 19, y: 22, r: 17, mode: LENS.block, text: '风化：岩石碎了，还在原来的位置', at: (v) => v.set(-.21, block.height(-.21, .05) + .01, .05) });
      const txt = () => { out.innerHTML = `<div class="steps"><div class="${on ? '' : 'on'}" style="--c:${EX[0][0]}"><b>风化</b>：温度、水、生物等使岩石破碎、分解，产物<b>残留在地表</b></div><div class="${on ? 'on' : ''}" style="--c:${EX[1][0]}"><b>侵蚀</b>：流水、风、冰川、海浪等外力<b>破坏地表</b>，破坏下来的物质随后被搬运走</div></div>`; };
      stage.tick((dt) => { t += dt; g = clamp(g + (on ? dt / 1.2 : -dt / 1.2)); const w = clamp(t / 4); L.set({ a: Math.pow(w, 1.3) });
        D.draw((i, q) => { const born = clamp(w * 1.6 - q.k * .6); if (g <= 0) return [0, born]; const c = ((t / 11 + q.k) % 1), p = c * 1.9 * g; return [p, p < .02 ? born : born * Math.min(1, (1.9 - p) / .3), 1]; }); });
      const seg = segmented([[0, '只有风化'], [1, '加上侵蚀']], 0, (v) => { on = v; txt(); L.show(!v); }); txt(); let pic = null; const ph = toggle('风化的照片', false, (v) => { if (pic) { pic.remove(); pic = null; } if (v) pic = photos([{ url: joints, name: '沿裂隙风化的花岗岩', text: '岩石破碎，碎块还留在原地', by: 'GeoDIL / Dexter Perkins，CC0，美国约书亚树国家公园' }]); });
      ctx.shell.controls(seg, out, grid(2, ph, button('重来', () => { t = 0; on = 0; seg.put(0); txt(); L.show(true); }, { icon: 'reset' })));
    } },
    { title: '不同的外力，\n留下不同的地貌', text: '<p>点一种外力看它的地貌，点一张图放大。切到平面图看示意图。</p>', enter() {
      begin(undefined, { sign: '' }); const { stage, shell, block } = ctx; block.show(false); let el = null, cur = 0;
      const fig = (a) => { const f = h('figure', { html: `${shell.flat ? SKETCH[a.k] : `<img src="${a.url}" alt="${a.n}">`}<figcaption><b>${a.n}</b>${a.t}${shell.flat ? '<small>示意图</small>' : `<br><small class="by">照片：${a.by}</small>`}</figcaption>` }); f.addEventListener('click', () => { const z = el.classList.toggle('zoom'); for (const d of el.children) d.classList.toggle('has', z && d.contains(f)); for (const q of el.querySelectorAll('figure')) q.classList.toggle('big', z && q === f); }); return f; };
      const draw = () => { if (el) el.remove(); const L = LAND[cur]; block.show(false); el = stage.overlay(h('div.land', null, h('div', null, h('h2.cut', null, `${L.by || L.name}侵蚀`), L.cut.map(fig)), h('div', null, h('h2.pile', null, `${L.by || L.name}堆积`), L.pile.map(fig)))); };
      const bs = LAND.map((L, i) => { const b = button(L.name, () => { cur = i; bs.forEach((q, k) => q.classList.toggle('on', k === i)); draw(); }, { color: L.c, cls: 'tint' }); b.classList.toggle('on', i === 0); return b; }); ctx.onLook = draw;
      shell.controls(grid(2, ...bs)); draw();
    } },
    { title: '松散的泥沙，\n固结成沉积岩', text: '<p>后来的泥沙压在上面，越埋越深。</p>', enter() {
      begin({ lat: 16, lon: -76, roll: 0, fit: 1.62, at: [.5, -.05, 0], offX: 2, offY: -2 }, { flat: FLAT }); const { block, stage } = ctx, out = say(); let v = 0;
      block.world({ bur: .15 }); const L = lens({ x: 20, y: 23, r: 18.5, mode: LENS.grains, a: .5, at: (p) => p.set(...bed(.98, .012 + .12 * v)) }), w = force('上面的压力', () => [.98, block.height(.98, Z) + .12, Z], 'down', '#f0d27a', { on: () => v > .12 });
      const put = (x) => { v = x; block.set({ bur: .15 + .8 * v }); L.set({ b: clamp(v * 1.6), c: $(.45, 1, v) }).text(v < .12 ? '松散的泥沙' : v < .55 ? '压实' : v < .95 ? '固结' : '沉积岩'); out.say(v < .12 ? '颗粒之间有很多空隙，充满了水' : v < .55 ? '<b>压实</b>：颗粒互相靠紧，水被挤出去' : v < .95 ? '<b>固结</b>：空隙被填满，颗粒粘结在一起' : '松散的泥沙变成了坚硬的<b>沉积岩</b>'); w.sync(); };
      const s = slider({ label: '埋藏的深度', min: 0, max: 1, step: .01, value: 0, ends: ['浅', '深'], format: () => '', onInput: (x) => { bt.put(false); run = false; put(x); } }), bt = player('自动演示', true, (q) => { run = q; if (q && v >= 1) put(0); }); let run = true;
      stage.tick((dt) => { if (!run) return; const x = Math.min(1, v + dt / 10); s.set(x); put(x); if (x >= 1) { run = false; bt.put(false); } }); put(0); tag('早先形成的沉积岩', [.45, -.27, Z], { color: K.s.c });
      ctx.shell.controls(s, bt, out);
    } },
  ],
};
const smoothK = (t) => t * t * (3 - 2 * t);
