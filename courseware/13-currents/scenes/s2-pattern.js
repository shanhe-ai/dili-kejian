import { h, button, toggle, segmented, grid } from '../../../shared/shell/ui.js';
import { svg, text, arrow, INK, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, O, CURRENTS, GYRES, byId, MONSOON, AT_FULL, flow, warmCold, globeAt, places, note, CREDIT, named, bigArrow, indian, facts, picks, playButton, go, WARM, COLD } from '../common.js';

// ---------- 教材上的世界洋流模式图 ----------
const R = '#d8362f', B = '#1f78c1', MON = '#d99100', LAND = '#e6d3a3';
const key = (kind) => `<svg viewBox="0 0 80 24"><path d="M2 12H62" stroke="${kind === 'warm' ? WARM : COLD}" stroke-width="7"${kind === 'warm' ? '' : ' stroke-dasharray="15 8"'}/><path d="M78 12L58 2v20z" fill="${kind === 'warm' ? WARM : COLD}"/></svg>`;
const legendBox = () => ctx.stage.overlay(h('div.keys', null, h('div', { html: key('warm') + '暖流' }), h('div', { html: key('cold') + '寒流' })));
/** 模式图里的十支洋流。坐标在 600 × 760 的框里，x0–x1 是大洋的西岸和东岸；从上游到下游 */
export const SLOTS = [
  { id: 'n-high-w', p: [[128, 78], [122, 196]], dir: 1, kind: 'cold', part: 'nh', say: '在大洋西岸向低纬度流，是寒流' },
  { id: 'n-high-e', p: [[478, 196], [472, 78]], dir: 1, kind: 'warm', part: 'nh', say: '在大洋东岸向高纬度流，是暖流' },
  { id: 'n-west', p: [[168, 226], [432, 226]], dir: 1, kind: 'warm', part: 'nl', say: '西风推动，自西向东流，是暖流' },
  { id: 'n-low-w', p: [[122, 346], [122, 256]], dir: 1, kind: 'warm', part: 'nl', say: '在大洋西岸向高纬度流，是暖流' },
  { id: 'n-low-e', p: [[478, 256], [478, 346]], dir: 1, kind: 'cold', part: 'nl', say: '在大洋东岸向低纬度流，是寒流' },
  { id: 'n-eq', p: [[432, 372], [168, 372]], dir: 1, kind: 'warm', part: 'nl', say: '东北信风推动，自东向西流，是暖流' },
  { id: 's-eq', p: [[432, 452], [168, 452]], dir: 1, kind: 'warm', part: 'sl', say: '东南信风推动，自东向西流，是暖流' },
  { id: 's-low-w', p: [[122, 480], [122, 586]], dir: 1, kind: 'warm', part: 'sl', say: '在大洋西岸向高纬度流，是暖流' },
  { id: 's-low-e', p: [[478, 586], [478, 480]], dir: 1, kind: 'cold', part: 'sl', say: '在大洋东岸向低纬度流，是寒流' },
  { id: 's-west', p: [[110, 634], [490, 634]], dir: 1, kind: 'cold', part: 'ww', say: '西风推动，自西向东环绕南极大陆，是寒流' },
];
const COAST_W = 'M0 18H196C150 34 96 44 88 96S70 170 84 226S60 320 70 384S40 450 66 520S96 560 78 604L60 618H0Z', COAST_E = 'M600 18H404C452 34 504 44 512 96S532 170 516 226S540 320 530 384S560 450 534 520S506 560 522 604L540 618H600Z';
const arr = (p, kind, { w = 11, op = 1, hl } = {}) => { // 暖流红色实线，寒流蓝色虚线
  const [a, b] = p, an = Math.atan2(b[1] - a[1], b[0] - a[0]), ux = Math.cos(an), uy = Math.sin(an), c = kind === 'warm' ? R : B, H = 30, x = b[0] - ux * H * .7, y = b[1] - uy * H * .7;
  return `<g opacity="${op}">${hl ? `<path d="M${a}L${b}" stroke="#ffc846" stroke-width="${w + 18}" stroke-linecap="round" opacity=".55"/>` : ''}<path d="M${a[0]} ${a[1]}L${x} ${y}" stroke="${c}" stroke-width="${w}"${kind === 'warm' ? '' : ' stroke-dasharray="22 11"'} fill="none"/><path d="M${b[0] + ux * 4} ${b[1] + uy * 4}L${b[0] - ux * H - uy * 19} ${b[1] - uy * H + ux * 19}L${b[0] - ux * H + uy * 19} ${b[1] - uy * H - ux * 19}Z" fill="${c}"/></g>`;
};
const LATS = [['60°N', 136], ['30°N', 300], ['0°', 412], ['30°S', 540], ['60°S', 690]];
const basin = (names = true) => `<rect width="600" height="760" rx="18" fill="#d8ebf6"/><path d="${COAST_W}" fill="${LAND}" stroke="#b79a5c" stroke-width="3"/><path d="${COAST_E}" fill="${LAND}" stroke="#b79a5c" stroke-width="3"/><path d="M0 18V0H600V18Z" fill="${LAND}"/><path d="M0 760V722C120 704 220 728 320 712S520 706 600 720V760Z" fill="#f4f8fb" stroke="#9fb3c6" stroke-width="3"/>`
  + `<line x1="66" x2="534" y1="412" y2="412" stroke="#d8362f" stroke-width="3"/>` + (names ? LATS.map(([t, y]) => `<line x1="76" x2="524" y1="${y}" y2="${y}" stroke="#8fa9bf" stroke-width="2" stroke-dasharray="8 8" opacity="${y === 412 ? 0 : .7}"/>`).join('') : '');
