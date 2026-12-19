// 《河流》各场景共用：画面说明、部位标注、循环播放、先后切换平面图。
import { button, slider, grid } from '../../shared/shell/ui.js';
import { h } from '../../shared/shell/ui.js';

export const ctx = {}; // { shell, stage }，index.js 里填
export const SIGN = '示意图，未按真实比例';
export const note = (text) => ctx.stage.overlay(h('div.stage-note', { html: text }));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const minus = (s) => String(s).replace('-', '−');
/** 会跟着模型动的部位标注。f() 返回 [x, y, z]；show(布尔) */
export function tag(text, f, { color = '#ffc846', cls = 'part', shown = true } = {}) { return ctx.stage.label({ text, cls, color, shown, at: (v) => v.set(...(typeof f === 'function' ? f() : f)) }); }
/** 看剖面模型的默认镜头：正面略偏、稍微俯视 */
export const FRONT = { lat: 20, lon: -84, roll: 0, fit: 1.1, offX: 0, offY: 0 };
export function rig(o = {}) { Object.assign(ctx.stage.rig, { wide: 1.6, latMin: 3, latMax: 75, min: .6, max: 2.6, ...o }); }
/** 给演示区四周留白；离开这一步自动恢复 */
export function inset(o) { const { stage } = ctx; stage.setInset(o); stage.own({ remove: () => stage.setInset({}) }); }
/** 时间条和“播放 / 还原”按钮。put(0—1) 把画面摆到那一刻；auto：进入这一步就自己播放 */
export function player({ label, ends, dur, color = '#ffe08a', format, put, auto = true, delay = .8 }) {
  const { stage } = ctx; let t = 0, run = auto, wait = auto ? delay : 0;
  const s = slider({ label, min: 0, max: 1, step: .005, value: 0, color, format, ends, onInput: (v) => { stop(); t = v; put(v); } });
  const stop = () => { run = false; play.set('播放', 'play'); }, play = button('播放', () => { if (run) { stop(); return; } if (t > .995) t = 0; run = true; wait = 0; play.set('暂停', 'pause'); }, { kind: 'primary', icon: 'play' });
  if (run) play.set('暂停', 'pause'); stage.tick((dt) => { if (!run) return; if (wait > 0) { wait -= dt; return; } t = Math.min(1, t + dt / dur); put(t); s.set(t); if (t >= 1) stop(); });
  const back = () => { stop(); t = 0; s.set(0); put(0); }; put(0); return { els: [s, grid(2, play, button('还原', back))], back };
}
