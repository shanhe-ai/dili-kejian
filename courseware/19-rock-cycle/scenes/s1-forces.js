// 内力和外力：内力让地表高低不平，外力削高填低；两种力同时起作用
import { begin, ctx, tag, force, say, h, INNER, OUTER, photos, clamp } from '../common.js';
import { button, player, segmented, slider, toggle, grid } from '../../../shared/shell/ui.js';
import { evo } from '../evo.js';
import { BOX } from '../sim.js';
import lava from '../assets/lava.jpg';

const VIEW1 = { lat: 22, lon: -74, roll: 0, fit: 1.14, offX: 0, offY: 1 }, FLAT1 = { fit: 1.22, offY: -5 };
const { x: X, z: Z } = BOX;
/** 正面的地面线 */
const profile = (land) => { const a = []; for (let i = 0; i <= 90; i++) { const x = -X + 2 * X * i / 90; a.push(x, land.height(x, Z) + .004, Z + .012); } return a; };
const top = (land, x0, x1) => { let b = -9, bx = x0; for (let x = x0; x <= x1; x += .03) { const v = land.height(x, Z); if (v > b) { b = v; bx = x; } } return [bx, b, Z]; };
/** 起伏曲线：横轴时间，纵轴最高处的高度 */
function curve() {
  const N = 420, data = []; const el = h('div.curve', { html: '<svg viewBox="0 0 520 170" preserveAspectRatio="none"><path d="M44 8V140H512" fill="none" stroke="#6f86ab" stroke-width="3"/><path class="c" fill="none" stroke="#ffd35c" stroke-width="6" stroke-linejoin="round"/><circle r="8" fill="#fff"/><text x="30" y="74" font-size="26" fill="#b7c6e0" text-anchor="middle" transform="rotate(-90 30 74)">山的高度</text><text x="508" y="166" font-size="26" fill="#b7c6e0" text-anchor="end">时间 →</text></svg>' }), p = el.querySelector('.c'), c = el.querySelector('circle');
  el.clear = () => { data.length = 0; p.setAttribute('d', ''); };
  el.push = (v) => { data.push(v); if (data.length > N) data.shift(); let d = ''; const y = (q) => 138 - clamp(q / .76) * 126; for (let i = 0; i < data.length; i += 3) d += `${d ? 'L' : 'M'}${(46 + i / N * 460).toFixed(1)} ${y(data[i]).toFixed(1)}`; p.setAttribute('d', d); c.setAttribute('cx', 46 + (data.length - 1) / N * 460); c.setAttribute('cy', y(v)); };
  el.push(0); el.clear(); return el;
}
const pct = (v) => (v < .02 ? '没有' : v < .4 ? '弱' : v < .75 ? '中' : '强');

