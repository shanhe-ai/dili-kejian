// 《水循环》各场景共用：画面说明、部位标注、镜头、依次演示、可拖动的播放进度。
import { h, button, slider, player, grid } from '../../shared/shell/ui.js';

export const ctx = {}; // { shell, stage }，index.js 里填
export const SIGN = '示意图，未按真实比例';
export const note = (text = SIGN, cls = '') => ctx.stage.overlay(h('div.stage-note', { html: text, class: cls }));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 环节和水体的颜色，立体图、平面图、流量图都用同一套 */
export const C = { vapor: '#ffb84d', move: '#f2f6ff', rain: '#4aa8ff', river: '#2f8cff', soak: '#3fd0c0', ground: '#7a8cff', plant: '#8fdc62', snow: '#9fd8ff', ice: '#c59bff', lake: '#35c3d6', bad: '#ff7a70', ok: '#4fd18b' };
/** 部位标注，受“标注”开关控制。f：位置 [x, y, z] 或返回它的函数 */
export function tag(text, f, { color = '#ffc846', cls = 'part', shown = true, place = true } = {}) { return ctx.stage.label({ text, cls, color, shown, place, at: (v) => v.set(...(typeof f === 'function' ? f() : f)) }); }
/** 图纸铺满演示区时：换成纯色背景，讲解栏的渐变不压到图上 */
export function noView() { const { stage, shell } = ctx; stage.globe.root.visible = false; stage.sky.visible = false; shell.app.classList.add('no-view'); stage.own({ remove() { stage.sky.visible = true; shell.app.classList.remove('no-view'); } }); }
export function rig(o = {}) { Object.assign(ctx.stage.rig, { wide: 1.6, latMin: 3, latMax: 75, min: .6, max: 2.6, ...o }); }
/** 给演示区四周留白；离开这一步自动恢复 */
export function inset(o) { const { stage } = ctx; stage.setInset(o); stage.own({ remove: () => stage.setInset({}) }); }
/** 结论框。set(文字) */
export function verdict(html = '') { const el = h('div.verdict', { html }); el.set = (t) => { el.innerHTML = t; return el; }; return el; }

/**
 * 依次演示：一排按钮加“依次播放”。进入这一步就从头播一遍，点任何一项就停在那一项。
 * items：[{ key, name, c }]；show(项, 序号, 是不是自动播放)；sec：每项停留几秒
 */
export function tour(items, show, { sec = 3.4 } = {}) {
  const { stage } = ctx; let i = 0, t = 0, on = true;
  const bs = items.map((m, k) => button(m.name, () => { halt(); go(k, false); }, m.c ? { color: m.c } : {})), play = player('依次播放', true, (v) => { on = v; if (v) { t = 0; go(i === items.length - 1 ? 0 : i, true); } });
  const halt = () => { on = false; play.put(false); }, go = (k, auto) => { i = k; bs.forEach((b, j) => b.classList.toggle('on', j === k)); show(items[k], k, auto); };
  stage.tick((dt) => { if (!on) return; t += dt; if (t < sec) return; t = 0; if (i === items.length - 1) halt(); else go(i + 1, true); });
  const el = grid(2, ...bs, play); el.classList.add('tour'); return { el, start() { t = 0; on = true; play.put(true); go(0, true); }, pick(key) { const k = items.findIndex((m) => m.key === key); if (k >= 0) { halt(); go(k, false); } } };
}
/** 带进度条的播放：t 从 0 到 1。进入就播放，拖动进度条会停在手指的位置 */
export function reel({ seconds, label, format, text = '播放', color, ends, loop = false, onT }) {
  const { stage } = ctx, o = { t: 0, on: false }; const put = (t) => { o.t = t; s.set(t); onT(t); };
  const s = slider({ label, min: 0, max: 1, step: .002, value: 0, color, ends, format, onInput: (t) => { stop(); o.t = t; onT(t); } });
  const b = player(text, false, (v) => { o.on = v; if (v && o.t >= 1) put(0); }), stop = () => { o.on = false; b.put(false); };
  stage.tick((dt) => { if (!o.on) return; const t = o.t + dt / (typeof seconds === 'function' ? seconds() : seconds); if (t < 1) put(t); else if (loop) put(t - 1); else { put(1); stop(); } });
  return Object.assign(o, { slider: s, btn: b, stop, start(t = 0) { put(t); o.on = true; b.put(true); } });
}
