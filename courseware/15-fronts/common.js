// 《天气系统》各场景共用：舞台、角注、说明框、互斥按钮、播放按钮。
import { h, button, grid, player } from '../../shared/shell/ui.js';
import { THREE } from '../../shared/globe/stage.js';
export const ctx = {}; // { shell, stage }，index.js 里填
export const SIGN = '示意图，未按真实比例';
export const COLD = '#4f9dff', WARM = '#ff9a4d', RED = '#ff6b5e';
export const note = (text = SIGN) => ctx.stage.overlay(h('div.stage-note', { html: text }));
export const verdict = (t = '') => { const el = h('div.verdict'); el.set = (x, cls = '') => { el.className = 'verdict ' + cls; el.innerHTML = x; return el; }; return el.set(t); };

/** 模型后面的衬底：中间略亮的深蓝，与《海陆与板块》的剖面模型一致。dark 0–1 越大越暗 */
export function backdrop() {
  const { stage } = ctx, u = { uDark: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'precision highp float; varying vec2 q; uniform float uDark; void main() { float r = length((q - vec2(.3, -.02)) * vec2(.92, .85)); vec3 c = mix(vec3(.15, .26, .43), vec3(.02, .04, .087), smoothstep(0., 1.2, r)) * (1. - .45 * uDark); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (n - .5) / 255., 1.); }' }));
  m.frustumCulled = false; m.renderOrder = -100; stage.add(m); stage.own({ remove() { m.geometry.dispose(); m.material.dispose(); } }); return u;
}
/** 演示区底部让出 rem 高的地方放曲线图；离开步骤时自动恢复（见 index.js 的 beforeStep） */
export const room = (rem) => ctx.stage.setInset({ bottom: 10.8 + rem });

/** 一组互斥的按钮：点哪个就讲哪个。items：[[文字, 值], …] */
export function chips(items, onPick, { cols = 2, first = 0, opt = {} } = {}) {
  const bs = items.map(([t, v], i) => button(t, () => el.pick(i), { ...opt, color: (items[i][2] || {}).color })), el = grid(cols, ...bs);
  el.pick = (i, quiet) => { el.value = i; bs.forEach((b, k) => b.classList.toggle('on', k === i)); if (!quiet) onPick(items[i][1], i); }; if (first >= 0) el.pick(first, true); return el;
}
/** 播放按钮：让一个数从 from 走到 to，每秒走 rate；播放时变成“暂停”，停在半路再点接着走，走完再点从头来 */
export function runner(label, { key = 'run', from, to, rate, get, set }) {
  const { stage } = ctx, b = player(label, false, (on) => (on ? b.play() : b.stop()), { kind: 'primary' });
  b.play = (a = get() >= to - .001 ? from : get(), delay = 0) => { b.put(true); set(a); stage.tween(key, (to - a) / rate, (t) => set(a + (to - a) * t), { easing: (t) => t, delay, done: () => b.put(false) }); };
  b.stop = () => { stage.tween(key, 0, () => {}); b.put(false); }; return b;
}

// 按下的位置。底座的 grab 不告诉按在哪里，所以自己记
const press = { x: 0, y: 0 }; window.addEventListener('pointerdown', (e) => { press.x = e.clientX; press.y = e.clientY; }, true);
/** 可拖动的点。按住能拖；在它附近轻点一下（没有拖动），也移到点的位置 */
export function grabPoint(g) {
  let moved = false; return ctx.stage.grab({ ...g, start() { moved = false; }, move(x, y) { moved = true; g.move(x, y); }, end() { if (!moved) g.move(press.x, press.y); } });
}
