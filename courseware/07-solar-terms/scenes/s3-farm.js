import { h, button, grid } from '../../../shared/shell/ui.js';
import { svg, text, line, INK, SOFT, RED } from '../../../shared/globe/diagram.js';
import { chart, chartSvg, point } from '../../../shared/charts/charts.js';
import { ctx, S, sideCard, termSlider } from '../common.js';
import { TERMS, KINDS, SEASONS, nearest, dateAt, current, norm, lambdaOf, posOf } from '../terms.js';
import { LORE } from '../lore.js';
import { TERM_T, TERM_P, MONTH_T, MONTH_P } from '../climate.js';
import { field, stageAt, WHEAT, CORN } from '../crops.js';

// ---------- 气温和降水的图 ----------
const AXIS = { values: TERMS.map((t) => t.name), ticks: TERMS.filter((t) => t.i % 2).map((t) => [t.i, t.name]) };
const NOTE = '郑州，1991—2020 年平均；每个节气算到下一个节气的前一天；据 NOAA 逐日观测资料统计';
function plain() { // 不用立体画面的步骤：藏起地球
  const { stage, shell } = ctx; stage.globe.root.visible = false; stage.rig.drag = false; shell.app.classList.add('no-view'); stage.own({ remove() { shell.app.classList.remove('no-view'); stage.globe.root.visible = true; } });
}
function single(kind) {
  plain(); const c = chart({ x: AXIS, title: kind === 'temp' ? '各节气的平均气温' : '各节气的降水量', note: NOTE, w: 1260, h: 912, ...(kind === 'temp' ? { temp: TERM_T, tAxis: { min: -5, max: 30, step: 5 } } : { rain: TERM_P, rainSide: 'left', rAxis: { min: 0, max: 100, step: 20 } }) });
  ctx.stage.overlay(h('div.chart-fill', null, c)); c.hide(); return c;
}
const iOf = (n) => TERMS.findIndex((t) => t.name === n), f1 = (v) => v.toFixed(1).replace('-', '−');

