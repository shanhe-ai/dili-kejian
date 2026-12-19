import { h, button, toggle, slider, grid, segmented } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import * as C from '../calc.js';
import * as F from '../flat.js';
import { ctx, auto, TERM, C_DAY, C_NIGHT, C_EQ, C_LAT, C_LON, C_SUN, sunRays, sunClock, yearControl, plot, panel, rows, corner, liveFlat, MONTHS } from '../common.js';

const E = C.EPS, SIDE = { lat: 14, fit: .72, offX: -9 };
/** 太阳在右，晨昏线、某条纬线的昼弧和夜弧都按几何关系实时画 */
function lit({ lat = 40, dec = E, view = SIDE, rays = true, len, label = true, arcs = true, term = true, spin = 5 } = {}) {
  const { stage } = ctx, c = sunClock({ bj: 9, dec }), o = { lat, c, spin }; stage.base({ uLight: 1 }); stage.home({ ...view, lon: c.lonFor(9) }); stage.axis({ len: 1.2 });
  if (rays) c.rays = sunRays(c.dir, { len, label });
  const line = (color, width, ghost) => stage.line({ path: [[0, 0], [0, 1]] }, { color, width, r: 1.008, ghost, order: 4 });
  const day = arcs && line(C_DAY, 11, .38), night = arcs && line('#6f8fe8', 11, .38), dawn = term && line('#ff9c5a', 6, 0), dusk = term && line('#c58bea', 6, 0);
  const P = (la, a, b) => Array.from({ length: 61 }, (_, i) => [la, a + (b - a) * i / 60]);
  const at = (a) => (v) => v.set(...G.llToVec(o.lat, c.sun + a(), 1.01));
  const H = () => C.dayLen(o.lat, c.dec) * 7.5;
  const ld = arcs && stage.label({ text: '昼弧', cls: 'tag', color: C_DAY, textColor: '#2a1e00', occlude: true, at: at(() => -Math.max(12, Math.min(H() * .5, 45))) }), ln = arcs && stage.label({ text: '夜弧', cls: 'tag', color: '#2d4a86', textColor: '#fff', occlude: true, at: at(() => -Math.min(168, (H() + 180) / 2)) });
  if (term) stage.label({ text: '晨线', cls: 'small', color: '#ffb98c', occlude: true, at: (v) => { const p = termPoint(-1, c.dec, c.sun, -42); v.set(...G.llToVec(p[0], p[1] - 9, 1.01)); } });
  if (term) stage.label({ text: '昏线', cls: 'small', color: '#dcb6f5', occlude: true, at: (v) => { const p = termPoint(1, c.dec, c.sun, -42); v.set(...G.llToVec(p[0], p[1] + 9, 1.01)); } });
  o.H = H; o.draw = () => {
    if (arcs) {
      const a = H(), s = c.sun; day.obj.visible = a > .01; day.ghost.visible = a > .01; night.obj.visible = night.ghost.visible = a < 179.99;
      if (a > .01) day.set({ path: P(o.lat, s - a, s + a) }); if (a < 179.99) night.set({ path: P(o.lat, s + a, s + 360 - a) }); ld.shown = a > 4; ln.shown = a < 176;
    }
    if (term) [[dawn, -1], [dusk, 1]].forEach(([l, k]) => l.set({ path: Array.from({ length: 46 }, (_, i) => termPoint(k, c.dec, c.sun, -90 + i * 4)) }));
  };
  c.onChange = o.draw; stage.tick((dt) => { if (o.spin && !o.hold) stage.rig.lon -= dt * o.spin; }); return o;
}
/** 晨昏线上的一点。k：-1 晨线，1 昏线；t：从南端（-90）到北端（90） */
function termPoint(k, dec, sun, t) {
  const a = t * G.D2R, d = dec * G.D2R, N = [-Math.sin(d), Math.cos(d), 0], v = [N[0] * Math.sin(a), N[1] * Math.sin(a), k * -Math.cos(a)]; // 以太阳经度为 0° 的坐标
  const p = G.vecToLl(v); return [p.lat, p.lon + sun];
}
const snap = (v) => { const a = Math.abs(v); return a === 66 ? Math.sign(v) * 66.5667 : a === 23 ? Math.sign(v) * E : v; }; // 停在极圈和回归线的准确纬度
const circles = (o, list = [[66.5667, '北极圈'], [E, '北回归线'], [0, '赤道'], [-E, '南回归线'], [-66.5667, '南极圈']]) => list.forEach(([l, n]) => { const { stage } = ctx; stage.line({ lat: l }, { color: l ? '#e6eefb' : C_EQ, width: l ? 2.5 : 4, opacity: .8 }); if (o) stage.label({ text: n, cls: 'small leftside', at: (v) => v.set(...G.llToVec(l, stage.rig.lon - 90, 1.03)) }); });
const riseSet = (L) => (L >= 24 ? ['不落', '极昼'] : L <= 0 ? ['不升', '极夜'] : [C.hm(C.sunrise(L)), C.hm(24 - C.sunrise(L))]);
const CURVE = [[0, '赤道', C_EQ], [40, '40°N', C_LAT], [-40, '40°S', C_LON], [66.5667, '北极圈', '#c9a6ff']];
const yearPts = (lat) => Array.from({ length: 122 }, (_, i) => [1 + i * 3, C.dayLen(lat, C.decSmooth(1 + i * 3))]);
const HOURS = [[0, '0'], [6, '6'], [12, '12'], [18, '18'], [24, '24时']];
const rule = (dec) => (Math.abs(dec) < .3 ? '全球昼夜平分' : `${dec > 0 ? '越往北' : '越往南'}，白昼越长`);

