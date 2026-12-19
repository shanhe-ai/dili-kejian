// 《自然灾害》各场景共用的小工具。这里不引用三维引擎和素材，单个知识点文件才不会带上用不到的东西。
import { h, button, player } from '../../shared/shell/ui.js';

export const ctx = { temp: [] }; // shell 由 index.js 填，stage 由 globe.js 填，view 由 land.js 填
/** 登记本步骤加的东西，离开这一步时自动 remove() */
export const own = (o) => { ctx.temp.push(o); return o; };
export function clean() {
  ctx.temp.splice(0).forEach((o) => o.remove());
  if (ctx.stage) ctx.stage.clear();
  if (ctx.view) ctx.view.clear();
  ctx.shell.app.classList.remove('no-view');
}
/** 用哪个画面：'globe' 地球，'land' 地形，'none' 都不用 */
export function mode(m) { ctx.shell.app.classList.toggle('no-globe', m !== 'globe'); if (ctx.view) ctx.view.show(m === 'land'); }
export const overlay = (el) => { ctx.shell.stageUi.append(el); own({ remove: () => el.remove() }); return el; };
export const note = (t) => overlay(h('div.stage-note.boxed', { html: t }));
/** 有些步骤没有平面图，就藏起“立体图 / 平面图”按钮 */
export function flatOk(v) { const { shell } = ctx; shell.app.classList.toggle('no-view', !v); if (!v && shell.flat) shell.setFlat(false); }
/** 每帧调用，离开步骤自动停；f 返回 false 时停 */
export function loop(f, cap = .05) {
  let on = true, last = performance.now();
  const go = (t) => { if (!on) return; const dt = Math.min(cap, Math.max(0, (t - last) / 1000)); last = t; if (f(dt, t / 1000) === false) { on = false; return; } requestAnimationFrame(go); };
  requestAnimationFrame(go); own({ remove: () => { on = false; } }); return () => { on = false; };
}
export const later = (sec, f) => { const id = setTimeout(f, sec * 1000); own({ remove: () => clearTimeout(id) }); return () => clearTimeout(id); };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const bytes = (url) => { const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
export const once = (f) => { let v, d = false; return () => { if (!d) { d = true; v = f(); } return v; }; };
export const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const image = (url) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('图片加载失败')); i.src = url; });
/** 左下方的讲解 */
export const say = (t) => h('p.say', { html: t });
/** 可以暂停、接着放的一段动画，返回播放按钮。set(t) 画出 0–1 的某一刻；进入这一步就开始放 */
export function clip(sec, set, { label = '播放', auto = true, done } = {}) {
  let t = 0, on = auto; const p = player(label, auto, (v) => { if (v && t >= 1) t = 0; on = v; if (v && p.onplay) p.onplay(); });
  loop((dt) => { if (!on) return; t = Math.min(1, t + dt / sec); set(t); if (t >= 1) { on = false; p.put(false); if (done) done(); } }, .25); // 帧率低的电脑上也按时放完，不变成慢动作
  p.seek = (v) => { t = clamp(v, 0, 1); on = false; p.put(false); set(t); }; p.restart = () => { t = 0; on = true; p.put(true); set(0); }; p.stop = () => { on = false; p.put(false); }; return p;
}
export { h, button, player };
