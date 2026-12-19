import { h, button, segmented, slider } from '../../../shared/shell/ui.js';
import { ctx, overlay, playback, touchArea, clamp } from '../common.js';
import { contourSvg, pathOf } from '../../../shared/terrain/map.js';
import { loadField } from '../../../shared/terrain/field.js';
import meta from '../assets/meta.json';
import demUrl from '../assets/mountain.png';
import imgUrl from '../assets/mountain.jpg';
import earthUrl from '../../../shared/assets/earth_day_july.jpg';
import legendData from '../assets/legend.json';
import { SIZE, PEAKS } from '../sites.js';
import { EDGE, project, unproject, dirOf, bearing } from '../calc.js';

const R = Math.PI / 180, K = 1000 / SIZE;
const YOU = '#ffc846', THEY = '#5ccbff';
let field = null, polar = {};
async function load() {
  const earth = new Image(); await Promise.all([loadField(demUrl, { ...meta.mountain, width: SIZE }).then((f) => { field = f; }), new Promise((ok, bad) => { earth.onload = ok; earth.onerror = () => bad(new Error('影像加载失败')); earth.src = earthUrl; })]);
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(earth, 0, 0, 2048, 1024); const src = g.getImageData(0, 0, 2048, 1024).data; polar = { n: polarMap(src, 1), s: polarMap(src, -1) };
}
/** 以极点为中心的图，把等距圆柱影像重新投影 */
const N = 1000;
function polarMap(src, s) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data;
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, r = Math.hypot(x, y); if (r > 1) continue; const { lat, lon } = unproject(x, y, s), u = ((lon + 180) / 360 * 2048 - .5 + 2048) % 2048, v = clamp((90 - lat) / 180 * 1024 - .5, 0, 1022.99), a = u | 0, b = v | 0, p = u - a, q = v - b, a1 = (a + 1) % 2048; for (let m = 0; m < 3; m++) d[k + m] = (src[(b * 2048 + a) * 4 + m] * (1 - p) + src[(b * 2048 + a1) * 4 + m] * p) * (1 - q) + (src[((b + 1) * 2048 + a) * 4 + m] * (1 - p) + src[((b + 1) * 2048 + a1) * 4 + m] * p) * q; d[k + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}

const arrow = (x, y, a, len, c, t, o = {}) => { const ex = x + Math.sin(a * R) * len, ey = y - Math.cos(a * R) * len, tx = x + Math.sin(a * R) * (len + 36), ty = y - Math.cos(a * R) * (len + 36); return `<g${o.dim ? ' opacity=".85"' : ''}><path d="M${x} ${y}L${ex} ${ey}" stroke="rgba(8,16,32,.6)" stroke-width="15"/><path d="M${x} ${y}L${ex} ${ey}" stroke="${c}" stroke-width="8"/><g transform="translate(${ex} ${ey}) rotate(${a})"><path d="M0-22L16 12L0 4L-16 12Z" fill="${c}" stroke="rgba(8,16,32,.6)" stroke-width="3"/></g>${t ? `<text x="${tx}" y="${ty}" font-size="46" font-weight="700" fill="${c}" stroke="rgba(8,16,32,.8)" stroke-width="10" paint-order="stroke" text-anchor="middle" dominant-baseline="central">${t}</text>` : ''}</g>`; };
const spot = (p, t, c) => `<g transform="translate(${p[0]} ${p[1]})"><circle r="32" fill="${c}" stroke="#fff" stroke-width="6"/><text y="1" font-size="40" font-weight="700" fill="#14202f" text-anchor="middle" dominant-baseline="central">${t}</text></g>`;
/** 指向标：箭头指北 */
const compass = (x, y, a, r = 74) => `<g transform="translate(${x} ${y})"><circle r="${r + 14}" fill="rgba(251,250,244,.94)" stroke="#1c2b40" stroke-width="4"/><g transform="rotate(${a})"><path d="M0 ${-r + 34}L22 ${r - 12}L0 ${r - 30}Z" fill="#1c2b40"/><path d="M0 ${-r + 34}L-22 ${r - 12}L0 ${r - 30}Z" fill="#fff" stroke="#1c2b40" stroke-width="4"/><g transform="translate(0 ${-r + 14}) rotate(${-a})"><text font-size="38" font-weight="700" fill="#d8362f" text-anchor="middle" dominant-baseline="central">北</text></g></g></g>`;
/** 影像地图：方框内影像可以转动 */
function photo(cls = '') { const img = h('img', { src: imgUrl, draggable: 'false', alt: '' }), svg = h('div.dir-svg'), el = overlay(h('div.dir', { class: cls }, h('div.dir-face', null, img, svg))); return { el, face: el.firstChild, turn(a) { img.style.transform = `rotate(${a}deg)${a % 360 ? ' ' : ''}`; }, draw(s) { svg.innerHTML = `<svg viewBox="0 0 1000 1000">${s}</svg>`; } }; }
function drag(face, pts, put, ok = () => true) { let i = null; touchArea(face, { down(u, v) { const d = pts.map((p) => Math.hypot(p[0] - u * 1000, p[1] - v * 1000)); i = d.indexOf(Math.min(...d)); if (d[i] > 110) i = null; }, move(u, v) { if (i === null) return; const q = [clamp(u * 1000, 45, 955), clamp(v * 1000, 45, 955)]; if (!ok(q, i)) return; pts[i] = q; put(); }, up() { i = null; } }); }
/** 写在图下面的一句话 */
const sayLine = () => overlay(h('div.dir-say.show'));

