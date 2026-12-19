import { h, button, toggle, slider, segmented, player, grid } from '../../../shared/shell/ui.js';
import { chart, chartSvg } from '../../../shared/charts/charts.js';
import { ctx, card, after, latLines, centerLon, note, monthTag, MONTHS, latText, bytes, once, types, flatState } from '../common.js';
import { belts, beltLabel, windArrows, LOW, HIGH } from '../air3d.js';
import { beltOf, seasonOf, yearOf, idealClimate, rainField, CLIMATES, typeAt, TYPE_W, TYPE_H } from '../model.js';
import { climateFigure } from '../flat.js';
import { WEST, STATION } from '../assets/data.js';
import rainBin from '../assets/rain.bin';

const rain = once(() => rainField(bytes(rainBin)));
const COL = { el: LOW, tr: '#f4dc8c', sh: HIGH, we: '#a8e0b4', sl: '#ffb59a', pe: '#d7def0', ph: '#9fc8ff' }, key = (b) => b.id.slice(0, 2), NAME = { el: '赤道低压带', tr: '信风带', sh: '副热带高压带', we: '西风带', sl: '副极地低压带', pe: '极地东风带', ph: '极地高压带' };
const set = (view) => { const { stage } = ctx; centerLon(0); stage.base({ uDim: .9 }); stage.home({ lat: 24, lon: 6, roll: 0, fit: .92, ...view }); stage.rig.latMin = -50; stage.rig.latMax = 60; };
const AX = { tAxis: { min: -10, max: 40, step: 10 }, rAxis: { min: 0, max: 350, step: 70 } };
/** 地球右边的面板：全年由谁控制 + 气候图 */
function panel({ strip = true, axes = AX } = {}) {
  const name = h('b'), where = h('span'), cells = Array.from({ length: 12 }, (_, i) => h('i', null, String(i + 1))), legend = h('div.year-key'), c = chart({ w: 640, h: 460, temp: Array(12).fill(0), rain: Array(12).fill(0), ...axes });
  const el = h('div.side', null, h('div.side-head', null, name, where), strip ? h('div.year', null, cells) : null, strip ? legend : null, c); ctx.stage.overlay(el); el.chart = c;
  el.put = ({ title, sub, lat, temp, rain: r }, d = .2) => { name.textContent = title; where.textContent = sub || ''; c.set({ temp, rain: r, ...axes }, d); const y = yearOf(lat); y.forEach((b, i) => { cells[i].style.background = COL[key(b)]; }); legend.replaceChildren(...[...new Set(y.map(key))].map((k) => h('span', null, h('i', { style: { background: COL[k] } }), NAME[k]))); };
  el.hot = (m) => { cells.forEach((x, i) => x.classList.toggle('on', i === m)); c.hot(m); }; return el;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** 会动的气压带，按月份 */
function moving({ opacity = .5, arrows = true, month = 6 } = {}) { let s = seasonOf(month); const B = belts({ shift: s, opacity }), W = arrows ? windArrows({ shift: s, width: 2.4, opacity: .8 }) : null; return { get s() { return s; }, B, W, to(m, d = .8) { const a = s, b = seasonOf(m); ctx.stage.tween('mv', d, (t) => { s = mix(a, b, t); B.put({ shift: s }); if (W) W.put({ shift: s }); }); } }; }
/** 全球降水图层 */
const R_STOPS = [[0, 214, 178, 110, 235], [.5, 232, 210, 150, 190], [1.5, 240, 240, 220, 60], [3, 150, 205, 235, 150], [6, 60, 140, 220, 215], [10, 20, 70, 180, 240], [16, 40, 20, 120, 250]];
function paintRain(cv, m) { const w = 288, H = 144, g = cv.getContext('2d'), f = rain(); cv.width = w; cv.height = H; const im = g.createImageData(w, H); for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < w; x++, p += 4) { const v = f(m, 90 - (y + .5) * 1.25, -180 + (x + .5) * 1.25); let i = 1; while (i < R_STOPS.length - 1 && v > R_STOPS[i][0]) i++; const a = R_STOPS[i - 1], b = R_STOPS[i], t = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))); for (let k = 0; k < 4; k++) im.data[p + k] = a[k + 1] + (b[k + 1] - a[k + 1]) * t; } g.putImageData(im, 0, 0); return cv; }
function rainLayer(m0) { const cv = [0, 1].map(() => document.createElement('canvas')), L = cv.map((c, i) => ctx.stage.layer(paintRain(c, m0), { opacity: i ? 0 : .85, relief: .3 })); let a = 0, m = m0; return { set(k) { if (k === m) return; m = k; const b = 1 - a; paintRain(cv[b], k); L[b].update(); L[b].fade(.85, .6); L[a].fade(0, .6); a = b; } }; }
/** 只点亮某一种气候 */
function typeLayer(id) {
  const m = types(), cv = document.createElement('canvas'), w = TYPE_W / 2, H = TYPE_H / 2; cv.width = w; cv.height = H; const g = cv.getContext('2d'), paint = (k) => { const im = g.createImageData(w, H), all = CLIMATES.map((c) => [c.id, [1, 3, 5].map((i) => parseInt(c.c.slice(i, i + 2), 16))]), C = new Map(all); for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < w; x++, p += 4) { const t = m[y * 2 * TYPE_W + x * 2], c = C.get(t); if (!t) continue; if (c && (!k || k === t)) { im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 245; } else { im.data[p] = 18; im.data[p + 1] = 26; im.data[p + 2] = 44; im.data[p + 3] = 130; } } g.putImageData(im, 0, 0); };
  paint(id); const L = ctx.stage.layer(cv, { opacity: .92, relief: .35 }); return { put(k) { paint(k); L.update(); } };
}
const spot = (st, text) => ctx.stage.label({ text, lat: st.lat, lon: st.lon, cls: 'dot', color: '#ffc846' });
/** 平面图：有台站时画它的气候图，没有时画气候带示意图 */
const fig = flatState(), show = (s, title) => fig.put({ title, temp: s.temp, rain: s.rain });
const IDEAL = '气压带和风带为理想模式', SRC = '气候图：WMO 常年值<br>1991—2020 年，NOAA 发布', SRC2 = `${SRC}<br>${IDEAL}`;
/** 实际气候的名字：五种以外，这条路线上只遇到 60°N 的温带大陆性气候；0 是海上 */
const REAL = { 0: '', 8: '温带大陆性气候', ...Object.fromEntries(CLIMATES.map((c) => [c.id, c.name])) };

