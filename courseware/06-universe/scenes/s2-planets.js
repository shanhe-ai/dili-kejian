import { h, button, toggle, segmented, slider, grid, readout } from '../../../shared/shell/ui.js';
import { ctx, THREE, note, giveWay, spread, lockFit, lerp, smooth } from '../common.js';
import { makeSolar, onOrbit } from '../solar.js';
import { makeBoard } from '../board.js';
import { PLANETS, EARTH_D, MODEL, timesEarth } from '../data.js';
import { flatPlanets } from '../flat.js';
import sunUrl from '../assets/sun.jpg';
import { tex } from '../common.js';

const sunTex = tex(sunUrl), SIDE = { lat: 31, lon: 157, fit: .47 }, FRONT = { lat: 0, lon: 157, fit: .47 };

// ---------- 三种画法：示意图、大小按比例、距离按比例 ----------
const U = .085; // “大小按比例”里地球直径是多少
const SIZE_AT = (() => { // 各行星中心的横坐标，按真实直径依次排开
  const w = PLANETS.map((p) => p.d / EARTH_D * U), x = []; let c = -2.42;
  PLANETS.forEach((p, i) => { const pad = i < 4 ? .34 : w[i] * (p.key === 'saturn' ? 2.08 : 1) + .12; x.push(c + pad / 2); c += pad; }); return x;
})();
const DIST_X0 = -2.42, DIST_K = 5.0 / 30.178;

