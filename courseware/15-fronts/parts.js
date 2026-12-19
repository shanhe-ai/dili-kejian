// 锋面模型上的标注、预报牌、过境演示。场景 1 到 4 共用。
import { h, slider, readout } from '../../shared/shell/ui.js';
import { ctx, backdrop, note, room, verdict, runner, SIGN } from './common.js';
import { front, rig, VIEW, Z } from './front.js';
import { KIND, HOURS, CASE, frontAt, dAt, tempAt, pressAt, rainNow, phaseOf, clamp } from './core.js';
import { liveMeteo, meteo, section, svg, SIGN_T } from './section.js';
import { wxSvg, wxName } from './wx.js';

const ARROW = (c, rot, big = 1) => `<svg viewBox="0 0 150 70" style="transform:rotate(${rot}deg) scale(${big})"><path d="M5 24h90V6l50 29-50 29V46H5z" fill="${c}" stroke="#10182a" stroke-width="4" stroke-linejoin="round"/></svg>`;
export const num = (v) => String(Math.round(v)).replace('-', '−');
/** 放好衬底、模型、镜头和角注。view 可以改镜头；chart：底部留给曲线的高度（rem） */
export function put({ kind = 'cold', F = 0, chart = 0, view = {}, wide, sign = SIGN, ...o } = {}) {
  const { stage } = ctx; if (chart) room(chart); const back = backdrop(); rig(wide ? { wide } : {}); const m = front({ kind, F, ...o }); stage.home({ ...VIEW, ...view }, 0); m.back = back; if (sign) { m.note = note(sign); if (chart) m.note.classList.add('up'); } return m;
}
/** 气团名（带移动方向的箭头）、锋面、锋线。push：谁在推，'cold' | 'warm' | 'both' | 'back'（暖气团推，冷气团后退）| null */
export function tags(m, { push = null, names = ['冷气团', '暖气团'], surf = true, line = true } = {}) {
  const { stage } = ctx, L = {}; m.tagged = L; const D = () => 6 + m.F * m.side, arrow = (who) => (push === who || push === 'both' || push === 'back' ? ARROW(who === 'cold' ? '#3f8df0' : '#f5812e', (who === 'cold' && push !== 'back') === (m.side > 0) ? 0 : 180, 1) : '');
  const html = (who) => `<b>${names[who === 'cold' ? 0 : 1]}</b>${arrow(who)}`;
  L.cold = stage.label({ html: html('cold'), cls: 'mass c', place: true, at: (v) => { let d = m.coldD || Math.max(Math.min(D() * .62, 4), .4); const x0 = m.F - m.side * d; if (m.pin && Math.abs(x0) < 2.1) d += 2.1 - Math.abs(x0) * (x0 * m.side > 0 ? -1 : 1); d = Math.min(d, D() - 1.1); const s = m.surf(d, Z, v), y0 = s.y; m.at(m.F - m.side * d, 0, Z, v); v.y = Math.max(m.at(0, .62, Z).y, Math.min(v.y + (y0 - v.y) * .50, m.at(0, 1.5, Z).y)); } });
  L.warm = stage.label({ html: html('warm'), cls: 'mass w', place: true, at: (v) => m.at(m.F + m.side * clamp((12 - D()) * .56, .5, 3.7), 2.75, Z, v) });
  if (surf) L.surf = stage.label({ text: '锋面', cls: 'part', place: true, at: (v) => m.surf(m.val('A') > 1.5 ? 2.5 : 4.2, Z, v) });
  if (line) L.line = stage.label({ text: '锋线', cls: 'part dn', place: true, at: (v) => { m.surf(0, Z, v); } });
  stage.onFrame(() => { L.cold.shown = L.cold.want !== false && D() > 1.5; L.warm.shown = L.warm.want !== false && 12 - D() > 1.7; if (L.surf) L.surf.shown = L.surf.want !== false && D() > (m.val('A') > 1.5 ? 2.8 : 4.6); if (L.line) L.line.shown = L.line.want !== false && Math.abs(m.F) < 5.9; });
  return { ...L, push(p) { push = p; L.cold.el.firstChild.innerHTML = html('cold'); L.warm.el.firstChild.innerHTML = html('warm'); } };
}
export const placeTag = (m, name = '甲地') => (m.pin = true) && ctx.stage.label({ text: name, cls: 'pinp', place: true, at: (v) => m.at(0, .42 + m.u.uPlat.value * .5, .5, v) });

/** 下面有曲线图时的镜头 */
export const PASS = { fit: 1.74, offY: 1.6, lat: 13 };
/** 右上角的天气牌 */
export function board(id, pre = '') { const el = ctx.stage.overlay(h('div.board')); let cur = ''; el.put = (i, p = pre) => { if (cur !== i + p) { cur = i + p; el.innerHTML = wxSvg(i) + `<div>${p ? `<span>${p}</span>` : ''}<b>${wxName(i)}</b></div>`; } }; el.put(id); return el; }

