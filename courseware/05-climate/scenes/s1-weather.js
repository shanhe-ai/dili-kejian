import { h, button, slider, grid, readout } from '../../../shared/shell/ui.js';
import { chart } from '../../../shared/charts/charts.js';
import { dayToDate } from '../../../shared/globe/geo.js';
import { ctx, C, daily, flatOk, onSize, round, gather } from '../common.js';
import { STATION } from '../assets/data.js';

const DM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], CUT = DM.reduce((a, d) => [...a, a[a.length - 1] + d], [0]);
const YMIN = -20, YMAX = 40, Y0 = 1991;
const PAIRS = [['明天有雨', '这里夏天多雨'], ['今天最高气温 35 ℃', '这里年年夏天都热'], ['今晚到明天，多云转晴', '昆明四季如春'], ['上午有大雾', '北京冬季寒冷干燥']];
const SAYINGS = [
  { t: '明天有雨', a: 0, why: '只说明天这一天。' }, { t: '这里夏天多雨', a: 1, why: '说的是年年夏天的一般情况。' },
  { t: '今天最高气温 35 ℃', a: 0, why: '只说今天这一天。' }, { t: '北京冬季寒冷干燥', a: 1, why: '说的是年年冬天的一般情况。' },
  { t: '昨天下午刮起了大风', a: 0, why: '只说一个下午，过后就变了。' }, { t: '赤道附近全年高温多雨', a: 1, why: '多年都是这样，变化不大。' },
  { t: '今晚到明天，多云转晴', a: 0, why: '短短一天里，天气就在变。' }, { t: '昆明四季如春', a: 1, why: '说的是多年的平均状况。' },
  { t: '上午有大雾', a: 0, why: '只说一个上午。' }, { t: '北极地区终年严寒', a: 1, why: '年年如此，变化不大。' },
  { t: '周末会下一场雪', a: 0, why: '只说这个周末。' }, { t: '这里冬冷夏热', a: 1, why: '说的是每年的一般情况。' },
];
/** 前 n 年逐日平均 */
export function meanOf(list, n) { const o = new Float32Array(365); for (let d = 0; d < 365; d++) { let s = 0; for (let y = 0; y < n; y++) s += list[y][d]; o[d] = s / n; } return o; }