let made = null;
function build() {
  if (made) return made;
  const solar = makeSolar(), big = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: sunTex }, a: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec2 v; uniform sampler2D t; uniform float a; void main(){ float r = length(v); float e = 1. - smoothstep(.998, 1., r); vec2 q = v * .995; float la = asin(clamp(q.y, -1., 1.)), lo = asin(clamp(q.x / max(cos(la), .001), -1., 1.)); vec3 c = texture2D(t, vec2(fract(.5 + lo * 3. / 6.2831853), la * 3. / 3.14159265 + .5)).rgb; c = mix(c, vec3(1., .80, .40), smoothstep(.96, 1., r) * .6) + .05; gl_FragColor = vec4(c, e * a); }' }));
  return (made = { solar, big });
}
/** mode：orbit 示意图、size 大小按比例、dist 距离按比例 */
function system({ mode = 'orbit', names = true, speed = .03 } = {}) {
  const { stage } = ctx, { solar, big } = build(), S = { mode, speed, playing: true, zoom: 1, focus: -1, f: 0, years: 0, solar };
  stage.globe.root.visible = false; stage.add(solar.root); stage.add(big); solar.addOrbits(.6); solar.root.scale.setScalar(1); solar.root.position.set(0, 0, 0); solar.planets.forEach((p) => { p.g.visible = true; });
  Object.assign(stage.rig, { wide: 1.36, skyFixed: true, latMin: 4, latMax: 89, degPerPx: .16 });
  const w = { orbit: mode === 'orbit' ? 1 : 0, size: mode === 'size' ? 1 : 0, dist: mode === 'dist' ? 1 : 0 };
  const R = new THREE.Vector3(), Uv = new THREE.Vector3(), p0 = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), focusAt = new THREE.Vector3();
  const axis = stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#8fa9d6', width: 4, opacity: 0 });
  const leads = PLANETS.map(() => stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#c9d6ea', width: 2, opacity: 0 }));
  const K = (i) => (PLANETS[i].key === 'saturn' ? .72 : 1) / PLANETS[i].r;
  stage.tick((dt) => { const on = S.playing && S.focus < 0; solar.speed = on ? S.speed : 0; solar.step(dt); if (on) S.years += dt * S.speed; });
  const distX = (i) => DIST_X0 + PLANETS[i].au * DIST_K * S.zoom, row = (i) => (S.zoom < 3 ? [4, 3, 2, 1, 1, 1, 1, 1][i] : 1);
  stage.onFrame(() => {
    const e = stage.camera.matrixWorld.elements; R.set(e[0], e[1], e[2]); Uv.set(e[4], e[5], e[6]);
    // 认识行星：把选中的那一颗拉到眼前
    if (S.focus >= 0) onOrbit(solar.planets[S.focus].R, solar.planets[S.focus].a, focusAt); const sc = S.focus >= 0 ? Math.exp(Math.log(K(S.focus)) * S.f) : 1;
    solar.root.scale.setScalar(sc); solar.root.position.copy(focusAt).multiplyScalar((1 - S.f) - sc); if (S.focus < 0) solar.root.position.set(0, 0, 0);
    solar.orbitFade(.6 * w.orbit * (1 - smooth(.1, .7, S.f))); solar.belt.u.fade.value = w.orbit * (1 - smooth(.1, .6, S.f)); solar.belt.visible = solar.belt.u.fade.value > .01; solar.comet.visible = w.orbit > .5 && S.f < .3;
    const flat = 1 - w.orbit;
    solar.sun.position.copy(R).multiplyScalar(flat * DIST_X0); solar.sun.scale.setScalar(lerp(.2, .05, flat)); solar.sun.visible = w.size < .6;
    solar.sync((p, i) => {
      onOrbit(p.R, p.a, p0).multiplyScalar(w.orbit); tmp.copy(R).multiplyScalar(SIZE_AT[i]); p0.addScaledVector(tmp, w.size); tmp.copy(R).multiplyScalar(distX(i)); p0.addScaledVector(tmp, w.dist); p.g.position.copy(p0);
      p.g.scale.setScalar(p.r * w.orbit + p.d / EARTH_D * U / 2 * w.size + (i > 3 && i < 6 ? .034 : .022) * w.dist); p.g.visible = !(w.dist > .5 && distX(i) > 2.9);
      if (p.key === 'saturn') { const t = p.g.tiltGroup; t.rotation.set(0, 0, -p.tilt * Math.PI / 180); if (w.size > 0) { q.setFromAxisAngle(tmp.crossVectors(R, Uv), -.46); qi.setFromAxisAngle(R, .16); t.quaternion.slerp(q.multiply(qi), w.size); } } p.g.ball.material.uniforms.uNight.value = lerp(.42, .06, S.focus === i ? S.f : 0); return true;
    });
    if (flat > .01) solar.light.value.copy(stage.camera.position).multiplyScalar(6 * flat).addScaledVector(R, -26 * flat).addScaledVector(Uv, 8 * flat).addScaledVector(solar.sun.position, w.orbit); // 一字排开时光从左前方来，看得清表面
    const BR = 1391400 / EARTH_D * U / 2; big.material.uniforms.a.value = w.size; big.visible = w.size > .01; big.scale.setScalar(BR); big.quaternion.copy(stage.camera.quaternion); big.position.copy(R).multiplyScalar(-BR - 2.47);
    axis.obj.material.opacity = .7 * w.dist; axis.obj.visible = w.dist > .01; if (axis.obj.visible) { p0.copy(R).multiplyScalar(DIST_X0); tmp.copy(R).multiplyScalar(2.9); axis.setPoints([...p0.toArray(), ...tmp.toArray()]); }
    leads.forEach((l, i) => { const on = w.dist > .5 && distX(i) < 2.9; l.obj.visible = on; if (!on) return; l.obj.material.opacity = .7 * w.dist; p0.copy(R).multiplyScalar(distX(i)).addScaledVector(Uv, .05); tmp.copy(p0).addScaledVector(Uv, row(i) * .27 - .10); l.setPoints([...p0.toArray(), ...tmp.toArray()]); });
  });
  if (names) {
    const L = solar.planets.map((p, i) => stage.label({ html: `<em>${p.name}</em><small>${timesEarth(p.d).replace('约 ', '')}</small>`, cls: 'planet name', place: true, at: (v) => {
      p.g.getWorldPosition(v); const r = p.g.scale.x * solar.root.scale.x; if (w.dist > .5) return v.copy(R).multiplyScalar(distX(i)).addScaledVector(Uv, row(i) * .27 + .06);
      return v.addScaledVector(Uv, w.size > .5 ? -Math.max(.18, i === 5 ? r * 1.3 : r) - .22 : i === 0 ? r + .075 : -(r + .085)); } }));
    const sunL = stage.label({ text: '太阳', cls: 'strong', color: '#ffd978', at: (v) => (w.size > .5 ? v.copy(R).multiplyScalar(-2.22).addScaledVector(Uv, 1.55) : v.copy(solar.sun.position).addScaledVector(Uv, w.dist > .5 ? -.2 : 0)) });
    spread(L); giveWay(sunL, L);
    stage.onFrame(() => { L.forEach((l, i) => { l.shown = S.f < .05 && !(w.dist > .5 && distX(i) > 2.8); l.el.classList.toggle('size', w.size > .5); }); sunL.shown = S.f < .05; });
  }
  /** 换一种画法 */
  S.to = (m, dur = 1.8) => { const a = { ...w }; S.mode = m; stage.tween('mode', dur, (t) => { for (const k in w) w[k] = lerp(a[k], k === m ? 1 : 0, t); }); stage.rig.drag = m === 'orbit'; if (m === 'orbit') stage.rig.latMin = 4; else stage.rig.latMin = -89; lockFit({ ...(m === 'orbit' ? SIDE : FRONT), dur }); };
  S.zoomTo = (z, dur = 1.4) => { const a = S.zoom; stage.tween('zoom', dur, (t) => { S.zoom = Math.exp(lerp(Math.log(a), Math.log(z), t)); }); };
  /** 拉近看一颗行星；-1 回到全图 */
  S.look = (i) => {
    const go = () => { S.focus = i; if (i < 0) { stage.view({ ...SIDE }, 1.4); return; } stage.view({ lat: 14, lon: solar.planets[i].a + 180 + 48, fit: .47 }, 1.8); stage.tween('focus', 1.8, (t) => { S.f = t; }); };
    if (S.focus >= 0 && S.f > 0) { const a = S.f; if (i < 0) stage.view({ ...SIDE }, 1.4); stage.tween('focus', i < 0 ? 1.4 : .9, (t) => { S.f = a * (1 - t); }, { done: () => { S.f = 0; S.focus = -1; if (i >= 0) go(); } }); } else go();
  };
  if (mode !== 'orbit') S.to(mode, 0); else lockFit(SIDE);
  return S;
}
/** 点到哪颗行星 */
function pickPlanet(S, f) { ctx.stage.onTap((ll, x, y) => { let best = -1, d = 70 * ctx.stage.rem10; const v = new THREE.Vector3(); S.solar.planets.forEach((p, i) => { p.g.getWorldPosition(v); const q = ctx.stage.project(v), e = Math.hypot(q.x - x, q.y - y); if (e < d) { d = e; best = i; } }); if (best >= 0) f(best); }); }

