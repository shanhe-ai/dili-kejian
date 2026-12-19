// 各场景共用的小工具。不引用三维引擎。
import { h, button as button_ } from '../../shared/shell/ui.js';
export const ctx = { view: null, models: {} }; // shell 由 index.js 填，view 由 kit.js 建
export const SIGN = '示意图，未按真实比例';
/** 画面右下角的说明 */
export const note = (text) => { const el = ctx.view.overlay(h('div.stage-note', { html: text })); el.set = (t) => { el.innerHTML = t; }; return el; };
/** 说明卡：标明是课本的说法还是补充资料 */
export const fact = (kind, html) => h('div.fact', null, h('i', { class: kind === '课本' ? 'book' : 'more' }, kind), h('span', { html }));
export const verdict = (text = '', cls = '') => { const el = h('div.verdict', { class: cls }, text); el.put = (t, c = '') => { if (el.textContent !== t) el.textContent = t; const k = 'verdict ' + c; if (el.className !== k) el.className = k; }; return el; };
/** 左右两段的比例条 */
export function bar(a, b, ca, cb) {
  const A = h('div', { style: { background: ca } }), B = h('div', { style: { background: cb, flex: '1' } }), el = h('div.split', null, A, B);
  el.put = (share, ta, tb) => { A.style.width = `${share * 100}%`; A.style.padding = share < .01 ? '0' : ''; A.textContent = ta; B.textContent = tb; }; el.put(.5, a, b); return el;
}
/** 播放键：sec 秒里从头到尾调用 at(0—1)。能暂停；播完再按就重播。.go() 开始，.stop() 停下（手动操作时调用） */
export function player(sec, at, { label = '播放', again = '再播一遍' } = {}) {
  let t = 0, on = false; const el = button_(label, () => (on ? o.stop() : o.go()), { kind: 'primary', icon: 'play' });
  const o = { el, get on() { return on; }, go() { if (t >= 1) t = 0; on = true; el.set('暂停', 'pause'); }, stop() { if (!on) return; on = false; el.set('继续', 'play'); }, reset(v = 0) { t = v; on = false; el.set(label, 'play'); } };
  ctx.view.tick((dt) => { if (!on) return; t = Math.min(1, t + Math.max(0, dt) / sec); /* 第一帧的 dt 可能略小于 0 */ at(t); if (t >= 1) { on = false; el.set(again, 'play'); } }); return o;
}
/** 给画面上的标签加点按 */
export const tap = (label, fn) => { label.el.classList.add('tap'); label.el.addEventListener('click', fn); return label; };
