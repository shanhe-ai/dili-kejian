// 《海陆与板块》各场景共用：地名、贴在地球表面的自定义图层、素材读取。
import { THREE } from '../../shared/globe/stage.js';
import { earthVert } from '../../shared/globe/shaders.js';
import { h, button } from '../../shared/shell/ui.js';

export const ctx = {}; // { shell, stage }，index.js 里填

export const CONTINENTS = [['亚洲', 47, 92], ['欧洲', 52, 22], ['非洲', 8, 20], ['北美洲', 46, -102], ['南美洲', -12, -58], ['大洋洲', -25, 134], ['南极洲', -82, 60]];
export const OCEANS = [['太平洋', 6, -146], ['大西洋', 24, -50], ['印度洋', -22, 78], ['北冰洋', 82, 150]];
/** 七大洲的编号与 assets/ids.png 一致；area：万平方千米，由 Natural Earth 陆地轮廓按球面面积算出后取整 */
export const CONT = [null,
  { name: '亚洲', c: '#e8b23e', lat: 47, lon: 92 }, { name: '欧洲', c: '#6fb7ee', lat: 52, lon: 22 }, { name: '非洲', c: '#ee7f4c', lat: 8, lon: 20 },
  { name: '北美洲', c: '#74c276', lat: 46, lon: -102 }, { name: '南美洲', c: '#c58ae0', lat: -12, lon: -58 }, { name: '大洋洲', c: '#f2727c', lat: -25, lon: 134 }, { name: '南极洲', c: '#dfe6f2', lat: -82, lon: 60 }];
/** 课本的六大板块，编号与 assets/ids.png 一致 */
export const PLATE = [null,
  { name: '亚欧板块', c: '#e8b23e', lat: 52, lon: 80 }, { name: '非洲板块', c: '#6fb7ee', lat: 4, lon: 14 }, { name: '美洲板块', c: '#ee7f4c', lat: 18, lon: -62 },
  { name: '太平洋板块', c: '#58b56a', lat: 8, lon: -160 }, { name: '印度洋板块', c: '#b97ad0', lat: -22, lon: 98 }, { name: '南极洲板块', c: '#e0606e', lat: -66, lon: 110 }];

export function regionLabels({ cont = true, sea = true, shown = true } = {}) {
  const { stage } = ctx;
  return [...(cont ? CONTINENTS.map((c) => [c, 'region']) : []), ...(sea ? OCEANS.map((c) => [c, 'sea']) : [])]
    .map(([[text, lat, lon], cls]) => stage.label({ text, lat, lon, cls, place: true, edge: .3, shown }));
}

const image = (url) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('素材读取失败')); i.src = url; });
/** 把图的一个通道（默认红）读成数组，w × h */
export async function pixels(url, w, h_, ch = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = h_; const g = c.getContext('2d'); g.drawImage(await image(url), 0, 0, w, h_);
  const d = g.getImageData(0, 0, w, h_).data, o = new Uint8Array(w * h_); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + ch]; return o;
}
export async function texture(url, { nearest = false, mip = !nearest } = {}) {
  const t = await new THREE.TextureLoader().loadAsync(url); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = mip;
  t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = nearest ? THREE.NearestFilter : mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = nearest ? 1 : 8;
  ctx.stage.renderer.initTexture(t); return t;
}
export async function bytes(url) { // data: 网址 → ArrayBuffer，不用 fetch（file:// 下更稳）
  const b = atob(url.slice(url.indexOf(',') + 1)), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o.buffer;
}

