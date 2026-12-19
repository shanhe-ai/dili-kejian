import { h, button, toggle, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { ctx, air, card, after, centerLon, note, regionLabels, underPlate, pressure, pressureScale, centers, flow, bigArrow, monthTag, MONTHS, round, CREDIT } from '../common.js';
import { belts } from '../air3d.js';

const COLD = '#7fd4ff', WARM = '#ffb54a';
/** 平面图的中央经线。全图用 162°E：左右分界落在大西洋中间，冰岛低压和非洲都不会切在边上 */
const FULL = 162, NEAR = 150, FLAT_AT = { 印度洋: [-22.5, 93], 大洋洲: [-18.5, 134] };
/** 全图上地名占的地方（按平面图的比例折成经纬度），等压线的数字让开 */
const NAMES = [['亚洲', 70, 108], ['欧洲', 52, 22], ['非洲', 8, 20], ['大洋洲', ...FLAT_AT.大洋洲], ['印度洋', ...FLAT_AT.印度洋], ['太平洋', -12, -150], ['大西洋', 8, -35]];
const nearName = (la, lo) => NAMES.some(([t, a, b]) => Math.abs(la - a) < 11 && Math.abs((lo - b + 540) % 360 - 180) < (t.length > 2 ? 27 : 21));
const center = (v) => { const { stage } = ctx, g = stage.globe; if (stage.unfolded && g.unfold === 1) { if (g.lon0 !== v) { g.setCenterLon(v); stage.rig.lon = v; stage.rebuild(); } } else centerLon(v); };
/** 底图：真实的海平面气压和风 */
function map(month, { view, p = true, wind = true, box = { lat: 30, lon: 120, dlat: 42, dlon: 80 }, scale = true, place = ['亚洲', '太平洋', '大西洋', '欧洲', '非洲'], numbers = true, lon0 = NEAR, clear = false } = {}) {
  const { stage } = ctx; center(lon0); stage.base({}, .3); stage.home({ lat: 40, lon: 150, roll: 0, fit: .93, offX: -5, ...view });
  const P = pressure(month, { shown: p, numbers, avoid: clear ? nearName : null }), F = flow({ month, box, count: 2600 }); if (!wind) F.show(false, 0); const names = regionLabels(place.filter((x) => x !== '亚洲')); if (place.includes('亚洲')) names.push(stage.label({ text: '亚洲', lat: 70, lon: 108, cls: 'region', place: true, edge: .2 }));
  if (lon0 === FULL) names.forEach((l) => { if (l.text === '太平洋') [l.lat, l.lon] = [-12, -150]; if (l.text === '大西洋') [l.lat, l.lon] = [8, -35]; }); // 让开气压中心的名牌
  // 全图上“印度洋”“大洋洲”也挪一点，1 月和 7 月都不压等压线的数字；球面上不动
  const moved = lon0 === FULL ? names.filter((l) => FLAT_AT[l.text]).map((l) => [l, [l.lat, l.lon], FLAT_AT[l.text]]) : [];
  stage.tick(() => moved.forEach(([l, a, b]) => { [l.lat, l.lon] = stage.unfolded ? b : a; }));
  stage.tick(() => names.forEach((l) => { const v = !underPlate(l, 5); if (v !== l.shown) l.show(v); })); if (scale) pressureScale(); note(CREDIT); const t = monthTag(month);
  return { P, F, t, set(m, d = .8) { P.set(m, d); F.set(m, d); t.put(m); } };
}
const tagL = (text, lat, lon, c, shown = true) => ctx.stage.label({ text, lat, lon, cls: 'tag', color: c, textColor: '#0c1a2e', shown });
/** 季风箭头。1 月东亚的两支只画到 35°—37°N：再往南，真实的风已转成东北风 */
const E_WIN = [[[50, 118], [46, 124], [41, 128], [35, 132]], [[46, 105], [43, 110], [40, 115], [37, 119.5]]], E_SUM = [[[14, 142], [22, 131], [31, 121], [42, 115]], [[12, 127], [19, 119], [26, 113], [33, 109]]];
const S_WIN = [[[27, 88], [20, 82], [13, 73], [5, 62]]], S_SUM = [[[-18, 78], [-8, 60], [0, 50], [9, 56], [16, 69], [23, 82]]];
const group = (paths, color, w = 4) => { const a = paths.map((p) => bigArrow(p, { color, w }).show(false)); return (on, d = 1.6) => a.forEach((x, i) => { x.show(on); if (on) x.grow(d, i * .25); }); };

/** 理想的气压带先亮一会儿，再换成真实的气压：看它在哪里断开 */
function broken({ month, belt, shift, view, name, why, cut }) {
  const m = map(month, { p: false, wind: false, view, lon0: FULL }), B = belts({ shift, opacity: 0, only: [belt] }), say = card(); let c = null;
  const go = (real) => {
    sel.put(real ? 1 : 0); B.fade(real ? 0 : .62, .8); m.P.show(real, 1); m.F.show(real, 1); if (c) { c.remove(); c = null; } after(real ? .9 : 0, () => { if (real) c = centers(month); });
    if (real) say.put(cut, why, 'var(--accent)'); else say.put(`理想模式：${name}`, '假设地表处处一样，它是绕地球一圈的完整的带。');
  };
  const play = () => { go(false); after(2.8, () => go(true), 'play'); }, sel = segmented([[0, '理想模式'], [1, '真实情况']], 0, (v) => { after(0, () => {}, 'play'); go(!!v); });
  sel.addEventListener('click', () => after(0, () => {}, 'play')); // 点已经选中的按钮，也停下自动播放
  ctx.shell.controls(say, sel, button('重播', play, { icon: 'play' })); play();
}

export default {
  title: '海陆分布与季风环流', question: '陆地和海洋冷热不同，切断气压带，形成季风。', flat: true,
  onFlat(v) { const { stage } = ctx; if (stage.unfolded === v) { if (v && stage.globe.unfold === 1) stage.view({ lat: 0, lon: stage.globe.lon0, roll: 0, fit: stage.rig.fitFlat(), offX: 0, offY: 0, ...stage.flatTo }, 1.2); return; } stage.unfold(v); if (v) stage.view(stage.flatTo || {}, 2.2); },
  steps: [
    {
      title: '1 月，亚洲高压切断\n副极地低压带', text: '<p>真实的地球有海洋，有陆地。冬季，大陆比同纬度的海洋冷。</p>',
      enter() { broken({ month: 0, belt: 'sl-n', shift: -4.5, name: '副极地低压带', cut: '在亚欧大陆上断开', why: '大陆冷，空气冷而重，形成亚洲高压。低压只保留在太平洋和大西洋上。' }); },
    },
    {
      title: '7 月，亚洲低压切断\n副热带高压带', text: '<p>夏季，大陆比同纬度的海洋热。</p>',
      enter() { broken({ month: 6, belt: 'sh-n', shift: 4.5, view: { lat: 32 }, name: '副热带高压带', cut: '在亚欧大陆上断开', why: '大陆受热快，形成亚洲低压。高压只保留在太平洋和大西洋上。' }); },
    },
    {
      title: '1 月和 7 月对照', text: '<p>北半球陆地多，气压带断成一块一块。南半球 30° 以南海洋占绝对优势，气压带基本呈带状。</p>',
      enter() {
        const m = map(0, { view: { lat: 30 }, lon0: FULL, clear: true, place: ['亚洲', '太平洋', '印度洋', '大西洋', '欧洲', '非洲', '大洋洲'] }); let c = centers(0), k = 0; const a = h('div'), b = h('div');
        for (const [el, n] of [[a, '亚洲内陆（50°N，90°E）'], [b, '北太平洋（45°N，180°）']]) { const v = h('span'); el.append(h('div.k', null, n), h('div.v', { style: { fontSize: '4.4rem' } }, v, h('small', null, '百帕'))); el.put = (x) => { v.textContent = round(x); }; }
        const put = (i) => { if (i !== k) { c.remove(); c = { remove() {} }; if (i === 0 || i === 6) c = centers(i); } k = i; m.set(i); sl.set(i); a.put(air().p(i, 50, 90)); b.put(air().p(i, 45, 180)); };
        const sl = slider({ label: '月份', min: 0, max: 11, value: 0, format: (i) => `${i + 1} 月`, ticks: [0, 3, 6, 9, 11], marks: MONTHS, onInput: put });
        ctx.shell.controls(h('div.readout.stack', null, a, b), sl, grid(2, button('1 月', () => put(0)), button('7 月', () => put(6))), segmented([['p', '太平洋'], ['a', '大西洋'], ['s', '南半球']], 'p', (v) => ctx.stage.home({ lat: v === 's' ? -50 : 30, lon: v === 'a' ? -25 : 150, fit: .93, offX: -5 }))); put(0);
      },
    },
    {
      title: '东亚季风：\n冬夏风向相反', text: '<p>亚欧大陆和太平洋之间，冬夏的高低压互换位置，风向随之反转。</p>',
      enter() {
        const { stage } = ctx; stage.flatTo = { fit: stage.rig.fitFlat() * 1.6, offX: 12, offY: 20 }; const m = map(0, { view: { lat: 34, lon: 138, fit: 1 }, box: { lat: 30, lon: 125, dlat: 30, dlon: 38 } });
        const w = group(E_WIN, COLD), s = group(E_SUM, WARM), lw = tagL('西北季风', 45, 148, COLD, false), ls = tagL('东南季风', 17, 146, WARM, false); let c = null; const say = card();
        const put = (sum) => { m.set(sum ? 6 : 0); if (c) c.remove(); c = centers(sum ? 6 : 0, { flat: { 亚洲高压: 'left', 亚洲低压: 'left', 阿留申低压: 'right' } }); w(!sum); s(sum); lw.show(!sum); ls.show(sum); say.firstChild.textContent = sum ? '7 月：东南季风' : '1 月：西北季风'; say.lastChild.textContent = sum ? '风从太平洋上的高压吹向亚洲低压，温暖湿润，带来降水。' : '风从亚洲高压吹向太平洋上的低压，寒冷干燥。'; say.style.setProperty('--c', sum ? WARM : COLD); };
        ctx.shell.controls(say, segmented([[0, '1 月'], [1, '7 月']], 0, (v) => put(!!v)), h('p.tip', null, '成因：海陆热力性质的差异，使海陆之间的气压中心随季节变化。')); put(false); return () => { stage.flatTo = null; };
      },
    },
    {
      title: '7 月，东南信风\n越过赤道成为西南季风', text: '<p>气压带和风带北移，南半球的东南信风也跟着北移。</p>',
      enter() {
        const { stage } = ctx; stage.flatTo = { fit: stage.rig.fitFlat() * 1.8, offX: 62, offY: 4 }; const m = map(6, { wind: false, view: { lat: 4, lon: 76, fit: .98 }, box: { lat: 5, lon: 70, dlat: 28, dlon: 36 }, place: ['非洲', '印度洋', '亚洲'], numbers: false });
        stage.line({ lat: 0 }, { color: '#ff5f57', width: 6 }); stage.label({ text: '赤道', lat: 0, lon: 98, cls: 'strong', color: '#ff5f57' });
        const s = group(S_SUM, WARM, 3.8), a = tagL('东南信风', -15, 62, '#ffffff', false), b = tagL('西南季风', 12, 74, WARM, false), say = card(), real = toggle('真实的风', false, (v) => m.F.show(v, .8));
        const play = () => {
          s(true, 5); a.show(true); b.show(false); say.put('赤道以南：东南信风', '从南半球的副热带高压带吹向赤道。', '#ffffff');
          after(2, () => say.put('越过赤道：向右偏', '进入北半球，地转偏向力使它向右偏。', WARM), 'a'); after(4.2, () => { b.show(true); say.put('到达南亚：西南季风', '从印度洋带来大量水汽。', WARM); real.put(true); m.F.show(true, .8); }, 'b');
        };
        ctx.shell.controls(say, grid(2, real, button('重播', play, { icon: 'play' }))); play(); return () => { stage.flatTo = null; };
      },
    },
    {
      title: '南亚季风：\n冬夏成因不一样', text: '<p>冬季风主要来自海陆热力差异，夏季风主要来自风带的季节移动。</p>',
      enter() {
        const { stage } = ctx; stage.flatTo = { fit: stage.rig.fitFlat() * 1.8, offX: 62, offY: 4 }; const m = map(0, { view: { lat: 10, lon: 78, fit: .98 }, box: { lat: 8, lon: 75, dlat: 28, dlon: 36 }, place: ['非洲', '印度洋', '亚洲'], numbers: false }); stage.line({ lat: 0 }, { color: '#ff5f57', width: 5 });
        const w = group(S_WIN, COLD, 3.6), s = group(S_SUM, WARM, 3.8), lw = tagL('东北季风', 24, 73, COLD, false), ls = tagL('西南季风', 6, 70, WARM, false), say = card();
        const put = (sum) => { m.set(sum ? 6 : 0); w(!sum); s(sum); lw.show(!sum); ls.show(sum); say.firstChild.textContent = sum ? '7 月：西南季风' : '1 月：东北季风'; say.lastChild.textContent = sum ? '气压带和风带北移，东南信风越过赤道，右偏成西南风。来自海洋，湿润多雨。' : '陆地冷、气压高，海洋上气压低，海陆热力差异使风从陆地吹向海洋。干燥少雨。'; say.style.setProperty('--c', sum ? WARM : COLD); };
        ctx.shell.controls(say, segmented([[0, '1 月'], [1, '7 月']], 0, (v) => put(!!v))); put(false); return () => { stage.flatTo = null; };
      },
    },
    {
      title: '东亚季风和南亚季风\n放在一起看', text: '<p>切换月份，看两个地区的风向同时反转。打开对照表，比较风向和成因。</p>',
      enter() {
        const { stage } = ctx; stage.flatTo = { fit: stage.rig.fitFlat() * 1.5, offX: 36, offY: 10 }; const m = map(0, { view: { lat: 20, lon: 100, fit: 1 }, box: { lat: 18, lon: 98, dlat: 36, dlon: 52 }, place: ['非洲', '印度洋', '太平洋', '亚洲'], numbers: false }); stage.line({ lat: 0 }, { color: '#ff5f57', width: 5 });
        const w = group([...E_WIN, ...S_WIN], COLD, 3.6), s = group([...E_SUM, ...S_SUM], WARM, 3.6), lw = [tagL('西北季风', 45, 148, COLD, false), tagL('东北季风', 24, 73, COLD, false)], ls = [tagL('东南季风', 17, 146, WARM, false), tagL('西南季风', 6, 70, WARM, false)], say = card();
        const R = [['1 月风向', '西北季风', '东北季风'], ['7 月风向', '东南季风', '西南季风'], ['冬季风成因', '海陆热力性质的差异', '海陆热力性质的差异'], ['夏季风成因', '海陆热力性质的差异', '东南信风随风带北移越过赤道，右偏而成；海陆热力差异使它加强']];
        const box = stage.overlay(h('div.versus', null, h('div.t'), h('div.t', null, '东亚季风'), h('div.t', null, '南亚季风'), R.map((r) => r.map((t, i) => h(i ? 'div' : 'div.t', null, t))).flat())), table = (v) => { box.style.display = v ? '' : 'none'; ctx.shell.app.classList.toggle('on-table', v); }; table(false);
        const put = (sum) => { m.set(sum ? 6 : 0); w(!sum); s(sum); lw.forEach((l) => l.show(!sum)); ls.forEach((l) => l.show(sum)); say.put(sum ? '7 月：从海洋吹向陆地' : '1 月：从陆地吹向海洋', sum ? '东亚是东南季风，南亚是西南季风。温暖湿润，多雨。' : '东亚是西北季风，南亚是东北季风。干燥少雨。', sum ? WARM : COLD); };
        ctx.shell.controls(say, segmented([[0, '1 月'], [1, '7 月']], 0, (v) => put(!!v)), toggle('对照表', false, table)); put(false); return () => { table(false); stage.flatTo = null; };
      },
    },
  ],
};