// ---------- 平面图：侧视和俯视并排，跟着当前的日期和纬度 ----------
const cur = { dec: E, lat: 40, day: TERM('summer').day };
const { svg, text, SOFT } = F;
function pairFlat() {
  const { dec, lat, day } = cur, north = lat >= 0;
  return svg(F.sideView({ cx: 265, cy: 400, r: 185, dec, lat }) + F.poleView({ cx: 890, cy: 400, r: 185, dec: dec, lat, north }) + text(265, 700, '侧视图', { w: 700, size: 34 }) + text(890, 700, north ? '北极上空俯视' : '南极上空俯视', { w: 700, size: 34 })
    + `<path d="M190 782h60" stroke="${F.DAYC}" stroke-width="9"/><path d="M400 782h60" stroke="${F.NIGHTC}" stroke-width="9"/>` + text(265, 782, '昼弧', { anchor: 'start', size: 32 }) + text(475, 782, '夜弧', { anchor: 'start', size: 32 }) + text(610, 782, `${C.latText(lat, false)} 昼弧 ${C.arcText(lat, dec)}，昼长 ${C.dayText(lat, dec, day)}`, { anchor: 'start', size: 34, w: 700 })
    + text(630, 852, '昼弧每 15° 是 1 小时。虚线圈是回归线和极圈，太阳光从右侧照来', { size: 30, c: SOFT }), `${C.dateText(day)}${C.termOf(day) ? `（${C.termOf(day).name}）` : ''}光照图`);
}
function seasonFlat() {
  const X = (d) => 170 + (d - 1) / 364 * 960, Y = (v) => 690 - v / 24 * 540; let s = '';
  for (let v = 0; v <= 24; v += 4) s += F.line(170, Y(v), 1130, Y(v), v === 12 ? F.RED : '#b8c4d3', v === 12 ? 3 : 2, v === 12 ? '' : '6 6') + text(150, Y(v), `${v}`, { size: 30, anchor: 'end' });
  C.TERMS.forEach((t) => { s += F.line(X(t.day), 150, X(t.day), 690, '#b8c4d3', 2, '6 6') + text(X(t.day), 726, t.name, { size: 32, w: 700 }); });
  [[66.5667, '北极圈', '#7a4fc0'], [40, '40°N', '#d06a1c'], [0, '赤道', F.RED], [-40, '40°S', '#1f78c1']].forEach(([l, n, c]) => { const p = yearPts(l); s += `<path d="${p.map((q, i) => `${i ? 'L' : 'M'}${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="6"/>`; const v = C.dayLen(l, C.decSmooth(l < 0 ? 356 : 173)); s += text(X(l < 0 ? 330 : l > 60 ? 218 : l ? 173 : 25), Y(v) + (l === 0 ? -26 : l > 60 ? 60 : -30), n, { size: 32, w: 700, c, halo: true }); });
  s += F.line(X(cur.day), 150, X(cur.day), 690, '#1c2b40', 4);
  return svg(s + text(120, 110, '昼长（小时）', { size: 30, anchor: 'start' }) + text(630, 790, '直射点向北移，北半球昼渐长；向南移，北半球昼渐短', { size: 34, w: 700 }) + text(630, 850, '赤道全年昼夜平分；南、北半球的变化相反', { size: 32, c: SOFT }), '昼长的季节变化');
}

// ---------- 读光照图：点图上的某一处，说明它的意思 ----------
const L1 = { cx: 265, cy: 400, r: 185 }, P1 = { cx: 890, cy: 400, r: 185 };
const PARTS = [['sun', '直射点'], ['term', '晨昏线'], ['arc', '昼弧'], ['polar', '极昼极夜']];
/** 在侧视图和俯视图上把 part 描出来；返回 [svg, 说明] */
function reading(part) {
  const { dec, lat, day } = cur, eq = Math.abs(dec) < .3, a = F.orb({ ...L1, lat: 0, lon: -90, tilt: dec }), b = F.orb({ ...P1, lat: 90, lon: -90 }), k = 90 - Math.abs(dec), t = C.termOf(day), L = C.dayLen(lat, dec); let s = '', m = '';
  const way = (o, f, n, c, w = 9) => { let p = ''; for (let i = 0; i <= n; i++) { const q = o.at(...f(i / n)); p += `${p ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; } return `<path d="${p}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`; };
  const dot = (p, c = F.RED) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="15" fill="${c}" stroke="#fff" stroke-width="5"/>`;
  if (part === 'sun') {
    const p = a.at(dec, 0), q = b.at(dec, 0); s = dot(p) + (dec > -.3 ? dot(q) : ''); m = `正中间那条光线垂直照到的地方是<b>直射点</b>，现在在 ${t ? C.latText(dec) : '约 ' + C.latText(dec, false)}${t ? `，是${t.name}${t.key === 'summer' || t.key === 'winter' ? '日' : ''}` : ''}。它的地方时是 12 时。`;
  } else if (part === 'term') {
    const T = (kk) => (v) => termPoint(kk, dec, 0, 90 * v); s = F.line(L1.cx, L1.cy - L1.r, L1.cx, L1.cy + L1.r, F.RED, 9); // 俯视图只画北半球的一半
    if (dec >= 0) s += way(b, T(-1), 40, '#d8362f') + way(b, T(1), 40, '#7a4fc0'); else s += way(b, (v) => termPoint(-1, dec, 0, 90 * v), 40, '#d8362f') + way(b, (v) => termPoint(1, dec, 0, 90 * v), 40, '#7a4fc0');
    s += text(P1.cx + 64, P1.cy + 120, '晨线', { c: '#d8362f', w: 700, size: 34, halo: true }) + text(P1.cx + 64, P1.cy - 120, '昏线', { c: '#7a4fc0', w: 700, size: 34, halo: true }); m = '昼半球和夜半球的分界线。顺着自转方向，由夜进入昼的是<b>晨线</b>，由昼进入夜的是<b>昏线</b>。它总和太阳光垂直。';
  } else if (part === 'arc') {
    const H = L * 7.5; if (L > 0) s = (lat >= 0 ? way(b, (v) => [lat, -H + 2 * H * v], 60, F.DAYC, 13) : '') + way(a, (v) => [lat, -H * v], 40, F.DAYC, 13); if (lat >= 0 && L > 0 && L < 24) s += dot(b.at(lat, -H), '#d8362f') + dot(b.at(lat, H), '#7a4fc0') + text(b.at(lat, -H).x + 46, b.at(lat, -H).y + 34, '日出', { w: 700, size: 30, halo: true }) + text(b.at(lat, H).x + 46, b.at(lat, H).y - 34, '日落', { w: 700, size: 30, halo: true });
    m = L >= 24 ? `${C.latText(lat, false)} 整圈都是<b>昼弧</b>，昼长 24 小时，是极昼。` : `${C.latText(lat, false)} 的昼弧约 ${C.arcText(lat, dec)}，÷15° 得<b>昼长</b>约 ${C.dayText(lat, dec)}。日出＝12 时－昼长的一半，约 ${C.hm(C.sunrise(L))}。`;
  } else if (!eq) {
    const n = dec > 0 ? 1 : -1, cap = (o, sg, c) => { let p = ''; for (let i = 0; i <= 180; i++) { const q = o.at(sg * k, i * 2); p += `${p ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; } return `<path d="${p}Z" fill="${c}" fill-opacity=".55" stroke="${c}" stroke-width="5"/>`; };
    const side = (sg, c) => { const p = []; for (let i = 0; i <= 30; i++) p.push(a.at(sg * (k + (90 - k) * 2 * i / 30 > 90 ? 180 - (k + (90 - k) * 2 * i / 30) : k + (90 - k) * 2 * i / 30), i <= 15 ? 0 : 180)); return `<path d="${p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('')}Z" fill="${c}" fill-opacity=".6" stroke="${c}" stroke-width="5"/>`; };
    s = side(n, F.DAYC) + side(-n, F.NIGHTC) + cap(b, 1, n > 0 ? F.DAYC : F.NIGHTC); const e = t ? C.dm(k) : `约 ${Math.round(k)}°`; m = `晨昏线与 ${e} 纬线相切。<b>${n > 0 ? '北' : '南'}极</b>一侧在切点以内整天在昼半球，是极昼；另一侧是极夜。`;
  } else m = '直射赤道时，晨昏线经过南、北两极，和经线重合。<b>全球昼夜平分</b>，没有极昼极夜。';
  return [s, m];
}
function readSheet(part) {
  const { dec, lat, day } = cur, [s, m] = reading(part), t = C.termOf(day);
  return [svg(F.sideView({ ...L1, dec, lat: part === 'arc' ? lat : undefined }) + F.poleView({ ...P1, dec, lat: part === 'arc' ? lat : undefined }) + s + text(L1.cx, 700, '侧视图', { w: 700, size: 34 }) + text(P1.cx, 700, '北极上空俯视', { w: 700, size: 34 }) + text(630, 800, '同一天的两种画法，太阳光都从右侧照来', { size: 32, c: SOFT }), `${C.dateText(day)}${t ? `（${t.name}）` : ''}光照图`), m];
}

