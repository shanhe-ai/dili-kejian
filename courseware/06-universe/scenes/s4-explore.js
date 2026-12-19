import { h, button, segmented, grid } from '../../../shared/shell/ui.js';
import { ctx, note } from '../common.js';
import { makeCraft } from '../craft.js';
import { listOf, stack, KINDS, MEANING } from '../events.js';
import { flatExplore } from '../flat.js';

const Y0 = 1955, Y1 = 2028, NOTE = '航天器是简化模型，未按真实比例';
const cardHtml = (e) => `<i style="--c:${KINDS[e.kind][1]}">${KINDS[e.kind][0]}</i><em>${e.show}</em><b>${e.title}</b><p>${e.text}</p>`;
/** 底部的时间轴：横向按真实年份，同一时期的事件往上叠。手指按在哪里，就跳到最近的一件 */
function timeline(list, onPick) {
  const { stage } = ctx, x = (t) => (t - Y0) / (Y1 - Y0) * 100, lv = stack(list, 2.15), el = h('div.tl'), area = h('div.tl-area'), S = { i: -1 }, years = {};
  for (let y = 1960; y <= 2020; y += 10) area.append(h('i.tl-tick', { style: { left: x(y) + '%' } }), years[y] = h('span.tl-year', { style: { left: x(y) + '%' } }, String(y)));
  const dots = list.map((e, i) => { const d = h('div.tl-dot', { style: { left: x(e.at) + '%', bottom: 6.6 + lv[i] * 2.9 + 'rem', '--c': KINDS[e.kind][1] } }); area.append(d); return d; }), flag = h('div.tl-flag'), stem = h('i.tl-stem'); area.append(stem, flag);
  const kinds = Object.keys(KINDS).filter((k) => list.some((e) => e.kind === k)); el.append(h('div.tl-key', null, kinds.map((k) => h('span', { style: { '--c': KINDS[k][1] } }, KINDS[k][0]))), h('div.tl-till', null, '大事记截至 2026 年 12 月'), area);
  S.go = (i) => { if (i === S.i) return; S.i = i; const e = list[i], p = x(e.at); dots.forEach((d, k) => d.classList.toggle('on', k === i)); flag.textContent = e.y; flag.style.left = Math.min(95.5, Math.max(4.5, p)) + '%'; stem.style.left = p + '%'; for (const y in years) years[y].style.opacity = Math.abs(x(+y) - p) < 8 ? 0 : 1; onPick(e, i); };
  const near = (e) => { const r = area.getBoundingClientRect(), rem = stage.size.rem; let b = 0, bd = 1e9; list.forEach((v, i) => { const d = Math.hypot(e.clientX - (r.left + r.width * x(v.at) / 100), (e.clientY - (r.bottom - (6.6 + lv[i] * 2.9) * rem)) * .8); if (d < bd) { bd = d; b = i; } }); S.touched && S.touched(); S.go(b); };
  let id = null; area.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; area.setPointerCapture(id); near(e); }); area.addEventListener('pointermove', (e) => { if (e.pointerId === id) near(e); }); const end = (e) => { if (e.pointerId === id) id = null; }; area.addEventListener('pointerup', end); area.addEventListener('pointercancel', end);
  stage.overlay(el); return S;
}
function explore(who) {
  const { stage, shell } = ctx, list = listOf(who), C = makeCraft({ inset: { bottom: 10.8 + 25.5 }, fit: .80 }), card = h('div.ev'); note(who === 'cn' ? '航天器和望远镜是简化模型，未按真实比例' : NOTE); let playing = false;
  const T = timeline(list, (e, i) => { card.innerHTML = cardHtml(e); C.show(e.model, e.bg); bPrev.disabled = i === 0; bNext.disabled = i === list.length - 1; });
  const stop = () => { if (!playing) return; playing = false; stage.tween('auto', 0, () => {}); bPlay.set('按顺序播放', 'play'); }, wait = () => stage.tween('auto', 4.2, () => {}, { done: () => { if (!playing) return; if (T.i < list.length - 1) { T.go(T.i + 1); wait(); } else stop(); } }); T.touched = stop;
  const bPrev = button('上一件', () => { stop(); T.go(T.i - 1); }, { icon: 'prev' }), bNext = button('下一件', () => { stop(); T.go(T.i + 1); }, { icon: 'next' }), bPlay = button('按顺序播放', () => { if (playing) { stop(); return; } playing = true; bPlay.set('暂停', 'pause'); if (T.i === list.length - 1) T.go(0); wait(); }, { kind: 'primary', icon: 'play' });
  T.go(0); shell.controls(card, grid(2, bPrev, bNext), bPlay);
}
const FIRST = { sputnik: listOf('world')[0], dfh: listOf('cn')[0] };

export default {
  title: '人类的太空探索', question: '沿着时间线，看人类和我国怎样一步一步走向太空',
  flat: () => flatExplore(),
  leave() { ctx.stage.setInset({}); },
  steps: [
    {
      title: '从第一颗人造\n地球卫星开始', text: '<p>按住画面可以转着看，双指捏合或滚轮可以放大。</p>',
      enter() { // 卫星从远处飞进画面
        const { stage, shell } = ctx, C = makeCraft({ fit: .84 }), card = h('div.ev'); note(NOTE);
        const fly = (k) => { const e = FIRST[k]; card.innerHTML = cardHtml(e); C.show(k, 'earth', true); C.vis = 0; stage.tween('fly', 3, (t) => { C.vis = t; }, { easing: (t) => 1 - Math.pow(1 - t, 3) }); };
        const seg = segmented([['sputnik', '世界第一颗'], ['dfh', '我国第一颗']], 'sputnik', fly); shell.controls(card, seg, button('再飞一次', () => { C.key = ''; fly(seg.value); }, { kind: 'primary', icon: 'play' })); fly('sputnik');
      },
    },
    { title: '世界的太空探索', text: '<p>拖动下面的时间轴，或者按顺序播放。</p>', enter() { explore('world'); } },
    { title: '我国的太空探索', text: '<p>我国的太空探索从 20 世纪 60 年代起稳步发展，取得了一系列突破。</p>', enter() { explore('cn'); } },
    {
      title: '探索太空的意义', text: '<p>点开每一条，看一个例子。</p>',
      enter() {
        const { shell } = ctx, C = makeCraft({ inset: { bottom: 10.8 + 16 }, fit: .84 }), cap = ctx.stage.overlay(h('div.why-cap')); note(NOTE);
        const bs = MEANING.map(([t], i) => { const b = button(t, () => show(i), { cls: 'why' }); b.prepend(h('i', null, String(i + 1))); return b; }), show = (i, fast) => { bs.forEach((b, k) => b.classList.toggle('on', k === i)); cap.textContent = MEANING[i][1]; C.show(MEANING[i][2], MEANING[i][3], fast); };
        show(0, true); shell.controls(bs);
      },
    },
  ],
};
