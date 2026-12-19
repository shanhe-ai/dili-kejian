import { h, button, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { svg, text, arrow, line, INK, BLUE, RED, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, note, tag, rig, inset, clamp, lerp, SIGN } from '../common.js';
import { backdrop } from '../solid.js';
import { channel, crestAt, halfOf, SZ, VM, HM } from '../squeeze.js';
import { SQ, reach, scour, depth } from '../calc.js';

const F = SZ.z + .010, YEL = '#ffe08a', num = (v) => Math.round(v).toLocaleString('en-US').replace(/,/g, ' ');
/** 河段 + 读数。b：河底宽（米） */
function river({ b = SQ.max, read = true, live = true, top = .24 } = {}) {
  const { stage } = ctx; stage.base(); backdrop(); rig({ wide: 1.75, latMin: 4, latMax: 60 }); if (read) inset({ bottom: 10.8 + 19 }); stage.home({ lat: 17, lon: -90, fit: 1.0, offX: .5, offY: 0 }, 1); stage.rig.target.set(0, -.06, 0);
  const m = channel({ top }), o = { m, b, bed: 0, rate: .55, live, top }; note(`${SIGN}，数字是示意的近似值`).classList.toggle('above-eq', read);
  const eq = h('div.eq', null, ...[['流量（不变）', '立方米/秒', '#8fd0ff'], ['过水横截面面积', '平方米', YEL], ['流速', '米/秒', '#ff9d7a']].flatMap(([k, u, c], i) => [i ? h('i', null, i === 1 ? '＝' : '×') : null, h('div', { style: { '--c': c } }, h('span', null, k), h('b'), h('small', null, u))]).filter(Boolean)); if (read) stage.overlay(eq); const cell = eq.querySelectorAll('b');
  const rim = stage.worldLine([0, 0, F, 0, .01, F], { color: YEL, width: 7, order: 9 }), wide = stage.worldLine([0, 0, F, .01, 0, F], { color: '#ffffff', width: 5, order: 9 });
  o.wTag = tag('', () => [0, o.yw + .085, F], { cls: 'plain' }); o.aTag = tag('过水横截面', () => [0, (o.yw + o.yb) / 2, F], { cls: 'area', color: YEL });
  o.tick = () => {
    const r = o.r = reach(o.b, o.bed); m.put(o.b, o.bed, r.level); m.st.v = r.v; const yb = o.yb = SZ.bed + o.bed * VM, yw = o.yw = SZ.bed + r.level * VM, hb = halfOf(o.b), w = hb + (yw - SZ.bed) / SZ.slope, lo = hb + Math.min(0, yb - SZ.bed) / SZ.slope + Math.max(0, yb - SZ.bed) / SZ.slope;
    rim.setPoints([-w, yw, F, -lo, yb, F, lo, yb, F, w, yw, F, -w, yw, F]); wide.setPoints([-w, yw + .035, F, w, yw + .035, F]); o.wTag.set(`河面宽约 ${num(Math.round(r.top / 10) * 10)} 米`); cell[0].textContent = num(SQ.Q); cell[1].textContent = num(r.area); cell[2].textContent = r.v.toFixed(2);
    if (o.on) o.on(r);
  };
  stage.tick((dt) => { if (!o.live) return; const b0 = o.bed; o.bed = scour(o.b, o.bed, dt * o.rate); const d = (o.bed - b0) / Math.max(dt, .001); m.st.act = lerp(m.st.act, d < -.015 ? clamp(-d * 1.4 + .35, 0, 1) : d > .015 ? -clamp(d * 3 + .3, 0, 1) : 0, clamp(dt * 4, 0, 1)); m.u.uMud.value = lerp(m.u.uMud.value, clamp(.45 + .5 * m.st.act, .3, .95), clamp(dt * 2, 0, 1)); o.tick(); });
  o.set = (b) => { o.b = clamp(b, SQ.min, SQ.max); o.tick(); }; o.reset = (b) => { o.bed = 0; o.set(b); }; o.tick(); return o;
}

function drag() {
  const { stage, shell } = ctx, o = river(), box = h('div.verdict'); let last = '', auto = false;
  o.on = (r) => { const deep = -o.bed, t = r.v > SQ.wash + .03 ? ['', '过水面积变小，流速加大，河底的泥沙被<b>冲走</b>了。'] : deep > .15 ? ['', `河底冲深了约 <b>${deep.toFixed(1)} 米</b>。面积又变大，流速慢下来，不再冲了。`] : r.v < SQ.settle - .02 ? ['in', '河面太宽，水流慢，泥沙在河底<b>淤积</b>。'] : ['', '流速不快不慢，河床没有变化。']; if (t[1] !== last) { box.className = `verdict ${t[0]}`; box.innerHTML = last = t[1]; } };
  const s = slider({ label: '两堤的距离', min: SQ.min, max: SQ.max, step: 10, value: o.b, color: '#ffffff', format: (v) => (v > 900 ? '宽' : v < 450 ? '窄' : '中等'), ends: ['窄', '宽'], onInput: (v) => { auto = false; o.set(v); } });
  // 直接拖两岸的堤
  const HAND = '<svg viewBox="0 0 110 76" width="110" height="76"><rect x="2" y="2" width="106" height="72" rx="22" fill="#ffc846" stroke="#fff" stroke-width="4"/><path d="M40 20L20 38L40 56M70 20L90 38L70 56M20 38H90" fill="none" stroke="#231a02" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  for (const k of [-1, 1]) { const pos = (v) => v.set(k * crestAt(o.b, o.top), o.top + .075, SZ.z - .04), L = stage.label({ html: HAND, cls: 'hand', at: pos }), V = new stage.THREE.Vector3();
    stage.grab({ reach: 8, xy: () => stage.project(pos(V)), move(x, y) { auto = false; const r = stage.rayAt(x, y), t = (SZ.z - .04 - r.origin.z) / r.direction.z, X = Math.abs(r.origin.x + r.direction.x * t), sideOk = (r.origin.x + r.direction.x * t) * k > 0; const b = (sideOk ? X - (o.top - SZ.bed) / SZ.slope - SZ.crest : 0) * 2 / HM; o.set(b); s.set(o.b); } }); void L; }
  const back = () => { auto = false; o.reset(SQ.max); s.set(SQ.max); }, close = (delay = 0) => { const a = o.b; auto = true; stage.tween('close', 3.5, (t) => { if (!auto) return; o.set(lerp(a, SQ.min + 60, t)); s.set(o.b); }, { delay }); }; shell.controls(box, s, grid(2, button('收窄河道', () => close(), { kind: 'primary', icon: 'play' }), button('还原', back))); o.tick(); close(1.8); window.__river = o; return shell.on('reset', back);
}

