// 雨区在锋线的哪一侧：场景 2（冷锋）和场景 3（暖锋）共用的一步
import { toggle } from '../../shared/shell/ui.js';
import { ctx, verdict, runner } from './common.js';
import { KIND } from './core.js';
import { put, tags } from './parts.js';
import { section, svg, SIGN_T } from './section.js';

/** 从上往下看雨区。setFlat 用来交出这一步的平面图 */
export function rainZone(kind, title, why, setFlat) {
  return {
    title, text: `<p>从上面看地面。${kind === 'cold' ? '蓝线是锋线，三角形' : '红线是锋线，半圆'}指向锋前进的方向。</p>`,
    enter() {
      const { stage, shell } = ctx, q = KIND[kind]; let F = -2.2, on = true; const m = put({ kind, F, view: { lat: 56, lon: -90, fit: 1.36, offY: 3 } }); tags(m, { push: kind, surf: false }); m.to({ cloud: .16, rain: q.rain * .7, zone: 1, flow: 0 }, 0);
      for (const [t, d] of kind === 'cold' ? [['锋后', -1.5], ['锋前', 1.5]] : [['锋后', -1.6], ['锋前', 2.6]]) stage.label({ text: t, cls: 'part dn', place: true, at: (v) => m.at(m.F + d, 0, 1.9, v) });
      const go = (v) => { F = v; m.F = v; if (shell.flat) shell.redrawFlat(); }, run = runner('播放', { from: -2.6, to: kind === 'cold' ? 4.2 : 2.2, rate: .55, get: () => F, set: go }); setFlat(() => svg(section({ kind, F, cloud: true, rain: on, box: [40, 110, 1180, 700] }) + SIGN_T(), title.replace('\n', '')));
      shell.controls(verdict(why), toggle('标出雨区', true, (v) => { on = v; m.to({ zone: v ? 1 : 0 }, .5, { key: 'z' }); if (shell.flat) shell.redrawFlat(); }), toggle('显示云', false, (v) => m.to({ cloud: v ? 1 : .16 }, .8, { key: 'c' })), run); run.play(F, .8); return () => setFlat(null);
    },
  };
}
