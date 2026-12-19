// 《气温与降水》各场景共用的小部件和平面图切换。
import { h, button } from '../../shared/shell/ui.js';

export const ctx = {}; // { shell, stage }，index.js 里填

/** 在演示区铺上课本式平面图（给自己处理“平面图”按钮的场景用）。html 为空时收起 */
export function paper(html) {
  const { shell } = ctx, on = !!html;
  if (on) shell.sheet.innerHTML = html;
  shell.sheet.classList.toggle('show', on); shell.app.classList.toggle('on-paper', on);
}
export const f1 = (v) => v.toFixed(1);
/** 数字里的负号用全角，和图上一致 */
export const num = (v, d = 1) => (Math.abs(v) < .05 ? 0 : v).toFixed(d).replace('-', '−');
/** 从平面地图直接走到立体模型（山、实验）时，先把地球收回成球，镜头才会按模型摆放 */
export function fold() { if (ctx.stage.unfolded) ctx.stage.unfold(false, 0); }
/** 控件区里的一句讲解 */
export const note = (t = '') => h('p.say', null, t);
/** 过几秒再做，离开这一步就作废 */
export const later = (sec, fn, key = 'later') => ctx.stage.tween(key, sec, () => {}, { done: fn });
/**
 * 播放器：能播放、暂停、继续、重播。P.button 是按钮，放进控件区。
 *   sec 总时长；at(k) 画出进度 k（0–1）；start() 从头播放之前；done() 播完；state(v) 播放或停下时
 */
export function player({ sec, at, start, done, state, name = '播放', again = '再看一遍' }) {
  const P = { k: 0, on: false };
  const set = (v) => { if (P.on !== v) { P.on = v; if (state) state(v); } P.button.set(v ? '暂停' : P.k >= 1 ? again : P.k > 0 ? '继续播放' : name, v ? 'pause' : 'play'); };
  P.button = button(name, () => (P.on ? P.pause() : P.play()), { kind: 'primary', icon: 'play' });
  P.play = () => { if (P.k >= 1) P.k = 0; if (P.k === 0 && start) start(); set(true); };
  P.pause = () => set(false);
  /** 从头播放；stop 为真时只回到开头 */
  P.restart = (stop) => { P.on = false; P.k = 0; if (stop) set(false); else P.play(); };
  /** 手动拖到某处：停下，进度跟过去 */
  P.seek = (k) => { P.k = k; set(false); };
  // 打开文件后的第一帧，dt 可能是负数（底座的起始时间比第一帧的时间戳晚），不能让进度变成负的
  ctx.stage.tick((dt) => { if (!P.on) return; P.k = Math.min(1, P.k + Math.max(0, Math.min(dt, .1)) / sec); at(P.k); if (P.k >= 1) { set(false); if (done) done(); } });
  return P;
}