/** 某个时刻当地的天气 */
export function weather(c, t) {
  const q = KIND[c.kind], d = dAt(c.kind, t), r = rainNow(c, t), near = d > q.cl0 - .9 && d < Math.min(q.cl1, 4.4);
  if (c === CASE.dust) return d > -.1 && d < 3.1 ? 'dust' : d > -1 && d < 4 ? 'cloudy' : 'sunny';
  if (r > .012) { if (c === CASE.wave) return r > .4 ? 'snow2' : 'snow1'; if (c === CASE.storm) return r > .5 ? 'rain4' : 'thunder'; return r > .4 ? 'rain2' : 'rain1'; }
  return near ? (d > q.cl0 && d < q.r1 + .5 ? 'overcast' : 'cloudy') : 'sunny';
}
/** 每种例子在立体模型上的样子 */
export const LOOKS = {
  cold: {}, warm: {}, storm: { rain: 1.15, dark: .95, th0: 2.15 }, wave: { snow: 1, white: 1, rain: .95, dark: .25 }, dust: { rain: 0, cloud: .10, dust: 1 },
};
const PHASE = {
  cold: ['<b>过境前</b>：受暖气团控制，气温较高，气压较低，天气晴朗。', '<b>过境时</b>：暖气团被迫抬升，出现阴天、降水、刮风、降温。', '<b>过境后</b>：受冷气团控制，气温降低，气压升高，天气转晴。'],
  warm: ['<b>过境前</b>：受冷气团控制，气温较低，气压较高，天气晴朗。', '<b>过境时</b>：暖气团沿锋面缓慢爬升，多连续性降水。', '<b>过境后</b>：受暖气团控制，气温升高，气压降低，天气转晴。'],
};
/** 一场锋从左向右经过甲地，进入这一步就播放。返回 { go(t), play(从哪里, 延迟), stop(), run（播放按钮）, use(例子), flat() } */
export function passage(name, { control = true, t = -HOURS[CASE[name].kind], say = PHASE[CASE[name].kind], extra = [] } = {}) {
  const { stage, shell } = ctx; let c = CASE[name], key = name; const H = HOURS[c.kind], CH = 38;
  const m = put({ kind: c.kind, F: frontAt(c.kind, t), chart: CH, view: PASS, wide: 2.0 }), T = tags(m, { push: KIND[c.kind].cv > 0 ? 'cold' : 'warm', surf: false }); placeTag(m);
  let chart = null; const wx = board('sunny', '甲地'); wx.classList.add('small');
  const rd = [readout('气温', '', { color: '#ff8a7c', unit: '℃' }), readout('气压', '', { color: '#7cc4ff', unit: '百帕' })], box = verdict(), pair = h('div.duo', null, rd);
  const o = {
    m, T, get t() { return t; }, get c() { return c; },
    go(v, quiet) { t = v; m.F = frontAt(c.kind, t); chart.set(t); wx.put(weather(c, t)); rd[0].set(num(tempAt(c, t))); rd[1].set(num(pressAt(c, t))); const p = phaseOf(c, t); if (box.p !== p + key) { box.p = p + key; box.set(say[p]); } if (!quiet && sl) sl.set(t); m.bolt = key === 'storm' && t > -2 && t < 5 ? 1 : 0; if (shell.flat) shell.redrawFlat(); },
    play: (from, delay) => run.play(from, delay), stop: () => run.stop(), run: null,
    use(n) { key = n; c = CASE[n]; if (chart) chart.remove(); chart = liveMeteo(c, 1260, 360); stage.overlay(chart); const q = KIND[c.kind]; m.to({ cl0: q.cl0, cl1: q.cl1, th0: q.th0, th1: q.th1, rain: q.rain, cloud: 1, dark: 0, snow: 0, white: 0, dust: 0, ...LOOKS[n] }, .6); o.go(t); },
    flat: () => svg(section({ kind: c.kind, F: frontAt(c.kind, t), box: [40, 84, 1180, 400], place: '甲地', sym: false, precip: key === 'wave' ? 'snow' : 'rain', rain: key !== 'dust', cloud: key !== 'dust' }) + meteo(c, { box: [20, 492, 1220, 366], t, id: 'flat' }).body + SIGN_T(), `${c.kind === 'cold' ? '冷锋' : '暖锋'}过境时甲地的天气变化${c.kind === 'cold' && key !== 'cold' ? `：${c.name}` : ''}`),
  };
  const sl = control ? slider({ label: '时间', min: -H, max: H, step: H / 120, value: t, ticks: [0], marks: [[-H * .78, `前${H}小时`], [0, '锋线经过'], [H * .78, `后${H}小时`]], format: (v) => (Math.abs(v) < H / 50 ? '锋线经过' : `${v < 0 ? '前' : '后'} ${Math.round(Math.abs(v))} 小时`), onInput: (v) => { o.stop(); o.go(v, true); } }) : null;
  const run = o.run = runner('播放', { key: 'pass', from: -H, to: H, rate: 2 * H / (c.kind === 'cold' ? 12 : 15), get: () => t, set: (v) => o.go(v) });
  o.use(name); if (control) { shell.controls(...extra, box, pair, sl, run); run.play(-H, 1.2); }
  return Object.assign(o, { box, pair });
}
