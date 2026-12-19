import { h, button, slider } from '../../../shared/shell/ui.js';
import { svg, text, arrow, line, INK, BLUE, RED, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, note, tag, rig, clamp, player, SIGN } from '../common.js';
import { backdrop } from '../solid.js';
import { levee, longRun, LV, RUN, M } from '../levee.js';
import { BED, bedAt, leveeAt, siltRate } from '../calc.js';

const DEF = { load: .8, speed: .2 }, F = LV.z + .008, VIEW = { lat: 18, lon: -84, fit: .93, offX: 2, offY: -1 };
const meters = (v) => `${Math.abs(v).toFixed(1)} 米`;
/** 横剖面 + 标注。P.load、P.speed 可改；put(t) 走到 0—1 的时刻 */
function cross({ labels = true } = {}) {
  const { stage } = ctx; stage.base(); backdrop(); rig({ wide: 1.62, latMin: 4, latMax: 60 }); stage.home(VIEW, 1); stage.rig.target.set(0, .03, 0); const m = levee(), o = { m, t: 0, ...DEF }; m.u.uMud.value = .85; note(`${SIGN}，竖直方向夸大`);
  const gl = stage.worldLine([-LV.x, 0, F, LV.x, 0, F], { color: '#ffffff', width: 5, dashed: true, dash: [.05, .035], order: 9 }), bl = stage.worldLine([0, 0, F, 0, .01, F], { color: '#ffe08a', width: 6, order: 9 });
  if (labels) { tag('两岸地面', [-1.16, -.075, F], { color: '#ffffff' }); o.bedTag = tag('河床', () => [0, o.bed * M - .055, F], { color: '#ffe08a' }); o.levTag = tag('大堤', () => [-LV.crest - .02, o.lev * M + .075, 0], { color: '#e0a060' }); }
  o.put = (t) => { o.t = t; o.bed = bedAt(t, o.load, o.speed); o.lev = leveeAt(t, o.load, o.speed); m.put(o.bed, o.lev); m.speed(o.speed); m.u.uMud.value = clamp(.15 + .85 * o.load, 0, 1); const y = o.bed * M; bl.setPoints([-.36, y, F, .36, y, F]); if (o.on) o.on(o); }; o.put(0); o.ground = gl; return o;
}
const verdict = (o) => (o.bed > .3 ? `河床比两岸地面<b>高 ${meters(o.bed)}</b>，成了地上河。` : o.bed < -.3 ? `河床比两岸地面<b>低 ${meters(o.bed)}</b>。` : '河床和两岸地面<b>差不多高</b>了。');
const stageOf = (o) => { const n = Math.round((o.lev - 1.2) / BED.lift); return n ? `泥沙越积越厚，大堤已经加高 ${n} 次。` : o.t > .02 ? '泥沙开始在河底淤积。' : '一开始，河床在地面以下。'; };

function upstream() {
  const { stage, shell } = ctx; stage.base(); backdrop(); rig({ wide: 1.6, latMin: 4, latMax: 55 }); stage.home({ lat: 13, lon: -87, fit: .93, offX: 2, offY: 0 }, 1); stage.rig.target.set(0, .12, 0); const m = longRun(); note(`${SIGN}，竖直方向夸大`);
  tag('中上游：坡陡，流得快，泥沙被带走', [-.62, .80, 0], { color: '#8fd0ff' }); const low = tag('', () => [.78, m.bed(.78) + .36, 0], { color: '#ffe08a' }), dep = tag('泥沙沉在河底', () => [.80, m.bed(.8) - .10, RUN.z + .01], { color: '#f2c86a', shown: false });
  const box = h('div.verdict'); let tilt = 0, pile = 0;
  const say = () => { const slow = tilt < .35; low.set(slow ? '下游：地势平坦，流得慢' : tilt > .7 ? '坡变陡，流得快，泥沙停不下来' : '坡稍陡，流得快一些'); box.innerHTML = slow ? '水流慢下来，带不动那么多泥沙，泥沙就<b>淤积</b>在河底。' : tilt > .7 ? '水流快，泥沙被一直带走，河底<b>不淤积</b>。' : '水流快了一些，淤积变少了。'; };
  m.onSettle = (dt) => { const top = .115 * Math.pow(1 - tilt, 1.3), rate = (top - pile) * .12; pile += dt * rate * (top > pile ? 1 : 4); m.u.uSilt.value = Math.max(0, pile); dep.show(pile > .02); };
  const s = slider({ label: '下游的坡度', min: 0, max: 1, step: .05, value: 0, color: '#ffe08a', format: (v) => (v < .35 ? '平坦' : v > .7 ? '陡' : '较缓'), ends: ['平坦', '陡'], onInput: (v) => { tilt = v; m.u.uTilt.value = v; say(); } });
  shell.controls(box, s, h('p.tip', null, '黄色小点是泥沙，跟着它从左往右看。')); say(); return shell.on('reset', () => { tilt = pile = 0; s.set(0); m.u.uTilt.value = 0; say(); });
}

