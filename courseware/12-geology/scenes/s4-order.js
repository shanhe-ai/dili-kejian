import { button, grid, segmented, toggle, player } from '../../../shared/shell/ui.js';
import { ctx, begin, timeline, segsOf, legend, tag, verdict, browse, marker, eventAt, VIEW, h } from '../common.js';
import { photoToggle } from '../photos.js';
import dikePic from '../assets/dike.jpg';
import { History, deposit } from '../model.js';
import { KIND } from '../palette.js';
import { CASES, FULL, mk, compose } from '../cases.js';

const addTags = (P) => P.tags.map(([t, at, on, c]) => { const l = tag(t, at, on, { color: c }), i = ctx.block.model.events.findIndex((e) => e.card && e.card.startsWith(t)); if (i >= 0) l.el.hit = i; return l; });
const ages = () => legend({ ages: 7 }, { magma: true });

/** 三条规则各配一段小历史 */
const RULES = {
  a: { name: '上新下老', say: '没有颠倒的岩层，<b>在下的老，在上的新</b>。', H: () => new History({ layers: mk(FULL), events: [deposit(0, 5, 6)], tail: 1.4 }), tags: [] },
  b: { name: '被切的老', say: '<b>被切断、被侵入的更老</b>。断层错开岩层，岩脉又穿过断层，所以岩层最老，岩脉最新。', H: CASES[2].H, tags: CASES[2].tags },
  c: { name: '侵蚀面', say: '<b>被侵蚀面削掉的更老，盖在侵蚀面上的更新</b>。', H: CASES[1].H, tags: CASES[1].tags },
};

export default {
  title: '谁先谁后', card: '谁先谁后', question: '沉积、褶皱、断层、侵入、侵蚀，找依据排出先后。',
  steps: [
    {
      title: '岩脉切穿岩层，\n岩层更老', text: '<p>岩脉：岩浆挤进岩石的裂缝，冷却以后形成。</p><p>先有岩层，岩浆才能挤进去。<b>被切穿的，比切穿它的更老。</b></p>',
      enter() {
        begin(VIEW, { tl: true }); const P = CASES[0], H = P.H(); ctx.block.load(H); addTags(P); ages(); timeline(segsOf(H)).play();
        ctx.shell.controls(photoToggle([{ url: dikePic, text: '大峡谷里，深色的岩浆岩岩脉切穿了红色的页岩。页岩更老。', by: 'George Billingsley，公有领域' }]));
      },
    },
    {
      title: '判断先后的\n三条规则', text: '',
      enter() {
        begin(VIEW, { tl: true }); const { block, shell } = ctx, box = verdict(); let tl = null, T = []; ages();
        const go = (k) => { const R = RULES[k], H = R.H(); T.forEach((x) => x.remove()); block.load(H); T = addTags(R); if (tl) tl.close(); tl = timeline(segsOf(H)); tl.play(); box.say(R.say); };
        shell.controls(box, segmented(Object.entries(RULES).map(([k, r]) => [k, r.name]), 'a', go)); go('a');
      },
    },
    {
      title: '逐条找依据，\n排出先后', text: '', enter() { evidence(); },
    },
    {
      title: '自己编一段\n地质历史', text: '<p>一件一件往下加，看剖面怎样变。</p>', enter() { sandbox(); },
    },
  ],
};

