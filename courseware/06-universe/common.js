// 《宇宙中的地球》各场景共用的小部件。
import { THREE } from '../../shared/globe/stage.js';
import { wheelZoom } from '../../shared/shell/input.js';
import { h } from '../../shared/shell/ui.js';
export { THREE };
export const ctx = {}; // { shell, stage }，index.js 里填
export const loading = []; // 贴图的加载，index.js 等它们全部就绪再开始

const cache = {};
/** 图片网址 → 贴图。模块载入时就调用，这样封面出来之前都已就绪 */
export function tex(url, { wrap = true } = {}) {
  if (cache[url]) return cache[url];
  const t = cache[url] = new THREE.Texture(); t.anisotropy = 4; if (wrap) t.wrapS = THREE.RepeatWrapping;
  loading.push(new Promise((ok, bad) => { const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; ok(); }; i.onerror = () => bad(new Error('贴图加载失败')); i.src = url; }));
  return t;
}
/** 内嵌的二进制数据（data: 网址）→ ArrayBuffer */
export function bytes(url) { const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; }
/** 固定种子的随机数，每次打开画面都一样 */
export const random = (seed) => () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

/** 行星转到太阳旁边、名字要压在一起时，先隐去“太阳”两个字 */
export const giveWay = (sun, others) => ctx.stage.onFrame(() => {
  const r = ctx.stage.size.rem, near = sun.xy && others.some((l) => l.shown && l.xy && Math.abs(l.xy.x - sun.xy.x) < 7.4 * r && Math.abs(l.xy.y + (l.dy || 0) - sun.xy.y) < 3.7 * r), o = near ? '0' : '';
  if (sun.el.firstChild.style.opacity !== o) sun.el.firstChild.style.opacity = o;
});

/** 几颗行星挨得近、名字会互相压住时，把名字上下错开；分开以后慢慢复位 */
export const spread = (list) => { list.forEach((l) => { l.dy = 0; }); ctx.stage.onFrame(() => {
  const r = ctx.stage.size.rem, on = list.filter((l) => l.visible && l.xy), y = on.map((l) => l.xy.y), H = 3.5 * r;
  for (let n = 0; n < 4; n++) for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const d = y[j] - y[i], lap = H - Math.abs(d); if (lap <= 0 || Math.abs(on[i].xy.x - on[j].xy.x) > 6.6 * r) continue;
    const s = on[j].xy.y >= on[i].xy.y ? 1 : -1; y[i] -= s * lap / 2; y[j] += s * lap / 2;
  }
  on.forEach((l, i) => { const to = y[i] - l.xy.y, gap = to - l.dy; l.dy = Math.abs(gap) < .5 ? to : l.dy + gap * .4; l.el.style.marginTop = l.dy.toFixed(1) + 'px'; if (Math.abs(gap) >= .5) ctx.stage.touch(); });
}); };

/** 没按比例的画面都要注明 */
export const note = (text = '示意图，未按真实比例') => { const el = h('div.stage-note', { style: { top: '2.6rem', bottom: 'auto' } }, text); ctx.stage.overlay(el); return el; };

// ---------- 双指和滚轮缩放，交给当前场景处理 ----------
let zoomTo = null;
export function listenZoom(el) {
  wheelZoom(el, (k) => zoomTo && zoomTo(k), { skip: () => ptr.size > 1 });
  const ptr = new Map(); let last = 0;
  el.addEventListener('pointerdown', (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); last = 0; });
  el.addEventListener('pointermove', (e) => {
    if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size !== 2) return;
    const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (last > 0 && d > 0 && zoomTo) zoomTo(d / last); last = d;
  });
  const up = (e) => { ptr.delete(e.pointerId); last = 0; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
/** 这一步里的缩放改由 f(倍数) 处理，地球引擎自带的缩放停用 */
export function onZoom(f) { const { stage } = ctx; zoomTo = f; stage.own({ remove() { zoomTo = null; } }); }
/** 固定镜头远近。fit 同 stage.home */
export function lockFit(v) { const { stage } = ctx; stage.rig.min = stage.rig.max = v.fit; stage.home(v, v.dur); }
