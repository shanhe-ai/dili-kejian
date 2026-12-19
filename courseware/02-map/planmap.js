// 演示区里的平面图：等高线图加高亮层，可以点、可以拖，位置以米为单位。
import { h } from '../../shared/shell/ui.js';
import { scaleBar } from '../../shared/terrain/map.js';
import { M, K, contours, peakMarks } from './mountain.js';
import { overlay, touchArea, clamp } from './common.js';
import { SIZE } from './sites.js';

const NS = 'http://www.w3.org/2000/svg';
/** big：整幅显示时用大号注记；back：垫在下面的 canvas（例如分层设色）；peaks：标山峰；cls：附加样式类 */
export function planMap({ back = null, peaks = true, cls = '', caption = '', big = false } = {}) {
  const glow = h('canvas', { width: 1024, height: 1024 }), svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1000 1000');
  svg.innerHTML = `<g class="lines">${big ? contours('big', { font: 46, gap: 190, w: 3.4 }) : contours()}</g>${peaks ? peakMarks(undefined, { font: 46 }) : ''}<g class="extra"></g>`;
  const zoomer = h('div.plan-zoom', null, back, glow, svg), face = h('div.plan-face', null, zoomer), bar = h('div.plan-bar', { html: `<svg viewBox="0 0 320 60">${scaleBar(M.field, { x: 14, y: 54, font: 30, halo: 'none', color: '#1c2b40' })}</svg>` }), cap = h('div.plan-cap', null, caption);
  const el = overlay(h('div.plan', { class: cls }, face, bar, h('div.plan-step', null, '等高距 100 米'), cap)); let z = { s: 1, x: 0, y: 0 };
  const map = {
    el, face, svg, extra: svg.querySelector('.extra'),
    /** 高亮层换成这张 canvas；null 清空 */
    glow(c) { const g = glow.getContext('2d'); g.clearRect(0, 0, 1024, 1024); if (c) g.drawImage(c, 0, 0); },
    draw(html) { map.extra.innerHTML = html; },
    caption(t) { cap.innerHTML = t || ''; cap.classList.toggle('show', !!t); },
    /** 放大到 (x, y) 米附近 s 倍；s = 1 还原 */
    zoom(s, x = SIZE / 2, y = SIZE / 2) { const c = (v) => clamp(v / SIZE - .5 / s, 0, 1 - 1 / s); z = { s, x: c(x), y: c(y) }; zoomer.style.transform = `scale(${s}) translate(${-z.x * 100}%, ${-z.y * 100}%)`; bar.classList.toggle('off', s !== 1); },
    /** 点或拖：f(x, y) 收到米 */
    on(o) { const m = (f) => f && ((u, v, w) => f((u / z.s + z.x) * SIZE, (v / z.s + z.y) * SIZE, w)); touchArea(face, { down: m(o.down), move: m(o.move), up: m(o.up), tap: m(o.tap) }); },
    cross(x, y, c = '#1c2b40') { return `<g transform="translate(${x * K} ${y * K})"><circle r="17" fill="none" stroke="#fff" stroke-width="10"/><circle r="17" fill="none" stroke="${c}" stroke-width="5"/><circle r="4" fill="${c}"/></g>`; },
  };
  return map;
}
