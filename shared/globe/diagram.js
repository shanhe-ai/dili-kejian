// 课本式平面示意图（SVG 字符串）。图形由几何关系算出来，不手摆。
// 画布按 1260 × 912 设计，正好铺满演示区的图纸。
import { D2R, llToVec } from './geo.js';

export const INK = '#1c2b40', RED = '#d8362f', BLUE = '#1f78c1', SEA = '#d8ebf6', NIGHT = '#33435c', SUN = '#f0a020', SOFT = '#56677f';
const f1 = (v) => v.toFixed(1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 正射投影的地球。view：从哪个方向看；tilt：地轴向 +X 倾斜的角度；roll：整幅图右倾的角度 */
export function orb({ cx, cy, r, lat = 0, lon = 0, tilt = 0, roll = 0 }) {
  const V = llToVec(lat, lon), R = llToVec(0, lon + 90), U = llToVec(lat + 90 > 90 ? 90 - lat : 90 + lat, lat > 0 ? lon + 180 : lon);
  const ct = Math.cos(tilt * D2R), st = Math.sin(tilt * D2R), cr = Math.cos(roll * D2R), sr = Math.sin(roll * D2R);
  const spin = (v) => [v[0] * ct + v[1] * st, -v[0] * st + v[1] * ct, v[2]];
  const flat = (v) => { const x = dot(v, R), y = dot(v, U); return { x: cx + r * (x * cr + y * sr), y: cy - r * (-x * sr + y * cr), front: dot(v, V) >= -1e-6 }; };
  const at = (la, lo, k = 1) => flat(spin(llToVec(la, lo, k)));
  const run = (pts) => { // 拆成正面（实线）和背面（虚线）
    const out = { front: '', back: '' }; let cur = null;
    pts.forEach((p, i) => {
      const k = p.front ? 'front' : 'back';
      if (k !== cur) { if (cur && i) out[cur] += `L${f1(p.x)} ${f1(p.y)}`; out[k] += `M${f1(p.x)} ${f1(p.y)}`; cur = k; } else out[k] += `L${f1(p.x)} ${f1(p.y)}`;
    });
    return out;
  };
  const draw = (pts, { c = INK, w = 2.5, back = true, dash = '' } = {}) => {
    const q = run(pts);
    return (back && q.back ? `<path d="${q.back}" fill="none" stroke="${c}" stroke-width="${w * .7}" stroke-dasharray="5 7" opacity=".55"/>` : '') + (q.front ? `<path d="${q.front}" fill="none" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>` : '');
  };
  return {
    at, cx, cy, r,
    disc: (fill = SEA) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`,
    rim: (w = 3.5) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK}" stroke-width="${w}"/>`,
    parallel: (la, o) => draw(Array.from({ length: 121 }, (_, i) => at(la, i * 3)), o),
    meridian: (lo, o) => draw(Array.from({ length: 61 }, (_, i) => at(90 - i * 3, lo)), o),
    /** 夜半球。sun：指向太阳的单位向量（不随地轴倾斜而变） */
    night(sun, fill = NIGHT, op = .82) {
      const s = [dot(sun, R), dot(sun, U), dot(sun, V)], m = Math.hypot(s[0], s[1]);
      if (m < 1e-6) return s[2] > 0 ? '' : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${op}"/>`;
      const ux = s[0] / m, uy = s[1] / m, pts = [];
      for (let i = 0; i <= 60; i++) { const a = (i / 60 - .5) * Math.PI, p = -Math.cos(a), q = Math.sin(a); pts.push([p * ux - q * uy, p * uy + q * ux]); }
      for (let i = 60; i >= 0; i--) { const a = (i / 60 - .5) * Math.PI, p = -Math.cos(a) * s[2], q = Math.sin(a); pts.push([p * ux - q * uy, p * uy + q * ux]); }
      return `<path d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(cx + r * (x * cr + y * sr))} ${f1(cy - r * (-x * sr + y * cr))}`).join('')}Z" fill="${fill}" opacity="${op}"/>`;
    },
    /** 地轴，两端伸出 k 倍半径，球内部分画虚线 */
    axis(k = 1.3, c = INK, w = 3.5) {
      const a = at(90, 0, k), n = at(90, 0), s = at(-90, 0), b = at(-90, 0, k), l = (p, q, d) => `<line x1="${f1(p.x)}" y1="${f1(p.y)}" x2="${f1(q.x)}" y2="${f1(q.y)}" stroke="${c}" stroke-width="${d ? w * .6 : w}"${d ? ' stroke-dasharray="6 7"' : ''}/>`;
      return l(a, n) + l(n, s, true) + l(s, b);
    },
  };
}
export const text = (x, y, t, { size = 32, c = INK, anchor = 'middle', w = 500, halo = false } = {}) =>
  `<text x="${f1(x)}" y="${f1(y)}" font-size="${size}" fill="${c}" text-anchor="${anchor}" font-weight="${w}" dominant-baseline="central"${halo ? ' stroke="#f5f8fb" stroke-width="8" paint-order="stroke" stroke-linejoin="round"' : ''}>${t}</text>`;
export const line = (x1, y1, x2, y2, c = INK, w = 2.5, dash = '') => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
/** 带箭头的折线 */
export function arrow(pts, { c = INK, w = 5, head = 20 } = {}) {
  const [a, b] = pts.slice(-2), an = Math.atan2(b[1] - a[1], b[0] - a[0]), ux = Math.cos(an), uy = Math.sin(an);
  const bx = b[0] - ux * head * .8, by = b[1] - uy * head * .8;
  return `<path d="${[...pts.slice(0, -1), [bx, by]].map((p, i) => `${i ? 'L' : 'M'}${f1(p[0])} ${f1(p[1])}`).join('')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`
    + `<path d="M${f1(b[0])} ${f1(b[1])}L${f1(bx - uy * head * .55 - ux * 2)} ${f1(by + ux * head * .55 - uy * 2)}L${f1(bx + uy * head * .55 - ux * 2)} ${f1(by - ux * head * .55 - uy * 2)}Z" fill="${c}"/>`;
}
/** 圆弧箭头，角度按数学习惯（逆时针为正，0° 向右） */
export function arcArrow(cx, cy, rx, ry, a0, a1, o) {
  const p = []; for (let i = 0; i <= 40; i++) { const a = (a0 + (a1 - a0) * i / 40) * D2R; p.push([cx + rx * Math.cos(a), cy - ry * Math.sin(a)]); }
  return arrow(p, o);
}
/** 平行的太阳光线，从右向左 */
export const rays = (x0, x1, ys, c = SUN) => ys.map((y) => arrow([[x0, y], [x1, y]], { c, w: 4, head: 18 })).join('');
export const svg = (body, title = '') => `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg" role="img">${title ? text(630, 62, title, { size: 38, w: 700 }) : ''}${body}</svg>`;