/** 逐条亮出依据：在剖面上描出一件事的痕迹，说明理由，时间轴上写出一格；找齐以后从头回放。点卡片或点剖面，可以单独看一条 */
function evidence() {
  begin(VIEW, { tl: true }); const { shell, block, stage } = ctx, box = verdict(), list = h('div.cards-order'), M = marker(), DW = 4.2; let P = null, C = [], bs = [], segs = [], k = -1, seen = -1, tl = null, T = [], on = true, c = 0, hold = false, re = false, want = false; ages();
  const face = () => { bs.forEach((b, i) => { b.classList.toggle('done', i <= seen); b.classList.toggle('cur', i === k); }); tl.boxes.forEach((b, i) => { b.style.setProperty('--c', i <= seen ? segs[i].color : '#6f86ab'); b.firstChild.textContent = i <= seen ? segs[i].name : ''; }); tl.el.classList.toggle('locked', seen < C.length - 1); };
  // 找齐以后拖动、播放或倒放时间轴：卡片、讲解和描线跟着画面走到的那一件事。hold：程序自己拨时间；re：找齐后的自动回放
  const follow = () => { if (hold || !tl || seen < C.length - 1) return; if (re) { if (tl.dir > 0) return; re = false; if (tl.t >= tl.total) return; } want = true; };
  const sync = () => { want = false; if (on) play.put(on = false); let i = 0; C.forEach((e, j) => { if (tl.t > e.t0 + .02) i = j; }); if (i !== k) { k = i; face(); box.say(`第 ${i + 1} 件事，<b>${C[i].card}</b>。依据：${C[i].why}`); } M.show(i, true); };
  const full = () => { hold = true; tl.pause().set(tl.total); hold = re = want = false; };
  const show = (i) => { full(); k = i; seen = Math.max(seen, i); c = 0; face(); M.show(i); box.say(`<b>${C[i].card}</b>：${C[i].why}`); };
  const replay = () => { k = -1; play.put(on = false); M.hide(); face(); box.say('依据找齐了，按先后从头回放一遍。'); hold = true; tl.set(0); hold = want = false; re = true; tl.play(); };
  const play = player('自动讲解', true, (v) => { on = v; c = DW; if (v && seen >= C.length - 1) { k = seen = -1; full(); M.hide(); } });
  const pick = (i) => { play.put(on = false); show(i); };
  const B = browse(CASES.length, (n) => {
    P = CASES[n]; const H = P.H(); T.forEach((x) => x.remove()); block.load(H, { t: 99 }); M.hide(); T = addTags(P); C = H.events; segs = segsOf(H); k = seen = -1; re = want = false;
    if (tl) tl.close(); tl = timeline(segs, { t: H.total, label: `第 ${n + 1} 幅，共 ${CASES.length} 幅`, on: follow });
    bs = C.map((e, i) => { const b = h('button.btn.ev', { type: 'button', style: { '--c': KIND[e.kind] } }, h('i', null, String(i + 1)), h('span', null, e.card)); b.addEventListener('click', () => pick(i)); return b; }); list.replaceChildren(...bs);
    face(); box.say('从最早的一件事开始，逐条找依据。'); c = DW - 1.6; play.put(on = true);
  });
  stage.tick((dt) => { if (want) sync(); if (!on || (c += dt) < DW) return; c = 0; if (k < C.length - 1) show(k + 1); else replay(); });
  stage.onTap((_, x, y) => { const i = eventAt(x, y); if (i >= 0 && C[i].s >= 1) pick(i); });
  shell.controls(h('div.grid.tight', null, box, list, grid(3, B.prev, play, B.next))); B.start();
}

/** 自由编排：沉积、褶皱、断层、侵入、侵蚀，一件一件加 */
function sandbox() {
  begin(VIEW, { tl: true }); const { block, shell, stage } = ctx, box = verdict(), MAX = 7; let ev = [], tl = null; ages();
  const S = () => { // 现在的状态
    const c = {}; let top = -.5, bent = false, k = 0; for (const e of ev) { c[e] = (c[e] || 0) + 1; if (e === 'dep') { k += k ? 2 : 4; bent = false; } else if (e === 'ero') bent = false; else if (e === 'fold' || e === 'fault') bent = true; } return { c, bent, k, last: ev[ev.length - 1] };
  };
  const build = () => compose(ev);
  const NAME = { dep: '沉积', fold: '褶皱', fault: '断层', dike: '岩浆侵入', ero: '侵蚀' }, LIM = { dep: 3, fold: 2, fault: 2, dike: 2, ero: 3 };
  const bt = Object.fromEntries(Object.entries(NAME).map(([k, t]) => [k, button(t, () => { ev.push(k); redo(true); }, { color: { dep: '#e0b25a', fold: '#c98ad6', fault: '#ff8a5c', dike: '#ff6a4a', ero: '#7fc08a' }[k] })]));
  const undo = button('撤销', () => { if (ev.length > 1) { ev.pop(); redo(false); } }), clear = button('重来', () => { ev = ['dep']; redo(true); });
  const ghost = toggle('补出被侵蚀的部分', false, (v) => block.ghost(v)), ORD = '一二三四五六七';
  stage.onTap((_, x, y) => { const i = eventAt(x, y); if (i < 0) return; box.say(`这是第${ORD[i]}件事留下的：<b>${block.model.events[i].name}</b>。`); });
  function redo(play) {
    const s = S(), H = build(), t0 = H.events[H.events.length - 1].t0; block.load(H); if (tl) tl.close(); const segs = segsOf(H); tl = timeline(segs, { t: play ? t0 : H.total, label: '你编的地质历史' }); if (play) tl.play();
    if (ghost.classList.contains('on')) block.ghost(true, .1);
    for (const k in bt) bt[k].disabled = ev.length >= MAX || (s.c[k] || 0) >= LIM[k]; if (s.bent || s.last === 'dep' || (s.last === 'dike')) bt.dep.disabled = true; if (s.last === 'ero') bt.ero.disabled = true;
    box.say(ev.length >= MAX ? `已经有 ${MAX} 件事了。拖动时间轴，从头看一遍。` : s.last === 'ero' ? '地面削平了。可以让海水回来，再沉积新的岩层。' : s.last === 'dep' ? '岩层沉积好了。再加一件事，看剖面怎样变。' : `加上了“${NAME[s.last]}”。要再沉积，先把地面侵蚀削平。`);
  }
  shell.controls(box, grid(3, bt.dep, bt.fold, bt.fault, bt.dike, bt.ero, undo), grid(2, clear, ghost)); ev = ['dep']; redo(true);
}
