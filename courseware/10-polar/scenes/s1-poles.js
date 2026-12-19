import { h, button, toggle, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { clamp, D2R } from '../../../shared/globe/geo.js';
import { svg, text, line, arrow, INK, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, panelOn, note, paperMap, preparePaper, fullDir } from '../common.js';
import { disc, loadPole, section, heightAt, discLabel, discLine, arrowHead, route, dragPoint, DISC_VIEW, EX, KM } from '../disc.js';
import { direction, atPole, cutEnds, pointText } from '../calc.js';
import nLand from '../assets/n_land.png'; import sLand from '../assets/s_land.png';

const COLD = '#7cc4ff', NORTH = '#ffb27a', PAIR = { ...DISC_VIEW, fit: .98 };
/** 两块圆盘并排：左边南极，右边北极 */
function two(o = {}) {
  const { stage } = ctx; stage.base(); stage.rig.wide = 2.08; stage.rig.latMin = 18; stage.home({ ...PAIR, ...o.view });
  const s = disc('s', { x: -1.06, size: .98, ...o }), n = disc('n', { x: 1.06, size: .98, ...o });
  const at = (d, y = 1.02) => (v) => { const e = stage.camera.matrixWorld.elements; d.root.getWorldPosition(v); v.x += e[4] * y; v.y += e[5] * y; v.z += e[6] * y; };
  if (o.names !== false) for (const [d, t, c] of [[s, '南极地区', COLD], [n, '北极地区', NORTH]]) stage.label({ text: t, cls: 'name', at: at(d, .98), color: c });
  return { s, n, at };
}
/** 只看一块 */
function one(k, o = {}) {
  const { stage } = ctx; stage.base(); stage.rig.latMin = 18; stage.home({ ...DISC_VIEW, ...o.view }); return disc(k, o);
}
const LAND_N = [['亚洲', 68.5, 112], ['欧洲', 64, 28], ['北美洲', 66.5, -112], ['格陵兰岛', 72, -41], ['北冰洋', 83.5, 178]], LAND_S = [['南极洲', -80.5, 75]];
const placeNames = (d, list) => list.map(([t, la, lo]) => discLabel(d, { text: t, lat: la, lon: lo, cls: /冰洋/.test(t) ? 'sea onice' : 'region', place: true, up: .05 }));

// ---------- 剖面 ----------
const CUT = { s: { deg: 0, ends: ['90°W 一侧', '90°E 一侧'] }, n: { deg: 90, ends: ['0° 一侧', '180° 一侧'] } };
const km = (v) => `${(Math.round(v / 10) * 10).toLocaleString('en-US').replace(/,/g, ' ')} 米`;
function sectionSvg(k, deg, { w, hh, L = 130, R = 24, t = null, paper = false, top = 46 } = {}) {
  const s = section(k, deg), X = (u) => L + (w - L - R) * (u + 1) / 2, bot = 30, Y = (z) => top + (4600 - z) / (4600 + 5400) * (hh - top - bot), P = (f, a) => a.map((p) => `${X(p.t).toFixed(1)} ${Y(f(p)).toFixed(1)}`).join('L');
  const c = paper ? { sea: '#bfe0f5', rock: '#d9b98a', ice: '#ffffff', ink: INK, soft: '#56677f', edge: '#4a6d8f' } : { sea: '#2f7fc0', rock: '#a77c5c', ice: '#eaf6ff', ink: '#fff', soft: '#b9c8df', edge: '#8fd0ff' };
  let o = `<path d="M${X(-1)} ${Y(0)}L${X(1)} ${Y(0)}L${X(1)} ${Y(-5400)}L${X(-1)} ${Y(-5400)}Z" fill="${c.sea}"/><path d="M${X(-1)} ${hh}L${P((p) => p.bed, s)}L${X(1)} ${hh}Z" fill="${c.rock}"/>`;
  for (let i = 0; i < s.length;) { if (s[i].th <= 0) { i++; continue; } let j = i; while (j < s.length && s[j].th > 0) j++; const r = s.slice(Math.max(0, i - 1), Math.min(s.length, j + 1)); o += `<path d="M${P((p) => p.top, r)}L${P((p) => p.base, r.slice().reverse())}Z" fill="${c.ice}" stroke="${c.edge}" stroke-width="2"/>`; i = j; }
  for (const z of [4000, 2000, 0, -2000, -4000]) o += `<path d="M${X(-1)} ${Y(z)}H${X(1)}" stroke="${c.ink}" stroke-opacity="${z ? .16 : .6}" stroke-width="2"/><text x="${L - 12}" y="${Y(z)}" font-size="28" fill="${c.soft}" text-anchor="end" dominant-baseline="central">${z ? z : '海平面'}</text>`;
  if (t !== null) {
    const p = s[clamp(Math.round((t + 1) / 2 * (s.length - 1)), 0, s.length - 1)], x = X(p.t), lab = p.th > 0 ? `冰厚约 ${km(p.th)}` : p.bed < 0 ? `海深约 ${km(-p.bed)}` : `海拔约 ${km(p.bed)}`, a = p.th > 0 ? [p.top, p.base] : p.bed < 0 ? [0, p.bed] : [p.bed, 0];
    o += `<path d="M${x} ${top - 20}V${hh}" stroke="#ffc846" stroke-width="2.5" stroke-dasharray="8 7"/><path d="M${x} ${Y(a[0])}V${Y(a[1])}" stroke="#ffb020" stroke-width="9" stroke-linecap="round"/><g transform="translate(${clamp(x, L + 160, w - 170)} ${hh - 40})"><rect x="-150" y="-25" width="300" height="50" rx="10" fill="#ffc846"/><text font-size="30" font-weight="700" fill="#231a02" text-anchor="middle" dominant-baseline="central">${lab}</text></g>`;
  }
  return { body: o, X, Y, s };
}

// ---------- 三项对比 ----------
function thermo(t, c) { const y = (v) => 170 - (v + 40) * 2.6; return `<svg viewBox="0 0 220 260"><rect x="92" y="24" width="36" height="180" rx="18" fill="#f5f8fb"/><circle cx="110" cy="212" r="32" fill="#f5f8fb"/><circle cx="110" cy="212" r="23" fill="${c}"/><rect x="102" y="${y(t)}" width="16" height="${212 - y(t)}" fill="${c}"/>${[0, -10, -20, -30].map((v) => `<path d="M132 ${y(v)}h14" stroke="#b9c8df" stroke-width="3"/><text x="152" y="${y(v)}" font-size="26" fill="#b9c8df" dominant-baseline="central">${v}</text>`).join('')}</svg>`; }
function gauge(a, b) { const y = (v) => 224 - v * .72; return `<svg viewBox="0 0 220 260"><path d="M40 40V224H120V40" fill="rgba(245,248,251,.12)" stroke="#f5f8fb" stroke-width="5"/><rect x="43" y="${y(a)}" width="74" height="${224 - y(a)}" fill="#56a8ff"/>${b ? `<rect x="43" y="${y(b)}" width="74" height="${y(a) - y(b)}" fill="#56a8ff" opacity=".45"/>` : ''}${[0, 100, 200].map((v) => `<path d="M124 ${y(v)}h14" stroke="#b9c8df" stroke-width="3"/><text x="144" y="${y(v)}" font-size="26" fill="#b9c8df" dominant-baseline="central">${v}</text>`).join('')}</svg>`; }
/** 飘过的雪，速度快慢不同 */
function windCanvas(speed) {
  const cv = h('canvas'), g = cv.getContext('2d'), P = Array.from({ length: 70 }, (_, i) => ({ x: (i * .618) % 1, y: (i * .7548 + ((i * 37) % 11) * .031) % 1, k: .6 + ((i * 7) % 13) * .05 }));
  ctx.stage.tick((dt) => { const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== W) { cv.width = W; cv.height = H; } const u = ctx.stage.size.rem / 10; g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(214,232,250,.5)'; g.lineWidth = 3 * u; g.lineCap = 'round';
    g.beginPath(); for (const p of P) { p.x += speed * p.k * dt; if (p.x > 1.1) p.x -= 1.2; const x = W * (.5 + p.x * .6), y = p.y * H; g.moveTo(x, y); g.lineTo(x - speed * p.k * 90 * u, y); } g.stroke(); });
  return cv;
}

