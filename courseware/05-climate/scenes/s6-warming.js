import { h, button, toggle, slider, readout, grid } from '../../../shared/shell/ui.js';
import { chart, pair, rule } from '../../../shared/charts/charts.js';
import { ctx, C, warming, ramp, rampCss, D_STOPS, regionLabels, centerLon, unfoldUp, flatOk, onSize, note, player, round, gather } from '../common.js';
import { ANOMALY, CO2 } from '../assets/data.js';

const Y0 = 1880, YEARS = ANOMALY.map((_, i) => Y0 + i), N = YEARS.length, TICKS = [1880, 1900, 1920, 1940, 1960, 1980, 2000, 2020].map((y) => [y - Y0, String(y)]);
const X = { values: YEARS, ticks: TICKS, name: '年', line: true };
export const LAST10 = C.avg(ANOMALY.slice(-10));
const DEC = Array.from({ length: 15 }, (_, i) => 1880 + i * 10), dName = (i) => (i === 14 ? '2020—2025 年' : `${DEC[i]}—${DEC[i] + 9} 年`);
const THINGS = [
  { t: '大量烧煤发电', a: 0, why: '烧煤会放出大量二氧化碳。' }, { t: '植树造林', a: 1, why: '树木生长时吸收二氧化碳。' },
  { t: '过度砍伐森林', a: 0, why: '砍下的树木燃烧或腐烂，会放出二氧化碳；森林少了，吸收得也少了。' }, { t: '用太阳能、风能发电', a: 1, why: '发电时不用烧煤。' },
  { t: '大量使用石油', a: 0, why: '燃烧石油会放出二氧化碳。' }, { t: '乘公共交通工具出行', a: 1, why: '许多人同坐一辆车，用的燃料少。' },
  { t: '开燃油汽车出门', a: 0, why: '汽车烧油，排出二氧化碳。' }, { t: '步行或骑车上学', a: 1, why: '路上不用烧油。' },
  { t: '没有人的教室还开着空调', a: 0, why: '浪费电。发电常要烧煤，用电越多，排放越多。' }, { t: '随手关灯，节约用电', a: 1, why: '少用电，就能少烧煤。' },
];
const tempChart = (o) => chart({ temp: ANOMALY, x: X, dots: false, smooth: false, tName: '比 1880—1909 年平均高多少（℃）', tAxis: { min: -.5, max: 2, step: .5 }, ...o });
const co2Chart = (o) => chart({ cls: 'co2', temp: CO2, x: X, dots: false, smooth: false, tName: '二氧化碳浓度（百万分之一）', tAxis: { min: 250, max: 450, step: 50 }, ...o });

const yearSlider = (put) => slider({ label: '年份', min: 0, max: N - 1, value: 0, format: (i) => `${Y0 + i} 年`, ends: ['1880 年', '2025 年'], onInput: (i) => { ctx.stage.tween('yr', 0, () => {}); put(i); } });
/** 曲线从 1880 年画到 2025 年，用 sec 秒 */
const yearPlay = (put, sl, sec) => { const b = button('从头播放', () => b.start(), { icon: 'play', kind: 'primary' }); b.start = (delay = 0) => { put(0); ctx.stage.tween('yr', sec, (q) => put(Math.round((N - 1) * q)), { easing: (q) => q, delay }); }; return b; };

/** 写在横轴下方的资料来源 */
const source = (t) => ({ draw: (p) => `<text x="${p.b.l}" y="${p.b.t + p.ph + 74}" font-size="26" fill="${p.c.ink2}" dominant-baseline="central">${t}</text>` });