/** 点一个节气，看它的气温和降水 */
const REMARK = { 大暑: '名副其实：全年最热。', 小寒: '郑州的小寒比大寒还冷一点。北方许多地方，小寒常比大寒更冷。', 大寒: '很冷，但郑州最冷的是小寒。', 雨水: '雨还不多，只是由雪渐渐变成雨。', 谷雨: '雨比春分时明显增多，有利于谷物生长。', 夏至: '太阳最高，却还不是最热。', 冬至: '白昼最短，却还不是最冷。', 立秋: '名叫立秋，天气依然很热。', 立春: '名叫立春，天气依然寒冷。', 小暑: '雨最多，也很热。', 处暑: '暑气渐渐消退。', 霜降: '气温继续下降，开始有霜。' };
function explore() {
  plain(); const c = chart({ x: AXIS, title: '郑州各节气的气温和降水', note: NOTE, temp: TERM_T, rain: TERM_P, tAxis: { min: -10, max: 30, step: 10 }, rAxis: { min: 0, max: 100, step: 25 }, w: 1260, h: 650 });
  const name = h('div.v'), date = h('div.d'), num = h('div.nums'), say = h('p'), card = h('div.now-card.in', null, h('div.a', null, name, date), h('div.b', null, num, say));
  const box = ctx.stage.overlay(h('div.chart-fill.stack', null, c, card)); let cur = -1;
  const pick = (i) => {
    if (i === cur) return; cur = i; const t = TERMS[i]; c.hot(i); name.textContent = t.name; date.textContent = t.date; num.innerHTML = `<span class="t">气温 <b>${f1(TERM_T[i])}</b> ℃</span><span class="r">降水 约 <b>${Math.round(TERM_P[i])}</b> 毫米</span>`; say.textContent = REMARK[t.name] || `${LORE[t.name].mean}。`;
    picks.forEach(([n, b]) => b.classList.toggle('on', n === t.name));
  };
  const at = (e) => { const a = c.xAt(0), b = c.xAt(23); pick(Math.max(0, Math.min(23, Math.round((e.clientX - a) / (b - a) * 23)))); };
  let down = false; c.addEventListener('pointerdown', (e) => { down = true; try { c.setPointerCapture(e.pointerId); } catch { /* 没有也能用 */ } at(e); }); c.addEventListener('pointermove', (e) => { if (down) at(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { down = false; }); void box;
  const picks = ['大暑', '小寒', '大寒', '雨水', '谷雨', '夏至'].map((n) => [n, button(n, () => pick(iOf(n)))]);
  ctx.shell.controls(h('p.tip', null, '在图上点，或拖着手指看。'), grid(2, picks.map((p) => p[1]))); pick(iOf('大暑'));
  return ctx.shell.on('reset', () => pick(iOf('大暑')));
}

// ---------- 田野 ----------
function farm() {
  const { stage, shell } = ctx; S.lambda = lambdaOf(1); const o = field({ bottom: 25 });
  const name = h('div.v'), date = h('div.d'), state = h('div.crop'), rows = h('div.b.lore'), el = h('div.now-card.farm', null, h('div.a', null, name, date, state), rows); stage.overlay(el);
  stage.overlay(h('div.tag-note', { style: { right: '3rem', top: '2.4rem' } }, '黄河中下游的农田：冬小麦收割后种玉米')); let k = '';
  const paint = (l) => {
    const n = nearest(l, 1.2), t = n.on ? n.term : current(l), s = stageAt(posOf(l)), key = [t.i, n.on, n.on ? '' : dateAt(l).text, s.crop, s.stage].join(); if (key === k) return; k = key;
    name.textContent = t.name; date.textContent = n.on ? t.date : `约${dateAt(l).text}`; state.innerHTML = `${s.crop}<b>${s.stage}</b>`;
    const L = LORE[t.name], row = (a, [b, c]) => h('p', null, h('i', null, a), h('span', null, b, c ? h('small', null, `（${c}）`) : null)); rows.replaceChildren(row('含义', [L.mean, '']), row('农事', L.farm), row('民俗', L.custom));
  };
  o.stop = () => stage.tween('go', 0, () => {}); const sync = () => { if (sl) sl.sync(S.lambda); }; let sl = null; o.onMove = (l) => { paint(l); sync(); }; paint(S.lambda);
  o.go = (l, dur) => { o.stop(); const a = S.lambda; let d = norm(l - a); if (d > 180) d -= 360; stage.tween('go', dur, (t) => { S.lambda = norm(a + d * t); }); };
  const step = (q) => { const p = posOf(S.lambda), n = q > 0 ? Math.floor(p + 1.02) : Math.ceil(p - 1.02); o.go(lambdaOf(n), 1.1); };
  sl = termSlider(o);
  shell.controls(sl, grid(2, button('上一个', () => step(-1)), button('下一个', () => step(1))), button('播放一年', () => { o.stop(); const a = S.lambda; stage.tween('go', 36, (t) => { S.lambda = norm(a + 360 * t); }, { easing: (t) => t }); }, { kind: 'primary', icon: 'play' }));
  return shell.on('reset', () => { o.stop(); S.lambda = lambdaOf(1); });
}

// ---------- 按含义分类 ----------
function sorting() {
  const { stage, shell } = ctx; plain(); const card = sideCard(), chips = {};
  const pick = (t) => { card.set(t, LORE[t.name]); for (const n in chips) chips[n].classList.toggle('on', n === t.name); bins.forEach((b) => b.el.classList.toggle('yes', b.k === t.kind)); };
  const bins = Object.keys(KINDS).map((k) => { const list = h('div.list', null, TERMS.filter((t) => t.kind === k).map((t) => (chips[t.name] = h('button.term-chip', { type: 'button', onClick: () => { stop(); pick(t); } }, t.name)))); return { k, el: h('div.bin', { style: { '--c': KINDS[k].c } }, h('div.hd', null, h('b', null, KINDS[k].name), h('small', null, KINDS[k].note)), list) }; });
  stage.overlay(h('div.chart-fill.bins', null, bins.map((b) => b.el)));
  const show = (n) => TERMS.forEach((t) => chips[t.name].classList.toggle('off', t.i > n)), stop = () => { stage.tween('sort', 0, () => {}); show(23); };
  const play = () => { let last = -1; show(-1); stage.tween('sort', 24, (t) => { const i = Math.min(23, Math.floor(t * 24)); if (i !== last) { last = i; show(i); pick(TERMS[i]); } }, { easing: (t) => t }); };
  shell.controls(card.el, button('从立春起逐个归类', play, { kind: 'primary', icon: 'play' })); play(); return shell.on('reset', play);
}

// ---------- 平面图 ----------
/** 二十四节气表。kinds：按分类上色 */
export function termTable(kinds = true) {
  const W = 284, H = 106, x0 = 40, y0 = 152; let s = text(630, 48, kinds ? '二十四节气的分类' : '二十四节气的名称和大致日期', { size: 38, w: 700 });
  const SC = { 春: '#3d8f3a', 夏: '#c9551f', 秋: '#9a7412', 冬: '#2672b0' }, KC = { season: '#f3c53a', heat: '#f08a80', water: '#7cbcf0', nature: '#82cf98' };
  SEASONS.forEach((q, c) => {
    const x = x0 + c * (W + 14.6); s += text(x + W / 2, 112, q.name, { size: 42, w: 700, c: SC[q.name] });
    for (let r = 0; r < 6; r++) { const t = TERMS[c * 6 + r], y = y0 + r * (H + 8); s += `<rect x="${x.toFixed(1)}" y="${y}" width="${W}" height="${H}" rx="14" fill="${kinds ? KC[t.kind] : '#fff'}" stroke="#c9d4e0" stroke-width="2"/>` + text(x + W / 2, y + 36, t.name, { size: 42, w: 700 }) + text(x + W / 2, y + 80, t.date, { size: 28, c: kinds ? INK : SOFT }); }
  });
  if (kinds) Object.keys(KINDS).forEach((k, i) => { const x = [60, 330, 600, 940][i]; s += `<rect x="${x}" y="856" width="34" height="34" rx="6" fill="${KC[k]}"/>` + text(x + 46, 874, KINDS[k].name, { size: 28, anchor: 'start' }); });
  else s += text(630, 874, '同一个节气的日期，各年一般只差一两天', { size: 28, c: SOFT });
  return svg(s);
}
/** 农事历：一年里冬小麦和夏玉米各长到哪一步 */
export function farmBand(now = null) {
  const L = 132, W = (1236 - L) / 24, X = (p) => L + W * p; let s = text(630, 46, '农事历：冬小麦和夏玉米（黄河中下游）', { size: 38, w: 700 });
  SEASONS.forEach((q) => { s += `<rect x="${X(q.from).toFixed(1)}" y="84" width="${(W * 6).toFixed(1)}" height="52" fill="${{ 春: '#cdeac6', 夏: '#fbd9bd', 秋: '#f3e3ae', 冬: '#cfe3f6' }[q.name]}"/>` + text(X(q.from + 3), 110, q.name, { size: 34, w: 700 }); });
  if (now !== null) s += `<rect x="${X(now).toFixed(1)}" y="142" width="${W.toFixed(1)}" height="536" fill="#ffd05e" opacity=".5"/>`;
  TERMS.forEach((t) => { [...t.name].forEach((k, i) => { s += text(X(t.i + .5), 170 + i * 34, k, { size: 31, w: t.lambda % 90 ? 600 : 700, c: t.lambda % 90 ? INK : RED }); }); s += line(X(t.i), 142, X(t.i), 678, '#d3dce6', 2); });
  const band = (list, y, name, col) => {
    s += text(L - 14, y + 64, name.slice(0, 1), { size: 34, w: 700, anchor: 'end' }) + text(L - 14, y + 104, name.slice(1), { size: 34, w: 700, anchor: 'end' });
    list.forEach(([n, a, b], i) => { for (const [p, q] of b > 24 ? [[a, 24], [0, b - 24]] : [[a, b]]) {
      const x = X(p), w = W * (q - p), parts = n.split('、'); s += `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="200" fill="${col[i]}" stroke="#fff" stroke-width="3"/>`; if (q - p < .65) continue;
      if (w > 150) s += text(x + w / 2, y + 100, n, { size: 32, w: 700 }); else if (w > 76 && parts.length === 1) s += text(x + w / 2, y + 100, n, { size: 32, w: 700 });
      else { const cols = w > 62 && parts.length > 1 ? parts : [n.replace('、', '')]; cols.forEach((c, j) => [...c].forEach((k, m) => { s += text(x + w / 2 + (j - (cols.length - 1) / 2) * 34, y + 100 + (m - (c.length - 1) / 2) * 35, k, { size: w < 42 ? 28 : 30, w: 700 }); })); }
    } });
  };
  band(WHEAT, 252, '冬小麦', ['#d9b98c', '#b9dc9a', '#c4d4de', '#a9d98a', '#8fce74', '#b5d56a', '#dfd56a', '#f2bd45']); band(CORN, 470, '夏玉米', ['#d9b98c', '#b9dc9a', '#8fce74', '#b5d56a', '#dfd56a', '#f2bd45']);
  for (const [p, y, a, b] of [[3.6, 760, '清明前后，', '种瓜点豆'], [8.9, 760, '芒种：抢收小麦，', '抢种玉米'], [15.5, 760, '白露早，寒露迟，', '秋分种麦正当时']]) s += line(X(p < 4 ? 4.5 : p < 9 ? 8.5 : p), 682, X(p), y - 28, SOFT, 4) + text(X(p), y, a, { size: 32, w: 600 }) + text(X(p), y + 42, b, { size: 32, w: 600 });
  s += text(630, 876, '各年、各地的早晚不同；“秋分种麦”是传统农谚', { size: 28, c: SOFT });
  return svg(s);
}

export default {
  title: '节气与农事、物候', card: '节气与<br>农事、物候', question: '用真实的气温和降水，对照节气的名字',
  flat(i) { return i < 3 ? chartSvg({ title: '郑州的气温和降水', note: '1991—2020 年平均；据 NOAA 逐日观测资料统计', temp: MONTH_T, rain: MONTH_P, tAxis: { min: -10, max: 30, step: 10 }, rAxis: { min: 0, max: 200, step: 50 } }) : i === 3 ? farmBand(Math.floor(posOf(S.lambda) + .05) % 24) : termTable(); },
  steps: [
    {
      title: '大暑是一年里\n最热的节气', text: '<p>郑州大暑期间平均气温 <b>27.9 ℃</b>，全年最高。</p><p>夏至太阳最高，但地面还在继续积累热量，所以最热的时候要晚一个月左右。</p>',
      enter() {
        const c = single('temp'), all = () => { c.hot(11); c.marks(point('temp', 11, '大暑 27.9 ℃'), point('temp', 9, '夏至', -1)); }, play = () => { c.hide(); c.hot(null); c.marks(); c.play({ kind: 'temp', each: .16, done: all }); };
        ctx.shell.controls(button('再放一遍', play, { icon: 'play', kind: 'primary' })); play(); return ctx.shell.on('reset', play);
      },
    },
    {
      title: '雨水节气雨还不多，\n小暑大暑雨最多', text: '<p>“雨水”是说降雪减少，降雨渐渐增多。</p><p>到清明、谷雨，雨才比早春明显增多。</p>',
      enter() {
        const c = single('rain'), all = () => { c.hot(1); c.marks(point('rain', 1, '雨水 约 10 毫米', 2.65), point('rain', 5, '谷雨 约 22 毫米', 2.1), point('rain', 10, '小暑 约 85 毫米')); }, play = () => { c.hide(); c.hot(null); c.marks(); c.play({ kind: 'rain', each: .16, done: all }); };
        ctx.shell.controls(button('再放一遍', play, { icon: 'play', kind: 'primary' })); play(); return ctx.shell.on('reset', play);
      },
    },
    { title: '点一个节气，\n看它的气温和降水', text: '<p>二十四节气起源于<b>黄河中下游</b>，和这一带的气候对得最好。</p>', enter: explore },
    { title: '跟着节气，\n看一年的庄稼', text: '<p>农民按节气安排播种和收割。</p>', enter: farm },
    { title: '二十四节气\n按含义分四类', text: '<p>有的说季节，有的说冷热，有的说雨雪，有的说草木和庄稼。点一个节气看含义。</p>', enter: sorting },
  ],
};
