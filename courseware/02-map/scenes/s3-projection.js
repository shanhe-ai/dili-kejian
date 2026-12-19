import { h, button, segmented, slider, readout } from '../../../shared/shell/ui.js';
import { ctx, after, playback, lerp, clamp } from '../common.js';
import { createPeel } from '../peel.js';
import earthUrl from '../../../shared/assets/earth_day_july.jpg';

let P = null; const BALL = { a: 1, b: 1, c: 0, d: 0, el: 14, yaw: 70 }, FLOWER = { a: 0, b: 1, c: 0, d: 0, el: 26 }, STRIP = { a: 0, b: 0, c: 0, d: 0 }, RECT = { a: 0, b: 0, c: 1, d: 0 }, OVAL = { a: 0, b: 0, c: 1, d: 1 };
const LATS = [0, 30, -30, 60, -60]; let back = BALL;
const go = (o, sec, done) => { back = o; if (!ctx.shell.flat) P.to(o, sec, done); };
function dots() { for (const la of LATS) for (let k = 0; k < 12; k += 2) P.disc(la, -165 + k * 30 + 30, 7); }
/** 剥开 → 摊平 → 拉长，一个滑块走完：0–1 剥开，1–2 摊平，2–3 拉成长方形 */
function along(t) { const s = clamp(t, 0, 3), a = 1 - Math.min(1, s), b = 1 - clamp(s - 1, 0, 1), c = clamp(s - 2, 0, 1); return { a, b, c, d: 0, el: lerp(14, 26, 1 - a) }; }

export default {
  title: '地图投影', card: '地图投影', question: '球面摊不平，画成平面图就会变形。',
  prepare() { P = createPeel(ctx.shell, earthUrl); ctx.shell.on('reset', () => P.to(ctx.shell.flat ? RECT : back, .9)); return P.load(); },
  enter() { P.show(true); P.set({ ...BALL }); back = BALL; }, leave() { P.show(false); },
  flat: true,
  onFlat(v) { P.onFlat = v; P.to(v ? RECT : back, 1.8); },
  steps: [
    {
      title: '球面摊不平，\n硬摊就会裂开', text: '<p>把地球仪的表面像橘子皮一样剥下来，再压平，就裂成一瓣一瓣，难以拼合。</p>',
      enter() {
        const seg = segmented([['a', '地球仪'], ['b', '剥开'], ['c', '摊平']], 'a', (v) => { stop(); go({ a: BALL, b: FLOWER, c: STRIP }[v], 2.2); }); let stop = () => {};
        const run = () => { stop(); seg.put('a'); go(BALL, 1.2); const a = after(2.2, () => { seg.put('b'); go(FLOWER, 2.6); stop = after(3.2, () => { seg.put('c'); go(STRIP, 2.8); }); }); stop = a; }; run(); ctx.shell.controls(seg, button('再剥一次', run, { kind: 'primary', icon: 'play' }));
      },
    },
    {
      title: '把每一瓣拉宽，\n裂口就补上了', text: '<p>要得到一张完整的图，就得把每一瓣拉宽，让它们连起来。</p><p>拖动滑块，从地球仪一直拉到平面图。</p>',
      enter() {
        go(STRIP, 1.4); const names = ['地球仪', '剥开', '摊平', '拉宽'], set = (v) => { const o = along(v); back = { ...back, ...o }; if (!ctx.shell.flat) P.set(o); }, s = slider({ label: '变化过程', min: 0, max: 3, step: .01, value: 2, format: (v) => names[Math.round(v)], ticks: [1, 2], onInput: (v) => { pb.seek(v / 3); set(v); } });
        const pb = playback('从头播放', 9, (t) => { s.set(t * 3); set(t * 3); }, { auto: 2.2, from: 2 / 3 }); ctx.shell.controls(s, h('div.four', null, names.map((t) => h('span', null, t))), pb);
      },
    },
    {
      title: '越靠近两极，\n拉得越宽', text: '<p>地球仪上的红圆圈都一样大。到了平面图上，赤道附近的没有变，高纬度的被拉宽了。</p><p>60° 纬线的长度是赤道的一半，图上却画得一样长。</p>',
      enter() {
        dots(); const tags = [P.label('拉宽到 2 倍', 63, -15, 'tag up'), P.label('没有拉宽', 5, -15, 'tag up', '#2f9e68')]; let on = null; P.onDraw = () => { const v = P.S.c > .97 && P.S.b < .03; if (v !== on) { on = v; tags.forEach((t) => t.show(v)); } };
        let stop = () => {}; const seg = segmented([['a', '地球仪'], ['b', '摊平'], ['c', '拉宽']], 'a', (v) => { stop(); go({ a: BALL, b: STRIP, c: RECT }[v], 2.2); }), run = () => { stop(); seg.put('a'); go(BALL, 1.6); stop = after(2.4, () => { seg.put('b'); go(STRIP, 2.4); stop = after(2.8, () => { seg.put('c'); go(RECT, 2.4); }); }); };
        run(); ctx.shell.controls(seg, button('再看一遍', run, { kind: 'primary', icon: 'play' }));
      },
    },
    {
      title: '拖动红圆圈，\n看它怎样变形', text: '<p>这个圆圈在地球仪上的大小始终不变。把它从赤道拖到高纬度地区。</p>',
      enter() {
        go(RECT, 1.4); const D = P.disc(0, 0, 8, '#ff5a4f', .72), L = P.label('', 0, 0, 'tag up'), A = readout('圆心的纬度', ''), B = readout('东西方向被拉宽到', '', { color: '#ff8a80', unit: '倍' });
        const put = (la, lo) => { la = clamp(la, -78, 78); lo = clamp(lo, -170, 170); D.move(la, lo); L.move(la + 8, lo); const k = 1 / Math.cos(la * Math.PI / 180); A.set(Math.abs(la) < .5 ? '赤道' : `${Math.abs(Math.round(la))}°${la > 0 ? 'N' : 'S'}`); B.set(k.toFixed(1)); L.set(`${k.toFixed(1)} 倍`); };
        const pb = playback('从赤道移到高纬度', 7, (t) => put(75 * t, 20), { auto: 1.8 }); put(0, 20); P.onPoint = (la, lo) => { if (P.busy) return; pb.seek(0); put(la, lo); }; ctx.shell.controls(A, B, pb);
      },
    },
    {
      title: '换一种投影，\n变形就不一样', text: '<p>把地球表面画到平面上的方法，叫<b>地图投影</b>。每一种都有变形，只是变形的地方和样子不同。</p>',
      enter() {
        dots(); go(RECT, 1.2); const say = h('p.tip.big'), T = { r: '经线、纬线都是直线。高纬度地区被拉宽了。', o: '圆圈的面积都一样大，但两边的形状被压斜了。', s: '裂开的图变形小，但陆地和海洋都被切断了。' }; say.textContent = T.r;
        ctx.shell.controls(segmented([['r', '长方形'], ['o', '椭圆形'], ['s', '裂开的']], 'r', (v) => { say.textContent = T[v]; go({ r: RECT, o: OVAL, s: STRIP }[v], 1.8); }), say);
      },
    },
  ],
};
