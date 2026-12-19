import { h, slider, segmented, toggle, readout } from '../../../shared/shell/ui.js';
import { ctx, C, P, note, verdict, reflat, playback } from '../common.js';
import { world, view } from '../world.js';
import { arrow } from '../flow.js';
import { wind, forces, track, ROUGH, clamp, mix } from '../calc.js';
import { svg, text, line, arrow as ar, sign } from '../flat.js';

// 地图平面：x 向右，n 指向低压（画面的远处 / 平面图的上方）。世界坐标 z = −n
const DEEP = 1.62, HALF = .84, NAMES = { press: '水平气压梯度力', coriolis: '地转偏向力', friction: '摩擦力' }, COL = { press: C.press, coriolis: C.cor, friction: C.fric }, PCOL = { press: P.press, coriolis: P.cor, friction: P.fric };
const HIGH = .55, base = { G: 1, f: 1, k: 0, hemi: 1 }, S = { maps: [], mode: '' };

/** 一层等压线地图。y 高度；p0 中间那条等压线的气压；o 受力参数；forces 显示哪些力 */
function sheet({ y = .05, p0 = 1004, o = base, show = ['press'], title = '', turn = false, two = false } = {}) {
  const { stage } = ctx, m = { y, p0, o: { ...base, ...o }, show, t: 0, title, ang: 0, turn }, rot = (x, n) => { const r = m.ang * Math.PI / 180; return [x * Math.cos(r) + n * Math.sin(r), -x * Math.sin(r) + n * Math.cos(r)]; }; m.w = (x, n, dy = 0) => { const [a, b] = rot(x, n); return [a, y + dy, -b]; };
  const lines = [], labs = [], X = turn ? .80 : 1.46;
  m.gap = () => .36 / m.o.G;
  const span = () => Math.floor(HALF / m.gap() + .01), drawLines = () => { const g = m.gap(), N = span(); for (let i = -N; i <= N; i++) lines.push(stage.worldLine([...m.w(-X, i * g), ...m.w(X, i * g)], { color: '#ffffff', width: 4, opacity: .85, order: 6 })); };
  const isobars = () => { lines.splice(0).forEach((l) => l.remove()); labs.splice(0).forEach((l) => l.remove()); drawLines(); const g = m.gap(), N = span(); for (let i = -N; i <= N; i++) if (N < 4 || i % 2 === 0) labs.push(stage.label({ text: String(m.p0 - i * 2), cls: 'plain', place: true, at: (v) => v.set(...m.w(turn ? X + .09 : X - .10, i * g, .05)) })); };
  isobars(); for (const [t, n, c] of [['高压', -HALF + .02, C.high], ['低压', HALF - .02, C.low]]) stage.label({ text: t, cls: 'tag sm', color: c, textColor: C.dark, place: true, at: (v) => v.set(...m.w(-X + .12, n, .05)) });
  const name = title && stage.label({ text: title, cls: 'big', place: true, at: (v) => (turn ? v.set(-1.22, y + .05, -.66) : v.set(-1.22, y + .10, .30)) });
  const ball = new stage.THREE.Mesh(new stage.THREE.SphereGeometry(.045, 32, 16), new stage.THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; void main(){ n = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec3 n; void main(){ vec3 m = normalize(n); gl_FragColor = vec4(vec3(1.) * (.55 + .5 * max(dot(m, normalize(vec3(-.4, .7, .6))), 0.)), 1.); }' })); ball.renderOrder = 16; stage.add(ball);
  const Z = [[0, 0, 0], [.001, 0, 0]].map((p) => m.w(...p)), trail = arrow({ pts: Z, w: .0, color: '#ffffff', flat: true, order: 9, alpha: .55, head: 1 }), vane = arrow({ pts: Z, w: 0, color: '#ffffff', flat: true, order: 14 }), F = {}, L = {};
  for (const k in NAMES) { F[k] = arrow({ pts: Z, w: 0, color: COL[k], flat: true, order: 13 }); L[k] = stage.label({ text: NAMES[k], cls: 'tag sm', color: COL[k], textColor: C.dark, place: true, shown: false, at: (v) => v.set(...(m.tip && m.tip[k] ? m.tip[k] : [0, y, 0])) }); } const WL = stage.label({ text: '风', cls: 'tag', color: '#ffffff', textColor: C.dark, place: true, shown: false, at: (v) => v.set(...(m.tip && m.tip.wind ? m.tip.wind : [0, y, 0])) });
  /** 算好路线，并把它整体挪到画面中央 */
  m.plan = () => { const T = track(m.o, 120, m.o.f ? (turn ? 1.2 : two ? 1.45 : 1.75) : 1), xs = T.map((p) => p.x), ns = T.map((p) => p.n), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cn = m.o.f ? (Math.max(...ns) + Math.min(...ns)) / 2 : Math.max(...ns) - .25; m.path = T.map((p) => ({ ...p, x: p.x - cx, n: clamp(p.n - cn, -.78, .78) })); };
  m.state = () => { const i = clamp(m.t) * 120, a = Math.floor(i), b = Math.min(120, a + 1), k = i - a, p = m.path[a], q = m.path[b]; return { x: mix(p.x, q.x, k), n: mix(p.n, q.n, k), a: mix(p.a, q.a, k), v: mix(p.v, q.v, k) }; };
  /** 名字叠在一起时，把后放的推开。W 是半宽，H 是行高（世界坐标） */
  const W = { wind: .10, coriolis: .23, friction: .16, press: .29 }, H = two ? .31 : .17, apart = () => { const P = []; for (const k in W) { const t = m.tip[k]; if (!t || (k !== 'wind' && !m.show.includes(k))) continue; for (let n = 0; n < 3; n++) for (const [p, w] of P) { const dx = t[0] - p[0], dz = t[2] - p[2], ox = W[k] + w - Math.abs(dx), oz = H - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; if (ox < oz) t[0] += dx < 0 ? -ox : ox; else t[2] += dz > 0 ? oz : -oz; } P.push([t, W[k]]); } };
  m.draw = () => {
    const s = m.state(), f = forces(m.o, s.v, s.a), U = two ? .30 : .40, dy = .02; m.tip = {}; ball.position.set(...m.w(s.x, s.n, dy));
    const solo = m.o.f ? 0 : -.11, put = (A, d, w, key) => { const l = Math.hypot(...d), ox = key === 'press' ? solo : 0; if (l < .05) { A.set({ w: 0 }); return false; } A.set({ w, pts: [m.w(s.x + ox, s.n, dy), m.w(s.x + ox + d[0], s.n + d[1], dy)] }); const e = Math.max(l + (key === 'wind' ? .07 : .10), .26); m.tip[key] = ox ? m.w(s.x - .42, s.n + d[1] * .5, dy + .03) : m.w(s.x + d[0] / l * e, s.n + d[1] / l * e, dy + .03); return true; };
    for (const k in NAMES) { const on = m.show.includes(k) && put(F[k], f[k].map((v) => v * U), .052, k); if (!on) F[k].set({ w: 0 }); L[k].show(on); }
    WL.show(put(vane, f.wind.map((v) => v * (two ? .40 : .50) / Math.max(1, m.o.G * .9)), .075, 'wind') && m.t > .03); apart(); const n = Math.max(2, Math.ceil(clamp(m.t) * 120)); if (m.t > .02) trail.set({ w: .026, pts: m.path.slice(0, n).map((p) => m.w(p.x, p.n, .006)) }); else trail.set({ w: 0 }); if (ctx.shell.flat) reflat();
  };
  m.set = (q) => { const g = m.o.G; Object.assign(m.o, q); m.plan(); if (m.o.G !== g) isobars(); m.draw(); reflat(); };
  /** 换成另一个高度的等压线图：中间那条线的气压和名字 */
  m.level = (p, t) => { m.p0 = p; m.title = t; name.set(t); isobars(); reflat(); };
  /** 转动整张等压线图 */
  m.rotate = (a) => { m.ang = a; lines.splice(0).forEach((l) => l.remove()); drawLines(); m.draw(); reflat(); };
  m.plan(); m.draw(); S.maps.push(m); return m;
}
function scene({ lat = 43, two = false, up = 0 } = {}) {
  const { stage } = ctx; S.maps = []; const w = world('plain', { cloud: 0 }); w.sun(.5, -.3, false); w.deep(DEEP); view({ lat, lon: -87, fit: two ? 1.10 : 1.14, target: [0, two ? .42 : .02 + up * .62, 0], latMax: 80, range: 24 }); note(); return w;
}
const hemiName = (v) => (v > 0 ? '北半球' : '南半球');

/** 摩擦力的分档，滑块读数和讲解共用 */
const rough = (k) => (k < .04 ? '不计' : k < .4 ? '较小' : k < .75 ? '中等' : '很大');
/** 一组地图一起播放：空气从静止开始，沿路线走到稳定 */
const flow = (label = '播放', sec = 5) => playback({ label, sec, draw: (t) => S.maps.forEach((m) => { m.t = t; m.draw(); }) });
/** 一段文字占的范围 [左, 上, 右, 下] */
const boxOf = (q) => { const w = [...q.t].reduce((a, c) => a + (c < '\u0080' ? .58 : 1), 0) * q.size, l = q.anchor === 'start' ? q.x : q.anchor === 'end' ? q.x - w : q.x - w / 2; return [l, q.y - q.size * .58, l + w, q.y + q.size * .58]; };
const MOVES = (() => { const o = []; for (let x = -12; x <= 12; x++) for (let y = -12; y <= 12; y++) o.push([x * 20, y * 14]); return o.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); })();
/** 给一组名字找位置：不出界，不压别的字，尽量不压箭头。离原来的位置越近越好 */
function settle(list, boxes, segs, [x0, y0, x1, y1]) {
  const used = [...boxes], hit = (a, b) => a[0] < b[2] + 6 && b[0] < a[2] + 6 && a[1] < b[3] + 3 && b[1] < a[3] + 3, on = (b) => segs.some(([p, q]) => { for (let i = 0; i <= 16; i++) { const x = mix(p[0], q[0], i / 16), y = mix(p[1], q[1], i / 16); if (x > b[0] - 8 && x < b[2] + 8 && y > b[1] - 4 && y < b[3] + 4) return true; } return false; });
  for (const q of list) { const b = boxOf(q), at = ([x, y]) => [b[0] + x, b[1] + y, b[2] + x, b[3] + y], ok = (m) => { const c = at(m); return c[0] >= x0 && c[1] >= y0 && c[2] <= x1 && c[3] <= y1 && !used.some((u) => hit(c, u)); }, m = MOVES.find((v) => ok(v) && !on(at(v))) || MOVES.find(ok) || [0, 0]; q.x += m[0]; q.y += m[1]; used.push(at(m)); }
}
/** 平面图：等压线图，力和风画在空气所在的位置。横、竖用同一个比例，路线末端和风的箭头方向一致 */
function diagram() {
  if (!S.maps.length) return svg(''); const N = S.maps.length; let s = ''; const put = (q) => text(q.x, q.y, q.t, { size: q.size, w: q.w, c: q.c, halo: true, anchor: q.anchor });
  S.maps.forEach((m, j) => {
    const cy = N > 1 ? 222 + (N - 1 - j) * 446 : 440, K = N > 1 ? 205 : m.turn ? 360 : 430, r = m.ang * Math.PI / 180, R = (x, n) => [x * Math.cos(r) + n * Math.sin(r), -x * Math.sin(r) + n * Math.cos(r)], Q = (x, n) => { const [a, b] = R(x, n); return [630 + a * K, cy - b * K]; }, g = m.gap(), L = Math.floor(HALF / g + .01), X = m.turn ? .80 : N > 1 ? 1.92 : 1.25, area = [14, N > 1 && !j ? 450 : 10, 1246, N > 1 && j ? 442 : 862], fixed = [], segs = [];
    for (let i = -L; i <= L; i++) { const a = Q(-X, i * g), b = Q(X, i * g); s += line(...a, ...b, P.ink, 3); if (L < 4 || i % 2 === 0) { const u = Math.hypot(b[0] - a[0], b[1] - a[1]); fixed.push({ x: b[0] + (b[0] - a[0]) / u * 46, y: b[1] + (b[1] - a[1]) / u * 32, t: String(m.p0 - i * 2), size: 28 }); } }
    const far = L * g + (N > 1 ? 26 : 34) / K, hx = -X + (N > 1 ? .60 : .10), big = N > 1 ? 34 : 40, hi = Q(hx, -far), lo = Q(hx, far); fixed.push({ x: hi[0], y: hi[1], t: '高', size: big, w: 700, c: P.press }, { x: lo[0], y: lo[1], t: '低', size: big, w: 700, c: '#7a4fc0' }); if (m.title) fixed.push(N > 1 ? { x: 70, y: cy, t: m.title, size: 36, w: 700, anchor: 'start' } : { x: 1230, y: 56, t: m.title, size: 36, w: 700, anchor: 'end' });
    // 路线整体下移（必要时等比例缩小），给最长的箭头和它的名字留出位置
    const k = .42, reach = K * k * (m.o.f ? m.o.G : 1.33), ns = m.path.map((p) => p.n), top = Math.max(...ns), low = Math.min(...ns), n1 = (cy - area[1] - reach - 56) / K, n0 = (cy - area[3] + 14) / K, z = m.turn ? 1 : Math.min(1, (n1 - n0) / (top - low)), off = m.turn ? 0 : Math.max(Math.min(0, n1 - z * top), n0 - z * low), at = (p) => Q(p.x * z, p.n * z + off);
    const q = m.state(), f = forces(m.o, q.v, q.a), c = at(q), T = []; if (m.t > .03) s += `<path d="${m.path.slice(0, Math.max(2, Math.ceil(m.t * 120))).map((p, i) => `${i ? 'L' : 'M'}${at(p).map((v) => v.toFixed(1)).join(' ')}`).join('')}" fill="none" stroke="${P.soft}" stroke-width="4" stroke-dasharray="4 10" stroke-linecap="round"/>`;
    const A = (d0, col, w, t, k) => { const d = R(...d0), l = Math.hypot(...d); if (l < .06) return; const solo = !m.o.f && t !== '风', b = solo ? [c[0] - 46, c[1]] : c, e = [b[0] + d[0] * K * k, b[1] - d[1] * K * k], o = { t, size: 32, w: 700, c: col }; s += ar([b, e], { c: col, w, head: w * 3.4 }); segs.push([b, e]); if (solo) { T.push({ ...o, x: b[0] - 20, y: b[1] - d[1] * K * k * .55, anchor: 'end' }); return; } const u = l * K * k, ex = (u + 34) / u, side = Math.abs(d[0]) / l > .6; T.push({ ...o, x: c[0] + d[0] * K * k * ex + (side ? Math.sign(d[0]) * 4 : 0), y: c[1] - d[1] * K * k * ex, anchor: side ? (d[0] > 0 ? 'start' : 'end') : 'middle' }); };
    for (const n of m.show) A(f[n], PCOL[n], 7, NAMES[n], k); A(f.wind, P.ink, 12, '风', k * 1.15); settle(T, fixed.map(boxOf), segs, area); s += fixed.map(put).join('') + `<circle cx="${c[0]}" cy="${c[1]}" r="11" fill="#fff" stroke="${P.ink}" stroke-width="5"/>` + T.map(put).join('');
  });
  return svg(s + text(1230, 886, '俯视图，数字是气压（百帕）', { size: 28, c: P.soft, anchor: 'end' }) + text(30, 886, '示意图，未按真实比例', { size: 28, c: P.soft, anchor: 'start' }));
}

let cur;
const wrapF = (a) => ((a + 180) % 360 + 360) % 360 - 180;
const hemiSeg = (f) => segmented([[1, '北半球'], [-1, '南半球']], 1, f);
export default {
  title: '风的形成', question: '三个力合起来，决定风往哪边吹', flat: diagram,
  steps: [
    {
      title: '第一个力：\n水平气压梯度力', text: '<p>图上那组平行的线是<b>等压线</b>，同一条线上气压相等。</p><p>水平气压梯度力<b>垂直于等压线，由高压指向低压</b>，是形成风的直接原因。</p><p>如果只有它，风就直直地吹向低压。</p>',
      enter() { scene(); cur = sheet({ o: { f: 0 } }); const p = flow('播放', 4); ctx.shell.controls(p.el); p.play(0); return ctx.shell.on('reset', () => p.play(0)); },
    },
    {
      title: '加上地转偏向力：\n高空风平行等压线', text: '<p><b>地转偏向力</b>与风向垂直，只改变风向，不改变风速。</p><p>高空摩擦力很小，可以不计。两个力平衡时，<b>风向与等压线平行</b>。</p>',
      enter() {
        const { shell } = ctx; scene({ up: HIGH }); cur = sheet({ y: HIGH, p0: 700, show: ['press', 'coriolis'], title: '高空' }); const v = verdict(), p = flow(), say = () => { const x = cur.o.hemi > 0 ? '右' : '左'; v.say(cur.o.f ? `${hemiName(cur.o.hemi)}：顺着风吹去的方向看，风向${x}偏。` : '没有地转偏向力，风直直地吹向低压。'); };
        const seg = hemiSeg((x) => { cur.set({ hemi: x }); say(); p.play(0); }), tg = toggle('地转偏向力', true, (on) => { cur.set({ f: on ? 1 : 0 }); say(); p.play(0); }); say(); shell.controls(v, tg, seg, p.el); p.play(0);
        return shell.on('reset', () => { seg.put(1); tg.put(true); cur.set({ hemi: 1, f: 1 }); say(); p.play(0); });
      },
    },
    {
      title: '再加上摩擦力：\n近地面风斜穿等压线', text: '<p>近地面还有<b>摩擦力</b>，方向与风向相反，使风速减小。</p>',
      enter() {
        const { shell } = ctx; scene(); cur = sheet({ o: { k: ROUGH.land }, show: ['press', 'coriolis', 'friction'], title: '近地面' }); const v = verdict(), p = flow(), say = () => v.say(`摩擦力${rough(cur.o.k)}：${cur.o.k ? `风向与等压线斜交，指向低压一侧，夹角约 ${Math.round(wind(cur.o).cross)}°。` : '风向与等压线平行，和高空一样。'}`); say();
        const s = slider({ label: '摩擦力', min: 0, max: 1, step: .01, value: ROUGH.land, color: C.fric, marks: [[0, '无'], [ROUGH.sea, '海面'], [ROUGH.land, '陆地'], [1, '很大']], format: rough, onInput: (x) => { cur.set({ k: x < .04 ? 0 : x }); p.seek(1); say(); } });
        const seg = hemiSeg((x) => { cur.set({ hemi: x }); p.play(0); }); shell.controls(v, s, seg, p.el); p.play(0); return shell.on('reset', () => { seg.put(1); s.set(ROUGH.land); cur.set({ hemi: 1, k: ROUGH.land }); say(); p.play(0); });
      },
    },
    {
      title: '同时看：\n高空和近地面', text: '',
      enter() {
        scene({ two: true, lat: 30 }); const lo = sheet({ two: true, y: .04, p0: 1004, o: { k: ROUGH.land }, show: ['press', 'coriolis', 'friction'], title: '近地面' }), hi = sheet({ two: true, y: .98, p0: 700, show: ['press', 'coriolis'], title: '高空' }), both = (f) => { f(lo); f(hi); }, p = flow('一起播放'); let G = 1;
        const a = readout('高空风速', ''), b = readout('近地面风速', ''), v = verdict(), lvl = (x) => (x > 1.5 ? '很大' : x > 1.1 ? '大' : x > .95 ? '中等' : x > .7 ? '较小' : x > .56 ? '小' : '很小'), say = () => { a.set(lvl(wind(hi.o).v)); b.set(lvl(wind(lo.o).v)); v.say(G > 1.2 ? '等压线密，水平气压梯度力大，风大。' : G < .8 ? '等压线疏，水平气压梯度力小，风小。' : '同样的等压线，近地面有摩擦力，风比高空小，还斜穿等压线。'); }; say();
        const s = slider({ label: '等压线', min: .6, max: 1.6, step: .05, value: 1, marks: [[.6, '疏'], [1, '中等'], [1.6, '密']], format: (x) => (x > 1.2 ? '密' : x < .8 ? '疏' : '中等'), onInput: (x) => { G = x; both((m) => m.set({ G: x })); p.seek(1); say(); } });
        const seg = hemiSeg((x) => { both((m) => m.set({ hemi: x })); p.play(0); }); ctx.shell.controls(v, h('div.grid.c2.duo', null, a, b), s, seg, p.el); p.play(0); return ctx.shell.on('reset', () => { G = 1; s.set(1); seg.put(1); both((m) => m.set({ G: 1, hemi: 1 })); say(); p.play(0); });
      },
    },
    {
      title: '转一转等压线：\n风向跟着变', text: '<p>先找水平气压梯度力，由高压指向低压。再按南、北半球，把风向往左或往右偏。</p>',
      enter() {
        const { stage, shell } = ctx; scene({ lat: 56 }); cur = sheet({ o: { k: ROUGH.land }, show: ['press', 'coriolis', 'friction'], turn: true, title: '近地面' }); const p = flow();
        const s = slider({ label: '转动等压线', min: -180, max: 180, step: 1, value: 0, marks: [[-90, '向左'], [0, '不转'], [90, '向右']], format: (x) => `${Math.abs(x)}°`, onInput: (x) => { cur.rotate(x); p.seek(1); } }), seg = hemiSeg((x) => { cur.set({ hemi: x }); p.play(0); });
        const layer = (x) => { cur.show = x ? ['press', 'coriolis'] : ['press', 'coriolis', 'friction']; cur.level(x ? 700 : 1004, x ? '高空' : '近地面'); cur.set({ k: x ? 0 : ROUGH.land }); };
        const high = segmented([[0, '近地面'], [1, '高空']], 0, (x) => { layer(x); p.play(0); });
        // 手指在图上画圈，整张图跟着转
        const plane = new stage.THREE.Plane(new stage.THREE.Vector3(0, 1, 0), -cur.y), hit = new stage.THREE.Vector3(); let last = null;
        stage.grab({ reach: 70, xy: () => stage.project(new stage.THREE.Vector3(0, cur.y, 0)), start() { last = null; }, move(x, y) { if (!stage.rayAt(x, y).intersectPlane(plane, hit) || Math.hypot(hit.x, hit.z) < .1) return; const a = Math.atan2(hit.z, hit.x) * 180 / Math.PI; if (last !== null) { const to = wrapF(cur.ang + a - last); cur.rotate(to); s.set(Math.round(to)); p.seek(1); } last = a; } });
        shell.controls(h('p.tip', null, '用手指在图上画圈，也能转动等压线。'), s, high, seg, p.el); p.play(0); return shell.on('reset', () => { s.set(0); seg.put(1); high.put(0); cur.rotate(0); cur.set({ hemi: 1 }); layer(0); p.play(0); });
      },
    },
  ],
};