const spin = (cx, cy, cw, t) => { const p = []; for (let i = 0; i <= 24; i++) { const a = (cw ? -210 + 290 * i / 24 : 30 - 290 * i / 24) * O.D2R; p.push([cx + 56 * Math.cos(a), cy + 34 * Math.sin(a)]); } return arrow(p, { c: INK, w: 4, head: 18 }) + text(cx, cy, t, { size: 28, w: 700, halo: 1 }); };
/** 完整的模式图，part 是要突出的部分 */
export function pattern(part) {
  const on = (s) => !part || part === s; let s = `<g transform="translate(150 104) scale(1.03)">${basin()}`;
  for (const a of SLOTS) s += arr(a.p, a.kind, { op: on(a.part) ? 1 : .22 });
  s += `<g opacity="${on('nh') ? 1 : .25}">${spin(300, 136, false, '逆时针')}</g><g opacity="${on('nl') ? 1 : .25}">${spin(300, 300, true, '顺时针')}</g><g opacity="${on('sl') ? 1 : .25}">${spin(300, 540, false, '逆时针')}</g><g opacity="${on('ww') ? 1 : .25}">${text(300, 682, '西风漂流', { size: 30, w: 700, halo: true })}</g></g>`;
  s += LATS.map(([t, y]) => text(140, 104 + y * 1.03, t, { size: 28, anchor: 'end', c: SOFT })).join('');
  const mon = (y, t, cw, sub) => { const w = 336, x = 846; let m = `<rect x="${x}" y="${y}" width="${w}" height="236" rx="18" fill="#d8ebf6"/><path d="M${x} ${y + 18}a18 18 0 0 1 18 -18h${w - 36}a18 18 0 0 1 18 18v26c-30 24-64 6-84 22l-30 46-34-50c-30-8-40 10-66 2l-44 34-30-46c-20-8-40-6-52-12z" fill="${LAND}" stroke="#b79a5c" stroke-width="3"/>`; const p = []; for (let i = 0; i <= 30; i++) { const a = (cw ? -160 + 300 * i / 30 : -20 - 300 * i / 30) * O.D2R; p.push([x + w / 2 + 118 * Math.cos(a), y + 160 + 42 * Math.sin(a)]); } return m + arrow(p, { c: MON, w: 8, head: 26 }) + text(x + w / 2, y + 160, sub, { size: 30, w: 700 }) + text(x + w / 2, y + 266, t, { size: 30, w: 600 }); };
  s += `<g opacity="${on('in') ? 1 : .25}">${text(1014, 116, '北印度洋：随季风换方向', { size: 30, w: 700 })}${mon(146, '冬季，刮东北季风', false, '逆时针')}${mon(456, '夏季，刮西南季风', true, '顺时针')}</g>`;
  s += `<g>${arr([[846, 780], [940, 780]], 'warm', { w: 9 })}${text(960, 780, '暖流', { size: 30, anchor: 'start' })}${arr([[1046, 780], [1140, 780]], 'cold', { w: 9 })}${text(1160, 780, '寒流', { size: 30, anchor: 'start' })}${arrow([[846, 828], [940, 828]], { c: MON, w: 9, head: 30 })}${text(960, 828, '季风洋流', { size: 30, anchor: 'start' })}${text(1014, 878, '示意图，未按真实比例', { size: 28, c: SOFT })}</g>`;
  return svg(s, '世界洋流模式图');
}

