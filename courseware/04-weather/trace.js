// 一张会自己画出来的图：照着数据表一个月一个月地画，画完以后每个点（柱）都能拖，读数跟着变。
import { h, button, grid } from '../../shared/shell/ui.js';
import { chart, dataTable, point } from '../../shared/charts/charts.js';
import { ctx, player } from './common.js';

/**
 * kind：'temp' 或 'rain'；data：12 个整数；axis：纵轴；from：没画到时点在哪里；row：数据表的行名
 * peak：[最高处的字, 最低处的字]；tell(数据, 是不是改过) 返回下面那句话
 */
export function trace({ kind, data, axis, from = 0, row, peak, tell }) {
  const { shell, stage } = ctx, isT = kind === 'temp', table = dataTable({ rows: [{ name: row, values: data }] }), msg = h('div.verdict');
  let own = false, last = -1;
  const c = chart({ w: 1260, h: 760, [kind]: data, [isT ? 'tAxis' : 'rAxis']: axis, rainSide: 'left', edit: { [kind]: true }, start: { [kind]: from },
    onEdit(_, i, v) { P.pause(); own = true; table.set(0, i, v); table.hot(i); c.marks(); say(); }, onDrop() { table.hot(null); settle(); } });
  const vals = () => c.values()[kind], full = () => vals().every((v) => v !== null);
  const say = (v = vals()) => { msg.textContent = full() ? tell(v, own) : own ? '可以继续播放，也可以接着自己拖。' : '照着上面的表，一个月一个月地画。'; };
  const settle = (v = vals()) => { if (full()) { const a = v.indexOf(Math.max(...v)), b = v.indexOf(Math.min(...v)); const name = (i, t) => (isT ? `${i + 1} 月${t}` : t); /* 柱子挨得近，只写“最多”“最少” */ c.marks(point(kind, a, name(a, peak[0])), a === b ? null : point(kind, b, name(b, peak[1]), isT ? -1 : 1)); } say(v); };
  const fresh = () => { own = false; data.forEach((v, i) => table.set(0, i, v)); };
  const P = player({
    sec: 7.2, start() { fresh(); last = -1; c.clear(); c.marks(); say(); },
    at(k) {
      const x = k * 12, i = Math.min(11, Math.floor(x)); for (; last < i; last++) if (last >= 0) c.fill(kind, last, data[last]);
      c.fill(kind, i, from + (data[i] - from) * Math.min(1, (k >= 1 ? 1 : x - i) * 1.5)); table.hot(i);
    },
    done() { table.hot(null); settle(); },
  });
  const back = () => { P.seek(1); fresh(); const v = vals(); data.forEach((_, i) => c.fill(kind, i, v[i] === null ? from : v[i])); c.set({ [kind]: data }, .6); table.hot(null); settle(data); };
  stage.overlay(h('div.chart-fill', null, table, c)).classList.add('table-chart');
  shell.controls(msg, grid(2, P.button, button('恢复原数据', back))); P.play();
  stage.own({ remove: shell.on('reset', () => P.restart()) });
  return { chart: c, P };
}