/** 某个年代的气温距平图 */
function paintWarm(cv, i) {
  const W = warming(), w = 180, hh = 90; cv.width = w; cv.height = hh; const g = cv.getContext('2d'), im = g.createImageData(w, hh);
  for (let k = 0; k < w * hh; k++) { const v = W[i * w * hh + k]; if (v === -128) { im.data.set([120, 128, 140, 150], k * 4); continue; } const c = ramp(D_STOPS, v * .05); im.data[k * 4] = c[0]; im.data[k * 4 + 1] = c[1]; im.data[k * 4 + 2] = c[2]; im.data[k * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return cv;
}

/** 温室气体的示意动画。s：0 少，1 多 */
function greenhouse() {
  const { stage } = ctx, cv = h('canvas'), box = stage.overlay(h('div.scene-box', null, cv)), g = cv.getContext('2d'); let W = 1260, H = 912, k = 1, s = .35, T = .4, acc = 0, time = 0; const P = [];
  const size = () => { const r = box.getBoundingClientRect(); if (!r.width) return; const d = Math.min(2, devicePixelRatio || 1); k = stage.size.rem / 10 * d; cv.width = r.width * d; cv.height = r.height * d; W = cv.width / k; H = cv.height / k; };
  const gas = Array.from({ length: 90 }, (_, i) => ({ x: ((i * .7548777) % 1), y: ((i * .5698403) % 1), p: i }));
  const ground = () => H - 150, top = 250, bot = 470;
  const tx = (t, x, y, f, c, a = 'center') => { g.font = `700 ${f}px "Microsoft YaHei","PingFang SC",sans-serif`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const wave = (p, c) => { g.strokeStyle = c; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 12; i++) { const q = i / 12 * 62, w = Math.sin(q * .3 + time * 12) * 8, x = p.x - p.vx * q / p.v + (-p.vy / p.v) * w, y = p.y - p.vy * q / p.v + (p.vx / p.v) * w; g[i ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); const a = Math.atan2(p.vy, p.vx); g.fillStyle = c; g.beginPath(); g.moveTo(p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 22); g.lineTo(p.x + Math.cos(a + 2.3) * 16, p.y + Math.sin(a + 2.3) * 16); g.lineTo(p.x + Math.cos(a - 2.3) * 16, p.y + Math.sin(a - 2.3) * 16); g.fill(); };
  stage.tick((dt) => {
    if (cv.width < 10 || cv.width === 300) size(); time += dt; acc += dt; T += ((.16 + .74 * s) - T) * Math.min(1, dt * .9);
    if (acc > .34) { acc = 0; const x = 120 + Math.random() * (W * .5); P.push({ t: 'sun', x: x - 120, y: -10, vx: 110, vy: 420, v: 434 }); }
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.t === 'sun' && p.y > ground()) { P.splice(i, 1); const a = (Math.random() - .5) * .7; P.push({ t: 'heat', x: p.x + 90 + Math.random() * 260, y: ground() - 4, vx: Math.sin(a) * 250, vy: -Math.cos(a) * 250, v: 250 }); continue; }
      if (p.t === 'heat' && !p.hit && p.vy < 0 && p.y < bot - 40 - (p.dep || (p.dep = Math.random() * 130))) { p.hit = true; if (Math.random() < .08 + .84 * s) { const a = (Math.random() - .5) * .9; p.t = 'back'; p.vx = Math.sin(a) * 250; p.vy = Math.cos(a) * 250; p.flash = .3; } }
      if (p.flash) p.flash = Math.max(0, p.flash - dt);
      if (p.y < -60 || p.x < -80 || p.x > W + 80 || (p.t === 'back' && p.y > ground())) P.splice(i, 1);
    }
    g.setTransform(k, 0, 0, k, 0, 0); let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#050a16'); q.addColorStop(.35, '#12305c'); q.addColorStop(1, '#7fb0d8'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    q = g.createRadialGradient(60, 40, 10, 60, 40, 260); q.addColorStop(0, '#fff3c4'); q.addColorStop(.3, '#ffcf5c'); q.addColorStop(1, 'rgba(255,176,46,0)'); g.fillStyle = q; g.fillRect(0, 0, 340, 320);
    q = g.createLinearGradient(0, top - 60, 0, bot + 60); for (const [a, b] of [[0, 0], [.25, 1], [.75, 1], [1, 0]]) q.addColorStop(a, `rgba(190,214,235,${b * (.12 + .28 * s)})`); g.fillStyle = q; g.fillRect(0, top - 60, W, bot - top + 120);
    const n = Math.round(8 + 82 * s); for (let i = 0; i < n; i++) { const a = gas[i], x = a.x * W + Math.sin(time * .5 + a.p) * 14, y = top + a.y * (bot - top) + Math.cos(time * .6 + a.p) * 8; g.fillStyle = '#e6eef7'; for (const d of [-15, 15]) { g.beginPath(); g.arc(x + d, y, 8.5, 0, 6.3); g.fill(); } g.fillStyle = '#5d6b7d'; g.beginPath(); g.arc(x, y, 11, 0, 6.3); g.fill(); }
    const G = ground(); g.fillStyle = '#4f7f45'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 30) g.lineTo(x, G + Math.sin(x * .011) * 10 + Math.sin(x * .027) * 5); g.lineTo(W, H); g.fill(); g.fillStyle = `rgba(226,69,47,${Math.max(0, T - .2) * .75})`; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 30) g.lineTo(x, G + Math.sin(x * .011) * 10 + Math.sin(x * .027) * 5); g.lineTo(W, H); g.fill();
    for (const p of P) { if (p.t === 'sun') { g.strokeStyle = '#ffd24d'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .15, p.y - p.vy * .15); g.stroke(); } else wave(p, p.t === 'back' ? '#ff5a3c' : '#ffb08a'); }
    const x = W - 110, y0 = H - 230, y1 = 150; g.fillStyle = '#f5f8fb'; g.beginPath(); g.arc(x, y0 + 30, 54, 0, 6.3); g.fill(); g.fillRect(x - 30, y1, 60, y0 - y1 + 20); g.beginPath(); g.arc(x, y1, 30, 0, 6.3); g.fill(); g.fillStyle = '#e2452f'; g.beginPath(); g.arc(x, y0 + 30, 40, 0, 6.3); g.fill(); const yt = y0 - (y0 - y1) * T; g.fillRect(x - 15, yt, 30, y0 - yt + 20); for (let i = 1; i < 8; i++) { g.fillStyle = '#56677f'; g.fillRect(x + 12, y0 - (y0 - y1) * i / 8, 18, 4); }
    tx('气温高', x - 50, y1 + 16, 32, '#fff', 'right'); tx('气温低', x - 64, y0 - 30, 32, '#fff', 'right'); tx('太阳光', 250, 170, 34, '#ffe08a', 'left'); tx('二氧化碳等温室气体', W * .42, top - 46, 36, '#e6eef7'); tx('地面', 90, H - 80, 40, '#fff', 'left'); tx('示意图，未按真实比例', W - 24, H - 34, 28, '#eef6e8', 'right');
    g.strokeStyle = '#ffb08a'; tx('浅红：地面散出的热', 240, H - 100, 30, '#ffd9c6', 'left'); tx('深红：被送回地面的热', 240, H - 54, 30, '#ffd0c6', 'left');
  });
  onSize(box, size); return { set(v) { s = v; } };
}

