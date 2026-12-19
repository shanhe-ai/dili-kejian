// 公转轨道和二十四节气。轨道几何、公转方向、地轴朝向与《地球》（01）的“公转与四季”完全一致。
import { h, toggle } from '../../shared/shell/ui.js';
import * as G from '../../shared/globe/geo.js';
import { ctx, S } from './common.js';
import { TERMS, SEASONS, norm, nearest, posOf, lambdaOf, current } from './terms.js';

export const R = 3.5; const SIZE = .56;
export const SIDE = { lat: 40, lon: -90, fit: .25 }, LOW = { lat: 35, lon: -90, fit: .278, offY: .6 }, TOP = { lat: 88.5, lon: -90, fit: .206 };
const at = (l, r = R) => G.orbitPosition(l, r);

/**
 * names：'all' 全部写出，'lit' 走过的才亮出来，'none' 不写；spokes：画出 24 等分线；moon：带上月球
 * 返回 { playing, speed, go(黄经, 秒), step(±1), btn, light(n), arcs(on), spokes(秒) }
 */
export function orbit({ names = 'all', moon = false, cover = false, view = SIDE, drag = true, bottom = 0, seasons = false, dates = true } = {}) {
  const { stage, shell } = ctx, T = stage.THREE, g = stage.globe, V = (a) => new T.Vector3(...a);
  if (!cover) stage.setInset({ top: 1, bottom: 10.8 + bottom }); g.root.scale.setScalar(SIZE); stage.base({ uLight: 1 }, .6);
  Object.assign(stage.rig, { skyFixed: true, latMin: 6, latMax: 89, min: .14, max: .9, degPerPx: .16, wide: cover ? 1.2 : 1.32 });
  stage.home(cover ? { lat: 35, lon: -90, fit: .196, offX: 1, offY: -17 } : view);
  stage.sun({ radius: .56 });
  const ring = []; for (let i = 0; i <= 180; i++) ring.push(...at(i * 2)); stage.worldLine(ring, { color: '#8fa9d6', width: 4, opacity: .7 });
  for (const l0 of [38, 218]) { // 公转方向：自西向东，从北极上空看为逆时针
    const p = []; for (let i = 0; i <= 14; i++) p.push(...at(l0 - 8 + i, R * .86)); stage.worldLine(p, { color: '#ffc846', width: 8, order: 3 });
    const c = stage.add(new T.Mesh(new T.ConeGeometry(.11, .3, 20), new T.MeshBasicMaterial({ color: stage.color('#ffc846') }))), a = V(at(l0 + 7, R * .86)), b = V(at(l0 + 8, R * .86));
    c.position.copy(a); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
  }
  stage.axis({ len: 1.5, thick: .024 }); stage.line({ lat: 0 }, { color: '#ff5f57', width: 4 });
  for (const l of [23.5, -23.5]) stage.line({ lat: l }, { color: '#ffc9a3', width: 2.5 });

  // ---------- 24 个节气点 ----------
  const o = { playing: false, speed: 24, spin: 2, lit: names === 'all' ? TERMS.map(() => true) : TERMS.map(() => false), hot: null, hide: names === 'none' };
  const ball = new T.SphereGeometry(1, 20, 14), dots = TERMS.map((t) => {
    const m = stage.add(new T.Mesh(ball, new T.MeshBasicMaterial({ color: stage.color('#8fa9d6') }))); m.position.set(...at(t.lambda)); const main = t.lambda % 90 === 0;
    const L = stage.label({ html: `<b>${t.name}</b><small>${t.short}</small>`, cls: 'term' + (main ? ' main' : ''), at: (v) => v.set(...at(t.lambda, R + (cover && t.name === '秋分' ? -.95 : main ? .95 : .88))) });
    return { t, m, L, main, k: -1 };
  });
  const COL = { off: stage.color('#5f78a3'), on: stage.color('#f3f7fd'), hot: stage.color('#ffc846') };
  const paint = () => {
    const n = nearest(S.lambda, 7.4).term.i, hot = o.hot === null ? (nearest(S.lambda, 1.2).on ? n : -1) : o.hot;
    dots.forEach((d, i) => {
      const s = i === hot && o.lit[i] ? 2 : o.lit[i] ? 1 : 0, k = s * 2 + (o.hide ? 1 : 0); if (d.k === k) return; d.k = k;
      d.m.material.color.copy(s === 2 ? COL.hot : s ? (o.color ? stage.color(o.color(i)) : COL.on) : COL.off); d.m.scale.setScalar(s === 2 ? .12 : s ? (d.main ? .085 : .07) : .05);
      d.L.show(!o.hide && s > 0 && (!cover || d.main || s === 2)); d.L.el.classList.toggle('now', s === 2);
    });
  };
  o.repaint = () => { dots.forEach((d) => { d.k = -1; }); stage.touch(); };
  if (!dates) dots.forEach((d) => d.L.el.classList.add('plain'));

  // 四季的弧段
  const arcs = SEASONS.map((s) => {
    const p = [], l0 = lambdaOf(s.from); for (let i = 0; i <= 45; i++) p.push(...at(l0 + i * 2)); const l = stage.worldLine(p, { color: s.c, width: 12, order: 3 }); l.progress(0);
    const L = stage.label({ text: s.name, cls: 'season', color: s.c, shown: false, at: (v) => v.set(...at(l0 + 45, R * .56)) }); return { l, L, s };
  });
  o.arcs = (dur = 3) => arcs.forEach(({ l, L }, i) => { stage.tween(null, dur ? dur * .9 / 4 + .01 : 0, (t) => l.progress(t), { delay: dur / 4 * i, easing: (t) => t, done: () => L.show(true) }); });
  if (seasons) o.arcs(0);

  // 24 等分线和正在走的这 15°
  const spokes = TERMS.map((t) => { const l = stage.worldLine([...at(t.lambda, .62), ...at(t.lambda, R)], { color: '#8fa9d6', width: 2.5, opacity: .55 }); l.progress(0); return l; });
  o.spokes = (on = true) => spokes.forEach((l) => l.progress(on ? 1 : 0));
  o.spoke = (i, v) => spokes[i].progress(v);
  const wedge = stage.add(new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: stage.color('#ffc846'), transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false }))); wedge.visible = false; wedge.frustumCulled = false;
  const wl = stage.label({ text: '15°', cls: 'deg15', shown: false, at: (v) => v.set(...at((o.w0 || 0) + 7.5, R * .62)) });
  o.wedge = (l0, span = 15) => {
    wedge.visible = span > .2; wl.show(span > 14.9); o.w0 = l0; if (!wedge.visible) return; const p = [], n = 12;
    for (let i = 0; i < n; i++) p.push(...at(l0 + span * i / n, .62), ...at(l0 + span * i / n, R), ...at(l0 + span * (i + 1) / n, R), ...at(l0 + span * i / n, .62), ...at(l0 + span * (i + 1) / n, R), ...at(l0 + span * (i + 1) / n, .62));
    wedge.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); stage.touch();
  };

  // 月球：绕地球转，一年约 12 圈多。大小和距离都不按比例
  let mo = null;
  if (moon) {
    const m = new T.Mesh(new T.SphereGeometry(.15, 40, 24), new T.ShaderMaterial({ uniforms: { s: { value: new T.Vector3(1, 0, 0) } }, vertexShader: 'varying vec3 n, p; void main(){ n = normalize(mat3(modelMatrix) * normal); p = position * 7.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'precision highp float; varying vec3 n, p; uniform vec3 s; float h(vec3 q){ return fract(sin(dot(q, vec3(12.9, 78.2, 37.7))) * 43758.5); } float v(vec3 q){ vec3 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.), f.x), f.y), f.z); } void main(){ float d = max(dot(normalize(n), s), 0.); gl_FragColor = vec4(vec3(.84, .83, .80) * (.55 + .5 * v(p * 2.5)) * (.16 + d), 1.); }' }));
    const path = []; for (let i = 0; i <= 60; i++) path.push(Math.cos(i * .10472) * .98, 0, Math.sin(i * .10472) * .98);
    const grp = stage.add(new T.Group()); grp.add(m); stage.worldLine(path, { color: '#cdd6e6', width: 2.5, opacity: .7, parent: grp });
    const L = stage.label({ text: '月球', cls: 'small', at: (v) => m.getWorldPosition(v).add(new T.Vector3(0, .3, 0)) }); mo = { grp, m, L };
  }

  // ---------- 每帧 ----------
  const pos = new T.Vector3(), q0 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -G.TILT * G.D2R), q1 = new T.Quaternion(), Y = new T.Vector3(0, 1, 0);
  stage.onFrame(() => {
    const dir = V(G.sunDirection(S.lambda)); pos.set(...at(S.lambda)); g.root.position.copy(pos); g.root.quaternion.copy(q0).multiply(q1.setFromAxisAngle(Y, o.spin)); g.root.updateMatrixWorld(true); g.setSunWorld(dir);
    g.u.uSeason.value = (1 + Math.cos((S.lambda - 285) * G.D2R)) / 2;
    if (mo) { const a = S.lambda * 13.37 * G.D2R; mo.grp.position.copy(pos); mo.m.position.set(Math.cos(a) * .98, 0, -Math.sin(a) * .98); mo.m.material.uniforms.s.value.copy(dir); }
    if (o.trail) { const k = current(S.lambda).i; if (!o.lit[k]) { o.lit[k] = true; if (o.onLit) o.onLit(k); } }
    paint(); if (o.onMove && o.l0 !== S.lambda) { o.l0 = S.lambda; o.onMove(S.lambda); }
  });
  stage.tick((dt) => { o.spin += dt * (o.playing ? 1.5 : .25); if (o.playing) S.lambda = norm(S.lambda + o.speed * dt); });
  stage.own({ remove() { g.u.uSeason.value = 0; stage.setInset({}); } });
  if (drag && !cover) stage.grab({ // 拖着地球沿轨道走
    reach: 11, xy: () => stage.project(pos.clone()), start: () => o.stop(), end: () => { const n = nearest(S.lambda, 3.5); if (n.on) o.go(n.term.lambda, .25); },
    move(x, y) { const p = new T.Vector3(); if (stage.rayAt(x, y).intersectPlane(new T.Plane(Y, 0), p)) { S.lambda = norm(Math.atan2(-p.z, p.x) * G.R2D - 90); stage.touch(); } },
  });
  o.moon = (v) => { if (mo) { mo.grp.visible = v; mo.L.show(v); } };
  o.btn = toggle('播放一年', false, (v) => { stage.tween('go', 0, () => {}); o.playing = v; o.btn.set(v ? '暂停' : '播放一年', v ? 'pause' : 'play'); }, { icon: 'play' });
  o.stop = () => { stage.tween('go', 0, () => {}); o.playing = false; o.btn.put(false); o.btn.set('播放一年', 'play'); };
  /** 走到某个黄经。总是沿公转方向前进，back 时才后退 */
  o.go = (l, dur = 1.2, { back = false, done, easing } = {}) => { o.stop(); const a = S.lambda, d = dur <= .3 ? G.wrapLon(l - a) : back ? -norm(a - l) : norm(l - a); stage.tween('go', Math.abs(d) < .01 ? 0 : dur, (t) => { S.lambda = norm(a + d * t); }, { done, easing }); };
  o.step = (k) => { const p = posOf(S.lambda), n = k > 0 ? Math.floor(p + 1.02) : Math.ceil(p - 1.02); o.go(lambdaOf(n), .7, { back: k < 0 }); };
  /** 走 deg 度 */
  o.run = (deg, dur, done) => { o.stop(); const a = S.lambda; stage.tween('go', dur, (t) => { S.lambda = norm(a + deg * t); }, { easing: (t) => t, done }); };
  const about = h('div', null, '日期是大致日期，', h('br'), '各年相差一两天');
  o.pos = pos; if (!cover) { stage.overlay(h('div.stage-note', { style: { top: '2.4rem', bottom: 'auto' } }, '示意图，未按真实比例', about)); } void shell;
  /** 画面上写着日期时，注明是大致日期 */
  o.about = (v) => { about.style.display = v ? '' : 'none'; }; o.about(dates && names !== 'none');
  return o;
}