// ---------- 三种宽度，同样的流量 ----------
const SUMS = [{ name: '宽', a: 620, b: 580, h: 2 }, { name: '较窄', a: 310, b: 290, h: 2.5 }, { name: '最窄', a: 210, b: 190, h: 3 }], Q = 1200;
const areaOf = (p) => (p.a + p.b) * p.h / 2;
/** n：显示到第几行算式 */
function trap(p, n) { const k = 1.62, cx = 630, y0 = 250, H = p.h * 92, A = p.a * k / 2, B = Math.max(60, p.a * k / 2 - 62), s = (x, y, t, o) => text(x, y, t, { size: 38, w: 700, ...o });
  return svg(`<path d="M${cx - A - 60} ${y0 - 40}L${cx - A} ${y0}L${cx - B} ${y0 + H}H${cx + B}L${cx + A} ${y0}L${cx + A + 60} ${y0 - 40}H1230V${y0 + H + 90}H30V${y0 - 40}Z" fill="#dcbf93"/><path d="M${cx - A} ${y0}H${cx + A}L${cx + B} ${y0 + H}H${cx - B}Z" fill="#b9dcf2" stroke="${BLUE}" stroke-width="6"/>`
    + s(cx, y0 - 36, `上底（河面宽）${p.a} 米`, { c: BLUE }) + s(cx, y0 + H + 40, `下底（河底宽）${p.b} 米`) + (A > 400 ? line(cx, y0 + 4, cx, y0 + H - 4, RED, 5, '12 8') + s(cx + 20, y0 + H / 2, `水深 ${p.h} 米`, { c: RED, anchor: 'start' }) : line(cx + A, y0, cx + A + 90, y0, RED, 3) + line(cx + B, y0 + H, cx + A + 90, y0 + H, RED, 3) + line(cx + A + 66, y0 + 4, cx + A + 66, y0 + H - 4, RED, 5, '12 8') + s(cx + A + 86, y0 + H / 2, `水深 ${p.h} 米`, { c: RED, anchor: 'start' })) + s(630, 78, `流量始终是 ${num(Q)} 立方米/秒`, { size: 40 })
    + s(630, y0 + 420, n > 0 ? `面积 ＝（${p.a} ＋ ${p.b}）× ${p.h} ÷ 2 ＝ ${num(areaOf(p))} 平方米` : '面积 ＝（上底 ＋ 下底）× 高 ÷ 2', { size: 38 }) + s(630, y0 + 484, n > 1 ? `流速 ＝ ${num(Q)} ÷ ${num(areaOf(p))} ＝ ${Q / areaOf(p)} 米/秒` : '流速 ＝ 流量 ÷ 面积', { size: 38, c: n > 1 ? RED : INK }) + text(1190, 880, '数字为示意，宽和深没有按同一比例画', { size: 28, c: SOFT, anchor: 'end' })); }