export default {
  title: '全球变暖', question: '近一百多年，全球平均气温升高了 1 ℃ 多。', flat: true, onFlat: unfoldUp(0),
  steps: [
    {
      title: '近一百多年，\n全球气候明显变暖', text: `<p>最近十年（2016—2025 年）比 1880—1909 年平均高约 ${round(LAST10, 1)} ℃。这是全球平均值，1 ℃ 多已经是很大的变化。</p>`,
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const c = tempChart({ title: '全球平均气温的变化', note: '1880—2025 年，资料：NASA GISTEMP v4' }); stage.overlay(h('div.chart-fill', null, c)); c.hide();
        const r = readout('比 1880—1909 年平均', '', { unit: '℃', color: '#ff8a80' }), put = (i) => { c.reveal(i); c.marks(rule(i, '')); const v = ANOMALY[i]; r.set((v > .05 ? '高 ' : v < -.05 ? '低 ' : '') + round(Math.abs(v), 1)); sl.set(i); }, sl = yearSlider(put), play = yearPlay(put, sl, 5); shell.controls(r, sl, play); play.start(1);
      },
    },
    {
      title: '全球大多数地方\n都变暖了', text: '<p>颜色表示比 1951—1980 年平均高还是低。红色是变暖，蓝色是变冷，灰色没有资料。</p>',
      enter() {
        const { stage, shell } = ctx; centerLon(0); stage.base({}); stage.home({ lat: 30, lon: 80, fit: .9 }); regionLabels(); let i = 0; const A = document.createElement('canvas'), B = document.createElement('canvas'); let a = stage.layer(paintWarm(A, 0), { opacity: .78, relief: .4 }), b = stage.layer(paintWarm(B, 0), { opacity: 0, relief: .4 }), ca = A, cb = B;
        const tag = stage.overlay(h('div.big-tag', { style: { fontSize: '4.8rem' } })); stage.overlay(h('div.scale', null, '与 1951—1980 年平均相比', h('i', { style: { background: rampCss(D_STOPS, -4, 4) } }), h('div', null, h('span', null, '低 4 ℃'), h('span', null, '0'), h('span', null, '高 4 ℃')))); note('资料：NASA GISTEMP v4');
        const put = (k) => { sl.set(k); tag.textContent = dName(k); if (k === i) return; i = k; paintWarm(cb, k); b.update(); b.fade(.78, .6); a.fade(0, .6); [a, b] = [b, a]; [ca, cb] = [cb, ca]; };
        const sl = slider({ label: '年代', min: 0, max: 14, value: 0, format: (k) => `${DEC[k]} 年代`, marks: [[0, '1880'], [7, '1950'], [14, '2020']], onInput: (k) => { play.stop(); put(k); } }), play = player(() => { put(i + 1); return i < 14; }, { label: '从头播放', sec: 1.05, begin: () => { if (i === 14) put(0); } });
        stage.tick((dt) => { if (!stage.unfolded && !stage.rig.held) stage.rig.lon -= dt * 5; }); tag.textContent = dName(0);
        shell.controls(sl, play, grid(2, button('看 1880 年代', () => { play.stop(); put(0); }), button('看最近', () => { play.stop(); put(14); }))); play.start(2);
      },
    },
    {
      title: '二氧化碳变多，\n气温也在升高', text: '<p>大量使用煤炭、石油，放出大量二氧化碳。森林能吸收二氧化碳，过度砍伐以后，吸收得就少了。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const a = co2Chart({ w: 1260, h: 448, tName: '大气中二氧化碳的浓度（百万分之一）' }), b = tempChart({ w: 1260, h: 448, tName: '全球平均气温，比 1880—1909 年平均高多少（℃）' }), sa = source('资料：NOAA 冒纳罗亚观测（1959 年起），之前为南极冰芯'), sb = source('资料：NASA GISTEMP v4'); stage.overlay(h('div.chart-fill', null, pair(a, b, 'column'))); a.hide(); b.hide();
        const r = readout('二氧化碳浓度', '', { color: '#c3cf6a' }), t = readout('气温比早期高', '', { unit: '℃', color: '#ff8a80' }); [r, t].forEach((e) => { e.style.padding = 0; e.querySelector('.v').style.fontSize = '4.6rem'; });
        const put = (i) => { a.reveal(i); b.reveal(i); a.marks(sa, rule(i, '')); b.marks(sb, rule(i, '')); r.set(Math.round(CO2[i])); t.set(round(ANOMALY[i], 1)); sl.set(i); }, sl = yearSlider(put), play = yearPlay(put, sl, 6); shell.controls(h('div.readout.pair', null, r, t), sl, play); play.start(1);
      },
    },
    {
      title: '温室气体越多，\n地面留住的热越多', text: '<p>太阳光照暖地面，地面又把热散出去。二氧化碳等温室气体把一部分热送回地面。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const G = greenhouse(), word = (v) => (v < 25 ? '很少' : v < 50 ? '较少' : v < 75 ? '较多' : '很多'); G.set(.3);
        const sl = slider({ label: '温室气体', min: 0, max: 100, step: 5, value: 30, format: word, ends: ['少', '多'], onInput: (v) => G.set(v / 100) }), to = (v) => () => { const a = sl.value; stage.tween('gas', 1.2, (t) => { const x = Math.round(a + (v - a) * t); sl.set(x); G.set(x / 100); }); };
        shell.controls(sl, grid(2, button('减到最少', to(0)), button('加到最多', to(100))), h('p.tip', null, '温室气体太少，地球会很冷；太多，地球会越来越热。画面只表示多和少的关系，不代表具体数值。'));
      },
    },
    { title: '改变做法，\n减缓变暖', text: '<p>有的做法会排放更多二氧化碳，有的能少排放，或者把二氧化碳吸收掉。</p>', enter() { flatOk(false); ctx.stage.base({ uDim: .2 }); gather({ boxes: [['排放的二氧化碳多', '#ff8a5c'], ['少排放或吸收二氧化碳', '#4fd18b']], items: THINGS }); } },
  ],
};
