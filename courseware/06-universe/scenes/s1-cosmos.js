import starsUrl from '../assets/stars.bin';
import { h, button, toggle, slider, grid } from '../../../shared/shell/ui.js';
import { ctx, THREE, bytes, note, onZoom, lockFit, clamp, smooth, random } from '../common.js';
import { starPoints, starColor, makeSun } from '../body.js';
import { cosmos, nearStars, LEVELS } from '../cosmos.js';
import { planetRaDec, siderealTime, skyVector } from '../data.js';
import { flatCosmos } from '../flat.js';

// ---------- 真实的夜空：北京，2025 年 1 月 20 日 19:30，东南方 ----------
const WHEN = Date.UTC(2025, 0, 20, 11, 30), AT = { lat: 39.9, lon: 116.4 }, LST = siderealTime(WHEN, AT.lon), R = 60;
const sky = (ra, dec) => skyVector(ra, dec, LST, AT.lat);
const NAMED = [['天狼星', 101.287, -16.716], ['参宿四', 88.793, 7.407], ['毕宿五', 68.98, 16.509], ['南河三', 114.825, 5.225]];
let night = null;
function nightSky() {
  if (night) return night;
  const g = new THREE.Group(), d = new Int16Array(bytes(starsUrl)), L = [];
  for (let i = 0; i < d.length; i += 4) {
    const m = d[i + 2] / 1000, v = sky(d[i] / 90, d[i + 1] / 300); if (v[1] < -.05) continue;
    const b = clamp(Math.pow(10, -.2 * (m - 3)), .3, 1) * smooth(-.02, .16, v[1]), c = starColor(d[i + 3] / 1000); L.push([v[0] * R, v[1] * R, v[2] * R, 2.6 + Math.pow(Math.max(0, 5.6 - m), 1.4) * 1.25, c[0] * b, c[1] * b, c[2] * b]);
  }
  const stars = starPoints(L, { twinkle: .28 });
  const P = [['木星', 'jupiter', 25, [1, .93, .78]], ['火星', 'mars', 20, [1, .62, .38]], ['金星', 'venus', 30, [1, .98, .90]], ['土星', 'saturn', 17, [1, .91, .70]]].map(([name, key, s, c]) => { const e = planetRaDec(key, WHEN), v = sky(e.ra, e.dec); return { name, v, s, c }; });
  const planets = starPoints(P.map((p) => [...p.v.map((x) => x * R), p.s, ...p.c]));
  // 天空底色和真实的银河（NASA 全天图，赤道坐标）
  const E = new THREE.Matrix3(), a = sky(0, 0), b = sky(90, 0), c = sky(0, 90); E.set(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 10, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: ctx.stage.sky.children[0].material.uniforms.t, E: { value: E } },
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec3 v; uniform sampler2D t; uniform mat3 E; void main(){ vec3 n = normalize(v), q = E * n; float ra = atan(q.y, q.x) / 6.2831853; vec3 m = texture2D(t, vec2(fract(.5 - ra), asin(clamp(q.z, -1., 1.)) / 3.14159265 + .5), 1.).rgb; float h = max(n.y, 0.); vec3 c = mix(vec3(.10, .155, .27), vec3(.014, .028, .072), pow(h, .42)); c += vec3(.11, .075, .045) * exp(-h * 11.); gl_FragColor = vec4(c + m * vec3(.26, .29, .37) * smoothstep(0., .3, h), 1.); }' }));
  dome.renderOrder = -20;
  // 地平线上的远山
  const p = [], ix = [], rnd = random(3), ph = Array.from({ length: 8 }, () => rnd() * 6.28), N = 360;
  for (let i = 0; i <= N; i++) { const t = i / N * 6.2832; let y = 3.4; [2, 5, 9, 17, 31, 53, 90, 141].forEach((f, k) => { y += Math.sin(t * f + ph[k]) * [1.5, 1.1, .8, .5, .3, .2, .14, .1][k]; }); p.push(50 * Math.cos(t), -40, 50 * Math.sin(t), 50 * Math.cos(t), y, 50 * Math.sin(t)); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const hill = new THREE.BufferGeometry(); hill.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); hill.setIndex(ix);
  const ground = new THREE.Mesh(hill, new THREE.MeshBasicMaterial({ color: ctx.stage.color('#03060d'), side: THREE.DoubleSide })); ground.renderOrder = 5;
  g.add(dome, stars, planets, ground); return (night = { g, P });
}
/** 站在地面上看天空 */
function lookUp() {
  const { stage } = ctx, n = nightSky(); stage.globe.root.visible = false; stage.sky.visible = false; stage.camera.fov = 74; stage.add(n.g);
  stage.own({ remove() { stage.camera.fov = 26; stage.sky.visible = true; } });
  Object.assign(stage.rig, { latMin: -78, latMax: -18, degPerPx: -.07, skyFixed: true }); lockFit({ lat: -38, lon: 157, fit: .5, dur: 0 });
  stage.onFrame(() => n.g.position.copy(stage.camera.position));
  const at = (v, dy = 0) => (o) => o.set(v[0] * R, v[1] * R + dy, v[2] * R).add(stage.camera.position);
  return { ...n, at };
}

