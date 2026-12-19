// 生成场景 2–5 共用的地形：左边是平地（火山另外加），中间是山地，右边是海。
// 用 sim.js 的侵蚀模型算出来，不是手绘。输出 assets/world.bin（高度）和 world.json（尺寸、主河道）。
// 用法：node courseware/19-rock-cycle/tools/terrain.mjs
import { writeFileSync } from 'node:fs'; import { Land, BOX, smooth, lerp, fbm, noise } from '../sim.js';
const nx = 300, nz = 134, bell = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
const uplift = (x, z) => bell(x - .05 * Math.sin(z * 3 + 1), -.20, .24) * (.80 + .35 * noise(z * 2.4 + 1, x * 2 + 8)) * smooth(-.70, -.40, x) * (1 - smooth(.22, .44, x));
const coast = (z) => .46 + .05 * Math.sin(z * 4.2 + .6) + .05 * (noise(z * 6 + 3, 2) - .5);
const start = (x, z) => { const c = coast(z); return (x < c ? lerp(.085, .008, smooth(-.9, c, x)) : lerp(.008, -.215, smooth(c, c + .52, x))) + .016 * (fbm(x * 6 + 3, z * 6 + 9) - .5); };
const L = new Land({ nx, nz, uplift, start }); const floor = L.h.slice();
for (let i = 0; i < 420; i++) { L.step(.05, .8, .75); for (let k = 0; k < L.n; k++) if (floor[k] < .004) L.h[k] = Math.min(L.h[k], floor[k] + .004); } // 海底保持原来的深度，河口不往外伸
const r = L.range(); console.log('最高', r.hi.toFixed(3), '最低', r.lo.toFixed(3));
L.route(); L.area.fill(1); for (let k = L.n - 1; k >= 0; k--) { const i = L.order[k], q = L.rcv[i]; if (q !== i) L.area[q] += L.area[i]; }
// 主河道：入海口里汇水最多的一条（靠近正面的），再往上游一直走到山脊
let m = -1; for (let i = 0; i < L.n; i++) { const x = L.x(i % nx), z = L.z((i / nx) | 0), q = L.rcv[i]; if (z > -.1 && z < .42 && x > .2 && L.h[i] > 0 && L.h[q] <= 0 && (m < 0 || L.area[i] > L.area[m])) m = i; }
const up = new Map(); for (let i = 0; i < L.n; i++) { const q = L.rcv[i]; if (q !== i) { if (!up.has(q)) up.set(q, []); up.get(q).push(i); } }
const path = [m]; for (let i = m; up.has(i);) { i = up.get(i).reduce((a, b) => (L.area[a] >= L.area[b] ? a : b)); path.push(i); } path.reverse();
let P = path.map((i) => [L.x(i % nx), L.z((i / nx) | 0)]); for (let s = 0; s < 4; s++) P = P.map((p, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * p[1] + P[i + 1][1]) / 4] : p));
const river = P.filter((_, i) => i % 4 === 0 || i === P.length - 1).map((p) => p.map((v) => +v.toFixed(4)));
const LO = -.5, HI = .9, out = new Uint16Array(L.n * 2); for (let i = 0; i < L.n; i++) { out[i] = Math.round((L.h[i] - LO) / (HI - LO) * 65535); out[L.n + i] = Math.round(Math.min(1, Math.log2(L.area[i]) / 14) * 65535); }
const dir = new URL('../assets/', import.meta.url); writeFileSync(new URL('world.bin', dir), Buffer.from(out.buffer)); writeFileSync(new URL('world.json', dir), JSON.stringify({ nx, nz, lo: LO, hi: HI, river }));
const at = (x, z) => L.height(x, z).toFixed(3); console.log('河道', river.length, '点，从', river[0], at(...river[0]), '到', river[river.length - 1], at(...river[river.length - 1]));
console.log('正面剖面', [...Array(19)].map((_, i) => at(-1.35 + i * .15, BOX.z)).join(' '));