/** 环流的大箭头圈：沿椭圆一周，留一个缺口 */
function ring(g, o = {}) { const p = [], a = o.a || 11, b = o.b || 34; for (let i = 0; i <= 20; i++) { const t = (g.turn > 0 ? 200 - i * 16 : -20 + i * 16) * O.D2R; p.push([g.c[0] + a * Math.sin(t), g.c[1] + b * Math.cos(t)]); } return bigArrow(p, { color: '#ffc846', w: o.w || 3.4, opacity: .9 }); }
const turnTag = (g, shown = true) => ctx.stage.label({ text: g.turn > 0 ? '顺时针' : '逆时针', lat: g.c[0], lon: g.c[1], cls: 'tag', color: '#ffc846', textColor: '#231a02', shown });
/** 按钮选一个大洋，画出它的环流和组成的洋流 */
function tour(ids, say) {
  const { shell } = ctx, f = facts(); let live = [];
  shell.controls(f, picks(ids.map((id) => { const g = GYRES.find((q) => q.id === id); return [g.name, () => { live.forEach((x) => x.show(false)); go(g.view); live = [named(g.parts, { w: 2.5, each: .6 }), turnTag(g)]; f.set(...say(g)); }]; })));
}

// ---------- 一支一支画出模式图 ----------
const DRAW = ['n-eq', 'n-low-w', 'n-west', 'n-low-e', 'n-high-e', 'n-high-w', 's-eq', 's-low-w', 's-west', 's-low-e'].map((id) => SLOTS.findIndex((x) => x.id === id));
export const REAL = { // 模式图上的每一支，在太平洋、大西洋里是哪支洋流
  P: { 'n-high-w': 'oyashio', 'n-high-e': 'alaska', 'n-west': 'npc', 'n-low-w': 'kuroshio', 'n-low-e': 'california', 'n-eq': 'nec-p', 's-eq': 'sec-p', 's-low-w': 'eac', 's-low-e': 'peru', 's-west': 'wwd' },
  A: { 'n-high-w': 'labrador', 'n-high-e': 'nac', 'n-west': 'nac', 'n-low-w': 'gulf', 'n-low-e': 'canary', 'n-eq': 'nec-a', 's-eq': 'sec-a', 's-low-w': 'brazil', 's-low-e': 'benguela', 's-west': 'wwd' },
};
function drawing() {
  const { stage, shell } = ctx; let sea = 'P', n = 0, arrows = {}, acc = 0, hot = -1; const f = facts(), map = h('div.pattern'); stage.overlay(map);
  map.innerHTML = `<svg viewBox="0 0 600 760">${basin()}${SLOTS.map((s, i) => { const [a, b] = s.p, x = Math.min(a[0], b[0]) - 40, y = Math.min(a[1], b[1]) - 32; return `<g class="slot" data-i="${i}"><rect x="${x}" y="${y}" width="${Math.abs(a[0] - b[0]) + 80}" height="${Math.abs(a[1] - b[1]) + 64}" rx="20" fill="transparent"/><g class="plain">${arr(s.p, s.kind, { w: 13 })}</g><g class="lit">${arr(s.p, s.kind, { w: 13, hl: true })}</g></g>`; }).join('')}<text x="300" y="412" font-size="30" fill="#b02a24" text-anchor="middle" dominant-baseline="central" stroke="#d8ebf6" stroke-width="10" paint-order="stroke">赤道</text><text x="300" y="735" font-size="28" fill="${SOFT}" text-anchor="middle" dominant-baseline="central">示意图，未按真实比例</text></svg>`;
  const G = [...map.querySelectorAll('.slot')], idOf = (i) => REAL[sea][SLOTS[i].id];
  const paint = () => { G.forEach((g, i) => { const on = DRAW.indexOf(i) < n; g.classList.toggle('drawn', on); g.classList.toggle('hot', on && i === hot); }); for (const k in arrows) arrows[k].a.dim(hot < 0 || idOf(hot) === k ? .95 : .4); };
  const arrowOf = (id) => arrows[id] || (arrows[id] = named([id], { w: 2.6, grow: 1.4 }).list[0]);
  const pick = (i) => { hot = i; const c = byId(idOf(i)); arrowOf(c.id).a.grow(1.4); f.set(['这一支是', `<i class="${c.kind === 'warm' ? 'w' : 'c'}">${c.name}</i>`], ['方向', SLOTS[i].say]); paint(); };
  const step = () => { if (n >= DRAW.length) { hot = -1; paint(); f.set(['画完了', '中低纬度：西岸暖流，东岸寒流'], ['中高纬度', '西岸寒流，东岸暖流；南半球是西风漂流']); play.put(false); D.on = false; return; } n++; pick(DRAW[n - 1]); };
  const D = { on: true }, reset = () => { for (const k in arrows) { arrows[k].a.show(false); arrows[k].l.remove(); } arrows = {}; n = 0; acc = 1.6; D.on = true; play.put(true); paint(); };
  const play = playButton(true, (v) => { if (v && n >= DRAW.length) reset(); D.on = v; });
  map.addEventListener('click', (e) => { const g = e.target.closest('.slot'); if (!g || !g.classList.contains('drawn')) return; D.on = false; play.put(false); pick(+g.dataset.i); });
  stage.tick((dt) => { if (!D.on) return; acc += dt; if (acc > 2.6) { acc = 0; step(); } });
  const views = { P: { lat: 2, lon: -165 }, A: { lat: 8, lon: -32 } }, look = (k) => ({ ...views[k], fit: .68, offX: -31 });
  stage.home(look('P'));
  shell.controls(f, segmented([['P', '太平洋'], ['A', '大西洋']], 'P', (v) => { sea = v; stage.home(look(v)); reset(); }), grid(2, play, button('下一支', () => { if (n >= DRAW.length) return; D.on = false; play.put(false); step(); })), h('p.tip', null, '画出来的箭头都可以点，地球上会标出它是哪支洋流。')); reset();
}
/** 一支洋流的走向，写成一句话 */
export function course(c) {
  if (c.id === 'wwd') return '自西向东，环绕南极大陆'; const a = c.path[0], b = c.path[c.path.length - 1], dl = ((b[1] - a[1]) % 360 + 540) % 360 - 180, d = Math.abs(b[0]) - Math.abs(a[0]);
  return `向${O.dirOf(dl * Math.cos((a[0] + b[0]) / 2 * O.D2R), b[0] - a[0])}流${d > 6 ? '，从低纬度到高纬度' : d < -6 ? '，从高纬度到低纬度' : ''}`;
}

