import { h, button, grid, slider, toggle } from '../../../shared/shell/ui.js';
import { wrapLon, clamp, formatLat, formatLon } from '../../../shared/globe/geo.js';
import { axes } from '../../../shared/charts/charts.js';
import { ctx, C, types, grid1, typeLayer, regionLabels, climatePanel, centerLon, unfoldUp, note, player, round, verdict } from '../common.js';
import { WALK } from '../assets/data.js';

const CREDIT = '界线按 1991—2020 年实测资料归并，个别地方与课本图略有出入<br>资料：Beck 等（2023），CC BY 4.0';
const ZONE = { 热带: '#f0654e', 亚热带: '#f5a04a', 温带: '#62b96a', 寒带: '#69aef2' };
const zoneBar = () => { const el = h('div.zones', null, Object.keys(ZONE).map((z) => h('div', { style: { '--c': ZONE[z] } }, z))); el.put = (z) => [...el.children].forEach((d) => d.classList.toggle('on', d.textContent === z)); return el; };
const PATH = { lon: { fix: 20, at: (i) => WALK.lon[i][0] }, lat: { fix: 48, at: (i) => WALK.lat[i][0] } };

/** 沿途变化的小剖面图。vals：与路线对应的数值，海上是 null */
function profile(name, vals, color, fmt) {
  const W = 520, H = 170, good = vals.filter((v) => v !== null), a = Math.min(0, ...good), b = Math.max(...good), X = (i) => i / (vals.length - 1) * W, Y = (v) => H - 8 - (v - a) / (b - a) * (H - 30);
  let d = '', pen = false; vals.forEach((v, i) => { if (v === null) { if (pen) d += `L${X(i - 1).toFixed(1)} ${Y(0)}Z`; pen = false; return; } d += pen ? `L${X(i).toFixed(1)} ${Y(v).toFixed(1)}` : `M${X(i).toFixed(1)} ${Y(0)}L${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; }); if (pen) d += `L${W} ${Y(0)}Z`;
  const val = h('span', { style: { color, fontWeight: 700 } });
  const el = h('div.profile', null, h('div.k', null, name, '　', val), h('div', { html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="${color}" opacity=".75"/><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#8399bd" stroke-width="2"/><line class="m" y1="0" y2="${H}" stroke="#ffc846" stroke-width="5"/></svg>` }));
  const m = el.querySelector('.m'); el.put = (i) => { m.setAttribute('x1', X(i)); m.setAttribute('x2', X(i)); val.textContent = vals[i] === null ? '（海面）' : fmt(vals[i]); }; return el;
}

function base(v) { const { stage } = ctx; centerLon(0); stage.base({}); stage.home({ lat: 24, lon: 40, roll: 0, fit: .74, offX: -31, ...v }); }

