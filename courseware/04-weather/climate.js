// 世界气温、降水的图层、等值线和标记。场景 3、5 共用。
import tJan from './assets/t_jan.png';
import tJul from './assets/t_jul.png';
import pYear from './assets/p_year.png';
import land from './assets/land.png';
import { loadGray, toField, tempOf, rainOf, smooth, paint, contours, at } from './field.js';
import { h } from '../../shared/shell/ui.js';
import { formatLat, formatLon } from '../../shared/globe/geo.js';
import { ctx } from './common.js';

export const T_EDGES = [-40, -30, -20, -10, 0, 10, 20, 30], T_COLORS = ['#7d6bbd', '#5f7fcb', '#5fa5dc', '#8fcbe8', '#c0e6e6', '#cfe8ae', '#f7e88a', '#f8b95c', '#e66a3e'];
export const D = {}; // { mask, jan: { raw, soft, canvas, iso }, jul: … }
/** 海陆和海岸线（由海陆图算出的矢量线，放大也清楚） */
export async function loadLand() { if (D.mask) return; const m = D.mask = await loadGray(land); D.coast = contours(smooth(toField(m, (v) => v), 1024, 512, .62), [118], { min: 9 }).map((c) => c.pts); }
export const coast = (o) => ctx.stage.lines(D.coast, { color: '#34445c', width: 2.6, dense: 4, r: 1.002, order: 1, ...o });
export async function loadTemp() {
  if (D.jan) return;
  await loadLand();
  const mk = async (url) => { const raw = toField(await loadGray(url), tempOf), soft = smooth(raw, 512, 256, 1.6); return { raw, soft, canvas: paint(soft, T_EDGES, T_COLORS), iso: contours(soft, T_EDGES, { min: 16 }) }; };
  ctx.cover = () => tempMap({ month: 'jul', bar: false });
  const a = await mk(tJan); D.jul = await mk(tJul); D.jan = a;
}
/** 海陆：1 陆地，0 海洋 */
export const isLand = (lat, lon) => { const { w, h: H, d } = D.mask, x = Math.floor((((lon + 180) / 360 * w) % w + w) % w), y = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 180 * H))); return d[y * w + x] > 127; };

/** 平面地图的中央经线。课本的世界地图多以 150°E 为中央。离开场景时调 centre(0) */
export function centre(lon) {
  const { stage } = ctx, set = () => { if (stage.globe.lon0 !== lon) { stage.globe.setCenterLon(lon); stage.rebuild(); } };
  if (lon === 0 && stage.unfolded) stage.tween('u-lon0', 2.3, () => {}, { done: set }); else { stage.tween('u-lon0', 0, () => {}); set(); }
}

/** 图例：横排色块，分界值写在两块之间 */
export function legend(colors, edges, cap, w = 7.4, fmt = String) {
  return ctx.stage.overlay(h('div.legend-bar', { style: { '--w': `${w}rem` } }, h('div', null, h('div.cap', null, cap), h('div.cells', null, colors.map((c) => h('i', { style: { background: c } }))),
    h('div.nums', null, edges.map((e, i) => h('span', { style: { left: `${(i + 1) * w}rem` } }, fmt(e).replace('-', '−')))))));
}

/** 等温线标数：每条线在几条经线附近找交点，彼此错开 */
function isoLabels(set, avoid) {
  const { stage } = ctx, f = set.soft, out = [], put = [];
  T_EDGES.forEach((v, k) => {
    for (const base of [-165, -100, -40, 20, 75, 130]) {
      const lon = base + ((k * 17) % 34 - 17); if (avoid !== undefined && Math.abs(lon - avoid) < 40) continue;
      for (let la = -78; la < 80; la += .5) {
        const a = at(f, la, lon) - v, b = at(f, la + .5, lon) - v; if ((a < 0) === (b < 0)) continue;
        if (put.some((p) => Math.abs(p[0] - la) < 10.5 && Math.abs(((p[1] - lon + 540) % 360) - 180) < 28)) continue;
        put.push([la, lon]); out.push(stage.label({ text: `${v}`.replace('-', '−'), cls: 'iso', lat: la + .25, lon, edge: .35 })); break;
      }
    }
  });
  return out;
}