const PART = [null, 'nl', 'nh', 'ww', 'in', null, null];
export default {
  title: '洋流的分布规律', card: '洋流的<br>分布规律', question: '从真实的流动里，画出世界洋流模式图', flat: (step) => pattern(PART[step]),
  steps: [
    {
      title: '北半球环流顺时针，\n南半球环流逆时针', text: '<p>这是太平洋。从上往下看，赤道以北和赤道以南各有一个巨大的环流，转动的方向相反。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 0, lon: -160 }); places(['太平洋']); note(CREDIT); flow({ count: 4200 }); stage.line({ lat: 0 }, { color: '#ff5f57', width: 4 }); stage.label({ text: '赤道', lat: 0, lon: -102, cls: 'strong', color: '#ff8a84' });
        const G = [GYRES[0], { ...GYRES[2], c: [-26, -150] }], R = G.map((g) => { turnTag(g); return ring(g, { a: 12, b: 36 }); }), play = () => R.forEach((r, i) => r.grow(1.8, .4 + i * 1.4));
        shell.controls(button('再画一遍', play, { icon: 'reset' }), toggle('显示大箭头', true, (v) => R.forEach((r) => r.show(v)))); play();
      },
    },
    {
      title: '中低纬度海区的环流', text: '<p>以副热带（纬度 30° 附近）海区为中心。<b>大洋西岸是暖流，大洋东岸是寒流。</b></p>',
      enter() { globeAt(GYRES[0].view); places(['太平洋', '大西洋', '印度洋']); note(CREDIT); legendBox(); flow({ color: warmCold, opacity: .55, width: 4.5 }); tour(['np', 'na', 'sp', 'sa', 'si'], (g) => [['转动方向', `${g.name}：${g.turn > 0 ? '顺时针' : '逆时针'}`], ['西岸 → 东岸', `<i class="w">${byId(g.parts[1]).name}</i> → <i class="c">${byId(g.parts[3]).name}</i>`]]); },
    },
    {
      title: '北半球中高纬度\n海区的环流', text: '<p>以副极地（纬度 60° 附近）海区为中心，<b>逆时针</b>转。<b>大洋西岸是寒流，大洋东岸是暖流。</b></p>',
      enter() { globeAt(GYRES[6].view); places(['太平洋', '大西洋']); note(CREDIT); legendBox(); flow({ color: warmCold, opacity: .55, width: 4.5 }); tour(['nan', 'npn'], (g) => [['转动方向', `${g.name}：逆时针`], ['西岸 → 东岸', g.id === 'nan' ? '<i class="c">拉布拉多寒流</i> → <i class="w">北大西洋暖流</i>' : '<i class="c">千岛寒流</i> → <i class="w">阿拉斯加暖流</i>']]); },
    },
    {
      title: '南半球中高纬度\n是西风漂流', text: '<p>从南极上空往下看，南纬 40° 到 60° 几乎全是海洋，没有陆地挡住。海水终年受西风吹送，<b>自西向东环绕南极大陆</b>，性质是寒流。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: -74, lon: 60, fit: .94 }); ['南极洲', '大洋洲', '非洲', '南美洲'].forEach((t, i) => stage.label({ text: t, lat: [-84, -25, -22, -38][i], lon: [60, 134, 24, -68][i], cls: 'region', place: true, edge: .12 })); note(CREDIT); [-40, -60].forEach((v) => { stage.line({ lat: v }, { color: '#ffffff', width: 3, opacity: .7 }); stage.label({ text: `${-v}°S`, lat: v, lon: 78, cls: 'strong' }); });
        flow({ box: { lat: -52, lon: 0, dlat: 16, dlon: 180 }, share: .85 }); const N = named(['wwd'], { w: 2.6, grow: 4, names: false }); stage.label({ text: '西风漂流', lat: -50, lon: 106, cls: 'cur', color: COLD }); let spin = true; stage.tick((dt) => { if (spin && !stage.unfolded) stage.rig.lon -= dt * 4; });
        shell.controls(facts(['和北半球比', '北半球同纬度有大陆阻挡，形成环流；南半球没有，海水绕着地球转']), grid(2, playButton(true, (v) => { spin = v; }, ['转动', '停住']), button('再画一遍', () => N.play(), { icon: 'reset' })));
      },
    },
    {
      title: '北印度洋的洋流\n冬夏方向相反', text: '<p>别处的洋流全年方向大致不变。北印度洋受季风影响，洋流随季节换方向，叫<b>季风洋流</b>。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 8, lon: 72, fit: 1.35, lon0: 75 }); places(['印度洋', '太平洋', '大洋洲', '欧洲']); stage.label({ text: '北印度洋', lat: 15.5, lon: 64, cls: 'sea', place: true }); note(`${CREDIT}（1 月、7 月）`);
        const f = flow({ field: (a, b, m) => indian().at(a, b, m), month: 0, count: 2000, box: { lat: 8, lon: 72, dlat: 20, dlon: 35 }, share: 1, width: 6.5 }), box = facts();
        const W = bigArrow(MONSOON.winter, { color: '#ffc846', w: 2.4, opacity: .9 }).show(false), S = bigArrow(MONSOON.summer, { color: '#ffc846', w: 2.4, opacity: .9 }).show(false), tg = stage.label({ text: '', lat: 1, lon: 68, cls: 'tag', color: '#ffc846', textColor: '#231a02' });
        const put = (k) => { f.set(k ? 6 : 0); W.show(!k); S.show(!!k); (k ? S : W).grow(2, .5); tg.set(k ? '顺时针' : '逆时针'); box.set(['盛行风', k ? '西南季风' : '东北季风'], ['北部的海水', k ? '向东流，环流顺时针' : '向西流，环流逆时针']); };
        shell.controls(box, segmented([[0, '冬季（1 月）'], [1, '夏季（7 月）']], 0, put)); put(0);
      },
    },
    {
      title: '从真实的流动里\n画出模式图', text: '<p>左边是真实的洋流，右边把它画成教材上的模式图，一支一支来。</p>',
      enter() { globeAt({ lat: 2, lon: -165 }); flow({ count: 3600, opacity: .6, width: 4.5 }); drawing(); },
    },
    {
      title: '世界主要洋流', text: '<p>展开成世界地图。点一支洋流，看它的名称、寒暖和方向。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 5, lon: -160 }, { uDim: .7 }); stage.unfold(true); const N = named(CURRENTS.map((c) => c.id), { w: 3.2, each: .03 }), f = facts(['点一支洋流', '名称、寒暖和方向会写在这里']); legendBox(); let kind = 'all', sel = null, full = false;
        N.list.forEach((x) => { const q = AT_FULL[x.c.id]; x.near = x.l; x.far = q ? stage.label({ text: x.c.name, lat: q[0], lon: q[1], cls: 'cur', color: x.c.kind === 'warm' ? WARM : COLD }) : x.l; x.far.show(x.far === x.l); }); // 看全图时换一套错开的名字位置
        const paint = () => N.list.forEach((x) => { const on = kind === 'all' || x.c.kind === kind; x.a.show(on); x.near.show(on && labels && (!full || x.far === x.near)); if (x.far !== x.near) x.far.show(on && labels && full); x.a.dim(!sel || sel === x ? .95 : .35); }); let labels = true; const view = (v, d) => { full = !!v.full; paint(); go(v, d); };
        stage.onTap((p) => {
          if (!p) return; let best = null, d = 8; const cs = Math.cos(p.lat * O.D2R);
          for (const x of N.list) { if (kind !== 'all' && x.c.kind !== kind) continue; const P = [...x.c.path]; for (let i = 0; i < P.length; i++) for (let k = 0; k < (i ? 4 : 1); k++) { const a = P[Math.max(0, i - 1)], b = P[i], t = i ? (k + 1) / 4 : 1, w = (v) => ((v + 180) % 360 + 360) % 360 - 180, la = a[0] + (b[0] - a[0]) * t, lo = a[1] + w(b[1] - a[1]) * t, e = Math.hypot(la - p.lat, w(lo - p.lon) * cs); if (e < d) { d = e; best = x; } } const at = full && AT_FULL[x.c.id] || x.c.at, e = Math.hypot(at[0] - p.lat, (((at[1] - p.lon + 180) % 360 + 360) % 360 - 180) * cs * .5); if (e < Math.min(d, 4)) { d = e; best = x; } }
          sel = best; paint(); if (best) { best.a.grow(1.2); (full ? best.far : best.near).show(true); const c = best.c; f.set([c.kind === 'warm' ? '暖流' : '寒流', `<i class="${c.kind === 'warm' ? 'w' : 'c'}">${c.name}</i>`], ['方向', course(c)]); } else f.set(['点一支洋流', '名称、寒暖和方向会写在这里']);
        });
        shell.controls(f, segmented([['all', '全部'], ['warm', '暖流'], ['cold', '寒流']], 'all', (v) => { kind = v; sel = null; paint(); }), picks([['太平洋', () => view({ lat: 5, lon: -160 }, 2.2)], ['大西洋', () => view({ lat: 10, lon: -35 })], ['印度洋', () => view({ lat: -15, lon: 78 })], ['全图', () => view({ lon: -160, full: true })]]), toggle('显示名字', true, (v) => { labels = v; paint(); }));
        return () => stage.unfold(false);
      },
    },
  ],
};
