// 各场景共用的小工具。这里不引用三维引擎和素材，单个知识点文件才不会带上用不到的东西。
import { h, player } from '../../shared/shell/ui.js';
export const ctx = { cleaners: new Set(), views: new Set(), playing: new Set(), temp: [] }; // shell 由 index.js 填

/** 登记本步骤加的东西，离开这一步时自动 remove() */
export const own = (o) => { ctx.temp.push(o); return o; };
export function clearTemp() { ctx.temp.splice(0).forEach((o) => o.remove()); ctx.cleaners.forEach((f) => f()); }
/** 演示区里的 HTML 浮层 */
export const overlay = (el) => { ctx.shell.stageUi.append(el); own({ remove: () => el.remove() }); return el; };
export const note = (text) => overlay(h('div.stage-note', null, text));
/** 每帧调用，返回停止函数；离开步骤自动停 */
export function loop(f) { let on = true, last = performance.now(); const go = (t) => { if (!on) return; const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; if (f(dt, t / 1000) === false) { on = false; return; } requestAnimationFrame(go); }; requestAnimationFrame(go); own({ remove: () => { on = false; } }); return () => { on = false; }; }
export const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** 动画：sec 秒内把 0–1 交给 f */
export function animate(sec, f, done) { let t = 0; const k = {}; ctx.playing.add(k); const off = () => ctx.playing.delete(k), stop = loop((dt) => { t = Math.min(1, t + dt / sec); f(ease(t)); if (t >= 1) { off(); if (done) done(); return false; } }); own({ remove: off }); return () => { off(); stop(); }; }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** sec 秒后做一件事，离开步骤自动取消。返回取消函数 */
export function after(sec, f) { const k = {}; ctx.playing.add(k); const stop = () => { clearTimeout(id); ctx.playing.delete(k); }, id = setTimeout(() => { stop(); f(); }, sec * 1000); own({ remove: stop }); return stop; }
/** 依次做几件事：[[等几秒, 做什么], …]。返回停止函数 */
/** 播放按钮：匀速把 0–1 交给 f，可以暂停，播完再点从头开始。auto：进入这一步几秒后自动播放。.seek(t) 停下并跳到 t，.halt() 停下 */
export function playback(label, sec, f, { auto, from = 0, kind = 'primary' } = {}) {
  let t = from, on = false; const el = player(label, false, (v) => run(v), { kind });
  const run = (v) => { wait(); if (v && t >= 1) t = 0; on = v; el.put(v); if (v) ctx.playing.add(el); else ctx.playing.delete(el); };
  loop((dt) => { if (!on) return; t = Math.min(1, t + dt / sec); f(t); if (t >= 1) run(false); }); own({ remove: () => run(false) });
  let wait = () => {}; if (auto !== undefined) wait = after(auto, () => run(true));
  el.halt = () => run(false); el.seek = (v) => { run(false); t = v; }; Object.defineProperty(el, 't', { get: () => t }); return el;
}
/** 让 SVG 或元素可以点、可以拖：on.down/move/up 收到元素内 0–1 的位置 */
export function touchArea(el, { down, move, up, tap }) {
  let id = null, s = null; const at = (e) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.width]; };
  el.style.touchAction = 'none'; el.style.pointerEvents = 'auto';
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); s = [e.clientX, e.clientY, false]; if (down) down(...at(e)); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (Math.hypot(e.clientX - s[0], e.clientY - s[1]) > 10) s[2] = true; if (move) move(...at(e)); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; if (up) up(...at(e)); if (tap && !s[2] && e.type === 'pointerup') tap(...at(e)); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
/** 千位空格，课本的写法：2 763 */
export const num = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
