import { h, button, toggle, slider, segmented, grid, readout } from '../../../shared/shell/ui.js';
import { chart, axes } from '../../../shared/charts/charts.js';
import { ctx, wind, grid1, regionLabels, centerLon, paintAir, airRamp, flow, bigArrow, note, player, round, flatOk, fitBox } from '../common.js';
import { STATION } from '../assets/data.js';

const CREDIT = '近地面风和气温：NOAA NCEP/NCAR 再分析资料<br>1991—2020 年各月平均';
const WINTER = [[[52, 108], [43, 120], [34, 131], [27, 139]], [[40, 106], [32, 113], [24, 117], [15, 113]]];
const SUMMER = [[[15, 138], [23, 129], [32, 121], [43, 118]], [[4, 106], [12, 109], [21, 111], [30, 111]]];
const COLD = '#7fd4ff', WARM = '#ffb54a';
const DIR8 = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
/** 风从哪里来。返回八个方位之一 */
export const windFrom = (u, v) => DIR8[Math.round(((Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360) / 45) % 8];

/** 一张会动的底图：气温颜色 + 真实的风 */
function air(month, { view, windOn = true, flowBox = { lat: 28, lon: 115, dlat: 40, dlon: 60 }, scale = true } = {}) {
  const { stage } = ctx; centerLon(110); stage.base({ uSeason: month < 3 || month > 9 ? 1 : 0 }, .3); stage.home({ lat: 27, lon: 116, roll: 0, fit: .96, ...view });
  const A = document.createElement('canvas'), B = document.createElement('canvas'); let la = stage.layer(paintAir(A, month), { opacity: .74, relief: .6 }), lb = stage.layer(paintAir(B, month), { opacity: 0, relief: .5 }), cvA = A, cvB = B;
  const f = flow({ month, box: flowBox, color: '#ffffff' }); if (!windOn) f.show(false, 0);
  if (scale) stage.overlay(h('div.scale', null, '月平均气温', h('i', { style: { background: airRamp() } }), h('div', null, h('span', null, '−30 ℃'), h('span', null, '0 ℃'), h('span', null, '30 ℃'))));
  const o = { month, flow: f, set(m, dur = .9) {
    if (m === o.month) return; o.month = m; paintAir(cvB, m); lb.update(); lb.fade(.74, dur); la.fade(0, dur); [la, lb] = [lb, la]; [cvA, cvB] = [cvB, cvA]; f.set(m, dur); stage.look({ uSeason: m < 3 || m > 9 ? 1 : 0 }, dur);
  } };
  return o;
}
/** 冬季风和夏季风的大箭头 */
function arrows() {
  const { stage } = ctx, w = WINTER.map((p) => bigArrow(p, { color: COLD, w: 4.2 }).show(false)), s = SUMMER.map((p) => bigArrow(p, { color: WARM, w: 4.2 }).show(false));
  const lw = stage.label({ text: '冬季风', lat: 44, lon: 133, cls: 'tag', color: COLD, textColor: '#06202e', shown: false }), ls = stage.label({ text: '夏季风', lat: 20, lon: 144, cls: 'tag', color: WARM, textColor: '#2c1500', shown: false }); let cur = null;
  return (k, delay = 0) => { if (k === cur) return; cur = k; w.forEach((a, i) => { a.show(k === 'w'); if (k === 'w') a.grow(1.4, delay + i * .25); }); s.forEach((a, i) => { a.show(k === 's'); if (k === 's') a.grow(1.4, delay + i * .25); }); lw.show(k === 'w'); ls.show(k === 's'); };
}
const seasonOf = (m) => (m >= 10 || m <= 1 ? 'w' : m >= 5 && m <= 7 ? 's' : '');
const names = () => regionLabels(['亚洲', '太平洋', '欧洲', '非洲', '南极洲', '北冰洋', '大西洋', '北美洲', '南美洲']).concat(ctx.stage.label({ text: '亚洲', lat: 47, lon: 92, cls: 'region', place: true, edge: .3 }), ctx.stage.label({ text: '太平洋', lat: 3, lon: 163, cls: 'sea', place: true, edge: .3 }));
const monthTag = (m) => { const el = ctx.stage.overlay(h('div.big-tag', null, `${m + 1} 月`)); el.put = (k) => { el.textContent = `${k + 1} 月`; }; return el; };
const monthSlider = (m, onInput) => slider({ label: '月份', min: 0, max: 11, value: m, format: (k) => `${k + 1} 月`, marks: [[0, '1 月'], [6, '7 月'], [11, '12 月']], ticks: [0, 3, 6, 9, 11], onInput });

/** 陆地和海洋同一纬度（40°N—50°N）的月平均气温，取自同一份资料 */
const boxT = (lo0, lo1) => Array.from({ length: 12 }, (_, m) => { let s = 0, n = 0; for (let la = 40; la <= 50; la += 2.5) for (let lo = lo0; lo <= lo1; lo += 2.5) { s += wind().t(m, la, lo); n++; } return s / n; });

/** 海陆剖面：风从气温低的一侧吹向气温高的一侧 */
function section() {
  const { stage } = ctx, W = 1260, H = 912, box = stage.overlay(h('div.scene-box'));
  const P = []; for (let i = 0; i < 46; i++) P.push({ x: Math.random() * W, y: Math.random(), s: .7 + Math.random() * .6 });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><defs>
<linearGradient id="sky5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12305c"/><stop offset="1" stop-color="#6fa6d8"/></linearGradient>
<linearGradient id="sea5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f86c4"/><stop offset="1" stop-color="#0c3764"/></linearGradient>
<linearGradient id="land5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a7348"/><stop offset="1" stop-color="#4b3b25"/></linearGradient></defs>
<rect x="-2000" y="-1500" width="6000" height="1501" fill="#12305c"/><rect x="-2000" width="6000" height="${H}" fill="url(#sky5)"/>
<linearGradient id="hg5" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop class="hl" offset=".3" stop-color="#ff7a3c" stop-opacity="0"/><stop class="hs" offset=".7" stop-color="#ff7a3c" stop-opacity="0"/></linearGradient><rect x="-2000" y="-1500" width="6000" height="2160" fill="url(#hg5)"/>
<path d="M560 652H4000V912H560Z" fill="url(#sea5)"/>
<path d="M-2000 560H0C60 548 110 560 160 548S300 540 360 560S520 590 600 632C660 662 720 720 780 790S880 890 930 912H-2000Z" fill="url(#land5)"/><path d="M-2000 560H0C60 548 110 560 160 548S300 540 360 560S520 590 600 632" fill="none" stroke="#a8b765" stroke-width="14" stroke-linecap="round"/>
<path d="M636 652H4000" stroke="#d8f0ff" stroke-width="4" opacity=".7"/>
<g class="air"></g><g class="th"></g>
<text x="250" y="800" font-size="64" font-weight="700" fill="#fff" text-anchor="middle">陆地</text><text x="1010" y="800" font-size="64" font-weight="700" fill="#fff" text-anchor="middle">海洋</text>
<text class="head5" x="630" y="80" font-size="46" font-weight="700" fill="#fff" text-anchor="middle"></text>
<text x="1236" y="886" font-size="28" fill="#cfe4f7" text-anchor="end">示意图，未按真实比例</text></svg>`;
  fitBox(box, W, H);
  const q = (s) => box.querySelector(s), gA = q('.air'), gT = q('.th'), say = q('.head5'), st = { l: 0, s: 0, v: 0 };
  const therm = (x, t, c) => { const y = 470 - (Math.max(-25, Math.min(30, t)) + 25) / 55 * 250; return `<rect x="${x - 26}" y="196" width="52" height="300" rx="26" fill="#f5f8fb"/><circle cx="${x}" cy="500" r="44" fill="#f5f8fb"/><circle cx="${x}" cy="500" r="32" fill="${c}"/><rect x="${x - 12}" y="${y.toFixed(1)}" width="24" height="${(500 - y).toFixed(1)}" rx="12" fill="${c}"/><text x="${x}" y="176" font-size="54" font-weight="700" fill="#fff" text-anchor="middle">${round(t)} ℃</text>`; };
  const col = (t) => (t > 15 ? '#e2452f' : t > 3 ? '#f08a3c' : '#2f7fd0');
  const draw = () => {
    gT.innerHTML = therm(150, st.l, col(st.l)) + therm(1110, st.s, col(st.s));
    q('.hl').setAttribute('stop-opacity', Math.max(0, (st.l - 5) / 60)); q('.hs').setAttribute('stop-opacity', Math.max(0, (st.s - 5) / 60));
    const d = st.l - st.s; st.goal = Math.abs(d) < .8 ? 0 : -Math.sign(d) * Math.min(1, .25 + Math.abs(d) / 16); // 正数：从陆地吹向海洋
    say.textContent = !st.goal ? '海陆一样冷热，没有这种风' : st.goal > 0 ? '陆地比海洋冷：风从陆地吹向海洋' : '陆地比海洋热：风从海洋吹向陆地';
  };
  stage.tick((dt) => {
    st.v += ((st.goal || 0) - st.v) * Math.min(1, dt * 3); let s = ''; const c = st.v > 0 ? '#bfe9ff' : '#ffe0a8', len = 110 * st.v;
    for (const p of P) { p.x += st.v * p.s * dt * 330; if (p.x > W - 200) p.x = 200; if (p.x < 200) p.x = W - 200; const y = 330 + p.y * 240, e = Math.min(1, (p.x - 200) / 120, (W - 200 - p.x) / 120); if (Math.abs(len) > 6) s += `<path d="M${p.x.toFixed(1)} ${y.toFixed(1)}h${(-len * p.s).toFixed(1)}" stroke="${c}" stroke-width="7" stroke-linecap="round" opacity="${(e * .55).toFixed(2)}"/><circle cx="${p.x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="${c}" opacity="${e.toFixed(2)}"/>`; }
    if (Math.abs(st.v) > .12) { const x0 = st.v > 0 ? 420 : 840, x1 = st.v > 0 ? 840 : 420, k = Math.sign(st.v); s += `<path d="M${x0} 262H${x1 - k * 50}" stroke="${c}" stroke-width="26"/><path d="M${x1} 262l${-k * 62} -38v76z" fill="${c}"/>`; }
    gA.innerHTML = s;
  });
  return { put(l, s) { st.l = l; st.s = s; draw(); } };
}

