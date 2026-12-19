import { h, button, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { svg, text, arrow, INK, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, SIGN, note, fact, verdict, player } from '../common.js';
import { prepareReservoir, reservoir, VIEWS, SPOT } from '../reservoir.js';
import { inflow, DAYS, RES, day, state, year, goodRule } from '../calc.js';

const IN = Array.from({ length: DAYS }, (_, d) => inflow(d)), BLUE_ = '#5cb8ff', GOLD = '#ffc846', WARN = '#ff7a70', NEED = '#4fd18b';
const monthOf = (d) => Math.min(12, Math.floor(d / DAYS * 12) + 1), SECONDS = 36;

// ---------- 过程线 ----------
const GW = 1290, GH = 370, L = 28, R = 24, T = 62, B = 54, YM = 1150, X = (d) => L + d / (DAYS - 1) * (GW - L - R), Y = (q) => GH - B - Math.min(q, YM) / YM * (GH - T - B);
const curve = (a, n = a.length) => { let s = ''; for (let i = 0; i < n; i += (i + 2 < n && i % 2 === 0 ? 2 : 1)) s += `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(a[i]).toFixed(1)}`; return s; };
/** 一年的来水过程线。.at(第几天, 已经放水的记录) */
function hydro({ out = false, full = false, num = false } = {}) {
  const el = h('div.hydro'), t = (x, y, s, c, a = 'start', z = 28, w = 600) => `<text x="${x}" y="${y}" font-size="${z}" font-weight="${w}" fill="${c}" text-anchor="${a}">${s}</text>`;
  let g = `<rect x="${L}" y="${Y(RES.warn)}" width="${GW - L - R}" height="${Y(RES.need) - Y(RES.warn)}" fill="${NEED}" opacity=".13"/>`; for (let m = 0; m <= 12; m++) g += `<line x1="${X(m / 12 * (DAYS - 1))}" x2="${X(m / 12 * (DAYS - 1))}" y1="${GH - B}" y2="${GH - B + 9}" stroke="#b9c8df" stroke-width="2"/>${m < 12 ? t(X((m + .5) / 12 * (DAYS - 1)), GH - 14, m + 1, '#b9c8df', 'middle') : ''}`;
  el.innerHTML = `<svg viewBox="0 0 ${GW} ${GH}" preserveAspectRatio="none">${g}<path class="a" fill="${BLUE_}" opacity=".30"/><path class="i" fill="none" stroke="${BLUE_}" stroke-width="4" stroke-linejoin="round"/><path class="o" fill="none" stroke="${GOLD}" stroke-width="6" stroke-linejoin="round"/>
<path d="M${L} ${Y(RES.warn)}H${GW - R}" stroke="${WARN}" stroke-width="4" stroke-dasharray="14 9"/><path d="M${L} ${Y(RES.need)}H${GW - R}" stroke="${NEED}" stroke-width="4" stroke-dasharray="14 9"/>${t(L + 10, Y(RES.warn) - 12, '防洪警戒线', WARN)}${t(L + 10, Y(RES.need) - 12, '最低用水线', NEED)}<path d="M${L} ${T - 20}V${GH - B}H${GW - R}" fill="none" stroke="#b9c8df" stroke-width="3"/>
${t(L + 12, 40, '流量', '#b9c8df')}${t(L + 90, 40, `（来水和地形是示意${num ? '，数字没有单位' : ''}）`, '#b9c8df')}${t(GW - R, GH - 14, '月', '#b9c8df', 'end')}<g transform="translate(${GW - R - (out ? 520 : 170)} 20)"><rect width="46" height="22" rx="4" fill="${BLUE_}" opacity=".75"/>${t(58, 21, '来水', '#dfeaf8')}${out ? `<rect x="170" y="7" width="46" height="8" rx="4" fill="${GOLD}"/>${t(228, 21, '水库放水后的下游流量', '#dfeaf8')}` : ''}</g><line class="n" y1="${T - 14}" y2="${GH - B}" stroke="#fff" stroke-width="3"/><circle class="d" r="11" fill="#fff" stroke="#0b1529" stroke-width="4"/></svg>`;
  const q = (s) => el.querySelector(s); ctx.view.overlay(el);
  return { el, at(d, o) { const n = full ? DAYS : Math.max(1, Math.floor(d) + 1), c = curve(IN, n); q('.i').setAttribute('d', c); q('.a').setAttribute('d', `${c}L${X(n - 1).toFixed(1)} ${GH - B}L${L} ${GH - B}Z`); q('.o').setAttribute('d', o && o.length ? curve(o) : ''); q('.n').setAttribute('x1', X(d)); q('.n').setAttribute('x2', X(d)); q('.d').setAttribute('cx', X(d)); q('.d').setAttribute('cy', Y(o && o.length ? o[o.length - 1] : IN[Math.min(DAYS - 1, Math.floor(d))])); } };
}
const monthBox = () => { const b = h('b'), el = ctx.view.overlay(h('div.month', null, b, '月')); return (d) => { b.textContent = monthOf(d); return el; }; };
const tank = () => { const b = h('b'), el = ctx.view.overlay(h('div.tank', null, '可调用的存水', b)); return (v, on = true) => { el.style.visibility = on ? '' : 'hidden'; b.textContent = `${Math.round((v - RES.dead) / (RES.cap - RES.dead) * 100)}%`; }; };
const tags = (list) => { const { view } = ctx, all = { lake: ['水库', BLUE_, 70], dam: ['大坝', '#e8eaea', 122], town: ['村镇', '#ffb58c', 30], field: ['农田', '#a6d46a', 14], plant: ['水电站', GOLD, 34] }; return list.map((k) => view.label({ text: all[k][0], color: all[k][1], cls: 'part', x: SPOT[k][0], y: SPOT[k][1], e: all[k][2], through: true })); };
function open(v = VIEWS.all, o) { const { view } = ctx; view.setInset({ bottom: 48.2 }); const m = reservoir(o); view.home(v, 1); Object.assign(view.rig, { elMin: 14, elMax: 80, min: .8, max: 4 }); return m; }
const SAY = { flood: ['水漫上岸，村镇和农田被淹。', 'bad'], short: ['水太少，农田缺水，庄稼发黄。', 'bad'], ok: ['下游的水不多也不少。', 'ok'] };
const FULL = '水库蓄满了，再来的洪水拦不住，只能全部放到下游，下游被淹。';

// ---------- 管一年水 ----------
/** 一年的模拟。给了 rule 就自动调闸门，否则由滑块控制；.auto(rule) 随时切换 */
function runner(m, { rule, sl, onDay, done }) {
  const { view } = ctx, graph = hydro({ out: true, full: true, num: true }), month = monthBox(), store = tank(); let t = 0, d = 0, v = RES.start, on = false, out = [], n; const speed = DAYS / SECONDS;
  const o = { get on() { return on; }, get n() { return n; }, get day() { return d; }, auto(f) { rule = f; },
    reset() { t = d = 0; v = RES.start; out = []; n = { ok: 0, flood: 0, short: 0 }; on = false; paint(IN[0]); },
    go() { if (d >= DAYS) o.reset(); on = true; }, stop() { on = false; } };
  const paint = (q, r) => { graph.at(Math.min(d, DAYS - 1), out); month(Math.min(d, DAYS - 1)); store(v); if (sl) sl.total(r && r.spill > 4 ? r.out : 0); m.set(r ? { q, out: r.out, spill: r.spill, v } : { q, out: rule ? rule(0, v, q) : sl.value, spill: 0, v }); };
  view.tick((dt) => { if (!on) return; t += dt * speed; let r, q = 0, last = null; while (d < DAYS && d < t) { q = IN[d]; const g = rule ? rule(d, v, q) : sl.value; r = day(v, q, g); v = r.v; out.push(r.out); n[last = state(r.out)]++; d++; if (sl && rule) sl.set(Math.round(g)); } if (r) { paint(q, r); if (onDay) onDay(last, r, q, v); } if (d >= DAYS) { on = false; if (done) done(n); } });
  o.reset(); return o;
}
/** 闸门滑块。.total(实际下泄的水量)：蓄满后被迫泄洪的水和闸门放的水分开写；没有泄洪时传 0 */
const gate = (onInput = () => {}) => {
  let all = 0; const format = (x) => { const f = all - x; return f > 0 ? `${x} ＋ 泄洪 ${f}` : `${x}`; };
  const s = slider({ format, label: '闸门放水', min: 0, max: RES.max, step: 10, value: 300, color: GOLD, ticks: [RES.need, RES.warn], marks: [[RES.need, '用水线'], [RES.warn, '警戒线']], onInput });
  s.total = (v) => { v = Math.round(v / 10) * 10; if (v !== all) { all = v; s.set(s.value); } }; return s;
};
const result = (n) => `全年有 ${n.ok} 天在两条线之间，受淹 ${n.flood} 天，缺水 ${n.short} 天。`;

/** 课本式：大坝剖面 + 两条过程线 */
function flat(step) {
  const shown = step > 0, t = (x, y, s, o) => text(x, y, s, { size: 34, w: 700, ...o }), gx = (d) => 110 + d / 364 * 1060, Y0 = shown ? 396 : 770, gy = (q) => Y0 - q / 1100 * (Y0 - 96), line = (a) => a.map((q, i) => (i % 3 ? '' : `${i ? 'L' : 'M'}${gx(i).toFixed(1)} ${gy(q).toFixed(1)}`)).join(''), y = year(goodRule);
  let s = t(630, 42, shown ? '水库把一年里的水重新分配' : '一条河流一年的流量变化', { size: 38 }) + `<path d="${line(IN)}L1170 ${Y0}L110 ${Y0}Z" fill="#8cc6ee" opacity=".55"/><path d="${line(IN)}" fill="none" stroke="${BLUE}" stroke-width="4"/><path d="M110 74V${Y0}H1180" fill="none" stroke="${INK}" stroke-width="3"/>`; for (let m = 0; m < 12; m++) s += text(gx((m + .5) / 12 * 364), Y0 + 26, m + 1, { size: 28 }); s += text(1200, Y0 + 26, '月', { size: 28 }) + text(66, 92, '流量', { size: 28 });
  s += `<path d="M110 ${gy(500)}H1170" stroke="${RED}" stroke-width="3" stroke-dasharray="12 8"/><path d="M110 ${gy(150)}H1170" stroke="#1d8a4e" stroke-width="3" stroke-dasharray="12 8"/>` + text(124, gy(500) - 22, '防洪警戒线', { size: 28, c: RED, anchor: 'start' }) + text(124, gy(150) - 22, '最低用水线', { size: 28, c: '#1d8a4e', anchor: 'start' });
  if (!shown) return svg(s + t(gx(212), gy(300), '汛期', { c: BLUE, size: 40 }) + t(gx(34), gy(260), '枯水期', { c: RED, size: 40 }) + text(630, 872, `来水过程线是${SIGN.replace('，未按真实比例', '')}，不是某条真实河流`, { size: 28, c: '#56677f' }));
  s += `<path d="${line(y.out)}" fill="none" stroke="#8a6400" stroke-width="10" stroke-linejoin="round"/><path d="${line(y.out)}" fill="none" stroke="#ffc846" stroke-width="6" stroke-linejoin="round"/>` + t(gx(212), gy(720), '蓄水', { c: BLUE }) + text(1170, 92, '黄线：水库放水后的下游流量', { size: 28, c: '#8a6400', anchor: 'end' });
  const pic = (x, title, lv, out, q, w) => `<g transform="translate(${x} 0)"><path d="M0 800H560V838H0Z" fill="#c8a878"/><path d="M0 ${lv}H292V800H0Z" fill="#8cc6ee"/><path d="M0 ${800 - out}H0M372 ${800 - out}H560V800H420Z" fill="#8cc6ee"/><path d="M290 545H330L420 800H290Z" fill="#c9cfd4" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>${w ? `<path d="M290 742H400L406 760H290Z" fill="#8cc6ee" stroke="${INK}" stroke-width="3"/>` : `<path d="M290 752H404L406 760H290Z" fill="#8cc6ee" stroke="${INK}" stroke-width="3"/>`}${t(150, lv - 26, q, { size: 30, c: BLUE })}${t(280, 500, title, { size: 36 })}</g>`;
  s += pic(50, '洪水期：蓄水', 575, 26, '水位上升', false) + pic(670, '枯水期：放水', 690, 26, '水位下降', false) + arrow([[80, 640], [80, 590]], { c: BLUE, w: 8, head: 28 }) + arrow([[700, 712], [700, 768]], { c: BLUE, w: 8, head: 28 }) + arrow([[480, 786], [560, 786]], { c: INK, w: 5, head: 22 }) + arrow([[1100, 786], [1180, 786]], { c: INK, w: 5, head: 22 }) + text(520, 738, '比来水少', { size: 30 }) + text(1143, 738, '比来水多', { size: 30 }) + text(420, 590, '大坝', { size: 30, anchor: 'start' }) + text(630, 876, SIGN, { size: 28, c: '#56677f' }); return svg(s);
}

/** 按示范办法管一年时，这一天在做什么 */
const doing = (q, out, d) => (q > RES.warn ? '洪水来了：只放一部分，多的水蓄起来。' : q > out + 8 ? '水库在蓄水。' : q < out - 8 ? (d > 120 && d < 200 ? '汛期前先放水，给洪水腾地方。' : '来水少：放出存水，下游不缺水。') : '来多少，放多少。');
const dateSlider = (onInput) => slider({ label: '日期', min: 0, max: DAYS - 1, step: 1, value: 0, format: (d) => `${monthOf(d)} 月`, marks: [[15, '1月'], [196, '7月'], [349, '12月']], onInput });

const steps = [
  {
    title: '一条河的一年，\n水量变化很大', text: '<p>没有修水库时，下游夏天容易被淹，冬天又缺水。</p>',
    enter() {
      const { shell } = ctx, m = open(VIEWS.all, { dam: false }), graph = hydro(), month = monthBox(), box = verdict(); tags(['town', 'field']);
      const put = (d) => { const q = IN[Math.floor(d)]; graph.at(d); month(d); m.set({ q }); box.put(...SAY[state(q)]); }, pl = player(16, (t) => { put(t * (DAYS - 1)); sl.set(t * (DAYS - 1)); }, { label: '播放一年' }), sl = dateSlider((d) => { pl.reset(d / (DAYS - 1)); put(d); });
      put(0); shell.controls(box, sl, pl.el); pl.go();
    },
  },
  {
    title: '修一座水库，\n夏天的水冬天用', text: '',
    enter() {
      const { shell } = ctx, m = open(), graph = hydro({ out: true, full: true }), month = monthBox(), store = tank(), box = verdict(), Y1 = year(goodRule), L = tags(['lake', 'dam']); tags(['town', 'field']); let d = 0, dam = true;
      const put = (x) => { d = x; const i = Math.floor(d), q = IN[i], out = Y1.out[i], v = Y1.store[i]; month(d); store(v, dam); graph.at(d, dam ? Y1.out.slice(0, i + 1) : null); m.set(dam ? { q, out, spill: 0, v } : { q }); if (dam) box.put(doing(q, out, d), 'ok'); else box.put(...SAY[state(q)]); };
      const pl = player(22, (t) => { put(t * (DAYS - 1)); sl.set(t * (DAYS - 1)); }, { label: '播放一年' }), sl = dateSlider((x) => { pl.reset(x / (DAYS - 1)); put(x); });
      put(0); shell.controls(fact('课本', '洪水期<b>蓄水</b>，枯水期<b>放水</b>。'), box, segmented([[1, '有水库'], [0, '没有水库']], 1, (v) => { dam = !!v; m.dam(dam); L.forEach((l) => l.show(dam)); put(d); }), sl, pl.el); pl.go();
    },
  },
  {
    title: '闸门控制\n存水和放水', text: '<p>先选季节，再拖动闸门，看水库的水位怎样变。</p>',
    enter() {
      const { view, shell } = ctx; view.setInset(); const m = reservoir(), store = tank(); view.home({ az: 15, el: 27, fit: 1.22, tx: .03, ty: .02, tz: .06 }, 1); tags(['lake', 'dam', 'town', 'field', 'plant']); note(`${SIGN}　流量数字没有单位`); let v = 16000, q = 900; const box = verdict();
      const sl = gate(), f = fact('课本', '洪水期<b>蓄水</b>，枯水期<b>放水</b>，还能防洪、发电。');
      view.tick((dt) => { const r = day(v, q, sl.value); v += (r.v - v) * Math.min(1, dt * 3.2); m.set({ q, out: r.out, spill: r.spill, v }); store(v); sl.total(r.spill > 4 ? r.out : 0); const s = state(r.out), up = q > r.out + 8, down = q < r.out - 8, w = up ? '水库水位上升' : down ? '水库水位下降' : '水库水位不变';
        box.put(r.spill > 4 && s === 'flood' ? FULL : s === 'ok' ? `${w}，下游平安。` : s === 'flood' ? '放得太多，下游被淹。' : v <= RES.dead + 60 && sl.value > q + 8 ? '可调用的水放完了，没有水可以补。' : `放得太少，下游缺水。`, s === 'ok' ? 'ok' : 'bad'); });
      shell.controls(f, segmented([[900, '洪水期'], [60, '枯水期']], 900, (k) => { q = k; v = k > 500 ? 9000 : 24000; }), box, sl);
    },
  },
  {
    title: '动手调闸门，\n管一年的水', text: '<p>一边播放，一边拖动闸门，看黄线怎样变。</p>',
    enter() {
      const { shell } = ctx, m = open(), idle = '按“播放”开始，一年大约 36 秒。'; tags(['lake', 'town', 'field']); const box = verdict(idle), sl = gate(() => { r.auto(null); if (!r.on && !r.day) m.set({ out: sl.value }); });
      const r = runner(m, { sl, onDay: (s, x) => box.put(x.spill > 4 && s === 'flood' ? FULL : SAY[s][0], SAY[s][1]), done: (n) => { go.set('再来一年', 'play'); box.put(result(n)); } });
      const go = button('播放', () => { if (r.on) { r.stop(); go.set('继续', 'play'); } else { if (r.day >= DAYS) r.auto(null); r.go(); go.set('暂停', 'pause'); } }, { kind: 'primary', icon: 'play' });
      shell.controls(box, sl, grid(2, go, button('看示范', () => { r.reset(); r.auto(goodRule); r.go(); go.set('暂停', 'pause'); })));
    },
  },
];
export default {
  title: '水库怎样调节水量', card: '水库怎样<br>调节水量', question: '洪水期蓄水，枯水期放水，下游不淹也不缺水。', flat, steps, cover() { const { view } = ctx; view.show(true); view.setInset(); const m = reservoir(); m.set({ q: 420, out: 420, v: 24000 }); view.home({ az: 20, el: 24, fit: 1.35, ty: .04, tz: .02 }, 1.2); view.tick((dt) => { view.rig.az += dt * .8; }); },
  prepare: prepareReservoir, enter() { ctx.view.show(true); }, leave() { ctx.view.show(false); },
};
