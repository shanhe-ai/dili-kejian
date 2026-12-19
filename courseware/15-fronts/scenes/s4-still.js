import { h, button, slider, segmented } from '../../../shared/shell/ui.js';
import { ctx, verdict } from '../common.js';
import { KIND, clamp, mix, smooth, rainAt, land } from '../core.js';
import { put, tags, board, placeTag } from '../parts.js';
import { section, svg, SIGN_T, text, INK, SOFT, frontSym } from '../section.js';
import { wxSvg } from '../wx.js';

let flatFn = null;
const flat = () => (flatFn ? flatFn() : svg(''));
const S = KIND.still;
/** 锋面来回摆动的位置，几个周期叠加，不会机械重复 */
const sway = (t) => 1.05 * Math.sin(t * .55) + .55 * Math.sin(t * 1.31 + 1);

export default {
  title: '准静止锋', question: '冷暖气团势均力敌，锋面来回摆动，连日阴雨', flat,
  steps: [
    {
      title: '冷暖气团势均力敌，\n锋面来回摆动，\n连日阴雨', text: '',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'still', F: -1 }), say = verdict(); tags(m, { push: 'both' }); let t = 0, met = false; flatFn = () => (met ? fig() : svg(section({ kind: 'still', F: 0, cloud: false, rain: false, sym: false, box: [40, 110, 1180, 700] }) + SIGN_T(), '冷暖气团相遇'));
        const start = () => { t = 0; met = false; say.set('冷气团和暖气团相遇，势力差不多。'); m.F = -1; m.to({ cloud: 0, rain: 0, A: .9 }, .4, { key: 'k' }); if (shell.flat) shell.redrawFlat(); stage.tween('wait', 1.6, () => {}, { done: () => { met = true; m.to({ ...S, cloud: 1 }, 2.4, { key: 'k' }); say.set('谁也推不动谁，锋面很少移动，或来回摆动，这样的锋叫<b>准静止锋</b>。暖空气不断沿锋面爬升，所以<b>降水时间长</b>。'); if (shell.flat) shell.redrawFlat(); } }); };
        stage.tick((dt) => { if (met) { t += dt; m.F = -1 + sway(t) * smooth(0, 3, t); } }); shell.controls(say, button('从头播放', start, { kind: 'primary', icon: 'play' })); start(); return () => { flatFn = null; };
      },
    },
    {
      title: '改变两边的势力，\n锋就向弱的一边移动', text: '<p>拖动滑块，让一边强一些。</p>',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'still', F: -.5 }), T = tags(m, { push: 'both' }), box = verdict(); placeTag(m); const wx = board('rain1', '甲地'); let v = 0, t = 0, kind = 'still', rainy = 0;
        const sym = stage.overlay(h('div.symcard'));
        const paint = () => { sym.innerHTML = `<span>天气图符号</span><svg viewBox="0 0 120 200">${symFor(kind)}</svg>`; box.set(kind === 'still' ? '<b>准静止锋</b>：势力相当，锋面在原地附近来回摆动，甲地连日阴雨。' : kind === 'cold' ? '冷气团更强，推动锋面前进，成为<b>冷锋</b>。' : '暖气团更强，推动锋面前进，成为<b>暖锋</b>。'); T.push(kind === 'still' ? 'both' : kind); if (shell.flat) shell.redrawFlat(); };
        // 冷气团始终在左边：暖锋在这里向左移动，雨区在它前进的一侧
        const set = (n) => { if (n === kind) return; kind = n; const k = KIND[n]; m.to({ ...k, side: undefined, A: k.A, P: k.P, cv: n === 'warm' ? -.8 : k.cv }, 1.4); paint(); };
        stage.tick((dt) => {
          t += dt; const a = Math.abs(v), want = a < 1.5 ? 'still' : v > 0 ? 'cold' : 'warm'; set(want);
          if (want === 'still') m.F += (-.5 + sway(t) - m.F) * Math.min(1, dt * .9); else m.F = clamp(m.F + Math.sign(v) * (.25 + a * .16) * dt, -5.2, 5.4);
          const d = m.F, k = KIND[kind], r = rainAt(k, d); rainy = mix(rainy, r, Math.min(1, dt * 2)); wx.put(rainy > .4 ? 'rain2' : rainy > .02 ? 'rain1' : d > k.cl0 - .5 && d < k.cl1 ? 'overcast' : 'sunny');
        });
        flatFn = () => svg(section({ kind, F: kind === 'cold' ? 1.5 : kind === 'warm' ? -1.5 : -.5, box: [40, 110, 1180, 700], place: '甲地', ...(kind === 'warm' ? { kind: 'still', retreat: true, symKind: 'warm' } : {}) }) + SIGN_T(), kind === 'warm' ? '暖气团更强：锋面向冷气团一侧移动' : KIND[kind].name);
        const s = slider({ label: '哪边更强', min: -5, max: 5, step: .5, value: 0, ticks: [0], color: '#ffc846', format: (x) => (Math.abs(x) < 1.5 ? '势均力敌' : x > 0 ? '冷气团强' : '暖气团强'), ends: ['暖气团强', '冷气团强'], onInput: (x) => { v = x; } });
        shell.controls(box, s, button('回到势均力敌', () => { v = 0; s.set(0); m.F = clamp(m.F, -3, 3); }, { kind: 'primary' })); paint(); return () => { flatFn = null; };
      },
    },
    {
      title: '江淮准静止锋\n带来梅雨', text: '<p>初夏，江淮地区（长江中下游一带）阴雨连绵，持续约一个月。</p>',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'still', F: 1.6, chart: 17, view: { fit: 1.3, offY: 0 } }), N = 32, T = tags(m, { push: 'both' }); placeTag(m, '江淮某地'); const box = verdict(); let day = -1, north = false;
        const strip = stage.overlay(h('div.days', null, h('div.days-head', null, h('b', null, '6 月中旬'), h('span', null, '持续约一个月'), h('b', null, '7 月上、中旬')), h('div.days-row', null, Array.from({ length: N }, () => h('i')))));
        const cells = [...strip.querySelectorAll('i')], F = (d) => (d < 3 ? mix(-2.4, .9, smooth(0, 3, d)) : d > 28 ? mix(1.2 + sway(28 * .9) * .9, -2.8, smooth(28, 32, d)) : 1.2 + sway(d * .9) * .9);
        const wxOf = (d) => { const r = rainAt(S, F(d)); return r > .05 ? (r > .26 ? 'rain2' : 'rain1') : F(d) < -.3 ? 'sunny' : 'overcast'; };
        // 最后几天锋面北移：冷气团后退，暖气团推着锋面走，箭头跟着变
        const turn = (v) => { if (v !== north) { north = v; T.push(v ? 'back' : 'both'); m.to({ cv: v ? -.8 : S.cv }, .6, { key: 'cv' }); } };
        const go = (d) => { m.F = F(d); turn(d >= 28); const k = Math.min(N, Math.floor(d)); if (k !== day) { day = k; cells.forEach((c, i) => { c.innerHTML = i < k ? wxSvg(wxOf(i + .5)) : ''; }); box.set(d < 3 ? '冷暖气团在江淮地区相遇。' : d < 28 ? '<b>江淮准静止锋</b>在这里来回摆动，阴雨连绵。正是梅子成熟的时候，所以叫<b>梅雨</b>。' : '暖气团更强，锋面北移，雨带离开，<b>梅雨结束</b>，天气转为晴热。'); if (shell.flat) shell.redrawFlat(); } };
        const play = () => stage.tween('days', 20, (t) => go(t < .775 ? t / .775 * 28 : mix(28, N, (t - .775) / .225)), { easing: (t) => t }); shell.controls(box, button('从头播放', play, { kind: 'primary', icon: 'play' }), h('p.tip', null, '每年开始和结束的时间、持续的天数都不一样。')); play(); flatFn = () => fig('江淮准静止锋与梅雨', m.F, '江淮某地', north); return () => { flatFn = null; };
      },
    },
    {
      title: '昆明准静止锋：\n冬天昆明多晴，\n贵阳多阴雨', text: '<p>两地都在云贵高原上：左边是地势较高的昆明，右边是地势较低的贵阳。</p>',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'warm', F: 4.4 }), say = verdict(); m.homes.forEach((x) => { x.visible = false; }); m.coldD = 5.4; let here = false, t = 0;
        const T = tags(m, { push: null }), wx = [['sunny', '昆明', 'l'], ['rain1', '贵阳', 'r']].map(([w, n, c]) => { const b = board(w, n); b.classList.add('small', c); return b; }); flatFn = () => kunming(here);
        for (const [n, x] of [['昆明', -4.1], ['贵阳', 2.0]]) stage.label({ text: n, cls: 'pinp', place: true, at: (v) => m.at(x, 1.15 * land(x) + .1, .9, v) });
        const start = () => {
          here = false; t = 0; T.surf.want = T.line.want = false; wx.forEach((w) => { w.style.opacity = 0; }); stage.tween('arrive', 0, () => {}); m.to({ ...S, side: undefined, F: 4.4, A: .34, plat: 1.15, cl0: .1, cl1: 6.2, th0: .62, th1: .42, r0: .4, r1: 5.6, rain: 0, cloud: 0, cv: .5 }, 0); say.set('冬天，冷空气从右边（东北方向）南下，被越来越高的地势阻挡。'); if (shell.flat) shell.redrawFlat();
          m.to({ F: -1.0 }, 6, { key: 'arrive', done: () => { here = true; wx.forEach((w) => { w.style.opacity = 1; }); say.set('冷空气被高原阻挡，锋面停在两地之间，叫<b>昆明准静止锋</b>。贵阳在冷气团一侧，多阴雨；昆明在暖气团一侧，多晴天。'); if (shell.flat) shell.redrawFlat(); } }); m.to({ cloud: .9, rain: .20 }, 6, { key: 'k' }); stage.tween('tags', 2, () => {}, { done: () => { T.surf.want = T.line.want = true; } });
        };
        stage.tick((dt) => { if (here) { t += dt; m.F = -1.0 + .35 * Math.sin(t * .6); } }); shell.controls(say, button('从头播放', start, { kind: 'primary', icon: 'play' })); start(); return () => { flatFn = null; };
      },
    },
    {
      title: '三种锋放在一起看', text: '',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'cold', F: 0 }), T = tags(m, { push: 'cold', surf: false }), tb = h('div.facts'); let k = 'cold', t = 0; flatFn = () => svg(section({ kind: k, F: 0, box: [40, 110, 1180, 700] }) + SIGN_T(), KIND[k].name);
        const go = (n) => { k = n; t = 0; m.side = KIND[n].side; m.to({ ...KIND[n] }, .8); T.push(n === 'still' ? 'both' : n); tb.innerHTML = FACT[n].map((x, i) => `<div><span>${HEAD[i]}</span><b>${x}</b></div>`).join(''); if (shell.flat) shell.redrawFlat(); };
        stage.tick((dt) => { t += dt; m.F = k === 'still' ? sway(t) * .8 : ((t * .55 + 2.5) % 6.5) - 2.5; }); const sg = segmented([['cold', '冷锋'], ['warm', '暖锋'], ['still', '准静止锋']], k, go); shell.controls(tb, sg); go(k); return () => { flatFn = null; };
      },
    },
  ],
};
const HEAD = ['移动', '锋面', '雨区', '降水', '对天气<br>的影响', '例子'], FACT = {
  cold: ['冷气团推着走', '坡度较大', '多在锋后，较窄', '强度较大，时间较短', '过境后降温，气压升高，转晴', '寒潮，北方夏季暴雨'],
  warm: ['暖气团推着走', '坡度较小', '在锋前，较宽', '强度较小，多连续性降水', '过境后升温，气压降低，转晴', '一场春雨一场暖'],
  still: ['很少移动，来回摆动', '坡度较小', '范围宽', '强度较小，持续时间长', '长时间停留，阴雨连绵', '江淮梅雨，冬季贵阳阴雨'],
};
// 冷气团在左：冷锋向右、暖锋向左
const symFor = (k) => frontSym([[60, 194], [60, 6]], k, k === 'warm' ? 1 : -1, { gap: 47, size: 15, w: 7 });
const fig = (t = '准静止锋', F = -.2, place = '', retreat = false) => svg(section({ kind: 'still', F, place, retreat, box: [40, 110, 1180, 700] }) + SIGN_T(), t);
const kunming = (ans) => svg(section({ kind: ans ? 'kun' : 'kun0', F: ans ? -1 : 4.6, plat: 1.15, sym: false, cloud: ans, rain: ans, box: [40, 110, 1180, 660] }) + text(230, 744 - 144 * 1.15 * land(-4.1) + 26, '昆明', { size: 38, w: 700, halo: true }) + text(827, 744 - 144 * 1.15 * land(2) + 26, '贵阳', { size: 38, w: 700, halo: true, c: INK }) + (ans ? text(230, 836, '暖气团控制：多晴天', { size: 34, w: 700, c: '#b23a15' }) + text(930, 836, '冷气团控制：多阴雨', { size: 34, w: 700, c: '#1f78c1' }) : '') + text(1230, 886, '示意图，未按真实比例', { size: 28, c: SOFT, anchor: 'end' }), ans ? '昆明准静止锋' : '云贵高原的剖面');