/** 一个季节的演示：先看气温，再看风，最后画出大箭头 */
function season(m, k) {
  const { stage, shell } = ctx, a = air(m, { windOn: false }); names(); monthTag(m); note(CREDIT); const w = arrows(); let auto = 0;
  const wind1 = toggle('风的流动', false, (v) => { auto++; a.flow.show(v); }), big = toggle('大箭头', false, (v) => { auto++; w(v ? k : ''); });
  const run = () => { // 手动拨过开关，就不再自动往下演示
    const id = ++auto; a.flow.show(false, .3); wind1.put(false); w(''); big.put(false);
    stage.tween('s1', 1.8, () => {}, { done: () => { if (id === auto) { a.flow.show(true, 1); wind1.put(true); } } }); stage.tween('s2', 3.6, () => {}, { done: () => { if (id === auto) { w(k); big.put(true); } } });
  };
  shell.controls(grid(2, wind1, big), button('再演示一遍', run, { icon: 'play', kind: 'primary' })); run();
}

export default {
  title: '季风', question: '亚洲东部的风，冬天从陆地来，夏天从海洋来。', flat: true,
  onFlat(v) { const { stage } = ctx; if (stage.unfolded === v) return; stage.unfold(v); if (v) stage.view({ fit: stage.rig.fitFlat() * 1.75, offY: 15 }, 2.2); }, // 平面图放大到亚洲和两侧的海洋；点“重置”看全图
  steps: [
    {
      title: '1 月：风从陆地\n吹向海洋', text: '<p>颜色是月平均气温，蓝色冷，红色热。1 月陆地比海洋冷，亚洲东部多偏北风，这就是冬季风。</p>',
      enter() { season(0, 'w'); },
    },
    {
      title: '7 月：风从海洋\n吹向陆地', text: '<p>7 月陆地比海洋热，亚洲东部多偏南风，这就是夏季风。风向随季节有规律地改变，叫作季风。</p>',
      enter() { season(6, 's'); },
    },
    {
      title: '一年里，风向\n随季节转变', text: '<p>白线沿着真实的风移动，线越长风越大。春季和秋季，风向正在转变。</p>',
      enter() {
        const { shell } = ctx, a = air(0); names(); const w = arrows(), tag = monthTag(0); note(CREDIT); let m = 0; const from = h('span');
        const put = (k) => { m = k; a.set(k, .7); tag.put(k); w(seasonOf(k)); sl.set(k); const f = wind(); let u = 0, v = 0; for (let la = 25; la <= 40; la += 2.5) for (let lo = 115; lo <= 130; lo += 2.5) { u += f.u(k, la, lo); v += f.v(k, la, lo); } from.textContent = `${windFrom(u, v)}风`; };
        const sl = monthSlider(0, (k) => { play.stop(); put(k); }), play = player(() => put((m + 1) % 12), { sec: 1.6 });
        shell.controls(h('div.readout', null, h('div.k', null, '亚洲东部沿海平均风向'), h('div.v', { style: { fontSize: '5.6rem' } }, from)), sl, grid(3, button('1 月', () => { play.stop(); put(0); }), button('7 月', () => { play.stop(); put(6); }), play)); put(0); play.start(2.5);
      },
    },
    {
      title: '海陆冷热不同，\n风就换方向', text: '<p>陆地升温快，降温也快；海洋升温慢，降温也慢。在海陆之间，近地面的风从较冷的一侧吹向较热的一侧。</p>',
      enter() {
        const { shell } = ctx; flatOk(false); ctx.stage.base({ uDim: .3 }); const L = boxT(105, 120), O = boxT(155, 170), S = section(); let m = 0, same = false;
        const put = (k) => { m = k; S.put(same ? O[k] : L[k], O[k]); sl.set(k); }, at = (k) => { play.stop(); put(k); }, sl = monthSlider(0, at), play = player(() => put((m + 1) % 12), { sec: 1.3 });
        shell.controls(segmented([[0, '真实情况'], [1, '假如海陆一样快']], 0, (v) => { same = !!v; put(m); }), sl, grid(3, button('1 月', () => at(0)), button('7 月', () => at(6)), play), h('p.tip', null, '气温为北纬 40° 到 50°、亚洲东部陆地和太平洋上的月平均气温（NOAA）。')); put(0); play.start(2.5);
      },
    },
    {
      title: '夏季风带来雨水，\n冬季风寒冷干燥', text: '<p>冬季风从陆地来，寒冷干燥。夏季风从海洋来，温暖湿润，带来丰沛的降水。</p>',
      enter() {
        const { stage, shell } = ctx, a = air(0, { view: { lat: 30, lon: 118, fit: .74, offX: -31 }, scale: false }), w = arrows(); names(); flatOk(false);
        const b = STATION.beijing; stage.label({ text: '北京', lat: b.lat, lon: b.lon, cls: 'dot', color: '#ffc846' });
        const c = chart({ w: 620, h: 560, title: '北京', note: '1991—2020 年平均', temp: b.temp, rain: b.rain }), box = h('div.side', null, c); c.style.height = '56rem'; stage.overlay(box);
        let m = 0; const put = (k) => { m = k; a.set(k, .7); w(seasonOf(k)); c.hot(k); sl.set(k); t.set(round(b.temp[k], 1)); r.set(round(b.rain[k])); }, at = (k) => { play.stop(); put(k); }, sl = monthSlider(0, at), play = player(() => put((m + 1) % 12), { sec: 1.6 });
        const t = h('div'), r = h('div'); const mk = (el, k, u, col) => { const v = h('span'); el.append(h('div.k', null, k), h('div.v', { style: { color: col, fontSize: '5rem' } }, v, h('small', null, u))); el.set = (x) => { v.textContent = x; }; }; mk(t, '月平均气温', '℃', '#ff8a80'); mk(r, '月降水量', '毫米', '#6db8f2');
        shell.controls(h('div.readout.pair', null, t, r), sl, grid(2, button('冬季风（1 月）', () => at(0)), button('夏季风（7 月）', () => at(6))), play); put(0);
      },
    },
    {
      title: '南亚：西南季风\n带来雨季', text: '<p>6—9 月盛行西南季风，从印度洋带来水汽，是雨季。10 月至次年 5 月盛行从陆地来的东北季风，是旱季。3—5 月和 10 月是风向转换的时候。</p>',
      enter() {
        const { stage, shell } = ctx, a = air(6, { view: { lat: 14, lon: 82, fit: .74, offX: -31 }, flowBox: { lat: 12, lon: 80, dlat: 26, dlon: 42 }, scale: false }); flatOk(false); regionLabels(['大洋洲', '欧洲', '非洲', '北冰洋', '大西洋', '太平洋', '南极洲', '印度洋', '北美洲', '南美洲']); stage.label({ text: '印度洋', lat: -8, lon: 78, cls: 'sea', place: true, edge: .3 });
        const s = [[-2, 52], [8, 58], [15, 69], [22, 81]], n = [[27, 88], [20, 82], [13, 73], [6, 62]], ds = grid1()(20.5, 78.5), ax = axes([ds]);
        const A = bigArrow(s, { color: WARM, w: 3.6 }).show(false), B = bigArrow(n, { color: COLD, w: 3.6 }).show(false), ls = stage.label({ text: '西南季风', lat: 3, lon: 66, cls: 'tag', color: WARM, textColor: '#2c1500', shown: false }), ln = stage.label({ text: '东北季风', lat: 25, lon: 72, cls: 'tag', color: COLD, textColor: '#06202e', shown: false });
        const c = chart({ w: 620, h: 560, title: '南亚中部（20°N，78°E）', note: '1991—2020 年平均', temp: ds.temp, rain: ds.rain, tAxis: ax.t, rAxis: ax.r }); c.style.height = '56rem'; stage.overlay(h('div.side', null, c)); c.bands([{ from: 5, to: 8, text: '雨季' }]); c.play();
        const tag = monthTag(6), windOf = (m) => (m >= 5 && m <= 8 ? 's' : m >= 10 || m <= 1 ? 'n' : ''), turn = stage.overlay(h('div.turn-tag', null, '风向正在转换')); let m = -1, cur = null; // 过渡的月份不画大箭头，只看真实的风
        const put = (k) => { m = k; a.set(k, .9); tag.put(k); c.hot(k); sl.set(k); r.set(Math.round(ds.rain[k])); const v = windOf(k); turn.style.display = v ? 'none' : ''; if (v === cur) return; cur = v; A.show(v === 's'); B.show(v === 'n'); if (v) (v === 's' ? A : B).grow(1.3, .3); ls.show(v === 's'); ln.show(v === 'n'); };
        const at = (k) => { play.stop(); put(k); }, sl = monthSlider(6, at), r = readout('月降水量', '', { unit: '毫米', color: '#6db8f2' }), play = player(() => put((m + 1) % 12), { sec: 1.6 });
        shell.controls(r, sl, grid(3, button('雨季', () => at(6)), button('旱季', () => at(0)), play)); put(6);
      },
    },
  ],
};
