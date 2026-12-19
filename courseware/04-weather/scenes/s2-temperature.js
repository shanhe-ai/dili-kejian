import { h, slider, grid, readout } from '../../../shared/shell/ui.js';
import { chart, chartSvg, point, range, rule, axes } from '../../../shared/charts/charts.js';
import { declination, sunLongitude, D2R, R2D } from '../../../shared/globe/geo.js';
import { ctx, num, note, player } from '../common.js';
import { trace } from '../trace.js';
import { outdoor } from '../outdoor.js';
import { DAY, DAY_LAT, LAND, SEA } from '../data.js';

// ---------- 一天：太阳高度按台站纬度和 7 月中旬的直射点算 ----------
const DEC = declination(sunLongitude(196)), alt = (t) => Math.asin(Math.sin(DAY_LAT * D2R) * Math.sin(DEC * D2R) + Math.cos(DAY_LAT * D2R) * Math.cos(DEC * D2R) * Math.cos((t - 12) * 15 * D2R)) * R2D;
const HALF = Math.acos(-Math.tan(DAY_LAT * D2R) * Math.tan(DEC * D2R)) * R2D / 15, RISE = 12 - HALF, SET = 12 + HALF, TOP = alt(12);
const temp = (t) => { const i = Math.min(23, Math.floor(t)); return DAY[i] + (DAY[i + 1] - DAY[i]) * (t - i); };
const clock = (t) => { const m = Math.round(t * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
const DAYX = { values: Array.from({ length: 25 }, (_, i) => i), ticks: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24].map((v) => [v, v]), name: '', line: true };
const dayOpt = { x: DAYX, temp: DAY, tAxis: { min: 14, max: 30, step: 2 }, dots: false };

/** 温度计：红柱跟着气温走 */
function thermometer() {
  const y = (v) => 300 - (v - 10) * 11.2, el = h('div.thermo'), tk = [10, 15, 20, 25, 30].map((v) => `<path d="M62 ${y(v)}h16" stroke="#1c2b40" stroke-width="3"/><text x="84" y="${y(v) + 10}" font-size="28" font-weight="600" fill="#1c2b40">${v}</text>`).join('');
  el.innerHTML = `<svg viewBox="0 0 150 380"><rect x="4" y="4" width="142" height="372" rx="26" fill="#f5f8fb"/><rect x="30" y="38" width="26" height="290" rx="13" fill="#dfe7ef" stroke="#8fa3bd" stroke-width="3"/><circle cx="43" cy="332" r="24" fill="#d8362f"/><rect class="m" x="36" y="100" width="14" height="230" fill="#d8362f"/>${tk}<text x="84" y="360" font-size="28" font-weight="600" fill="#56677f">℃</text></svg>`;
  const m = el.querySelector('.m'); el.set = (v) => { m.setAttribute('y', y(v)); m.setAttribute('height', 332 - y(v)); }; return el;
}

/** 草地、百叶箱、太阳和气温曲线。太阳的左右位置与曲线的横轴对齐，所以能直接上下对照 */
function dayStage({ time = 8, curve = true } = {}) {
  const { stage } = ctx, S = { t: time, trail: false };
  const out = outdoor({ show: 'shelter', weather: { cover: .22, dark: 0 }, view: { lat: .3, lon: -90, fit: .152, offY: -12.5, offX: 0, target: [-6, .8, 0] }, alt: alt(time) });
  stage.rig.drag = false; stage.rig.latMin = 0; stage.rig.min = stage.rig.max = .152; ctx.shell.app.classList.add('with-chart'); stage.own({ remove() { ctx.shell.app.classList.remove('with-chart'); } });
  const c = chart({ ...dayOpt, w: 1260, h: 520 }); stage.overlay(h('div.low-chart', null, c)); if (!curve) c.hide();
  const th = stage.overlay(thermometer()); th.style.left = '1rem'; th.style.top = '3rem';
  const svg = stage.overlay(h('div.sun-path', { html: '<svg style="overflow:visible;position:absolute;left:0;top:0" width="10" height="10"><g></g></svg>' })), g = svg.querySelector('g');
  stage.overlay(h('div.tag-note', { style: { right: '3rem', top: '2rem' } }, '朝南看；太阳高度示意，未按真实比例'));
  const ybase = () => stage.size.rem * 36, y = (t) => ybase() - Math.max(-6, alt(t)) / TOP * stage.size.rem * 25;
  S.pos = (t) => [c.xAt(t), y(t)];
  S.draw = () => {
    const bx = ctx.shell.stageUi.getBoundingClientRect(), r = stage.size.rem, P = (t) => { const p = S.pos(t); return `${(p[0] - bx.left).toFixed(1)} ${(p[1] - bx.top).toFixed(1)}`; };
    let d = ''; for (let i = 0; i <= 60; i++) d += (i ? 'L' : 'M') + P(RISE + (SET - RISE) * i / 60);
    let s = `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="${.4 * r}" stroke-dasharray="${1.2 * r} ${1 * r}"/>`;
    const drop = (t, text, col, dx) => { const p = S.pos(t), x = p[0] - bx.left, y0 = p[1] - bx.top, y1 = c.yAt('temp', temp(t)) - bx.top; return `<path d="M${x} ${y0 + 3.4 * r}V${y1}" stroke="${col}" stroke-width="${.45 * r}" stroke-dasharray="${1.2 * r} ${.9 * r}"/><text x="${x + dx * r}" y="${y0 + 7.6 * r}" font-size="${3.2 * r}" font-weight="700" fill="#fff" stroke="#10203a" stroke-width="${.8 * r}" paint-order="stroke" stroke-linejoin="round" text-anchor="${dx < 0 ? 'end' : 'start'}">${text}</text>`; };
    if (S.trail) s += drop(12, '12 时，太阳最高', '#ffc846', -1) + drop(14, '14 时，气温最高', '#ff6b62', 1);
    g.innerHTML = s;
  };
  stage.onFrame(() => { const p = S.pos(S.t); out.sun({ x: p[0], y: p[1], alt: alt(S.t), az: (S.t - 12) * 15 * D2R }); th.set(temp(S.t)); S.draw(); });
  S.set = (t) => { S.t = t; stage.touch(); if (S.on) S.on(t); };
  S.chart = c; S.set(time); return S;
}
const fill = (...c) => ctx.stage.overlay(h('div.chart-fill', null, ...c));
const hide = () => { const { stage, shell } = ctx; shell.app.classList.add('no-view'); stage.own({ remove() { shell.app.classList.remove('no-view'); } }); stage.globe.root.visible = false; stage.look({ uDim: 1 }, 0); stage.rig.drag = false; };
const LT = LAND.t.map(Math.round), two = () => axes([{ temp: LAND.t }, { temp: SEA.t }], { tStep: 10 }).t;
const seaLine = { name: '海洋', values: SEA.t, color: '#1f78c1', at: 10, side: -1 };
let day;

export default {
  title: '气温曲线', question: '午后 2 时最热，日出前后最冷',
  flat: (i) => (i < 3 ? chartSvg({ ...dayOpt, dots: true, title: '气温日变化曲线图', x: { ...DAYX, name: '时' }, marks: [point('temp', 14, '14 时最高'), point('temp', 5, '5 时最低', -1), range('气温日较差', { at: .9 })] })
    : chartSvg({ title: i > 3 ? '气温年变化曲线图（40°N，陆地和海洋）' : '气温年变化曲线图（40°N 陆地）', temp: LAND.t, tAxis: two(), lines: i > 3 ? [seaLine] : [], marks: [range(i > 3 ? '陆地年较差' : '气温年较差', { at: 5.3 }), point('temp', 6, '7 月最高'), point('temp', 0, '1 月最低', -1), ...(i > 3 ? [seaMark(7, '8 月最高', true), seaMark(1, '2 月最低')] : [])] })),
  steps: [
    {
      title: '一天里，\n午后 2 时最热', text: '<p>草地上的白色木箱叫<b>百叶箱</b>，里面的温度计离地面 1.5 米，测的是空气的温度。</p>',
      enter() {
        const { shell, stage } = ctx; day = dayStage({ time: 0, curve: false }); const D = day, read = readout('时刻和气温', '');
        D.on = (t) => read.set(`${clock(t)}　${num(temp(t))} ℃`);
        const P = player({ sec: 11, start() { stage.tween('day', 0, () => {}); D.trail = false; D.chart.marks(); }, at(k) { D.chart.reveal(k * 24); D.set(k * 24); }, done() { D.chart.marks(point('temp', 14, '最高气温')); D.trail = true; stage.tween('day', 1.4, (k) => D.set(24 - 10 * k)); } });
        shell.controls(note('正午太阳最高，但最热的时刻要晚一些，在午后 2 时左右。'), read, P.button); P.play(); return shell.on('reset', () => P.restart());
      },
    },
    {
      title: '拖动时间，\n看太阳和气温', text: '<p>正午以后太阳开始变低，气温却还在上升。</p>',
      enter() {
        const { shell } = ctx; day = dayStage({ time: 12 }); day.trail = true; const a = readout('气温', '', { unit: '℃' }), b = readout('太阳高度', '', { unit: '' }), box = h('div.grid.c2', null, a, b);
        const bar = rule(12, ''); day.chart.marks(bar);
        const s = slider({ label: '时刻', min: 0, max: 24, step: 1 / 12, value: 12, marks: [[6, '6 时'], [12, '12 时'], [18, '18 时']], ticks: [6, 12, 14, 18], format: (t) => clock(t), onInput: (t) => { P.seek(t / 24); day.set(t); } });
        day.on = (t) => { bar.at = t; day.chart.redraw(); a.set(num(temp(t))); const v = alt(t); b.set(v > 0 ? `${Math.round(v)}°` : '日落后'); if (v <= 0 && t < 12) b.set('日出前'); s.set(t); };
        const P = player({ name: '播放一天', sec: 10, at: (k) => day.set(k * 24) }), mid = () => { P.restart(true); day.set(12); }; mid();
        box.querySelectorAll('.v').forEach((v) => { v.style.fontSize = '5rem'; });
        shell.controls(box, s, P.button); return shell.on('reset', mid);
      },
    },
    {
      title: '一天里，\n日出前后最冷', text: '<p>太阳落山以后，没有阳光，气温一直在降，到日出前后最低。</p>',
      enter() {
        const { shell, stage } = ctx; day = dayStage({ time: 14 }); const D = day, c = D.chart, bar = rule(14, ''), len = 10 + RISE, read = readout('时刻和气温', ''), M = [point('temp', 14, '14 时最高'), point('temp', 5, '日出前后最低', -1)];
        D.on = (t) => { bar.at = t; c.redraw(); read.set(`${clock(t)}　${num(temp(t))} ℃`); };
        const P = player({ sec: 8, start() { stage.tween('range', 0, () => {}); c.marks(bar); }, at: (k) => D.set((14 + len * k) % 24), done() { c.marks(M); stage.tween('range', 2.4, () => {}, { done: () => c.marks(point('temp', 14, ''), point('temp', 5, ''), range('气温日较差', { at: .9 })) }); } });
        shell.controls(note('一天中最高气温与最低气温之差，叫气温日较差。'), read, P.button); P.play(); return shell.on('reset', () => P.restart());
      },
    },
    {
      title: '气温年变化曲线\n是这样画出来的', text: `<p>${LAND.where}。画完以后，每个点都可以上下拖。</p>`,
      enter() {
        hide(); trace({ kind: 'temp', data: LT, axis: two(), from: 10, row: '气温/℃', peak: ['最高', '最低'], tell(v, own) {
          const a = Math.max(...v), b = Math.min(...v); return `${own ? '改动以后' : '北半球陆地上'}：${v.indexOf(a) + 1} 月最高，${v.indexOf(b) + 1} 月最低，年较差 ${a - b} ℃。`;
        } });
      },
    },
    {
      title: '北半球海洋\n8 月最热，\n比陆地晚一个月', text: `<p>海洋升温和降温都比陆地慢。海洋的资料取自${SEA.where}。</p>`,
      enter() {
        hide(); const { shell, stage } = ctx, c = chart({ w: 1260, h: 912, title: '北半球陆地和海洋的气温', note: '都在 40°N，2001—2020 年平均', temp: LAND.t, tAxis: two() }), a = readout('陆地', '', { unit: '℃', color: '#ff8a80' }), b = readout('海洋', '', { unit: '℃', color: '#5fb4f5' }); fill(c);
        const put = (i) => { a.set(num(LAND.t[i])); b.set(num(SEA.t[i])); s.set(i + 1); };
        const s = slider({ label: '月份', min: 1, max: 12, value: 7, ticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], marks: [[1, '1'], [4, '4'], [7, '7'], [10, '10']], format: (v) => `${v} 月`, onInput: (v) => { if (P.k < 1) end(); c.hot(v - 1); put(v - 1); } });
        const line = { ...seaLine, p: 0 }, end = () => { P.seek(1); c.reveal(11); delete line.p; c.lines([line]); c.hot(null); c.marks(seaMark(7, '8 月'), seaMark(1, '2 月'), point('temp', 6, '7 月'), point('temp', 0, '1 月', -1)); };
        const P = player({ sec: 8, start() { c.marks(); c.hot(null); c.reveal(0); line.p = 0; c.lines([]); }, at(k) { const x = k * 22; c.reveal(Math.min(11, x)); if (x > 11) { line.p = x - 11; c.lines([line]); } put(Math.min(11, Math.floor(x % 11.001))); }, done() { end(); put(6); } });
        shell.controls(grid(2, a, b), s, P.button); put(0); P.play(); return shell.on('reset', () => P.restart());
      },
    },
    {
      title: '陆地年较差大，\n海洋年较差小', text: '<p>一年中最高与最低的月平均气温之差，叫<b>气温年较差</b>。</p><p>陆地冬冷夏热，年较差大；海洋冬夏相差较小。</p>',
      enter() {
        hide(); const { shell } = ctx, t = two(), mk = (d, color) => chart({ w: 622, h: 912, title: d.name, temp: d.t, tAxis: t, cls: color }), a = mk(LAND, 'land'), b = mk(SEA, 'sea'); fill(a, b).style.gridTemplateColumns = '1fr 1fr';
        const R = [[a, range('年较差', { at: 5 })], [b, range('年较差', { at: .4 })]];
        const P = player({ sec: 5, start: () => R.forEach(([c]) => c.marks()), at: (k) => R.forEach(([c]) => c.reveal(k * 11)), done: () => R.forEach(([c, m]) => c.marks(m)) });
        shell.controls(readout('陆地', num(Math.max(...LAND.t) - Math.min(...LAND.t)), { unit: '℃', color: '#ff8a80' }), readout('海洋', num(Math.max(...SEA.t) - Math.min(...SEA.t)), { unit: '℃', color: '#5fb4f5' }), P.button); P.play(); return shell.on('reset', () => P.restart());
      },
    },
  ],
};
/** 在海洋曲线上圈出一个点 */
const seaMark = (i, t, right) => ({ draw(p) { const x = p.X(i), y = p.Yt(SEA.t[i]); return `<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#1f78c1" stroke-width="5"/><text x="${x + (right ? 28 : 0)}" y="${y + (right ? -14 : 56)}" font-size="34" font-weight="700" fill="#1f78c1" text-anchor="${right ? 'start' : 'middle'}" stroke="${p.c.halo}" stroke-width="9" paint-order="stroke">${t}</text>`; } });
