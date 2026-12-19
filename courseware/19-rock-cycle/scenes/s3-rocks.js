// 三大类岩石：岩浆岩、沉积岩、变质岩的特征和形成过程
import { begin, ctx, tag, say, h, timeline, TL, K, $, clamp, lerp, overlay } from '../common.js';
import { player, segmented, slider } from '../../../shared/shell/ui.js';
import { lens, LENS } from '../lens.js';
import { ROCKS } from '../rocks.js';
import { bedY, yMag } from '../strata.js';
import { BOX } from '../sim.js';
import fossil from '../assets/fossil.jpg';

const Z = BOX.z, card = (r, sub, f) => { const el = h('button.spec', { type: 'button', style: { '--c': K[r.k].c }, onClick: () => f(el) }, h('img', { src: r.url, alt: r.n }), h('b', null, r.n), sub && h('span', null, sub)); return el; };
const LOW = { lat: 17, lon: -79, roll: 0, fit: .98, offX: 0, offY: 19 }, LOWF = { fit: 1.22, offY: 14 };
const KINDS = [
  { k: 'i', r: 'granite', t: '<b>岩浆岩</b>：岩浆冷却、凝固形成', at: [-.2, -.2] },
  { k: 's', r: 'sandstone', t: '<b>沉积岩</b>：碎屑物质经过搬运、沉积、压实、固结形成', at: [.62, -.2] },
  { k: 't', r: 'marble', t: '<b>变质岩</b>：已有的岩石在高温、高压下改变成分和性质形成', at: [.3, -.5] }];

