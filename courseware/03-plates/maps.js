// 海岸线和编号贴图，以及点选用的分区，几个场景共用，只读取一次。
import coastUrl from './assets/coast.png';
import idsUrl from './assets/ids.png';
import zoneUrl from './assets/zone.png';
import { texture, pixels } from './common.js';
export const tex = {}; // { coast, ids }
let job = null, zone = null, plate = null;
export const loadMaps = () => (job = job || Promise.all([texture(coastUrl), texture(idsUrl, { nearest: true })]).then(([coast, ids]) => { tex.coast = coast; tex.ids = ids; }));
const W = 4096, H = 2048;
let job2 = null, job3 = null;
export const loadZone = () => (job2 = job2 || pixels(zoneUrl, W, H).then((a) => { zone = a; }));
export const loadPlate = () => (job3 = job3 || pixels(idsUrl, W, H, 1).then((a) => { plate = a; }));
const cell = (lat, lon) => Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 180 * H))) * W + ((Math.floor((lon + 180) / 360 * W) % W) + W) % W;
export const CASPIAN = 12;
/** 某地属于哪里（约 10 千米一格）：1–7 大洲，8 太平洋，9 大西洋，10 印度洋，11 北冰洋，12 里海 */
export const zoneAt = (lat, lon) => zone[cell(lat, lon)];
/** 某地属于六大板块中的哪一个（1–6） */
export const plateAt = (lat, lon) => plate[cell(lat, lon)];
/** 算不算陆地。里海是陆地上的湖，不算海洋 */
export const isLand = (lat, lon) => { const z = zoneAt(lat, lon); return z < 8 || z === CASPIAN; };