// ---------- 图例 ----------
const W = '#2b7fd0';
const SYM = {
  山峰: '<path d="M60 22L86 66H34Z" fill="#1c2b40"/>',
  常年河: `<path d="M8 62C30 30 50 74 72 44S100 34 112 22" fill="none" stroke="${W}" stroke-width="7"/>`,
  时令河: `<path d="M8 62C30 30 50 74 72 44S100 34 112 22" fill="none" stroke="${W}" stroke-width="7" stroke-dasharray="16 9"/>`,
  湖泊: `<path d="M22 46C20 24 54 18 76 24S108 44 94 60S24 72 22 46Z" fill="#a9d6f2" stroke="${W}" stroke-width="5"/>`,
  沙漠: `<g fill="#c07a2c">${[[24, 30], [44, 24], [66, 30], [88, 24], [32, 46], [54, 42], [76, 46], [98, 42], [22, 62], [44, 60], [66, 63], [88, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</g>`,
  沼泽: `<path d="M20 28h34M66 28h34M34 46h52M20 64h34M66 64h34" stroke="${W}" stroke-width="6"/>`,
  铁路: '<path d="M8 46H112" stroke="#1c2b40" stroke-width="14"/><path d="M12 46H108" stroke="#fff" stroke-width="8" stroke-dasharray="17 17"/>',
  公路: '<path d="M8 58C40 58 56 32 112 32" fill="none" stroke="#c9483b" stroke-width="8"/>',
  长城: '<path d="M8 58H26V38H44V58H62V38H80V58H98V38H112" fill="none" stroke="#1c2b40" stroke-width="6"/>',
  港口: '<g fill="none" stroke="#1c2b40" stroke-width="6" stroke-linecap="round"><circle cx="60" cy="19" r="7"/><path d="M60 27V74M44 38H76M32 54C34 68 48 75 60 75S86 68 88 54"/></g>',
  机场: '<path d="M60 12c4 0 6 6 6 13v12l30 18v8L66 54v14l9 7v5l-15-4l-15 4v-5l9-7V54L24 63v-8l30-18V25c0-7 2-13 6-13z" fill="#1c2b40"/>',
};
const ABOUT = {
  山峰: '黑色小三角形，旁边的数字是海拔。', 常年河: '蓝色实线。河里一年到头都有水。', 时令河: '蓝色虚线。一年里只有一部分时间有水。', 湖泊: '蓝色线围起来的一片水面。', 沙漠: '一片小点。', 沼泽: '几排蓝色短横线。',
  铁路: '黑白相间的线。', 公路: '红色的线。', 长城: '像城墙垛口一样的折线。', 港口: '船锚的形状。', 机场: '飞机的形状。',
};
const sym = (t) => `<svg viewBox="0 0 120 92">${SYM[t]}</svg>`;
const LAY = { 山峰: 'peak', 等高线: 'ct', 湖泊: 'lake', 常年河: 'river', 公路: 'road', 小路: 'trail' };
const MINI = { ...SYM, 等高线: '<path d="M8 66C30 30 60 70 112 24M8 42C34 12 56 44 92 12" fill="none" stroke="#b4602a" stroke-width="5"/>', 小路: '<path d="M8 58C40 58 56 32 112 32" fill="none" stroke="#7a4d2b" stroke-width="5" stroke-dasharray="14 9"/>' };
const lines = (list, a) => list.map((p) => { const P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]); return `<path d="${pathOf(P, K, false)}" ${a}/>`; }).join('');
function topo() {
  const L = (k) => (Array.isArray(legendData[k][0][0]) ? legendData[k].map((l) => l.flat()) : legendData[k]);
  return `<rect width="1000" height="1000" fill="#f4f2e2"/><g class="ly" data-k="ct">${contourSvg(field, { size: 1000, step: 100, bold: 500, font: 33, gap: 170, halo: '#f4f2e2' }).svg}</g><g class="ly" data-k="river">${lines(L('river'), `fill="none" stroke="${W}" stroke-width="5" stroke-linecap="round"`)}</g><g class="ly" data-k="lake">${lines(L('lake'), `fill="#a9d6f2" stroke="${W}" stroke-width="4"`)}</g><g class="ly" data-k="trail">${lines(L('trail'), 'fill="none" stroke="#7a4d2b" stroke-width="4" stroke-dasharray="12 8"')}</g><g class="ly" data-k="road">${lines(L('road'), 'fill="none" stroke="#c9483b" stroke-width="7"')}</g><g class="ly" data-k="peak">${PEAKS.slice(0, 3).map((p) => `<path d="M${p.x * K} ${p.y * K - 20}l19 33h-38z" fill="#1c2b40" stroke="#f4f2e2" stroke-width="4" paint-order="stroke"/><text x="${p.x * K + 28}" y="${p.y * K + 2}" font-size="38" font-weight="700" fill="#1c2b40" stroke="#f4f2e2" stroke-width="9" paint-order="stroke" dominant-baseline="central">${p.h}</text>`).join('')}</g>`;
}