export default {
  title: '内力和外力', question: '两种力一起塑造地表：一种让地面高低不平，一种把它削平',
  steps: [
    { title: '内力作用：\n地表变得高低不平', text: '<p>能量来自<b>地球内部</b>，主要是热能。一处抬升成山，一处沉降成盆地。</p>', enter() {
      begin(VIEW1, { flat: FLAT1 }); const out = say('地面开始抬升和沉降');
      const e = evo({ inner: 1, max: 150, on: (l) => { const r = l.range(); out.say(r.hi < .12 ? '起初：地面平坦' : `抬升的地方成山，沉降的地方成盆地，<b>起伏越来越大</b>`); sync(); }, onEnd: () => bt.put(false) });
      const up = force('抬升', () => { const p = top(e.land, -.7, -.1); return [p[0], p[1] + .13, Z]; }, 'up', INNER), dn = force('沉降', () => [.98, e.land.height(.98, Z) - .17, Z], 'down', INNER); function sync() { up.sync(); dn.sync(); }
      const bt = player('内力作用', true, (v) => { if (v && e.n >= e.max) e.restart(); e.run = v; });
      ctx.shell.controls(slider({ label: '内力强度', min: 0, max: 1, step: .05, value: 1, format: pct, ends: ['没有', '强'], onInput: (v) => { e.inner = v; } }), grid(2, bt, button('重来', () => { e.restart(); e.run = true; bt.put(true); }, { icon: 'reset' })), out);
    } },
    { title: '内力作用的\n三种表现', text: '', enter() {
      begin(VIEW1, { flat: FLAT1 }); const { shell, block, stage } = ctx, out = h('div'); let alive = [], pic = null;
      const kill = () => { alive.forEach((a) => a.remove()); alive = []; if (pic) { pic.remove(); pic = null; } bp.put(false); }, keep = (a) => { alive.push(a); return a; };
      const txt = (a, b) => { out.innerHTML = `<div class="steps"><div class="on" style="--c:${INNER}">${a}</div><div class="on">${b}</div></div>`; };
      const land = evo({ inner: 1, max: 130 }); land.run = false; let mode = null; // 地壳运动用会演化的地面
      const bp = toggle('看熔岩流的照片', false, (v) => { if (pic) { pic.remove(); pic = null; } if (v) pic = photos([{ url: lava, name: '流到公路上的熔岩', text: '冷却凝固以后成为新的地面', by: 'USGS（公有领域）' }]); });
      const show = (m) => {
        kill(); mode = m; bp.style.display = m === 1 ? '' : 'none'; block.hi(null, 0); land.run = false; stage.tween('block', 0, () => {});
        if (m === 0) { land.restart(); land.run = true; keep(force('', [-1.12, -.2, Z], 'right', INNER, { size: 1.2 })); keep(force('', [.32, -.2, Z], 'left', INNER, { size: 1.2 })); keep(tag('岩层弯曲、抬升', () => [-.42, land.land.height(-.42, Z) + .1, Z], { color: INNER })); keep(tag('沉降', () => [.98, -.42, Z], { color: INNER })); txt('<b>地壳运动</b>：岩石圈受力，发生变位、变形。', '塑造地表形态的<b>主要方式</b>。大多很缓慢，地震时很快。'); }
        if (m === 1) { block.world({ vol: .02, hot: 1, pipe: 1 }); block.to({ vol: 1, lava: 1 }, 5); keep(tag('岩浆喷出地表', [-.92, .52, Z], { color: '#ff6a3a' })); keep(tag('岩浆侵入岩石圈', [-.2, -.14, Z], { color: '#dc8f9d' })); txt('<b>岩浆活动</b>：岩浆上升，侵入岩石圈或喷出地表。', '岩浆<b>喷出地表</b>，才直接影响地表形态。'); }
        if (m === 2) { block.world(); block.hi(3, .8); keep(tag('变质作用发生在这里', [.28, -.5, Z], { color: '#7fa6d6' })); txt('<b>变质作用</b>：岩石受温度、压力等的影响，成分、结构发生改变。', '发生在地壳深处，<b>不能直接塑造地表形态</b>。'); }
        shell.labelLayer.classList.toggle('ink', shell.flat);
      };
      shell.controls(segmented([[0, '地壳运动'], [1, '岩浆活动'], [2, '变质作用']], 0, show), out, bp); show(0);
    } },
    { title: '外力作用：\n削高填低，趋于平缓', text: '<p>能量来自<b>地球外部</b>，主要是太阳辐射能。流水、风、冰川、海浪都在改变地表。</p>', enter() {
      begin(VIEW1, { flat: FLAT1 }); const { stage } = ctx, out = say('先由内力造出一座山'); let line = null, up, dn;
      const e = evo({ outer: .5, max: 330, mountainFirst: true, onEnd: () => bt.put(false),
        onReady: (l) => { const p = profile(l); line = stage.worldLine(p, { color: '#ffffff', width: 5, dashed: true, order: 12 }); old = [-.42, l.height(-.42, Z), Z]; const mark = [-.82, l.height(-.82, Z) + .07, Z]; tag('原来的地面', mark, { color: '#fff' }); up = force('侵蚀', () => [-.42, (e.land.height(-.42, Z) + old[1]) / 2 + .02, Z], 'down', OUTER, { on: () => e.n > 25 }); dn = force('堆积', () => [.86, Math.max(0, e.land.height(.86, Z)) + .14, Z], 'down', '#f0d27a', { on: () => e.n > 25 }); tint(); },
        on: (l) => { const r = l.range(); out.say(e.building ? '先由内力造出一座山' : r.hi > .42 ? '高处被<b>侵蚀</b>，碎屑被带走' : r.hi > .2 ? '泥沙在低处<b>堆积</b>，盆地被填浅' : '高处低了，低处高了，<b>地面趋于平缓</b>'); if (up) { up.sync(); dn.sync(); } } });
      let old = [-.42, .7, Z]; const tint = () => { if (line) line.obj.material.color.copy(stage.color(ctx.shell.flat ? '#1c2b40' : '#ffffff')); }; ctx.onLook = tint;
      const bt = player('外力作用', true, (v) => { if (v && e.n >= e.max) e.restart(); e.run = v; });
      ctx.shell.controls(slider({ label: '外力强度', min: 0, max: 1, step: .05, value: 1, format: pct, ends: ['没有', '强'], onInput: (v) => { e.outer = v * .5; } }), grid(2, bt, button('重来', () => { e.restart(); e.run = true; bt.put(true); }, { icon: 'reset' })), out);
    } },
    { title: '地表形态是两种力\n共同作用的结果', text: '', enter() {
      begin({ ...VIEW1, offY: -3 }, { flat: FLAT1 }); const c = ctx.stage.overlay(curve()), out = say('内力强、外力弱：山在长高'); const past = [];
      const e = evo({ inner: 1, outer: .4, on: (l) => { const v = l.range().hi; c.push(v); past.push(v); if (past.length > 26) past.shift(); if (past.length < 12) return; const d = v - past[0];
        out.say(d > .012 ? '内力占上风：<b>山在长高</b>' : d < -.012 ? '外力占上风：<b>山在变矮</b>' : v < .16 ? '地面已经<b>接近平缓</b>' : '抬升和侵蚀大致相抵：<b>山的高度稳定</b>'); if (up) { up.sync(); dn.sync(); } } });
      const up = force('内力', () => [-.42, -.30, Z], 'up', INNER, { on: () => e.inner > .02 }), dn = force('外力', () => { const p = top(e.land, -.8, 0); return [p[0], p[1] + .16, Z]; }, 'down', OUTER, { on: () => e.outer > .02 });
      const a = slider({ label: '内力', min: 0, max: 1, step: .05, value: 1, format: pct, onInput: (v) => set(v, e.outer) }), b = slider({ label: '外力', min: 0, max: 1, step: .05, value: .4, format: pct, onInput: (v) => set(e.inner, v) });
      const set = (i, o) => { e.inner = i; e.outer = o; up.sync(); dn.sync(); e.sync(); }, go = (i, o) => { if (i !== undefined) { a.set(i); b.set(o); set(i, o); } e.run = true; bt.put(true); };
      const bt = player('播放', true, (v) => { e.run = v; });
      ctx.shell.controls(a, b, grid(2, button('只有内力', () => go(1, 0)), button('只有外力', () => go(0, 1)), bt, button('重来', () => { past.length = 0; c.clear(); e.restart(); go(); }, { icon: 'reset' })), out);
    } },
  ],
};
