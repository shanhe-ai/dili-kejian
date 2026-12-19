import { h, button, slider, grid } from '../../../shared/shell/ui.js';
import { ctx, C, P, note, reflat, verdict, playback } from '../common.js';
import { world, view } from '../world.js';
import { arrow } from '../flow.js';
import { budget, clamp } from '../calc.js';
import { svg, text, line, fat, sunSvg, cloudSvg, sign } from '../flat.js';

const K = .0021, TOP = 1.16; // 每 1 份能量画多宽；大气上界的高度
/** “射向宇宙空间”从地面辐射里分出来：先斜着离开，再竖直向上 */
const BRANCH = [[.40, .22], [.30, .31], [.20, .41], [.13, .50], [.095, .59], [.08, .70], [.08, 1.60]];
/** 地面辐射画的是地面放出的总量，不随云量变；被大气吸收多少，看分出去的那一支。
 * 每一支箭头：起止、能量、颜色、名字。立体图和平面图都用它 */
const flows = (c) => { const b = budget(c); return {
  sun: { pts: [[-1.44, 1.70], [-1.05, 1.04]], v: b.sun, c: 'sun', name: '太阳辐射', at: [-1.14, 1.34], side: 'r' },
  refl: { pts: [[-.94, 1.02], [-.40, 1.66]], v: b.refl, c: 'sun', name: '反射和散射', at: [-.50, 1.45], side: 'r' },
  air: { pts: [[-.90, .86], [-.36, .86]], v: b.air, c: 'sun', name: '大气吸收', at: [-.62, .735], side: '' },
  ground: { pts: [[-1.0, .95], [-.52, .05]], v: b.ground, c: 'sun', name: '到达地面', at: [-.80, .40], side: 'l' },
  window: { pts: BRANCH, v: b.window, c: 'ground', name: '射向宇宙空间', at: [.10, 1.30], side: 'r' },
  up: { pts: [[.44, .04], [.44, .84]], v: b.up, c: 'ground', name: '地面辐射', at: [.44, .42], side: '' },
  back: { pts: [[.94, .84], [.94, .05]], v: b.back, c: 'air', name: '大气逆辐射', at: [.94, .50], side: '' },
  space: { pts: [[1.32, .94], [1.32, 1.64]], v: b.space, c: 'air', name: '大气辐射', at: [1.32, 1.36], side: '' },
}; };
const GROUPS = { sun: ['sun', 'refl', 'air', 'ground'], up: ['up', 'window'], back: ['back', 'space'] };
/** 点箭头时显示的讲解 */
const INFO = {
  sun: '太阳辐射：波长较短的短波辐射，是大气和地面热量的根本来源。', refl: '反射和散射：大气、云和地面把一部分太阳辐射送回宇宙空间。', air: '大气吸收：臭氧、水汽、二氧化碳等直接吸收一小部分太阳辐射。', ground: '到达地面：地面吸收太阳辐射，温度升高。',
  up: '地面辐射：长波辐射，大部分被大气吸收，是近地面大气主要的、直接的热源。', window: '射向宇宙空间：地面辐射中，只有一小部分穿过大气散失。', space: '大气辐射：大气放出的长波辐射，有一部分射向宇宙空间。', back: '大气逆辐射：射回地面，补偿地面损失的热量，起保温作用。',
};
const S = { cloud: .3, on: [], pick: '' };

