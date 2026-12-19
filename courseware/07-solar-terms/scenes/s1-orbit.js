import { h, button, toggle, segmented, grid } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import { orb, svg, text, arrow, RED, SUN, INK, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, S, chip, sideCard } from '../common.js';
import { TERMS, SEASONS, dateAt, nearest, current, lambdaOf, posOf } from '../terms.js';
import { LORE } from '../lore.js';
import { orbit, R, LOW, TOP } from '../orbit.js';

/** 冬至的公历和农历日期。由公历、农历换算得到，测试里逐条核对 */
export const SOLSTICE = [[2022, '12月22日', '十一月廿九'], [2023, '12月22日', '十一月初十'], [2024, '12月21日', '十一月廿一'], [2025, '12月21日', '十一月初二'], [2026, '12月22日', '十一月十四']];
const solsticeTable = () => h('div.sol-table', null, h('table', null,
  h('tr', null, h('th', null, '冬至'), SOLSTICE.map((r) => h('th', null, `${r[0]}年`))),
  h('tr.good', null, h('th', null, '公历'), SOLSTICE.map((r) => h('td', null, r[1]))),
  h('tr', null, h('th', null, '农历'), SOLSTICE.map((r) => h('td', null, r[2])))));

/** 下方的节气卡片 */
function termCard() {
  const name = h('div.v'), date = h('div.d'), kind = h('div'), mean = h('p'), el = h('div.now-card', null, h('div.a', null, name, date), h('div.b', null, kind, mean));
  ctx.stage.overlay(el); let k = '';
  return (l) => {
    const n = nearest(l, 1.2), t = n.on ? n.term : current(l), key = t.i + (n.on ? 'a' : dateAt(l).text); if (key === k) return; k = key;
    name.textContent = n.on ? t.name : `${t.name}之后`; date.textContent = n.on ? t.date : `约${dateAt(l).text}`; kind.replaceChildren(chip(t.kind)); mean.textContent = LORE[t.name] ? LORE[t.name].mean : '';
    el.classList.toggle('between', !n.on);
  };
}
const views = () => segmented([['s', '侧面看'], ['t', '北极上空看']], 's', (v) => ctx.stage.view(v === 's' ? LOW : TOP));

// ---------- 点节气看讲解 ----------
function tour() {
  const { stage, shell } = ctx; S.lambda = 315;
  const o = orbit({ names: 'none', view: { ...TOP, fit: .25 }, dates: false }), card = sideCard(); o.lit = TERMS.map(() => true); stage.rig.drag = false; let date = false, cur = -1;
  const slots = TERMS.map((t) => { const b = h('button.slot', { type: 'button', onClick: () => o.go(t.lambda, .9) }); stage.overlay(b); return { t, b }; }), p = new stage.THREE.Vector3();
  const paint = () => slots.forEach(({ t, b }) => { b.className = `slot ${t.i === cur ? 'on' : t.lambda % 90 ? '' : 'main'}`; b.innerHTML = date ? `<small>${t.m}月<br>${t.d}日</small>` : `<b>${t.name}</b>`; });
  stage.onFrame(() => { const box = shell.stageUi.getBoundingClientRect(); slots.forEach((s) => { p.set(...G.orbitPosition(s.t.lambda, R)); const q = stage.project(p); s.b.style.transform = `translate3d(${(q.x - box.left).toFixed(1)}px,${(q.y - box.top).toFixed(1)}px,0) translate(-50%,-50%)`; }); });
  o.onMove = (l) => { const t = current(l); if (t.i === cur) return; cur = t.i; card.set(t, LORE[t.name], true); paint(); }; o.onMove(S.lambda);
  shell.controls(card.el, segmented([[false, '看名称'], [true, '看日期']], false, (v) => { date = v; o.about(v); paint(); }), o.btn);
}