function sums() {
  const { stage, shell } = ctx; stage.base(); backdrop(); const pic = stage.overlay(h('div.paper')), box = h('div.verdict'), rows = h('div.tbl.sum', null, h('div', null, h('i', null, '河面宽'), h('i', null, '面积'), h('i', null, '流速')), ...SUMS.map((p) => h('div', null, h('b', null, `${p.a} 米`), h('b', null, '—'), h('b', null, '—')))), STEP = 2.2; let i = 0, n = 0, t = 0, run = true;
  const paint = () => { const p = SUMS[i]; pic.innerHTML = trap(p, n); [...rows.children].slice(1).forEach((r, k) => { r.classList.toggle('now', k === i); const m = k < i || !run ? 2 : k === i ? n : 0; r.children[1].textContent = m > 0 ? num(areaOf(SUMS[k])) : '—'; r.children[2].textContent = m > 1 ? `${Q / areaOf(SUMS[k])}` : '—'; }); box.innerHTML = i === 2 && n > 1 ? '河面越<b>窄</b>，过水面积越<b>小</b>，流速越<b>快</b>。' : ['先看河道的横截面，量出宽和深。', '梯形面积就是<b>过水横截面面积</b>。', '流量除以面积，得到<b>流速</b>。'][n]; };
  const seg = segmented(SUMS.map((p, k) => [k, p.name]), 0, (k) => { stop(); i = k; n = 2; paint(); }), stop = () => { run = false; play.set('从头播放', 'play'); }, start = () => { i = n = t = 0; run = true; seg.put(0); play.set('暂停', 'pause'); paint(); }, play = button('暂停', () => { if (run) { stop(); paint(); } else start(); }, { kind: 'primary', icon: 'pause' });
  stage.tick((dt) => { if (!run) return; t += dt; if (t < STEP) return; t = 0; if (n < 2) n++; else if (i < 2) { i++; n = 0; seg.put(i); } if (i === 2 && n === 2) stop(); paint(); });
  shell.controls(rows, box, seg, play); start(); return shell.on('reset', start);
}

