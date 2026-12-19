// 五种地形部位：名称、判读方法、颜色，以及同时画到平面图和立体图上的高亮。
import { SIZE, PEAKS, SADDLES, RIDGES, VALLEYS, CLIFFS } from './sites.js';
export const FORMS = {
  山峰: { c: '#e5484d', how: '等高线闭合，数值从四周向中间增大' },
  山脊: { c: '#f08a24', how: '等高线弯曲部分向低处凸出' },
  山谷: { c: '#2b8be6', how: '等高线弯曲部分向高处凸出' },
  鞍部: { c: '#8e5bd6', how: '两侧的山脊、山谷等高线近似对称' },
  陡崖: { c: '#c2257a', how: '等高线重叠' },
};
const TYPES = Object.keys(FORMS);
const a = (hex, v) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${v})`;
/** 把若干种部位画在 canvas 上（1024 × 1024，铺满整幅图）。only 可以只画其中几处，例如 { 山脊: ['R1'] } */
export function paint(types, { grow = 1, only = {}, strong = .62 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), k = 1024 / SIZE; g.lineCap = g.lineJoin = 'round';
  const ok = (t, id) => !only[t] || only[t].includes(id);
  const stroke = (P, col, w, t = grow) => {
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const end = L[L.length - 1] * t; g.beginPath(); g.moveTo(P[0][0] * k, P[0][1] * k);
    for (let i = 1; i < P.length; i++) { if (L[i] <= end) g.lineTo(P[i][0] * k, P[i][1] * k); else { const q = (end - L[i - 1]) / (L[i] - L[i - 1]); g.lineTo((P[i - 1][0] + (P[i][0] - P[i - 1][0]) * q) * k, (P[i - 1][1] + (P[i][1] - P[i - 1][1]) * q) * k); break; } }
    g.lineWidth = w; g.strokeStyle = col; g.stroke();
  };
  for (const t of types) {
    const col = FORMS[t].c;
    if (t === '山峰') PEAKS.slice(0, 3).filter((p) => ok(t, p.id)).forEach((p) => { g.beginPath(); g.arc(p.x * k, p.y * k, 46 * grow, 0, 7); g.fillStyle = a(col, strong * .8); g.fill(); g.lineWidth = 7; g.strokeStyle = col; g.stroke(); });
    if (t === '鞍部') SADDLES.slice(0, only.鞍部 ? 2 : 1).forEach((p) => { g.save(); g.translate(p.x * k, p.y * k); g.rotate(.1); g.beginPath(); g.ellipse(0, 0, 46 * grow, 34 * grow, 0, 0, 7); g.fillStyle = a(col, strong); g.fill(); g.lineWidth = 7; g.strokeStyle = col; g.stroke(); g.restore(); });
    const list = { 山脊: RIDGES, 山谷: VALLEYS, 陡崖: CLIFFS }[t]; if (list) list.filter((r) => ok(t, r.id)).forEach((r) => { stroke(r.path, a(col, strong), t === '陡崖' ? 56 : 38); if (t !== '陡崖') stroke(r.path, col, 9); });
  }
  return c;
}
/** 标注位置：[{ t, x, y }] */
export const spots = (types = TYPES) => [{ t: '山峰', x: PEAKS[2].x, y: PEAKS[2].y }, { t: '山脊', x: 1900, y: 700 }, { t: '山谷', x: 2850, y: 1500 }, { t: '鞍部', x: SADDLES[0].x, y: SADDLES[0].y }, { t: '陡崖', x: CLIFFS[0].x, y: CLIFFS[0].y }].filter((s) => types.includes(s.t));