// ---------- 平面图 ----------
/** 二十四节气公转示意图。names：写出节气；season：四季分段 */
export function flatOrbit({ names = true, season = false, deg = true } = {}) {
  const cx = 630, cy = 466, rx = 356, ry = 236, VIEW = { lat: 41, lon: -90 };
  const P = (l, k = 1, m = k) => { const p = G.orbitPosition(l); return [cx + rx * k * p[0], cy + ry * m * p[2]]; };
  let s = '';
  if (season) for (const q of SEASONS) { const l0 = lambdaOf(q.from), a = Array.from({ length: 46 }, (_, i) => P(l0 + i * 2)); s += `<path d="${a.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')}" fill="none" stroke="${{ 春: '#5fb75a', 夏: '#e8743b', 秋: '#c99a1e', 冬: '#3f8fd0' }[q.name]}" stroke-width="13"/>`; const c = P(l0 + 45, .56); s += text(c[0], c[1], q.name, { size: 46, w: 700, c: { 春: '#3d8f3a', 夏: '#c9551f', 秋: '#9a7412', 冬: '#2672b0' }[q.name] }); }
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  if (deg) { for (const t of TERMS) { const a = P(t.lambda, .19, .26), b = P(t.lambda); s += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#b7c3d2" stroke-width="2"/>`; } if (!season) { const c = P(52.5, .72); s += text(c[0], c[1], '15°', { size: 30, w: 700, c: RED, halo: true }); } }
  for (const l of [20, 128, 200, 308]) s += arrow(Array.from({ length: 9 }, (_, i) => P(l - 6 + i * 1.6, .86)), { c: RED, w: 5, head: 22 });
  s += `<circle cx="${cx}" cy="${cy}" r="50" fill="${SUN}"/>` + text(cx, cy, '太阳', { c: '#fff', w: 700, size: 34 });
  for (const t of TERMS) { const [x, y] = P(t.lambda); if (t.lambda % 90) s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="#fff" stroke="${INK}" stroke-width="4"/>`; }
  for (const t of G.SOLAR_TERMS) { const [x, y] = P(t.lambda), o = orb({ cx: x, cy: y, r: 40, ...VIEW, tilt: G.TILT }); s += o.disc('#fff6da') + o.parallel(0, { c: RED, w: 3, back: false }) + o.night(G.sunDirection(t.lambda), undefined, .68) + o.rim(3) + o.axis(1.4, INK, 3.5); }
  if (names) for (const t of TERMS) {
    const a = P(t.lambda), dx = (a[0] - cx) / rx, dy = (a[1] - cy) / ry, main = t.lambda % 90 === 0, x = cx + dx * (main ? 520 : 496), y = cy + dy * (main ? 356 : 340);
    const four = ['立春', '立夏', '立秋', '立冬'].includes(t.name);
    s += text(x, y - 15, t.name, { size: 34, w: main || (season && four) ? 700 : 600, c: season && four ? RED : INK, halo: true }) + text(x, y + 20, t.short, { size: 28, c: SOFT, halo: true });
  }
  return svg(s, '').replace('</svg>', text(40, 48, names ? '二十四节气的位置' : '地球公转示意图', { size: 36, w: 700, anchor: 'start' }) + text(1220, 48, '示意图，未按真实比例', { size: 28, c: SOFT, anchor: 'end' }) + text(630, 884, '红色箭头表示公转方向：自西向东' + (names ? '；日期是大致日期，各年相差一两天' : ''), { size: 28, c: SOFT }) + '</svg>');
}
export default {
  title: '节气在公转轨道上的位置', card: '节气在公转<br>轨道上的位置', question: '地球绕太阳每转过 15°，就是一个节气',
  flat(i) { return flatOrbit({ season: i === 3 }); },
  steps: [
    {
      title: '节气跟着地球\n绕太阳走', text: '<p>冬至的<b>公历</b>日期每年只差一天左右，<b>农历</b>日期却差很多。</p><p>公历按地球公转定，所以节气跟着地球公转走，不跟着月亮走。</p>',
      enter() {
        S.lambda = 315; const { stage, shell } = ctx, o = orbit({ names: 'lit', moon: true, bottom: 24, view: LOW, dates: false }); stage.overlay(solsticeTable()); o.trail = true;
        const play = () => { o.stop(); S.lambda = 315; o.lit = TERMS.map(() => false); o.repaint(); o.run(360, 16); };
        shell.controls(toggle('显示月球', true, (v) => o.moon(v)), button('播放一年', play, { icon: 'play', kind: 'primary' })); play(); return shell.on('reset', play);
      },
    },
    {
      title: '每转过 15°，\n就是一个节气', text: '<p>360° ÷ 24 = 15°。</p><p>每走 15° 大约要 15 天。拖动地球，可以停在任何位置。</p>',
      enter() {
        S.lambda = 315; const { shell } = ctx, o = orbit({ names: 'lit', view: TOP, dates: false }); let n = -1; o.trail = true;
        o.onMove = (l) => { // 扇形从刚过去的节气画到地球现在的位置；正好在节气上时，画出完整的 15°
          const p = posOf(l), i = Math.floor(p + 1e-6), f = (p - i) * 15; if (f < .3) o.wedge(lambdaOf(i + 23), 15); else o.wedge(lambdaOf(i), f); if (i !== n) { n = i; o.lit[i % 24] = true; o.lit.forEach((v, k) => o.spoke(k, v ? 1 : 0)); }
        };
        const play = () => { o.stop(); S.lambda = 315; n = -1; o.lit = TERMS.map(() => false); o.repaint(); o.run(360, 15); };
        shell.controls(grid(2, button('上一个', () => o.step(-1)), button('下一个', () => o.step(1))), button('播放一年', play, { icon: 'play', kind: 'primary' })); play(); return shell.on('reset', play);
      },
    },
    {
      title: '拖着地球走一年', text: '<p>二十四节气从<b>立春</b>开始。地球走到哪里，就到了哪个节气。</p>',
      enter() {
        S.lambda = 315; const o = orbit({ bottom: 19, view: LOW, dates: false }), c = termCard(); o.onMove = c; c(S.lambda);
        ctx.shell.controls(views(), grid(2, button('上一个', () => o.step(-1)), button('下一个', () => o.step(1))), o.btn);
      },
    },
    {
      title: '立春立夏立秋立冬，\n四季从这里开始', text: '<p>“立”是开始的意思。这是传统的四季划分，春分、夏至、秋分、冬至正好在各季的中间。</p>',
      enter() {
        S.lambda = 315; const { shell } = ctx, o = orbit(); o.color = (i) => SEASONS[Math.floor(i / 6)].c; o.repaint();
        const play = () => { o.stop(); S.lambda = 315; o.arcs(13); o.run(360, 14.4); };
        shell.controls(grid(2, ['立春', '立夏', '立秋', '立冬'].map((n, i) => button(n, () => o.go(lambdaOf(i * 6), 1.4)))), button('播放一年', play, { icon: 'play', kind: 'primary' })); play(); return shell.on('reset', play);
      },
    },
    { title: '点一个节气，\n看它的讲解', text: '', enter: tour },
  ],
};