/** 逐日气温的散点图：一年一年叠上去 */
function cloud() {
  const { stage } = ctx, cv = h('canvas'), box = h('div.cloud', null, cv), g = cv.getContext('2d'), D = daily();
  stage.overlay(h('div.chart-fill', null, box));
  const st = { n: 1, mean: 0, day: -1, fresh: 1, title: '' }; let W = 0, H = 0, k = 1, dirty = true;
  const size = () => { const r = box.getBoundingClientRect(); if (!r.width) return; const dpr = Math.min(2, devicePixelRatio || 1); k = stage.size.rem / 10 * dpr; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); W = cv.width / k; H = cv.height / k; dirty = true; };
  const L = 118, R = 40, T = 128, B = 92, X = (d) => L + (W - L - R) * d / 364, Y = (t) => T + (H - T - B) * (YMAX - t) / (YMAX - YMIN);
  const tx = (s, x, y, f = 32, c = '#1c2b40', a = 'center', w = 600) => { g.font = `${w} ${f}px "Microsoft YaHei","PingFang SC",sans-serif`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  function draw() {
    if (!W) size(); if (!W) return; dirty = false; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#f5f8fb'; g.fillRect(0, 0, W, H);
    tx(st.title, W / 2, 52, 42, '#1c2b40', 'center', 700); tx('日平均气温（℃）', 22, 96, 30, '#d8362f', 'left', 700);
    g.lineWidth = 2; for (let t = YMIN; t <= YMAX; t += 10) { g.strokeStyle = t ? '#d3dce6' : '#7f8ea3'; g.beginPath(); g.moveTo(L, Y(t)); g.lineTo(W - R, Y(t)); g.stroke(); tx(String(t).replace('-', '−'), L - 16, Y(t), 32, '#1c2b40', 'right'); }
    g.strokeStyle = '#1c2b40'; g.lineWidth = 4; g.beginPath(); g.moveTo(L, T - 10); g.lineTo(L, H - B); g.lineTo(W - R, H - B); g.stroke();
    for (let m = 0; m < 12; m++) { g.lineWidth = 3; g.beginPath(); g.moveTo(X(CUT[m]), H - B); g.lineTo(X(CUT[m]), H - B + 12); g.stroke(); tx(`${m + 1}月`, X(CUT[m] + DM[m] / 2), H - B + 42, 30); }
    const old = st.n - 1, r = 4.2; g.fillStyle = `rgba(43,131,203,${Math.max(.2, .62 - st.n * .015)})`;
    for (let y = 0; y < old; y++) for (let d = 0; d < 365; d++) { g.beginPath(); g.arc(X(d), Y(D[y][d]), r, 0, 6.3); g.fill(); }
    const cur = D[st.n - 1], end = Math.round(364 * st.fresh), show = st.day < 0 && !st.hideLine; // 最新一年连成线，看得出它起伏不定
    if (show) { g.strokeStyle = st.mean > .5 ? 'rgba(240,138,60,.75)' : '#f08a3c'; g.lineWidth = 3.4; g.lineJoin = 'round'; g.beginPath(); for (let d = 0; d <= end; d++) g[d ? 'lineTo' : 'moveTo'](X(d), Y(cur[d])); g.stroke(); } else { for (let d = 0; d < 365; d++) { g.beginPath(); g.arc(X(d), Y(cur[d]), r, 0, 6.3); g.fill(); } }
    if (st.mean > 0) { const M = meanOf(D, st.n); g.globalAlpha = st.mean; g.lineJoin = 'round'; for (const [c, w] of [['#f5f8fb', 15], ['#d8362f', 8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let d = 0; d < 365; d++) g[d ? 'lineTo' : 'moveTo'](X(d), Y(M[d])); g.stroke(); } g.globalAlpha = 1; }
    if (st.day >= 0) {
      const x = X(st.day), v = D.slice(0, st.n).map((y) => y[st.day]), m = v.reduce((a, b) => a + b, 0) / v.length; g.fillStyle = 'rgba(240,160,32,.22)'; g.fillRect(x - 16, T, 32, H - B - T);
      g.fillStyle = '#1f6fb2'; v.forEach((t) => { g.beginPath(); g.arc(x, Y(t), 9, 0, 6.3); g.fill(); }); g.strokeStyle = '#fff'; g.lineWidth = 5; g.fillStyle = '#d8362f'; g.beginPath(); g.arc(x, Y(m), 18, 0, 6.3); g.fill(); g.stroke();
    }
  }
  stage.tick(() => { if (dirty) draw(); }); onSize(box, size);
  return { st, D, box, cv, dayAt: (x) => { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(364, Math.round(((x - r.left) / r.width * W - L) / (W - L - R) * 364))); }, set(o) { Object.assign(st, o); dirty = true; } };
}

