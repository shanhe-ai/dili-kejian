import { h, button, slider, segmented, readout } from '../../../shared/shell/ui.js';
import { chart, axes, pair } from '../../../shared/charts/charts.js';
import { wrapLon, formatLat } from '../../../shared/globe/geo.js';
import { ctx, C, regionLabels, climatePanel, centerLon, unfoldUp, flatOk, fitBox, note, player, round, tour, verdict } from '../common.js';
import { STATION, WALK, ZONAL } from '../assets/data.js';

const base = (v) => { const { stage } = ctx; centerLon(0); stage.base({}); stage.home({ lat: 20, lon: 60, fit: .74, offX: -31, ...v }); };
const SRC = '1991—2020 年平均';
/** 两个真实台站并排，同一刻度 */
function evidence(a, b, na, nb, { rainOnly } = {}) {
  const A = STATION[a], B = STATION[b], ax = axes(rainOnly ? [{ rain: A.rain }, { rain: B.rain }] : [A, B]);
  const mk = (s, t) => chart({ w: 620, h: 860, title: t[0], note: t[1], temp: rainOnly ? undefined : s.temp, rain: s.rain, tAxis: ax.t, rAxis: ax.r }), x = mk(A, na), y = mk(B, nb);
  const el = ctx.stage.overlay(h('div.chart-fill', null, pair(x, y))); x.play({ each: .06 }); y.play({ each: .06 }); return el;
}
/** 真实资料的开关按钮 */
function proof(make, label = '看两个真实台站') { let el = null, was = false; const b = button(label, () => flip()), flip = () => { const { app } = ctx.shell; if (el) { el.remove(); el = null; b.set(label); app.classList.toggle('no-view', was); } else { was = app.classList.contains('no-view'); app.classList.add('no-view'); el = make(); b.set('回到上一个画面'); } }; b.close = () => { if (el) flip(); }; return b; } // 拖滑块或播放时先收起

// 沿 48°N 离大西洋岸的距离。前后各取 2.5° 平均，去掉个别山地的影响
const INLAND = (() => {
  const L = WALK.lat.filter((e) => e[1] && e[0] < 88), o = [], x0 = L[0][0];
  for (let i = 0; i < L.length; i++) { const w = L.filter((e) => Math.abs(e[0] - L[i][0]) <= 2.5), m = (k) => Array.from({ length: 12 }, (_, j) => C.avg(w.map((e) => e[k][j]))); o.push({ lon: L[i][0], km: (L[i][0] - x0) * 74.4, temp: m(1), rain: m(2) }); }
  return o;
})();

