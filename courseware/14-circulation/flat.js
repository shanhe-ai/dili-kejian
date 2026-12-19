// 教材和试卷上那种平面示意图（SVG 字符串），画布 1260 × 912。图形由角度和纬度算出来，不照着任何一本书描。
import { INK, RED, BLUE, SEA, SOFT, text, line, arrow, svg } from '../../shared/globe/diagram.js';
import { D2R } from '../../shared/globe/geo.js';
import * as M from './model.js';

const LO = '#e2622f', HI = '#2f74cc', LOF = '#fbd3c0', HIF = '#c9def6';
const f1 = (v) => v.toFixed(1);
/** 地球正面图：圆 + 纬线 + 气压带 + 风 + 外圈的环流。o：{ cells: 0/1/3, belts, winds, names, rotate, title, blank } */
export function globeFigure(o = {}) {
  const { cells = 3, belts = true, winds = true, names = true, windNames = winds, rotate = 1, loops = ['low', 'mid', 'high'], at = [0, 30, 60, 90], blow = ['tr', 'we', 'pe'], outer = false, title = '', side = 1 } = o, cx = 520, cy = 486, r = 276, up = 112;
  const y = (la) => cy - r * Math.sin(la * D2R), hw = (la) => r * Math.cos(la * D2R);
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${SEA}"/>`;
  const strip = (a, b, fill) => { const p = []; for (let i = 0; i <= 14; i++) { const l = a + (b - a) * i / 14; p.push([cx + hw(l), y(l)]); } for (let i = 14; i >= 0; i--) { const l = a + (b - a) * i / 14; p.push([cx - hw(l), y(l)]); } return `<path d="M${p.map((q) => q.map(f1).join(' ')).join('L')}Z" fill="${fill}"/>`; };
  let B = cells === 1 ? [{ name: '赤道低压', kind: 'L', lat: [-9, 9] }, { name: '极地高压', kind: 'H', lat: [72, 90] }, { name: '极地高压', kind: 'H', lat: [-90, -72] }]
    : [[0, 'L', '赤道低压带'], [30, 'H', '副热带高压带'], [-30, 'H', '副热带高压带'], [60, 'L', '副极地低压带'], [-60, 'L', '副极地低压带'], [82, 'H', '极地高压带'], [-82, 'H', '极地高压带']].map(([c, kind, name]) => ({ name, kind, lat: Math.abs(c) > 80 ? (c > 0 ? [74, 90] : [-90, -74]) : [c - 5.5, c + 5.5] }));
  if (cells === 3) B = B.filter((b) => at.includes(b.kind === 'H' && Math.max(...b.lat.map(Math.abs)) === 90 ? 90 : Math.round(Math.abs(b.lat[0] + b.lat[1]) / 2)));
  if (belts) for (const b of B) s += strip(...b.lat, b.kind === 'L' ? LOF : HIF);
  const gap = belts && names ? 104 : 0; // 给写在中间的名字让出位置
  for (const la of cells === 1 ? [0] : [0, 30, -30, 60, -60]) for (const k of [-1, 1]) s += line(cx + k * hw(la), y(la), cx + k * gap, y(la), la ? SOFT : RED, la ? 2 : 3.5, la ? '9 8' : '');
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK}" stroke-width="4"/>`;
  for (const la of cells === 1 ? [0, 90, -90] : [0, 30, -30, 60, -60, 90, -90]) if (Math.abs(la) < 90) s += text(cx - hw(la) - 16, y(la) + (la ? 0 : 0), la ? `${Math.abs(la)}°` : '0°', { size: 30, anchor: 'end', c: la ? INK : RED, w: 600 });
  // outer：极地的风在图上只有一小段，箭头一直画到副极地低压带里，这条带的名称固定写在圆外
  if (belts && names) for (const b of B) { const c = (b.lat[0] + b.lat[1]) / 2, yy = y(c); if (Math.abs(c) > 70) continue; if (outer && Math.abs(c) === 60) { s += text(cx - hw(60) - 76, yy, b.name, { size: 29, c: LO, w: 700, anchor: 'end' }); continue; } s += text(cx, yy, b.name, { size: 29, c: b.kind === 'L' ? LO : HI, w: 700 }); }
  if (belts && names && (cells === 1 || at.includes(90))) for (const k of [1, -1]) { const p = [cx - 96, cy - k * (r - 8)]; const yy = cells === 1 ? 34 : 50; s += text(cx - 150, cy - k * (r + yy), cells === 1 ? '极地高压' : '极地高压带', { size: 29, c: HI, w: 700, anchor: 'end' }) + line(cx - 144, cy - k * (r + yy - 4), p[0] + 60, p[1], HI, 2.5); }
  if (winds && cells === 3) for (const [a, b, toE] of [[25, 7, -1], [36, 53, 1], [81, 70, -1]].filter((_, i) => blow.includes(['tr', 'we', 'pe'][i]))) for (const k of [1, -1]) for (const i of [-1, 0, 1]) {
    const pe = a > 60, far = pe && outer, w = far ? 56 : hw(Math.max(a, b)) * (pe ? .58 : .56), x = cx + i * w, dx = rotate * toE * (far ? 18 : pe ? 26 : 34), y0 = far ? cy - k * (Math.sqrt(r * r - (x - dx - cx) ** 2) - 6) : y(k * a), y1 = y(k * (far ? 57.5 : b));
    s += arrow([[x - dx, y0], [x + dx, y1]], { c: INK, w: 5, head: far ? 17 : 20 });
  }
  if (winds && cells === 1) for (const k of [1, -1]) for (const i of [-1, 0, 1]) s += arrow([[cx + i * 70, y(k * 64)], [cx + i * 120, y(k * 16)]], { c: INK, w: 5, head: 20 });
  // 外圈环流，画在右侧
  const pt = (la, hh) => { const R = r + 14 + hh * up; return [cx + side * R * Math.cos(la * D2R), cy - R * Math.sin(la * D2R)]; };
  // 箭头长 36、宽 16，尾部内凹，上升和下沉的箭头在那一段的正中：一眼看出朝哪边
  const loop = (cell, k) => {
    const p = M.streamline(cell, k, 1, { n: 320 }), poly = p.map((e) => pt(e.lat, e.h)); let q = `<path d="M${poly.map((e) => e.map(f1).join(' ')).join('L')}Z" fill="none" stroke="${INK}" stroke-width="3.5"/>`;
    for (const fr of cell.lat[1] - cell.lat[0] > 40 ? [0, .16, .34, .5, .68, .84] : [0, .27, .5, .77]) { const i = Math.floor(fr * 320), a = poly[i], b = poly[i + 2], w = p[i].w, n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / n, uy = (b[1] - a[1]) / n, c = w > 0 ? LO : w < 0 ? HI : INK; q += `<path d="M${f1(a[0] + ux * 24)} ${f1(a[1] + uy * 24)}L${f1(a[0] - ux * 12 - uy * 8)} ${f1(a[1] - uy * 12 + ux * 8)}L${f1(a[0] - ux * 5)} ${f1(a[1] - uy * 5)}L${f1(a[0] - ux * 12 + uy * 8)} ${f1(a[1] - uy * 12 - ux * 8)}Z" fill="${c}"/>`; }
    return q;
  };
  for (const k of [1, -1]) if (cells === 1) s += loop({ lat: [0, 88], rise: 0 }, k); else if (cells === 3) for (const c of M.CELLS) if (loops.includes(c.id)) s += loop(c, k);
  if (names && cells === 3) for (const c of M.CELLS.filter((x) => loops.includes(x.id))) for (const k of [1, -1]) { const hi = c.id === 'high', p = hi ? [cx - 16, cy - k * (r + 92)] : pt(k * (c.lat[0] + c.lat[1]) / 2, 1.2); s += text(p[0] + 6, p[1], c.name, { size: 30, anchor: hi ? 'end' : 'start', w: 600 }); }
  if (names && cells === 1) { const p = pt(45, 1.15), q = pt(0, 1.15); s += text(p[0] + 14, p[1], '高空流向极地', { size: 30, anchor: 'start', w: 600 }) + text(q[0] + 10, q[1] - 22, '赤道受热', { size: 30, anchor: 'start', w: 600, c: LO }) + text(q[0] + 10, q[1] + 22, '空气上升', { size: 30, anchor: 'start', w: 600, c: LO }); }
  if (windNames && names && cells === 3) { // 风带名写在左侧
    for (const [la, a] of [[16, '东北信风带'], [45, '西风带'], [69, '极地东风带'], [-16, '东南信风带'], [-45, '西风带'], [-69, '极地东风带']].filter(([la]) => blow.includes({ 16: 'tr', 45: 'we', 69: 'pe' }[Math.abs(la)]))) { const x = cx - hw(la), po = Math.abs(la) > 60 ? -Math.sign(la) * 26 : 0; s += text(x - 78, y(la) + po, a, { size: 29, anchor: 'end', w: 600 }) + line(x - 72, y(la) + po, x + (po ? 30 : -8), y(la), SOFT, 2); }
  }
  s += text(1236, 884, '示意图，未按真实比例', { size: 28, c: SOFT, anchor: 'end' });
  return svg(s, title);
}

