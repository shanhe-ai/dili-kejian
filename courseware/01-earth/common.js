// 《地球》各场景共用的地点、标注和小部件。
import { h, readout } from '../../shared/shell/ui.js';
import { formatLat, formatLon } from '../../shared/globe/geo.js';
export const ctx = {}; // { shell, stage }，index.js 里填

export const CITY = {
  beijing: { name: '北京', lat: 39.9, lon: 116.4, c: '#ff5f57' },
  london: { name: '伦敦', lat: 51.5, lon: 0, c: '#56a8ff' },
  newyork: { name: '纽约', lat: 40.7, lon: -74, c: '#7be0a3' },
};
export const CONTINENTS = [['亚洲', 47, 92], ['欧洲', 52, 22], ['非洲', 8, 20], ['北美洲', 46, -102], ['南美洲', -12, -58], ['大洋洲', -25, 134], ['南极洲', -82, 60]];
export const OCEANS = [['太平洋', 6, -146], ['大西洋', 22, -44], ['印度洋', -22, 78], ['北冰洋', 84, -20]];

export function regionLabels(on = true) {
  const { stage } = ctx;
  return [...CONTINENTS.map((c) => [c, 'region']), ...OCEANS.map((c) => [c, 'sea'])].map(([[text, lat, lon], cls]) => stage.label({ text, lat, lon, cls, place: true, edge: .3, shown: on }));
}
/** 小旗 */
export const flag = (c) => stageLabel({ text: c.name, lat: c.lat, lon: c.lon, cls: 'flag', color: c.c, html: `<svg viewBox="0 0 60 64"><path d="M8 4v58" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M10 6h42l-10 13 10 13H10z" fill="${c.c}"/></svg><em>${c.name}</em>` });
const stageLabel = (o) => ctx.stage.label(o);

/** 右侧射来的平行太阳光，方向每帧按太阳的真实方位摆 */
export function sunRays(dir) {
  const { stage } = ctx, g = h('div.rays', { html: `<svg viewBox="-900 -900 1800 1800"><defs><radialGradient id="sg"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#ffcf5c" stop-opacity=".9"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient></defs><g><g class="beam"></g></g></svg>` });
  const root = g.querySelector('g'), beam = g.querySelector('.beam');
  stage.overlay(g);
  stage.rig.wide = 1.35; // 窄屏上给右边的光线留出位置
  const tag = stage.label({ text: '太阳光', cls: 'strong', color: '#ffd978', at: (v) => { const e = stage.camera.matrixWorld.elements, d = new stage.THREE.Vector3(...dir()), k = d.y < -.01 ? 1.1 : -1.1; v.copy(d).multiplyScalar(1.5); v.x += e[4] * k; v.y += e[5] * k; v.z += e[6] * k; } });
  g.fade = (on) => { g.style.opacity = on ? 1 : 0; tag.show(on); };
  stage.onFrame(() => {
    const p = stage.project(new stage.THREE.Vector3()), R = stage.rig.globePx(), s = stage.size, box = ctx.shell.stageUi.getBoundingClientRect();
    g.style.transform = `translate3d(${p.x - box.left - 900}px,${p.y - 900}px,0)`;
    root.setAttribute('transform', `rotate(${(-stage.screenAngle(dir())).toFixed(2)})`);
    const k = Math.round(R); if (beam.k === k) return; beam.k = k;
    const a = R * 1.76, b = R * 1.16, u = s.rem / 10;
    beam.innerHTML = [-.74, -.37, 0, .37, .74].map((y) => { const Y = y * R, e = Math.max(b, Math.sqrt(Math.max(0, R * R - Y * Y)) + R * .14); return `<path d="M${a} ${Y}H${e + 14 * u}" stroke="#ffc846" stroke-width="${6 * u}" stroke-linecap="round"/><path d="M${e} ${Y}l${26 * u} ${-13 * u}v${26 * u}z" fill="#ffc846"/>`; }).join('');
  });
  return g;
}

/** 依次演示：每隔 gap 秒执行 list 里的下一项。返回的函数用来中途停下，例如手指开始操作时 */
export function sequence(list, gap = 1) {
  const { stage } = ctx; let i = 0;
  const next = () => { if (i < list.length) { list[i++](); stage.tween('seq', gap, () => {}, { done: next }); } };
  next(); return () => stage.tween('seq', 0, () => {});
}
/** 手指按到画面上时调用，离开步骤自动取消 */
export function onTouch(f) {
  const el = ctx.shell.canvasLayer; el.addEventListener('pointerdown', f); ctx.stage.own({ remove: () => el.removeEventListener('pointerdown', f) });
}

export const LAT = '#ff9c5a', LON = '#5ccbff';
export const PIN = (c) => `<svg viewBox="0 0 72 90"><path d="M36 88C36 88 66 56 66 33A30 30 0 0 0 6 33C6 56 36 88 36 88z" fill="${c}" stroke="#fff" stroke-width="5"/><circle cx="36" cy="33" r="11" fill="#fff"/></svg>`;
/** 可拖动的标记，带经过它的纬线和经线（meridian: false 时只有纬线）。点地球上别的地方，标记也会过去 */
export function marker({ lat, lon, meridian = true, onMove, color = '#ff4d5e' }) {
  const { stage } = ctx, pin = stage.label({ html: PIN(color), cls: 'pin', lat, lon, edge: -.02, r: 1 });
  const a = stage.line({ lat }, { color: LAT, width: 6, ghost: .2 }), b = meridian && stage.line({ lon }, { color: LON, width: 6, ghost: .2 });
  let off = null; const m = { pin, lat, lon };
  m.put = (la, lo) => { m.lat = pin.lat = la; m.lon = pin.lon = lo; a.set({ lat: la }); if (b) b.set({ lon: lo }); stage.touch(); if (onMove) onMove(m); };
  stage.grab({
    reach: 7, xy: () => (pin.visible ? { x: pin.xy.x, y: pin.xy.y - stage.size.rem * 5 } : null), start: () => { off = null; },
    move(x, y) { if (!off) off = { x: pin.xy.x - x, y: pin.xy.y - y }; const p = stage.pick(x + off.x, y + off.y); if (p) m.put(p.lat, p.lon); },
  });
  stage.onTap((p) => { if (p) m.put(p.lat, p.lon); });
  return m;
}
/** 并排两个读数 */
export function pair(a, b) { const el = h('div.readout.pair', null, a, b); [...el.children].forEach((c) => { c.style.padding = 0; }); return el; }
/** 经纬度读数，用 put({ lat, lon }) 更新 */
export function coord() {
  const a = readout('纬度', '', { color: LAT }), b = readout('经度', '', { color: LON }), el = pair(a, b);
  el.put = (x) => { a.set(formatLat(x.lat)); b.set(formatLon(x.lon)); }; return el;
}