export default {
  title: '昼夜长短的变化', card: '昼夜长短<br>的变化', question: '昼弧、夜弧，极昼、极夜，还有两种光照图',
  leave() { ctx.stage.setInset({}); },
  flat: (p) => (p === 3 || p === 4 ? seasonFlat() : p === 6 ? readSheet(cur.part || 'sun')[0] : pairFlat()),
  steps: [
    {
      title: '夏至日，越往北\n白天越长', text: '<p>从南极圈向北，白天越来越长，到北极圈达到 24 小时。北极圈以内都是极昼，不再变长。</p>',
      enter() {
        const { stage, shell } = ctx; Object.assign(cur, { dec: E, lat: 40, day: TERM('summer').day }); const o = lit({ lat: -60, dec: E }), r = rows([['昼长', C_DAY]]); circles(o);
        const show = () => { o.draw(); r.put(C.dayText(o.lat, E)); cur.lat = o.lat; sl.set(o.lat); liveFlat(); };
        const sl = slider({ label: '纬度', min: -90, max: 90, value: -60, ticks: [-66, -23, 0, 23, 66], marks: [[-66, '南极圈'], [0, '赤道'], [66, '北极圈']], format: (v) => C.latText(v, Math.abs(Math.abs(v) - 66.5667) < .01 || Math.abs(Math.abs(v) - E) < .01), onInput: (v) => { stage.tween('rise', 0, () => {}); o.lat = snap(v); show(); shell.redrawFlat(); } });
        const run = () => stage.tween('rise', 8, (t) => { o.lat = -75 + 160 * t; if (Math.abs(o.lat - 66.5) < .2) o.lat = 66.5667; show(); }, { done: shell.redrawFlat });
        shell.controls(r, sl, button('从南到北播放', run, { kind: 'primary' })); show(); auto(1.2, run);
      },
    },
    {
      title: '昼弧和夜弧', text: '<p>晨昏线把纬线圈分成<b>昼弧</b>和<b>夜弧</b>。昼弧每 15°，白天长 1 小时。</p>',
      enter() {
        const { stage, shell } = ctx; Object.assign(cur, { dec: E, lat: 40, day: TERM('summer').day }); const o = lit({ lat: 40, dec: E }); circles(null); Object.assign(corner('按几何关系计算，没有计入大气折射', true).style, { right: 'auto', left: '1rem' }); // 放在地球左下方，避开右侧的光线和“太阳光”
        const info = rows([['昼弧', C_DAY], ['昼长'], ['日出 / 日落']]), put = () => { o.c.dec = y.dec; Object.assign(cur, { dec: y.dec, lat: o.lat, day: y.day }); const L = C.dayLen(o.lat, y.dec), [a, b] = riseSet(L); info.put(C.arcText(o.lat, y.dec), C.dayText(o.lat, y.dec, y.day), L >= 24 || L <= 0 ? b : `${C.about(o.lat, y.dec, y.day)}${a} / ${b}`); o.draw(); shell.redrawFlat(); };
        const y = yearControl({ day: cur.day, buttons: false, play: false, onChange: () => put() });
        const sl = slider({ label: '纬度', min: -90, max: 90, value: 40, ticks: [-66, -23, 0, 23, 66], format: (v) => C.latText(v), onInput: (v) => { o.lat = snap(v); sl.fix(); put(); } }); sl.fix = () => { sl.querySelector('.slider-head b').textContent = C.latText(o.lat); };
        shell.controls(info, sl, y.slider, segmented([['s', '侧面'], ['n', '北极俯视'], ['p', '南极俯视']], 's', (k) => stage.view({ lat: { s: 14, n: 89, p: -89 }[k] }, 1.4))); put();
      },
    },
    {
      title: '同一天，昼长\n随纬度的变化', text: '<p>直射点在哪个半球，哪个半球就昼长夜短；越靠近那一侧的极点，白昼越长。</p>',
      enter() {
        const { shell } = ctx; Object.assign(cur, { dec: E, lat: 40, day: TERM('summer').day }); const o = lit({ lat: 40, view: { lat: 8, fit: .53, offX: -38 }, arcs: false, len: 1.5 }); circles(null);
        const pn = panel('昼长随纬度的变化（小时）', { right: 3, top: 6, width: 56, height: 76 }), v = h('div.verdict'), y = yearControl({ day: cur.day, onChange: () => draw() });
        const draw = () => {
          o.c.dec = y.dec; cur.dec = y.dec; cur.day = y.day; const pts = []; for (let l = -90; l <= 90; l += 1) pts.push([C.dayLen(l, y.dec), l]); const k = 90 - Math.abs(y.dec), on = Math.abs(y.dec) > .3, n = y.dec > 0;
          pn.draw(plot({ w: 530, ht: 660, x: { min: 0, max: 24, ticks: HOURS.map(([a, b]) => [a, b.replace('时', '')]) }, y: { min: -90, max: 90, ticks: [[90, '90°N'], [66.5667, '66°34′N'], [E, '23°26′N'], [0, '0°', C_EQ], [-E, '23°26′S'], [-66.5667, '66°34′S'], [-90, '90°S']] }, areas: on ? [{ x0: 0, x1: 24, y0: n ? k : -k, y1: n ? 90 : -90, c: C_DAY, o: .28 }, { x0: 0, x1: 24, y0: n ? -k : k, y1: n ? -90 : 90, c: '#000', o: .4 }] : [], lines: [{ pts, c: C_SUN, w: 7 }], pad: [20, 26, 50, 128], vline: undefined, notes: on ? [[12, n ? (k + 90) / 2 : -(k + 90) / 2, '极昼', C_DAY], [12, n ? -(k + 90) / 2 : (k + 90) / 2, '极夜', '#a9c0f5']] : [] }));
          v.textContent = rule(y.dec); shell.redrawFlat();
        };
        shell.controls(v, ...y.els); draw();
      },
    },
    {
      title: '直射点移动，\n昼长跟着变', text: '<p>直射点向北移，北半球白天变长；向南移，北半球白天变短。</p><p>直射点在北半球时，北半球昼长夜短。</p>',
      enter() {
        const { shell } = ctx, y = season([[40, '40°N', C_LAT]], TERM('summer').day), v = h('div.verdict'), W = TERM('winter').day, S = TERM('summer').day;
        const say = () => { const d = y.dec, T = C.termOf(y.day), k = T && T.key; v.textContent = k === 'summer' ? '北半球昼最长，夜最短' : k === 'winter' ? '北半球昼最短，夜最长' : `北半球${C.northward(y.day) ? '昼渐长' : '昼渐短'}，${T && Math.abs(d) < .01 ? '昼夜平分' : d > 0 ? '昼长夜短' : '昼短夜长'}`; }; y.then = say;
        const half = (k) => () => { y.go(k > 0 ? 1 : S, .1, () => y.go(k > 0 ? S : W, 7)); };
        shell.controls(v, y.slider, button('直射点向北移', half(1)), button('直射点向南移', half(-1))); half(-1)();
      },
    },
    {
      title: '一年里，各地\n昼长的变化', text: '<p>赤道全年昼夜平分。纬度越高，昼长一年里变化越大。南北半球相反。</p>',
      enter() {
        const y = season(CURVE, TERM('spring').day, true); ctx.shell.controls(y.toggles, ...y.els); y.start();
      },
    },
    {
      title: '极昼和极夜的范围', text: '<p>从极点开始，向低纬扩大。</p><p><b>边界纬度＝90°－直射点纬度</b></p>',
      enter() {
        const { stage, shell } = ctx, o = lit({ dec: E, arcs: false, view: { lat: 24, fit: .72, offX: -9 } }); circles(o); cur.lat = 70;
        const c = document.createElement('canvas'); c.width = 8; c.height = 1024; const g = c.getContext('2d'), lay = stage.layer(c, { opacity: .75, relief: .6 }), info = rows([['直射点', C_SUN], ['极昼', C_DAY], ['极夜', C_NIGHT]]);
        const draw = () => {
          const d = y.dec, t = C.termOf(y.day), k = 90 - Math.abs(d), on = Math.abs(d) > .25, n = d > 0, hh = Math.abs(d) / 180 * 1024; o.c.dec = d; cur.dec = d; cur.day = y.day; g.clearRect(0, 0, 8, 1024); if (on) { g.fillStyle = n ? '#ffd24a' : '#3b5fd0'; g.fillRect(0, 0, 8, hh); g.fillStyle = n ? '#3b5fd0' : '#ffd24a'; g.fillRect(0, 1024 - hh, 8, hh); } lay.update();
          const L = (s) => (t ? `${C.dm(k)}${s} 到极点` : `约 ${Math.round(k)}°${s} 到极点`); info.put(t ? C.latText(d) : `约 ${C.latText(d, false)}`, on ? L(n ? 'N' : 'S') : '没有', on ? L(n ? 'S' : 'N') : '没有'); liveFlat();
        };
        const y = yearControl({ day: TERM('summer').day, onChange: () => draw() }); shell.controls(info, y.slider, y.play, segmented([['s', '北侧'], ['p', '南侧']], 's', (k) => stage.view({ lat: k === 's' ? 24 : -24 }, 1.2))); draw(); auto(1.6, () => y.start());
      },
    },
    {
      title: '读光照图', text: '<p>点按钮，或者点图上的位置，看每一处表示什么。</p>',
      enter() {
        const { stage, shell } = ctx, p = stage.overlay(h('div.paper')), say = h('div.explain'); let part = 'sun'; stage.base({}); Object.assign(cur, { dec: E, lat: 40, day: TERM('summer').day });
        const draw = () => { cur.part = part; const [s, m] = readSheet(part); p.innerHTML = s; say.innerHTML = m; pick.put(part); shell.redrawFlat(); }, set = (k) => { part = k; draw(); }, cycle = () => { let n = 0; const next = () => { if (n >= PARTS.length) return; set(PARTS[n++][0]); auto(4, next, 'read'); }; next(); }, stop = () => stage.tween('read', 0, () => {});
        const bs = PARTS.map(([k, t]) => toggle(t, k === part, () => { stop(); set(k); })), pick = { put: (k) => bs.forEach((b, i) => b.put(PARTS[i][0] === k)) };
        p.addEventListener('pointerdown', (e) => { // 点图：离哪一处最近就讲哪一处
          const v = p.querySelector('svg'), m = v.getScreenCTM(); if (!m) return; const x = (e.clientX - m.e) / m.a, y = (e.clientY - m.f) / m.d; let best = 70, hit = null;
          const near = (k, px, py) => { const d = Math.hypot(px - x, py - y); if (d < best) { best = d; hit = k; } }, a = F.orb({ ...L1, lat: 0, lon: -90, tilt: cur.dec }), b = F.orb({ ...P1, lat: 90, lon: -90 }), H = C.dayLen(40, cur.dec) * 7.5;
          { const q = a.at(cur.dec, 0); near('sun', q.x, q.y); } if (cur.dec >= 0) { const q = b.at(cur.dec, 0); near('sun', q.x, q.y); } for (let i = -4; i <= 4; i++) near('term', L1.cx, L1.cy + i / 4 * L1.r); for (const k of [-1, 1]) for (let i = 0; i <= 5; i++) { const q = b.at(...termPoint(k, cur.dec, 0, 90 - i * 18)); near('term', q.x, q.y); }
          for (const s of [1, -1]) { const q = a.at(s * 82, 0); near('polar', q.x, q.y); } near('polar', P1.cx, P1.cy); for (let i = -4; i <= 4; i++) { const q = b.at(40, H * i / 4); near('arc', q.x, q.y); } for (let i = 0; i < 4; i++) { const q = a.at(40, -H * i / 4); near('arc', q.x, q.y); }
          if (hit) { stop(); set(hit); }
        });
        const y = yearControl({ day: cur.day, buttons: false, play: false, onChange: () => { Object.assign(cur, { dec: y.dec, day: y.day }); draw(); } });
        shell.controls(say, grid(2, bs), y.slider); cycle();
      },
    },
  ],
};

