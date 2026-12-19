// 云、沙尘用的一张“云团”贴图：开页时算一次，四种形状拼在一起。r：明暗，a：浓度。
import { THREE } from '../../shared/globe/stage.js';
const S = 128;
let tex = null;
export function puffTexture() {
  if (tex) return tex;
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, sm = (t) => t * t * (3 - 2 * t);
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
  const fbm = (x, y) => { let s = 0, a = .5; for (let i = 0; i < 5; i++) { s += a * n2(x, y); const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; a *= .5; } return s; };
  const D = (x, y, k) => { const r = Math.hypot(x, y), f = fbm(x * 2.1 + k * 17, y * 2.1 + k * 9), t = 1.02 - r - (f - .5) * -1.15; return Math.min(1, Math.max(0, (t - .16) / .62)); };
  const o = new Uint8Array(S * S * 4 * 4);
  for (let k = 0; k < 4; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + .5) / S * 2.2 - 1.1, y = (j + .5) / S * 2.2 - 1.1, a = D(x, y, k), b = D(x - .10, y + .14, k); // 光从左上来
    const edge = Math.min(1, Math.max(0, (1.06 - Math.max(Math.abs(x), Math.abs(y))) / .12)), p = (((k >> 1) * S + j) * S * 2 + (k & 1) * S + i) * 4;
    o[p] = o[p + 1] = o[p + 2] = Math.round(255 * Math.min(1, Math.max(0, .60 + (a - b) * 1.15 + y * .26))); o[p + 3] = Math.round(255 * sm(a) * edge);
  }
  tex = new THREE.DataTexture(o, S * 2, S * 2); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; return tex;
}
/** 固定的随机数，每次打开画面都一样 */
export const seeded = (z = 77) => () => ((z = z * 16807 % 2147483647) - 1) / 2147483646;
/** 一批朝向镜头的小方片；n × 4 个随机数放在属性 a 里。sort：按第 k 个分量从小到大（由远到近） */
export function quads(n, seed, { line = false, sort = -1 } = {}) {
  const R = seeded(seed), q = new THREE.InstancedBufferGeometry(), a = [];
  q.setAttribute('position', new THREE.Float32BufferAttribute(line ? [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0] : [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < n; i++) a.push([R(), R(), R(), R()]); if (sort >= 0) a.sort((x, y) => x[sort] - y[sort]);
  q.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(a.flat()), 4)); q.instanceCount = n; return q;
}
/** 一批细长的带子（气流）。position.x：沿长度 0–1，position.y：±1；属性 a：相位、两个位置、随机 */
export function ribbons(n, seed, seg = 14) {
  const R = seeded(seed), q = new THREE.InstancedBufferGeometry(), p = [], ix = [], a = new Float32Array(n * 4);
  for (let i = 0; i <= seg; i++) p.push(i / seg, -1, 0, i / seg, 1, 0); for (let i = 0; i < seg; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  for (let i = 0; i < n; i++) a.set([i / n + R() * .02, (i * .618) % 1, R(), R()], i * 4);
  q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); q.instanceCount = n; return q;
}