// ---------- 剖面画面 ----------
const DEFS = `<defs><linearGradient id="sk4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16407a"/><stop offset="1" stop-color="#a9cfe8"/></linearGradient>
<linearGradient id="mt4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a9389"/><stop offset=".3" stop-color="#8d8577"/><stop offset=".52" stop-color="#7d8a58"/><stop offset=".75" stop-color="#4f7f45"/><stop offset="1" stop-color="#3d6b38"/></linearGradient></defs>`;
/** 一座山，高度对应温度。low、high：山脚和山顶的海拔（米） */
function mountain(box, { low, high, warm }) {
  const r = box.getBoundingClientRect(), H = 912, W = Math.max(600, Math.round(H * r.width / r.height)), y0 = 800, y1 = 150, Y = (m) => y0 - (m - low) / (high - low) * (y0 - y1); let seed = 5; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  const peak = W * .56, prof = []; for (let i = 0; i <= 44; i++) { const x = W * (-.04 + 1.08 * i / 44), d = Math.abs(x - peak) / (W * .56), k = Math.pow(Math.max(0, 1 - d), 1.35); prof.push([x, i === 25 ? y1 : y0 - k * (y0 - y1) + (rnd() - .5) * 34 * Math.min(1, d * 3)]); } prof[Math.round((.56 + .04) / 1.08 * 44)] = [peak, y1];
  const hill = (a, b, c) => { let d = `M0 ${H}`; for (let i = 0; i <= 30; i++) d += `L${W * i / 30} ${(a + Math.sin(i * .9 + c) * b + Math.sin(i * 2.3 + c) * b * .4).toFixed(1)}`; return d + `L${W} ${H}Z`; };
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${DEFS}<rect x="-2000" y="-1500" width="6000" height="1501" fill="#16407a"/><rect x="-2000" width="6000" height="${H}" fill="url(#sk4)"/><path d="${hill(640, 46, 1)}" fill="#7f9fb4" opacity=".7"/><path d="M${prof.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}L${W} ${H}L0 ${H}Z" fill="url(#mt4)"/><linearGradient id="sn4" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f6fafd"/><stop offset=".6" stop-color="#e6edf3"/><stop offset="1" stop-color="#e6edf3" stop-opacity="0"/></linearGradient><path class="sn" d="M${prof.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}L${W} ${H}L0 ${H}Z" fill="url(#sn4)"/><path d="M${peak} ${y1}L${prof.slice(26, 45).map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}L${W} ${H}L${peak - 40} ${H}L${peak + 30} 560L${peak - 18} 380Z" fill="#0b2036" opacity=".2"/><path d="${hill(820, 10, 2)}" fill="#33602f"/><g class="m"></g><text x="${W - 18}" y="${H - 22}" font-size="28" fill="#e6f2da" text-anchor="end">示意图，未按真实比例</text></svg>`;
  fitBox(box, W, H);
  const g = box.querySelector('.m'), chip = (x, y, t, c, tc = '#fff', size = 40) => { const w = t.length * size * .62 + 40; return `<rect x="${x - w / 2}" y="${y - size * .8}" width="${w}" height="${size * 1.6}" rx="14" fill="${c}"/><text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="${tc}" text-anchor="middle" dominant-baseline="central">${t}</text>`; };
  const xAt = (y) => { let best = prof[0]; for (const p of prof) if (p[0] <= peak && Math.abs(p[1] - y) < Math.abs(best[1] - y)) best = p; return best[0]; };
  return { Y, draw(m, t, foot = warm) {
    const zero = low + foot / C.LAPSE * 100, sg = box.querySelector('#sn4'), sy = Math.min(H, Y(zero)); // 气温低于 0 ℃ 的高度以上才有积雪
    box.querySelector('.sn').style.display = zero < high ? '' : 'none'; sg.setAttribute('y1', Math.min(y1, sy - 60)); sg.setAttribute('y2', sy + 20);
    const y = Y(m), x = Math.max(60, xAt(y)), tx = Math.min(W - 160, x + 160); let s = '';
    for (let a = Math.ceil(low / 500) * 500; a <= high; a += 500) if (Math.abs(Y(a) - y) > 34 || x > 170) s += `<line x1="0" x2="26" y1="${Y(a)}" y2="${Y(a)}" stroke="#fff" stroke-width="4"/><text x="34" y="${Y(a)}" font-size="28" font-weight="600" fill="#fff" dominant-baseline="central" stroke="#16324e" stroke-width="6" paint-order="stroke">${a} 米</text>`;
    s += chip(W * .22 + 20, y0 + 46, `山脚 ${round(foot)} ℃`, '#d8362f') + `<line x1="${x}" x2="${W}" y1="${y}" y2="${y}" stroke="#ffc846" stroke-width="4" stroke-dasharray="14 10"/><circle cx="${x}" cy="${y}" r="20" fill="#ffc846" stroke="#fff" stroke-width="6"/>` + (m > low + 60 ? chip(tx + 30, Math.max(46, y - 48), `${round(t, 1)} ℃`, '#ffc846', '#231a02', 46) : '');
    g.innerHTML = s;
  } };
}

