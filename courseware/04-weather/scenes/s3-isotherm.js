import { h, button, segmented, grid } from '../../../shared/shell/ui.js';
import { chart, chartSvg } from '../../../shared/charts/charts.js';
import { ctx, num, paper, fold, note, later } from '../common.js';
import { D, T_EDGES, loadTemp, tempMap, bubble, place, centre } from '../climate.js';
import { at } from '../field.js';
import { LAND, SEA } from '../data.js'; // 和“气温曲线”里用的是同两个地点
import { lab, stepTemp, SAND, WATER, T0 } from '../lab.js';

const A = '#ffb347', B = '#62c8ff', deg = (v) => `${num(v, 0)} ℃`;
const monthSeg = (v, f) => segmented([['jan', '1 月'], ['jul', '7 月']], v, f);
const globe = (v) => { const { stage } = ctx; centre(150); stage.base({ uGrid: .3 }); stage.home({ roll: 0, fit: .84, offY: -4, ...v }); };
/** 两处地点的气温对照表 */
function table(a, b) {
  const el = h('div.two'), row = (m) => { const s = h('span'), v = h('b'); el.append(h('div', { style: { '--c': m.color } }, h('i'), s, v)); return () => { s.textContent = place(m); v.textContent = deg(m.v); }; };
  const r = [row(a), row(b)], d = h('div.verdict'); el.put = () => { r.forEach((f) => f()); d.textContent = `两地相差 ${num(Math.abs(Math.round(a.v) - Math.round(b.v)), 0)} ℃`; }; el.diff = d; return el;
}
// 从 20°N 到 70°N，沿一条经线跨过哪些等温线
const LON = 110, crossing = (m) => { const f = D[m].soft, o = []; for (let la = 20; la < 70; la += .25) for (const v of T_EDGES) { const a = at(f, la, LON) - v, b = at(f, la + .25, LON) - v; if ((a < 0) !== (b < 0)) o.push([la + .25 * a / (a - b), v]); } return o; };

// ---------- 沙子和水 ----------
const N = 60, LAMP = 10, END = 30; // 每半分钟一个点；灯照 10 分钟
const XA = { values: Array.from({ length: N + 1 }, (_, i) => i / 2), ticks: [0, 5, 10, 15, 20, 25, 30].map((m) => [m * 2, m]), name: '分钟', line: true, every: 10 };
const run = () => { const s = [T0], w = [T0]; for (let i = 0; i < N; i++) { const on = i / 2 < LAMP; s.push(stepTemp(s[i], SAND, on, .5)); w.push(stepTemp(w[i], WATER, on, .5)); } return [s, w]; };
const [S0, W0] = run();
const labOpt = { x: XA, tAxis: { min: 15, max: 40, step: 5 }, tName: '温度（℃）', smooth: false, dots: false };
let isLab = false;
function experiment() {
  const { stage, shell } = ctx, K = lab(); shell.app.classList.add('with-chart'); stage.own({ remove() { shell.app.classList.remove('with-chart'); } });
  const sand = Array(N + 1).fill(null), wl = { name: '', values: Array(N + 1).fill(T0), color: '#1f78c1', dots: false, p: 0 }, c = chart({ ...labOpt, w: 1260, h: 520, temp: S0, lines: [wl] }); stage.overlay(h('div.low-chart', null, c));
  const tag = [0, 1].map((k) => stage.overlay(h('div.lab-read', { class: k ? 'w' : 's' }))); stage.overlay(h('div.tag-note', { style: { left: '50%', top: '2rem', transform: 'translateX(-50%)' } }, '模拟实验，温度为示意'));
  const X = { t: 0, on: false, run: false, speed: 2.6, a: T0, b: T0, rec: [], onLamp: null, onEnd: null, auto: false };
  const show = () => { K.temps(X.a, X.b); ['沙子', '水'].forEach((n, k) => { tag[k].innerHTML = `${n} <b>${num(k ? X.b : X.a)} ℃</b>`; }); };
  X.lamp = (v) => { X.on = v; K.light(v); if (X.t < END) X.rec.push([X.t, v]); if (X.onLamp) X.onLamp(v); };
  X.reset = () => { X.t = 0; X.a = X.b = T0; X.run = false; X.auto = false; X.rec = []; sand.fill(null); sand[0] = T0; wl.values.fill(T0); wl.p = 0; c.set({ temp: sand }, 0); c.bands([]); X.on = false; K.light(false); show(); if (X.onLamp) X.onLamp(false); };
  const bands = () => { const o = []; X.rec.forEach(([t, v], i) => { if (v) o.push({ from: t * 2, to: (X.rec[i + 1] ? X.rec[i + 1][0] : X.t) * 2, text: '开灯', color: '#f0a020' }); }); c.bands(o.filter((q) => q.to > q.from).map((q) => ({ ...q, text: q.to - q.from > 7 ? q.text : '' }))); };
  stage.tick((dt) => {
    if (!X.run) return; let left = Math.min(dt, .1) * X.speed;
    while (left > 1e-6 && X.t < END) { // 按半分钟的格子走，正好记在点上
      const e = (Math.floor(X.t * 2 + 1e-6) + 1) / 2, d = Math.min(left, e - X.t); X.a = stepTemp(X.a, SAND, X.on, d); X.b = stepTemp(X.b, WATER, X.on, d); X.t += d; left -= d;
      if (X.t >= e - 1e-6) { X.t = e; const i = Math.round(e * 2); sand[i] = X.a; wl.values.fill(X.b, i); wl.p = i; c.set({ temp: sand }, 0); if (X.auto && e === LAMP) X.lamp(false); }
    }
    bands(); show(); if (X.t >= END) { X.run = false; if (X.onEnd) X.onEnd(); }
  });
  stage.onFrame(() => { const r = shell.stageUi.getBoundingClientRect(), q = stage.renderer.domElement.getBoundingClientRect(); tag.forEach((el, k) => { const p = K.spot(k); el.style.left = `${p.x + q.left - r.left}px`; el.style.top = `${p.y + q.top - r.top}px`; }); });
  X.reset(); X.chart = c; return X;
}

