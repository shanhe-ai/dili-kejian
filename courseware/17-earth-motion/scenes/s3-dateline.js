import { h, button, toggle, slider, grid, segmented } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import * as C from '../calc.js';
import * as F from '../flat.js';
import { DATELINE } from '../dateline.js';
import { ctx, auto, C_EQ, C_LAT, rows, formula, liveFlat, foldBack, corner } from '../common.js';

const NEW = '#ffb84d', OLD = '#4667b8', D_NEW = '10月2日', D_OLD = '10月1日', ZERO = '#ffffff', IDL = C_EQ;
/**
 * 把两个日期的范围涂在地球上。u：180° 经线的地方时，也就是新的一天开始了几小时。
 * real：按国际日界线的实际走向涂，否则按 180° 经线。
 */
function paint(u0, { real = false } = {}) {
  const { stage } = ctx, W = 2048, H = real ? 1024 : 8, c = document.createElement('canvas'), o = { u: u0 }; c.width = W; c.height = H; const g = c.getContext('2d'), X = (lon) => (lon + 180) / 360 * W, Y = (lat) => (90 - lat) / 180 * H;
  const lay = stage.layer(c, { opacity: .66, relief: .8 });
  const draw = () => {
    const z = 180 - 15 * o.u; g.fillStyle = OLD; g.fillRect(0, 0, W, H); g.fillStyle = NEW;
    if (o.u > 0) g.fillRect(X(z), 0, W - X(z) + 1, H);
    if (real) for (const off of [0, -360]) { // 日界线西侧是新的一天，东侧是旧的一天
      g.fillStyle = NEW; g.beginPath(); DATELINE.forEach(([la, lo], i) => g[i ? 'lineTo' : 'moveTo'](X(Math.max(180, lo) + off), Y(la))); g.lineTo(X(180 + off), Y(-90)); g.lineTo(X(180 + off), Y(90)); g.fill();
      g.fillStyle = OLD; g.beginPath(); DATELINE.forEach(([la, lo], i) => g[i ? 'lineTo' : 'moveTo'](X(Math.min(180, lo) + off), Y(la))); g.lineTo(X(180 + off), Y(-90)); g.lineTo(X(180 + off), Y(90)); g.fill();
    }
    lay.update();
  };
  const line = real ? stage.lines([DATELINE.map(([a, b]) => [a, G.wrapLon(b)])], { color: IDL, width: 9, ghost: .2 }) : stage.line({ lon: 180 }, { color: IDL, width: 9, ghost: .25 });
  const zero = stage.line({ lon: 0 }, { color: ZERO, width: 7, ghost: .25, dashed: true, dash: [.06, .045] });
  o.put = (u) => { o.u = u; draw(); zero.set({ lon: u >= 24 ? 179.9 : C.zeroMeridian(u) }); zero.obj.visible = u > .02; o.sync && o.sync(); };
  o.line = line; o.zero = zero; o.put(u0); return o;
}
/** 标注跟着两条分界线和两块区域走 */
function tags(o, { lat = 50 } = {}) {
  const { stage } = ctx, mk = (text, color, tc) => stage.label({ text, cls: 'tag', color, textColor: tc, lat: 24, lon: 0, edge: .12 });
  const a = mk(D_NEW, NEW, '#2a1a00'), b = mk(D_OLD, OLD, '#fff'), z = stage.label({ text: '0时经线', cls: 'small', lat, lon: 0, edge: .1 }), d = stage.label({ text: '日界线 180°', cls: 'small', color: '#ff9d96', lat: -lat, lon: 180, edge: .1 });
  // 地图以 180° 居中，正好从日界线处标注；球上同样可用
  const sync = () => { const w = 15 * o.u; a.lon = G.wrapLon(180 - Math.min(w / 2, 42)); b.lon = G.wrapLon(180 + Math.min((360 - w) / 2, 42)); a.show(w > 14); b.show(w < 346); z.lon = C.zeroMeridian(o.u); z.show(o.u > .3 && o.u < 23.9); };
  const prev = o.sync; o.sync = () => { if (prev) prev(); sync(); }; sync(); return { a, b, z, d };
}
function shareBar() {
  const n = h('div.new'), q = h('div.old'), t = h('b'), el = ctx.stage.overlay(h('div.share', null, h('div.k', null, h('span', null, '两个日期各占全球多少'), t), h('div.bar2', null, n, q)));
  el.put = (u) => { const s = C.newShare(u); n.style.width = `${s * 100}%`; q.style.width = `${100 - s * 100}%`; n.textContent = s > .11 ? D_NEW : ''; q.textContent = s < .89 ? D_OLD : ''; t.textContent = `新的一天占 ${Math.round(u * 10) / 10}/24`; }; return el;
}
const center = () => { const { stage } = ctx; stage.globe.setCenterLon(180); stage.rebuild(); };
const bjText = (u) => `${u < 4 ? '10月1日' : '10月2日'} ${C.hm(C.wrap24(u - 4))}`;
const VIEW = { lat: 38, lon: 168, fit: .82 };

