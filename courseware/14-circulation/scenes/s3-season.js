import { h, button, slider, segmented, player, grid, readout } from '../../../shared/shell/ui.js';
import { ctx, air, card, latLines, centerLon, note, sketch, pressure, pressureScale, flow, monthTag, MONTHS, latText, CREDIT } from '../common.js';
import { curtain, belts, beltLabel, windArrows } from '../air3d.js';
import { beltOf, shiftOf, sunLat, centerLat } from '../model.js';
import { seasonFigure } from '../flat.js';

const set = (view) => { const { stage } = ctx; centerLon(0); stage.base({ uDim: .82 }); stage.home({ lat: 0, lon: 200, roll: 0, fit: .68, ...view }); stage.rig.latMin = -30; stage.rig.latMax = 30; stage.rig.max = 1.3; };
/** 太阳直射的纬线：黄线加一个小太阳 */
function sunLine(lat) {
  const { stage } = ctx, l = stage.line({ lat }, { color: '#ffd24a', width: 7, order: 4 }); stage.label({ text: '太阳直射', cls: 'tag', color: '#ffd24a', textColor: '#2a1d00', at(v) { const f = stage.globe.unfold; stage.globe.local(o.lat, (f > 0 ? stage.globe.lon0 : stage.rig.lon) + 34, 1.01, v).applyMatrix4(stage.globe.root.matrixWorld); } }); const o = { lat, put(v) { o.lat = v; l.set({ lat: v }); stage.touch(); } }; return o;
}
/** 会移动的理想模式。put(移动几度) */
function model({ labels = true, shift = 0, arrows = true, cells = true, opacity = .62 } = {}) {
  const st = { s: shift }, C = cells ? curtain({ shift }) : null, B = belts({ shift, opacity }), W = arrows ? windArrows({ shift }) : null;
  if (labels) ['el', 'sh-n', 'sh-s', 'sl-n', 'sl-s'].forEach((id) => beltLabel(beltOf(id), { shift: () => st.s, off: -10 }));
  return { B, W, put(s) { st.s = s; B.put({ shift: s }); if (C) C.shift(s); if (W) W.put({ shift: s }); } };
}
/** 月份滑块和播放。put(月，可以是小数)。to(月, 秒) 慢慢移过去；run() 从 1 月开始播放 */
function year(put, start = 0) {
  const { stage } = ctx; let m = start; const go = (v, d = .7) => { const a = m; stage.tween('year', d, (t) => { m = a + (v - a) * t; put(m); }); }, stop = () => { play.put(false); };
  const sl = slider({ label: '月份', min: 0, max: 11, step: 1, value: start, format: (k) => `${Math.round(k) % 12 + 1} 月`, ticks: [0, 3, 6, 9, 11], marks: MONTHS, onInput: (v) => { stop(); go(v); } }), play = player('播放一年', false, (v) => { if (v) stage.tween('year', 0, () => {}); });
  stage.tick((dt) => { if (!play.state) return; m = (m + dt * 1.1) % 12; sl.set(Math.min(11, m)); put(m); });
  return { sl, play, to: (v, d) => { stop(); sl.set(v); go(v, d); }, run() { m = start; put(m); play.put(true); } };
}

