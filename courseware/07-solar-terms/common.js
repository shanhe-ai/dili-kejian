// 《二十四节气》各场景共用的状态和小部件。
import { h, slider } from '../../shared/shell/ui.js';
import { KINDS, TERMS, posOf, lambdaOf, norm } from './terms.js';
export const ctx = {}; // { shell, stage }，index.js 里填
/** 太阳黄经（度）：春分 0、夏至 90、秋分 180、冬至 270 */
export const S = { lambda: 315 };
export const chip = (kind) => h('span.kind', { style: { '--c': KINDS[kind].c } }, KINDS[kind].name);
/** 讲解栏里的节气卡：名称、日期、类别、含义，需要时加上农事和民俗 */
export function sideCard() {
  const el = h('div.side-card');
  return { el, set(t, L, full) {
    const row = (a, [b, c]) => h('p', null, h('i', null, a), h('span', null, b, c ? h('small', null, `（${c}）`) : null));
    el.replaceChildren(h('div.top', null, h('b', null, t.name), h('span', null, t.date)), chip(t.kind), h('div.lore', null, full ? [row('含义', [L.mean, '']), row('农事', L.farm), row('民俗', L.custom)] : h('p', null, L.mean)));
  } };
}
/** 选节气的滑块：从立春到大寒 */
export function termSlider(o) {
  const s = slider({ label: '拖动节气', min: 0, max: 23, step: 1, value: Math.round(posOf(S.lambda)) % 24, ticks: TERMS.map((t) => t.i), marks: [[3, '春分'], [9, '夏至'], [15, '秋分'], [21, '冬至']], format: (v) => TERMS[v].name, onInput: (v) => { o.stop(); o.H = 0; const a = S.lambda; let d = norm(lambdaOf(v) - a); if (d > 180) d -= 360; ctx.stage.tween('go', .35, (t) => { S.lambda = norm(a + d * t); }); } });
  s.sync = (l) => { const i = Math.floor(posOf(l) + .081) % 24; if (s.value !== i) s.set(i); }; return s;
}
