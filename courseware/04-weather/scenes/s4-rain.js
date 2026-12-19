import { h, segmented, slider } from '../../../shared/shell/ui.js';
import { chart, chartSvg, axes, pair } from '../../../shared/charts/charts.js';
import { THREE } from '../../../shared/globe/stage.js';
import { ctx, note, player } from '../common.js';
import { trace } from '../trace.js';
import { outdoor } from '../outdoor.js';
import { BEIJING, NEWYORK, sum } from '../data.js';

const R_AXIS = axes([{ rain: BEIJING }, { rain: NEWYORK }], { rStep: 50 }).r, YEARS = '1991—2020 年平均';
const A = { title: '北京', note: YEARS, rain: BEIJING, rAxis: R_AXIS, rainSide: 'left' }, B = { title: '纽约', note: YEARS, rain: NEWYORK, rAxis: R_AXIS, rainSide: 'left' };
const SUMMER = [{ from: 5, to: 7, text: '6—8 月' }];
const share = Math.round((BEIJING[5] + BEIJING[6] + BEIJING[7]) / BEIJING.reduce((x, y) => x + y, 0) * 100);
// 一天（24 小时）的降水量，毫米。取在各等级的范围里：小雨不到 10，中雨 10–25，大雨 25–50
const DAYS = { rain1: 6, rain2: 18, rain3: 36 };
const night = (cls) => { const { stage, shell } = ctx; stage.globe.root.visible = false; stage.look({ uDim: 1 }, 0); stage.rig.drag = false; shell.app.classList.add(cls); stage.own({ remove() { shell.app.classList.remove(cls); } }); };
const fill = (...c) => ctx.stage.overlay(h('div.chart-fill', null, ...c));

/** 雨量器步骤：刻度数字和水面读数线画在画面上，跟着镜头走 */
function gauge() {
  const { stage, shell } = ctx, out = outdoor({ show: 'gauge', weather: 'overcast', view: { lat: 5, lon: -90, fit: .56, offX: 0, offY: 0, target: [0, .98, 0] } });
  stage.rig.drag = false; stage.rig.min = stage.rig.max = .56;
  const el = stage.overlay(h('div.sun-path', { html: '<svg style="overflow:visible;position:absolute;left:0;top:0" width="10" height="10"><g></g></svg>' })), g = el.querySelector('g');
  stage.overlay(h('div.tag-note', { style: { right: '3rem', top: '2rem' } }, '雨量器示意，刻度已放大'));
  const big = stage.overlay(h('div.rain-clock'));
  const v = new THREE.Vector3(), S = { mm: 0, big };
  stage.onFrame(() => {
    const a = stage.renderer.domElement.getBoundingClientRect(), b = shell.stageUi.getBoundingClientRect(), r = stage.size.rem, P = (x, mm) => { const p = stage.project(v.set(x, out.gaugeY(mm), 0)); return [p.x + a.left - b.left, p.y + a.top - b.top]; };
    let s = ''; const halo = `stroke="#0a1426" stroke-width="${.9 * r}" stroke-linejoin="round" paint-order="stroke"`;
    for (let i = 0; i <= 40; i += 10) { const p = P(.56, i); s += `<text x="${p[0] + 1 * r}" y="${p[1] + 1.4 * r}" font-size="${4 * r}" font-weight="700" fill="#fff" ${halo}>${i}${i === 40 ? ' 毫米' : ''}</text>`; }
    if (S.mm > 0) { const p = P(-.5, S.mm), q = P(.5, S.mm); s += `<path d="M${p[0] - 6 * r} ${p[1]}H${q[0]}" stroke="#ffc846" stroke-width="${.45 * r}" stroke-dasharray="${1.2 * r} ${.7 * r}"/><text x="${p[0] - 7 * r}" y="${p[1] + 2 * r}" text-anchor="end" font-size="${5.6 * r}" font-weight="700" fill="#ffc846" ${halo}>${Math.round(S.mm)} 毫米</text>`; }
    const t0 = P(.5, 0), t1 = P(.5, 40); s += `<path d="M${t0[0]} ${t0[1]}V${t1[1]}${Array.from({ length: 21 }, (_, i) => { const p = P(.5, i * 2); return `M${p[0]} ${p[1]}h${-(i % 5 ? 2.6 : 5) * r}`; }).join('')}" stroke="#fff" stroke-width="${.35 * r}" fill="none"/>`;
    g.innerHTML = s; out.fill(S.mm);
  });
  S.out = out; return S;
}

