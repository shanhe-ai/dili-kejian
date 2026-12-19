// 《极地》各场景共用：素材读取、贴在地球上的极地影像、课本式极地图、小部件。
import { THREE } from '../../shared/globe/stage.js';
import { earthVert } from '../../shared/globe/shaders.js';
import { llToVec, D2R } from '../../shared/globe/geo.js';
import { h } from '../../shared/shell/ui.js';
import { text, line, INK, RED } from '../../shared/globe/diagram.js';
import { project, EDGE } from './calc.js';

export const ctx = {}; // { shell, stage }，index.js 里填

const image = (url) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('素材读取失败')); i.src = url; });
/** 图片读成数组。ch：1 只取红色通道，4 取全部 */
export async function pixels(url, w, hh, ch = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(await image(url), 0, 0);
  const d = g.getImageData(0, 0, w, hh).data; if (ch === 4) return d; const o = new Uint8Array(w * hh); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return o;
}
const texJobs = new Map();
export function texture(url, { mip = true } = {}) {
  if (!texJobs.has(url)) texJobs.set(url, new THREE.TextureLoader().loadAsync(url).then((t) => { t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mip ? 8 : 1; ctx.stage.renderer.initTexture(t); return t; }));
  return texJobs.get(url);
}

// ---------- 贴在地球上的极地影像 ----------
const CAP_HEAD = /* glsl */`precision highp float; varying vec2 vLL; varying vec3 vGeoN, vWorld, vWN; uniform float uUnfold, uLight, uAlpha, uS, uGrid; uniform vec3 uSun; uniform sampler2D uTop, uLand;
vec2 polar() { float r = (90. - uS * degrees(vLL.y)) / ${EDGE.toFixed(1)}; return vec2(r * sin(vLL.x), -uS * r * cos(vLL.x)); } // uS：北极 +1，南极 −1
vec3 ball(vec3 day) { float f = max(dot(normalize(vWN), normalize(cameraPosition - vWorld)), 0.), s = dot(normalize(vGeoN), uSun), d = smoothstep(-.02, .05, s);
  vec3 lit = day * (.36 + .86 * pow(max(s, 0.), .5)) * mix(vec3(1.10, .90, .74), vec3(1.), smoothstep(0., .2, s)), night = day * vec3(.10, .14, .24);
  return mix(day * (.62 + .42 * pow(f, .55)), mix(night, lit, d), uLight) + vec3(.28, .52, 1.) * pow(1. - f, 3.2) * mix(.55, d * .8 + .04, uLight); }
vec3 net(vec3 c, vec2 p) { float L = length(p), px = max(length(fwidth(p)) * .7, 1e-5); float g = max(1. - smoothstep(.6, 1.7, abs(fract(L * 3. - .5) - .5) / 3. / px), (1. - smoothstep(.6, 1.7, L * abs(sin(6. * vLL.x)) / 6. / px)) * smoothstep(0., .05, L)); return mix(c, vec3(.16, .30, .46), g * uGrid); }
`;
/** 极点周围换成更清楚的影像。body：改写颜色 c（vec3），可用 p（极地图坐标）、uv */
export function cap(south, top, land, { body = '', head = '', uniforms = {}, grid = 0 } = {}) {
  const { stage } = ctx, g = stage.globe, n = 48, m = 180, pos = [], geo = [], ix = [], s = south ? -1 : 1;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const la = s * (90 - EDGE * j / n), lo = -180 + 360 * i / m; pos.push(...llToVec(la, lo, 1.0015)); geo.push(lo * D2R, la * D2R); if (j < n && i < m) { const a = j * (m + 1) + i, b = a + m + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('aGeo', new THREE.Float32BufferAttribute(geo, 2)); G.setAttribute('aHemi', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); G.setIndex(ix);
  const u = { ...g.u, uTop: { value: top }, uLand: { value: land }, uS: { value: s }, uAlpha: { value: 1 }, uGrid: { value: grid }, ...uniforms };
  const M = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: u, vertexShader: earthVert.replace('z = 1.0 - (2.0', 'z = 1.0015 - (2.0'), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, // 不比深度，免得和球面互相穿插；背面在着色器里丢掉
   
    fragmentShader: `${CAP_HEAD}${head}void main() { if (dot(normalize(vWN), normalize(cameraPosition - vWorld)) < .01) discard; vec2 p = polar(), uv = p * .5 + .5; vec3 c = texture2D(uTop, uv).rgb; ${body} gl_FragColor = vec4(net(ball(c), p), uAlpha * (1. - smoothstep(.86, .985, length(p)))); }` }));
  M.frustumCulled = false; M.renderOrder = 1; stage.add(M, g.root); stage.own({ remove() { G.dispose(); M.material.dispose(); } });
  return { mesh: M, u };
}

