import { h } from '../../../shared/shell/ui.js';
import { ctx, verdict, chips, runner } from '../common.js';
import { KIND } from '../core.js';
import { put, tags, passage } from '../parts.js';
import { front } from '../front.js';
import { section, svg, SIGN_T } from '../section.js';
import { rainZone } from '../zone.js';

let P = null, flatFn = null;
const flat = () => (flatFn ? flatFn() : P ? P.flat() : svg(''));
const ROWS = [
  ['谁推着谁走', '冷气团主动，暖气团后退', '暖气团主动，冷气团后退'],
  ['雨区在哪里', '多在锋后，较窄', '在锋前，较宽'],
  ['降水的特点', '强度较大，时间较短', '多连续性降水，强度较小，时间较长'],
  ['过境以后', '气温降低，气压升高，转晴', '气温升高，气压降低，转晴'],
];
const both = (F) => svg(section({ kind: 'cold', F, box: [40, 92, 1180, 372], place: '' }) + section({ kind: 'warm', F, box: [40, 486, 1180, 372] }) + SIGN_T(892), '冷锋（上）和暖锋（下）');
// 常说的天气现象 → 哪种锋
const SAY = [['一场春雨一场暖', ['warm', '<b>暖锋</b>：雨下在锋前，锋过以后暖气团控制，气温升高。']], ['一场秋雨一场寒', ['cold', '<b>冷锋</b>：锋过以后冷气团控制，气温降低。']], ['连绵细雨后回暖', ['warm', '<b>暖锋</b>：暖空气慢慢爬升，多连续性降水，过后升温。']], ['骤雨过后转凉', ['cold', '<b>冷锋</b>：暖空气被强烈抬升，雨急、时间短，过后降温。']], ['冬季的寒潮', ['cold', '<b>冷锋</b>：强冷空气南下，大风、剧烈降温。']], ['北方冬春沙尘暴', ['cold', '<b>冷锋</b>：锋后的大风卷起沙尘。']]];

export default {
  title: '暖锋过境', question: '暖锋带来连绵的雨，再和冷锋并排对比', flat,
  steps: [
    { title: '暖锋经过甲地：\n先下连绵细雨，\n再升温转晴', text: '', enter() { flatFn = null; P = passage('warm'); return () => { P = null; }; } },
    rainZone('warm', '暖锋的雨区\n在锋前，较宽', '暖空气沿平缓的锋面慢慢爬升，云的范围很宽，雨落在前面的冷气团一侧。所以雨区在<b>锋前</b>，范围<b>较宽</b>，多连续性降水。', (f) => { flatFn = f; }),
    {
      title: '冷锋和暖锋\n并排对比', text: '',
      enter() {
        const { stage, shell } = ctx; let F = 0;
        const a = put({ kind: 'cold', F, y: .55, k: .155, view: { lat: 9, fit: 1.03, offY: -1 }, wide: 1.2 }), b = front({ kind: 'warm', F, y: -.46, k: .155 }); stage.rig.target.set(0, .34, 0);
        tags(a, { push: 'cold', surf: false, line: false }); tags(b, { push: 'warm', surf: false, line: false });
        [['冷锋', a, '#4f9dff'], ['暖锋', b, '#ff6b5e']].forEach(([t, m, c]) => stage.label({ text: t, cls: 'tag', color: c, textColor: '#fff', at: (v) => m.at(-5.2, 3.85, 1.9, v) }));
        const go = (v) => { F = v; a.F = b.F = v; if (shell.flat) shell.redrawFlat(); }; flatFn = () => both(F);
        const rows = ROWS.map(([n, c, w]) => { const el = h('button.cmp', { type: 'button' }, h('b', null, n), h('div', null, h('span.c', null, c), h('span.w', null, w))); el.addEventListener('click', () => rows.forEach((r) => r.classList.toggle('open', r === el))); return el; }); rows[0].classList.add('open');
        const run = runner('一起播放', { from: -5, to: 5, rate: .85, get: () => F, set: go }); shell.controls(h('div.cmps', null, h('div.cmp-head', null, h('span', null, '点一行，看对比'), h('i.c', null, '冷锋'), h('i.w', null, '暖锋')), rows), run); run.play(-5, .6); return () => { flatFn = null; };
      },
    },
    {
      title: '常见的天气，\n背后都有一种锋', text: '',
      enter() {
        const { shell } = ctx, m = put({ kind: 'warm', F: 0 }), T = tags(m, { push: 'warm', surf: false }), say = verdict(); let kind = 'warm', F = -3, snow = 0, dust = 0;
        const go = (v) => { F = v; m.F = v; if (shell.flat) shell.redrawFlat(); }, run = runner('播放', { from: -4, to: 3.5, rate: .9, get: () => F, set: go }); flatFn = () => svg(section({ kind, F, box: [40, 110, 1180, 700], precip: snow ? 'snow' : 'rain', rain: !dust, cloud: !dust }) + SIGN_T(), KIND[kind].name);
        const bs = chips(SAY, ([k, t], i) => { kind = k; snow = i === 4 ? 1 : 0; dust = i === 5 ? 1 : 0; m.kind(k, 0); m.to({ snow, white: snow, dust, cloud: dust ? .1 : 1, rain: dust ? 0 : KIND[k].rain }, .5); T.push(k); say.set(t); run.play(-4); }, { cols: 2 }); shell.controls(say, bs, run); bs.pick(0); return () => { flatFn = null; };
      },
    },
  ],
};