export default {
  title: '三大类岩石', question: '岩浆岩、沉积岩、变质岩：各自在哪里、怎样形成',
  steps: [
    { title: '岩石按成因\n分成三大类', text: '<p>点一块标本，看这类岩石分布在哪里。</p>', enter() {
      begin(LOW, { flat: LOWF, sign: '' }); const { block, stage } = ctx, out = say(); block.world(); let cur = -1, t = 0, auto = true;
      const cards = KINDS.map((q, i) => card(ROCKS[q.r], K[q.k].name, () => { auto = false; bt.put(false); pick(i); })), tags = KINDS.map((q, i) => tag(K[q.k].name, [...q.at, Z], { color: K[q.k].c, on: () => cur === i }));
      const pick = (i) => { cur = i; cards.forEach((c, k) => c.classList.toggle('on', k === i)); block.hi(K[KINDS[i].k].i, .4); out.say(KINDS[i].t); tags.forEach((g) => g.sync()); };
      const bt = player('依次演示', true, (v) => { auto = v; t = 0; if (v) pick((cur + 1) % 3); }); overlay(h('div.shelf.three', null, cards)); ctx.shell.controls(out, bt); pick(0);
      stage.tick((dt) => { if (auto && (t += dt) > 4.5) { t = 0; pick((cur + 1) % 3); } });
      stage.onTap((ll, x, y) => { const p = block.pick(x, y); if (!p) return; const i = p.kind - 1; if (i >= 0) { auto = false; bt.put(false); pick(i); } });
    } },
    { title: '岩浆岩：\n冷得越慢，晶体越大', text: '<p>喷出地表的很快冷却，叫<b>喷出岩</b>。留在地下的慢慢冷却，叫<b>侵入岩</b>。后来地壳抬升，上面的岩石被侵蚀掉，花岗岩才露出地表。</p>', enter() {
      begin({ lat: 18, lon: -84, roll: 0, fit: 1.02, offX: 0, offY: 13 }, { bottom: TL, flat: { fit: 1.22, offY: 11 } }); const { block } = ctx, out = say(); block.world({ lava: 1 });
      const A = lens({ x: 24, y: 19.5, r: 16, mode: LENS.basalt, a: .10, at: (v) => v.set(-.80, block.height(-.80, Z) - .01, Z) }), B = lens({ x: 80, y: 19.5, r: 16, mode: LENS.crystal, a: .95, at: (v) => v.set(-.2, -.12, Z) });
      timeline([{ name: '开始冷却', dur: 4, color: '#ff8a5c' }, { name: '喷出岩已经凝固', dur: 5, color: '#c9a2aa' }, { name: '侵入岩慢慢结晶', dur: 8, color: K.i.c }], { on: (t) => { const a = $(.5, 4, t), b = $(.5, 16, t); A.set({ b: a, c: clamp(a * 2) }).text(a < 1 ? '喷出地表：很快凝固' : '玄武岩（喷出岩）：晶体细小'); B.set({ b }).text(b < 1 ? '留在地下：慢慢结晶' : '花岗岩（侵入岩）：晶体大'); block.set({ lavaHot: 1 - a });
        out.say(a < 1 ? '地表温度低，熔岩<b>很快冷却</b>，晶体来不及长大' : b < 1 ? '地下散热慢，晶体有<b>足够的时间长大</b>' : '都是岩浆冷却、凝固形成的岩石：冷却得快，<b>晶体细小</b>；冷却得慢，<b>晶体粗大</b>'); } });
      ctx.shell.controls(out);
    } },
    { title: '沉积岩：\n有层理，常含化石', text: '<p>沉积物一层层盖上去，新的压住旧的，形成<b>层理</b>。</p>', enter() {
      begin({ lat: 16, lon: -70, roll: 0, fit: .98, offX: 0, offY: 15 }, { flat: LOWF }); const { block, stage } = ctx, out = say(); block.world({ bur: .1 }); block.to({ bur: .85 }, 9);
      tag('层理：一层一层', [.46, -.22, Z], { color: K.s.c }); let pic = null, fo = null;
      const L = lens({ x: 79, y: 21.5, r: 17, mode: LENS.grains, a: .9, b: .8, c: 1 });
      const LIST = [['conglomerate', '砾岩', .95], ['sandstone', '砂岩', .5], ['shale', '页岩', .05], ['limestone', '石灰岩', 0]];
      const show = (k) => { const r = ROCKS[k], a = LIST.find((q) => q[0] === k)[2]; if (pic) pic.remove(); if (fo) { fo.remove(); fo = null; } pic = overlay(h('div.pic', { style: { left: '10rem', top: '6rem' } }, h('img', { src: r.url, alt: r.n }), h('b', null, r.n)));
        if (k === 'limestone') { L.show(false); fo = overlay(h('div.fossil', { style: { left: '62rem', top: '4.5rem' } }, h('img', { src: fossil, alt: '石灰岩里的化石' }))); fo.after(cap); } else { L.show(true); L.set(k === 'shale' ? { mode: LENS.slate, a: 0, b: 0 } : { mode: LENS.grains, a, b: .8 }).text('放大看'); } cap.style.display = k === 'limestone' ? '' : 'none'; out.say(`${r.how}。<b>${r.look}</b>`); stage.touch(); };
      const cap = overlay(h('div.lens-cap', { style: { left: '79rem', top: '39.8rem' }, html: '石灰岩里的苔藓虫化石<br><span style="font-size:2rem;font-weight:400">照片：Grand Canyon NPS，CC BY 2.0</span>' }));
      ctx.shell.controls(segmented(LIST.map((q) => [q[0], q[1]]), 'conglomerate', show), out); show('conglomerate');
    } },
    { title: '变质岩：\n高温、高压下变了样', text: '<p>岩石埋到地下深处，没有熔化，但是成分和性质改变了。</p>', enter() {
      begin({ lat: 14, lon: -80, roll: 0, fit: 1.08, offX: 3, offY: 5 }, { flat: { fit: 1.22, offY: 6 } }); const { block, stage } = ctx, out = say(); block.world(); let v = 0, run = true, m = 'marble';
      const MELT = .9, melted = () => v > MELT + .001; // 从这里开始熔化：讲解、放大镜、指针和高亮都按它切换
      const PAIR = { marble: ['石灰岩', '大理岩', LENS.marble, -6, .22, .27], slate: ['页岩', '板岩', LENS.slate, -7, .13, .155] },
        // 指针先沿着同一层石灰岩（页岩）往下走，碰到变质带以后再往深处去
        where = () => { const [, , , i, x0, x1] = PAIR[m]; if (v < .34) { const x = lerp(x0, x1, v / .34); return [x, bedY(x, i)]; } const a = bedY(x1, i), c = yMag(x1); return [x1, v < MELT ? lerp(a, c, (v - .34) / (MELT - .34)) : lerp(c, -.69, (v - MELT) / (1 - MELT))]; },
        L = lens({ x: 24, y: 21.5, r: 18, small: true, mode: LENS.marble, at: (p) => p.set(...where(), Z) });
      const put = (x) => { v = x; const a = $(.28, .80, v), b = melted() ? lerp(.22, 1, (v - MELT) / (1 - MELT)) : 0, [p, q, mode] = PAIR[m]; L.set({ mode, a, b }).text(b > .75 ? '熔化成岩浆' : b ? `${q} → 岩浆` : a > .85 ? q : a > .05 ? `${p} → ${q}` : p); block.hi(v > .30 && !b ? 3 : null, .3);
        out.say(a < .05 ? `埋得浅，温度、压力不高，还是<b>${p}</b>` : a < .85 ? '温度、压力升高，<b>矿物重新结晶、排列</b>' : !b ? `<b>${p}变成了${q}</b>，这个过程没有熔化` : b <= .75 ? '温度再升高，岩石开始<b>熔化</b>，不再是变质' : '温度再升高，岩石<b>熔化</b>，成了岩浆，不再是变质'); };
      const s = slider({ label: '埋藏深度（温度、压力）', min: 0, max: 1, step: .01, value: 0, ends: ['浅、低', '深、高'], format: () => '', onInput: (x) => { run = false; bt.put(false); put(x); } }), bt = player('自动演示', true, (q) => { run = q; if (q && v >= .999) { s.set(0); put(0); } });
      const seg = segmented([['marble', '石灰岩'], ['slate', '页岩']], 'marble', (k) => { m = k; s.set(0); put(0); run = true; bt.put(true); });
      tag('沉积岩', [1.05, -.22, Z], { color: K.s.c }); tag('变质岩', [1.05, -.52, Z], { color: K.t.c }); tag('岩浆', [1.05, -.69, Z], { color: K.m.c });
      stage.tick((dt) => { if (!run) return; const x = Math.min(1, v + dt / 13); s.set(x); put(x); if (x >= 1) { run = false; bt.put(false); } }); ctx.shell.controls(seg, s, bt, out); put(0);
    } },
    { title: '岩石标本', text: '<p>点一块标本，看它的特征和形成过程。切到平面图，看它在哪里形成。</p>', enter() {
      begin({ ...LOW, offY: -6 }, { bottom: 27.6, sign: '', flat: { fit: 1.22, offY: -4 } }); const { block, shell } = ctx; block.world(); let cur = 'granite', hero = null; const els = {};
      const mark = tag('', () => [...ROCKS[cur].at, Z], { on: () => shell.flat, color: '#fff' });
      const draw = () => { const r = ROCKS[cur], c = K[r.k]; if (hero) hero.remove(); hero = null; block.show(shell.flat); block.hi(shell.flat ? c.i : null, 0); mark.set(`${r.n}在这里形成`); mark.sync(); for (const k in els) els[k].classList.toggle('on', k === cur);
        if (!shell.flat) hero = overlay(h('div.hero', { style: { '--c': c.c, bottom: '30.4rem' } }, h('img', { src: r.url, alt: r.n }), h('div.info', null, h('h2', null, r.n), h('em', null, c.name + (r.sub ? ` · ${r.sub}` : '')), h('p', null, `特征：${r.look}`), h('p', null, `形成：${r.how}`), h('small', null, `标本照片：${r.by || 'GeoDIL，CC0'}`))));
        shell.controls(say().say(shell.flat ? `<b>${r.n}</b>：${r.how}` : r.from ? `${r.n}是由<b>${ROCKS[r.from].n}</b>变来的` : `${r.n}属于<b>${c.name}</b>`)); };
      const group = (k, name) => { const l = Object.keys(ROCKS).filter((q) => ROCKS[q].k === k); return h('div.group', { style: { '--c': K[k].c, flex: `${l.length} 1 0` } }, h('b', null, name), h('div.row', null, l.map((q) => (els[q] = card(ROCKS[q], '', () => { cur = q; draw(); }))))); };
      overlay(h('div.shelf.many', null, group('i', '岩浆岩'), group('s', '沉积岩'), group('t', '变质岩'))); ctx.onLook = draw; draw();
    } },
  ],
};