function stageOf({ on = [], cloud = .3, warm = 0 } = {}) {
  const { stage } = ctx; Object.assign(S, { cloud, on: [...on], pick: '' }); const w = world('plain', { space: 1, cloud, airTop: TOP, alt: .84 }); w.sun(.065, .07); view({ lat: 8, lon: -84, fit: 1.13, offY: 3, target: [0, .62, 0], range: 26 }); note();
  const A = {}, L = {}, F = flows(cloud); for (const k in F) { const q = F[k]; A[k] = arrow({ pts: q.pts.map(([x, y]) => [x, y, .34]), w: q.v * K, color: C[q.c] }); L[k] = stage.label({ text: q.name, cls: 'tag sm ' + q.side, color: q.c === 'sun' ? '#ffe9ad' : q.c === 'ground' ? '#ffd2bf' : '#eadcff', textColor: C.dark, place: true, shown: false, at: (v) => v.set(q.at[0], q.at[1], .36) }); }
  stage.worldLine([-1.55, TOP, .56, 1.55, TOP, .56], { color: '#9fd0ff', width: 3, dashed: true, dash: [.05, .035] }); stage.label({ text: '大气上界', cls: 'plain', color: '#bfe0ff', place: true, at: (v) => v.set(-1.22, TOP - .075, .56) });
  const o = { w, A, L };
  o.put = (c) => { S.cloud = c; w.cloud(c); const G = flows(c); for (const k in G) A[k].set({ w: G[k].v * K }); if (L.window && S.on.includes('window')) L.window.show(G.window.v > 1.5); reflat(); };
  o.add = (g, dur = 1.1, quiet) => { GROUPS[g].forEach((k, i) => { if (!S.on.includes(k)) S.on.push(k); const late = k === 'sun' ? 0 : g === 'sun' ? dur * .8 : k === 'space' ? .3 : k === 'window' ? dur * .4 : 0; if (quiet) A[k].show(1, 0); else A[k].grow(dur, late); if (L[k]) stage.tween(null, quiet ? 0 : late + dur * .7, () => {}, { done: () => L[k].show(true) }); void i; }); reflat(); if (g === 'sun') w.warm(.34, quiet ? 0 : 2.4); };
  for (const k in A) A[k].show(0, 0); on.slice().forEach((k) => { A[k].show(1, 0); if (L[k]) L[k].show(true); }); if (warm) w.warm(warm); return o;
}
const keys = (...g) => g.flatMap((k) => GROUPS[k]);
const cloudSlider = (o, v = .3) => slider({ label: '云量', min: 0, max: 1, step: .01, value: v, marks: [[0, '晴'], [.5, '多云'], [1, '阴']], format: (x) => `${Math.round(x * 100)}%`, onInput: (x) => { o.put(x); if (o.say) o.say(x); } });

function diagram() {
  const X = (x) => 630 + x * 392, Y = (y) => 806 - y * 440, F = flows(S.cloud); let s = `<rect x="30" y="${Y(TOP)}" width="1200" height="${806 - Y(TOP)}" fill="#e3f0fa"/>` + line(30, Y(TOP), 1230, Y(TOP), '#4f6f94', 3, '14 9') + text(X(.92), Y(TOP) - 24, '大气上界', { size: 30, c: P.soft }) + `<rect x="30" y="806" width="1200" height="46" fill="#dcbf93"/>` + line(30, 806, 1230, 806, P.ink, 4) + text(X(1.4), 829, '地面', { size: 30, w: 700 });
  for (const [i, x] of [-.36, .40, 1.18, -1.36, .02].entries()) if (S.cloud > .06 + i * .2) s += cloudSvg(X(x), Y(.95), 1, .95);
  s += sunSvg(64, 62, 30); const T = [];
  for (const k of S.on) { const q = F[k]; s += fat(q.pts.map(([x, y]) => [X(x), Y(y)]), q.v * K * 392, P[q.c], { op: !S.pick || S.pick === k ? 1 : .2 }); if (q.v < 1.5) continue; const side = q.side, x = X(q.at[0]) + (side === 'r' ? 20 : side === 'l' ? -20 : 0), y = Y(q.at[1]); T.push(text(x, y, q.name, { size: 34, w: 700, halo: true, anchor: side === 'r' ? 'start' : side === 'l' ? 'end' : 'middle' })); }
  return svg(s + T.join('') + sign());
}

