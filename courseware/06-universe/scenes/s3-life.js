import { h, button, segmented, slider, grid } from '../../../shared/shell/ui.js';
import { ctx, THREE, note, lockFit, lerp } from '../common.js';
import { makeSun } from '../body.js';
import { makeLab } from '../planetlab.js';
import { life, D, SZ, whereD, whereS } from '../life.js';
import { flatLife } from '../flat.js';

const now = { d: 1, s: 1 };
const ICO = {
  temp: (k) => { const y = { hot: 22, cold: 92, ok: 56, wild: 40 }[k], c = { hot: '#ff6a4d', cold: '#69aef2', ok: '#4fd18b', wild: '#ff9c5a' }[k]; return `<svg viewBox="0 0 120 130"><path d="M48 18a12 12 0 0 1 24 0v62a22 22 0 1 1-24 0z" fill="#0a1226" stroke="#b9c8df" stroke-width="5"/><path d="M54 ${y}h12v62h-12z" fill="${c}"/><circle cx="60" cy="98" r="15" fill="${c}"/><path d="M82 ${y}h16" stroke="${c}" stroke-width="5"/></svg>`; },
  water: (k) => ({ ok: '<svg viewBox="0 0 120 130"><path d="M60 12C60 12 24 56 24 82a36 36 0 0 0 72 0C96 56 60 12 60 12z" fill="#3f9df0"/><path d="M40 84a20 20 0 0 0 18 20" stroke="#d5ecff" stroke-width="6" fill="none" stroke-linecap="round"/></svg>', cold: '<svg viewBox="0 0 120 130"><path d="M60 14v102M16 40l88 50M104 40l-88 50M60 34l-14-12M60 34l14-12M60 96l-14 12M60 96l14 12M34 50l-18 2M34 50l-6-18M86 80l18-2M86 80l6 18M86 50l18 2M86 50l6-18M34 80l-18-2M34 80l-6 18" stroke="#bfe4ff" stroke-width="6" stroke-linecap="round" fill="none"/></svg>', hot: '<svg viewBox="0 0 120 130"><path d="M30 78c-16-18 16-28 0-48M60 78c-16-18 16-28 0-48M90 78c-16-18 16-28 0-48" stroke="#e6edf7" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M14 104h92" stroke="#c98a5a" stroke-width="9" stroke-linecap="round"/><path d="M34 104l8 14M62 104l-6 14M84 104l8 14" stroke="#c98a5a" stroke-width="5"/></svg>', none: '<svg viewBox="0 0 120 130"><path d="M60 12C60 12 24 56 24 82a36 36 0 0 0 72 0C96 56 60 12 60 12z" fill="none" stroke="#7f93b3" stroke-width="5" stroke-dasharray="9 8"/><path d="M22 112L98 24" stroke="#ff7a70" stroke-width="7" stroke-linecap="round"/></svg>' })[k],
  air: (k) => { const r = { ok: [30, 13], none: [22, 0], thick: [24, 32] }[k]; return `<svg viewBox="0 0 120 130">${r[1] ? `<circle cx="60" cy="66" r="${r[0] + r[1]}" fill="${k === 'thick' ? '#d8b98c' : '#69aef2'}" opacity=".55"/>` : '<path d="M60 30V8M60 30M86 44l18-14M34 44L16 30M96 74l18 4M24 74L6 78" stroke="#8ec3ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="7 8"/>'}<circle cx="60" cy="66" r="${r[0]}" fill="${k === 'none' ? '#9a8f84' : '#2f86d6'}" stroke="#fff" stroke-width="3"/></svg>`; },
};
/** 离太阳远近的小图：金星、火星的位置当参照 */
const strip = (d) => { const x = (v) => 70 + (v - D.min) / (D.max - D.min) * 300, b = [x(D.near), x(D.far)]; return `<svg viewBox="0 0 400 130"><circle cx="-6" cy="62" r="48" fill="#ffc846"/><path d="M44 62H392" stroke="#5d7397" stroke-width="4"/><rect x="${b[0]}" y="36" width="${b[1] - b[0]}" height="52" rx="10" fill="#4fd18b" opacity=".35"/>${[[D.venus, '#e8a24a', '金星'], [D.mars, '#d8794a', '火星']].map(([v, c, n]) => `<circle cx="${x(v)}" cy="62" r="10" fill="${c}"/><text x="${x(v)}" y="114" text-anchor="middle" font-size="29" fill="#b9c8df" font-family="var(--font)">${n}</text>`).join('')}<circle cx="${x(d).toFixed(1)}" cy="62" r="17" fill="#3f9df0" stroke="#fff" stroke-width="5"/><text x="${x(d).toFixed(1)}" y="26" text-anchor="middle" font-size="29" font-weight="700" fill="#fff" font-family="var(--font)">地球</text></svg>`; };