// ---------- 缕堤和遥堤 ----------
function history() {
  const { stage, shell } = ctx; stage.base(); backdrop(); rig({ wide: 1.6, latMin: 4, latMax: 60 }); stage.home({ lat: 22, lon: -88, fit: .93, offX: 2, offY: 0 }, 1); stage.rig.target.set(0, -.06, 0); const b = 420, m = channel({ outer: .23, top: .115 }); note(SIGN); let lv = 0;
  tag('缕堤：约束水流', [-crestAt(b, .115), .24, -.2], { color: YEL }); tag('遥堤：挡住洪水', [1.14, .35, -.2], { color: '#8fd0ff' }); tag('河槽', () => [0, -.28, F], { color: '#f2c86a' });
  const box = h('div.verdict'), put = (v) => { lv = v; const L = lerp(-.005, .155, v), over = L > .118; m.put(b, -1.6, (L - SZ.bed) / VM); m.u.uSide.value = over ? lerp(.0, .155, clamp((L - .118) / .037, 0, 1)) * .98 : -1; m.st.v = 1.7 + .7 * v; m.st.act = v < .72 ? .5 : .75; m.u.uMud.value = .7; box.innerHTML = over ? '洪水漫过缕堤，流到两堤之间的滩地上，被<b>遥堤</b>挡住。' : v > .4 ? '水涨了，还在<b>缕堤</b>之间，流得更快，冲沙更有力。' : '平时，<b>缕堤</b>把水夹在河槽里，水流快，泥沙被带走。'; };
  const s = slider({ label: '河水', min: 0, max: 1, step: .01, value: 0, color: '#5cb8ff', format: (v) => (v > .77 ? '洪水' : v > .4 ? '涨水' : '平时'), ends: ['平时', '洪水'], onInput: put }); shell.controls(h('p.quote', null, '“水分则势缓，势缓则沙停……水合则势猛，势猛则沙刷……”', h('span', null, '潘季驯《河防一览》')), box, s, h('p.tip', null, '今天的“调水调沙”也是同样的道理：水库放出大水，冲走泥沙。')); put(0); let t = 0, auto = true; stage.tick((dt) => { if (!auto) return; t += dt; const v = clamp((t - 2) / 6, 0, 1); s.set(v); put(v); if (v >= 1) auto = false; }); s.addEventListener('pointerdown', () => { auto = false; }); return shell.on('reset', () => { t = 0; auto = true; s.set(0); put(0); });
}

function flat() {
  const t = (x, y, s, o) => text(x, y, s, { size: 34, w: 700, ...o }), one = (y, A, d, name, sp, n, c) => { const X = 400, B = A - 50; let a = ''; for (let i = 0; i < n; i++) a += arrow([[860, y + 10 + i * 34], [860 + sp, y + 10 + i * 34]], { c: RED, w: 8, head: 28 });
    return `<path d="M50 ${y}H${X - A - 100}L${X - A - 50} ${y - 60}H${X - A - 20}L${X - A} ${y}L${X - B} ${y + d}H${X + B}L${X + A} ${y}L${X + A + 20} ${y - 60}H${X + A + 50}L${X + A + 100} ${y}H750V${y + 200}H50Z" fill="#dcbf93" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M${X - A} ${y}H${X + A}L${X + B} ${y + d}H${X - B}Z" fill="#b9dcf2" stroke="${BLUE}" stroke-width="4"/>${t(X, y + d / 2, '过水横截面', { size: 30, c: BLUE })}${t(X, y + d + 34, n > 1 ? '泥沙被冲走' : '泥沙淤积', { size: 30, c: n > 1 ? RED : INK })}${a}${t(980, y - 44, name, { size: 36 })}${t(980, y + 128, c, { size: 32 })}`; };
  return svg(one(190, 230, 74, '河道宽', 130, 1, '面积大，流速慢') + one(530, 150, 92, '河道窄', 300, 2, '面积小，流速快') + t(630, 806, '流量 ＝ 过水横截面面积 × 流速', { size: 42 }) + text(1190, 880, SIGN, { size: 28, c: SOFT, anchor: 'end' }));
}

export default {
  title: '束水攻沙', question: '拖动两岸的堤，看河水怎样自己冲走泥沙', flat,
  steps: [
    { title: '河道收窄，水流加快，\n冲走河底的泥沙', text: '<p>水量不变。拖一拖两岸的堤，看面积和流速怎么变。</p>', enter: drag },
    { title: '流量不变，面积越小\n流速越快', text: '', enter: sums },
    { title: '四百多年前的办法', text: '<p>明代的潘季驯治理黄河，用堤把水约束起来，让水自己冲沙。这就是“束水攻沙”。</p>', enter: history },
  ],
};
