// 共用界面组件。都返回 DOM 元素，部分带 .set() 方法。
export function h(tag, props, ...children) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'html') el.innerHTML = v;
    else if (k === 'style') for (const s in v) { if (s[0] === '-') el.style.setProperty(s, v[s]); else el.style[s] = v[s]; }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className += ' ' + v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c);
  return el;
}

const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  menu: P('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  prev: P('<path d="M15 5l-7 7 7 7"/>'), next: P('<path d="M9 5l7 7-7 7"/>'),
  play: P('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'), pause: P('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),
  reset: P('<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5"/>'),
  label: P('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.400"/>'),
  full: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  flat: P('<rect x="3" y="6" width="18" height="12"/><path d="M9 6v12M15 6v12M3 12h18"/>'),
  globe: P('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.500 3 3.500 15 0 18M12 3c-3.500 3-3.500 15 0 18"/>'),
  big: P('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
};

/** 按钮。kind：primary 为主按钮；color 给出色点 */
export function button(label, onTap, { kind, icon, color, cls, disabled } = {}) {
  const el = h('button.btn', { type: 'button', class: [kind, cls].filter(Boolean).join(' '), disabled, onClick: () => onTap && onTap(el) });
  el.set = (text, ic) => {
    el.innerHTML = (ic ? ICON[ic] : '') + (color ? '<span class="swatch"></span>' : '');
    if (text) el.append(h('span', null, text)); else el.classList.add('icon-only');
    return el;
  };
  if (color) el.style.setProperty('--c', color);
  return el.set(label, icon);
}
/** 开关按钮：on 状态反白 */
export function toggle(label, on, onChange, opt = {}) {
  const el = button(label, () => { el.put(!el.state); onChange(el.state); }, opt);
  el.put = (v) => { el.state = !!v; el.classList.toggle('on', el.state); }; // 不能叫 value：按钮的 value 会被转成字符串
  el.put(on);
  return el;
}
/** 播放按钮：点一下播放，再点暂停。onChange 收到 true 或 false；用 .put(v) 从代码里改状态（不触发 onChange） */
export function player(label, on, onChange, opt = {}) {
  const el = toggle(label, on, onChange, { ...opt, icon: 'play' }), put = el.put;
  el.put = (v) => { put(v); el.set(v ? '暂停' : label, v ? 'pause' : 'play'); };
  el.put(on);
  return el;
}
/** 单选分段。items：[值, 文字] */
export function segmented(items, value, onChange) {
  const el = h('div.seg');
  const bs = items.map(([v, t]) => button(t, () => { if (el.value !== v) { el.put(v); onChange(v); } }));
  el.put = (v) => { el.value = v; bs.forEach((b, i) => b.classList.toggle('on', items[i][0] === v)); };
  el.append(...bs); el.put(value);
  return el;
}
export const grid = (cols, ...items) => h(`div.grid.c${cols}`, null, ...items);

/** 滑块。整条轨道都能按，手指不必对准圆钮 */
export function slider({ label, min, max, step = 1, value, format = String, ends, marks, ticks = [], color, onInput }) {
  const out = h('b'), thumb = h('div.slider-thumb');
  const track = h('div.slider-track', null, ticks.map((t) => h('div.slider-tick', { style: { left: `${(t - min) / (max - min) * 100}%` } })), thumb);
  const el = h('div.slider', color ? { style: { '--c': color } } : null,
    h('div.slider-head', null, h('span', null, label || ''), out), track,
    marks && h('div.slider-marks', null, marks.map(([v, t]) => h('span', { style: { left: `${(v - min) / (max - min) * 100}%` } }, t))),
    ends && h('div.slider-ends', null, ends.map((e) => h('span', null, e))));
  el.set = (v) => { el.value = v; thumb.style.left = `${(Math.min(max, Math.max(min, v)) - min) / (max - min) * 100}%`; out.textContent = format(v); };
  const fromEvent = (e) => {
    const r = track.getBoundingClientRect();
    let v = min + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (max - min);
    for (const t of ticks) if (Math.abs(v - t) < (max - min) * .012) v = t;
    v = Math.round(v / step) * step;
    el.set(v); onInput(v);
  };
  let id = null;
  track.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; track.setPointerCapture(id); fromEvent(e); });
  track.addEventListener('pointermove', (e) => { if (e.pointerId === id) fromEvent(e); });
  const end = (e) => { if (e.pointerId === id) id = null; };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  el.set(value);
  return el;
}

/** 大数字读数 */
export function readout(k, v = '', { color, unit } = {}) {
  const val = h('span'), key = h('div.k', null, k);
  const el = h('div.readout', null, key, h('div.v', color ? { style: { color } } : null, val, unit && h('small', null, unit)));
  el.set = (x, kk) => { val.textContent = x; if (kk) key.textContent = kk; };
  el.set(v);
  return el;
}
export const tip = (html) => h('p.tip', { html });