function timeline() {
  const { shell } = ctx, o = cross(), box = h('div.verdict'), say = h('p.tip'); o.on = () => { box.innerHTML = verdict(o); say.textContent = stageOf(o); };
  const p = player({ label: '时间', ends: ['一开始', '很多年以后'], dur: 12, format: (v) => (v < .05 ? '一开始' : v > .95 ? '很多年以后' : '……'), put: o.put }); shell.controls(box, say, ...p.els); return shell.on('reset', p.back);
}

/** 决口：k 从 0 到 1，先冲开缺口，再漫过低处 */
function breach() {
  const { stage, shell } = ctx, o = cross(), box = h('div.verdict'); o.put(1); tag('黄河下游的河床比两岸地面高出好几米，有的河段超过 10 米', [-.02, -.30, F], { color: '#ffe08a' }); const gap = tag('决口', [LV.crest + .02, .46, .12], { color: '#ff7a70', cls: 'zone', shown: false }); stage.home({ ...VIEW, lat: 26, lon: -68, fit: .93 }, 1);
  const p = player({ label: '决口以后', ends: ['决口前', '漫过低处'], dur: 11, delay: 2, color: '#5cb8ff', format: (v) => (v < .02 ? '决口前' : v < .3 ? '缺口冲开' : '洪水漫开'), put(k) { const u = o.m.u; u.uBreach.value = clamp(k * 5, 0, 1); u.uFlood.value = clamp((k - .12) / .88, 0, 1); u.uMud.value = .9 - .3 * u.uFlood.value; gap.show(k > .02); stage.touch();
    box.innerHTML = k < .02 ? '河面比两岸的农田和村庄<b>高得多</b>，全靠大堤挡着。' : k < .3 ? '大堤冲开一个缺口，水从高处<b>往低处冲</b>。' : '农田和村庄都被淹。地面比河面低，水<b>很难自己流回河里</b>。'; } });
  shell.controls(box, ...p.els); return shell.on('reset', p.back);
}

function tune() {
  const { stage, shell } = ctx, o = cross(), box = h('div.verdict'); let run = true; o.load = .8; o.speed = .2;
  const tell = () => { const r = siltRate(o.load, o.speed); if (o.t < 1 && r > .5) { box.className = 'verdict'; box.innerHTML = '泥沙正在河底淤积……'; return; } box.className = `verdict ${o.bed > .3 ? 'in' : ''}`; box.innerHTML = o.bed > .3 ? verdict(o) : r > .5 ? `河床抬高了一些，还没有高过两岸地面。` : '水流带得走这些泥沙，河床<b>没有抬高</b>。'; }; o.on = tell;
  stage.tick((dt) => { if (run && o.t < 1) o.put(Math.min(1, o.t + dt / 5)); });
  const again = () => { run = true; o.put(0); };
  const word = (v) => (v < .35 ? '小' : v > .65 ? '大' : '中等');
  const a = slider({ label: '河水的含沙量', min: .05, max: 1, step: .05, value: .8, color: '#e8b85c', format: word, ends: ['小', '大'], onInput: (v) => { o.load = v; again(); } }), b = slider({ label: '流速', min: .05, max: 1, step: .05, value: .2, color: '#5cb8ff', format: (v) => (v < .35 ? '慢' : v > .65 ? '快' : '中等'), ends: ['慢', '快'], onInput: (v) => { o.speed = v; again(); } });
  shell.controls(box, a, b, button('同样的条件再来一次', again, { icon: 'reset' })); again(); return shell.on('reset', () => { o.load = .8; o.speed = .2; a.set(.8); b.set(.2); again(); });
}