export default {
  title: '降水量柱状图', question: '各月降水量画成柱子，比较季节变化',
  flat: (i) => {
    if (i === 2) return chartSvg({ ...B, title: '纽约各月降水量' });
    if (i < 3) return chartSvg({ ...A, title: '北京各月降水量', bands: i ? SUMMER : [] });
    return `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg">${[A, B].map((d, k) => chartSvg({ ...d, w: 630 }).replace('<svg ', `<svg x="${k * 630}" width="630" height="912" `)).join('')}</svg>`;
  },
  steps: [
    {
      title: '用雨量器\n量降水量', text: '<p>雨、雪、冰雹等都是降水。测量降水量用<b>雨量器</b>，单位是<b>毫米</b>。</p>',
      enter() {
        const { shell, stage } = ctx, S = gauge(); let kind = 'rain2'; const say = h('div.verdict'), name = { rain1: '小雨', rain2: '中雨', rain3: '大雨' };
        const P = player({
          sec: 7, name: '下一天的雨', again: '再下一天', state: (v) => S.out.set(v ? kind : 'overcast', .8),
          start() { S.mm = 0; say.textContent = `下一天的${name[kind]}，看水面升到哪一条刻度。`; },
          at(k) { S.mm = DAYS[kind] * k; S.big.textContent = `${Math.round(k * 24)} 小时`; },
          done() { say.textContent = `水面停在 ${DAYS[kind]} 毫米，这一天的降水量就是 ${DAYS[kind]} 毫米。`; stage.touch(); },
        });
        const seg = segmented(Object.entries(name), kind, (v) => { kind = v; P.restart(); });
        shell.controls(say, seg, P.button); P.play(); return shell.on('reset', () => { kind = 'rain2'; seg.put(kind); P.restart(); });
      },
    },
    {
      title: '北京的降水\n集中在夏季', text: '<p>把一个月里每天的降水量加起来，就是这个月的降水量。12 个月各画一根柱子，就是<b>降水量柱状图</b>。</p>',
      enter() {
        const { stage, shell } = ctx, out = outdoor({ weather: 'cloudy', view: { lat: .3, lon: -90, fit: .3, offY: -10, target: [0, .8, 0] } });
        stage.rig.latMin = 0; stage.rig.min = stage.rig.max = .3; stage.rig.drag = false; shell.app.classList.add('with-chart'); stage.own({ remove() { shell.app.classList.remove('with-chart'); } });
        const c = chart({ ...A, title: '', note: '', w: 1260, h: 520 }); stage.overlay(h('div.low-chart', null, c)); c.hide();
        const b = stage.overlay(h('div.board.month')); stage.overlay(h('div.tag-note', { style: { left: '1rem', top: '2rem' } }, `北京各月降水量，${YEARS}`)); let last = -1;
        const month = (i) => { if (i === last) return; last = i; const mm = BEIJING[i], w = Math.min(1, Math.pow(mm / 175, .8)); b.innerHTML = `<b>${i + 1} 月</b><b>${Math.round(mm)} 毫米</b>`; out.set({ cover: Math.min(1, .15 + mm / 55), dark: Math.min(.8, mm / 210), rain: w * .95 }, .5); c.hot(i); s.set(i + 1); };
        const P = player({ sec: 12, start() { last = -1; c.bands([]); }, at(k) { c.bars(k * 12); month(Math.min(11, Math.floor(k * 12))); }, done() { c.hot(null); c.bands(SUMMER); b.innerHTML = `<b>全年</b><b>${sum(BEIJING)} 毫米</b>`; out.set('cloudy', 2); last = -1; } });
        const s = slider({ label: '月份', min: 1, max: 12, value: 1, ticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], marks: [[1, '1'], [4, '4'], [7, '7'], [10, '10']], format: (v) => `${v} 月`, onInput: (v) => { P.seek(1); c.bars(13); c.bands(SUMMER); month(v - 1); } });
        shell.controls(note(`6、7、8 三个月的降水量约占全年的 ${share}%。`), s, P.button); P.play(); return shell.on('reset', () => P.restart());
      },
    },
    {
      title: '纽约的降水\n各月相差不大', text: '<p>纽约在美国东海岸。画完以后，每根柱子都可以上下拖。</p>',
      enter() {
        night('no-view'); const D = NEWYORK.map(Math.round);
        trace({ kind: 'rain', data: D, axis: R_AXIS, row: '降水/毫米', peak: ['最多', '最少'], tell(v, own) {
          const a = Math.max(...v), b = Math.min(...v); return own ? `改动以后：最多月 ${a} 毫米，最少月 ${b} 毫米，全年 ${sum(v)} 毫米。` : `最多月 ${a} 毫米，最少月 ${b} 毫米，全年 ${sum(NEWYORK)} 毫米。季节变化小。`;
        } });
      },
    },
    {
      title: '北京季节变化大，\n纽约季节变化小', text: '<p>北京夏季多、冬季少；纽约各月差不多。</p>',
      enter() {
        night('no-view'); const { shell } = ctx, C = [chart({ ...A, w: 622, h: 912 }), chart({ ...B, w: 622, h: 912 })], mm = (d) => [Math.max(...d), Math.min(...d)].map(Math.round); fill(pair(...C));
        const r = (n, d, q = mm(d)) => h('div.cmp', null, h('b', null, n), h('span', null, `最多月 ${q[0]}　最少月 ${q[1]}`), h('span', null, `全年 ${sum(d)} 毫米`));
        const P = player({ sec: 5, start: () => C[0].bands([]), at: (k) => C.forEach((c) => c.bars(k * 12.6)), done: () => C[0].bands(SUMMER) });
        shell.controls(r('北京', BEIJING), r('纽约', NEWYORK), P.button); P.play(); return shell.on('reset', () => P.restart());
      },
    },
  ],
};