// 夏威夷岛沿 19.8°N 的真实地形剖面（NOAA ETOPO，取样 0.1°），自西向东
const HAWAII = [-132, 71, 445, 894, 1212, 2039, 3609, 2867, 1661, 879, 101, -331];
function island() {
  const { stage } = ctx, box = stage.overlay(h('div.scene-box')), W = 1260, H = 912, sea = 730, st = { east: true, k: 1 }, N = 96;
  const at = (f) => { const x = f * (HAWAII.length - 1), i = Math.min(HAWAII.length - 2, Math.floor(x)), t = x - i, g = (j) => HAWAII[Math.max(0, Math.min(HAWAII.length - 1, j))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), m0 = (c - a) / 2, m1 = (d - b) / 2; return (2 * t ** 3 - 3 * t ** 2 + 1) * b + (t ** 3 - 2 * t ** 2 + t) * m0 + (3 * t ** 2 - 2 * t ** 3) * c + (t ** 3 - t ** 2) * m1; };
  const X = (f) => 40 + f * (W - 80), top = (f) => sea - (at(f) > 0 ? at(f) * .112 * st.k : at(f) * .2); let peak = 0; for (let i = 0; i <= N; i++) if (at(i / N) > at(peak)) peak = i / N;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${DEFS}<rect x="-2000" y="-1500" width="6000" height="1501" fill="#16407a"/><rect x="-2000" width="6000" height="${H}" fill="url(#sk4)"/><rect x="-2000" y="${sea}" width="6000" height="${H - sea}" fill="#1d6ba6"/><defs><linearGradient id="cl4" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#e3eaf2"/><stop offset="1" stop-color="#8d9db0"/></linearGradient><clipPath id="cc4"><rect x="-200" y="-200" width="1700" height="100"/></clipPath></defs><g class="cl"><g clip-path="url(#cc4)" fill="url(#cl4)"></g></g><linearGradient id="mi4" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${sea - 3609 * .112}" y2="${H}"><stop offset="0" stop-color="#f6fafd"/><stop offset=".13" stop-color="#e6ecf2"/><stop offset=".22" stop-color="#8d8577"/><stop offset=".4" stop-color="#7d8a58"/><stop offset=".62" stop-color="#4f7f45"/><stop offset="1" stop-color="#3d6b38"/></linearGradient><path class="ld" fill="url(#mi4)"/><g class="fx"></g><g class="tg"></g><text x="${W - 18}" y="${H - 22}" font-size="28" fill="#dcecf8" text-anchor="end">地形为夏威夷岛真实剖面，高度已夸大；云和雨为示意</text></svg>`;
  fitBox(box, W, H);
  const q = (s) => box.querySelector(s), air = Array.from({ length: 42 }, () => ({ f: Math.random() * 1.2 - .1, o: Math.random() })), drops = Array.from({ length: 90 }, () => ({ u: Math.random(), y: Math.random() })); let time = 0;
  const puffs = Array.from({ length: 34 }, (_, i) => { const u = (i * .6180339 + .03) % 1, v = (i * .4142135) % 1; return { u, a: i * 1.7, r: 46 + 42 * (1 - Math.abs(u - .4)) * (.5 + .5 * v), h: 10 + 120 * v * (1 - Math.abs(u * 1.6 - .7)) }; }), cloudBase = () => sea - (sea - top(peak)) * .46;
  const tag = (x, y, t, c) => `<rect x="${x - 176}" y="${y - 38}" width="352" height="76" rx="16" fill="${c}"/><text x="${x}" y="${y + 2}" font-size="42" font-weight="700" fill="#0b1c2c" text-anchor="middle" dominant-baseline="central">${t}</text>`;
  const land = () => { let d = `M${X(0)} ${H}`; for (let i = 0; i <= N; i++) d += `L${X(i / N).toFixed(1)} ${top(i / N).toFixed(1)}`; q('.ld').setAttribute('d', d + `L${X(1)} ${H}Z`); const yb = cloudBase(), gr = q('#cl4'); gr.setAttribute('y1', yb - 230); gr.setAttribute('y2', yb + 4); q('#cc4 rect').setAttribute('height', yb + 200); const ww = st.east ? .8 : .19, lw = st.east ? .19 : .8, flat = st.k < .15; q('.tg').innerHTML = tag(X(ww), 812, flat ? '没有迎风坡' : '迎风坡，多雨', '#7fd4ff') + tag(X(lw), 812, flat ? '没有背风坡' : '背风坡，少雨', '#f2cf8d') + `<text x="60" y="60" font-size="36" font-weight="700" fill="#fff">西</text><text x="${W - 60}" y="60" font-size="36" font-weight="700" fill="#fff" text-anchor="end">东</text>`; };
  stage.tick((dt) => {
    time += dt; const dir = st.east ? -1 : 1; let s = '';
    const lift = (f, o) => Math.min(top(Math.max(0, Math.min(1, f))), sea) - 60 - o * 190; // 气流贴着山坡升降
    for (const p of air) { p.f += dir * dt * .11; if (p.f > 1.1) p.f = -.1; if (p.f < -.1) p.f = 1.1; const up = st.k < .15 || (st.east ? p.f > peak : p.f < peak), e = Math.min(1, (p.f + .1) * 8, (1.1 - p.f) * 8); let d = ''; for (let i = 0; i < 7; i++) { const f = p.f - dir * i * .012; d += `${i ? 'L' : 'M'}${X(f).toFixed(1)} ${lift(f, p.o).toFixed(1)}`; } s += `<path d="${d}" fill="none" stroke="${up ? '#dff4ff' : '#ffe2ae'}" stroke-width="7" stroke-linecap="round" opacity="${(.75 * e).toFixed(2)}"/>`; }
    // 云底是平的：湿润空气升到这个高度才凝结。云画在山的后面，雨从云底落到坡上
    const yb = cloudBase(), out = st.east ? 1 : 0, n = Math.round(drops.length * Math.min(1, st.k * 1.3)); let edge = peak; while (edge > 0 && edge < 1 && top(edge) < yb) edge -= dir * .01;
    if (st.k > .12) for (let i = 0; i < n; i++) { const r = drops[i]; r.y += dt * 1.5; if (r.y > 1) { r.y = 0; r.u = Math.random(); } const f = edge + (out - edge) * .88 * r.u, g = Math.min(top(f), sea), y = yb + (g - yb) * r.y; if (g - y > 6) s += `<line x1="${X(f).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(X(f) + dir * 5).toFixed(1)}" y2="${Math.min(g, y + 26).toFixed(1)}" stroke="#2a72bd" stroke-width="5" stroke-linecap="round" opacity=".8"/>`; }
    q('.fx').innerHTML = s;
    let c = ''; const x0 = X(peak) - dir * 10, x1 = X(st.east ? .97 : .03);
    for (const p of puffs) { const x = x0 + (x1 - x0) * p.u + 9 * Math.sin(time * .35 + p.a), R = p.r * (.4 + .6 * st.k) * (1 + .04 * Math.sin(time * .6 + p.a * 3)); c += `<circle cx="${x.toFixed(1)}" cy="${(yb - p.h * (.4 + .6 * st.k) * (1 - .45 * p.u)).toFixed(1)}" r="${R.toFixed(1)}"/>`; }
    q('.cl g').innerHTML = c; q('.cl').setAttribute('opacity', Math.max(0, Math.min(1, (st.k - .1) * 3)).toFixed(2));
  });
  land(); return { set(o) { Object.assign(st, o); land(); } };
}