/** 立体画面和四张小卡片。返回 { set, go } */
function lab() {
  const { stage } = ctx, g = stage.add(makeLab()), sun = stage.add(makeSun({ glow: 5 })), u = g.u, v = new THREE.Vector3(), S = {};
  g.position.set(0, 0, 0); g.ball.rotation.x = 0; // 场景四拿它当背景，会挪动位置
  stage.globe.root.visible = false; stage.setInset({ bottom: 43.4, top: 1 }); lockFit({ lat: 12, lon: 100, fit: .80, offX: 12 }); stage.rig.latMin = -60; stage.rig.latMax = 60;
  const mk = (k) => { const b = h('div.v'), p = h('div.pic'); return { b, p, el: h('div.card', null, h('div.k', null, k), b, p) }; }, c = [mk('离太阳的距离'), mk('温度'), mk('水'), mk('大气')];
  stage.overlay(h('div.cards.life', null, c.map((x) => x.el))); const chip = stage.overlay(h('div.life-chip')); note('示意图，未按真实比例');
  let key = '', r = life(now.d, now.s), old = null; const sim = { dry: r.dry, ice: r.ice, heat: r.heat, air: r.airAmt, haze: r.haze, s: now.s, d: now.d };
  const paint = () => {
    r = life(now.d, now.s); c[0].b.textContent = whereD(now.d); c[0].p.innerHTML = strip(now.d); const k = [r.temp, r.water, r.air].map((x) => x[0]).join(); if (k !== key) {
      key = k; [r.temp, r.water, r.air].forEach(([t, ok], i) => { c[i + 1].b.textContent = t; c[i + 1].el.classList.toggle('ok', !!ok); c[i + 1].el.classList.toggle('bad', !ok); });
      c[1].p.innerHTML = ICO.temp(r.bare ? 'wild' : r.hot ? 'hot' : r.cold ? 'cold' : 'ok'); c[2].p.innerHTML = ICO.water(r.bare || r.thick ? 'none' : r.hot ? 'hot' : r.cold ? 'cold' : 'ok'); c[3].p.innerHTML = ICO.air(r.bare ? 'none' : r.thick ? 'thick' : 'ok');
    }
    if (r.ok !== old) { old = r.ok; chip.textContent = r.ok ? '适合生命存在' : '不适合生命存在'; chip.className = 'life-chip ' + (r.ok ? 'ok' : 'bad'); } stage.touch();
  };
  let last = performance.now();
  stage.tick(() => {
    const t = performance.now(), dt = Math.min(.5, (t - last) / 1000); last = t; // 按真实时间走，帧率低的电脑上变化也不会变慢
    const f = (k, to, sp) => { sim[k] += (to - sim[k]) * Math.min(1, dt * sp); }; f('s', now.s, 5); f('d', now.d, 5); f('air', r.airAmt, r.bare ? .8 : 1.6); f('dry', r.dry, r.bare ? .7 : 1.1); f('ice', r.ice, 1.1); f('heat', r.heat, 1); f('haze', r.haze, 1.3);
    g.ball.rotation.y += dt * .06;
  });
  stage.onFrame(() => {
    const e = stage.camera.matrixWorld.elements, R = stage.rig.globePx(), W = stage.region.w / 2 / R, room = W + 12 * stage.size.rem / R - 1.14, rs = Math.min(.88, .44 / sim.d) * Math.min(1, room / 1.76);
    g.scale.setScalar(sim.s < 1 ? lerp(.34, 1, (sim.s - .25) / .75) : lerp(1, 1.16, (sim.s - 1) / 1.6)); const x = -W - 12 * stage.size.rem / R + .06 + rs;
    sun.position.copy(v.set(e[0] * x - e[4] * .06, e[1] * x - e[5] * .06, e[2] * x - e[6] * .06)); sun.scale.setScalar(rs); sun.face();
    u.uSun.value.set(e[0] * -1 + e[8] * .75 + e[4] * .25, e[1] * -1 + e[9] * .75 + e[5] * .25, e[2] * -1 + e[10] * .75 + e[6] * .25).normalize();
    u.uDry.value = sim.dry; u.uIce.value = sim.ice; u.uHeat.value = sim.heat; u.uAir.value = sim.air; u.uHaze.value = sim.haze; u.uSteam.value = r.hot && !r.bare ? Math.min(1, sim.dry * 1.6) * (1 - sim.dry * .55) : 0;
    const esc = Math.max(r.bare ? Math.max(0, sim.air - r.airAmt) * 1.6 + .12 * r.airAmt * 4 : 0, r.hot && !r.bare ? Math.min(1, sim.dry) * .5 : 0); g.gas.uAmt.value = Math.min(1, esc); g.sync();
  });
  S.set = (d, s) => { if (d !== undefined) now.d = d; if (s !== undefined) now.s = s; paint(); };
  S.go = (d, s, dur = 2.4) => { const a = { ...now }; stage.tween('life', dur, (t) => S.set(lerp(a.d, d, t), lerp(a.s, s, t))); };
  paint(); return S;
}
const dSlider = (L) => slider({ label: '离太阳的距离', min: D.min, max: D.max, step: .01, value: now.d, ticks: [1], marks: [[D.venus, '金星'], [1, '地球'], [D.mars, '火星']], format: whereD, onInput: (v) => { ctx.stage.tween('life', 0, () => {}); L.set(v); } });
// 滑块左半边是变小，右半边是变大
const toS = (x) => (x < 0 ? lerp(1, SZ.min, -x) : lerp(1, SZ.max, x)), toX = (s) => (s < 1 ? -(1 - s) / (1 - SZ.min) : (s - 1) / (SZ.max - 1));
const sSlider = (L) => slider({ label: '体积和质量', min: -1, max: 1, step: .01, value: toX(now.s), ticks: [0], marks: [[toX(SZ.moon), '月球'], [toX(SZ.mars), '火星'], [0, '地球'], [.86, '大得多']], format: (x) => whereS(toS(x)), color: '#5ccbff', onInput: (x) => { ctx.stage.tween('life', 0, () => {}); L.set(undefined, toS(x)); } });
const follow = (L, a, b) => { ctx.stage.onFrame(() => { if (a && a.value !== now.d) a.set(now.d); if (b && Math.abs(b.value - toX(now.s)) > .001) b.set(toX(now.s)); }); };