export default {
  title: '南极和北极的不同', question: '从上空看，揭开冰层，再切开比一比',
  load: () => Promise.all([loadPole('s'), loadPole('n'), preparePaper('s', sLand), preparePaper('n', nLand)]),
  flat: (i) => {
    if (i === 2) {
      const f = (k, y, t) => { const { body, X } = sectionSvg(k, CUT[k].deg, { w: 1180, hh: 340, paper: true, L: 150 }); return `<g transform="translate(40 ${y})">${body}${text(X(-1) + 10, 20, CUT[k].ends[0], { size: 28, anchor: 'start' })}${text(X(1) - 10, 20, CUT[k].ends[1], { size: 28, anchor: 'end' })}${text(X(0), 20, t, { size: 34, w: 700 })}</g>`; };
      return svg(f('s', 96, '南极：冰盖下面是大陆') + f('n', 446, '北极：海冰下面是海洋') + text(630, 818, '海冰只有几米厚，在这张图上看不出来', { size: 30, w: 700 }) + text(630, 870, '白色是冰，褐色是岩石，蓝色是海水。单位：米。竖直方向夸大了很多倍', { size: 28, c: '#56677f' }), '过极点的剖面图');
    }
    if (i === 3) {
      const rows = [['', '南极地区', '北极地区'], ['主体', '大陆', '海洋'], ['年平均气温', '大部分低于 −25 ℃', '约 −10 ℃'], ['年降水量', '约 50 毫米', '一般 100—250 毫米'], ['风', '年平均风速 17—18 米/秒', '风速远不及南极']]; let s = '';
      rows.forEach((r, j) => r.forEach((t, c) => { const x = [60, 300, 750][c], w = [240, 450, 450][c], y = 130 + j * 132; s += `<rect x="${x}" y="${y}" width="${w}" height="132" fill="${!j || !c ? '#e2ecf5' : '#fff'}" stroke="${INK}" stroke-width="2.5"/>` + text(x + w / 2, y + 66, t, { size: 36, w: !j || !c ? 700 : 500 }); }));
      return svg(s, '南极地区和北极地区的比较');
    }
    const S = paperMap('s', 315, 440, 216), N = paperMap('n', 945, 440, 216); let s = S.svg + N.svg + text(315, 780, '南极地区', { size: 40, w: 700 }) + text(945, 780, '北极地区', { size: 40, w: 700 }) + text(315, 830, '从南极上空看，顺时针自转', { size: 30 }) + text(945, 830, '从北极上空看，逆时针自转', { size: 30 });
    if (i < 4) { const a = S.at(-81, 70), b = N.at(84, 180); s += text(a[0], a[1], '南极洲', { size: 34, w: 700, halo: true }) + text(b[0], b[1] + 6, '北冰洋', { size: 34, w: 700, c: BLUE, halo: true }); for (const [t, la, lo] of [['亚洲', 66, 110], ['欧洲', 65, 30], ['北美洲', 65, -105]]) { const p = N.at(la, lo); s += text(p[0], p[1], t, { size: 30, w: 700, halo: true }); } } else {
      for (const [M, sg] of [[S, -1], [N, 1]]) for (let l = 45; l < 360; l += 90) { const a = M.at(sg * 88, l), b = M.at(sg * 73, l); s += arrow([a, b], { c: RED, w: 6, head: 24 }); const c = M.at(sg * 69, l); s += text(c[0], c[1], sg < 0 ? '北' : '南', { size: 36, w: 700, c: RED, halo: true }); }
    }
    return svg(s + text(630, 884, '红色虚线是极圈', { size: 28, c: '#56677f' }), i < 4 ? '南极地区和北极地区' : '在极点辨方向');
  },
  steps: [
    {
      title: '从极点上空看两极', text: '<p>左边是南极，右边是北极。黄色虚线是<b>极圈</b>。</p><p>看上去，两边都是白茫茫的一片。</p>',
      enter() {
        const { stage, shell } = ctx, t = two({ view: { lat: 84 } }); placeNames(t.s, LAND_S); placeNames(t.n, LAND_N); const ring = [t.s, t.n].map((d) => discLabel(d, { text: d.k === 's' ? '南极圈' : '北极圈', lat: d.k === 's' ? -66.5 : 66.5, lon: d.k === 's' ? -35 : -12, cls: 'deg', up: .02 })); void ring;
        shell.controls(h('p.tip', null, '左右拖动，让它们转起来；上下拖动，换个角度看。'), grid(2, button('正上方看', () => stage.view({ lat: 84 }, 1.2)), button('斜着看', () => stage.view({ lat: 40 }, 1.2))));
        note('南极周围的海冰没有画出；北极海冰为 2026 年 3 月');
      },
    },
    {
      title: '把冰揭开：\n南极是大陆，\n北极是海洋', text: '<p>拖动滑块，可以反复揭开、盖上。</p>',
      enter() {
        const { stage, shell } = ctx, t = two({ view: { lat: 50 } }); let said = false; const tags = [[t.s, '下面是大陆', '#a9c973'], [t.n, '下面是海洋', '#7cc0ee']].map(([d, x, c]) => stage.label({ text: x, cls: 'num', at: t.at(d, -1.0), color: c, textColor: '#10202c', shown: false }));
        const set = (v) => { t.s.peel(v); t.n.peel(v); const on = v > .97; if (on !== said) { said = on; tags.forEach((l) => l.show(on)); } };
        const sl = slider({ label: '揭开冰层', min: 0, max: 100, value: 0, format: (v) => (v < 2 ? '盖着' : v > 97 ? '全部揭开' : '正在揭开'), onInput: (v) => { stage.tween('peel', 0, () => {}); set(v / 100); } });
        const go = (b) => () => { const a = sl.value / 100; stage.tween('peel', 3.2 * Math.abs(b - a) + .2, (k) => { const v = a + (b - a) * k; sl.set(Math.round(v * 100)); set(v); }, { easing: (x) => x }); };
        shell.controls(h('div.keys', null, [['#eaf6ff', '冰'], ['#a9c973', '高于海平面的陆地'], ['#3577ba', '海洋'], ['#3f7d5c', '低于海平面的陆地']].map(([c, x]) => h('div', { style: { '--c': c } }, h('i'), x))), sl, grid(2, button('揭开', go(1), { kind: 'primary' }), button('盖回去', go(0))));
        note(`竖直方向夸大约 ${EX} 倍`); go(1)();
      },
    },
    {
      title: '切开看：冰层\n厚 2 000 多米', text: '<p>南极大陆覆盖着 <b>2 000 多米</b>厚的冰层，有“冰雪高原”之称。</p>',
      enter() {
        const { stage, shell } = ctx, el = h('div.profile'), say = h('div.verdict', null, ''); let k = 's', deg = 0, t = .25, d = null, L = []; stage.overlay(el);
        const draw = () => { const { body, X } = sectionSvg(k, deg, { w: 1240, hh: 370, t, top: 70 }); draw.X = X; el.innerHTML = `<svg viewBox="0 0 1240 370" preserveAspectRatio="none">${body}<text x="620" y="34" font-size="30" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">过${k === 's' ? '南' : '北'}极点的剖面（米）</text></svg>`; const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R), p = heightAt(k, t * c, t * s); mark.p = [t * c, t * s, p]; stage.touch(); };
        const mark = stage.label({ text: '', cls: 'dot', color: '#ffc846', at: (v) => { if (!d || !mark.p) return; const [x, y, p] = mark.p; v.set(x, Math.max(0, p.top) / 1000 / KM * EX + .015, -y); d.spin.localToWorld(v); } });
        const use = (n) => { k = n; if (d) { d.remove(); L.forEach((l) => l.remove()); } stage.base(); stage.rig.latMin = 12; stage.rig.wide = 1.25; stage.home({ lat: 27, lon: -90, fit: 1.2, offY: -17 }); d = disc(k, { net: .3, tall: 2 }); deg = CUT[k].deg; spin.set(deg); d.cut(deg); L = [discLabel(d, { text: k === 's' ? '南极点' : '北极点', lat: k === 's' ? -90 : 90, lon: 0, cls: 'up strong', up: .03 })]; t = k === 's' ? .25 : .02; draw(); turn(0);
          say.textContent = k === 's' ? '冰盖下面是岩石，所以南极以大陆为主体。' : '海冰只是浮在水面上的薄薄一层，图上几乎看不出厚度。北极以海洋为主体。'; };
        const turn = (dur = .6) => stage.view({ lon: -90 + deg }, dur); // 让切面正对观众
        const spin = slider({ label: '转动切面', min: 0, max: 175, step: 5, value: 0, format: (v) => cutEnds(k, v), onInput: (v) => { deg = v; d.cut(v); turn(.3); draw(); } });
        let id = null; const put = (e) => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1240; t = clamp((x - 130) / (1240 - 154) * 2 - 1, -.99, .99); draw(); };
        el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); put(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e); }); const end = (e) => { if (e.pointerId === id) id = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
        panelOn(); note(`竖直方向夸大约 ${EX * 2} 倍`); shell.controls(say, segmented([['s', '切开南极'], ['n', '切开北极']], 's', use), spin, h('p.tip', null, '在剖面图上左右拖动，读出冰厚或海深。')); use('s');
      },
    },
    {
      title: '南极比北极\n冷得多', text: '<p>南极以大陆为主体，北极以海洋为主体，所以南极比北极<b>冷得多</b>。</p>',
      enter() {
        const { stage, shell } = ctx; stage.globe.root.visible = false; panelOn();
        const cell = (k, v, s, pic) => h('div.off', null, pic.nodeType ? pic : h('div', { html: pic, style: { position: 'absolute', right: '1rem', top: '0', height: '100%', width: '26rem' } }), h('div.k', null, k), h('div.v', { html: v }), h('div.s', null, s));
        const R = [
          [cell('年平均气温（大部分地区）', '低于 −25<small>℃</small>', '地球上最寒冷的地区', thermo(-25, '#3f86d8')), cell('年平均气温', '约 −10<small>℃</small>', '海洋夏天储热，冬天放热', thermo(-10, '#56a8ff'))],
          [cell('年降水量', '约 50<small>毫米</small>', '被称为“白色荒漠”', gauge(50)), cell('年降水量', '100—250<small>毫米</small>', '一般情况，比南极多', gauge(100, 250))],
          [cell('年平均风速', '17—18<small>米/秒</small>', '有“风库”之称', windCanvas(1.5)), cell('风', '远不及南极', '风速比南极小得多', windCanvas(.35))],
        ];
        stage.overlay(h('div.versus', null, h('h2', { style: { background: COLD } }, '南极'), h('h2', { style: { background: NORTH } }, '北极'), R.flat()));
        const show = (i, v) => { ts[i].put(v); R[i].forEach((c) => c.classList.toggle('off', !v)); all.set(ts.every((b) => b.state) ? '全部收起' : '全部显示'); }, stop = () => stage.tween('rows', 0, () => {});
        const ts = ['气温', '降水', '风'].map((n, i) => toggle(n, false, (v) => { stop(); show(i, v); })), all = button('全部显示', () => { stop(); const v = ts.some((b) => !b.state); ts.forEach((b, i) => show(i, v)); });
        shell.controls(h('p.tip', null, '点按钮，逐项显示或收起。'), grid(3, ...ts), all); let n = 0; stage.tween('rows', 3.2, (t) => { while (n < 3 && t * 3.2 > .5 + n * 1.1) show(n++, true); }, { easing: (x) => x }); // 打开后逐项出现
      },
    },
    {
      title: '站在南极点上，\n四周都是北', text: '<p>南极点是地球的最南端，从这里往哪边走都是<b>向北</b>。</p><p>反过来，站在北极点，四周都是<b>南</b>。</p>',
      enter() {
        const { stage, shell } = ctx, t = two({ view: { lat: 72 }, net: 1 }); let out = []; for (const [d, x] of [[t.s, '南极点'], [t.n, '北极点']]) discLabel(d, { text: x, lat: d.k === 's' ? -90 : 90, lon: 0, cls: 'dot', color: '#ffc846', up: .02 });
        const walk = (d, w) => { const sg = d.k === 's' ? -1 : 1, c = '#ff7a3c'; for (let l = 0; l < 360; l += 45) { out.push(discLine(d, Array.from({ length: 11 }, (_, i) => [sg * (88.6 - i), l]), { color: c, width: 9 }).grow(1.6), arrowHead(d, [sg * 78, l], [sg * 77, l], c)); if (l % 90 === 45) out.push(discLabel(d, { text: w, lat: sg * 71.5, lon: l, cls: 'strong', color: c, up: .03 })); } };
        const play = () => { out.forEach((l) => l.remove()); out = []; walk(t.s, '北'); walk(t.n, '南'); }; shell.controls(button('再走一遍', play, { icon: 'play' })); play();
      },
    },
    {
      title: '在极地地图上\n看方向', text: '<p>沿<b>经线</b>是南北，沿<b>纬线</b>是东西。地球自转的方向就是东。拖动甲和乙，方向跟着变。</p>',
      enter() { twoPoints(); },
    },
  ],
};

