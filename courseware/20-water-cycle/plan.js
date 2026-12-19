// 课本和试卷上的水循环平面示意图。每个箭头是一个环节，可以只亮其中几个，也可以换成编号。
import { svg, text, arrow, line, INK, SOFT } from '../../shared/globe/diagram.js';
import { SIGN } from './common.js';

/** key：环节；cyc：属于哪几种循环（1 海陆间，2 陆地内，3 海上内）；at：文字的位置 */
export const ARROWS = [
  { key: 'evap', name: '蒸发', pts: [[1010, 566], [1010, 300]], at: [1010, 258], cyc: [1] },
  { key: 'move', name: '水汽输送', pts: [[930, 190], [520, 190]], at: [725, 146], cyc: [1] },
  { key: 'rain', name: '降水', pts: [[452, 226], [452, 372]], at: [530, 300], cyc: [1] },
  { key: 'river', name: '地表径流', pts: [[500, 448], [604, 512], [700, 540], [852, 572]], at: [790, 506], cyc: [1] },
  { key: 'soak', name: '下渗', pts: [[570, 520], [570, 628]], at: [636, 606], cyc: [1] },
  { key: 'ground', name: '地下径流', pts: [[486, 672], [640, 694], [880, 704]], at: [690, 742], cyc: [1] },
  { key: 'plant', name: '植物蒸腾', pts: [[664, 452], [664, 272]], at: [700, 232], cyc: [2] },
  { key: 'inUp', name: '蒸发', pts: [[130, 528], [130, 290]], at: [130, 248], cyc: [2] },
  { key: 'inRain', name: '降水', pts: [[236, 270], [236, 452]], at: [272, 250], cyc: [2] },
  { key: 'seaUp', name: '蒸发', pts: [[1100, 566], [1100, 300]], at: [1086, 258], cyc: [3] },
  { key: 'seaRain', name: '降水', pts: [[1190, 300], [1190, 560]], at: [1190, 258], cyc: [3] },
];
export const CYC = [null, { name: '海陆间循环', c: '#d8362f' }, { name: '陆地内循环', c: '#2c8a3e' }, { name: '海上内循环', c: '#1f78c1' }];
const BASE = `<path d="M30 548Q90 560 150 548T250 500L316 396L352 430L396 322L432 372L470 420Q540 486 604 520T860 574L960 640L1230 668V800H30Z" fill="#ead9b8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M862 574H1230V666L960 638Z" fill="#a9d3ee"/><path d="M862 574H1230" stroke="#3f86b8" stroke-width="4"/><path d="M372 388L396 322L432 372L420 384L406 370L392 392Z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M30 636Q220 628 380 612T862 580" fill="none" stroke="#3f86b8" stroke-width="3" stroke-dasharray="12 8"/><path d="M30 760Q300 730 560 752T1230 780V800H30Z" fill="#b59f80"/><path d="M96 548a44 12 0 0 1 76 -1z" fill="#6db4e0"/>`;
const tree = (x, y) => `<path d="M${x} ${y}v-20" stroke="#7a5a38" stroke-width="5"/><circle cx="${x}" cy="${y - 34}" r="18" fill="#62a24b" stroke="#2c6a2c" stroke-width="2"/>`;
const TREES = tree(612, 518) + tree(640, 526) + tree(668, 532) + tree(62, 550) + tree(196, 530);
/** show：画哪些环节；hi：强调的环节；color：按循环着色；num：用编号代替名字 */
export function cycleSvg({ show = ['evap', 'move', 'rain', 'river', 'soak', 'ground', 'plant'], hi = null, color = false, num = false, title = '水循环示意图', dim = [], names = true, note = SIGN } = {}) {
  const list = ARROWS.filter((a) => show.includes(a.key)), body = list.map((a, i) => {
    const on = hi ? hi.includes(a.key) : true, c = color ? CYC[a.cyc[0]].c : on && hi ? '#d8362f' : '#1f5f9c', o = dim.includes(a.key) || (hi && !on) ? .34 : 1;
    const t = num ? (on ? `<circle cx="${a.at[0]}" cy="${a.at[1]}" r="30" fill="#d8362f"/>${text(a.at[0], a.at[1], 'ABCDEFGHIJ'[i], { size: 38, w: 700, c: '#fff' })}` : '') : names ? text(a.at[0], a.at[1], a.name, { size: 33, w: 700, halo: true, c: color ? c : INK }) : '';
    return `<g opacity="${o}">${arrow(a.pts, { c, w: on && hi ? 11 : 8, head: 30 })}</g><g opacity="${o < 1 && !num ? .5 : 1}">${t}</g>`;
  }).join('');
  return svg(BASE + TREES + text(1120, 622, '海洋', { size: 32, w: 600, c: '#1b5d8c' }) + text(330, 560, '陆地', { size: 32, w: 600, c: '#7a5a2c' }) + body + text(1230, 872, note, { size: 28, c: SOFT, anchor: 'end' }), title);
}
export { line };
/** 离 (x, y) 最近的箭头或名称，太远时返回 null */
export function nearest(x, y, keys, far = 70) {
  let best = null, d0 = far; for (const a of ARROWS) { if (!keys.includes(a.key)) continue; let d = Math.hypot((a.at[0] - x) * .6, a.at[1] - y); for (let i = 1; i < a.pts.length; i++) { const [p, q] = a.pts[i - 1], [r, s] = a.pts[i], u = r - p, v = s - q, t = Math.min(1, Math.max(0, ((x - p) * u + (y - q) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(p + u * t - x, q + v * t - y)); } if (d < d0) { d0 = d; best = a.key; } } return best;
}