export default {
  title: '气压带和风带对气候的影响', card: '气压带和风带<br>对气候的影响', question: '一年里由谁控制，决定了一个地方的气候。',
  flat: () => (fig.now ? chartSvg(fig.now) : climateFigure()),
  steps: [
    {
      title: '地中海沿岸：\n夏季干燥，冬季多雨', text: '<p>阿尔及尔在地中海边上。7 月平均气温 26 ℃，降水量不到 2 毫米。</p>',
      enter() {
        set({ lat: 30, lon: 8, fit: .84, offX: -32 }); note(SRC, true); const s = STATION.algiers, p = panel({ strip: false }), m = moving({ opacity: .62, month: 0 }), say = card(), L = ['sh-n', 'we-n'].map((id) => beltLabel(beltOf(id), { shift: () => m.s, off: -30 })); spot(s, '阿尔及尔'); show(s, '阿尔及尔（36.7°N，3.2°E）'); p.put({ title: '阿尔及尔（36.7°N）', sub: '地中海南岸', lat: s.lat, temp: s.temp, rain: s.rain }, 0);
        const go = (jul) => { sel.put(jul ? 1 : 0); m.to(jul ? 6 : 0, 2); p.hot(jul ? 6 : 0); L[0].show(jul); L[1].show(!jul); if (jul) say.put('7 月：副热带高压带控制', '气压带和风带北移。这里盛行下沉气流，不容易成云致雨。', HIGH); else say.put('1 月：西风带控制', '气压带和风带南移。西风从海洋带来水汽，多雨。', COL.we); };
        const sel = segmented([[0, '1 月'], [1, '7 月']], 0, (v) => { after(0, () => {}); go(!!v); }); sel.addEventListener('click', () => after(0, () => {})); ctx.shell.controls(say, sel); go(false); after(3, () => go(true));
      },
    },
    {
      title: '不同的气压带和风带，\n带来不同的天气', text: '<p>真实的降水：蓝色多，黄色少。</p>',
      enter() {
        set({ lat: 8, lon: 10, fit: .8, offY: 7 }); fig.put(null); ctx.stage.overlay(h('div.model-note', null, '这里按教材的理想模式画，没有考虑海陆分布和地形，实际范围和它有出入。例如 7 月，图上的赤道低压带盖住了撒哈拉沙漠南部，那里实际常年干燥。')); latLines([0, 30, -30]); note(`降水：© 2016 GPCP<br>1991—2020 年各月平均<br>${IDEAL}`, true); const R = rainLayer(0), t = monthTag(0); let s = seasonOf(0); const ids = ['el', 'sh-n', 'sh-s', 'we-n', 'we-s', 'tr-n', 'tr-s'], L = new Map(ids.map((id) => [id, beltLabel(beltOf(id), { shift: () => s, shown: false, off: 22 })])), B = belts({ only: [], opacity: .42, shift: s }), say = card(); say.classList.add('dense', 'ideal');
        const T = { el: ['理想模式：赤道低压带，多雨', '盛行上升气流，水汽容易凝结。', LOW], sh: ['理想模式：副热带高压带，少雨', '盛行下沉气流，空气干燥。', HIGH], tr: ['理想模式：信风带，多数地方少雨', '风从较高纬度吹向低纬度，气温升高，水汽不易凝结；在大陆内部和西岸又是从陆地吹来的。从海洋吹向陆地的迎风岸（大陆东岸）例外，降水多。', '#f4dc8c'], we: ['理想模式：西风带，大陆西岸多雨', '风从海洋吹来，温和湿润。', '#a8e0b4'] };
        const pick = (k) => { const on = ids.filter((id) => id.slice(0, 2) === k); B.put({ only: on }); L.forEach((l, id) => l.show(on.includes(id))); say.firstChild.textContent = T[k][0]; say.lastChild.textContent = T[k][1]; say.style.setProperty('--c', T[k][2]); };
        const put = (k) => { const a = s, b = seasonOf(k); R.set(k); t.put(k); sl.set(k); ctx.stage.tween('mv', .7, (q) => { s = mix(a, b, q); B.put({ shift: s }); }); }, sl = slider({ label: '月份', min: 0, max: 11, value: 0, format: (k) => `${k + 1} 月`, ticks: [0, 3, 6, 9, 11], marks: MONTHS, onInput: put });
        ctx.shell.controls(say, pills([['el', '赤道低压带', LOW], ['sh', '副热带高压带', HIGH], ['tr', '信风带', '#f4dc8c'], ['we', '西风带', '#a8e0b4']], 'el', pick), sl); pick('el');
      },
    },
    {
      title: '从赤道往北，\n控制全年的带在变化', text: '<p>从赤道非洲向北，穿过撒哈拉沙漠，走到欧洲西部。右边的色条是 12 个月各由谁控制。</p>',
      enter() {
        const { stage, shell } = ctx; set({ lat: 26, lon: 8, fit: .84, offX: -33 }); fig.put(null); note(`气候图：Beck 等（2023）<br>${IDEAL}`, true); const mv = moving({ opacity: .46, arrows: false, month: 0 }), p = panel(), line = stage.line({ lat: 0 }, { color: '#ffd24a', width: 6, order: 4 }), dot = stage.label({ text: '', lat: 0, lon: 20, cls: 'dot', color: '#ffc846' }); let m = 0, on = true, acc = 0; latLines([0], { labels: false });
        const judge = card(); let at = ''; const month = () => { p.querySelector('.side-head span').textContent = `${at}　${m + 1} 月`; }; judge.classList.add('dense');
        const go = (v, d = .12) => { const [lo, T, R] = WEST[v]; line.set({ lat: v }); dot.lat = v; dot.lon = lo; dot.set(latText(v)); stage.touch(); at = `经度 ${Math.abs(lo).toFixed(0)}°${lo < 0 ? 'W' : 'E'}`; p.put({ title: latText(v), sub: at, lat: v, temp: T, rain: R }, d); p.hot(m); month(); const ks = [...new Set(yearOf(v).map(key))], c = CLIMATES.find((x) => x.id === idealClimate(v)), real = typeAt(types(), v, lo, 4); judge.put(`理想模式：${ks.length === 1 ? `全年受${NAME[ks[0]]}控制` : `${ks.map((k) => NAME[k]).join('和')}交替控制`} → ${c.name}`, real ? `实际气候：${REAL[real]}${real === c.id ? '' : '。实际界线受海陆、地形影响，和理想模式不完全一致'}` : '实际：这里是海洋', c.c); sl.set(v); };
        const sl = slider({ label: '纬度', min: 0, max: 60, value: 37, format: (v) => latText(v), ticks: [0, 10, 20, 30, 40, 50, 60], marks: [[0, '赤道'], [30, '30°'], [60, '60°']], onInput: (v) => go(v) }), play = player('播放一年', true, (v) => { on = v; });
        stage.tick((dt) => { if (!on) return; acc += dt; if (acc > .9) { acc = 0; m = (m + 1) % 12; mv.to(m, .85); p.hot(m); month(); } });
        shell.controls(judge, sl, grid(2, button('走一遍', () => { stage.tween('walk', 14, (t) => go(Math.round(60 * t)), { easing: (x) => x }); }, { kind: 'primary' }), play)); go(37, 0);
      },
    },
    {
      title: '五种气候的成因', text: '<p>全年由一个气压带或风带控制，气候特征全年一致。一个多雨、一个少雨的两个交替控制，就有明显的干湿季节变化；两个都干燥（副热带高压带和信风带），全年都干。</p>',
      enter() {
        set({ lat: 22, lon: 8, fit: .84, offX: -33 }); note(SRC2, true); const p = panel(), T = typeLayer(1), say = h('div.card', null, h('b'), h('span'), h('span')); let d = null; latLines([0, 30, -30], { labels: false });
        const pick = (id) => { const c = CLIMATES.find((x) => x.id === id), s = STATION[c.at]; T.put(id); if (d) d.remove(); d = spot(s, c.place.split('（')[0]); show(s, `${c.name}（${c.place.split('（')[0]}，${latText(s.lat, 1)}）`); p.put({ title: c.name, sub: `${c.place}　${latText(s.lat, 1)}`, lat: s.lat, temp: s.temp, rain: s.rain }, .6); ctx.stage.view({ lon: s.lon > 60 ? 96 : s.lon + 8, lat: id === 9 ? 38 : id === 1 ? 6 : 22 }, 1.4); say.children[0].textContent = c.control; say.children[1].textContent = c.feature; say.children[2].textContent = c.where; say.style.setProperty('--c', c.c); };
        ctx.shell.controls(say, pills(CLIMATES.map((c) => [c.id, c.name.replace('气候', ''), c.c]), 1, pick)); pick(1);
      },
    },
    {
      title: '南北半球的\n地中海气候', text: '<p>气候类型相同，干季和雨季的月份正好相反。</p>',
      enter() {
        set({ lat: 22, lon: 8, fit: .84, offX: -33 }); note(SRC2, true); const p = panel(), m = moving({ opacity: .46, arrows: false, month: 6 }), say = card(), A = STATION.algiers, B = STATION.perth; spot(A, '阿尔及尔'); spot(B, '珀斯'); latLines([0], { labels: false }); p.hot(6); let south = false, jul = true;
        const text = () => { const w = south === jul; say.put(`${jul ? '7' : '1'} 月，${south ? '珀斯' : '阿尔及尔'}：${w ? '多雨' : '少雨'}`, `${w ? '受西风带控制' : '受副热带高压带控制'}。这时气压带和风带都偏${jul ? '北' : '南'}。`, w ? COL.we : HIGH); };
        const place = (v) => { south = v; const s = v ? B : A; p.put({ title: v ? '珀斯（澳大利亚）' : '阿尔及尔（阿尔及利亚）', sub: `${latText(s.lat, 1)}　地中海气候`, lat: s.lat, temp: s.temp, rain: s.rain }, .6); show(s, `地中海气候（${v ? '珀斯' : '阿尔及尔'}，${latText(s.lat, 1)}）`); ctx.stage.home({ lat: v ? -18 : 22, lon: v ? 108 : 8, fit: .84, offX: -33 }); text(); };
        ctx.shell.controls(say, segmented([[0, '阿尔及尔（北）'], [1, '珀斯（南）']], 0, (v) => place(!!v)), segmented([[0, '1 月'], [1, '7 月']], 1, (v) => { jul = !!v; m.to(jul ? 6 : 0, 1.2); p.hot(jul ? 6 : 0); text(); })); place(false);
      },
    },
    {
      title: '大陆东岸受季风影响，\n夏季多雨', text: '<p>上海和阿尔及尔都在 30°—40°N 之间。只看气压带，两地夏天都受副热带高压带影响。</p>',
      enter() {
        set({ lat: 26, lon: 12, fit: .84, offX: -33 }); note(SRC, true); const s = STATION.shanghai, a = STATION.algiers, p = panel({ strip: false, axes: { ...AX, rAxis: { min: 0, max: 250, step: 50 } } }), say = card(); spot(s, '上海'); spot(a, '阿尔及尔');
        const go = (east) => { const q = east ? s : a; sel.put(east ? 1 : 0); p.put({ title: east ? '上海（31°N）' : '阿尔及尔（37°N）', sub: east ? '大陆东部，亚热带季风气候' : '大陆西部，地中海气候', lat: q.lat, temp: q.temp, rain: q.rain }, .8); show(q, east ? '上海（大陆东部）' : '阿尔及尔（大陆西部）'); ctx.stage.home({ lat: 26, lon: east ? 108 : 12, fit: .84, offX: -33 }, 1.6); if (east) say.put('大陆东部：夏季多雨', '夏季风从海洋带来水汽。气候还受海陆分布、洋流和地形影响。', LOW); else say.put('大陆西部：夏季干燥', '副热带高压带控制，盛行下沉气流。', HIGH); };
        const sel = segmented([[0, '阿尔及尔（大陆西部）'], [1, '上海（大陆东部）']], 0, (v) => { after(0, () => {}); go(!!v); }); sel.style.gridAutoFlow = 'row'; sel.addEventListener('click', () => after(0, () => {})); ctx.shell.controls(say, sel); go(false); after(3.4, () => go(true));
      },
    },
  ],
};
/** 竖排的单选按钮，带色点 */
function pills(items, v0, f) { const bs = items.map(([v, t, c]) => toggle(t, v === v0, () => { bs.forEach((b, i) => b.put(items[i][0] === v)); f(v); }, { color: c })); return h('div.grid.c2', null, bs); }
