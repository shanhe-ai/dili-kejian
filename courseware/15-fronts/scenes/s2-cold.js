import { h } from '../../../shared/shell/ui.js';
import { ctx, verdict, chips } from '../common.js';
import { CASE } from '../core.js';
import { put, passage } from '../parts.js';
import { rainZone } from '../zone.js';
import { section, svg, SIGN_T, meteo, text, SOFT } from '../section.js';

let P = null, flatFn = null;
const flat = () => (flatFn ? flatFn() : P ? P.flat() : svg(''));
const EX = {
  storm: ['夏季暴雨', '<b>北方夏季的暴雨</b>：冷锋南下，把暖湿空气猛烈抬升。'],
  wave: ['冬季寒潮', '<b>冬季爆发的寒潮</b>：强冷空气南下，大风、剧烈降温，常伴雨雪。'],
  dust: ['沙尘暴', '<b>北方冬春季节的沙尘暴</b>：冷锋后的大风，卷起干燥地面的沙尘。'],
  cold: ['秋雨降温', '<b>“一场秋雨一场寒”</b>：冷锋经过时下雨，过后冷气团控制，气温降低。'],
};
// 曲线上的三个时刻
const MARK = [[-8, '①'], [1.4, '②'], [9, '③']], READ = [
  '<b>①过境前</b>：气温较高，气压较低，受暖气团控制，天气晴朗。', '<b>②过境时</b>：气温急剧下降，气压开始上升。锋线就在这前后经过，常有大风、雨雪。', '<b>③过境后</b>：气温低，气压高，受冷气团控制，天气转晴。'];

export default {
  title: '冷锋过境', question: '拖动时间，看气温、气压和天气怎样一起变化', flat,
  steps: [
    { title: '冷锋经过甲地：\n降温、下雨，\n再转晴', text: '', enter() { flatFn = null; P = passage('cold'); return () => { P = null; }; } },
    rainZone('cold', '冷锋的雨区\n多在锋后，较窄', '冷气团前进，把暖空气抬到自己上方，雨多落在冷气团一侧。冷气团在后面，所以雨区多在<b>锋后</b>，范围<b>较窄</b>。', (f) => { flatFn = f; }),
    {
      title: '冷锋带来的天气：\n我国的例子', text: '',
      enter() {
        flatFn = null; const keys = Object.keys(EX); P = passage('cold', { control: false }); const card = verdict(), bs = chips(keys.map((k) => [EX[k][0], k]), (k) => { P.stop(); P.use(k); card.set(EX[k][1]); P.play(-7, .5); });
        ctx.shell.controls(card, P.pair, bs, P.run); bs.pick(0); return () => { P = null; };
      },
    },
    {
      title: '从曲线上\n读出冷锋过境', text: '<p>一场冷锋经过时，某地冬季气温和气压的变化。</p>',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'cold', F: 0, chart: 41, view: {}, wide: 2.0, sign: '' }), say = verdict(); m.group.visible = false; P = null; let k = 0;
        const body = () => svg(meteo(CASE.wave, { box: [30, 110, 1200, 640], ask: true, marks: MARK, id: 'q', hot: k }).body + text(630, 830, '时间（从左到右）', { size: 30, c: SOFT }), '某地冬季的气温和气压'), big = stage.overlay(h('div.paper-chart')); flatFn = () => svg(section({ kind: 'cold', F: MARK[k][0] * 5 / 12, precip: 'snow', place: '某地', box: [40, 110, 1180, 700] }) + SIGN_T(), ['①过境前', '②过境时', '③过境后'][k]);
        const go = (i) => { k = i; say.set(READ[i]); big.innerHTML = body(); shell.redrawFlat(); }, bs = chips(MARK.map((q, i) => [['① 过境前', '② 过境时', '③ 过境后'][i], i]), (i) => { stage.tween('auto', 0, () => {}); go(i); }, { cols: 1 });
        shell.controls(say, bs, h('p.tip', null, '点“平面图”，看同一时刻锋面在哪里。')); go(0); const next = (i) => stage.tween('auto', 3.6, () => {}, { done: () => { bs.pick(i, true); go(i); if (i < 2) next(i + 1); } }); next(1); return () => { flatFn = null; };
      },
    },
  ],
};