/** 沿一条线走：滑块、播放、直接拖动地球上的点都可以 */
function walker(kind, from, panel, onMove) {
  const { stage } = ctx, data = WALK[kind], byLon = kind === 'lon', fix = PATH[kind].fix, N = data.length, last = N - 1 - data.slice().reverse().findIndex((e) => e[1]); let i = from, playing = false, acc = 0;
  const P = (k) => (byLon ? [data[k][0], fix] : [fix, data[k][0]]);
  stage.lines([Array.from({ length: N }, (_, k) => P(k))], { color: '#ffffff', width: 6, ghost: .12, order: 4 }).grow(1.4);
  const pin = stage.label({ text: '', lat: P(i)[0], lon: P(i)[1], cls: 'dot strong left', color: '#ffc846', edge: -.1 });
  const put = (k, dur = .15) => {
    i = Math.round(clamp(k, 0, N - 1)); const [la, lo] = P(i), [, T, R] = data[i], t = T ? C.typeAt(types(), la, lo, 3) : 0; pin.lat = la; pin.lon = lo; pin.set(byLon ? formatLat(Math.round(la)) : formatLon(Math.round(lo))); stage.touch();
    const at = `${formatLat(Math.round(la))}，${formatLon(Math.round(lo))}`;
    panel.put(T ? { type: t, where: at, temp: T, rain: R } : { type: 0, title: '海面', where: `${at}，继续往前走` }, dur); onMove(i, t, data[i]); w.sl.set(i);
    if (!stage.unfolded && w.follow) { stage.rig.lon += wrapLon((byLon ? 40 : lo + 22) - stage.rig.lon) * .12; stage.rig.lat += ((byLon ? clamp(la * .6 + 8, 8, 52) : 32) - stage.rig.lat) * .12; }
  };
  const play = button('从头走一遍', () => { if (playing) stop(); else w.start(); }, { icon: 'play', kind: 'primary' });
  const stop = () => { playing = false; play.set('从头走一遍', 'play'); };
  const w = { follow: false, put, play, start(wait = 0) { i = 0; w.follow = playing = true; play.set('停下', 'pause'); acc = -wait * (byLon ? 14 : 24); }, sl: slider({ label: byLon ? '纬度' : '经度', min: 0, max: N - 1, value: i, format: (k) => (byLon ? formatLat(Math.round(P(k)[0])) : formatLon(Math.round(P(k)[1]))), ends: byLon ? ['赤道', '北极附近'] : ['大西洋岸', '太平洋岸'], onInput: (k) => { stop(); w.follow = true; put(k); } }) };
  stage.tick((dt) => { if (!playing) return; acc += dt * (byLon ? 14 : 24); if (acc >= 1) { const n = Math.floor(acc); acc -= n; put(Math.min(last, i + n), .12); if (i >= last) stop(); } });
  stage.grab({ reach: 7, xy: () => (pin.visible ? pin.xy : null), start: stop, move(x, y) { const q = stage.pick(x, y); if (!q) return; let best = 0, d = 1e9; data.forEach((e, k) => { const g = Math.abs(wrapLon((byLon ? q.lat : q.lon) - e[0])); if (g < d) { d = g; best = k; } }); w.follow = false; put(best); } });
  stage.onTap((q) => { if (!q || Math.abs(wrapLon((byLon ? q.lon : q.lat) - fix)) > 12) return; stop(); let best = 0, d = 1e9; data.forEach((e, k) => { const g = Math.abs(wrapLon((byLon ? q.lat : q.lon) - e[0])); if (g < d) { d = g; best = k; } }); w.follow = false; put(best, .5); });
  return w;
}