export default {
  title: '天气与气候', question: '天气是短时间的，多变；气候是多年的平均状况。',
  enter() { flatOk(false); },
  steps: [
    {
      title: '天气是短时间的，\n气候是多年的平均', text: '<p>天气是短时间里的大气状况，多变。气候是一个地区多年的天气平均状况，一般变化不大。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .55 }); stage.home({ lat: 24, lon: 100, fit: .9 }); const box = stage.overlay(h('div.bubbles')); let k = 0;
        const mk = (cls, head, t, sub) => h('div.bubble', { class: cls }, h('p', null, head), h('div.ans', null, h('b', null, t), h('span', null, sub)));
        const put = () => { const [a, b] = PAIRS[k], es = [mk('w', `${a}。`, '天气', '短时间里，多变'), mk('c', `${b}。`, '气候', '多年平均，一般变化不大')]; box.replaceChildren(...es); es.forEach((e, i) => stage.tween(`say${i}`, 1 + i * 1.1, () => {}, { done: () => e.classList.add('show') })); };
        shell.controls(button('换一组例子', () => { k = (k + 1) % PAIRS.length; put(); }, { kind: 'primary' })); put();
      },
    },
    {
      title: '把一年一年的天气\n叠在一起', text: '<p>这是北京每天的平均气温。只看一年，曲线忽高忽低。叠上 30 年，就看得出稳定的规律。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const c = cloud(), yr = readout('已经叠加', '1', { unit: '年' }); let n = 1, run = false, acc = 0;
        const put = (k, grow) => { n = k; c.set({ n: k, fresh: grow ? 0 : 1, title: k === 1 ? `北京 ${Y0} 年逐日气温` : `北京 ${Y0}—${Y0 + k - 1} 年逐日气温` }); yr.set(k); sl.set(k); if (grow) stage.tween('fresh', k === 1 ? 2 : .35, (t) => c.set({ fresh: t }), { easing: (t) => t }); };
        const stop = () => { run = false; play.set('叠加到 30 年', 'play'); };
        const sl = slider({ label: '年数', min: 1, max: 30, value: 1, format: (v) => `${v} 年`, ends: ['1991 年', '到 2020 年'], onInput: (v) => { stop(); put(v); } });
        const play = button('叠加到 30 年', () => { if (run) { stop(); return; } if (n >= 30) put(1); run = true; acc = 0; play.set('停下', 'pause'); }, { icon: 'play', kind: 'primary' });
        const mean = button('画出平均气温', () => { const v = c.st.mean > .5 ? 0 : 1; stage.tween('mean', .6, (t) => c.set({ mean: v ? t : 1 - t })); mean.set(v ? '擦掉平均气温' : '画出平均气温'); });
        stage.tick((dt) => { if (!run) return; acc += dt; const w = n < 4 ? .75 : .22; if (acc > w) { acc = 0; put(n + 1, true); if (n >= 30) stop(); } });
        shell.controls(yr, sl, mean, play); put(1, true);
      },
    },
    {
      title: '同一天，年年不同，\n平均值却很稳定', text: '<p>拖动滑块选一天。每个蓝点是某一年的这一天，红点是 30 年的平均。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const c = cloud(); c.set({ n: 30, mean: 1, hideLine: true, title: '北京 1991—2020 年逐日气温' });
        const a = readout('最冷的一年', '', { unit: '℃', color: '#8cc4ff' }), b = readout('最热的一年', '', { unit: '℃', color: '#ffb54a' }), m = readout('30 年平均', '', { unit: '℃', color: '#ff8a80' }); [a, b].forEach((e) => { e.style.padding = 0; });
        const put = (d) => { const v = c.D.map((y) => y[d]); c.set({ day: d }); a.set(round(Math.min(...v), 1)); b.set(round(Math.max(...v), 1)); m.set(round(C.avg(v), 1)); sl.set(d); };
        const sl = slider({ label: '日期', min: 0, max: 364, value: 14, format: (d) => dayToDate(d + 1).text, onInput: put });
        let id = null; c.cv.addEventListener('pointerdown', (e) => { id = e.pointerId; c.cv.setPointerCapture(id); put(c.dayAt(e.clientX)); }); c.cv.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(c.dayAt(e.clientX)); }); c.cv.addEventListener('pointerup', () => { id = null; }); c.cv.addEventListener('pointercancel', () => { id = null; });
        shell.controls(h('div.readout.pair', null, a, b), m, sl, h('p.tip', null, '常年值通常用最近 30 年的平均值。')); put(14);
      },
    },
    {
      title: '气候的两大要素：\n气温和降水', text: '<p>把 30 年的资料按月平均，画成一张图，就是气温曲线和降水量柱状图（下面简称气候图）。</p>',
      enter() {
        const { stage, shell } = ctx; flatOk(false); stage.base({ uDim: .2 }); const b = STATION.beijing, c = chart({ title: '北京气候图', note: '1991—2020 年平均', temp: b.temp, rain: b.rain }); stage.overlay(h('div.chart-fill', null, c)); c.play();
        shell.controls(grid(2, readout('7 月平均气温', round(b.temp[6], 1), { unit: '℃', color: '#ff8a80' }), readout('7 月降水量', round(b.rain[6]), { unit: '毫米', color: '#6db8f2' }), readout('1 月平均气温', round(b.temp[0], 1), { unit: '℃', color: '#ff8a80' }), readout('1 月降水量', round(b.rain[0]), { unit: '毫米', color: '#6db8f2' })), button('再画一遍', () => c.play()));
        shell.app.querySelectorAll('.ctrl .readout .v').forEach((e) => { e.style.fontSize = '5rem'; });
      },
    },
    { title: '一句一句看：\n说天气，说气候', text: '<p>抓住一点：说的是一小段时间，还是多年的平均状况。</p>', enter() { flatOk(false); ctx.stage.base({ uDim: .2 }); gather({ boxes: [['天气', '#56b6ff'], ['气候', '#ffc846']], items: SAYINGS }); } },
  ],
};