// ---------- 平面图 ----------
const { svg, text, line, INK, RED, SOFT } = F;
const cur = { u: 12 };
function dateFlat() {
  const u = cur.u;
  const cx = 330, cy = 360, r = 190, z = 180 - 15 * u, o = F.orb({ cx, cy, r, lat: 90, lon: 90 }), sec = (a, b, c) => { const p = [[cx, cy]]; for (let i = 0; i <= 60; i++) { const q = o.at(0, a + (b - a) * i / 60); p.push([q.x, q.y]); } return `<path d="${p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('')}Z" fill="${c}"/>`; };
  let s = sec(z, 180, '#ffd79a') + sec(180, 360 + z, '#b9c9ee'); for (let l = 0; l < 360; l += 45) s += o.meridian(l, { w: 1.4, back: false }); s += o.rim();
  const e = (lo, c, t, d) => { const p = o.at(0, lo), q = o.at(0, lo, 1.24); return line(cx, cy, p.x, p.y, c, 7, d) + text(q.x, q.y, t, { size: 30, w: 700, c }); };
  s += e(180, RED, '180°') + (u > .5 && u < 23.5 ? e(z, INK, '0时', '12 8') : ''); const m = (lo, t) => { const p = o.at(0, lo, .6); return text(p.x, p.y, t, { size: 30, w: 700 }); }; s += (u > 3 ? m((z + 180) / 2, D_NEW) : '') + (u < 21 ? m((180 + 360 + z) / 2, D_OLD) : '') + F.arcArrow(cx, cy, r + 60, r + 60, 25, 62, { c: RED, w: 5 }) + text(cx, 640, '北极上空俯视，逆时针为向东', { size: 30, c: SOFT });
  const x0 = 600, w = 640, y = 230, hh = 230, X = (a) => x0 + (a + 360) / 720 * w, x1 = X(0), xz = X(-15 * u), xe = X(360 - 15 * u); // 以 180° 为中心展开，两侧各一圈，取相邻的两段
  s += `<rect x="${xz}" y="${y}" width="${x1 - xz}" height="${hh}" fill="#ffd79a"/><rect x="${x1}" y="${y}" width="${xe - x1}" height="${hh}" fill="#b9c9ee"/>` + line(xz, y, xz, y + hh, INK, 6, '12 8') + line(x1, y, x1, y + hh, RED, 7) + line(xe, y, xe, y + hh, INK, 6, '12 8') + (u > 9 ? text((xz + x1) / 2, y + hh / 2, D_NEW, { w: 700, size: 32 }) : '') + (u < 15 ? text((x1 + xe) / 2, y + hh / 2, D_OLD, { w: 700, size: 32 }) : '');
  s += text(x1, y - 30, '180°', { c: RED, w: 700 }) + (u > 5.5 ? text(xz, y - 30, '0时', { w: 700, size: 30 }) : '') + (u < 18.5 ? text(xe, y - 30, '0时', { w: 700, size: 30 }) : '') + F.arrow([[x0 + 160, y + hh + 50], [x0 + 400, y + hh + 50]], { c: RED }) + text(x0 + 280, y + hh + 92, '向东', { size: 30 }) + text(x0 + 280, y + hh + 180, `北京时间 ${bjText(u)}`, { size: 30, c: SOFT });
  return svg(s + text(630, 730, '从 0 时经线向东到 180°：新的一天', { size: 36, w: 700, c: '#a86400' }) + text(630, 786, '从 0 时经线向西到 180°：旧的一天', { size: 36, w: 700, c: '#3558a8' }) + text(630, 852, '新的一天占全球的比例＝180° 经线的地方时÷24', { size: 32 }), '两条日期分界线');
}
function crossFlat() {
  const X = 630; let s = `<rect x="80" y="180" width="${X - 80}" height="380" fill="#ffd79a"/><rect x="${X}" y="180" width="${1180 - X}" height="380" fill="#b9c9ee"/>` + line(X, 160, X, 580, RED, 8) + text(X, 126, '国际日界线（大致沿 180° 经线）', { c: RED, w: 700, size: 34 });
  s += text(345, 236, '东十二区', { size: 38, w: 700 }) + text(915, 236, '西十二区', { size: 38, w: 700 }) + text(345, 292, '10月2日', { size: 36 }) + text(915, 292, '10月1日', { size: 36 });
  s += F.arrow([[300, 390], [960, 390]], { c: RED, w: 9, head: 34 }) + text(850, 356, '向东过线，减一天', { size: 34, w: 700, halo: true }) + F.arrow([[960, 490], [300, 490]], { c: '#1f78c1', w: 9, head: 34 }) + text(420, 456, '向西过线，加一天', { size: 34, w: 700, halo: true });
  return svg(s + text(630, 660, '时刻不变，只改日期', { size: 40, w: 700 }) + text(630, 736, '东十二区比西十二区早一天', { size: 34 }) + text(630, 812, '日界线避开陆地，不完全与 180° 经线重合', { size: 32, c: SOFT }), '过国际日界线的日期变化');
}
/** 日界线的弯折：方格图，只画走向 */
function bendFlat() {
  const X = (lo) => 250 + (lo - 160) * 11, Y = (la) => 150 + (75 - la) * 4.3, top = Y(75), bot = Y(-60), pts = DATELINE.filter(([la]) => la <= 75 && la >= -60), p = [[75, 180], ...pts, [-60, 180]].map(([la, lo]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join('L');
  let s = `<path d="M${X(160)} ${top}L${p}L${X(160)} ${bot}Z" fill="#ffd79a"/><path d="M${X(215)} ${top}L${p}L${X(215)} ${bot}Z" fill="#b9c9ee"/>`;
  for (let lo = 160; lo <= 210; lo += 10) s += line(X(lo), top, X(lo), bot, '#8a98ab', lo === 180 ? 0 : 1.5) + text(X(lo), bot + 32, G.formatLon(lo), { size: 28 }); for (const la of [60, 30, 0, -30]) s += line(X(160), Y(la), X(215), Y(la), '#8a98ab', 1.5) + text(X(160) - 14, Y(la), la ? `${Math.abs(la)}°${la > 0 ? 'N' : 'S'}` : '0°', { size: 28, anchor: 'end' });
  s += line(X(180), top, X(180), bot, INK, 4, '12 9') + `<path d="M${p}" fill="none" stroke="${RED}" stroke-width="8" stroke-linejoin="round"/>` + text(X(168), Y(18), D_NEW, { w: 700, size: 34 }) + text(X(198), Y(18), D_OLD, { w: 700, size: 34 });
  [['绕开楚科奇半岛', 68], ['绕开阿留申群岛', 52], ['基里巴斯用同一天', -3], ['萨摩亚、汤加等', -26]].forEach(([t, la]) => { s += text(X(215) + 24, Y(la), t, { size: 30, anchor: 'start' }); });
  return svg(s + text(630, 840, '红线是国际日界线，虚线是 180° 经线。只画走向，没有画陆地', { size: 32, c: SOFT }), '国际日界线的弯折');
}

export default {
  title: '日界线', question: '两条日期分界线：一条在动，一条不动',
  leave() { const { stage } = ctx; stage.setInset({}); foldBack(); stage.globe.setCenterLon(0); stage.rebuild(); },
  enter: center,
  flat: (p) => (p === 2 ? crossFlat() : p === 3 ? bendFlat() : dateFlat()),
  steps: [
    {
      title: '同一时刻，地球上\n一般有两个日期', text: '<p>0 时经线先从日界线出发，向西移动。它经过的地方进入 10 月 2 日，其余地方还是 10 月 1 日。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .2 }); stage.home({ lat: 66, lon: 180, fit: .78 }); stage.axis({ len: 1.2 }); stage.label({ text: '北京', lat: 39.9, lon: 116.4, cls: 'dot', color: C_EQ, place: true });
        const o = paint(.01), p = rows([['北京时间'], [D_NEW, NEW], [D_OLD, OLD]]); tags(o); o.zero.fade(1, .1); const sync = o.sync;
        o.sync = () => { sync(); cur.u = o.u; liveFlat(); p.put(bjText(o.u), `占 ${Math.round(o.u / 24 * 100)}%`, `占 ${100 - Math.round(o.u / 24 * 100)}%`); };
        const run = (to) => () => { const a = to > 12 && o.u < 23.9 ? o.u : .01; stage.tween('grow', (to - a) * .3 + .2, (t) => o.put(a + (to - a) * t), { easing: (t) => t, done: shell.redrawFlat }); };
        shell.controls(p, grid(2, button('转半圈', run(12)), button('转一圈', run(24)))); run(12)();
      },
    },
    {
      title: '两条分界线，\n一条动，一条不动', text: '<p><b>0 时经线</b>不停向西移，<b>日界线</b>不动，新的一天的范围越来越大。</p>',
      enter() {
        const { stage, shell } = ctx; stage.setInset({ bottom: 10.8 + 20, top: 1 }); stage.base({ uGrid: .2 }); stage.home({ ...VIEW, fit: .9 }); stage.axis({ len: 1.15 });
        const o = paint(12); tags(o); const bar = shareBar(), info = rows([['0时经线', ZERO], ['180° 地方时', IDL]]);
        const sync = o.sync; let run = false; o.sync = () => { sync(); bar.put(o.u); cur.u = o.u; liveFlat(); info.put(o.u >= 23.99 ? '180°' : o.u < .02 ? '180°' : G.formatLon(C.zeroMeridian(o.u)), o.u >= 23.99 ? '24:00' : C.hm(o.u)); };
        const sl = slider({ label: '北京时间', min: 0, max: 24, step: .25, value: 12, ticks: [0, 4, 12, 24], marks: [[12, '8:00'], [24, '20:00']], format: bjText, onInput: (v) => { stop(); o.put(v); } });
        const play = toggle('播放', false, (v) => { run = v; play.set(v ? '暂停' : '播放', v ? 'pause' : 'play'); if (v && o.u >= 23.9) o.put(0); }, { icon: 'play' }), stop = () => { run = false; stage.tween('grow', 0, () => {}); play.put(false); play.set('播放', 'play'); };
        stage.tick((dt) => { if (run) { const u = Math.min(24, o.u + dt * 2); o.put(u); sl.set(u); if (u >= 24) stop(); } });
        const go = (v) => () => { stop(); const a = o.u; stage.tween('grow', 1.4, (t) => { o.put(a + (v - a) * t); sl.set(o.u); }); };
        shell.controls(info, sl, grid(3, button('各占一半', go(12)), button('全球同日', go(24)), play), segmented([['g', '地球'], ['n', '北极俯视'], ['m', '地图']], 'g', (k) => { if (k === 'm') stage.unfold(true); else { const v = k === 'n' ? { lat: 89, lon: 90 } : { lat: VIEW.lat, lon: VIEW.lon }; if (stage.unfolded) { stage.home({ ...VIEW, fit: .9, ...v }); stage.unfold(false); } else stage.home({ ...VIEW, fit: .9, ...v }); } }));
        o.put(12); auto(1.6, () => { if (!run) play.click(); }); return foldBack;
      },
    },
    {
      title: '向东过线减一天，\n向西过线加一天', text: '<p>东十二区比西十二区早一天。船过日界线时，时刻不变，只改日期。船可以用手拖。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .25 }); stage.globe.u.uGridStep.value.set(15, 15); stage.rig.max = 3.6; stage.home({ lat: 2, lon: 180, fit: 3.4 });
        const o = paint(12); o.zero.progress(0); // 镜头拉近到东、西十二区，标注放在船的上方和下方
        for (const [s, n, date, c, tc] of [[1, '东十二区', D_NEW, NEW, '#2a1a00'], [-1, '西十二区', D_OLD, OLD, '#fff']]) { stage.line({ lon: s * 172.5 }, { color: '#ffffff', width: 5, dashed: true, dash: [.02, .016] }); stage.label({ text: n, cls: 'huge', lat: 9, lon: s * 176.2 }); stage.label({ text: date, cls: 'tag', color: c, textColor: tc, lat: -3, lon: s * 176.2 }); stage.label({ text: `172.5°${s > 0 ? 'E' : 'W'}`, cls: 'small', lat: -5.3, lon: s * 172.5 }); }
        stage.label({ text: '日界线 180°', cls: 'small', color: '#ff9d96', lat: -5.3, lon: 180 });
        const ship = stage.label({ html: '<svg viewBox="0 0 120 72"><g class="b"><path d="M8 44h100l-16 22H24z" fill="#f3f7fd"/><path d="M22 44V28h44v16z" fill="#cfe0fb"/><path d="M72 44V18h12v26z" fill="#ff5f57"/><path d="M30 34h8v5h-8zM44 34h8v5h-8z" fill="#1e2f50"/></g></svg>', cls: 'ship', lat: 2, lon: 175, edge: -1 });
        const d = h('div.d', null, '2'), cal = stage.overlay(h('div.calpage', null, h('div.m', null, '10月'), d, h('div.t', null, '12:00'))), say = h('div.verdict'); let at = 175;
        const face = (east) => ship.el.querySelector('.b').setAttribute('transform', east ? 'translate(120 0) scale(-1 1)' : '');
        const put = (lon) => {
          if (Math.abs(lon - at) > .01) face(lon > at); const was = at; at = lon; ship.lon = G.wrapLon(lon); sl.set(lon); const v = lon < 180 ? '2' : '1';
          if (d.textContent !== v) { d.textContent = v; cal.classList.remove('flip'); void cal.offsetWidth; cal.classList.add('flip'); say.textContent = lon > was ? '向东过线，日期减一天' : '向西过线，日期加一天'; } stage.touch();
        };
        const sl = slider({ label: '船的位置', min: 175, max: 185, step: .5, value: 175, ticks: [180], marks: [[180, '日界线']], format: (v) => G.formatLon(v, Math.abs(v - Math.round(v)) < .05 ? 0 : 1), onInput: (v) => { stage.tween('ship', 0, () => {}); put(v); } });
        const go = (east) => { const a = east ? 175 : 185, b = east ? 185 : 175; stage.tween('ship', 0, () => {}); at = a; face(east); d.textContent = east ? '2' : '1'; say.textContent = east ? '从东十二区向东行驶' : '从西十二区向西行驶'; put(a); stage.tween('ship', 4.5, (t) => put(a + (b - a) * t)); };
        stage.grab({ reach: 11, xy: () => ship.xy, start: () => stage.tween('ship', 0, () => {}), move(x, y) { const p = stage.pick(x, y); if (p) put(G.clamp((p.lon + 360) % 360, 175, 185)); } });
        shell.controls(say, sl, grid(2, button('向东驶过', () => go(true)), button('向西驶过', () => go(false)))); auto(1.2, () => go(true));
      },
    },
    {
      title: '日界线绕开\n陆地和岛群', text: '<p>为了让同一个地区用同一个日期，日界线避开陆地和岛群，有几处弯折。</p><p>最东处弯到约 150°W。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .2 }); stage.home({ lat: 10, lon: 186, fit: .9, offY: 2 }); const o = paint(12, { real: true }); o.zero.progress(0); corner('走向为示意');
        const m = stage.line({ lon: 180 }, { color: '#ffffff', width: 4, dashed: true, dash: [.035, .03] }), T = [['楚科奇半岛', 66, -173, -9], ['阿留申群岛', 52, -176, 9], ['基里巴斯的岛屿', 2, -157, 13], ['萨摩亚、汤加', -17, -174, -11]].map(([text, lat, lon, dx]) => stage.label({ html: `<svg viewBox="0 0 1 1"><path d="M0 0H${dx}" stroke="#02060f" stroke-width=".8"/><path d="M0 0H${dx}" stroke="#fff" stroke-width=".35"/></svg><b style="transform:translate(${dx > 0 ? `${dx + .6}rem` : `calc(-100% - ${.6 - dx}rem)`},-50%)">${text}</b>`, lat, lon, cls: 'strong dot lead', color: '#8fe3b4', edge: 0 })); // 圆点在实际位置，引线把名字拉到弯折的外侧
        const tn = stage.label({ text: D_NEW, cls: 'tag', color: NEW, textColor: '#2a1a00', lat: 20, lon: 164 }), to = stage.label({ text: D_OLD, cls: 'tag', color: OLD, textColor: '#fff', lat: 20, lon: -160 }); void tn; void to;
        const at = (lat, lon, fit) => () => stage.view({ lat, lon, fit }, 1.4);
        shell.controls(rows([['国际日界线', IDL], ['180° 经线（虚线）', '#ffffff']]), grid(2, button('北段', at(58, 186, 1.7)), button('赤道附近', at(-4, 196, 1.7)), button('南段', at(-37, 186, 1.5)), button('全貌', at(10, 186, .9))), grid(2, toggle('180° 经线', true, (v) => m.fade(v ? 1 : 0)), toggle('弯折的地方', true, (v) => T.forEach((l) => l.show(v)))));
      },
    },
    {
      title: '新的一天\n占全球的比例', text: '<p>从 0 时经线向东到日界线，跨多少经度，新的一天就占全球的几分之几（经度数÷360°）。</p>',
      enter() {
        const { stage, shell } = ctx; stage.setInset({ bottom: 10.8 + 29, top: 0 }); stage.base({ uGrid: .2 }); stage.home({ lat: 72, lon: 120, fit: .86 }); stage.axis({ len: 1.15 });
        const o = paint(.01); tags(o, { lat: 34 }); stage.line({ lon: 120 }, { color: C_LAT, width: 5 }); stage.label({ text: '120°E', lat: 54, lon: 120, cls: 'small', color: C_LAT, edge: 0 }); const card = formula(['180° 地方时', '0 时经线', '新的一天', '占全球']);
        const sl = slider({ label: '北京时间', min: 1, max: 24, step: 1, value: 12, ticks: [4, 12, 24], marks: [[12, '8:00'], [24, '20:00']], format: bjText, onInput: (v) => { stage.tween('grow', 0, () => {}); put(v); card.put(C.dateSteps(v)); } });
        const put = (u) => { o.put(u); cur.u = u; shell.redrawFlat(); }, play = (u) => () => { const a = o.u; sl.set(u); card.play(C.dateSteps(u)); stage.tween('grow', 2.4, (t) => put(a + (u - a) * t)); };
        shell.controls(sl, grid(2, button('占 1/4', play(6)), button('占 1/2', play(12)), button('占 3/4', play(18)), button('全球同一天', play(24)))); play(6)();
      },
    },
  ],
};