/** 课本式横剖面图。k：0 一开始，1 成了地上河 */
function flat(step) {
  const t = (x, y, s, o) => text(x, y, s, { size: 32, w: 700, ...o }), one = (y0, bed, lev, name, c) => {
    const S = 17, g = y0, B = g - bed * S, L = g - lev * S, W = B - BED.water * S, X = 630, n = Math.max(0, Math.round((bed + 4) / 1.2)), out = (g - L) * 1.05 + 26, id = bed > 0 ? 'b' : 'a', hole = `M${X - 200} ${g}Q${X - 150} ${g} ${X - 130} ${g + 34}T${X - 70} ${g + 68}H${X + 70}Q${X + 110} ${g + 66} ${X + 130} ${g + 34}T${X + 200} ${g}Z`; let d = `<clipPath id="lv${id}"><path d="${hole}M${X - 206} ${L}H${X + 206}V${g + 1}H${X - 206}Z"/></clipPath>`;
    d += `<rect x="60" y="${g}" width="1140" height="120" fill="#cfae80" stroke="${INK}" stroke-width="4"/><path d="${hole}" fill="#f5f8fb" stroke="${INK}" stroke-width="3"/><g clip-path="url(#lv${id})"><rect x="${X - 220}" y="${W}" width="440" height="${g + 70 - W}" fill="#b9d9ee"/>`;
    for (let i = 0; i < n; i++) { const b = g + 70 - i * 20.4, a = Math.max(B, b - 20.4); if (b > a) d += `<rect x="${X - 220}" y="${a}" width="440" height="${b - a}" fill="${i % 2 ? '#e9c98a' : '#dcb368'}"/>`; } d += '</g>';
    for (const s of [-1, 1]) { const c0 = X + s * 240; d += `<path d="M${c0 - s * 60 - s * 0} ${g}L${c0 - s * 16} ${L}H${c0 + s * 16}L${c0 + s * out} ${g}Z" fill="#a9793f" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`; }
    return d + line(60, g, 1200, g, INK, 2.5, '12 8') + t(160, g + 28, '两岸地面', { size: 28 }) + t(X, (W + B) / 2, '河水', { size: 28, c: BLUE }) + t(X, g + 96, name, { size: 34, c }) + t(X + 240, L - 24, '大堤', { size: 28 }); };
  void step; return svg(one(160, -4, 1.2, '一开始：河床比地面低', INK) + one(500, 4.2, 9.6, '很多年以后：河床高出地面，成为“地上河”', RED) + t(630, 700, '河水含沙量大 → 到了下游地势平坦，流速减慢 → 泥沙淤积，河床抬高', { size: 34 }) + t(630, 756, '→ 加高大堤 → 河床再抬高 → 地上河', { size: 34 }) + text(1190, 880, SIGN, { size: 28, c: SOFT, anchor: 'end' }));
}

export default {
  title: '地上河的形成', card: '地上河<br>的形成', question: '看泥沙怎样把河床垫得比两岸地面还高', flat,
  steps: [
    { title: '泥沙越积越厚，\n河床高出地面', text: '<p>每一条黄色的层，都是淤积下来的泥沙。黄河下游就有这样的河段。</p>', enter: timeline },
    { title: '到了下游流得慢，\n泥沙就沉下来', text: '', enter: upstream },
    { title: '泥沙多、流得慢，\n容易成为地上河', text: '<p>改一改含沙量和流速。</p>', enter: tune },
    { title: '水面比地面高，\n决口特别危险', text: '', enter: breach },
  ],
};
