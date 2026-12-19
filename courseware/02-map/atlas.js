// 世界海陆地形和五种地形样块（场景 6 用；世界地形图场景 2 也用）
import { Field, loadField } from '../../shared/terrain/field.js';
import { ATLAS, tintCanvas } from '../../shared/terrain/tint.js';
import { h, button } from '../../shared/shell/ui.js';
import { num } from './common.js';
import meta from './assets/meta.json';
import andes from './assets/andes.png';
import kazakh from './assets/kazakh.png';
import brazil from './assets/brazil.png';
import amazon from './assets/amazon.png';
import congo from './assets/congo.png';

/** 五块真实地形。竖直方向统一：1000 米都画成一样高，所以各块的竖直放大倍数不同。只有丘陵例外：起伏小，再拉高到 up 倍才看得清，画面上要写明 */
const V = .045; // 每 1000 米在画面里的高度（地形长边是 2）
export const BLOCKS = [
  { t: '山地', name: '安第斯山脉中段', url: andes, m: meta.andes, how: '海拔较高，起伏大，坡度陡', clue: '颜色深浅变化快，高低相间，呈长条状', az: -30 },
  { t: '丘陵', name: '哈萨克丘陵', url: kazakh, m: meta.kazakh, how: '海拔较低，起伏不大，坡度和缓', clue: '大片浅绿色里夹着一块块浅黄色，没有特别高的地方', az: -20, up: 3 },
  { t: '高原', name: '巴西高原', url: brazil, m: meta.brazil, how: '海拔较高，内部起伏不大，边缘比较陡', clue: '大片都是较高处的颜色，到边缘才很快变低', az: 35 },
  { t: '平原', name: '亚马孙平原', url: amazon, m: meta.amazon, how: '海拔较低，地面平坦', clue: '大片都是表示低处的绿色', az: -12 },
  { t: '盆地', name: '刚果盆地', url: congo, m: meta.congo, how: '四周高，中间低', clue: '四周是较高处的颜色，中间是较低处的颜色', az: -18 },
];
let job = null;
export const loadBlocks = () => job || (job = Promise.all(BLOCKS.map(async (b) => {
  b.field = await loadField(b.url, { ...b.m, width: b.m.km[0] * 1000, height: b.m.km[1] * 1000 }); const f = b.field, m = Math.max(f.width, f.height); b.exag = V / 2 * m / 1000 * (b.up || 1);
  b.land = f.min < -200 ? new Field({ w: f.w, h: f.h, data: f.data.map((v) => Math.max(-260, v)), width: f.width, height: f.height }) : f; // 看陆地时不需要画出整个海底
})));
export const blockTint = (b) => b.tint || (b.tint = tintCanvas(b.field, { bands: ATLAS, w: 960, relief: b.exag, strength: .5 }));

/** 图例。onPick(i) 收到点中的色带，再点一次收到 -1 */
export function legend(bands, { onPick, from = 0, to = bands.colors.length, unit = '海拔（米）', sea = false } = {}) {
  let on = -1; const rows = []; for (let i = to - 1; i >= from; i--) { const lo = bands.levels[i - 1], hi = bands.levels[i], t = hi === undefined ? `${num(lo)} 以上` : lo === undefined ? `${num(hi)} 以下` : `${neg(lo)}～${neg(hi)}`; const b = button('', () => { if (!onPick) return; on = on === i ? -1 : i; rows.forEach((r) => r.classList.toggle('on', r.i === on)); onPick(on); }, { cls: 'lg' }); b.i = i; b.innerHTML = `<i style="background:${bands.colors[i]}"></i><span>${t}</span>`; rows.push(b); }
  return h('div.legend', { class: onPick ? 'live' : '' }, h('div.lg-t', null, unit), rows);
}
const neg = (v) => num(v).replace('-', '−');
/** 平面图里的图例（SVG，宽约 330） */
export function legendSvg(bands, { from = 0, to = bands.colors.length, y = 100, step = 52 } = {}) {
  let s = ''; for (let i = to - 1, k = 0; i >= from; i--, k++) { const lo = bands.levels[i - 1], hi = bands.levels[i], t = hi === undefined ? `${num(lo)} 以上` : lo === undefined ? `${neg(hi)} 以下` : `${neg(lo)}～${neg(hi)}`; s += `<rect x="0" y="${y + k * step}" width="62" height="${step - 8}" fill="${bands.colors[i]}" stroke="#1c2b40" stroke-width="1.500"/><text x="78" y="${y + k * step + 32}" font-size="29" fill="#1c2b40">${t}</text>`; } return s;
}
export { ATLAS };