export default {
  title: '影响气候的三个因素', card: '影响气候的<br>三个因素', question: '纬度位置、海陆位置和地形，让各地的气候不一样。', flat: true, onFlat: unfoldUp(),
  steps: [
    {
      title: '第一个因素：\n纬度位置', text: '<p>纬度低，获得的光热多，气温高；纬度高，获得的光热少，气温低。赤道附近云雨多，气温和 10°—20° 的地方差不多；从整体看，纬度越高，气温越低。</p>',
      enter() {
        const { stage, shell } = ctx; base({ lat: 10 }); regionLabels(['南极洲', '太平洋', '大洋洲', '非洲']); let la = 5;
        const ring = stage.line({ lat: 5 }, { color: '#ffc846', width: 8, ghost: .25 }), tag = stage.label({ text: '', lat: 5, lon: 30, cls: 'tag up', color: '#ffc846', textColor: '#231a02', edge: -.2 }), p = climatePanel({ tAxis: { min: -30, max: 30, step: 10 }, rain: undefined }), y = readout('年平均气温', '', { unit: '℃', color: '#ff8a80' });
        stage.line({ lat: 0 }, { color: '#ff5f57', width: 4, opacity: .8 });
        const put = (v) => { la = v; const T = ZONAL[v]; ring.set({ lat: v }); tag.lat = v; tag.set(formatLat(v)); sl.set(v); y.set(round(C.avg(T))); p.put({ title: `${formatLat(v)} 一圈的平均`, where: '海洋和陆地，前后 5° 平均', temp: T }); if (!stage.unfolded) stage.rig.lat += (Math.max(6, v * .55) - stage.rig.lat) * .2; };
        const sl = slider({ label: '纬度', min: 0, max: 80, value: 5, format: (v) => formatLat(v), marks: [[0, '赤道'], [23.5, '北回归线'], [66.5, '北极圈']], ticks: [0, 23.5, 66.5], onInput: (v) => { play.stop(); pf.close(); put(Math.round(v)); } }), play = player(() => { put(la + 1); return la < 80; }, { label: '从赤道往北走', sec: .09, begin: () => { pf.close(); put(0); } }), pf = proof(() => { play.stop(); return evidence('singapore', 'barrow', ['新加坡，1°N', SRC], ['巴罗，71°N', SRC]); }, '看两个台站');
        stage.grab({ reach: 7, start: () => play.stop(), xy: () => (tag.visible ? tag.xy : null), move(x, yy) { const q = stage.pick(x, yy); if (q) put(Math.round(Math.max(0, Math.min(80, q.lat)))); } });
        shell.controls(y, sl, h('div.grid.c2', null, play, pf)); put(0); play.start(2);
      },
    },
    {
      title: '第二个因素：\n海陆位置', text: '<p>纬度不变，只改变离海的远近。距海近，降水多，气温变化小；距海远，降水少，气温变化大。</p>',
      enter() {
        const { stage, shell } = ctx; base({ lat: 40, lon: 30 }); regionLabels(['南极洲', '太平洋', '南美洲', '大洋洲', '北美洲', '亚洲']); stage.lines([INLAND.map((e) => [48, e.lon])], { color: '#ffffff', width: 6, order: 4 });
        const pin = stage.label({ text: '', lat: 48, lon: INLAND[0].lon, cls: 'dot strong', color: '#ffc846' }), p = climatePanel({ tAxis: { min: -20, max: 30, step: 10 }, rAxis: { min: 0, max: 125, step: 25 } }), a = readout('年降水量', '', { unit: '毫米', color: '#6db8f2' }), b = readout('气温年较差', '', { unit: '℃', color: '#ff8a80' });
        const put = (km) => { const e = INLAND.reduce((x, y) => (Math.abs(y.km - km) < Math.abs(x.km - km) ? y : x)); pin.lon = e.lon; pin.set(`${Math.round(e.km / 100) * 100} 千米`); stage.touch(); sl.set(km); a.set(Math.round(C.sum(e.rain) / 10) * 10); b.set(round(C.spread(e.temp))); p.put({ title: e.km < 60 ? '大西洋岸边' : `离大西洋约 ${Math.round(e.km / 100) * 100} 千米`, where: '48°N，前后 2.5° 的平均', temp: e.temp, rain: e.rain }); if (!stage.unfolded) stage.rig.lon += wrapLon(e.lon + 16 - stage.rig.lon) * .15; };
        const sl = slider({ label: '离大西洋', min: 0, max: Math.floor(INLAND[INLAND.length - 1].km / 100) * 100, step: 50, value: 0, format: (v) => `${Math.round(v / 100) * 100} 千米`, ends: ['海边', '内陆深处'], onInput: (v) => { play.stop(); pf.close(); put(v); } }), end = Math.floor(INLAND[INLAND.length - 1].km / 100) * 100, play = player(() => { put(Math.min(end, sl.value + 50)); return sl.value < end; }, { label: '从海边走到内陆', sec: .08, begin: () => { pf.close(); put(0); } }), pf = proof(() => { play.stop(); return evidence('valentia', 'astana', ['瓦伦西亚岛（爱尔兰）', '海边，51.9°N，' + SRC], ['阿斯塔纳', '内陆，51.2°N，' + SRC]); });
        shell.controls(h('div.readout.pair', null, a, b), sl, play, pf); [a, b].forEach((e) => { e.style.padding = 0; }); put(0); play.start(2); note('资料：Beck 等（2023），CC BY 4.0').classList.add('left');
      },
    },
    {
      title: '第三个因素：地形\n海拔越高，气温越低', text: '<p>海拔每升高 100 米，气温约下降 0.6 ℃。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const box = stage.overlay(h('div.scene-box')), m = mountain(box, { low: 0, high: 2500, warm: 25 }), res = verdict(); let a = 0, w = 25;
        const f1 = (v) => round(v, Math.abs(v - Math.round(v)) < .05 ? 0 : 1), num = (v) => String(v).replace(/(\d)(\d{3})$/, '$1 $2'), draw = () => { const t = C.cooler(w, a), n = a / 100; m.draw(a, t, w); s1.set(a); s2.set(w); res.put(`${w} − ${f1(n * C.LAPSE)} = ${f1(t)} ℃`, `${n} 个 100 米，每 100 米降 0.6 ℃`); };
        const s1 = slider({ label: '海拔', min: 0, max: 2500, step: 100, value: 0, format: (v) => `${num(v)} 米`, ends: ['山脚', '山顶'], onInput: (v) => { play.stop(); a = v; draw(); } }), s2 = slider({ label: '山脚气温', min: 5, max: 35, value: 25, format: (v) => `${v} ℃`, onInput: (v) => { w = v; draw(); } });
        const play = player(() => { a = Math.min(2500, a + 100); draw(); return a < 2500; }, { label: '从山脚往上爬', sec: .22, begin: () => { if (a >= 2500) { a = 0; draw(); } } }); shell.controls(res, s1, s2, play); draw(); play.start(2);
      },
    },
    {
      title: '用真实的山验证：\n越高，全年都越冷', text: '<p>从阿尔卑斯山的山脚往上走，整条气温曲线一起下降。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const A = STATION.innsbruck, B = STATION.zugspitze, low = 600, high = 3000, warm = C.avg(A.temp), box = stage.overlay(h('div.scene-box.half-l')), m = mountain(box, { low, high, warm });
        const c = chart({ w: 620, h: 912, title: '各月平均气温', note: '按每 100 米下降 0.6 ℃ 计算', temp: A.temp, tAxis: { min: -20, max: 30, step: 10 }, tName: '气温（℃）' }); stage.overlay(h('div.chart-fill.half-r', null, c));
        const real = { draw: (p) => { const q = B.temp.map((v, i) => `${i ? 'L' : 'M'}${p.X(i).toFixed(1)} ${p.Yt(v).toFixed(1)}`).join(''); return `<path d="${q}" fill="none" stroke="#1e8f55" stroke-width="6" stroke-dasharray="14 10"/><text x="${p.b.l + p.pw / 2}" y="${p.Yt(25)}" font-size="30" font-weight="700" fill="#1e8f55" text-anchor="middle">绿色虚线：山顶台站的真实气温</text>`; } };
        let on = false; const d = readout('比山脚低', '', { unit: '℃', color: '#8cc4ff' });
        const put = (a) => { const t = A.temp.map((v) => C.cooler(v, a - low)); c.set({ temp: t }, .1); m.draw(a, C.cooler(warm, a - low)); d.set(round((a - low) / 100 * C.LAPSE, 1)); sl.set(a); };
        const sl = slider({ label: '海拔', min: low, max: high, step: 100, value: low, format: (v) => `${v} 米`, ends: ['山脚', '山顶'], onInput: put });
        const cmp = button('和山顶的实测比一比', () => { on = !on; c.marks(...(on ? [real] : [])); cmp.set(on ? '收起实测' : '和山顶的实测比一比'); if (on) { const a0 = sl.value; stage.tween('go', 1.4, (t) => put(Math.round((a0 + (high - a0) * t) / 100) * 100)); } });
        shell.controls(d, sl, cmp, h('p.tip', null, '山脚用因斯布鲁克（578 米），山顶用楚格峰（2 956 米）的资料，1991—2020 年平均。')); put(low);
      },
    },
    {
      title: '迎风坡多雨，\n背风坡少雨', text: '<p>夏威夷岛上，湿润的空气在迎风坡爬升、变冷，水汽凝结成雨；翻过山往下走时很难下雨。可以换风向、改山高。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const I = island();
        shell.controls(segmented([[1, '风从东边来'], [0, '假如从西边来']], 1, (v) => I.set({ east: !!v })), slider({ label: '山的高度', min: 0, max: 100, step: 5, value: 100, format: (v) => (v === 100 ? '真实高度' : v === 0 ? '没有山' : `${v}%`), ends: ['没有山', '真实高度'], onInput: (v) => I.set({ k: v / 100 }) }),
          proof(() => evidence('hilo', 'waikoloa', ['希洛，东岸迎风坡', `全年 ${Math.round(C.sum(STATION.hilo.rain))} 毫米`], ['怀科洛亚，西岸背风坡', `全年约 ${Math.round(C.sum(STATION.waikoloa.rain))} 毫米`], { rainOnly: true }), '看东西两岸的真实降水'));
      },
    },
    {
      title: '用三个因素\n解释真实的例子', text: '<p>点一个例子，看主要是哪个因素在起作用。</p>',
      enter() {
        const { stage } = ctx; base({ lat: 20, lon: 80, fit: .88, offX: 0 }); regionLabels(['北冰洋', '北美洲', '欧洲']); let L = []; const LA = '主要因素：纬度位置', SEA = '主要因素：海陆位置', UP = '主要因素：地形', c1 = '#ffb54a', c2 = '#6db8f2', c3 = '#a9d18e';
        const go = (v, ...pts) => () => { L.forEach((l) => l.remove()); L = pts.map(([t, lat, lon, c = '']) => stage.label({ text: t, lat, lon, cls: `dot strong ${c}`, color: '#ffc846' })); if (!stage.unfolded) stage.view(v, 1.3); };
        tour([
          { name: '赤道和北极', t: LA, c: c1, why: '赤道附近终年高温，北极终年严寒。纬度低，获得的光热多，气温高。', on: go({ lat: 30, lon: 30 }, ['赤道', 0, 25], ['北极', 88, 25]) },
          { name: '新加坡、哈尔滨', t: LA, c: c1, why: '新加坡在赤道附近，终年高温；哈尔滨在 46°N，冬季严寒。', on: go({ lat: 22, lon: 112 }, ['新加坡', 1.4, 104], ['哈尔滨', 45.9, 126.6]) },
          { name: '海边和内陆', t: SEA, c: c2, why: '同在中纬度，海边降水多。内陆距海远，海上的水汽难以到达，所以干旱。', on: go({ lat: 42, lon: 40 }, ['海边', 48, -4], ['内陆', 46, 62]) },
          { name: '同在 51°N 附近', t: SEA, c: c2, why: '1 月，海边的瓦伦西亚岛（爱尔兰）7.4 ℃，内陆的阿斯塔纳 −14.5 ℃。海边气温变化小，内陆气温变化大。', on: go({ lat: 44, lon: 32 }, ['瓦伦西亚岛（爱尔兰）', 51.9, -10.2, 'left'], ['阿斯塔纳', 51.2, 71.4, 'left']) },
          { name: '山顶和山脚', t: UP, c: c3, why: '夏天，阿尔卑斯山的山顶比山脚凉快得多。海拔每升高 100 米，气温约下降 0.6 ℃。', on: go({ lat: 40, lon: 14 }, ['阿尔卑斯山脉', 46.5, 10]) },
          { name: '夏威夷岛两岸', t: UP, c: c3, why: '岛上有高山。东边是迎风坡，多雨；西边是背风坡，少雨。', on: go({ lat: 18, lon: -156 }, ['夏威夷岛', 19.6, -155.5]) },
        ]);
      },
    },
  ],
};
