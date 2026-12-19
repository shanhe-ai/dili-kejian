// 等高线地形图（SVG 字符串）。图上坐标：整幅图画进 size × size 的方框，左上角是 (0, 0)。不依赖 three。
export const CONTOUR = '#b4602a'; // 等高线用棕色，地形图的惯例
const f1 = (v) => Math.round(v * 10) / 10;
const P2 = (x, y) => `${f1(x)} ${f1(y)}`;
/** 折线 → SVG 路径，拐角用二次曲线带过。k 是每米多少像素 */
export function pathOf(pts, k, closed) {
  const p = pts.map((q) => [q[0] * k, q[1] * k]), n = p.length; if (n < 4) return p.map((q, i) => (i ? 'L' : 'M') + P2(...q)).join('') + (closed ? 'Z' : '');
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; // 闭合线的首尾是同一个点
  let s = closed ? 'M' + P2(...mid(p[0], p[1])) : 'M' + P2(...p[0]) + 'L' + P2(...mid(p[0], p[1]));
  for (let i = 1; i < n - 1; i++) s += `Q${P2(...p[i])} ${P2(...mid(p[i], p[i + 1]))}`;
  return s + (closed ? `Q${P2(...p[0])} ${P2(...mid(p[0], p[1]))}Z` : 'L' + P2(...p[n - 1]));
}

/** 注记位置：字头朝向高处，尽量正着，线要直，彼此离远一点 */
function labelSpots(field, level, lines, k, { size, placed, gap, font }) {
  const out = [], need = font * 2.4;
  for (const c of lines.slice().sort((a, b) => b.len - a.len)) {
    if (c.len * k < need * 2.6) continue;
    const P = c.pts.map((p) => [p[0] * k, p[1] * k]), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const at = (s) => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; };
    const total = S[S.length - 1]; let best = null, score = -1e9;
    for (let s = need; s < total - need; s += Math.max(4, total / 160)) {
      const m = at(s), a = at(s - need * .5), b = at(s + need * .5); if (m[0] < need || m[1] < font || m[0] > size - need || m[1] > size - font) continue;
      const straight = Math.hypot(a[0] - b[0], a[1] - b[1]) / need, near = placed.reduce((q, r) => Math.min(q, Math.hypot(r[0] - m[0], r[1] - m[1])), 1e9); if (near < gap) continue;
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; const g = field.grad(m[0] / k, m[1] / k, 30), up = [-Math.sin(ang * Math.PI / 180) * -1, -Math.cos(ang * Math.PI / 180)]; // 字头方向
      if (up[0] * g[0] + up[1] * g[1] < 0) ang += 180; ang = ((ang + 540) % 360) - 180;
      const steep = Math.hypot(g[0], g[1]), v = straight * 6 - Math.abs(ang) / 55 - Math.min(3, steep * 1.6) + Math.min(near, 400) / 400; if (straight > .96 && v > score) { score = v; best = { x: m[0], y: m[1], a: ang }; }
    }
    if (best) { out.push(best); placed.push([best.x, best.y]); if (out.length >= 2) break; }
  }
  return out;
}

/**
 * 等高线图层。返回 { svg, levels }。每条线是 <path class="ct" data-l="海拔">，注记是 <text class="ctn" data-l="海拔">。
 * step 等高距；bold 每隔多少米画一条粗线（计曲线）；labels 要标数字的海拔，默认全部
 */
export function contourSvg(field, { size = 1000, step = 100, bold = step * 5, color = CONTOUR, w = 2.6, font = 24, labels = true, tol = 3, minLen = 0, gap = 90, halo = '#fbfaf4', levels } = {}) {
  const k = size / field.width, sets = levels ? levels.map((l) => ({ level: l, lines: field.contour(l, { tol, minLen }) })) : field.contours(step, { tol, minLen }), placed = []; let a = '', b = '';
  for (const { level, lines } of sets) {
    a += `<path class="ct" data-l="${level}" d="${lines.map((c) => pathOf(c.pts, k, c.closed)).join('')}" fill="none" stroke="${color}" stroke-width="${level % bold === 0 ? w * 1.8 : w}" stroke-linejoin="round"/>`;
    if (labels === true || (labels && labels.includes(level))) for (const p of labelSpots(field, level, lines, k, { size, placed, gap, font })) b += `<text class="ctn" data-l="${level}" transform="translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(p.a)})" font-size="${font}" font-weight="600" fill="${color}" stroke="${halo}" stroke-width="${font * .34}" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" dominant-baseline="central">${level}</text>`;
  }
  return { svg: a + b, levels: sets.map((s) => s.level) };
}
/** 比例尺：size 像素的图对应 field.width 米，挑一个整数长度。返回 SVG，左端在 (x, y) */
export function scaleBar(field, { size = 1000, x = 30, y = 960, meters = 1000, color = '#1c2b40', font = 26, halo = '#fbfaf4' } = {}) {
  const L = meters / field.width * size, t = meters >= 1000 ? `${meters / 1000} 千米` : `${meters} 米`;
  const T = (px, s, an = 'middle') => `<text x="${f1(px)}" y="${y - 16}" font-size="${font}" font-weight="600" fill="${color}" stroke="${halo}" stroke-width="7" paint-order="stroke" text-anchor="${an}">${s}</text>`;
  return `<path d="M${x} ${y - 9}v9h${f1(L)}v-9" fill="none" stroke="${halo}" stroke-width="9"/><path d="M${x} ${y - 9}v9h${f1(L)}v-9M${f1(x + L / 2)} ${y - 6}v6" fill="none" stroke="${color}" stroke-width="4"/>${T(x, '0')}${T(x + L, t)}`;
}