export default {
  title: '太阳系八颗行星', question: '八颗行星的顺序、公转，以及真实的大小和距离',
  flat: () => flatPlanets(),
  leave() { ctx.stage.rig.drag = true; ctx.stage.setInset({}); },
  steps: [
    {
      title: '八颗行星，\n由近到远', text: '<p>看行星一颗颗回到自己的轨道。也可以用手拖，松手后它会飞到自己的轨道上。</p>',
      enter() {
        const { stage, shell } = ctx; lockFit({ lat: 0, lon: 157, fit: .5 }); note(); const say = h('div.level'); let playing = false;
        const tell = (i) => { say.innerHTML = i < 0 ? '<b>八颗行星</b><p>1 号轨道离太阳最近，8 号轨道离太阳最远。</p>' : `<b>${PLANETS[i].name}</b><p>离太阳由近到远排<b>第 ${i + 1}</b>。${PLANETS[i].fact}</p>`; };
        const stop = () => { playing = false; stage.tween('seq', 0, () => {}); bPlay.set('依次播放', 'play'); };
        const next = (dur) => stage.tween('seq', dur, () => {}, { done: () => { if (!playing) return; const i = b.at.indexOf(false); if (i < 0) { stop(); return; } b.place(i); next(1.7); } });
        const play = () => { if (playing) { stop(); return; } if (!b.at.includes(false)) { b.reset(); tell(-1); } playing = true; bPlay.set('暂停', 'pause'); next(1); };
        const b = makeBoard({ onPlace: tell, onTouch: () => playing && stop() }), bPlay = button('依次播放', play, { kind: 'primary', icon: 'play' });
        tell(-1); shell.controls(say, button('全部放回下面', () => { stop(); b.reset(); tell(-1); }), bPlay); play();
      },
    },
    {
      title: '八颗行星绕着\n太阳公转', text: '<p>由近到远：水星、金星、地球、火星、木星、土星、天王星、海王星。</p>',
      enter() {
        const { stage, shell } = ctx, S = system({ speed: .06 }); note(); const r = readout('地球绕太阳转了', '0', { unit: '圈' });
        stage.onFrame(() => { const n = S.years.toFixed(1); if (r.k !== n) { r.k = n; r.set(n); } });
        const play = toggle('暂停', true, (v) => { S.playing = v; play.set(v ? '暂停' : '播放', v ? 'pause' : 'play'); }, { icon: 'pause' });
        shell.controls(r, segmented([['a', '慢'], ['b', '快'], ['c', '很快']], 'a', (k) => { S.speed = { a: .06, b: .25, c: 1 }[k]; }), grid(2, button('侧面看', () => stage.view({ ...SIDE }, 1.4)), button('从上往下看', () => stage.view({ lat: 88, lon: 157, fit: .35 }, 1.4))), play);
        stage.rig.min = .3;
      },
    },
    {
      title: '认识八颗行星', text: '',
      enter() {
        const { stage, shell } = ctx, S = system({ speed: .02 }); const card = h('div.level', null, h('b'), h('p')), n = note('示意图，大小和距离未按真实比例');
        const bs = PLANETS.map((p, i) => button(p.name, () => show(i, true))), back = button('回到全图', () => show(-1));
        const show = (i, again) => {
          if (again && i === S.focus) i = -1; bs.forEach((b, k) => b.classList.toggle('on', k === i)); S.look(i); back.disabled = i < 0; n.textContent = i < 0 ? '示意图，大小和距离未按真实比例' : 'NASA、USGS 的探测影像';
          card.children[0].textContent = i < 0 ? '点一颗行星，拉近看看' : PLANETS[i].name;
          card.children[1].innerHTML = i < 0 ? '可以点画面里的行星，也可以点下面的名字。' : `离太阳由近到远排<b>第 ${i + 1}</b>。${i === 2 ? '' : `直径是地球的<b>${timesEarth(PLANETS[i].d)} 倍</b>。`}${PLANETS[i].fact}`;
        };
        pickPlanet(S, (i) => { if (S.focus < 0) show(i); }); stage.rig.latMin = -60; show(-1); shell.controls(card, h('div.grid.c4', null, bs), back);
      },
    },
    {
      title: '同一个太阳系，\n三种画法', text: '',
      enter() {
        const { shell } = ctx, S = system({ speed: .03 }), n = note(), out = h('div.level'), extra = toggle('放大靠近太阳的一段', false, (v) => { S.zoomTo(v ? 14 : 1); say(); }), slot = h('div');
        const T = {
          orbit: ['示意图', '大小和距离都不按比例，但是八颗行星的<b>顺序</b>看得最清楚。课本上用的就是这种画法。'],
          size: ['大小按比例', '木星最大，水星最小。太阳更大，这里只露出它的一条边。行星之间的距离<b>没有</b>按比例。'],
          dist: ['距离按比例', '前四颗行星挤在太阳旁边，后四颗离得很远。圆点的大小<b>没有</b>按比例，真实的行星小得看不见。'],
        };
        const say = () => { const m = S.mode; out.innerHTML = `<b>${T[m][0]}</b><p>${T[m][1]}</p>`; n.textContent = m === 'orbit' ? '示意图，未按真实比例' : m === 'size' ? '大小按真实比例，距离没有按比例；数字是直径约为地球直径的几倍' : '距离按真实比例，大小没有按比例'; slot.replaceChildren(...(m === 'dist' ? [extra] : [])); slot.style.display = m === 'dist' ? '' : 'none'; };
        const seg = segmented([['orbit', '示意图'], ['size', '大小'], ['dist', '距离']], 'orbit', (m) => { S.to(m); extra.put(false); S.zoom = 1; say(); }); extra.style.width = '100%';
        say(); shell.controls(out, slot, h('p.tip', null, '按比例的是：'), seg);
      },
    },
    {
      title: '按同一比例缩小的\n太阳系', text: '<p>大小和距离都按同一比例缩小，一屏画不下。拖动滑块，改变地球模型的大小。</p>',
      enter() {
        const { stage, shell } = ctx; stage.setInset({ bottom: 45, top: 5 }); system({ speed: .03 }); note('上方是示意图；下面的数字按同一比例算出');
        const len = (m) => (m < .01 ? `${Math.round(m * 1000)} 毫米` : m < 1 ? `${Math.round(m * 100)} 厘米` : m < 3 ? `${m.toFixed(1)} 米` : m < 100 ? `${Math.round(m)} 米` : m < 1000 ? `${Math.round(m / 10) * 10} 米` : `${(m / 1000).toFixed(1)} 千米`);
        const box = (k, c) => { const t = h('span'), q = h('span'); return { t, q, el: h('div', null, h('i.' + c), h('b', null, k), t, q) }; }, sun = box('太阳', 'm-sun'), earth = box('地球', 'm-earth'), nep = box('海王星', 'm-nep');
        stage.overlay(h('div.model', null, sun.el, h('em'), earth.el, h('em.long'), nep.el)); const say = h('div.verdict');
        const set = (mm) => { sun.t.textContent = `宽约 ${len(MODEL.sunMm * mm / 1000)}`; sun.q.textContent = '放在起点'; earth.t.textContent = `宽 ${mm} 毫米`; earth.q.textContent = `放在约 ${len(MODEL.earthM * mm)}外`; nep.t.textContent = `宽约 ${Math.round(PLANETS[7].d / EARTH_D * mm)} 毫米`; nep.q.textContent = `放在约 ${len(MODEL.neptuneM * mm)}外`; say.textContent = `地球做成 ${mm} 毫米宽，海王星就要放到约 ${len(MODEL.neptuneM * mm)}以外。`; };
        const sl = slider({ label: '地球模型的宽度', min: 1, max: 20, step: 1, value: 1, format: (v) => `${v} 毫米`, ends: ['小', '大'], onInput: (v) => { stage.tween('grow', 0, () => {}); set(v); } });
        const play = () => stage.tween('grow', 6, (t) => { const v = Math.max(1, Math.round(1 + 19 * t)); if (v !== sl.value) { sl.set(v); set(v); } }, { easing: (t) => t });
        set(1); shell.controls(say, sl, button('慢慢放大', () => { sl.set(1); set(1); play(); }, { kind: 'primary', icon: 'play' }));
        return () => stage.setInset({});
      },
    },
  ],
};