/** 打开就播放：地球从现在的样子变过去。两个按钮来回切换，可以反复看 */
const compare = (title, names, [d, s], why) => ({
  title, text: '',
  enter() {
    const { stage, shell } = ctx; now.d = now.s = 1; const L = lab(), seg = segmented([['now', names[0]], ['new', names[1]]], 'now', (k) => { stage.tween('wait', 0, () => {}); if (k === 'new') L.go(d, s, 4); else L.go(1, 1, 2); });
    shell.controls(h('p.lead', null, why), seg); stage.tween('wait', 1.6, () => {}, { done: () => { seg.put('new'); L.go(d, s, 4.5); } });
  },
});

export default {
  title: '地球为什么适合生命', card: '地球为什么<br>适合生命', question: '调一调地球的远近和大小，看水和大气怎样变化',
  flat: () => flatLife(),
  leave() { now.d = now.s = 1; ctx.stage.setInset({}); },
  steps: [
    compare('离太阳太近，\n水会被蒸干', ['现在的位置', '挪近'], [.56, 1], '离太阳太近，得到的光和热太多，温度太高，水会变成水汽，最后被蒸干。'),
    compare('离太阳太远，\n水会结成冰', ['现在的位置', '挪远'], [1.6, 1], '离太阳太远，得到的光和热太少，温度太低，水会结成冰。'),
    {
      title: '不远不近，刚刚好', text: '<p>地球<b>距离太阳不远不近</b>，温度适宜，水能以液态存在。</p><p>拖动滑块，改变地球的远近。</p>',
      enter() { now.d = now.s = 1; const L = lab(), a = dSlider(L); follow(L, a); ctx.shell.controls(a, grid(2, button('挪到金星那里', () => L.go(D.venus, 1)), button('挪到火星那里', () => L.go(D.mars, 1))), button('恢复原位', () => L.go(1, 1, 1.4))); },
    },
    compare('地球太小，\n就留不住大气', ['现在的大小', '变小'], [1, .32], '体积和质量太小，就留不住大气。没有大气保护，水也留不住。月球就是这样。'),
    {
      title: '不大不小，刚刚好', text: '<p>地球的<b>体积和质量不大不小</b>，刚好能留住厚薄合适的大气。</p><p>再大很多，大气又会太厚。</p>',
      enter() { now.d = now.s = 1; const L = lab(), b = sSlider(L); follow(L, null, b); ctx.shell.controls(b, grid(2, button('像月球那么小', () => L.go(1, SZ.moon)), button('比现在大得多', () => L.go(1, 2.5))), button('恢复原样', () => L.go(1, 1, 1.4))); },
    },
    {
      title: '远近和大小都合适，\n才适合生命', text: '<p>不远不近、不大不小，才容易形成适合生命存在的温度、大气和水。</p>',
      enter() { now.d = now.s = 1; const L = lab(), a = dSlider(L), b = sSlider(L); follow(L, a, b); ctx.shell.controls(a, b, button('恢复现在的地球', () => L.go(1, 1, 1.8))); },
    },
  ],
};
