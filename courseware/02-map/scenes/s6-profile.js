import { h, button, segmented, slider } from '../../../shared/shell/ui.js';
import { tintCanvas } from '../../../shared/terrain/tint.js';
import { contourSvg } from '../../../shared/terrain/map.js';
import { ctx, num, own, note, overlay, animate, after, playback, touchArea, clamp } from '../common.js';
import { M, K, LAYERS, LOOK, prepareMountain, enterMountain, leaveMountain, lineColor, contours, sheet } from '../mountain.js';
import { SIZE } from '../sites.js';
import { planMap } from '../planmap.js';
import { BLOCKS, ATLAS, loadBlocks, blockTint, legend, legendSvg } from '../atlas.js';
import { loadWorld, worldCanvas, worldHref, readAt, at } from '../world.js';

const TOP = { az: 0, el: 90, fit: .84, fov: 4 }, A = [200, 1872], B = [4400, 1872], RED = '#e0383e';
const exagText = (x) => `竖直放大约 ${x < 8 ? Math.round(x * 10) / 10 : Math.round(x / 5) * 5} 倍`;
/** 剖面线和各条等高线的交点 */
function crossings(P, step = 100) { const r = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], lo = Math.min(a.h, b.h), hi = Math.max(a.h, b.h); for (let l = Math.ceil(lo / step) * step; l < hi; l += step) { const t = (l - a.h) / (b.h - a.h); r.push({ l, d: a.d + (b.d - a.d) * t, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); } } return r.sort((p, q) => p.d - q.d); }
const curve = (P, X, Y) => P.map((p) => `${X(p.d).toFixed(1)} ${Y(p.h).toFixed(1)}`).join('L');

let lineAB = [A.slice(), B.slice()]; // 现在剖切的位置，平面图页照着画
/** 演示区里的剖面小图。竖直放大 1.5 倍；线太长、横向要压缩时，按实际比例标倍数 */
function chartSvg(P) {
  const k = 560 / SIZE, L = P[P.length - 1].d, x0 = 84, Y = (e) => 296 - (e - 1400) * k * 1.5, X = (d) => x0 + d * Math.min(k, 600 / L), hs = P.map((p) => p.h), vx = Math.round(1.5 * Math.max(1, k * L / 600) * 10) / 10, T = (x, t) => `<text x="${x}" y="336" font-size="36" font-weight="700" fill="#ff8a80" text-anchor="middle">${t}</text>`; let g = ''; for (let e = 1500; e <= 2700; e += 300) g += `<path d="M${x0} ${Y(e)}H${Math.max(X(L), 300)}" stroke="rgba(255,255,255,.22)" stroke-width="2"/><text x="${x0 - 10}" y="${Y(e)}" font-size="30" fill="#c9d6ea" text-anchor="end" dominant-baseline="central">${e}</text>`;
  return `<svg viewBox="0 0 700 388">${g}<path d="M${curve(P, X, Y)}L${X(L)} 296L${x0} 296Z" fill="#c98a55"/><path d="M${curve(P, X, Y)}" fill="none" stroke="#ffe3b0" stroke-width="5"/>${T(x0, 'A')}${T(X(L), 'B')}<text x="692" y="380" font-size="31" fill="#a9b8d0" text-anchor="end">最高 ${Math.round(Math.max(...hs))} 米，最低 ${Math.round(Math.min(...hs))} 米，竖直放大 ${vx} 倍</text></svg>`;
}