let cur;
export default {
  title: '大气的受热过程', question: '太阳晒热地面，地面再把空气烤热', flat: diagram,
  steps: [
    {
      title: '第一步：\n太阳晒热地面', text: '<p>太阳辐射穿过大气时，一部分被<b>反射、散射</b>，一小部分被大气<b>吸收</b>，其余到达地面。这叫大气对太阳辐射的<b>削弱作用</b>。</p><p>地面吸收后升温。</p>',
      enter() { cur = stageOf(); cur.add('sun'); const go = button('再放一遍', () => { for (const k of GROUPS.sun) { cur.A[k].show(0, 0); if (cur.L[k]) cur.L[k].show(false); } cur.w.warm(0); cur.add('sun'); }, { kind: 'primary', icon: 'play' }); ctx.shell.controls(h('p.tip', { html: '全球平均，到达大气上界的太阳辐射中，大气只吸收约 23%，地面吸收约 48%。' }), go); },
    },
    {
      title: '第二步：\n地面烤热大气', text: '<p>地面升温后，向外放出<b>地面辐射</b>。它是波长较长的长波辐射。</p><p>大气中的水汽、二氧化碳善于吸收长波辐射，大气因此升温。</p><p>所以，地面辐射是近地面大气主要的、直接的热源。</p>',
      enter() { cur = stageOf({ on: keys('sun'), warm: .34 }); for (const k of GROUPS.sun) cur.A[k].show(.42, .8); cur.add('up', 1.6); },
    },
    {
      title: '第三步：\n大气还热给地面', text: '<p>大气升温后也放出长波辐射，叫<b>大气辐射</b>。</p><p>一小部分射向宇宙空间，大部分射回地面。射回地面的方向与地面辐射相反，叫<b>大气逆辐射</b>。</p><p>它补偿了地面损失的一部分热量，使地面不至于太冷。</p>',
      enter() { cur = stageOf({ on: keys('sun', 'up'), warm: .34 }); for (const k of keys('sun')) cur.A[k].show(.42, .8); cur.add('back', 1.6); },
    },
    {
      title: '云量变了，\n箭头粗细跟着变', text: '<p>箭头越粗，能量越多。</p><p>云越多，地面辐射被大气吸收得越多，直接射向宇宙空间的越少。</p>',
      enter() {
        cur = stageOf({ on: keys('sun', 'up', 'back'), warm: .3 }); const v = verdict(); cur.say = (c) => v.say(c < .2 ? '天空晴朗：到达地面的太阳辐射多，大气逆辐射较弱。' : c < .7 ? '云增多：被反射的太阳辐射变多，大气逆辐射变强。' : '阴天：到达地面的太阳辐射少，大气逆辐射很强。'); cur.say(.3);
        const s = cloudSlider(cur), go = playback({ label: '从晴到阴', sec: 6, draw: (t) => { cur.put(t); s.set(t); cur.say(t); } }); s.addEventListener('pointerdown', () => go.stop());
        ctx.shell.controls(v, s, go.el); return ctx.shell.on('reset', () => { go.seek(.3); });
      },
    },
    {
      title: '点一支箭头，\n看它表示什么', text: '',
      enter() {
        cur = stageOf({ on: keys('sun', 'up', 'back'), warm: .3 }); const { stage, shell } = ctx, v = verdict(), F = flows(.3), B = {};
        const pick = (k) => { S.pick = k; for (const i in cur.A) cur.A[i].show(!k || i === k ? 1 : .22, .3); for (const i in B) B[i].classList.toggle('on', i === k); v.say(k ? INFO[k] : '点画面上的箭头，或者点下面的名字。再点一次，恢复全部箭头。'); reflat(); };
        const tap = (k) => pick(S.pick === k ? '' : k); for (const k of ['sun', 'refl', 'air', 'ground', 'up', 'window', 'space', 'back']) B[k] = button(F[k].name, () => tap(k), { cls: 'name' });
        // 点画面：取离手指最近的一支箭头
        stage.onTap((ll, x, y) => { const at = ([a, b]) => stage.project(new stage.THREE.Vector3(a, b, .34)); let best = 5 * stage.size.rem, hit = ''; for (const k in F) { const Q = F[k].pts.map(at), len = Math.hypot(Q[Q.length - 1].x - Q[0].x, Q[Q.length - 1].y - Q[0].y); for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], ux = b.x - a.x, uy = b.y - a.y, t = clamp(((x - a.x) * ux + (y - a.y) * uy) / (ux * ux + uy * uy)), d = Math.hypot(x - a.x - ux * t, y - a.y - uy * t) - F[k].v * K * .3 * len; if (d < best) { best = d; hit = k; } } } if (hit) tap(hit); });
        shell.controls(v, grid(2, Object.values(B))); pick(''); return () => { S.pick = ''; };
      },
    },
  ],
};