// ---------- 由近到远的控件 ----------
let Z = 0;
function explorer(S) {
  const { stage, shell } = ctx; let playing = false;
  const info = h('div.level', null, h('b'), h('p')), chip = stage.overlay(h('div.level-chip'));
  const sl = slider({ label: '镜头', min: 0, max: 3, step: .01, value: S.z, ticks: [0, 1, 2, 3], marks: LEVELS.map((l, i) => [i, l.name]), format: (v) => (Math.abs(v - Math.round(v)) < .13 ? LEVELS[Math.round(v)].name : '途中'), onInput: (v) => { stop(); S.set(v); } });
  sl.classList.add('wide-marks');
  const stop = () => { if (playing) { playing = false; stage.tween('z', 0, () => {}); bPlay.put(false); bPlay.set('一路拉远', 'play'); } };
  const go = (i, dur = 3.2, done) => { const a = S.z; stage.tween('z', Math.abs(i - a) < .02 ? 0 : dur * Math.max(.5, Math.abs(i - a)), (t) => S.set(a + (i - a) * t), { easing: (t) => t * t * (3 - 2 * t), done }); };
  const tour = () => { const i = Math.floor(S.z + .02) + 1; if (i > 3) { stop(); return; } go(i, 5, () => stage.tween('z', 2.6, () => {}, { done: () => playing && tour() })); };
  const bPlay = button('一路拉远', () => { if (playing) { stop(); return; } playing = true; bPlay.put(true); bPlay.set('暂停', 'pause'); if (S.z > 2.9) go(0, 1, () => stage.tween('z', .8, () => {}, { done: tour })); else tour(); }, { kind: 'primary', icon: 'play' }); bPlay.put = () => {};
  const step = (d) => () => { stop(); go(clamp(d > 0 ? Math.floor(S.z + .05) + 1 : Math.ceil(S.z - .05) - 1, 0, 3)); };
  S.onLevel = (i) => { info.children[0].textContent = LEVELS[i].name; info.children[1].innerHTML = LEVELS[i].html; chip.textContent = LEVELS[i].name; };
  stage.onFrame(() => { if (sl.value !== S.z) sl.set(S.z); Z = S.z; });
  onZoom((k) => { stop(); stage.tween('z', 0, () => {}); S.set(S.z - Math.log(k)); });
  shell.controls(info, sl, grid(2, button('拉近一级', step(-1)), button('拉远一级', step(1))), bPlay);
}
function open(z) { const S = cosmos({ z, onLevel: (i) => { if (S && S.onLevel) S.onLevel(i); } }); lockFit({ lat: LEVELS[Math.round(z)].lat, lon: 157, fit: .47 }); note('示意图，大小、距离和转动快慢都未按真实比例'); explorer(S); }

