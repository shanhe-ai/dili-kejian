// 《大气受热与热力环流》各场景共用的小部件。
import { h, player } from '../../shared/shell/ui.js';

export const ctx = {}; // { shell, stage }，index.js 里填
export const SIGN = '示意图，未按真实比例';
/** 颜色含义全课件一致：太阳辐射黄、地面辐射红橙、大气辐射紫；热红冷蓝；高压黄、低压紫 */
export const C = { sun: '#ffc846', ground: '#ff6a3d', air: '#c79bff', hot: '#ff7a4d', cold: '#57b4ff', high: '#ffd36b', low: '#cdb6ff', dark: '#1a2238', wind: '#ffffff', press: '#ffc846', cor: '#5ccbff', fric: '#ff8f7a' };
/** 平面图里的对应颜色（浅底上要深一些） */
export const P = { sun: '#d98a00', ground: '#d8462a', air: '#7a4fc0', hot: '#d8362f', cold: '#1f78c1', press: '#c47a00', cor: '#1f78c1', fric: '#c4452f', ink: '#1c2b40', soft: '#56677f' };

export const note = (text = SIGN) => ctx.stage.overlay(h('div.stage-note.pill', null, text));
/** 一行判断或说明，.say(文字, 'ok' | 'bad') */
export function verdict(text = '') { const el = h('div.verdict', null, text); el.say = (t, k = '') => { el.className = 'verdict ' + k; el.textContent = t; return el; }; return el; }
/** 控件里的输入改变了平面图时调用 */
export const reflat = () => ctx.shell.redrawFlat();
/**
 * 一段可以暂停的演示：draw(p) 按进度 0–1 摆画面。el 是播放按钮。
 * play(p) 从 p 处播放（省略时接着放，放完了从头放）；seek(p) 停在 p 处
 */
export function playback({ label = '播放', sec = 5, draw, done }) {
  const o = { p: 0, on: false }, el = o.el = player(label, false, (v) => (v ? o.play() : o.stop()), { kind: 'primary' });
  o.stop = () => { o.on = false; el.put(false); }; o.seek = (p) => { o.stop(); o.p = p; draw(p); };
  o.play = (p) => { if (p !== undefined) o.p = p; else if (o.p >= 1) o.p = 0; o.on = true; el.put(true); draw(o.p); };
  // 按真实时间走，电脑慢、掉帧时也能按时放完；一帧最多补半秒
  let last = 0; ctx.stage.tick(() => { const now = performance.now(), dt = Math.min(.5, (now - last) / 1000); last = now; if (!o.on) return; o.p = Math.min(1, o.p + dt / sec); draw(o.p); if (o.p >= 1) { o.stop(); if (done) done(); } });
  return o;
}