/** 在地球上铺 1 月、7 月气温。返回 { month, set(月, 秒), iso(显示, 秒) } */
export function tempMap({ month = 'jan', on = true, iso = false, bar = true } = {}) {
  const { stage } = ctx, opt = { relief: .22 }, M = { month, isoOn: false };
  const L = { jan: stage.layer(D.jan.canvas, { ...opt, opacity: on && month === 'jan' ? .94 : 0 }), jul: stage.layer(D.jul.canvas, { ...opt, opacity: on && month === 'jul' ? .94 : 0 }) };
  const shore = coast({ opacity: on ? .9 : 0 }); let leg = bar && on ? legend(T_COLORS, T_EDGES, '气温（℃）') : null, lines = [], tags = [];
  const clear = () => { lines.forEach((l) => l.remove()); tags.forEach((l) => l.remove()); lines = []; tags = []; };
  const draw = (dur) => {
    clear(); if (!M.isoOn) return; const c = D[M.month].iso, zero = c.filter((q) => q.v === 0).map((q) => q.pts), rest = c.filter((q) => q.v !== 0).map((q) => q.pts);
    lines = [stage.lines(rest, { color: '#39262c', width: 3, dense: 4, r: 1.003 }), stage.lines(zero, { color: '#1f2fa8', width: 5.5, dense: 4, r: 1.003 })];
    const tag = () => { if (M.isoOn) tags = isoLabels(D[M.month], M.avoid); };
    if (dur) { const now = lines; now.forEach((l) => l.grow(dur)); stage.tween('isotag', dur, () => {}, { done: () => { if (lines === now) tag(); } }); } else tag();
  };
  M.show = (dur = 1.2) => { L[M.month].fade(.94, dur); shore.fade(.9, dur); if (!leg && bar) leg = legend(T_COLORS, T_EDGES, '气温（℃）'); };
  M.set = (m, dur = .9) => { if (m === M.month) return; L[M.month].fade(0, dur); M.month = m; L[m].fade(.94, dur * .7); draw(0); };
  M.iso = (v, dur = 0) => { M.isoOn = v; draw(dur); };
  if (iso) M.iso(true); M.at = (lat, lon) => at(D[M.month].raw, lat, lon);
  return M;
}

/** 气泡标记：尖端指着地点，气泡里写数值；可拖动 */
export function bubble({ lat, lon, color, text = '', drag = true, side = '', onMove }) {
  const { stage } = ctx, pin = stage.label({ text, cls: 'pinv ' + side, lat, lon, color, edge: -.02, r: 1.002 }); let off = null;
  const m = { pin, lat, lon, color, set: (t) => pin.set(t), put(la, lo) { m.lat = pin.lat = la; m.lon = pin.lon = lo; stage.touch(); if (onMove) onMove(m); } };
  if (drag) stage.grab({
    reach: 7, xy: () => (pin.visible ? { x: pin.xy.x, y: pin.xy.y - stage.size.rem * 3 } : null), start() { off = null; },
    move(x, y) { if (!off) off = { x: pin.xy.x - x, y: pin.xy.y - y }; const p = stage.pick(x + off.x, y + off.y); if (p) m.put(p.lat, p.lon); },
  });
  return m;
}
export const place = (m) => `${formatLat(m.lat, 0)}，${formatLon(m.lon, 0)} ${isLand(m.lat, m.lon) ? '陆地' : '海洋'}`;

// ---------- 年降水量 ----------
export const P_EDGES = [200, 500, 1000, 2000], P_COLORS = ['#f2dfa4', '#cfe3a6', '#86cbb4', '#3f94cf', '#2a4fa6'];
export async function loadRain() { if (D.rain) return; await loadLand(); const raw = toField(await loadGray(pYear), rainOf); D.rain = { raw, canvas: paint(smooth(raw, 720, 360, .8), P_EDGES, P_COLORS, { mask: D.mask, sea: '#16294a' }) }; }
/** 在地球上铺年降水量（只给陆地上色）。返回 { show(秒), at(纬度, 经度) } */
export function rainMap({ on = true, bar = true } = {}) {
  const { stage } = ctx, L = stage.layer(D.rain.canvas, { opacity: on ? .95 : 0, relief: .25 }), shore = coast({ color: '#dfe9f5', width: 2, opacity: on ? .7 : 0 }); let leg = null;
  const M = { at: (la, lo) => at(D.rain.raw, la, lo), show(dur = 1) { L.fade(.95, dur); shore.fade(.7, dur); if (bar && !leg) leg = legend(P_COLORS, P_EDGES, '年降水量（毫米）', 11); if (leg) leg.style.display = ''; }, hide(dur = 1) { L.fade(0, dur); shore.fade(0, dur); if (leg) leg.style.display = 'none'; } }; if (on) M.show(0); return M;
}