/** 甲、乙两点自由拖动，随时显示乙在甲的哪个方向、怎样走过去 */
function twoPoints() {
  const { stage, shell } = ctx; let k = 's', d = null, lines = [], mark = [];
  const q = h('div.q'), n = h('div.n'), pos = h('div.k'), clear = () => { lines.forEach((l) => l.remove()); lines = []; };
  const show = (dur = 0) => { clear(); const w = direction(A, B); pos.textContent = `甲 ${pointText(A)}　乙 ${pointText(B)}`; if (!w) { q.textContent = '甲和乙几乎重合'; n.textContent = '把它们拖开，再看方向。'; return; } const r = route(d, A, B, dur); lines = r.lines; q.textContent = `${atPole(A) ? `甲在${k === 's' ? '南' : '北'}极点上，四周都是${k === 's' ? '北' : '南'}：` : ''}乙在甲的${fullDir(w)}方向`; n.textContent = `从甲出发，${r.text}，就到乙。`; };
  const use = (pole) => {
    const was = k; k = pole; clear(); mark.forEach((m) => m.remove()); if (d) d.remove(); stage.base(); stage.rig.latMin = 30; stage.home({ ...DISC_VIEW, lat: 88, fit: .9 }, .8); d = disc(k, { net: 1 });
    const s = k === 's' ? -1 : 1, deg = [[0, '0°'], [90, '90°E'], [180, '180°'], [-90, '90°W']].map(([l, t]) => discLabel(d, { text: t, lat: s * 59, lon: l, cls: 'deg', up: .03 }));
    mark = [...deg, discLine(d, Array.from({ length: 13 }, (_, i) => [s * 61.2, 28 + i * 2.2]), { color: '#ff7a3c', width: 9 }), arrowHead(d, [s * 61.2, 54], [s * 61.2, 57], '#ff7a3c'), discLabel(d, { text: '向东自转', lat: s * 64.2, lon: 45, cls: 'strong', color: '#ffb27a', up: .02 })];
    if (was !== k) { A.set(-A.lat, A.lon); B.set(-B.lat, B.lon); } show(.9);
  };
  const put = (a, b) => () => { const s = k === 's' ? -1 : 1; A.set(s * a[0], a[1]); B.set(s * b[0], b[1]); show(.9); };
  const A = dragPoint(() => d, { text: '甲', color: '#ff5f57', lat: -70, lon: -60, onMove: () => show() }), B = dragPoint(() => d, { text: '乙', color: '#ffc846', lat: -80, lon: 60, onMove: () => show() });
  shell.controls(h('div.task', null, pos, q, n), grid(3, button('同一经线', put([68, 120], [82, 120])), button('同一纬线', put([72, -60], [72, 60])), button('斜着走', put([70, -60], [80, 60]))), grid(2, button('走一遍', () => show(1.2), { kind: 'primary', icon: 'play' }), segmented([['s', '南极'], ['n', '北极']], 's', use))); use('s');
}
