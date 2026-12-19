import { h, button, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { svg, text } from '../../../shared/globe/diagram.js';
import { ctx, note, player } from '../common.js';
import { outdoor } from '../outdoor.js';
import { SYMBOLS, SYM, symbolSvg } from '../symbols.js';
import { DIR, LEVELS, windDial, windFlat } from '../wind.js';

const VIEW = { lat: 3.5, lon: -90, fit: .3, offY: 12, target: [0, 1.2, 0] };
let out;
const go = (w = 'sunny') => { out = outdoor({ weather: w, view: VIEW }); return out; };
const say = (q) => (q[0] === q[1] ? [q[0]] : q).map((i) => SYM[i].name).join('转');
/** 右上角的预报牌：一个或两个符号，加文字。dim(i)：只亮第 i 个，null 全亮 */
function board(ids) {
  const el = ctx.stage.overlay(h('div.board')), o = { el, put(list) { el.innerHTML = list.map((i) => symbolSvg(i)).join('') + `<b>${say(list)}</b>`; }, dim(i) { [...el.querySelectorAll('.sym')].forEach((s, k) => s.classList.toggle('dim', i !== null && k !== i)); } };
  o.put(ids); return o;
}
const symButton = (id, onTap) => { const b = button('', onTap, { cls: 'sym-btn' }); b.classList.remove('icon-only'); b.innerHTML = symbolSvg(id) + `<span>${SYM[id].name}</span>`; return b; };
/** 16 个符号的按键板。pick(id) 点了哪个；put(id) 点亮哪个 */
function keypad(pick) { const keys = SYMBOLS.map((s) => symButton(s.id, () => pick(s.id))), el = h('div.sym-grid', null, keys); el.put = (id) => keys.forEach((k, i) => k.classList.toggle('on', SYMBOLS[i].id === id)); return el; }
/** 先演第一种天气，再演第二种；预报牌上对应的符号亮起 */
function turning(b) {
  let q = ['sunny', 'cloudy'], second = false;
  const P = player({ sec: 8, start() { second = false; b.put(q); b.dim(0); out.set(q[0], 1.2); }, at(k) { if (k > .36 && !second) { second = true; b.dim(1); out.set(q[1], 2.8); } }, done: () => b.dim(null) });
  P.show = (v) => { q = v[0] === v[1] ? [v[0]] : v; if (q.length === 1) { b.put(q); out.set(q[0], 1.2); P.seek(1); } else P.restart(); };
  return P;
}

const SKY = [['sunny', '只画太阳，是晴。'], ['cloudy', '太阳露出一部分，另一部分被云遮住，是多云。'], ['overcast', '只有云，没有太阳，是阴。']];
const SIZE = [[1, '小'], [2, '中'], [3, '大'], [4, '暴雨']];

export default {
  title: '天气符号', question: '点一个符号，窗外就变成这种天气',
  flat: (i) => (i === 5 ? windFlat() : svg(SYMBOLS.map((s, k) => { const x = 56 + (k % 4) * 290, y = 106 + Math.floor(k / 4) * 198; return `<rect x="${x}" y="${y}" width="278" height="186" rx="18" fill="#dfe8f2"/><g transform="translate(${x + 78} ${y + 10}) scale(1.22)">${s.body}</g>` + text(x + 139, y + 158, s.name, { size: 38, w: 700 }); }).join(''), '常用天气符号')),
  steps: [
    {
      title: '云越来越多：\n晴、多云、阴', text: '<p>天气，是一个地方短时间里的阴晴、风雨和冷热。</p>',
      enter() {
        go('sunny'); const b = board(['sunny']), t = note(SKY[0][1]); let cur = 0;
        const put = (i, d = 2) => { if (i === cur) return; cur = i; out.set(SKY[i][0], d); b.put([SKY[i][0]]); t.textContent = SKY[i][1]; s.set(i); };
        const s = slider({ label: '云量', min: 0, max: 2, value: 0, ticks: [0, 1, 2], marks: [[0, '晴'], [1, '多云'], [2, '阴']], format: (v) => SYM[SKY[v][0]].name, onInput: (v) => { P.seek(v / 3); put(v, 1); } });
        const P = player({ sec: 10.5, start: () => put(0), at: (k) => put(Math.min(2, Math.floor(k * 3))) });
        ctx.shell.controls(t, s, P.button); P.play(); return ctx.shell.on('reset', () => P.restart());
      },
    },
    {
      title: '点一个符号，\n看是什么天气', text: '<p>窗外会变成这种天气。</p>',
      enter() {
        go('sunny'); const b = board(['sunny']); let last = -1;
        const show = (id) => { pad.put(id); out.set(id, 1.6); b.put([id]); }, pad = keypad((id) => { P.seek(SYMBOLS.findIndex((s) => s.id === id) / SYMBOLS.length); last = -1; show(id); });
        const P = player({ name: '依次播放', sec: SYMBOLS.length * 3, start() { last = -1; }, at(k) { const i = Math.min(SYMBOLS.length - 1, Math.floor(k * SYMBOLS.length)); if (i !== last) { last = i; show(SYMBOLS[i].id); } } });
        pad.put('sunny'); ctx.shell.controls(pad, P.button); return ctx.shell.on('reset', () => { P.restart(true); show('sunny'); });
      },
    },
    {
      title: '雨点越多，\n雨下得越大', text: '<p>雨点的个数表示雨的大小。雪花也一样。</p>',
      enter() {
        go('overcast'); const { shell } = ctx, b = board(['rain1']), box = h('div'); let kind = 'rain', cur = 0, s;
        const top = () => (kind === 'rain' ? 4 : 3), put = (v, d = 1.2) => { if (v === cur) return; cur = v; const id = kind + v; out.set(id, d); b.put([id]); s.set(v); };
        const build = () => { const n = top(); s = slider({ label: '大小', min: 1, max: n, value: Math.max(1, Math.min(cur, n)), ticks: [1, 2, 3, 4].slice(0, n), marks: SIZE.slice(0, n), format: (x) => SYM[kind + x].name, onInput: (v) => { P.seek((v - 1) / n); put(v, .8); } }); box.replaceChildren(s); };
        const P = player({ sec: 11, at: (k) => put(Math.min(top(), 1 + Math.floor(k * top()))) });
        const seg = segmented([['rain', '雨'], ['snow', '雪']], kind, (v) => { kind = v; cur = 0; build(); P.restart(); });
        build(); shell.controls(seg, box, P.button); P.play(); return shell.on('reset', () => { seg.put('rain'); kind = 'rain'; cur = 0; build(); P.restart(); });
      },
    },
    {
      title: '两个符号，\n表示天气转变', text: '<p>先看左边，再看右边。左边是晴，右边是多云，读作“晴转多云”。</p>',
      enter() {
        go('sunny'); const P = turning(board(['sunny', 'cloudy'])), SETS = [['sunny', 'cloudy'], ['rain1', 'rain2'], ['overcast', 'snow1'], ['thunder', 'sunny']];
        const pick = (i) => { bs.forEach((x, k) => x.classList.toggle('on', k === i)); P.show(SETS[i]); }, bs = SETS.map((q, i) => button(say(q), () => pick(i)));
        ctx.shell.controls(grid(2, ...bs), P.button); pick(0); return ctx.shell.on('reset', () => pick(0));
      },
    },
    {
      title: '自己摆符号，\n播放一份预报', text: '<p>先点“先”或“后”，再点下面的符号。</p>',
      enter() {
        go('cloudy'); const P = turning(board(['cloudy', 'rain1'])), q = ['cloudy', 'rain1']; let at = 0;
        const slots = ['先', '后'].map((n, i) => button('', () => aim(i), { cls: 'slot' })), pad = keypad((id) => { q[at] = id; draw(); P.show(q.slice()); aim(1 - at); });
        const draw = () => slots.forEach((b, i) => { b.classList.remove('icon-only'); b.innerHTML = `<em>${i ? '后' : '先'}</em>${symbolSvg(q[i])}<span>${SYM[q[i]].name}</span>`; });
        const aim = (i) => { at = i; slots.forEach((b, k) => b.classList.toggle('aim', k === i)); pad.put(q[i]); };
        const reset = () => { q[0] = 'cloudy'; q[1] = 'rain1'; draw(); aim(0); P.show(q.slice()); };
        ctx.shell.controls(h('div.grid.c2', null, slots), pad, P.button); reset(); return ctx.shell.on('reset', reset);
      },
    },
    {
      title: '风向和风力\n的符号', text: '<p><b>风杆</b>指向风吹来的方向。<b>风尾</b>表示风力：一道 2 级，半道 1 级；8 级画一面<b>风旗</b>。</p>',
      enter() {
        const { shell, stage } = ctx; shell.app.classList.add('no-view'); stage.own({ remove() { shell.app.classList.remove('no-view'); } }); stage.globe.root.visible = false; stage.look({ uDim: 1 }, 0); stage.rig.drag = false;
        // 先转一圈看风向，再一级一级加风尾看风力
        const SHOW = [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], ...LEVELS.map((v) => [7, v]), [7, 4]]; let last = -1;
        const put = (dir, v) => { D.set(dir, v); bs.forEach((b, i) => b.classList.toggle('on', i === dir)); s.set(v); }, hand = (dir, v) => { P.seek(Math.min(.99, Math.max(.01, P.k))); put(dir, v); };
        const D = windDial((i) => hand(i, D.v)), bs = DIR.map((n, i) => button(`${n}风`, () => hand(i, D.v)));
        // 刻度按级数的数值排，7 的位置空着；手指落在 7 上，停在 6 或 8（从 8 拖回来就留在 8）
        const s = slider({ label: '风力', min: 2, max: 8, value: 4, ticks: LEVELS, marks: LEVELS.map((v) => [v, String(v)]), format: (v) => `${v} 级`, onInput: (x) => { const v = LEVELS.includes(x) ? x : D.v === 8 ? 8 : 6; s.set(v); if (v !== D.v) hand(D.dir, v); } });
        const P = player({ sec: SHOW.length * 1.9, start() { last = -1; }, at(k) { const i = Math.min(SHOW.length - 1, Math.floor(k * SHOW.length)); if (i !== last) { last = i; put(...SHOW[i]); } } });
        shell.controls(h('div.dirs', null, bs), s, P.button); P.play(); return shell.on('reset', () => P.restart());
      },
    },
  ],
};
