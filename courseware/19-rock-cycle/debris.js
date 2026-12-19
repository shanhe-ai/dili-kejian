// 碎石和泥沙：在山顶生成，沿河道被搬运到海里，在海底堆积。场景 2 和场景 4 用。
import { ctx, clamp, lerp } from './common.js';
import { dots, rand, river } from './block.js';
const COL = [[.80, .52, .50], [.86, .80, .74], [.45, .40, .42], [.80, .64, .42], [.62, .52, .44]];
/** 每颗：p 0 在山坡上，1 到入海口，1–2 在海里散开落下。stay：多少留在山坡上 */
export function debris({ n = 420, seed = 11, size = 11 } = {}) {
  const r = rand(seed), D = dots(n, { order: 8 }), L = []; const { block } = ctx;
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .17; let x = -.17 + Math.cos(a) * d * .9, z = .16 + Math.sin(a) * d; L.push({ x, z, j: (r() - .5), k: r(), s: .6 + r() * .9, c: COL[(r() * COL.length) | 0], sx: .72 + r() * .56, sz: -.35 + r() * .9, w: r() }); }
  const pos = (q, p) => {
    if (p <= 0) return [q.x, block.height(q.x, q.z) + .006, q.z]; const [rx, , rz] = river(clamp((p - .12) / .88)), a = clamp(p / .14), x = lerp(q.x, rx + q.j * .010, a), z = lerp(q.z, rz + q.j * .022, a); if (p <= 1) return [x, block.height(x, z) + .005, z];
    const b = clamp(p - 1), e = 1 - (1 - b) * (1 - b), X = lerp(x, q.sx, e), Z1 = lerp(z, q.sz, e), g = block.height(X, Z1) + .005; return [X, Math.max(g, lerp(-.006, g, clamp(b * 1.6 - .3))), Z1]; };
  return { list: L, n,
    /** f(i, q) 返回 [p, 显示程度, 大小倍数] */
    draw(f) { for (let i = 0; i < n; i++) { const q = L[i], [p, a, m = 1] = f(i, q); if (a <= 0) { D.off(i); continue; } const P = pos(q, p); D.put(i, P[0], P[1], P[2], q.c, size * q.s * m * lerp(1, .55, clamp(p)), a, 0); } D.flush(); },
    show(v) { D.mesh.visible = v; } };
}