/** 课本画法：上面等高线图，下面剖面图，竖直对齐。返回 SVG 字符串，各部分有 id 供逐步显示 */
function drawing([a, b] = lineAB, done = true) {
  const P = M.field.profile(a, b, 400), D = P[400].d, hs = P.map((p) => p.h), lo = Math.floor(Math.min(...hs) / 100) * 100 - 100, hi = Math.ceil(Math.max(...hs) / 100) * 100, x0 = 170, full = 1000, k = Math.min(full / D, .357, 430 / (hi - lo)), W = D * k, top = 40, H = 340, base = 830, vx = Math.max(1, Math.min(1.5, Math.floor(4300 / ((hi - lo) * k)) / 10)), v = k * vx, X = (d) => x0 + d * k, Y = (e) => base - (e - lo) * v, ly = top + H / 2, tilt = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, C = crossings(P); let grid = '', pts = '', drops = '', dots = ''; let lastLab = -99;
  for (let e = lo; e <= hi; e += 100) grid += `<path d="M${x0} ${Y(e)}h${W}" stroke="#b9c4d2" stroke-width="${e % 200 ? 1 : 2}"/>${e % 200 ? '' : `<text x="${x0 - 14}" y="${Y(e)}" font-size="30" fill="#1c2b40" text-anchor="end" dominant-baseline="central">${e}</text>`}`;
  for (const c of C) { const x = X(c.d); pts += `<g class="pt"><circle cx="${x}" cy="${ly}" r="8" fill="${RED}" stroke="#fff" stroke-width="3"/>${x - lastLab > 72 ? `<text x="${x}" y="${ly - 22}" font-size="29" font-weight="700" fill="${RED}" stroke="#fbfaf4" stroke-width="8" paint-order="stroke" text-anchor="middle">${c.l}</text>` : ''}</g>`; if (x - lastLab > 72) lastLab = x; drops += `<path class="dr" d="M${x} ${ly}V${Y(c.l)}" stroke="${RED}" stroke-width="2.500" stroke-dasharray="7 6" fill="none"/>`; dots += `<circle class="dt" cx="${x}" cy="${Y(c.l)}" r="8" fill="${RED}" stroke="#fff" stroke-width="3"/>`; }
  const o = done ? '' : ' opacity="0"', T = (x, y, t, a = 'middle') => `<text x="${x}" y="${y}" font-size="38" font-weight="700" fill="${RED}" stroke="#fbfaf4" stroke-width="9" paint-order="stroke" text-anchor="${a}" dominant-baseline="central">${t}</text>`;
  return `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg"><rect width="1260" height="912" fill="#fbfaf4"/><svg x="${x0}" y="${top}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g transform="translate(0 ${H / 2}) scale(${k / K}) rotate(${-tilt}) translate(${-a[0] * K} ${-a[1] * K})">${contours()}</g></svg><rect x="${x0}" y="${top}" width="${W}" height="${H}" fill="none" stroke="#1c2b40" stroke-width="3"/>
${grid}<path d="M${x0} ${Y(hi)}V${base}h${W}" fill="none" stroke="#1c2b40" stroke-width="3"/><text x="${x0 - 14}" y="${Y(hi) - 24}" font-size="30" fill="#1c2b40" text-anchor="end">海拔（米）</text><text x="${x0 + full}" y="${base + 58}" font-size="30" fill="#56677f" text-anchor="end">等高距 100 米，剖面图竖直放大 ${vx} 倍</text>
<g id="p4"${o}><path d="M${curve(P, X, Y)}L${X(P[P.length - 1].d)} ${base}L${x0} ${base}Z" fill="#dfae69" opacity=".55"/></g><g id="p3"${o}>${drops}</g><path id="p1" d="M${x0} ${ly}h${W}" stroke="${RED}" stroke-width="5" fill="none"${o}/><g id="p2"${o}>${pts}</g><g id="p3b"${o}>${dots}</g><path id="p5" d="M${curve(P, X, Y)}" fill="none" stroke="#8a4a1e" stroke-width="6" stroke-linejoin="round"${o}/>${T(x0 - 26, ly, 'A')}${T(x0 + W + 26, ly, 'B')}${T(x0 - 2, base + 34, 'A')}${T(x0 + W + 26, base, 'B')}</svg>`;
}
/** 不属于这一层的地方压暗 */
function mask(f, i) { const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), lo = i ? LAYERS.levels[i - 1] : -1e9, hi = i < LAYERS.levels.length ? LAYERS.levels[i] : 1e9; for (let b = 0, k = 0; b < n; b++) for (let a = 0; a < n; a++, k += 4) { const e = f.at((a + .5) / n * SIZE, (b + .5) / n * SIZE); im.data[k] = 8; im.data[k + 1] = 16; im.data[k + 2] = 32; im.data[k + 3] = e >= lo && e < hi ? 0 : 190; } g.putImageData(im, 0, 0); return c; }
let tintUrl = ''; const tintImg = () => tintUrl || (tintUrl = tintCanvas(M.field, { bands: LAYERS, w: 800, strength: .45 }).toDataURL('image/jpeg', .9));