/** 季节移动：冬至日、二分日、夏至日三根柱子并排。移动幅度画得比实际大 */
export function seasonFigure() {
  const X = [250, 590, 930], W = 250, y = (la) => 480 - la * 3.75, D = [['冬至日', -10, -23.5], ['春分日、秋分日', 0, 0], ['夏至日', 10, 23.5]];
  let s = '';
  for (const la of [60, 30, 0, -30, -60]) s += line(150, y(la), 1180, y(la), la ? SOFT : RED, la ? 2 : 4, la ? '9 8' : '') + text(136, y(la), la ? `${Math.abs(la)}°${la > 0 ? 'N' : 'S'}` : '0°', { size: 30, anchor: 'end', c: la ? INK : RED, w: 600 });
  D.forEach(([n, sh, sun], i) => {
    const x = X[i]; s += `<rect x="${x - W / 2 + 30}" y="${y(90)}" width="${W}" height="${y(-90) - y(90)}" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
    for (const [c, k, t] of [[0, 'L', '赤道低压带'], [30, 'H', '副热带高压带'], [-30, 'H', '副热带高压带'], [60, 'L', '副极地低压带'], [-60, 'L', '副极地低压带']]) s += `<rect x="${x - W / 2 + 32}" y="${f1(y(c + sh) - 21)}" width="${W - 4}" height="42" fill="${k === 'L' ? LOF : HIF}"/>` + text(x + 30, y(c + sh), t, { size: 29, c: k === 'L' ? LO : HI, w: 700 });
    for (const k of [1, -1]) s += `<rect x="${x - W / 2 + 32}" y="${k > 0 ? y(90) + 2 : y(-90) - 36}" width="${W - 4}" height="34" fill="${HIF}"/>` + text(x + 30, k > 0 ? y(90) + 19 : y(-90) - 19, '极地高压带', { size: 28, c: HI, w: 700 });
    for (const [a, b, e] of [[25, 8, -1], [38, 52, 1]]) for (const k of [1, -1]) for (const j of [-1, 1]) { const xx = x + 30 + j * 62, dx = e * 26; s += arrow([[xx - dx, y(k * a + sh)], [xx + dx, y(k * b + sh)]], { c: INK, w: 4.5, head: 18 }); }
    s += text(x + 30, 92, n, { size: 34, w: 700 }) + `<circle cx="${x + W / 2 + 52}" cy="${f1(y(sun))}" r="15" fill="#f0a020"/>` + line(x + W / 2 + 34, y(sun), x + W / 2 + 8, y(sun), '#f0a020', 5);
  });
  return svg(`${s}<circle cx="168" cy="878" r="14" fill="#f0a020"/>${text(194, 878, '太阳直射的纬度', { size: 28, anchor: 'start' })}${text(1236, 878, '示意图，移动的幅度画得比实际大', { size: 28, c: SOFT, anchor: 'end' })}`);
}

/** 每个纬度 7 月和 1 月各由谁控制，形成什么气候（北半球大陆西岸）。左边两栏和右边的气候都按场景 5 的理想模式，五段一一对应 */
export function climateFigure() {
  const y = (la) => 830 - la * 12.3, X = [170, 440, 710], w = 250; let s = '';
  let tx = ''; const name = { el: '赤道低压带', 'tr-n': '信风带', 'sh-n': '副热带高压带', 'we-n': '西风带', 'sl-n': '副极地低压带', 'pe-n': '极地东风带' }, fill = { L: LOF, H: HIF, W: '#edf1f6' }, col = { L: LO, H: HI, W: INK };
  [[0, M.seasonOf(6), '7 月'], [1, M.seasonOf(0), '1 月']].forEach(([i, sh, t]) => {
    s += text(X[i] + w / 2, 54, t, { size: 34, w: 700 });
    for (const b of M.BELTS) { let [a, c] = M.rangeOf(b, sh); a = Math.max(0, a); c = Math.min(60, c); if (c - a < .5) continue; s += `<rect x="${X[i]}" y="${f1(y(c))}" width="${w}" height="${f1(y(a) - y(c))}" fill="${fill[b.kind]}" stroke="#fff" stroke-width="3"/>`; if (c - a > 3.5) tx += text(X[i] + w / 2, (y(a) + y(c)) / 2, name[b.id], { size: 29, c: col[b.kind], w: 700 }); }
  });
  s += text(X[2] + 250, 54, '大陆西岸的气候', { size: 34, w: 700 });
  for (const [a, b, i, t] of [[0, 10, 0, '全年受一个气压带控制'], [10, 23.4, 1, '交替控制'], [23.4, 30, 2, '下沉气流或信风，干燥'], [30, 40, 3, '交替控制'], [40, 60, 4, '全年受西风带控制']]) {
    const c = M.CLIMATES[i]; s += `<rect x="${X[2]}" y="${f1(y(b))}" width="500" height="${f1(y(a) - y(b))}" fill="${c.c}" fill-opacity=".3" stroke="#fff" stroke-width="3"/>`;
    const m = (y(a) + y(b)) / 2; tx += text(X[2] + 250, m - 18, c.name, { size: 32, w: 700 }) + text(X[2] + 250, m + 20, t, { size: 28, c: INK });
  }
  for (const la of [0, 10, 23.4, 30, 40, 60]) s += text(150, y(la), la === 23.4 ? '回归线' : `${la}°${la ? 'N' : ''}`, { size: 29, anchor: 'end', w: 600, c: la ? INK : RED }) + line(158, y(la), 1210, y(la), la ? SOFT : RED, la ? 1.6 : 3.5, la ? '6 8' : '');
  return svg(`${s}${tx}${text(1236, 878, '示意图，界线为大致纬度', { size: 28, c: SOFT, anchor: 'end' })}`);
}
