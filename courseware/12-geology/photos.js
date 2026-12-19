// 真实照片。来源和许可见 assets/SOURCES.md；CC BY 的照片必须在画面上署名。
import { h, ctx, overlay } from './common.js';
import { toggle } from '../../shared/shell/ui.js';
/** “看真实照片”开关。list：[{ url, text, by }]，多张并排 */
export function photoToggle(list, label = '看真实照片') {
  let el = null;
  return toggle(label, false, (v) => { if (el) { el.remove(); el = null; } if (v) el = overlay(h(`div.photos.n${list.length}`, null, list.map((p) => h('figure', null, h('img', { src: p.url, alt: p.text }), h('figcaption', null, p.text, h('small', null, `照片：${p.by}`)))))); });
}
