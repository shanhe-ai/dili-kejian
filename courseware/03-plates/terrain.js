// 真实地形的小块立体图，高程取自 ETOPO 2022（assets/patches.bin，256 × 256 一块）。
import { THREE } from '../../shared/globe/stage.js';
import { D2R } from '../../shared/globe/geo.js';
import patchUrl from './assets/patches.bin';
import META from './assets/patches.json';
import { ctx, bytes } from './common.js';

const N = META.n, KEYS = Object.keys(META.list); let H = null, job = null;
export const loadPatches = () => (job = job || bytes(patchUrl).then((b) => { H = new Int16Array(b); }));
/** 一块地形。ex：垂直夸大倍数。返回 { at(纬度, 经度, 离地) } 供标注定位 */
export function terrain(key, { ex = 22 } = {}) {
  const { stage } = ctx, [s, n, w, e] = META.list[key].box, off = KEYS.indexOf(key) * N * N, km = (n - s) * 111.2, kw = (e - w) * 111.2 * Math.cos((s + n) / 2 * D2R), k = 1.9 / Math.max(kw, km * 1.25), sx = kw * k / 2, sz = km * k / 2, sy = k / 1000 * ex;
  const z = (i, j) => H[off + Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
  const pos = [], ht = [], nor = [], side = [], ix = [], dx = 2 * sx / (N - 1), dz = 2 * sz / (N - 1), base = Math.min(META.list[key].min, 0) * sy - .10;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { pos.push(-sx + dx * i, z(i, j) * sy, -sz + dz * j); ht.push(z(i, j)); const a = (z(i - 1, j) - z(i + 1, j)) * sy / (2 * dx), b = (z(i, j - 1) - z(i, j + 1)) * sy / (2 * dz), l = Math.hypot(a, 1, b); nor.push(a / l, 1 / l, b / l); side.push(0); }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; ix.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
  const wall = (f, nx, nz) => { const b = pos.length / 3; for (let t = 0; t < N; t++) { const [i, j] = f(t), x = -sx + dx * i, y = z(i, j) * sy, q = -sz + dz * j; pos.push(x, y, q, x, base, q); ht.push(z(i, j), z(i, j)); nor.push(nx, 0, nz, nx, 0, nz); side.push(1, 1); if (t) ix.push(b + t * 2 - 2, b + t * 2 - 1, b + t * 2, b + t * 2, b + t * 2 - 1, b + t * 2 + 1); } };
  wall((t) => [t, N - 1], 0, 1); wall((t) => [t, 0], 0, -1); wall((t) => [0, t], -1, 0); wall((t) => [N - 1, t], 1, 0);
  const g = new THREE.BufferGeometry(); for (const [k2, a, c] of [['position', pos, 3], ['normal', nor, 3], ['aH', ht, 1], ['aSide', side, 1]]) g.setAttribute(k2, new THREE.Float32BufferAttribute(a, c)); g.setIndex(ix);
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSy: { value: sy } },
    vertexShader: 'attribute float aH, aSide; varying float vH, vS, vY; varying vec3 vN; void main() { vH = aH; vS = aSide; vN = normal; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying float vH, vS, vY; varying vec3 vN; uniform float uSy;
vec3 ramp(float h) { // 分层设色，沿用地图册的习惯：蓝色是海，绿色低，黄褐色高
  if (h < 0.) { vec3 c = mix(vec3(.70, .88, .96), vec3(.40, .70, .90), smoothstep(0., 200., -h)); c = mix(c, vec3(.20, .48, .76), smoothstep(200., 3000., -h)); return mix(c, vec3(.06, .20, .46), smoothstep(3000., 7000., -h)); }
  vec3 c = mix(vec3(.45, .66, .38), vec3(.72, .78, .46), smoothstep(100., 500., h)); c = mix(c, vec3(.90, .80, .50), smoothstep(500., 1200., h)); c = mix(c, vec3(.82, .60, .36), smoothstep(1200., 2800., h)); c = mix(c, vec3(.64, .42, .28), smoothstep(2800., 4600., h)); return mix(c, vec3(.97, .97, 1.), smoothstep(5300., 6000., h)); }
void main() { float l = max(dot(normalize(vN), normalize(vec3(-.55, .62, -.50))), 0.); vec3 c;
  if (vS > .5) { float b = fract(vY / uSy / 1500.); c = mix(vec3(.50, .38, .30), vec3(.60, .47, .37), smoothstep(.45, .55, b)) * (abs(vN.z) > .5 ? 1. : .78); } else c = ramp(vH) * (.40 + .82 * l);
  gl_FragColor = vec4(c, 1.); }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; stage.globe.root.visible = false; stage.add(m);
  const own = { remove() { if (m.parent) m.parent.remove(m); g.dispose(); mat.dispose(); stage.touch(); } }; stage.own(own);
  return { mesh: m, ex, remove: own.remove, show(v) { m.visible = v; stage.touch(); }, at(la, lo, up = .04) { const i = Math.round((lo - w) / (e - w) * (N - 1)), j = Math.round((n - la) / (n - s) * (N - 1)); return new THREE.Vector3(-sx + 2 * sx * (lo - w) / (e - w), z(i, j) * sy + up, -sz + 2 * sz * (n - la) / (n - s)); } };
}
