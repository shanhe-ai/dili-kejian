// 气旋和反气旋的平面图：俯视的等压线和气流，中心的剖面。
import { text, line, arrow, svg, SIGN_T, cloudSvg, INK, RED, BLUE, SOFT } from './section.js';
import { streamline, RINGS } from './core.js';
export { text, line, arrow, svg, SIGN_T, INK };
const R = 4.2, NAME = { low: '气旋', high: '反气旋' }, HEMI = { N: '北半球', S: '南半球' };
/** 俯视：等压线、数值、螺旋气流。r：外圈半径 */
export function vplan(type, hemi, { cx = 320, cy = 440, r = 270, flow = true, k = 1, fs = Math.max(30 * r / 350, 28), cs = Math.max(r / 350, .8), nums = type === 'low' ? [1000, 1005, 1010] : [1030, 1025, 1020] } = {}) {
  const low = type === 'low', c = low ? RED : BLUE, z = r / 350; let o = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${low ? '#fdeee6' : '#e8f1fb'}"/>`;
  const ring = (q) => { const p = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, d = q / R * r / (1 + .05 * Math.cos(2 * a + .6) + .025 * Math.cos(3 * a)); p.push(`${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`); } return `<path d="M${p.join('L')}Z" fill="none" stroke="${INK}" stroke-width="${3.5 * Math.max(z, .8)}"/>`; };
  o += RINGS.map(ring).join('');
  if (flow) for (let i = 0; i < 6; i++) { const p = streamline(type, hemi, i * Math.PI / 3 + .2, .97, .27, k).map(([x, y]) => [cx + x * r, cy - y * r]); o += arrow(p, { c, w: 7 * z, head: 30 * z }); }
  const a = .62; if (fs && nums) RINGS.forEach((q, i) => { const d = q / R * r * .97; o += text(cx + d * Math.cos(a), cy - d * Math.sin(a) * 1.0, String(nums[i]), { size: fs, w: 600, halo: true }); });
  return o + `<circle cx="${cx}" cy="${cy}" r="${34 * cs}" fill="${c}"/>` + text(cx, cy + 1, low ? '低' : '高', { size: 46 * cs, w: 700, c: '#fff' });
}
/** 剖面：近地面水平气流、中心垂直气流、云雨或晴天 */
export function vsect(type, { x = 660, y = 170, w = 560, h = 560, hor = true, ver = true, wx = true } = {}) {
  const low = type === 'low', c = low ? RED : BLUE, cx = x + w / 2, g = y + h - 46, z = Math.min(w / 560, h / 420, 1), W = 11 * z, H = 34 * z;
  let o = `<rect x="${x}" y="${y}" width="${w}" height="${g - y}" fill="${low ? '#eef2f6' : '#e8f4fd'}"/><rect x="${x}" y="${g}" width="${w}" height="24" fill="#d9c9a3"/>` + line(x, g, x + w, g, INK, 5);
  if (wx && low) { for (let i = 0; i < 13; i++) { const a = cx - 150 * z + i * 25 * z; if (Math.abs(a - cx) < 32 * z) continue; for (let q = y + h * .42; q < g - 60 * z; q += 34 * z) o += line(a, q + (i % 2) * 12 * z, a - 5 * z, q + 16 * z + (i % 2) * 12 * z, BLUE, 4 * z + .5); } o += cloudSvg(cx - 105 * z, y + h * .30, 1.15 * z) + cloudSvg(cx + 105 * z, y + h * .30, 1.15 * z) + cloudSvg(cx, y + h * .25, 1.5 * z); }
  if (wx && !low) { const sx = x + w - 74 * z, sy = y + 70 * z; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; o += line(sx + 42 * z * Math.cos(a), sy + 42 * z * Math.sin(a), sx + 58 * z * Math.cos(a), sy + 58 * z * Math.sin(a), '#f0a020', 6 * z); } o += `<circle cx="${sx}" cy="${sy}" r="${31 * z}" fill="#f7b733"/>`; }
  if (hor) for (const s of [-1, 1]) { const a = cx + s * w * .45, b = cx + s * 46 * z; o += arrow(low ? [[a, g - 32 * z], [b, g - 32 * z]] : [[b, g - 32 * z], [a, g - 32 * z]], { c, w: W, head: H }); }
  if (ver) { const t = y + h * (low ? .44 : .14), b = g - 76 * z; o += arrow(low ? [[cx, b], [cx, t]] : [[cx, t], [cx, b]], { c, w: W * 1.5, head: H * 1.45 }); }
  return o + text(cx, g + 44 * Math.max(z, .7) , low ? '低压' : '高压', { size: 34, w: 700, c });
}
/** 俯视和剖面放在一起。on：{ h, v, w } 显示哪几样；nums：等压线数值，null 不写；sky：天气怎样写 */
export function vfig(type, hemi, on, title = `${HEMI[hemi]}的${NAME[type]}`, { nums, sky = type === 'low' ? '多阴雨' : '多晴朗' } = {}) {
  const low = type === 'low', rows = [on.h && (low ? '水平：辐合' : '水平：辐散'), on.v && (low ? '垂直：上升' : '垂直：下沉'), on.w && `天气：${sky}`].filter(Boolean).join('　');
  return svg(vplan(type, hemi, { cx: 320, cy: 440, r: 285, flow: !!on.h, nums }) + text(320, 766, '俯视', { size: 32, w: 600, c: SOFT }) + vsect(type, { x: 660, y: 190, w: 560, h: 500, hor: on.h, ver: on.v, wx: on.w }) + text(940, 766, '剖面', { size: 32, w: 600, c: SOFT }) + (rows ? text(630, 828, rows, { size: 36, w: 700, c: low ? RED : BLUE }) : '') + SIGN_T(), on.h || on.v || on.w ? title : `${low ? '低压' : '高压'}中心的等压线`);
}
