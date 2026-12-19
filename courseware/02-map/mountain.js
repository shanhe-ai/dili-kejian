// 主地形（场景 4、5、6 共用）：高程、影像、三维视图、等高线平面图。
import { createTerrainView } from '../../shared/terrain/view.js';
import { loadField } from '../../shared/terrain/field.js';
import { contourSvg, scaleBar, CONTOUR } from '../../shared/terrain/map.js';
import { ctx } from './common.js';
import { SIZE, STEP, PEAKS } from './sites.js';
import meta from './assets/meta.json';
import demUrl from './assets/mountain.png';
import imgUrl from './assets/mountain.jpg';

/** 这块地形的分层设色，每 200 米一种颜色 */
export const LAYERS = { levels: [1600, 1800, 2000, 2200, 2400, 2600], colors: ['#86bf74', '#b9d98a', '#f0eba6', '#ecd088', '#dfae69', '#c98a55', '#a5653f'] };
export const M = { view: null, field: null, image: null, maps: new Map() };
let job = null;
/** 准备三维视图和主地形。多个场景都会调用，只做一次 */
export const prepareMountain = () => job || (job = (async () => {
  M.field = await loadField(demUrl, { ...meta.mountain, width: SIZE });
  M.view = createTerrainView(ctx.shell); M.image = await M.view.loadImage(imgUrl);
  ctx.views.add(M.view); ctx.cleaners.add(() => M.view.clear());
})());
/** 进入用到三维地形的场景 */
export function enterMountain(o = {}) {
  const v = M.view; v.setInset(); v.setField(M.field, { exag: 1, base: 1400, floor: 1240, bands: LAYERS, ...o }); v.setImage(M.image); Object.assign(v.rig, { az: -28, el: 34, fit: .9, offX: 0, offY: 0, tx: 0, ty: 0, tz: 0 }); v.show(true);
}
export const leaveMountain = () => M.view.show(false);
/** 三维外观的几种组合 */
export const LOOK = {
  photo: { image: 1, tint: 0, line: 0, water: 0, exag: 1, dim: 1, over: 0, mark: 0, lineMin: 0, lineMax: 9000, base: 1400, floor: 1240 },
  tint: { image: 0, tint: 1, line: .9, water: 0, exag: 1, dim: 1, over: 0, mark: 0, lineMin: 0, lineMax: 9000, base: 1400, floor: 1240 },
};
export const lineColor = (c) => M.view.uniforms.uLineCol.value.setStyle(c, M.view.THREE.LinearSRGBColorSpace);

/** 主地形的等高线图层（1000 × 1000），算一次存起来 */
export function contours(key = 'base', o = {}) { if (!M.maps.has(key)) M.maps.set(key, contourSvg(M.field, { size: 1000, step: STEP, bold: 500, font: 33, gap: 130, ...o }).svg); return M.maps.get(key); }
export const K = 1000 / SIZE; // 米 → 图上坐标
export const peakMarks = (list = PEAKS.slice(0, 3), { font = 36, halo = '#fbfaf4' } = {}) => list.map((p) => `<path d="M${p.x * K - 11} ${p.y * K + 9}h22l-11-20z" fill="#1c2b40" stroke="${halo}" stroke-width="3" paint-order="stroke"/><text x="${p.x * K + 16}" y="${p.y * K + 2}" font-size="${font}" font-weight="700" fill="#1c2b40" stroke="${halo}" stroke-width="8" paint-order="stroke" dominant-baseline="central">${p.h}</text>`).join('');

/** 课本式平面图：左边是等高线图，右边写字。extra 画在图上（1000 坐标），side 是右边的内容（从 x=0 起，宽 330） */
export function sheet(title, { extra = '', side = '', back = '', peaks = true } = {}) {
  return `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg"><g transform="translate(34 34) scale(.844)"><rect width="1000" height="1000" fill="#fbfaf4"/><svg width="1000" height="1000" viewBox="0 0 1000 1000">${back}${contours()}${extra}${peaks ? peakMarks() : ''}</svg><rect width="1000" height="1000" fill="none" stroke="#1c2b40" stroke-width="4"/></g>
<g transform="translate(908 34)" font-family="inherit"><text y="34" font-size="36" font-weight="700" fill="#1c2b40">${title}</text>${side}</g>
<g transform="translate(908 800) scale(.844)">${scaleBar(M.field, { x: 4, y: 60, font: 36 })}</g><text x="908" y="878" font-size="28" fill="#56677f">等高距 ${STEP} 米</text></svg>`;
}
export const sideText = (lines, y0 = 96) => { let y = y0; return lines.map((l) => { const [t, o = {}] = Array.isArray(l) ? l : [l]; const s = `<text y="${y}" font-size="${o.size || 30}" font-weight="${o.w || 400}" fill="${o.c || '#1c2b40'}">${t}</text>`; y += o.gap || 44; return s; }).join(''); };
export { CONTOUR };