// ---------- 课本式极地图（平面图） ----------
const papers = {};
/** 把海陆分界涂成图纸的颜色，供平面图使用。进入场景前先调用一次 */
export async function preparePaper(k, landUrl) {
  if (papers[k]) return; const N = 1024, a = await pixels(landUrl, N, N), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), sea = [207, 230, 244], land = k === 's' ? [255, 255, 255] : [240, 229, 200], ink = [70, 104, 140];
  for (let i = 0; i < N * N; i++) { const v = (a[i] - 128) / 12, t = Math.min(1, Math.max(0, v + .5)), e = Math.max(0, 1 - Math.abs(v) / 1.7) * .8; for (let j = 0; j < 3; j++) im.data[i * 4 + j] = (sea[j] + (land[j] - sea[j]) * t) * (1 - e) + ink[j] * e; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); papers[k] = c.toDataURL('image/png');
}
/** 极地图：返回 { svg, at(纬度, 经度) } */
export function paperMap(k, cx, cy, R, { names = true, spin = true, step = 30, size = 28 } = {}) {
  const south = k === 's', at = (la, lo) => { const [x, y] = project(la, lo, south); return [cx + x * R, cy - y * R]; }, id = `pm${k}${Math.round(cx)}`; let s = `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath><image href="${papers[k]}" x="${cx - R}" y="${cy - R}" width="${R * 2}" height="${R * 2}" clip-path="url(#${id})"/>`;
  for (const r of [10, 20]) s += `<circle cx="${cx}" cy="${cy}" r="${R * r / 30}" fill="none" stroke="#6b8299" stroke-width="1.8"/>`;
  for (let l = 0; l < 360; l += step) { const a = at(south ? -88.5 : 88.5, l), b = at(60, l); s += line(a[0], a[1], b[0], b[1], '#6b8299', 1.8); }
  s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="${R * 23.5 / 30}" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="14 9"/><circle cx="${cx}" cy="${cy}" r="8" fill="${RED}"/>`;
  if (names) for (const [l, t] of [[0, '0°'], [90, '90°E'], [180, '180°'], [-90, '90°W']]) { const [x, y] = project(60, l, south), d = R + (Math.abs(x) > .5 ? 46 : 30); s += text(cx + x * d, cy - y * d, t, { size }); }
  if (spin) { // 自转方向：北极逆时针，南极顺时针
    const q = (a) => [cx + (R + 16) * Math.cos(a * D2R), cy - (R + 16) * Math.sin(a * D2R)], [a0, a1] = south ? [150, 120] : [120, 150], A = q(a0), B = q(a1), an = Math.atan2(B[1] - q(a1 - (south ? -3 : 3))[1], B[0] - q(a1 - (south ? -3 : 3))[0]), w = (t, r) => [B[0] + Math.cos(an + t) * r, B[1] + Math.sin(an + t) * r].map((v) => v.toFixed(1)).join(' ');
    s += `<path d="M${A.map((v) => v.toFixed(1)).join(' ')}A${R + 16} ${R + 16} 0 0 ${south ? 1 : 0} ${B.map((v) => v.toFixed(1)).join(' ')}" fill="none" stroke="${RED}" stroke-width="5"/><path d="M${w(0, 16)}L${w(2.3, 16)}L${w(-2.3, 16)}Z" fill="${RED}"/>`;
  }
  return { svg: s, at };
}

// ---------- 小部件 ----------
/** 右侧射来的平行太阳光，做法与《地球》相同 */
export function sunRays(dir) {
  const { stage } = ctx, g = h('div.rays', { html: '<svg viewBox="-900 -900 1800 1800"><g><g class="beam"></g></g></svg>' }), root = g.querySelector('g'), beam = g.querySelector('.beam');
  stage.overlay(g); stage.rig.wide = 1.35;
  const tag = stage.label({ text: '太阳光', cls: 'strong', color: '#ffd978', at: (v) => { const e = stage.camera.matrixWorld.elements; v.set(...dir()).multiplyScalar(1.5); v.x += e[4] * 1.02; v.y += e[5] * 1.02; v.z += e[6] * 1.02; } });
  g.fade = (on) => { g.style.opacity = on ? 1 : 0; tag.show(on); };
  stage.onFrame(() => {
    const p = stage.project(new THREE.Vector3()), R = stage.rig.globePx(), box = ctx.shell.stageUi.getBoundingClientRect();
    g.style.transform = `translate3d(${p.x - box.left - 900}px,${p.y - 900}px,0)`; root.setAttribute('transform', `rotate(${(-stage.screenAngle(dir())).toFixed(2)})`);
    const k = Math.round(R); if (beam.k === k) return; beam.k = k; const a = R * 1.76, b = R * 1.16, u = stage.size.rem / 10;
    beam.innerHTML = [-.74, -.37, 0, .37, .74].map((y) => { const Y = y * R, e = Math.max(b, Math.sqrt(Math.max(0, R * R - Y * Y)) + R * .14); return `<path d="M${a} ${Y}H${e + 14 * u}" stroke="#ffc846" stroke-width="${6 * u}" stroke-linecap="round"/><path d="M${e} ${Y}l${26 * u} ${-13 * u}v${26 * u}z" fill="#ffc846"/>`; }).join('');
  });
  return g;
}
/** 演示区有图表时，讲解栏的渐暗背景不盖到图上。离开这一步自动还原 */
export function panelOn() { const a = ctx.shell.app.classList; a.add('panel-on'); ctx.stage.own({ remove: () => a.remove('panel-on') }); }
export const note = (t) => ctx.stage.overlay(h('div.stage-note', { html: t }));
export const fullDir = (s) => (s.length === 1 ? '正' + s : s);
