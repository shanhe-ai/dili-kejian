// 世界海陆地形（0.2° 一格）。图的左边缘是 30°W，太平洋在中间。
import { loadField } from '../../shared/terrain/field.js';
import { ATLAS, tintCanvas } from '../../shared/terrain/tint.js';
import meta from './assets/meta.json';
import url from './assets/world.png';
import lakes from './assets/lakes.json';
import { classify, paintData, reading } from './inland.js';
export const WORLD = { field: null, paint: null, kind: null, left: -30 }; // paint 只用来着色；kind 标出内陆低地和湖泊
let job = null, canvas = null, href = '';
export const loadWorld = () => job || (job = loadField(url, { ...meta.world, width: 40e6, height: 20e6 }).then((f) => { // 原图从 180°W 开始，转到从 30°W 开始
  const d = new Float32Array(f.data.length), s = Math.round((WORLD.left + 180) / 360 * f.w); for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) d[j * f.w + i] = f.data[j * f.w + (i + s) % f.w]; f.data = d; WORLD.field = f; WORLD.kind = classify(f, WORLD.left, lakes.runs); WORLD.paint = Object.assign(Object.create(Object.getPrototypeOf(f)), f, { data: paintData(d, WORLD.kind) });
}));
export const worldCanvas = () => canvas || (canvas = tintCanvas(WORLD.paint, { bands: ATLAS, w: 1800, relief: 34, strength: .42 }));
export const worldHref = () => href || (href = worldCanvas().toDataURL('image/jpeg', .9));
/** 点到的地方：{ kind: 'sea' 海、'land' 陆地、'low' 低于海平面的陆地、'lake' 湖泊, e 海拔 } */
export const readAt = (u, v) => reading(WORLD.field, WORLD.kind, u, v, WORLD.field.at(u * 40e6, v * 20e6));
/** 经纬度 → 图上 0–1 */
export const at = (lat, lon) => [(((lon - WORLD.left) % 360) + 360) % 360 / 360, (90 - lat) / 180];