export default {
  title: '等温线和世界气温分布', card: '等温线和<br>世界气温分布', question: '同一纬度，陆地和海洋的气温不同', flat: true,
  load: loadTemp,
  onFlat(v) { const { stage } = ctx; if (isLab) { paper(v ? chartSvg({ ...labOpt, title: '沙子和水的温度变化（模拟示意）', temp: S0, lines: [{ name: '水', values: W0, color: '#1f78c1', dots: false, at: 34, side: 1 }], bands: [{ from: 0, to: LAMP * 2, text: '开灯', color: '#f0a020' }], marks: [{ draw: (p) => `<text x="${p.X(22)}" y="${p.Yt(38)}" font-size="34" font-weight="700" fill="${p.c.temp}">沙子</text>` }] }) : null); } else { paper(null); stage.unfold(v); } },
  leave() { isLab = false; paper(null); centre(0); },
  steps: [
    {
      title: '同一纬度，\n陆地和海洋气温不同', text: '<p>两个地点都在 40°N，一个在陆地上，一个在海洋上。</p>',
      enter() {
        const { stage, shell } = ctx; globe({ lat: 24, lon: 142 }); stage.line({ lat: 40 }, { color: '#ffffff', width: 5, ghost: .2 });
        const map = tempMap({ on: false }), a = bubble({ lat: 40, lon: 105, color: A, drag: false }), b = bubble({ lat: 40, lon: 180, color: B, drag: false }), t = table(a, b), say = note(); map.show(1.4);
        const put = (m) => { map.set(m); season.put(m); [[a, LAND], [b, SEA]].forEach(([q, d]) => { q.v = d.t[m === 'jan' ? 0 : 6]; q.set(deg(q.v)); }); t.put(); say.textContent = m === 'jan' ? '1 月，同纬度的陆地比海洋冷。' : '7 月，同纬度的陆地比海洋热。'; };
        const season = monthSeg('jan', put); put('jan'); shell.controls(say, season, t); return shell.on('reset', () => put('jan'));
      },
    },
    {
      title: '拖动标记，\n比较两地的气温', text: '<p>也可以点地球，近的那个标记会移过去。</p><p>气温大致由低纬向高纬逐渐降低。</p>',
      enter() {
        const { stage, shell } = ctx; globe({ lat: 18, lon: 112 }); const map = tempMap(), t = h('div'); let T = null;
        const put = () => { for (const m of [a, b]) { m.v = map.at(m.lat, m.lon); m.set(deg(m.v)); } if (T) T.put(); };
        const a = bubble({ lat: 0, lon: 114, color: A, onMove: put }), b = bubble({ lat: 60, lon: 114, color: B, onMove: put }); T = table(a, b); t.append(T); put();
        stage.onTap((p) => { if (!p) return; const d = (m) => (m.pin.visible ? Math.hypot(m.lat - p.lat, (((m.lon - p.lon + 540) % 360) - 180) * Math.cos(p.lat * Math.PI / 180)) : 999); (d(a) <= d(b) ? a : b).put(p.lat, p.lon); });
        shell.controls(T, T.diff, monthSeg('jan', (m) => { map.set(m); put(); }));
        return shell.on('reset', () => { a.put(0, 114); b.put(60, 114); });
      },
    },
    {
      title: '等温线的读法', text: '<p>把气温相同的各点连成线，就是<b>等温线</b>。同一条线上，气温处处相等。</p>',
      enter() {
        const { shell } = ctx; globe({ lat: 20, lon: 120 }); const map = tempMap(); map.iso(true, 2.4); const say = h('div.verdict'), season = monthSeg('jan', (m) => { map.set(m); });
        const go = (m, v) => { if (map.month !== m) { season.put(m); map.set(m); } if (!ctx.stage.unfolded) ctx.stage.view(v, 1.6); };
        const TXT = {
          dir: ['等温线大致东西延伸，气温由低纬向高纬逐渐降低。陆地上的线比海洋上曲折。', () => go('jan', { lat: 20, lon: 120, fit: .84 })],
          den: ['线越密，气温差异越大；线越疏，气温差异越小。1 月，亚洲东部的线很密。', () => go('jan', { lat: 44, lon: 122, fit: 1.35 })],
          low: ['线闭合，里面比外面冷，是低温中心。1 月，亚洲北部有一个低温中心。', () => go('jan', { lat: 58, lon: 122, fit: 1.3 })],
          high: ['线闭合，里面比外面热，是高温中心。7 月，北非和西亚有一个高温中心。', () => go('jul', { lat: 24, lon: 34, fit: 1.2 })],
        };
        const bs = [['dir', '看延伸方向'], ['den', '看疏密'], ['low', '低温中心'], ['high', '高温中心']].map(([k, n]) => { const b = button(n, () => { bs.forEach((x) => x.classList.toggle('on', x === b)); say.textContent = TXT[k][0]; TXT[k][1](); }); return b; });
        bs[0].classList.add('on'); say.textContent = TXT.dir[0]; shell.controls(say, grid(2, ...bs), season);
        return shell.on('reset', () => { bs.forEach((x, i) => x.classList.toggle('on', !i)); say.textContent = TXT.dir[0]; season.put('jan'); map.set('jan'); });
      },
    },
    {
      title: '北半球 1 月的\n等温线比 7 月密', text: '<p>等温线越密，南北气温差异越大。北半球 1 月南北气温差异比 7 月大。</p>',
      enter() {
        const { shell, stage } = ctx; globe({ lat: 40, lon: 118, fit: .9 }); const map = tempMap(), say = h('div.verdict'), track = stage.lines([[[20, LON], [45, LON], [70, LON]]], { color: '#e0218a', width: 9, r: 1.005 }); map.avoid = LON; track.show(false);
        let tags = [], dots = null, ready = false;
        const cross = () => {
          tags.forEach((t) => t.remove()); if (dots) dots.remove(); const c = crossing(map.month); dots = stage.points(c.map(([lat]) => ({ lat, lon: LON, size: 30, color: '#e0218a' })), { outline: 5, r: 1.006 });
          tags = c.map(([lat, v], i) => stage.label({ text: `${num(v, 0)} ℃`, cls: i % 2 ? 'cross l' : 'cross', lat, lon: LON })); say.textContent = `沿 110°E 从 20°N 到 70°N，${map.month === 'jan' ? 1 : 7} 月跨过 ${c.length} 条等温线。`;
        };
        const set = (m) => { map.set(m); season.put(m); if (ready) cross(); }, season = monthSeg('jan', set);
        say.textContent = '粉色的线沿 110°E，从 20°N 到 70°N。'; map.iso(true, 1.4); later(1.6, () => { ready = true; track.show(true); track.grow(1); later(1, cross, 'cross'); }, 'track');
        shell.controls(say, season); return shell.on('reset', () => set('jan'));
      },
    },
    {
      title: '陆地升温快、降温快，\n海洋升温慢、降温慢', text: '<p>用沙子代表陆地，用水代表海洋。两盏同样的灯，照 10 分钟，再关灯。</p>',
      enter() {
        const { shell } = ctx; isLab = true; fold(); const X = experiment(); if (shell.flat) paper(null);
        const sw = button('开灯', () => { if (X.t >= END) X.reset(); X.auto = false; X.lamp(!X.on); X.run = true; pause.set('暂停', 'pause'); });
        const pause = button('暂停', () => { if (X.t === 0 || X.t >= END) { auto(); return; } X.run = !X.run; label(); }, { kind: 'primary', icon: 'pause' }), label = () => pause.set(X.run ? '暂停' : X.t >= END ? '再看一遍' : X.t > 0 ? '继续播放' : '播放', X.run ? 'pause' : 'play');
        const auto = () => { X.reset(); X.auto = true; X.lamp(true); X.run = true; label(); };
        X.onLamp = (v) => sw.set(v ? '关灯' : '开灯'); X.onEnd = label; auto();
        shell.controls(note('沙子升温快、降温也快，水升温慢、降温也慢。陆地和海洋也是这样，所以冬天陆地更冷，夏天陆地更热。'), grid(2, pause, sw));
        const off = shell.on('reset', auto); return () => { off(); isLab = false; paper(null); };
      },
    },
  ],
};
