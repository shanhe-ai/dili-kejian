// 场景 3：地震波和预警信息赛跑，收到预警以后怎么做。
import { button, slider, readout, grid, tip } from '../../../shared/shell/ui.js';
import { ctx, h, mode, note, overlay, flatOk, clamp, say, clip } from '../common.js';
import { land, use, waves } from '../land.js';
import { V, ISSUE, BLIND, arrive, lead } from '../quake-core.js';
import { roomView } from '../room-view.js';
import demUrl from '../assets/quake.png';
import imgUrl from '../assets/quake.jpg';

const L = {}, KM = 1000, C = { x: 71 * KM, y: 212 * KM }, NOTE = '真实的地形，高低放大了。地震是假设的，秒数是示意';
const at = (km, deg) => [C.x + Math.cos(deg / 57.2958) * km * KM, C.y - Math.sin(deg / 57.2958) * km * KM];
const TOWN = [['甲地', 42, 68], ['乙地', 100, 22], ['丙地', 170, 50]], HOME = { az: -18, el: 42, fit: 1.12, ty: .02, tz: .13 };
async function prepare() { Object.assign(L, await land('quake', demUrl, imgUrl)); }
const start = (v) => { use(L, { exag: 5, base: -600, floor: 12 }, HOME); ctx.view.home({ ...HOME, ...v }, .01); note(NOTE); };
const tag = (cls, html, p, color) => ctx.view.label({ html, cls, color, x: p[0], y: p[1], through: true });
const epi = () => tag('epi', '<i></i><em>震中</em>', [C.x, C.y]);
const PHONE = '<svg viewBox="0 0 40 64"><rect x="2" y="2" width="36" height="60" rx="7" fill="#0c1526" stroke="#fff" stroke-width="4"/><rect class="scr" x="7" y="9" width="26" height="42" rx="2"/><circle cx="20" cy="56" r="2.600" fill="#fff"/></svg>';
const phone = (name, p) => { const l = tag('phone', `${PHONE}<div><b>${name}</b><em></em></div>`, p), e = l.el.querySelector('em'); let last = ''; l.state = (t, km) => { const a = arrive(km), s = t >= a ? 'hit' : t >= ISSUE ? 'ring' : 'idle', text = s === 'hit' ? (km <= BLIND ? '来不及预警' : '开始摇晃') : s === 'ring' ? `预警！还有 ${Math.ceil(a - t)} 秒` : '没有收到'; if (text !== last) { last = e.textContent = text; l.el.classList.toggle('hit', s === 'hit'); l.el.classList.toggle('ring', s === 'ring'); } }; l.state(0, 1e6); return l; };
/** t 秒时的画面：地震波和预警信息各走到哪里 */
const put = (W, t) => W.set(t <= 0 ? -1 : t * V * KM, clamp((t - ISSUE) / 1.2, 0, 1) * 330 * KM, t < ISSUE ? 0 : Math.max(.22, 1 - (t - ISSUE) / 5));
const legend = () => overlay(h('div.wave-key', { html: '<span><i style="background:#ffb347"></i>地震波</span><span><i style="background:#5ce1ff"></i>预警信息（电波）</span>' }));