/** 换成一块样地 */
function block(b, { land = true, top = false } = {}) { const { view } = M; view.setImage(null); view.setField(land ? b.land : b.field, { exag: b.exag, base: land ? Math.max(-260, b.field.min) : -6600, floor: land ? -900 : -7400, bands: ATLAS }); view.look({ image: 0, tint: 1, line: 0, water: 0, exag: b.exag, dim: 1, over: 0, mark: 0, base: land ? Math.max(-260, b.field.min) : -6600, floor: land ? -900 : -7400 }, 0); Object.assign(view.rig, top ? TOP : { az: b.az, el: 38, fit: 1.02, fov: 24, tx: 0, ty: 0, tz: 0, offX: 0, offY: 0 }); }
function mountainAgain() { const { view } = M; if (view.field !== M.field) enterMountain({ bands: LAYERS }); view.uniforms.uStep.value = 100; view.uniforms.uBold.value = 500; view.show(true); }
const blockSheet = (b, depth) => { const m = b.m.km, W = 860, H = Math.min(820, W * m[1] / m[0]), w = H * m[0] / m[1]; return `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg"><image href="${blockTint(b).toDataURL('image/jpeg', .9)}" x="34" y="34" width="${w}" height="${H}" preserveAspectRatio="none"/>${depth ? `<g transform="translate(34 34)">${contourSvg(b.field, { size: w, levels: [-1000, -2000, -3000, -4000, -5000, -6000], color: '#123f73', halo: '#dcecf9', tol: 2000, minLen: 2e5, font: 24, gap: 95 }).svg.replace(/>-(\d+)<\/text>/g, '>$1</text>')}</g>` : ''}<rect x="34" y="34" width="${w}" height="${H}" fill="none" stroke="#1c2b40" stroke-width="3"/><g transform="translate(924 34)"><text y="36" font-size="36" font-weight="700" fill="#1c2b40">海拔（米）</text>${legendSvg(ATLAS, { y: 64, step: 50 })}</g></svg>`; };
const worldSheet = () => `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg"><text x="34" y="62" font-size="38" font-weight="700" fill="#1c2b40">世界海陆地形（分层设色）</text><image href="${worldHref()}" x="34" y="90" width="1192" height="596" preserveAspectRatio="none"/><rect x="34" y="90" width="1192" height="596" fill="none" stroke="#1c2b40" stroke-width="3"/>${ATLAS.colors.map((c, i) => `<rect x="${34 + i * 99.3}" y="730" width="99.3" height="54" fill="${c}" stroke="#1c2b40" stroke-width="1.500"/>${i ? `<text x="${34 + i * 99.3}" y="822" font-size="27" fill="#1c2b40" text-anchor="middle">${String(ATLAS.levels[i - 1]).replace('-', '−')}</text>` : ''}`).join('')}<text x="34" y="874" font-size="28" fill="#56677f">海拔（米），海平面以下为负数。内陆湖泊没有单独画出。</text></svg>`;
let shown = BLOCKS[0]; const atRow = (y) => [[A[0], y], [B[0], y]];

