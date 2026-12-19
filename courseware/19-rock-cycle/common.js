// 《岩石圈物质循环》各场景共用：开场、镜头、时间轴、标注、箭头、照片。
import { THREE } from '../../shared/globe/stage.js';
import { h, button } from '../../shared/shell/ui.js';
import { BOX, clamp, lerp } from './sim.js';

export const ctx = {}; // { shell, stage, block }，index.js 里填
export { h };
export const SIGN = '示意图，未按真实比例';
const FRONT = -90;
/** 四种东西的颜色，立体模型、方框图、按钮全部一致 */
export const KIND = [
  { id: 'm', name: '岩浆', c: '#ff6a3a', ink: '#2c0b02' }, { id: 'i', name: '岩浆岩', c: '#dc8f9d', ink: '#2b0e14' },
  { id: 's', name: '沉积岩', c: '#e8bd62', ink: '#2a1b02' }, { id: 't', name: '变质岩', c: '#7fa6d6', ink: '#071a33' }, { id: 'd', name: '沉积物', c: '#f3dda6', ink: '#2a1b02' }];
export const K = Object.fromEntries(KIND.map((k, i) => [k.id, { ...k, i }]));
export const INNER = '#ff8a5c', OUTER = '#5ccbff'; // 内力、外力

export const VIEW = { lat: 20, lon: -78, roll: 0, fit: 1.16, offX: 0, offY: 3 };
const flatView = () => ({ lat: 0, lon: FRONT, roll: 0, fit: 1.22, offX: 0, offY: ctx.flatY === undefined ? -2 : ctx.flatY });
/**
 * 每一步开头调用：设镜头和注脚。bottom：底部的时间轴占多少 rem；fitted：平面图时的镜头
 */
export function begin(view = VIEW, { dur = 1, sign = SIGN, bottom = 0, flatY, flat } = {}) {
  const { stage, shell, block } = ctx; ctx.home = view; ctx.flatHome = flat; ctx.bottom = bottom; ctx.flatY = flatY; block.show(true); block.hi(null, 0); shell.stageUi.classList.toggle('has-tl', bottom > 0); stage.setInset({ bottom: 10.8 + bottom });
  Object.assign(stage.rig, { wide: 1.9, latMin: 3, latMax: 88, min: .7, max: 3 });
  stage.tick((dt) => { block.u.uT.value += dt; const r = stage.rig; if (!shell.flat && r.lon !== clamp(r.lon, FRONT - 75, FRONT + 75)) { r.lon = clamp(r.lon, FRONT - 75, FRONT + 75); r.vx = 0; } });
  look(dur); if (sign) note(sign); block.resize();
}
/** 按立体或平面摆镜头 */
export function look(dur = 1) {
  const { stage, shell, block } = ctx, f = shell.flat; block.flat(f); shell.labelLayer.classList.toggle('ink', f); document.getElementById('app').classList.toggle('flat-on', f); stage.rig.drag = !f;
  const v = f ? { ...flatView(), ...ctx.flatHome } : ctx.home; aim(v.at || [0, 0, 0], f ? 0 : dur); const { at, ...w } = v; stage.home(w, f ? 0 : dur); if (ctx.onLook) ctx.onLook(f); stage.touch();
}
function aim(p, dur) { const { stage } = ctx, T = stage.rig.target, a = [T.x, T.y, T.z]; stage.tween('aim', dur, (t) => T.set(lerp(a[0], p[0], t), lerp(a[1], p[1], t), lerp(a[2], p[2], t))); }
/** 换一个立体镜头。at：镜头对准的点 */
export const cam = (v, dur = 1.4) => { ctx.home = { ...ctx.home, ...v }; if (!ctx.shell.flat) { const { at, ...w } = ctx.home; aim(at || [0, 0, 0], dur); ctx.stage.home(w, dur); } };
export const note = (t) => ctx.stage.overlay(h('div.stage-note.top', { html: t }));
export const overlay = (el) => ctx.stage.overlay(el);
export const say = (t = '') => { const el = h('div.verdict.say', { html: t }); el.say = (s) => { if (el._s !== s) { el._s = s; el.innerHTML = s; } return el; }; return el; };