export const SKIN_HEAD = /* glsl */`
precision highp float;
varying vec2 vLL; varying vec3 vGeoN, vWorld, vWN;
uniform float uUnfold, uAlpha; uniform sampler2D uCoast;
const float PI = 3.14159265;
vec2 geoUv() { return vec2(vLL.x / (2. * PI) + .5, vLL.y / PI + .5); }
float facing() { return max(dot(normalize(vWN), normalize(cameraPosition - vWorld)), 0.); }
// 与引擎的地球同样的明暗和蓝色边缘
vec3 ball(vec3 c) { float f = facing(), k = 1. - uUnfold; return c * mix(1., .62 + .42 * pow(f, .55), k) + vec3(.28, .52, 1.) * pow(1. - f, 3.2) * k * .55; }
// 经度 180° 处 uv 不连续，导数要绕开接缝
vec4 tex(sampler2D t, vec2 uv) { vec2 a = dFdx(uv), b = dFdy(uv); a.x -= floor(a.x + .5); b.x -= floor(b.x + .5); return textureGrad(t, uv, a, b); }
float land(vec2 uv) { float v = tex(uCoast, uv).r - .502, w = max(fwidth(v), 1e-4); return clamp(v / w + .5, 0., 1.); }
`;
/** 贴在地球表面的自定义图层：跟着地球展开。frag 里用 geoUv()、ball()、land() */
export function skin(frag, uniforms = {}, { order = 1, alpha = 1 } = {}) {
  const { stage } = ctx, g = stage.globe, u = { ...g.u, uAlpha: { value: alpha }, ...uniforms };
  const m = new THREE.Mesh(g.mesh.geometry, new THREE.ShaderMaterial({ uniforms: u, vertexShader: earthVert, fragmentShader: SKIN_HEAD + frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  m.frustumCulled = false; m.renderOrder = order; stage.add(m, g.root); stage.onFrame(() => { m.geometry = g.mesh.geometry; });
  stage.own({ remove: () => m.material.dispose() });
  const o = { mesh: m, u, fade(v, dur = .8) { const a = u.uAlpha.value; stage.tween(null, dur, (t) => { u.uAlpha.value = a + (v - a) * t; m.visible = u.uAlpha.value > .002; }); return o; } };
  return o;
}
const PAINT = /* glsl */`
uniform sampler2D uIds; uniform vec3 uPal[8]; uniform float uOn[8]; uniform int uCh; uniform float uLandOnly, uSeaK;
vec4 one(vec2 p) { vec3 v = texture2D(uIds, p).rgb; int i = int((uCh == 0 ? v.r : v.g) * 255. + .5); return vec4(uPal[i], 1.) * uOn[i]; }
void main() {
  vec2 uv = geoUv(), S = vec2(4096., 2048.), p = uv * S - .5, f = fract(p), b = (floor(p) + .5) / S, e = 1. / S;
  f = smoothstep(.15, .85, f); // 相邻四格自己混合，边缘不出锯齿
  vec4 c = mix(mix(one(b), one(b + vec2(e.x, 0.)), f.x), mix(one(b + vec2(0., e.y)), one(b + e), f.x), f.y);
  float l = land(uv), a = c.a * uAlpha * mix(uSeaK, 1., l) * mix(1., l, uLandOnly);
  if (a < .003) discard;
  gl_FragColor = vec4(ball(c.rgb / max(c.a, 1e-3)), a);
}`;
/** 按编号给大洲（ch 0）或板块（ch 1）上色。on：每个编号是否显示 */
export function paint(tex, ch, list, { alpha = .8, landOnly = false, sea = 1 } = {}) {
  const { stage } = ctx, on = Array(8).fill(1); on[0] = 0;
  const s = skin(PAINT, { uCoast: { value: tex.coast }, uIds: { value: tex.ids }, uCh: { value: ch }, uPal: { value: Array.from({ length: 8 }, (_, i) => stage.color(list[i] ? list[i].c : '#000000')) }, uOn: { value: on }, uLandOnly: { value: landOnly ? 1 : 0 }, uSeaK: { value: sea } }, { alpha });
  /** 只突出某几个，null 是全部；rest 是其余的浓度 */
  s.only = (ids, rest = .18, dur = .4) => { const a = on.slice(); stage.tween('paint', dur, (t) => { for (let i = 1; i < 8; i++) on[i] = a[i] + ((!ids || ids.includes(i) ? 1 : rest) - a[i]) * t; }); };
  return s;
}
/** 移动镜头；展开成平面图时不动，免得把图转歪 */
export const cam = (v, dur) => { if (!ctx.stage.unfolded) ctx.stage.view(v, dur); };
/** 画面右下角的说明文字 */
export const note = (text) => ctx.stage.overlay(h('div.stage-note', { html: text }));
export const pct = (v, d = 0) => `${(v * 100).toFixed(d)}%`;
/** 随机的球面均匀点 */
export const randomLl = () => ({ lat: Math.asin(Math.random() * 2 - 1) * 180 / Math.PI, lon: Math.random() * 360 - 180 });

const linear = (t) => t;
/** “播放 / 暂停”按钮。step(p) 画出 0–1 的某一刻；at() 返回现在的进度，到头以后再按从头播 */
export function player(key, dur, step, at = () => 0) {
  const { stage } = ctx; let on = false;
  const el = button('播放', () => (on ? el.stop() : el.start()), { kind: 'primary', icon: 'play' });
  Object.defineProperty(el, 'playing', { get: () => on });
  el.start = (delay = 0) => { const p = at(), a = p > .995 ? 0 : p; on = true; el.set('暂停', 'pause'); stage.tween(key, dur * (1 - a), (t) => step(a + (1 - a) * t), { easing: linear, delay, done: () => { on = false; el.set('播放', 'play'); } }); };
  el.stop = () => { if (!on) return; on = false; stage.tween(key, 0, () => {}); el.set('播放', 'play'); };
  return el;
}
/** “依次播放”按钮：每隔 sec 秒换下一个，show(i) 显示第 i 个 */
export function tour(n, sec, show) {
  const { stage } = ctx; let on = false;
  const el = button('依次播放', () => (on ? el.stop() : go(0)), { kind: 'primary', icon: 'play' });
  const go = (i) => { if (i >= n) { el.stop(); return; } if (!on) { on = true; el.set('停', 'pause'); } show(i); stage.tween('tour', sec, () => {}, { done: () => go(i + 1) }); };
  el.stop = () => { if (!on) return; on = false; stage.tween('tour', 0, () => {}); el.set('依次播放', 'play'); };
  return el;
}
