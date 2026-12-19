// 立体剖面正面 (x, y) 处是什么岩石。和 glsl.js 里 world() 的判断一致，点剖面和给标本定位时用。
import { smooth } from './sim.js';
const Z = .6, bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), S = Math.sin;
export const yMet = (x) => -.35 - .09 * smooth(.3, .85, x) + .05 * bell(x, -.2, .4) + .016 * S(x * 7 + Z * 2) + .009 * S(x * 17 + 1);
export const yMag = (x) => -.615 + .05 * bell(x, -.92, .34) + .04 * bell(x, -.2, .3) + .014 * S(x * 6 + Z * 3 + 1) + .007 * S(x * 19);
const pluton = (x, y) => Math.max(Math.abs(x + .21 - .04 * S(Z * 4)) - (.055 + .20 * (1 - smooth(-.34, .50, y)) + .014 * S(y * 23 + Z * 5) + .010 * S(y * 51)), -.40 + 1.1 * (x + .21) ** 2 - y);
const chamber = (x, y) => (Math.hypot((x + .92) / .205, (y + .385) / .105) - 1 - .06 * S(x * 23) - .04 * S(y * 41 + x * 13)) * .11;
const pipe = (x, y) => Math.max(Math.abs(x + .92 - .012 * S(y * 15)) - .013 - .010 * smooth(.1, -.3, y), -.36 - y);
/** h 地面高度，g 火山堆起来以前的地面高度。返回 0 岩浆 1 岩浆岩 2 沉积岩 3 变质岩；在地面以上返回 −1 */
export function kindAt(x, y, h, g) {
  if (y > h) return -1; if (pipe(x, y) < 0) return 0; if (h - g > .004 && y > g) return 1; if (chamber(x, y) < 0 || y < yMag(x)) return 0; const p = pluton(x, y); if (p < 0) return 1;
  return y < yMet(x) || Math.min(p, chamber(x, y)) < .030 + .010 * S(y * 31 + x * 17) ? 3 : 2;
}
const fold = (x) => .40 * bell(x, -.2, .34) - .20 * smooth(.36, 1.02, x) + .012 * S(x * 9 + Z * 3);
/** 沉积岩层的种类：0 砂岩 1 页岩 2 石灰岩 3 砾岩。y0：这一层的中线 */
export function bedAt(x, y) { const F = fold(x), b = (y - F) / .066, i = Math.floor(b); return { t: (((i + 40) % 4) + 4) % 4, y0: F + (i + .5) * .066 }; }
/** 第 i 层沉积岩（从 0 往下数是负数）的中线在 x 处的高度 */
export const bedY = (x, i) => fold(x) + (i + .5) * .066;
/** 在 x 处，从地面往下找某一种沉积岩层的中线 */
export function findBed(x, t, h) { for (let y = h - .05; y > yMet(x) + .03; y -= .01) { const b = bedAt(x, y); if (b.t === t && b.y0 < h - .04 && b.y0 > yMet(x) + .02) return b.y0; } return null; }