/**
 * 时间轴：播放、暂停、拖动、重新播放。segs：[{ name, dur, color }]，on(t, i, k)：时间、第几段、这一段的进度 0–1
 * 点某一段的名字就从那一段开始播
 */
export function timeline(segs, { on, t = 0, speed = 1, auto = true, loop = false } = {}) {
  const { stage } = ctx, total = segs.reduce((a, s) => a + s.dur, 0); let x = 0;
  const thumb = h('div.tl-thumb'), boxes = segs.map((s) => { const b = h('div.tl-seg', { style: { left: `${x / total * 100}%`, width: `${s.dur / total * 100}%`, '--c': s.color || '#6f86ab', '--tc': s.ink || '#101a2c' } }, h('span', null, s.name)); b.t0 = x; x += s.dur; b.t1 = x; return b; });
  const track = h('div.tl-track', null, boxes, thumb), bPlay = button('', () => (o.dir ? o.pause() : o.play()), { kind: 'primary', icon: 'play', cls: 'tl-play' }), bAgain = button('重播', () => { o.set(0); o.play(); }, { cls: 'tl-back' });
  const el = h('div.tl', null, bPlay, bAgain, h('div.tl-main', null, track));
  const o = {
    el, dir: 0, t, total, boxes, at: (i) => boxes[i].t0,
    set(v) { o.t = clamp(v, 0, total); thumb.style.left = `${o.t / total * 100}%`; let i = boxes.findIndex((b) => o.t < b.t1); if (i < 0) i = boxes.length - 1; boxes.forEach((b, k) => b.classList.toggle('on', o.t > b.t0 + .01 || (k === 0))); o.i = i; if (on) on(o.t, i, clamp((o.t - boxes[i].t0) / (boxes[i].t1 - boxes[i].t0))); stage.touch(); return o; },
    play() { if (o.t >= total - .02) o.set(0); o.dir = 1; bPlay.set('', 'pause'); return o; }, pause() { o.dir = 0; bPlay.set('', 'play'); return o; },
  };
  let id = null; const go = (e) => { const r = track.getBoundingClientRect(); o.set((e.clientX - r.left) / r.width * total); };
  track.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; track.setPointerCapture(id); o.pause(); go(e); });
  track.addEventListener('pointermove', (e) => { if (e.pointerId === id) go(e); }); const up = (e) => { if (e.pointerId === id) id = null; }; track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  stage.tick((dt) => { if (!o.dir || id !== null) return; let v = o.t + dt * speed; if (v >= total) { if (loop) v = 0; else { v = total; o.pause(); } } o.set(v); });
  stage.own({ remove() { o.dir = 0; } }); overlay(el); ctx.tl = o; o.set(t); if (auto) o.play(); return o;
}
/** 给 begin 用的底部高度 */
export const TL = 15.5;

