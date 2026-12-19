// 河谷演变的“影片”：场景 2 和场景 6 共用，只读取一次。
import { ctx, lerp } from './common.js';
import { Film, carve } from './film.js';
import { N, smooth } from './core.js';
import META from './assets/valley.json'; import PNG from './assets/valley.png';

let film = null, job = null; export const V = { t: -1, z: 0, line: null };
export const loadValley = () => job || (job = Film.load(PNG, META).then((f) => { film = f; }));
/** 某一时刻的地面高度（复制一份） */
export const filmAt = (t) => { film.at(t); const h = film.h.slice(); V.t = -1; return h; };
/** 把河谷拨到 t（0–1）。flood：水位再涨多少；more(L)：画出来以前再改一改 */
export function setValley(t, { flood = 0, more } = {}) {
  if (t === V.t && !flood && !more) return V; const { L } = ctx, r = film.at(t); L.clear(); L.h.set(film.h); L.fresh.set(film.fresh);
  carve(L, r.line, { w: META.w, level: r.z, depth: .02, flow: lerp(1.5, .8, t), soft: 1.2, reach: 1.6, sand: lerp(.35, .9, smooth(.2, .6, t)) });
  for (let k = 0; k < N; k++) { const low = L.h[k] - r.z; L.base[k] = t > .3 && low < .03 ? Math.min(L.h[k] - .002, r.z - .026) : L.h[k] - .004; if (low > .006) L.fresh[k] *= 1 - .75 * smooth(.006, .02, low); if (flood > 0 && low < flood) { L.water[k] = r.z + flood; if (!L.fx[k]) L.fx[k] = .35; } }
  if (more) more(L, r); ctx.block.set(L); V.t = flood || more ? -1 : t; V.z = r.z; V.line = r.line; return V;
}
