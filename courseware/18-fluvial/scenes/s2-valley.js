import { ctx, begin, panel, bars, timeline, arrow, picks, say, animate, lerp } from '../common.js';
import { V as S, loadValley, setValley as set, filmAt } from '../valley.js';
import { sectionOf } from '../model.js';
import { SY, smooth } from '../core.js';
import { page, T, P, go, ground, sectionSvg, lines, WATER_L, WATER } from '../draw.js';

const SEG = [{ name: '初期', to: .38 }, { name: '中期', to: .72 }, { name: '后期', to: 1 }], VIEW = { az: 60, el: 31, fit: .92, ty: .12, offX: -4, offY: 3 };
/** 三种侵蚀的强弱随时间怎样变（示意） */
const power = (t) => [lerp(.85, .25, smooth(.05, .8, t)), lerp(1, .10, smooth(.12, .85, t)), lerp(.08, 1, smooth(.18, .85, t))];
const stage = (t) => (t < SEG[0].to ? 0 : t < SEG[1].to ? 1 : 2);
function open(cam, o) { S.t = -1; begin({ ...VIEW, ...cam }, { trees: { density: .6, size: .021 }, floor: -.03, ...o }); }
/** 河谷中段的横剖面：这里后期的谷底又宽又平。保留开始时的轮廓；地面上用虚线标出剖面的位置 */
const CUT = .70;
function section(o) { const p = panel('河谷中段的横剖面（虚线处）', { w: 46, ...o }), s0 = [], mark = ctx.view.line([[CUT, 0, 0], [CUT, SY, 0]], { color: '#fff3d6', width: 5, dashed: true, through: true }); return { ...p, draw() { const s = sectionOf(ctx.L.h, CUT); mark.set(s.map(([y, e]) => [CUT, y, e + .004])); if (!s0.length) s0.push(sectionOf(filmAt(0), CUT)); p.draw(sectionSvg(s, { w: 440, h: 190, y0: -.03, y1: .5, old: s0, level: S.z })); } }; }
function full(from, o = {}) {
  const s = section(), b = bars('哪种侵蚀更强', [['溯源侵蚀', '#ffc846'], ['下蚀', '#ff7a5c'], ['侧蚀', '#5ccbff']], { w: 46, top: 29.5 });
  return timeline(SEG, { t: from, speed: .085, label: '时间', on(t) { set(t); s.draw(); b.set(power(t)); if (o.on) o.on(t); }, ...o });
}

const era = (i, title, text, t, from, cam) => ({
  title, text, enter() { open(cam); const tl = full(from), A = i === 0 ? arrow('', 1.97, .62, 90, { color: '#ff7a5c' }) : null; if (A) ctx.view.onFrame(() => A.move(1.97, yEnd(), S.z + .07).show(S.t < SEG[0].to)); tl.play(1, t); },
});
const yEnd = () => { const l = S.line; let y = .6; for (let i = 2; i < l.length; i += 2) if (l[i - 2] < 1.97 && l[i] >= 1.97) y = l[i + 1]; return y; };

// ---------- 平面图 ----------
const SHAPE = [
  (x, y) => [[x, y], [x + 120, y + 6], [x + 172, y + 250], [x + 196, y + 250], [x + 248, y + 6], [x + 368, y]],
  (x, y) => [[x, y], [x + 60, y + 10], [x + 120, y + 236], [x + 130, y + 250], [x + 236, y + 250], [x + 246, y + 236], [x + 310, y + 10], [x + 368, y]],
  (x, y) => [[x, y + 70], [x + 14, y + 120], [x + 36, y + 230], [x + 50, y + 250], [x + 318, y + 250], [x + 332, y + 230], [x + 354, y + 120], [x + 368, y + 70]]];
const NOTE = [['初期', '深而窄，谷壁陡峭', '呈 V 形', '向下、向源头侵蚀为主'], ['中期', '河道变弯', '谷底展宽', '向下减弱，向两岸增强'], ['后期', '宽而浅', '呈槽形', '向两岸侵蚀为主']];
function flatStages(k = -1) {
  return page('河谷的演变（横剖面）', [0, 1, 2].map((i) => {
    const x = 46 + i * 400, y = 210, s = SHAPE[i](x, y), w = [[x + 170, x + 198], [x + 190, x + 238], [x + 210, x + 262]][i]; let b = ground(s, y + 380) + P([[w[0], y + 236], [w[1], y + 236], [w[1] - 6, y + 252], [w[0] + 6, y + 252]], { f: WATER, z: 1, s: WATER_L, w: 3 });
    b += i === 0 ? go(x + 184, y + 130, x + 184, y + 215, 'e') : go(w[0] - 6, y + 205, w[0] - (i === 1 ? 56 : 120), y + 205, 'e') + go(w[1] + 6, y + 205, w[1] + (i === 1 ? 4 : 52) + 12, y + 205, 'e'); b += T(x + 184, y + 440, NOTE[i][0], { size: 40, w: 700, a: 'middle' }) + lines(x + 184, y + 495, NOTE[i].slice(1), { size: 31, a: 'middle', gap: 48 });
    return `<g opacity="${k < 0 || k === i ? 1 : .28}">${b}</g>${i < 2 ? go(x + 374, y - 50, x + 420, y - 50, 'k', 7) : ''}`;
  }).join(''));
}

const scene = {
  title: '河谷的演变', card: '河谷的演变', question: '从深而窄的 V 形，到宽而浅的槽形',
  prepare: loadValley,
  flat: (step) => flatStages(step >= 1 && step <= 3 ? step - 1 : -1),
  steps: [
    { title: '河谷怎样\n随时间变化', text: '<p>播放，或者用手指拖动时间。注意三件事：河谷的<b>深浅宽窄</b>、河道的<b>弯直</b>、哪种侵蚀更强。</p>', enter() { open(); full(0).play(); } },
    era(0, '初期：\n深而窄的 V 形', '<p>落差大，流速快，以<b>向下</b>和<b>向源头</b>侵蚀为主。河谷深而窄，谷壁陡峭，横剖面呈 V 形。</p>', .32, .03, { el: 27 }),
    era(1, '中期：\n河道变弯', '<p>落差变小，向下侵蚀减弱，<b>向两岸</b>侵蚀加强。凹岸后退，凸岸堆积，河道弯曲，谷底展宽。</p>', .70, .38, { az: 40, el: 40 }),
    era(2, '后期：\n宽而浅的槽形', '<p>以<b>向两岸</b>侵蚀为主，河谷继续展宽，谷底平坦，横剖面呈宽而浅的槽形。</p><p class="soft">分成三个时期，是为了讲解方便。</p>', 1, .72, { el: 34 }),
    {
      title: '三个时期\n对照着看', text: '',
      enter() {
        open(); const s = section(), at0 = [.30, .62, 1], rows = NOTE.map((n, i) => ({ name: n[0], t: at0[i], html: `<b>${n[0]}</b>：${n[1]}，${n[2]}。<br>${n[3]}。` })), box = say(); let cur = .04; set(cur); s.draw();
        const go2 = (it) => { box.set(it.html); const a = cur; animate(1.8, (k) => { cur = lerp(a, it.t, k); set(cur); s.draw(); }, null, 'film'); }; ctx.shell.controls(box, picks(rows, go2, { cols: 3 }));
      },
    },
  ],
};
export default scene;