/** 上面是地球，下面是全年昼长曲线 */
function season(list, day, pick = false) {
  const { stage } = ctx; stage.setInset({ bottom: 10.8 + 37, top: 1 }); const lat = list.length > 1 ? list[1][0] : list[0][0], o = lit({ lat, view: { lat: 12, fit: .84, offX: -6 }, label: false }), pn = panel('', { left: 1, right: 3, bottom: 2.4, height: 35 }), on = list.map((c) => !pick || c[0] === 0 || c[0] === 40);
  const y = yearControl({ day, onChange: () => draw() }), pts = list.map((c) => yearPts(c[0]));
  const draw = () => {
    o.c.dec = y.dec; Object.assign(cur, { dec: y.dec, day: y.day }); liveFlat(); const show = list.map((c, i) => ({ c, i })).filter((x) => on[x.i]);
    pn.draw(plot({ w: 1230, ht: 330, x: { min: 1, max: 366, ticks: MONTHS }, y: { min: 0, max: 24, ticks: [[0, '0'], [6, '6'], [12, '12', '#ffffff'], [18, '18'], [24, '24 时']] }, lines: show.map(({ c, i }) => ({ pts: pts[i], c: c[2] })), vline: y.day, dots: show.map(({ c }) => [y.day, C.dayLen(c[0], y.dec), c[2]]), pad: [18, 256, 50, 92], notes: show.map(({ c }, k) => [366, 24 - (k + .6) * 24 / Math.max(3, show.length), `${c[1]} ${C.about(c[0], y.dec, y.day)}${C.dayLen(c[0], y.dec).toFixed(1)} 时`, c[2], 14, 0, 'start']) })); o.draw(); if (y.then) y.then();
  };
  if (pick) y.toggles = grid(2, list.map((c, i) => toggle(c[1], on[i], (v) => { on[i] = v; if (v) o.lat = c[0]; draw(); }, { color: c[2] })));
  draw(); return y;
}
