// 避险演示的画面：插画、警报条、可以点的地方。地震和应急准备两个场景共用。
import { ctx, h, overlay, clamp } from './common.js';
import { ROOMS, SPOTS } from './rooms.js';

/** alarm(t)：返回警报条的 [文字, 样式]。at 是人开始避险的时刻，shake 为 true 时画面摇晃 */
export function roomView() {
  const art = h('div.room'), bar = h('div.alarm'), box = overlay(h('div.room-box', null, art, bar)); let name = '', open = -1, done = null;
  const o = { box,
    show(n) { name = n; open = -1; done = null; art.innerHTML = `<svg viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax meet" overflow="visible">${ROOMS[n]()}<g class="spots">${SPOTS[n].map(([x, y, ok, t], i) => { const w = t.length * 34 + 48, cx = clamp(x, w / 2 + 12, 1268 - w / 2), by = y > 160 ? y - 112 : y + 48; return `<g class="spot ${ok ? 'ok' : 'no'}" data-i="${i}"><circle class="hit" cx="${x}" cy="${y}" r="44"/><circle class="halo" cx="${x}" cy="${y}" r="33"/><circle class="dot" cx="${x}" cy="${y}" r="27"/><path d="${ok ? `M${x - 12} ${y + 1}l9 9l16 -18` : `M${x - 10} ${y - 10}l20 20M${x + 10} ${y - 10}l-20 20`}"/><g class="pop"><rect x="${cx - w / 2}" y="${by}" width="${w}" height="64" rx="16"/><text x="${cx}" y="${by + 44}" font-size="34" font-weight="700" text-anchor="middle">${t}</text></g></g>`; }).join('')}</g></svg>`;
      const g = [...art.querySelectorAll('.spot')]; o.open = (i) => { open = i; g.forEach((e, k) => e.classList.toggle('on', k === i)); if (i >= 0) g[i].parentNode.append(g[i]); }; g.forEach((e, i) => e.addEventListener('click', () => { o.open(open === i ? -1 : i); if (o.onspot) o.onspot(); })); o.state(false); return o; },
    state(v, shake = false) { const k = `${v}${shake}`; if (k === done) return o; done = k; box.classList.toggle('done', v); box.classList.toggle('shake', shake); return o; },
    alarm(text, cls) { if (bar.textContent !== text) bar.textContent = text; bar.className = `alarm ${cls || ''}`; bar.style.display = text ? '' : 'none'; return o; },
    count: () => SPOTS[name].length };
  return o;
}
