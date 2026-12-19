// 鼠标和触控板的缩放。双指捏合（触摸屏）由各画面自己用 Pointer Events 处理。
/**
 * 滚轮、触控板双指捏合 → onZoom(倍数, 事件)，倍数大于 1 是放大。
 * Chrome、Edge、Firefox 把触控板捏合当成带 ctrlKey 的 wheel 事件；Safari 用 gesture 事件。
 * skip()：返回 true 时不处理，例如触摸屏上已经有两个手指按着。
 */
export function wheelZoom(el, onZoom, { skip } = {}) {
  el.addEventListener('wheel', (e) => {
    e.preventDefault(); if (skip && skip()) return;
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1, d = Math.max(-240, Math.min(240, e.deltaY * unit));
    if (d) onZoom(Math.exp(-(e.ctrlKey ? Math.max(-30, Math.min(30, d)) * .01 : d * .0015)), e);
  }, { passive: false });
  let last = 1;
  el.addEventListener('gesturestart', (e) => { e.preventDefault(); last = e.scale || 1; });
  el.addEventListener('gesturechange', (e) => { e.preventDefault(); const s = e.scale || 1; if (!(skip && skip())) onZoom(s / last, e); last = s; });
}

/** 全屏。Safari 16.3 及以下只有带 webkit 前缀的接口 */
export const fullscreen = {
  get on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  toggle() {
    const d = document, e = d.documentElement, f = fullscreen.on ? d.exitFullscreen || d.webkitExitFullscreen : e.requestFullscreen || e.webkitRequestFullscreen;
    if (!f) return;
    const p = f.call(fullscreen.on ? d : e); if (p && p.catch) p.catch(() => {}); // 带前缀的旧接口不返回 Promise
  },
  onChange(f) { document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f); },
};