export default {
  title: '方向和图例', card: '方向<br>和图例', question: '地图上怎样定方向，各种符号表示什么。', prepare: load,
  steps: [
    {
      title: '一般的地图：\n上北下南，\n左西右东', text: '<p>图上没有指向标，也没有经纬网时，就这样定方向。拖动甲或乙，看方向怎样变。</p>',
      enter() {
        const m = photo(), P = [[460, 530], [700, 300]], say = sayLine(); const put = () => { m.draw([0, 45, 90, 135, 180, 225, 270, 315].map((d) => arrow(P[0][0], P[0][1], d, d % 90 ? 120 : 190, d % 90 ? '#c9d6ea' : d ? '#fff' : '#ff6b61', d % 90 ? '' : '北东南西'[d / 90])).join('') + `<path d="M${P[0]}L${P[1]}" stroke="${THEY}" stroke-width="6" stroke-dasharray="16 12"/>` + spot(P[0], '甲', YOU) + spot(P[1], '乙', THEY)); say.innerHTML = `乙在甲的<b>${dirOf(bearing(P[0], P[1]))}</b>方向`; };
        let a0 = null; const pb = playback('乙绕甲走一圈', 12, (t) => { if (t < .02 || !a0) a0 = [bearing(P[0], P[1]) - 360 * t, clamp(Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), 200, 330)]; const a = (a0[0] + 360 * t) * R; P[1] = [clamp(P[0][0] + a0[1] * Math.sin(a), 45, 955), clamp(P[0][1] - a0[1] * Math.cos(a), 45, 955)]; put(); }, { auto: 1.6 });
        put(); drag(m.face, P, () => { pb.seek(0); a0 = null; put(); }, (q, i) => Math.hypot(q[0] - P[1 - i][0], q[1] - P[1 - i][1]) > 90); ctx.shell.controls(pb);
      },
    },
    {
      title: '有指向标时，\n箭头指向北方', text: '<p>先沿指向标的箭头方向定出北，再判断别的方向。转动指向标，东、南、西也跟着转。</p>',
      enter() {
        const m = photo('round'), A = [500, 560], B = [500, 250], say = sayLine(); let a = 0; const norm = (v) => ((v + 180) % 360 + 360) % 360 - 180; // 图怎样转，指向标就怎样转
        const put = () => { m.turn(a); m.draw([0, 90, 180, 270].map((d) => arrow(A[0], A[1], a + d, 190, d ? '#fff' : '#ff6b61', '北东南西'[d / 90])).join('') + `<path d="M${A}L${B}" stroke="${THEY}" stroke-width="6" stroke-dasharray="16 12"/>` + spot(A, '甲', YOU) + spot(B, '乙', THEY) + compass(846, 150, a)); say.innerHTML = `乙在甲的<b>${dirOf(-a)}</b>方向`; s.set(a); };
        const s = slider({ label: '指向标转动', min: -180, max: 180, step: 5, value: a, format: (v) => `${Math.round(v)}°`, ticks: [-135, -90, -45, 0, 45, 90, 135], onInput: (v) => { pb.seek(0); a = v; put(); } }), pb = playback('转动指向标', 13, (t) => { a = norm(405 * t); put(); }, { auto: 1.6 });
        put(); let held = false; touchArea(m.face, { down(u, v) { held = Math.hypot(u * 1000 - 846, v * 1000 - 150) < 170; }, move(u, v) { if (!held) return; pb.seek(0); a = Math.round(bearing([846, 150], [u * 1000, v * 1000]) / 5) * 5; put(); }, up() { held = false; } }); ctx.shell.controls(s, pb);
      },
    },
    {
      title: '有经纬网时：\n经线指示南北，\n纬线指示东西', text: '',
      enter() {
        let s = 1, p = project(58, 100, 1), from = 100; const cv = h('canvas', { width: N, height: N }), svg = h('div.dir-svg'), face = h('div.dir-face', null, cv, svg), el = overlay(h('div.dir.polar', null, face)); const C = (q) => [500 + q[0] * 480, 500 + q[1] * 480];
        const base = () => { const g = cv.getContext('2d'); g.clearRect(0, 0, N, N); g.drawImage(s > 0 ? polar.n : polar.s, 20, 20, 960, 960); };
        const put = () => {
          let net = ''; for (let l = 45; l < 90; l += 15) net += `<circle cx="500" cy="500" r="${(90 - l) / (90 - EDGE) * 480}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.500"/>`; for (let o = 0; o < 360; o += 30) { const [x, y] = C(project(s * EDGE, o, s)); net += `<path d="M500 500L${x} ${y}" stroke="#fff" stroke-opacity=".7" stroke-width="2.500"/>`; }
          const [x, y] = C(p), toPole = Math.atan2(500 - x, -(500 - y)) / R, north = s > 0 ? toPole : toPole + 180, east = north + 90; // 面向北，右手边是东：北极图、南极图都成立
          svg.innerHTML = `<svg viewBox="0 0 1000 1000"><circle cx="500" cy="500" r="480" fill="none" stroke="#e9f0fb" stroke-width="5"/>${net}<circle cx="500" cy="500" r="${Math.hypot(p[0], p[1]) * 480}" fill="none" stroke="#8fe3b0" stroke-width="5"/>${arrow(x, y, north, 120, '#ff6b61', '北')}${arrow(x, y, north + 180, 120, '#fff', '南')}${arrow(x, y, east, 120, '#8fe3b0', '东')}${arrow(x, y, east + 180, 120, '#8fe3b0', '西')}<circle cx="500" cy="500" r="13" fill="#fff" stroke="#1c2b40" stroke-width="4"/><text x="500" y="462" font-size="36" font-weight="700" fill="#1c2b40" stroke="#fff" stroke-width="9" paint-order="stroke" text-anchor="middle">${s > 0 ? '北极点' : '南极点'}</text>${spot([x, y], '甲', YOU)}</svg>`;
        };
        const say = h('p.tip.big'), tell = () => { say.innerHTML = s > 0 ? '从北极上空往下看，图中央是北极点。朝着北极点走，就是<b>向北</b>。' : '从南极上空往下看，图中央是南极点。朝着南极点走是<b>向南</b>，背着它走是<b>向北</b>。'; };
        const pb = playback('沿纬线向东走一圈', 14, (t) => { const { lat, lon } = unproject(p[0], p[1], s); if (t < .01) from = lon; p = project(lat, from + 360 * t, s); put(); }, { auto: 1.6 });
        base(); put(); tell(); touchArea(face, { down: mv, move: mv }); function mv(u, v) { let x = (u * 1000 - 500) / 480, y = (v * 1000 - 500) / 480; const r = Math.hypot(x, y); if (r < .18) return; pb.seek(0); const k = Math.min(1, .8 / r); p = [x * k, y * k]; put(); }
        ctx.shell.controls(say, h('p.tip', null, '拖动甲，看它的四个方向。'), segmented([[1, '北极附近'], [-1, '南极附近']], 1, (v) => { s = v; pb.seek(0); base(); put(); tell(); }), pb);
      },
    },
    {
      title: '图例和注记', text: '<p><b>图例</b>：说明地图上各种符号的含义。</p><p><b>注记</b>：地图上的文字和数字，例如山峰旁的海拔。</p><p>点右边的图例，看它在图上哪里。</p>',
      enter() {
        const face = h('div.dir-face', { html: `<div class="dir-svg"><svg viewBox="0 0 1000 1000">${topo()}${compass(905, 95, 0, 60)}<g class="ly" data-k="bar"><rect x="14" y="892" width="330" height="86" rx="10" fill="#f4f2e2" opacity=".92"/><path d="M40 950v12h217.400v-12" fill="none" stroke="#1c2b40" stroke-width="5"/><text x="40" y="936" font-size="34" font-weight="600" fill="#1c2b40" stroke="#f4f2e2" stroke-width="8" paint-order="stroke" text-anchor="middle">0</text><text x="257" y="936" font-size="34" font-weight="600" fill="#1c2b40" stroke="#f4f2e2" stroke-width="8" paint-order="stroke" text-anchor="middle">1 千米</text></g></svg></div>` }), el = overlay(h('div.dir.topo', null, face)); let on = '';
        const bs = Object.keys(LAY).map((t) => { const b = button('', () => { on = on === t ? '' : t; bs.forEach((q) => q.classList.toggle('on', q === b && !!on)); face.querySelectorAll('.ly').forEach((g) => { g.style.opacity = !on || g.dataset.k === LAY[on] ? 1 : .13; }); }, { cls: 'lg' }); b.innerHTML = `<i class="sy"><svg viewBox="0 0 120 92">${MINI[t]}</svg></i><span>${t}</span>`; return b; });
        overlay(h('div.sym-lg', null, h('div.legend.live.paperlg', null, h('div.lg-t', null, '图例'), bs)));
      },
    },
    {
      title: '常见的地图符号', text: '<p>点一个符号，看它表示什么。不同地图的符号可能不一样，以图例为准。</p>',
      enter() {
        const names = Object.keys(SYM), card = h('div.sym-info'), cells = names.map((t, i) => h('button.sym-cell', { type: 'button', html: `${sym(t)}<span>${t}</span>`, onClick: () => { pb.seek(i / names.length); put(i); } })); overlay(h('div.sym-wall', null, cells)); let at = -1;
        const put = (i) => { if (i === at) return; at = i; cells.forEach((c, k) => c.classList.toggle('on', k === i)); card.innerHTML = `<i>${sym(names[i])}</i><b>${names[i]}</b><p>${ABOUT[names[i]]}</p>`; };
        const pb = playback('逐个看一遍', 26, (t) => put(Math.min(names.length - 1, Math.floor(t * names.length))), { auto: 1.6 }); put(0); ctx.shell.controls(card, pb);
      },
    },
  ],
};