/** 跟着模型走的标注。at()：[x, y, z]；on()：什么时候显示 */
export function tag(text, at, { on = () => true, color, cls = 'part' } = {}) {
  const { stage } = ctx, l = stage.label({ text, cls, color, place: true, shown: false, at: (v) => v.set(...(typeof at === 'function' ? at() : at)) }); l.sync = () => { if (l.shown !== !!on()) l.show(!!on()); return l; }; l.sync(); return l;
}
/** 粗箭头标注：内力、外力的方向。dir：up down left right */
const PATHS = { up: 'M30 4L56 36H42V76H18V36H4z', down: 'M30 76L56 44H42V4H18V44H4z', right: 'M76 30L44 4V18H4V42H44V56z', left: 'M4 30L36 4V18H76V42H36V56z' };
export function force(text, at, dir, color, { on = () => true, size = 1 } = {}) {
  const side = dir === 'left' || dir === 'right', w = (side ? 8 : 6) * size, hh = (side ? 6 : 8) * size;
  const svg = `<svg viewBox="0 0 ${side ? '80 60' : '60 80'}" style="width:${w}rem;height:${hh}rem"><path d="${PATHS[dir]}" fill="${color}" stroke="#10182a" stroke-width="4" stroke-linejoin="round"/></svg>`;
  const l = ctx.stage.label({ html: (dir === 'up' ? svg : '') + (text ? `<b>${text}</b>` : '') + (dir === 'up' ? '' : svg), cls: 'lift', place: true, shown: false, at: (v) => v.set(...(typeof at === 'function' ? at() : at)) }); l.sync = () => { l.show(!!on()); return l; }; l.sync(); return l;
}

/** 画在剖面正面的弯箭头。pts：[[x, y], …]，自动变平滑。progress(0–1) 慢慢长出来 */
export function path3(pts, { color = '#fff', width = 9, z = BOX.z + .02, head = .055 } = {}) {
  const { stage } = ctx, curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p.length > 2 ? p[2] : z))), N = 72, P = curve.getSpacedPoints(N), flat = P.flatMap((p) => [p.x, p.y, p.z]);
  const under = stage.worldLine(flat, { color: '#10182a', width: width + 6, order: 20 }), l = stage.worldLine(flat, { color, width, order: 21 }); for (const k of [under, l]) { k.obj.material.depthTest = false; }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(head * .62, head, 20), new THREE.MeshBasicMaterial({ color: stage.color(color), depthTest: false, transparent: true })), rim = new THREE.Mesh(new THREE.ConeGeometry(head * .80, head * 1.34, 20), new THREE.MeshBasicMaterial({ color: stage.color('#10182a'), depthTest: false, transparent: true })); cone.renderOrder = 23; rim.renderOrder = 19; stage.add(rim); stage.add(cone);
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(); let shown = true, p = 1;
  const o = {
    curve, at: (t) => curve.getPointAt(clamp(t)),
    progress(t) { p = clamp(t); const k = Math.max(0, p - .02); under.progress(k); l.progress(k); const q = curve.getPointAt(p); d.copy(curve.getTangentAt(Math.max(.02, p))); for (const c of [cone, rim]) { c.position.copy(q); c.quaternion.setFromUnitVectors(up, d); } cone.visible = rim.visible = shown && p > .02; under.obj.visible = l.obj.visible = shown && p > .03; stage.touch(); return o; },
    show(v) { shown = v; return o.progress(p); }, alpha(a) { for (const c of [cone.material, rim.material, l.obj.material, under.obj.material]) c.opacity = a; stage.touch(); return o; },
    remove() { l.remove(); under.remove(); cone.removeFromParent(); rim.removeFromParent(); },
  }; return o.progress(1);
}
/** 这一步画的就是平面图，没有立体画面：把“立体图、平面图”按钮收起来。返回离开时的恢复函数 */
export function paperOnly() { const b = [...ctx.shell.app.querySelectorAll('.bar .btn')].find((q) => q.textContent === '立体图'), g = b && b.parentElement; if (!g) return undefined; g.style.visibility = 'hidden'; return () => { g.style.visibility = ''; }; }
/** 一张或几张照片，盖在演示区上。list：[{ url, name, text, by }] */
export function photos(list, cls = '') {
  return overlay(h(`div.photos.n${list.length}`, { class: cls }, list.map((p) => h('figure', null, h('img', { src: p.url, alt: p.name }), h('figcaption', null, p.name && h('b', null, p.name), p.text && h('span', null, p.text), p.by && h('small', null, `照片：${p.by}`))))));
}
export const $ = (a, b, v) => clamp((v - a) / (b - a)); // 一段时间里的进度
export { clamp, lerp };