// ---------- 平面图：震中和等距离圈 ----------
let showKm = 0;
function plan(step) {
  const o = [430, 456], k = 2.3, ring = [50, 100, 150].map((d) => `<circle cx="${o[0]}" cy="${o[1]}" r="${d * k}" fill="none" stroke="#e07a3f" stroke-width="4" stroke-dasharray="14 10"/><text x="${o[0]}" y="${o[1] - d * k - 10}" text-anchor="middle" font-size="28" fill="#a94f1c">${d} 千米</text>`).join('');
  const blind = step === 3 ? `<circle cx="${o[0]}" cy="${o[1]}" r="${BLIND * k}" fill="#e0483b" opacity=".35"/>` : '', P = step === 2 ? [['你在这里', showKm, 20]] : TOWN, dot = step === 3 ? '' : P.map(([n, d, a]) => { const x = o[0] + Math.cos(a / 57.3) * d * k, y = o[1] - Math.sin(a / 57.3) * d * k; return `<path d="M${o[0]} ${o[1]}L${x} ${y}" stroke="#56677f" stroke-width="4"/><circle cx="${x}" cy="${y}" r="12" fill="#2f6fb5" stroke="#fff" stroke-width="4"/><text x="${x + 20}" y="${y + 12}" font-size="32" font-weight="700" fill="#1c2b40" paint-order="stroke" stroke="#f5f8fb" stroke-width="8">${n}</text>`; }).join('');
  const star = `<path d="M0 -26L7 -8L26 -8L11 4L17 23L0 12L-17 23L-11 4L-26 -8L-7 -8Z" transform="translate(${o[0]} ${o[1]})" fill="#d9382c"/><text x="${o[0] - 30}" y="${o[1] + 56}" font-size="32" font-weight="700" fill="#b3261c" text-anchor="middle" paint-order="stroke" stroke="#f5f8fb" stroke-width="8">震中</text>`;
  const side = step === 3 ? ['红色：预警盲区', '', '离震中很近，', '预警还没到，', '就已经震了。'] : ['预警比震动早到', ...P.map(([n, d]) => `${n}：约 ${Math.max(0, Math.round(lead(d)))} 秒`)];
  return `<svg viewBox="0 0 1260 912">${ring}${blind}${dot}${star}<g transform="translate(900 190)" fill="#1c2b40">${side.map((t, i) => `<text y="${i * 54}" font-size="${i ? 34 : 36}" font-weight="${i ? 400 : 700}">${t}</text>`).join('')}</g><text x="900" y="830" font-size="28" fill="#56677f">秒数是示意</text></svg>`;
}

// ---------- 预警响了怎么做 ----------
const PLACES = [['class', '楼上教室', '先躲避，震动停了再疏散。躲在课桌下或课桌旁，护住头，抓牢桌腿。'], ['after', '震动停后', '震动停了，护着头，有秩序地走楼梯，到空旷处去。后面可能还有余震。'], ['home', '高楼家中', '楼层高，来不及跑出去。躲在结实的家具下或家具旁。'], ['hut', '平房门口', '平房或者一楼，离门口很近，可以赶快跑到室外的空旷处。'], ['yard', '操场上', '已经在室外，就留在空旷处，不要跑回楼里。'], ['street', '街上', '玻璃、广告牌可能掉下来。离开高楼，到空旷的地方去。']];
function drill() {
  flatOk(false); mode('none'); const { shell } = ctx, V1 = roomView(), LEAD = 8; let cur = 0;
  const bs = PLACES.map(([, n], i) => button(n, () => pick(i))), text = say(''), play = clip(9, (t) => {
    const quiet = PLACES[cur][0] === 'after', s = t * 14; if (quiet) { V1.state(t > .25).alarm('震动停了', 'calm'); return; }
    if (s < LEAD) V1.state(s > 2.5).alarm(`地震预警　还有 ${Math.ceil(LEAD - s)} 秒`, 'ring'); else V1.state(true, t < 1).alarm(t < 1 ? '震动到了' : '震动停了', t < 1 ? 'hit' : 'calm');
  }), pick = (i) => { cur = i; bs.forEach((b, k) => b.classList.toggle('on', k === i)); text.textContent = PLACES[i][2]; V1.show(PLACES[i][0]); play.restart(); };
  overlay(h('div.stage-note.boxed', { html: '示意图，秒数是示意' })).style.zIndex = 4; shell.controls(text, tip('点画面上的圆点，看哪里安全、哪里危险。'), grid(2, ...bs), play); pick(0); return () => flatOk(true);
}