/** 合集封面：银河系慢慢转 */
let spin = null;
const scene = {
  title: '从地球到银河系', question: '从地球出发，一路拉远到太阳系、银河系和宇宙',
  flat: () => flatCosmos(),
  cover() {
    const { stage } = ctx, S = cosmos({ z: 0, labels: false }); S.spin = 60; spin = S; stage.rig.min = stage.rig.max = .6; stage.view({ lat: 14, lon: 150, roll: 8, fit: .6, offX: 15, offY: -6 }, 1.2); stage.tick((dt) => { stage.rig.lon -= dt * .8; });
  },
  leave() { Z = 0; },
  steps: [
    {
      title: '夜空里的星星\n大多是恒星', text: '<p>这是冬天晚上北京的东南方天空，星星的位置都是真实的。按住画面可以转动方向。</p>',
      enter() {
        const { stage, shell } = ctx, { P, at } = lookUp(), say = h('div.verdict'); stage.overlay(h('div.stage-note', null, '北京，2025 年 1 月 20 日晚上 7 点半'));
        const stars = NAMED.map(([t, ra, dec]) => stage.label({ html: `${t}<small>恒星</small>`, cls: 'dot star-name', color: '#9fd0ff', at: at(sky(ra, dec)) })), planets = P.map((p) => { const low = p.name === '土星', near = low || p.name === '金星'; return [stage.label({ html: '<i></i>', cls: 'ring-mark' + (near ? ' near' : ''), at: at(p.v) }), stage.label({ text: p.name + '：行星', cls: low ? 'tag' : 'tag up', color: '#ffc846', textColor: '#231a02', at: at(p.v, low ? -4.2 : 1.6) })]; });
        const show = (star, planet) => { stars.forEach((l, i) => { l.shown = star > i; }); planets.forEach((g, i) => g.forEach((l) => { l.shown = planet > i; })); bS.put(star > 0); bP.put(planet > 0); say.innerHTML = planet ? '行星很少，自己不发光。木星在东南方高空，火星在东方。<br>另外两颗，金星和土星，在西南方低空：向左拖动画面，转过去就能看到。' : star ? '星星大多是恒星，和太阳一样自己会发光。' : '满天的星星，看上去都是一个个亮点。'; stage.touch(); };
        const stop = () => stage.tween('tour', 0, () => {}), n = NAMED.length, bS = toggle('标出恒星', false, (v) => { stop(); show(v ? n : 0, bP.state ? P.length : 0); }, { color: '#9fd0ff' }), bP = toggle('标出行星', false, (v) => { stop(); show(bS.state ? n : 0, v ? P.length : 0); }, { color: '#ffc846' });
        const play = () => { let was = -1; stage.tween('tour', 8.5, (t) => { const x = t * 8.5, star = Math.min(n, Math.max(0, Math.floor((x - 1.2) / .7) + 1)), planet = x < 5.8 ? 0 : x < 7 ? 1 : x < 8 ? 2 : P.length, k = star * 10 + planet; if (k !== was) { was = k; show(star, planet); } }, { easing: (t) => t }); };
        shell.controls(say, grid(2, bS, bP), button('重新播放', play, { kind: 'primary', icon: 'play' })); show(0, 0); play();
      },
    },
    {
      title: '太阳也是一颗恒星', text: '<p>太阳看上去又大又亮，是因为它离我们最近。</p><p>拖动滑块，离太阳越来越远，看看它会变成什么样。</p>',
      enter() {
        const { stage, shell } = ctx; stage.globe.root.visible = false; const sun = stage.add(makeSun()), near = stage.add(nearStars()), me = stage.add(starPoints([[0, 0, 0, 16, 1, .84, .46]])); let v = 0;
        lockFit({ lat: 12, lon: 30, fit: .5 }); Object.assign(stage.rig, { skyFixed: true, degPerPx: .16 }); note('示意图，未按真实比例');
        stage.onFrame(() => { const s = 1.25 * Math.pow(.0022, v); sun.scale.setScalar(s); sun.visible = v < .97; sun.face(); near.scale.setScalar(Math.pow(90, 1 - v)); near.u.fade.value = smooth(.35, .8, v); me.u.fade.value = smooth(.55, .85, v); });
        stage.label({ text: '太阳', cls: 'strong', color: '#ffd978', at: (o) => o.set(0, -1.25 * Math.pow(.0022, v) * 1.12 - .16, 0) });
        const others = [[1.7, .9], [-1.75, -.75], [-.95, 1.2], [1.25, -1.05]].map((p) => { const star = stage.add(starPoints([[0, 0, 0, 15, .75, .86, 1]])); return [p, star, stage.label({ text: '别的恒星', cls: 'planet', at: (o) => o.copy(star.position).add(new THREE.Vector3(0, -.15, 0)) })]; });
        stage.onFrame(() => others.forEach(([p, star, L]) => { const e = stage.camera.matrixWorld.elements, k = Math.pow(12, 1 - v); star.position.set(e[0] * p[0] + e[4] * p[1], e[1] * p[0] + e[5] * p[1], e[2] * p[0] + e[6] * p[1]).multiplyScalar(k); star.u.fade.value = smooth(.6, .9, v); L.shown = v > .86; }));
        const set = (x) => { v = x; stage.touch(); out.innerHTML = x > .9 ? '太阳也成了一个亮点，和别的恒星没有什么两样。' : x > .45 ? '太阳越来越小，别的恒星出现了。' : '太阳是一颗自己发光的恒星。'; };
        const out = h('div.verdict'), sl = slider({ label: '离太阳', min: 0, max: 1, step: .01, value: 0, format: (x) => (x < .12 ? '很近' : x < .5 ? '比较远' : x < .9 ? '很远' : '极远'), ends: ['近', '远'], onInput: (x) => { stage.tween('walk', 0, () => {}); set(x); } });
        const go = button('一直往远处走', () => { const a = v > .9 ? 0 : v; stage.tween('walk', 7 * (1 - a), (t) => { const x = a + (1 - a) * t; sl.set(x); set(x); }); }, { kind: 'primary', icon: 'play' });
        onZoom((k) => { const x = clamp(v - Math.log(k) / 6); sl.set(x); set(x); }); set(0); shell.controls(out, sl, go);
      },
    },
    {
      title: '从地球出发，一路拉远', text: '<p>红色标记一直指着我们的位置。双指捏合、滚轮或滑块都能改变远近。</p>',
      enter() { open(Z); },
    },
  ],
};
export default scene;