export default {
  title: '分层设色和剖面图', card: '分层设色<br>和剖面图', question: '沿一条线切下去，看地形的起伏。',
  prepare: () => Promise.all([prepareMountain(), loadBlocks(), loadWorld()]),
  enter() { enterMountain(); }, leave() { M.view.uniforms.uStep.value = 100; M.view.uniforms.uBold.value = 500; leaveMountain(); },
  flat(step) {
    if (step < 3) return drawing(step === 1 ? [A, B] : lineAB);
    if (step === 3) return sheet('分层设色', { back: `<image href="${tintImg()}" width="1000" height="1000"/>`, side: `<text y="92" font-size="30" fill="#1c2b40">海拔（米）</text>${legendSvg(LAYERS, { y: 116, step: 62 })}` });
    if (step === 4) return worldSheet(); return step === 5 ? blockSheet(BLOCKS[0], true) : blockSheet(shown);
  },
  steps: [
    {
      title: '沿一条直线切开，\n断面就是剖面', text: '<p>沿 AB 线把山切开，从侧面看到的断面，就是<b>地形剖面图</b>。哪里高、哪里低、哪里陡，一眼就能看出来。</p>',
      enter() {
        mountainAgain(); const { view, field } = M, chart = overlay(h('div.chart.solo')); view.setInset({ right: 64 }); view.look({ ...LOOK.photo, line: .8 }, .5); lineColor('#fff3d6'); view.home({ ...TOP, fit: 1.08 }); let y = A[1];
        const rule = view.line([[0, 0, 0], [0, 0, 1]], { color: RED, width: 8, through: 1 }), T = ['A', 'B'].map((t) => view.label({ html: `<b>${t}</b>`, cls: 'mark', color: RED, textColor: '#fff', x: 0, y: 0, through: true }));
        const put = (cut = y) => { lineAB = atRow(y); const P = field.profile(...lineAB, 240); rule.set(P.map((p) => [p.x, p.y])); T[0].move(A[0], y); T[1].move(B[0], y); if (cut < SIZE) view.setCut([0, cut], [SIZE, cut]); else view.setCut(null); chart.innerHTML = chartSvg(P); };
        const SIDE = { az: 0, el: 22, fit: 1.2, fov: 24, ty: .24 }, open = () => { view.home(SIDE, 2.2); view.tween('slice', 2.2, (t) => put(SIZE - (SIZE - y) * t)); }, stop = after(2, open), ready = () => { stop(); if (view.cut) { view.tween('slice', 0, () => {}); return; } view.home(SIDE, 1.2); };
        const s = slider({ label: '切在哪里', min: 720, max: 3880, step: 20, value: y, format: () => '', ends: ['北', '南'], onInput: (v) => { ready(); pb.seek((3880 - v) / 3160); y = v; put(); } }), pb = playback('从南往北切过去', 12, (t) => { ready(); y = 3880 - 3160 * t; s.set(y); put(); });
        put(SIZE); ctx.shell.controls(s, pb);
      },
    },
    {
      title: '剖面图的\n四步画法', text: '<p>可以连着看，也可以一步一步点。</p>',
      enter() {
        const { shell } = ctx; M.view.show(false); const el = overlay(h('div.paper', { html: drawing([A, B], false) })), q = (s) => el.querySelector(s), all = (s) => [...el.querySelectorAll(s)], tips = ['在图上画一条直线 AB。', '找出直线和等高线的交点，读出每个点的海拔。', '从每个交点垂直向下，按海拔在方格里点出来。', '把这些点用平滑的线连起来。'], say = h('p.tip.big', null, '');
        let halt = () => {}; const bar = (s, f) => { halt = animate(s, f); own({ remove: halt }); }, reveal = (list, t) => list.forEach((x, i) => { x.style.opacity = i < t * list.length ? 1 : 0; });
        const set = (n) => { // 前面的直接画完，当前这一步放动画
          halt(); say.textContent = tips[n - 1]; const op = (s, v) => { q(s).style.opacity = v; }; op('#p1', n >= 1 ? 1 : 0); op('#p2', n >= 2 ? 1 : 0); op('#p3', n >= 3 ? 1 : 0); op('#p3b', n >= 3 ? 1 : 0); op('#p4', n >= 4 ? 1 : 0); op('#p5', n >= 4 ? 1 : 0);
          const line = q('#p1'), cv = q('#p5'), L = 1000, C = cv.getTotalLength(); line.style.strokeDasharray = L; line.style.strokeDashoffset = 0; cv.style.strokeDasharray = C; cv.style.strokeDashoffset = 0; reveal(all('.pt'), 1); reveal(all('.dr'), 1); reveal(all('.dt'), 1);
          if (n === 1) bar(1, (t) => { line.style.strokeDashoffset = L * (1 - t); }); if (n === 2) bar(1.8, (t) => reveal(all('.pt'), t)); if (n === 3) bar(2.6, (t) => { reveal(all('.dr'), t); reveal(all('.dt'), t); }); if (n === 4) bar(2, (t) => { cv.style.strokeDashoffset = C * (1 - t); q('#p4').style.opacity = t; });
          bs.forEach((b, i) => b.classList.toggle('on', i === n - 1));
        };
        let stop = () => {}; const run = () => { stop(); const go = (n) => { set(n); if (n < 4) stop = after([2.2, 3.2, 4][n - 1], () => go(n + 1)); }; go(1); };
        const bs = ['1 画直线', '2 找交点', '3 往下投', '4 连成线'].map((t, i) => button(t, () => { stop(); set(i + 1); })); stop = after(1, run); shell.controls(say, h('div.grid.c2', null, bs), button('连续播放', run, { kind: 'primary', icon: 'play' })); return () => M.view.show(true);
      },
    },
    {
      title: '在图上画一条线，\n就切出一个剖面', text: '<p>用手指在等高线图上画一条直线，也可以拖动两头的 A 和 B。</p>',
      enter() {
        mountainAgain(); const { view, field } = M; view.setInset({ right: 63 }); lineColor('#fff3d6'); view.look({ ...LOOK.photo, line: .8 }); const m = planMap({ peaks: true, cls: 'short', big: true }), chart = overlay(h('div.chart')); let a = A.slice(), b = B.slice(), held = null;
        const rule = view.line([[0, 0, 0], [0, 0, 1]], { color: RED, width: 8, through: .5 }), tagOf = (t) => view.label({ html: `<b>${t}</b>`, cls: 'mark', color: RED, textColor: '#fff', x: 0, y: 0, through: true }), la = tagOf('A'), lb = tagOf('B');
        const put = () => {
          const P = field.profile(a, b, 240); lineAB = [a.slice(0, 2), b.slice(0, 2)]; chart.innerHTML = chartSvg(P);
          m.draw(`<path d="M${a[0] * K} ${a[1] * K}L${b[0] * K} ${b[1] * K}" stroke="#fff" stroke-width="15" stroke-linecap="round"/><path d="M${a[0] * K} ${a[1] * K}L${b[0] * K} ${b[1] * K}" stroke="${RED}" stroke-width="8" stroke-linecap="round"/>${[[a, 'A'], [b, 'B']].map(([p, t]) => `<circle cx="${p[0] * K}" cy="${p[1] * K}" r="34" fill="${RED}" stroke="#fff" stroke-width="5"/><text x="${p[0] * K}" y="${p[1] * K + 2}" font-size="40" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${t}</text>`).join('')}`);
          view.setCut(a, b); rule.set(P.map((p) => [p.x, p.y, p.h + 4])); la.move(...a); lb.move(...b);
        };
        const turn = (d) => view.home({ az: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI, el: 24, fit: 1.5, ty: .3, offX: 0 }, d), c1 = (v) => clamp(v, 60, SIZE - 60);
        m.on({ down(x, y) { const d = (p) => Math.hypot(p[0] - x, p[1] - y); held = d(a) < 330 && d(a) <= d(b) ? a : d(b) < 330 ? b : null; if (!held) { held = 'new'; held = [c1(x), c1(y), 1]; } },
          move(x, y) { if (!held) return; x = c1(x); y = c1(y); if (held[2]) { if (Math.hypot(x - held[0], y - held[1]) < 500) return; a = [held[0], held[1]]; b = [x, y]; held = b; } else { const o = held === a ? b : a; if (Math.hypot(x - o[0], y - o[1]) < 500) return; held[0] = x; held[1] = y; } put(); },
          up() { if (held && !held[2]) turn(.9); held = null; } });
        put(); turn(1.4); ctx.shell.controls(button('南北方向切', () => { a = [2700, 300]; b = [2700, 4300]; put(); turn(1); }), button('东西方向切', () => { a = A.slice(); b = B.slice(); put(); turn(1); }));
      },
    },
    {
      title: '分层设色：\n给高度涂上颜色', text: '<p>按高度分层，每一层涂一种颜色（这里每 200 米一层），并附上图例，高低就一目了然。</p><p>点图例里的颜色，看它在哪里。</p>',
      enter() {
        mountainAgain(); const { view, field } = M; view.setInset({ right: 38 }); lineColor('#8a4a1e'); view.look({ ...LOOK.tint, tint: 0 }, .5); view.home(TOP); view.tween('fill', .3, () => view.look({ tint: 1 }, 1.6), { delay: 1.3 });
        const lg = legend(LAYERS, { onPick(i) { view.drape(i < 0 ? null : mask(field, i), 1); } }); overlay(h('div.side-lg', null, lg)); ctx.shell.controls(segmented([['top', '俯视'], ['side', '侧看']], 'top', (v) => view.home(v === 'top' ? TOP : { az: -24, el: 38, fit: 1 }, 1.4)));
      },
    },
    {
      title: '蓝色越深，\n海水越深', text: '<p>这是世界海陆地形图。陆地按海拔涂色，海洋按深度涂色。</p><p>点图上任何一处，读出海拔或深度。</p>',
      enter() {
        M.view.show(false); const cv = worldCanvas(), mark = h('div.wpin'), box = h('div.world', null, cv, mark), bar = h('div.wbar', { html: `<svg viewBox="0 0 1240 108">${ATLAS.colors.map((c, i) => `<rect x="${20 + i * 100}" y="4" width="100" height="50" fill="${c}"/>${i ? `<text x="${20 + i * 100}" y="92" font-size="28" fill="#e9f0fb" text-anchor="middle">${String(ATLAS.levels[i - 1]).replace('-', '−')}</text>` : ''}`).join('')}</svg>` });
        overlay(h('div.world-wrap', null, box, bar, h('div.wnote', { html: '海拔（米），海平面以下为负数。内陆湖泊没有单独画出。<br>读数是约 20 千米见方的平均值，所以山峰和海沟的读数比最高、最深处的数值小。' }))); for (const [t, la, lo, s] of [['太平洋', 5, -165, 1], ['大西洋', 24, -46, 1], ['印度洋', -22, 78, 1], ['北冰洋', 82, 178, 1], ['亚洲', 48, 92], ['欧洲', 52, 24], ['非洲', 12, 18], ['大洋洲', -25, 134], ['北美洲', 46, -103], ['南美洲', -12, -58], ['南极洲', -80, 90]]) { const [u, v] = at(la, lo); box.append(h('span.wname', { class: s ? 'sea' : '', style: { left: `${u * 100}%`, top: `${v * 100}%` } }, t)); }
        const names = ctx.shell.on('labels', () => box.classList.toggle('noname', !ctx.shell.labels)); box.classList.toggle('noname', !ctx.shell.labels);
        const go = (u, v) => { u = clamp(u, 0, .9999); v = clamp(v, 0, .9999); const { kind, e } = readAt(u, v), low = kind === 'low'; mark.style.left = `${u * 100}%`; mark.style.top = `${v * 100}%`; mark.className = `wpin show${u > (low ? .5 : .75) ? ' left' : ''}${v < .12 ? ' low' : ''}`; mark.innerHTML = `<span>${kind === 'lake' ? '湖泊' : kind === 'sea' ? `深约 ${num(-e)} 米` : low ? `海拔约 −${num(-e)} 米（低于海平面的陆地）` : `海拔约 ${num(e)} 米`}</span>`; };
        const trip = [['太平洋西部的海沟', 11.35, 142.2], ['太平洋中部', 0, -150], ['南美洲西岸的安第斯山脉', -15.5, -70], ['亚马孙平原', -4, -63], ['青藏高原', 33, 90]], where = h('p.tip.big', null, ''), see = (i) => { where.textContent = trip[i][0]; go(...at(trip[i][1], trip[i][2])); };
        touchArea(box, { down: tap, move: tap }); function tap(u, v) { pb.seek(0); where.textContent = ''; go(u, v); } const pb = playback('依次看五个地方', 15, (t) => see(Math.min(4, Math.floor(t * 5))), { auto: 1.4 }); see(0); ctx.shell.controls(where, pb); return () => { names(); M.view.show(true); };
      },
    },
    {
      title: '等深线密集，\n海底坡度陡', text: '<p>海洋里，把深度相同的各点连起来，就是<b>等深线</b>。这里每 1 000 米画一条。</p><p>和等高线一样：等深线密集，坡度陡；稀疏，坡度缓。数值表示海洋的深浅。</p>',
      enter() {
        const { view } = M, b = BLOCKS[0], f = b.field; view.show(true); view.setInset(); block(b, { land: false, top: true }); view.home({ ...TOP, fit: 1.9, tx: -.62, tz: .3 }, 0); view.uniforms.uStep.value = 1000; view.uniforms.uBold.value = 5000; lineColor('#123f73'); view.look({ line: 1, lineMin: -6400, lineMax: -500 }, .6);
        let trench = null; for (const [l, y] of [[-1000, .4], [-2000, .5], [-3000, .6], [-4000, .7], [-5000, .8], [-6000, .6]]) { const c = f.contour(l).sort((p, q) => q.len - p.len)[0].pts.reduce((m, p) => (Math.abs(p[1] - y * f.height) < Math.abs(m[1] - y * f.height) ? p : m)); view.label({ text: String(-l), cls: 'elev plain blue', x: c[0], y: c[1], e: l, through: true }); }
        [['海沟', .33, .5]].forEach(([t, u]) => { let m = [0, 0, 1e9]; for (let i = 5; i < f.w * .7; i++) for (let j = Math.round(f.h * .66); j < f.h - 20; j++) { const v = f.data[j * f.w + i]; if (v < m[2]) m = [i * f.dx, j * f.dy, v]; } trench = view.label({ text: t, cls: 'tag up', color: '#1f66b5', textColor: '#fff', x: m[0], y: m[1], through: true, shown: false }); });
        const FLAT = { ...TOP, fit: 1.9, tx: -.62, tz: .3 }, SIDE = { az: -42, el: 24, fit: 1.2, fov: 24, ty: .05 }, show = (v) => { view.home(v === 'a' ? FLAT : SIDE, 2.4); trench.show(v === 'b'); }, seg = segmented([['a', '俯视'], ['b', '侧看']], 'a', (v) => { stop(); show(v); }), stop = after(3, () => { seg.put('b'); show('b'); }); ctx.shell.controls(seg);
        note(`南美洲西岸附近的海底，${exagText(b.exag)}`); return () => { view.uniforms.uStep.value = 100; view.uniforms.uBold.value = 500; };
      },
    },
    {
      title: '五种基本地形', text: '<p>看颜色，也看起伏。山地、高原、平原、盆地在竖直方向用同一把尺，可以互相比较高低。</p><p>丘陵起伏小，竖直方向再拉高到 3 倍，才看得清。</p>',
      enter() {
        const { view } = M; view.show(true); view.setInset({ right: 36 }); const cap = overlay(h('div.land-cap')), say = overlay(h('div.stage-note')); overlay(h('div.side-lg', null, legend(ATLAS, { from: 4 }))); let top = false; const clue = h('p.tip.big');
        const show = (b) => { shown = b; block(b, { top }); view.home(top ? { ...TOP, fit: .8 } : { az: b.az, el: 38, fit: 1.02 }, .01); view.touch(); cap.innerHTML = `<b>${b.t}</b>${b.how}`; clue.textContent = `看颜色：${b.clue}。`; say.textContent = `${b.name}，宽约 ${num(Math.round(b.m.km[0] / 10) * 10)} 千米，${exagText(b.exag)}${b.up ? `（按另外四块的尺只有${exagText(b.exag / b.up).slice(4)}）` : ''}`; ctx.shell.redrawFlat(); if (!top) view.view({ az: b.az + 24 }, 5, { easing: (t) => t * (2 - t) }); };
        ctx.shell.controls(clue, segTwo(BLOCKS.map((b) => [b, b.t]), BLOCKS[0], show), segmented([['3', '立体'], ['2', '俯视']], '3', (v) => { top = v === '2'; view.home(top ? { ...TOP, fit: .8 } : { az: shown.az, el: 38, fit: 1.02 }, 1.2); })); show(BLOCKS[0]);
      },
    },
  ],
};
/** 两列的单选 */
function segTwo(items, v, f) { const bs = items.map(([x, t]) => button(t, () => { if (v === x) return; v = x; paint(); f(x); })), paint = () => bs.forEach((b, i) => b.classList.toggle('on', items[i][0] === v)); paint(); return h('div.grid.c3', null, bs); }