const END = 66;
export default {
  title: '地震和预警', question: '看预警信息怎样跑在地震波前面，收到预警以后怎么避险', prepare, flat: plan,
  enter() { mode('land'); }, leave() { ctx.view.clear(); ctx.view.show(false); },
  cover() { mode('land'); use(L, { exag: 5, base: -600, floor: 12 }, HOME); },
  steps: [
    {
      title: '预警信息跑得\n比地震波快', text: '<p>远处的手机先响了，过了几秒到几十秒才开始摇晃。</p>',
      enter() {
        mode('land'); start(); const W = waves(L.field, C), P = TOWN.map(([n, km, a]) => phone(n, at(km, a))); epi(); legend();
        ctx.shell.controls(say('震中附近的仪器测到地震，马上用电波发出预警。电波比地震波快得多。'), clip(15, (k) => { const t = k * END; put(W, t); P.forEach((p, i) => p.state(t, TOWN[i][1])); }));
      },
    },
    {
      title: '一秒一秒地看', text: '<p>黄圈是地震波，蓝色是预警信息。</p><p>预警不是预测：地震已经发生了，才发出预警。</p>',
      enter() {
        mode('land'); start(); const W = waves(L.field, C), P = TOWN.map(([n, km, a]) => phone(n, at(km, a))); epi(); legend();
        const set = (v) => { put(W, v); P.forEach((p, i) => p.state(v, TOWN[i][1])); }, play = clip(16, (t) => { set(t * END); sl.set(t * END); }, { auto: false });
        const sl = slider({ label: '地震发生后', min: 0, max: END, value: 0, format: (v) => `${Math.round(v)} 秒`, ticks: [ISSUE], marks: [[ISSUE + 5, '发出预警']], onInput: (v) => play.seek(v / END) }); ctx.shell.controls(sl, play); play.seek(12 / END);
      },
    },
    {
      title: '离震中越远，\n预警时间越多', text: '<p>拖动滑块，或者在地面上点一处，换一个地方。</p>',
      enter() {
        mode('land'); start(); const { view, shell } = ctx, W = waves(L.field, C), me = phone('这里', at(100, 42)); epi(); let line = null;
        const r = readout('手机能提前', ''), bar = h('div.race', { html: '<div><span>预警</span><i class="a"></i></div><div><span>震动</span><i class="b"></i></div>' }), e = me.el.querySelector('em');
        const set = (km, p = at(km, 42)) => { showKm = km; const s = Math.round(lead(km)); me.move(...p); if (line) line.remove(); line = view.line([[C.x, C.y], p], { color: '#ffffff', width: 5, through: .5, lift: .02 }); W.set(km * KM, 0, 0); r.set(s > 0 ? `约 ${s} 秒` : '来不及'); e.textContent = s > 0 ? `提前约 ${s} 秒` : '来不及预警'; me.el.classList.toggle('ring', s > 0); me.el.classList.toggle('hit', s <= 0); bar.querySelector('.a').style.width = `${ISSUE / 58 * 100}%`; bar.querySelector('.b').style.width = `${arrive(km) / 58 * 100}%`; if (shell.flat) shell.redrawFlat(); };
        const sl = slider({ label: '离震中', min: 10, max: 200, step: 5, value: 100, format: (v) => `${v} 千米`, ends: ['近', '远'], onInput: (v) => set(v) }); view.onTap((p) => { if (!p) return; const km = Math.max(5, Math.round(Math.hypot(p.x - C.x, p.y - C.y) / KM)); sl.set(km); set(km, [p.x, p.y]); }); shell.controls(r, bar, sl); set(100);
      },
    },
    {
      title: '离震中太近，\n来不及预警', text: '',
      enter() {
        mode('land'); start({ fit: 2.1, tx: C.x / 120000 - 1, tz: C.y / 120000 - 1.12 }); const W = waves(L.field, C), b = tag('blind', '预警盲区', at(BLIND * .62, 120)); epi(); b.show(false);
        ctx.shell.controls(say('地震波很快就到，预警还没到就已经震了。这片地方叫预警盲区，大约离震中 20—30 千米以内。感到震动，就要马上避险。'), clip(4.5, (k) => { W.set(k * BLIND * KM, 0, 0); b.show(k > .9); }));
      },
    },
    { title: '预警响了，\n这样避险', text: '', enter: drill },
  ],
};