export default {
  title: '世界气候分布', card: '世界气候<br>分布', question: '由赤道到极地，由沿海到内陆，气候有规律地变化。', flat: true, onFlat: (v) => { unfoldUp()(v); ctx.shell.app.classList.toggle('map-flat', v); },
  steps: [
    {
      title: '由赤道到极地：\n从热带到寒带', text: '<p>沿 20°E 向北走，依次是热带、亚热带、温带和寒带的气候。</p>',
      enter() {
        const { shell } = ctx; base({ lat: 12 }); regionLabels(['南极洲', '南美洲', '大洋洲', '北美洲']); typeLayer();
        const z = zoneBar(), p = climatePanel(), prof = profile('年平均气温', WALK.lon.map((e) => (e[1] ? C.avg(e[1]) : null)), '#ff6b62', (v) => `${round(v)} ℃`);
        const w = walker('lon', 1, p, (i, t) => { z.put(C.TYPES[t] ? C.TYPES[t].zone : ''); prof.put(i); });
        shell.controls(z, prof, w.sl, w.play); w.put(1, 0); w.start(2);
      },
    },
    {
      title: '中纬度沿海湿润，\n内陆干旱', text: '<p>水汽主要来自海洋。沿 48°N 向东走，两岸较湿润，内部较干旱。</p>',
      enter() {
        const { shell } = ctx; base({ lat: 34, lon: 30 }); regionLabels(['南极洲', '南美洲', '大洋洲', '北美洲', '非洲']); typeLayer();
        const p = climatePanel({ tAxis: { min: -30, max: 30, step: 10 }, rAxis: { min: 0, max: 180, step: 30 } }), prof = profile('年降水量', WALK.lat.map((e) => (e[2] ? C.sum(e[2]) : null)), '#3f9ae6', (v) => `约 ${Math.round(v / 10) * 10} 毫米`), dry = h('div.zones', { style: { gridTemplateColumns: '1fr 1fr' } }, h('div', { style: { '--c': '#3f9ae6' } }, '较湿润'), h('div', { style: { '--c': '#ecdfa2' } }, '较干旱'));
        const w = walker('lat', 1, p, (i, t, e) => { prof.put(i); const s = e[2] ? C.sum(e[2]) : null; dry.children[0].classList.toggle('on', s !== null && s >= 400); dry.children[1].classList.toggle('on', s !== null && s < 400); });
        shell.controls(dry, prof, w.sl, w.play); w.put(1, 0); w.start(2);
      },
    },
    {
      title: '按温度带看\n气候类型', text: '<p>选一个温度带，地图上只留下这一带的气候类型。</p>',
      enter() {
        const { stage, shell } = ctx; base({ lat: 10, lon: 30, fit: .88, offX: 0 }); regionLabels(['太平洋', '大西洋', '印度洋', '北冰洋']); const L = typeLayer(), res = verdict(), box = h('div.legend'), names = Object.keys(ZONE); let k = -1; note(CREDIT);
        for (const [lat, t] of [[23.5, '北回归线'], [-23.5, '南回归线'], [66.5, '北极圈'], [-66.5, '南极圈']]) { stage.line({ lat }, { color: '#ffffff', width: 4, opacity: .8 }); stage.label({ text: t, lat, lon: -20, cls: 'up', edge: .1 }); }
        const SAY = { 热带: ['大致在南北回归线之间', 8, 10], 亚热带: ['在回归线与极圈之间，靠近热带', 30, 60], 温带: ['在回归线与极圈之间，纬度比亚热带高', 46, 70], 寒带: ['大致在极圈以内', 72, -20] };
        const put = (i) => {
          k = i; const z = names[i], [say, la, lo] = SAY[z], ids = C.TYPES.map((t, n) => (t && t.zone === z ? n : 0)).filter(Boolean); bs.forEach((b, n) => b.classList.toggle('on', n === i)); L.only(ids); res.put(`${z}的气候`, say, ZONE[z]); if (!stage.unfolded) stage.view({ lat: la, lon: lo }, 1.6);
          const ts = ids.map((n) => toggle(C.TYPES[n].name.replace('气候', ''), false, (v) => { play.stop(); ts.forEach((b, m) => b.put(v && ids[m] === n)); L.only(v ? [n] : ids); const e = C.TYPICAL.find((x) => x.id === n); res.put(v ? C.TYPES[n].name : `${z}的气候`, v && e ? `${e.where}，${e.say}` : say, v ? C.TYPES[n].c : ZONE[z], v && n === 1 ? '#ffffff' : undefined); }, { color: C.TYPES[n].c })); box.replaceChildren(...ts);
        };
        const play = player(() => { put(k + 1); return k < 3; }, { label: '依次播放', sec: 4, begin: () => { if (k >= 3) k = -1; } }), bs = names.map((z, i) => button(z, () => { play.stop(); put(i); }, { color: ZONE[z] }));
        shell.controls(grid(2, ...bs), res, box, play); put(0);
      },
    },
    {
      title: '点哪里，看哪里', text: '<p>点地球，读出那里的气候图。点图例，只看一种类型。</p>',
      enter() {
        const { stage, shell } = ctx; base({ lat: 18, lon: 60 }); regionLabels(); const L = typeLayer(), p = climatePanel(undefined, { flat: true }), g = grid1(); let only = null;
        const pin = stage.label({ text: '', lat: 0, lon: 20, cls: 'dot', color: '#ffc846' });
        const put = (la, lo) => {
          const t = C.typeAt(types(), la, lo, 2), d = g(la, lo, 1); pin.lat = la; pin.lon = wrapLon(lo); stage.touch();
          const where = `${formatLat(Math.round(la))}，${formatLon(Math.round(lo))}`; if (!t || !d) { p.put({ type: 0, title: '海面', where: `${where}，请点陆地` }); return; }
          const cold = Math.min(...d.temp), edge = (t === 5 || t === 7) && Math.abs(cold) <= 1 && la > 30 && la < 37 && lo > 104 && lo < 123; // 秦岭—淮河一线附近
          const a = axes([d]); p.put({ type: t, where, tip: edge ? '这里靠近 1 月 0 ℃ 等温线，是两种气候的过渡地带。' : '', temp: d.temp, rain: d.rain, axes: { tAxis: a.t, rAxis: a.r } }, .5);
        };
        stage.onTap((q) => { if (q) put(q.lat, q.lon); }); note(CREDIT).classList.add('left', 'narrow');
        const bs = C.TYPES.map((t, i) => t && toggle(t.name.replace('气候', ''), false, (v) => { only = v ? i : null; bs.forEach((b, k) => b && b.put(k === only)); L.only(only ? [only] : null); }, { color: t.c }));
        shell.controls(h('div.legend', null, bs.filter(Boolean), button('全部显示', () => { only = null; bs.forEach((b) => b && b.put(false)); L.only(null); }))); put(0.5, 20);
      },
    },
  ],
};
