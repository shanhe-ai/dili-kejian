import { button, slider } from '../../../shared/shell/ui.js';
import { ctx, verdict, chips, runner, grabPoint } from '../common.js';
import { KIND, clamp, smooth, rainAt } from '../core.js';
import { Z } from '../front.js';
import { put, tags } from '../parts.js';
import { section, svg, SIGN_T, text, INK } from '../section.js';

const C0 = KIND.cold, UP = { A: 60, P: .6 };
let st = {};
const flat = () => svg(section({ kind: 'cold', F: st.F || 0, tilt: st.tilt === undefined ? 1 : st.tilt, cloud: st.cloud, rain: st.rain, arrows: st.arrows, sym: st.sym !== false, labels: st.labels !== false, points: st.points || [], split: st.split !== false, box: [40, 110, 1180, 700] }) + (st.foot ? text(60, 858, st.foot, { size: 32, w: 700, c: INK, anchor: 'start' }) : '') + SIGN_T(), st.title);
const set = (o) => { st = o; ctx.shell.redrawFlat(); };

export default {
  title: '锋面是什么', question: '冷空气钻到暖空气下面，暖空气被抬升，成云致雨', flat,
  steps: [
    {
      title: '冷空气重，\n钻到暖空气下面', text: '<p>一大团冷空气和一大团暖空气，中间隔着一块板。</p>',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'cold', F: 0 }), T = tags(m), say = verdict(), a = [];
        for (const [y, z] of [[0, 1.9], [4.4, 1.9], [4.4, -1.9], [0, -1.9], [0, 1.9]]) { const v = m.at(.02 + .2 * Math.sin((z - .5) * 1.5), y, z); a.push(v.x, v.y, v.z); } const plate = stage.worldLine(a, { color: '#ffffff', width: 9, order: 40 });
        const back = (dur = .8) => { stage.tween('wait', 0, () => {}); m.to({ ...UP, cloud: 0, rain: 0, cv: 0, lift: 0, line: 0, flow: 0 }, dur); T.surf.want = T.line.want = false; plate.fade(1, .3); say.set('隔板两边，一边冷，一边暖。'); set({ tilt: 0, cloud: false, rain: false, arrows: false, sym: false, title: '隔板抽掉以前' }); };
        const pull = () => { plate.fade(0, .5); m.to({ A: C0.A, P: C0.P, cv: 1, lift: 1, flow: 1 }, 4.5); T.surf.want = T.line.want = true; say.set('冷空气<b>密度大</b>，贴着地面钻到暖空气下面。两者不会很快混合，中间出现一个<b>倾斜的面</b>。'); set({ cloud: false, rain: false, sym: false, title: '冷空气在下，暖空气在上' }); };
        const play = () => { back(); stage.tween('wait', 1.6, () => {}, { done: pull }); }; shell.controls(say, button('抽掉隔板', pull, { kind: 'primary' }), button('放回隔板', () => back())); play();
      },
    },
    {
      title: '锋：冷暖空气的\n交界', text: '<p>点按钮，看每个部分在哪里。</p>',
      enter() {
        const m = put({ kind: 'cold', F: 0 }); m.to({ cloud: 0, rain: 0, flow: 0 }, 0); tags(m); const { stage, shell } = ctx; set({ title: '锋面的结构', cloud: false, rain: false, arrows: false });
        const INFO = [['冷气团', ['<b>气团</b>：温度、湿度等比较均匀的大范围空气。<b>冷气团</b>温度低、密度大，在锋面下方。', { lat: 15, lon: -97 }]], ['暖气团', ['<b>暖气团</b>温度高、密度小，在锋面上方。', { lat: 15, lon: -83 }]], ['锋面', ['冷暖气团之间的交界面叫<b>锋面</b>。锋面总是向冷气团一侧倾斜。', { lat: 9, lon: -90 }]], ['锋线', ['锋面与地面相交的线叫<b>锋线</b>，天气图上画的就是它。锋面和锋线统称为<b>锋</b>。', { lat: 48, lon: -78 }]]];
        const box = verdict(), bs = chips(INFO, ([t, v], i) => { box.set(t); stage.view({ ...v, fit: 1.36 }, 1.2); const c = m.u; stage.tween('pulse', 1.6, (p) => { const w = Math.sin(p * Math.PI * 2) ** 2; c.uTint.value = i < 2 ? 1 + .25 * w : 1; c.uLine.value = i === 3 ? 1 - .7 * w : 1; }, { easing: (x) => x }); });
        shell.controls(box, bs); bs.pick(0);
      },
    },
    {
      title: '暖空气沿锋面上升，\n成云致雨', text: '',
      enter() {
        const { shell } = ctx, m = put({ kind: 'cold', F: -.4 }), say = verdict(); tags(m); let t = 0, now = -1;
        const T = ['<b>上升</b>：暖空气被冷空气抬起，沿锋面上升。', '<b>冷却</b>：越往高处，气温越低。', '<b>凝结</b>：水汽凝结成小水滴、小冰晶，形成云。', '<b>降水</b>：水滴、冰晶变大，落下来成为雨或雪。锋面附近常有云、雨、大风。'];
        const go = (v) => { t = v; m.to({ cloud: smooth(1.6, 3, v), rain: C0.rain * smooth(2.9, 3.7, v), lift: smooth(0, .5, v) }, 0); const k = Math.min(3, Math.floor(v)); if (k !== now) { now = k; say.set(T[k]); bs.pick(k, true); set({ F: -.4, cloud: k > 1, rain: k > 2, title: ['暖空气沿锋面上升', '上升的空气冷却', '水汽凝结成云', '锋面附近容易成云致雨'][k], foot: ['上升', '上升 → 冷却', '上升 → 冷却 → 凝结成云', '上升 → 冷却 → 凝结成云 → 降水'][k] }); } };
        const run = runner('播放', { from: 0, to: 4, rate: .4, get: () => t, set: go }), bs = chips([['① 上升', .6], ['② 冷却', 1.5], ['③ 凝结', 2.8], ['④ 降水', 4]], (v) => { run.stop(); go(v === 4 ? 3.99 : v); }); shell.controls(say, bs, run); run.play(0, .8);
      },
    },
    {
      title: '温差和水汽，\n决定有没有云雨', text: '<p>拖动滑块，改变两边的温差和暖空气里的水汽。</p>',
      enter() {
        const m = put({ kind: 'cold', F: -.4 }), T = tags(m), { shell } = ctx; let dT = 12, wet = 80; const box = verdict();
        const go = () => {
          const k0 = smooth(0, 9, dT), k = k0 > .12 ? k0 : 0, w = smooth(25, 85, wet), c = k * w; m.to({ tint: k && .12 + .88 * k, flow: k ? 1 : 0, lift: k, line: k > .12 ? 1 : 0, cloud: c, rain: C0.rain * smooth(.35, 1, c), cv: k }, .25);
          T.surf.want = T.line.want = T.cold.want = T.warm.want = k > .12; set({ F: -.4, title: k > .12 ? '锋面与降水' : '温差很小：没有锋面', cloud: c > .25, rain: c > .45, arrows: k > .12, labels: k > .12, sym: k > .12, split: k > .12 });
          box.set(k <= .12 ? '两边几乎一样冷暖，密度也差不多，<b>没有锋面</b>。' : w < .12 ? '暖空气太干燥，抬升了也没有多少水汽凝结：<b>锋面经过，天气仍可能是晴天</b>。' : c < .45 ? '有一些云，<b>降水很少</b>。' : '温差大，水汽又足：<b>云厚，降水多</b>。');
        };
        shell.controls(box, slider({ label: '两边的温差', min: 0, max: 16, value: dT, color: '#ff9a4d', format: (v) => `${v} ℃`, ends: ['没有', '很大'], onInput: (v) => { dT = v; go(); } }), slider({ label: '暖空气里的水汽', min: 0, max: 100, step: 5, value: wet, color: '#5ccbff', format: (v) => (v < 30 ? '很少' : v < 65 ? '一般' : '充足'), ends: ['干燥', '湿润'], onInput: (v) => { wet = v; go(); } })); go();
      },
    },
    {
      title: '拖动黄点，\n看那里的冷暖和天气', text: '',
      enter() {
        const { stage, shell } = ctx, m = put({ kind: 'cold', F: 0 }), box = verdict(); tags(m, { surf: false }); let p = [-3.6, .7]; stage.rig.drag = false;
        const hit = (x, y) => { const r = stage.rayAt(x, y), k = m.at(0, 0, Z).z, t = (k - r.origin.z) / r.direction.z, o = m.at(1, 1, 0).clone().sub(m.at(0, 0, 0)), b = m.at(0, 0, 0); return [(r.origin.x + r.direction.x * t - b.x) / o.x, (r.origin.y + r.direction.y * t - b.y) / o.y]; };
        const go = (x, y) => {
          p = [clamp(x, -5.7, 5.7), clamp(y, .08, 4.1)]; const d = m.F - p[0], s = d > 0 ? C0.A * Math.pow(d, C0.P) : 0, cold = d > 0 && p[1] < s, g = p[1] < .5, r = rainAt(C0, d), cl = d > C0.cl0 && d < C0.cl1 && !cold && p[1] < s + 2.2 && p[1] > Math.max(s, 1.2);
          box.set(`<b>${cold ? '冷气团' : '暖气团'}</b>：在锋面${cold ? '下方，气温低' : d > 0 ? '上方，气温高' : '前方，气温高'}。<br>${g ? (r > .02 ? '地面正在<b>下雨</b>：头顶上的暖空气被抬升。' : `地面上${Math.abs(d) < 1.4 ? '云比较多' : '受单一气团控制，<b>天气晴朗</b>'}。`) : cl ? '这里在<b>云</b>里：水汽正在凝结。' : d > 0 && !cold ? '暖空气正沿锋面<b>上升</b>。' : '离锋面越近，天气变化越大。'}`); set({ title: '锋面剖面图', points: [[...p, '']] }); stage.touch();
        };
        stage.label({ html: '', cls: 'probe', at: (v) => m.at(...p, Z, v) });
        grabPoint({ reach: 11, xy: () => stage.project(m.at(...p, Z)), move(x, y) { go(...hit(x, y)); } }); stage.onTap((l, x, y) => { const q = hit(x, y); if (Math.abs(q[0]) < 6 && q[1] > -.3 && q[1] < 4.4) go(...q); });
        const bs = chips([['锋面下方', [-3.6, .7]], ['锋面上方', [-1.6, 3.6]], ['锋线后的地面', [-.9, .08]], ['锋线前的地面', [3.8, .08]]], (q) => { const a = p; stage.tween('probe', .8, (t) => go(a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t)); }); shell.controls(box, bs); go(...p); return () => { stage.rig.drag = true; };
      },
    },
  ],
};