export default {
  title: '气压带和风带的季节移动', card: '季节移动', question: '气压带和风带跟着太阳直射点南北移动。',
  flat: () => seasonFigure(),
  steps: [
    {
      title: '气压带和风带\n跟着太阳直射点移动', text: '<p>太阳直射点移动，受热最多的地带跟着移动。在北半球，大致<b>夏季偏北，冬季偏南</b>。</p>',
      enter() {
        set(); latLines(); sketch(); const m = model({ shift: shiftOf(0) }), s = sunLine(sunLat(0)), t = monthTag(0), a = h('div'), b = h('div');
        for (const [el, k] of [[a, '太阳直射点'], [b, '气压带和风带']]) { const v = h('div.v', { style: { fontSize: '4.2rem' } }); el.append(h('div.k', null, k), v); el.put = (x) => { v.textContent = x; }; }
        const Y = year((x) => { const d = shiftOf(x); m.put(d); s.put(sunLat(x)); t.put(Math.round(x) % 12); a.put(latText(sunLat(x))); b.put(Math.abs(d) < .8 ? '居中' : d > 0 ? `偏北约 ${Math.round(d)}°` : `偏南约 ${Math.round(-d)}°`); });
        ctx.shell.controls(h('div.readout.pair', null, a, b), Y.sl, grid(3, button('1 月', () => Y.to(0, 2)), button('7 月', () => Y.to(6, 2)), Y.play)); Y.run();
      },
    },
    {
      title: '二分二至日的位置', text: '<p>南北半球的气压带和风带总是向同一个方向移动。</p>',
      enter() {
        set(); latLines(); sketch(); const m = model({ shift: 0 }), s = sunLine(0), say = card(); let d = 0;
        const D = [['春分日', 0, 0, '太阳直射赤道。南北半球的气压带和风带位置对称。'], ['夏至日', 23.4, 5, '太阳直射北回归线。南北半球的气压带和风带都偏北。'], ['秋分日', 0, 0, '太阳又直射赤道，气压带和风带回到中间。'], ['冬至日', -23.4, -5, '太阳直射南回归线。南北半球的气压带和风带都偏南，赤道低压带大部分在赤道以南。']]; let sun = 0;
        const pick = (i) => { const [n, la, sh, t] = D[i], a = d, b = sun; say.put(n, t, '#ffd24a'); ctx.stage.tween('go', 1.6, (k) => { d = a + (sh - a) * k; sun = b + (la - b) * k; m.put(d); s.put(sun); }); };
        ctx.shell.controls(say, segmented(D.map((x, i) => [i, x[0].slice(0, 2)]), 1, pick)); pick(1);
      },
    },
    {
      title: '太平洋上真实的\n副热带高压带也在移动', text: '<p>颜色是真实的海平面气压。白色虚线是北半球副热带高压带中心的位置。</p>',
      enter() {
        set({ lon: 200, fit: .84, lat: 14 }); latLines(); note(CREDIT); pressureScale(); const f = air(), c0 = centerLat(f, 0, [15, 50]), p = pressure(0, { numbers: false }), t = monthTag(0), say = card(); let m = 0;
        const l = ctx.stage.line({ path: PAC(c0) }, { color: '#ffffff', width: 8, dashed: true, dash: [.05, .035], order: 5 }), tg = ctx.stage.label({ text: '', lat: c0, lon: 200, cls: 'tag up', color: '#ffffff', textColor: '#0c1a2e' });
        const Y = year((x) => { const c = centerLat(f, x, [15, 50]), i = Math.round(x) % 12; l.set({ path: PAC(c) }); tg.lat = c; tg.set(`副热带高压带中心 ${latText(c)}`); ctx.stage.touch(); if (i !== m) { m = i; p.set(i, .5); t.put(i); } });
        say.put('北移约 10 个纬度', '1 月在 26°N 附近，7 月在 37°N 附近。太阳直射点移动了 40 多个纬度，气压带移动得少得多。'); ctx.shell.controls(say, Y.sl, grid(3, button('1 月', () => Y.to(0, 2.4)), button('7 月', () => Y.to(6, 2.4)), Y.play)); Y.run();
      },
    },
    {
      title: '理想模式和真实情况\n对照', text: '<p>真实的气压带和风带也随季节南北移动，但不是整齐的带子，陆地多的北半球尤其明显。</p>',
      enter() {
        set({ fit: .84, lat: 4 }); latLines(); note(CREDIT); const p = pressure(0, { shown: false, numbers: false, opacity: .82 }), f = flow({ month: 0, count: 2400, width: 5 }), B = belts({ shift: shiftOf(0), opacity: .6 }), W = windArrows({ shift: shiftOf(0) }), t = monthTag(0), sc = pressureScale(); let mode = 'ideal';
        const r = readout('副热带高压带中心（太平洋中部）', ''), L = ['el', 'sh-n', 'sh-s'].map((id) => beltLabel(beltOf(id), { shift: () => s, off: -10 })); let s = shiftOf(0), mm = 0;
        const show = (m) => { mode = m; const i = m !== 'real', q = m !== 'ideal'; B.fade(i ? (q ? .34 : .6) : 0, .6); W.show(i && !q); p.show(q); f.show(q); sc.style.opacity = q ? 1 : 0; L.forEach((l) => l.show(i)); };
        const Y = year((x) => { s = shiftOf(x); B.put({ shift: s }); W.put({ shift: s }); const i = Math.round(x) % 12; if (i !== mm) { mm = i; p.set(i, .6); f.set(i, .6); t.put(i); } r.set(`${latText(centerLat(air(), x, [15, 50]))}　${latText(centerLat(air(), x, [-45, -15]))}`); });
        r.querySelector('.v').style.fontSize = '4.6rem'; ctx.shell.controls(r, segmented([['ideal', '理想模式'], ['real', '真实情况'], ['both', '叠在一起']], 'ideal', show), Y.sl, grid(3, button('1 月', () => Y.to(0)), button('7 月', () => Y.to(6)), Y.play)); show('ideal'); Y.to(0);
      },
    },
  ],
};
const PAC = (la) => Array.from({ length: 31 }, (_, i) => [la, 170 + i * 2]);
