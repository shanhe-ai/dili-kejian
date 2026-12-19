import { h, button, toggle, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { svg, text, arrow, line, INK, BLUE, RED, SOFT } from '../../../shared/globe/diagram.js';
import { ctx, note, tag, rig, inset, lerp, clamp, SIGN } from '../common.js';
import { backdrop } from '../solid.js';
import { basin, lake, land, riverLine, BOWL, LAKES, SINK } from '../basin.js';
import { coast } from '../land.js';
import { LAKE, FRESH, SEA_SALT, lakeStart, lakeStep, lakeSalt } from '../calc.js';
import photo from '../assets/saltlake.jpg';

const OUT = '#5ab4ff', IN = '#ffa53c', VIEW = { lat: 42, lon: -90, fit: 1.02, offX: 1.5, offY: 1 };
const PLACE = { sea: ['海洋', [1.46, .05, -.45], OUT], hill: ['山地', [-.12, .66, -.1], '#ffffff'], plain: ['平原', [.80, .16, .62], '#a8d08a'], bowl: ['内陆盆地', [-1.28, .22, .06], '#f2c86a'] };
const places = () => Object.values(PLACE).map(([t, p, c]) => { const l = tag(t, p, { color: c }); l.place = true; return l; });
function model(o) { const { stage } = ctx; stage.base(); backdrop(); rig({ wide: 1.95, latMin: 16, latMax: 80, max: 3 }); stage.home({ ...VIEW, ...o }, 1); stage.rig.target.set(0, .02, 0); note(SIGN); return basin(); }
/** 沿河道亮起来的线 */
function trace(which, color, dur = 3, done) { const { stage } = ctx; return which.map((i, k) => { const l = stage.worldLine(riverLine(i, .02), { color, width: 9, ghost: .25, order: 5 }); l.grow(dur, { easing: (t) => t, done: k ? undefined : done }); return l; }); }

/** 点到地面的位置：沿视线一小步一小步找 */
function hit(x, y) { const { stage } = ctx, { L } = land(), r = stage.rayAt(x, y), o = r.origin, d = r.direction; let t = (.8 - o.y) / d.y; for (let i = 0; i < 900; i++) { const X = o.x + d.x * t, Y = o.y + d.y * t, Z = o.z + d.z * t; if (Y < -.2) return null; if (Math.abs(X) < 1.69 && Math.abs(Z) < .94 && Y <= Math.max(L.h(X, Z), L.at(L.W, X, Z), -.02)) return { x: X, z: Z }; t += .004; } return null; }
const END = { 1: ['流进了海洋', '这片地方属于外流区。', 'out', OUT], 2: ['流进了没有出口的湖', '没有流进海洋，这片地方属于内流区。', 'in', IN], 3: ['在盆地里消失了', '没有流进海洋，这片地方属于内流区。', 'in', IN] };

function drops() {
  const { stage, shell } = ctx, m = model(), { L, D } = land(); places(); let live = [];
  const box = h('div.verdict', null, '用手指点一点陆地，落下一滴雨。'), n = [0, 0], tally = h('div.tally', null), paint = () => { tally.innerHTML = `<div style="--c:${OUT}"><span>流进海洋</span><b>${n[0]}</b></div><div style="--c:${IN}"><span>没有流进海洋</span><b>${n[1]}</b></div>`; }; paint();
  const fall = (x, z) => {
    const k = D.where(x, z); if (x > coast(z) && L.h(x, z) < 0) { box.className = 'verdict'; box.textContent = '这里已经是海洋了，换一处陆地试试。'; return; }
    let p = D.path(x, z); for (let r = 0; r < 3; r++) p = p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q));
    const f = [], up = (q) => Math.max(L.h(q[0], q[1]), L.at(L.W, q[0], q[1]), 0) + .018; p.forEach((q) => f.push(q[0], up(q), q[1])); if (f.length < 6) f.push(f[0] + .002, f[1], f[2]);
    const e = END[k], len = p.length, l = stage.worldLine(f, { color: e[3], width: 8, ghost: .3, order: 5 }), key = `drop${Date.now()}`; l.progress(0); let i = 0, yy = .55; const ball = stage.label({ html: DROP, cls: 'raindrop', at: (v) => v.set(p[i][0], up(p[i]) + yy, p[i][1]) }); live.push({ l, ball });
    while (live.length > 6) { const o = live.shift(); o.l.remove(); o.ball.remove(); }
    stage.tween(key + 'f', .5, (t) => { yy = .55 * (1 - t); }, { easing: (t) => t * t, done() { stage.tween(key, clamp(len / 46, 1.2, 5), (t) => { i = Math.min(len - 1, Math.round((len - 1) * t)); l.progress(t); }, { easing: (t) => t, done() { n[k === 1 ? 0 : 1]++; paint(); box.className = `verdict ${e[2]}`; box.innerHTML = `<b>${e[0]}。</b>${e[1]}`; } }); } });
  };
  stage.onTap((_, x, y) => { const p = hit(x, y); if (p) fall(p.x, p.z); });
  const zone = toggle('外流区和内流区', false, (v) => { const a = m.u.uZoneK.value; stage.tween('zone', .6, (t) => { m.u.uZoneK.value = lerp(a, v ? 1 : 0, t); }); Z.forEach((z) => z.show(v)); });
  const Z = [['外流区', [.62, .40, -.62], OUT], ['内流区', [-.92, .46, -.10], IN]].map(([t, p, c]) => tag(t, p, { color: c, cls: 'zone', shown: false }));
  const any = () => { for (let i = 0; i < 60; i++) { const x = Math.random() * 2.7 - 1.6, z = Math.random() * 1.7 - .85; if (L.h(x, z) > .02) { fall(x, z); return; } } };
  shell.controls(tally, box, zone, button('随便落一滴', any, { kind: 'primary' }));
  return shell.on('reset', () => { live.forEach((o) => { o.l.remove(); o.ball.remove(); }); live = []; n[0] = n[1] = 0; paint(); box.className = 'verdict'; box.textContent = '用手指点一点陆地，落下一滴雨。'; });
}
const DROP = '<svg viewBox="0 0 60 78" width="60" height="78"><path d="M30 3C42 24 55 36 55 51A25 25 0 0 1 5 51C5 36 18 24 30 3Z" fill="#4fb4ff" stroke="#fff" stroke-width="5"/><path d="M17 52A13 13 0 0 0 28 64" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>';

// ---------- 湖水变咸 ----------
/** 含盐量标尺：0.1 到 100 克/升，每一大格差 10 倍 */
function gauge() {
  const W = 1180, x = (v) => 20 + W * clamp((Math.log10(Math.max(v, .1)) + 1) / 3, 0, 1), el = h('div.salt-gauge');
  el.innerHTML = `<svg viewBox="0 -14 1220 190"><rect x="20" y="74" width="${x(FRESH) - 20}" height="46" rx="8" fill="#3f9ae6"/><rect x="${x(FRESH)}" y="74" width="${W + 20 - x(FRESH)}" height="46" rx="8" fill="#d9a15a"/>
<text x="${(20 + x(FRESH)) / 2}" y="98" class="z">淡水湖</text><text x="${(x(FRESH) + W + 20) / 2}" y="98" class="z">咸水湖</text>${[[.1, '0.1'], [1, '1 克'], [10, '10'], [SEA_SALT, '海水约 35'], [100, '100']].map(([v, t]) => `<line x1="${x(v)}" x2="${x(v)}" y1="120" y2="134" stroke="#b9c8df" stroke-width="3"/><text x="${v === .1 ? 22 : v === 100 ? 1198 : x(v)}" y="158" class="k" style="text-anchor:${v === .1 ? 'start' : v === 100 ? 'end' : 'middle'}">${t}</text>`).join('')}
<g class="pin"><path d="M0 72L-20 38H20Z" fill="#fff"/><text y="10" class="v"></text></g></svg>`;
  const pin = el.querySelector('.pin'), v = el.querySelector('.v'); return Object.assign(el, { set(s) { pin.setAttribute('transform', `translate(${clamp(x(s), 190, 1030)} 0)`); pin.firstElementChild.setAttribute('transform', `translate(${x(s) - clamp(x(s), 190, 1030)} 0)`); v.textContent = `每升湖水含盐 ${s < 10 ? s.toFixed(1) : Math.round(s)} 克`; } });
}
const levelOf = (v) => (v <= 1 ? lerp(-.37, BOWL.full, Math.pow(v, .42)) : BOWL.full + (v - 1) * .10);
function lab() {
  const { stage, shell } = ctx; stage.base(); backdrop(); rig({ wide: 1.96, latMin: 6, latMax: 60 }); inset({ bottom: 10.8 + 21 }); stage.home({ lat: 20, lon: -86, fit: 1.22, offY: 0 }, 1); stage.rig.target.set(0, -.12, 0);
  const m = lake(), g = gauge(), yr = h('div.year', null); stage.overlay(h('div.salt-box', null, g)); stage.overlay(yr); note(SIGN).classList.add('above-salt');
  const p = { inflow: 1, evap: 1, open: false }; let q = lakeStart(), run = true, speed = 260, last = '';
  tag('河水流入，带来一点点盐', () => [-1.05, .20, -.28], { color: '#5cb8ff' }); tag('湖水蒸发，盐留下', () => [.12, m.u.uLevel.value + .52, .1], { color: '#dff3ff' }); const go = tag('湖水流走，带走盐', () => [.80, .16, .06], { color: '#5cb8ff', shown: false });
  const say = h('div.verdict'), state = () => {
    const s = lakeSalt(q), out = p.open && q.out > .02, t = Math.round(s * 10) / 10 >= FRESH ? (p.open && !out ? '水位降到出口以下，湖水流不出去，盐越积越多。' : p.open ? '流出去的水太少，盐还是积了下来。' : '只进不出，盐一年年积累，变成了<b>咸水湖</b>。') : out ? '有河流出，盐跟着流走，一直是<b>淡水湖</b>。' : q.year < 1 ? '河水带来一点点盐。很多年以后会怎样，接着看。' : '现在还是淡水，盐在慢慢变多。';
    if (t !== last) { say.innerHTML = last = t; } g.set(s); yr.textContent = `第 ${Math.round(q.year / 20) * 20} 年`; m.salt(clamp(Math.pow(s / 60, .62), .012, 1)); m.u.uCrust.value = clamp((s - 4) / 26, 0, 1); m.level(levelOf(q.v)); m.u.uOut.value = out ? clamp(q.out / .4, .1, 1) : 0; m.u.uIn.value = p.inflow; m.vap.amount(clamp(p.evap / 1.6, .1, 1)); m.u.uDry.value = clamp((p.evap - .7) * .8 + (1.1 - p.inflow) * .5, 0, 1); go.show(out); stage.touch();
  };
  const play = button('开始', () => { if (q.year >= 4000) q = lakeStart(); run = !run; play.set(run ? '暂停' : '继续', run ? 'pause' : 'play'); }, { kind: 'primary', icon: 'play' });
  const reset = () => { run = false; q = lakeStart(); play.set('开始', 'play'); last = ''; state(); };
  stage.tick((dt) => { if (!run) return; q = lakeStep(q, dt * speed, p); if (q.year >= 4000) { run = false; play.set('再来一次', 'play'); } state(); });
  const a = slider({ label: '入湖水量', min: .4, max: 1.6, step: .1, value: 1, color: '#5cb8ff', format: (v) => (v < .75 ? '少' : v > 1.25 ? '多' : '中等'), onInput: (v) => { p.inflow = v; state(); } }), b = slider({ label: '蒸发量', min: .6, max: 1.6, step: .1, value: 1, color: '#ffb35c', format: (v) => (v < .9 ? '小' : v > 1.3 ? '大' : '中等'), onInput: (v) => { p.evap = v; state(); } });
  const seg = segmented([[false, '没有河流出'], [true, '有河流出']], false, (v) => { p.open = v; m.u.uOpen.value = v ? 1 : 0; again(); });
  const again = () => { reset(); run = true; play.set('暂停', 'pause'); }; shell.controls(say, seg, a, b, grid(2, play, button('重来', again))); state(); play.set('暂停', 'pause'); window.__lake = () => ({ ...q, salt: lakeSalt(q) });
  return shell.on('reset', again);
}

// ---------- 外流河和内流河 ----------
function rivers() {
  const { shell } = ctx; model(); places(); let L = [], key = 0; const box = h('div.verdict');
  const T = [tag('外流河', [.50, .30, .30], { color: OUT, cls: 'zone', shown: false }), tag('内流河', [-.62, .34, .40], { color: IN, cls: 'zone', shown: false })];
  const SAY = { out: '流进海洋的河，是<b>外流河</b>。', in: '流进没有出口的湖，或者半路消失的河，是<b>内流河</b>。', all: '蓝色的是<b>外流河</b>，最后流进海洋。橙色的是<b>内流河</b>，流不进海洋。' };
  const show = (k) => { const id = ++key, go = (w, c, i, next) => { T[i].show(true); L.push(...trace(w, c, 3, () => { if (id === key && next) next(); })); }; L.forEach((l) => l.remove()); L = []; T.forEach((t) => t.show(false)); box.innerHTML = SAY[k];
    if (k !== 'in') go([0, 1, 2], OUT, 0, k === 'all' ? () => go([3, 4, 5], IN, 1) : null); else go([3, 4, 5], IN, 1); };
  const seg = segmented([['all', '都看'], ['out', '外流河'], ['in', '内流河']], 'all', show); shell.controls(box, seg, button('再流一次', () => show(seg.value), { kind: 'primary', icon: 'play' })); seg.value = 'all'; show('all'); return shell.on('reset', () => { seg.put('all'); show('all'); });
}

// ---------- 两个湖 ----------
function lakes() {
  const { stage, shell } = ctx, m = model(); let L = []; const box = h('div.verdict'), K = { closed: ['咸水湖', IN, .40, [3], '这个湖<b>没有河流出</b>。水蒸发了，盐留在湖里，越积越多，成了咸水湖。'], open: ['淡水湖', OUT, .36, [0], '这个湖<b>有河流出</b>。盐分跟着河水流走，湖水一直是淡的。'] };
  const T = Object.keys(K).map((k) => [k, tag(K[k][0], [LAKES[k].x, K[k][2], LAKES[k].z], { color: K[k][1], cls: 'zone', shown: false })]);
  const show = (k) => { L.forEach((l) => l.remove()); L = [...trace(K[k][3], K[k][1], 2.5), ring(k)]; T.forEach(([j, t]) => { if (j === k) t.show(true); }); box.innerHTML = K[k][4]; if (k === 'closed' && m.u.uSalt.value < 1) stage.tween('salt', 2.5, (t) => { m.u.uSalt.value = t; }); };
  const seg = segmented([['open', '有河流出的湖'], ['closed', '没有出口的湖']], 'open', show); stage.onTap((_, x, y) => { const p = hit(x, y); if (!p) return; const k = ['closed', 'open'].find((j) => Math.hypot((p.x - LAKES[j].x) / LAKES[j].rx, (p.z - LAKES[j].z) / LAKES[j].rz) < 1.6); if (k) { seg.put(k); show(k); } });
  let auto = 4.5; stage.tick((dt) => { if (auto > 0 && (auto -= dt) <= 0 && seg.value !== 'closed') { seg.put('closed'); show('closed'); } });
  shell.controls(box, seg, h('p.tip', null, '也可以直接点画面上的湖。')); show('open'); return shell.on('reset', () => { m.u.uSalt.value = 0; T.forEach(([, t]) => t.show(false)); seg.put('open'); show('open'); auto = 4.5; });
}

// ---------- 点一处，看讲解 ----------
const SPOTS = [
  { name: '外流河', text: '流进海洋的河，是<b>外流河</b>。外流区多在湿润、半湿润地区，水量大。', line: [0, 1, 2], c: OUT },
  { name: '内流河', text: '没有流进海洋的河，是<b>内流河</b>。水量小，有的流着流着就消失了。', line: [3, 4, 5], c: IN },
  { name: '淡水湖', text: '这个湖有河流出，盐分随河水流走，是<b>淡水湖</b>。外流区以淡水湖为主。', ring: 'open', c: OUT },
  { name: '咸水湖', text: '这个湖只进不出，水蒸发了，盐留下来，是<b>咸水湖</b>。内流区以咸水湖为主。', ring: 'closed', c: IN },
  { name: '外流区和内流区', text: '山地把两边隔开。<b>内流区</b>主要在干旱、半干旱地区，降水少，蒸发强。', zone: true },
];
function spots() {
  const { stage, shell } = ctx, m = model(), { L: A } = land(); m.u.uSalt.value = 1; places(); let L = []; const box = h('div.verdict');
  const B = SPOTS.map((S, i) => button(S.name, () => pick(i))), pick = (i) => { const S = SPOTS[i]; B.forEach((b, k) => b.classList.toggle('on', k === i)); L.forEach((l) => l.remove()); L = S.line ? trace(S.line, S.c, 2) : S.ring ? [ring(S.ring, S.c)] : []; const a = m.u.uZoneK.value; stage.tween('zone', .6, (t) => { m.u.uZoneK.value = lerp(a, S.zone ? 1 : 0, t); }); box.innerHTML = S.text; };
  stage.onTap((_, x, y) => { const p = hit(x, y); if (!p) return; const k = ['open', 'closed'].findIndex((j) => Math.hypot((p.x - LAKES[j].x) / LAKES[j].rx, (p.z - LAKES[j].z) / LAKES[j].rz) < 1.4); if (k >= 0) { pick(2 + k); return; } let best = [.10, 4]; A.lines.forEach((r, i) => r.pts.forEach((q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < best[0]) best = [d, i < 3 ? 0 : 1]; })); pick(best[1]); });
  shell.controls(box, grid(2, ...B.slice(0, 4)), B[4], h('p.tip', null, '点按钮，或者直接点画面上的河和湖。')); pick(0); return shell.on('reset', () => pick(0));
}
function ring(k, color = '#ffffff') { const L = LAKES[k], p = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832; p.push(L.x + L.rx * 1.22 * Math.cos(a), L.level + .05, L.z + L.rz * 1.25 * Math.sin(a)); } const l = ctx.stage.worldLine(p, { color, width: 9, ghost: .5, order: 6 }); l.grow(1); return l; }

function flat(step) {
  const t = (x, y, s, o) => text(x, y, s, { size: 34, w: 700, ...o });
  if (step >= 2 && step <= 4) {
    const one = (y, open) => { const lv = y + 40, id = open ? 'a' : 'b', bowl = `M60 ${y - 26}L240 ${y + 30}C350 ${y + 66} 400 ${y + 178} 640 ${y + 178}C860 ${y + 178} 890 ${y + 100} 960 ${open ? lv + 12 : y - 10}L1200 ${open ? y + 96 : y - 40}`;
      return `<clipPath id="w${id}"><path d="M240 ${lv + 8}H956V${y + 172}H240Z"/></clipPath><rect x="240" y="${lv}" width="720" height="150" fill="${open ? '#9fd3f2' : '#8fc7d0'}"/>${Array.from({ length: open ? 9 : 80 }, (_, i) => `<circle cx="${(300 + (i * .618) % 1 * 620).toFixed(0)}" cy="${(lv + 14 + (i * .7549) % 1 * 118).toFixed(0)}" r="5.5" fill="#fff" stroke="${SOFT}" stroke-width="1.5" clip-path="url(#w${id})"/>`).join('')}<path d="${bowl}V${y + 258}H60Z" fill="#dcbf93" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>${arrow([[70, y - 46], [230, y + 4]], { c: BLUE, w: 8, head: 28 })}${t(150, y - 66, '河水流入', { c: BLUE, size: 32 })}${[500, 640, 780].map((x) => arrow([[x, lv - 14], [x, lv - 92]], { c: RED, w: 6, head: 24 })).join('')}${t(640, lv - 122, '蒸发', { c: RED, size: 32 })}${open ? arrow([[985, lv - 8], [1190, y + 64]], { c: BLUE, w: 8, head: 28 }) + t(1100, y - 4, '河水流出', { c: BLUE, size: 32 }) : t(1090, y - 74, '没有出口', { size: 32 })}${t(640, y + 220, open ? '有河流出：盐分流走，淡水湖' : '只进不出：盐分积累，咸水湖', { size: 34 })}`; };
    return svg(one(176, true) + one(600, false) + text(1190, 896, SIGN, { size: 28, c: SOFT, anchor: 'end' }));
  }
  const g = `<path d="M60 470L130 440L210 500L330 520L430 470L520 330L580 210L630 280L690 190L760 330L850 420L980 470L1060 486L1110 530H1200V640H60Z" fill="#dcbf93" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M1074 496H1200V530H1110Z" fill="#8cc6ee"/><path d="M196 492Q270 530 350 516L372 500H214Z" fill="#8fc7d0"/>`;
  return svg(g + arrow([[700, 250], [800, 372], [1040, 466]], { c: BLUE, w: 10, head: 34 }) + arrow([[560, 290], [460, 446], [352, 500]], { c: '#d07a1c', w: 10, head: 34 }) + t(900, 330, '外流河', { c: BLUE, size: 42 }) + t(400, 330, '内流河', { c: '#b8620a', size: 42 }) + t(1140, 450, '海洋') + t(640, 140, '山地') + t(270, 580, '内陆盆地') + t(930, 580, '平原')
    + t(310, 730, '内流河：最后没有流进海洋', { c: '#b8620a', size: 36 }) + t(930, 730, '外流河：最后流进海洋', { c: BLUE, size: 36 }) + text(310, 780, '流进没有出口的内陆湖，', { size: 32 }) + text(310, 824, '或者消失在盆地里', { size: 32 }) + text(930, 780, '例如长江、黄河', { size: 32 }) + text(1190, 880, SIGN, { size: 28, c: SOFT, anchor: 'end' }));
}

export default {
  title: '外流河、内流河和湖水变咸', card: '外流河、内流河<br>和湖水变咸', question: '看雨水流向哪里，看湖水怎样一年年变咸', flat,
  steps: [
    { title: '有的河流进海洋，\n有的流不进海洋', text: '', enter: rivers },
    { title: '落下一滴雨，\n看它流到哪里', text: '<p>点一点山的两边，比比看。</p>', enter: drops },
    { title: '有出口的湖是淡的，\n没有出口的会变咸', text: '', enter: lakes },
    { title: '只进不出，\n盐越积越多', text: '<p>白点是盐。随时可以调。</p>', enter: lab },
    {
      title: '真实的咸水湖', text: '<p>湖在干旱的内陆盆地里，水流不出去。岸边白色的是盐。</p>',
      enter() { const { stage, shell } = ctx; stage.base(); backdrop(); stage.overlay(h('div.photo', null, h('img', { src: photo, alt: '' }), h('div.pin.a', null, '咸水湖'), h('div.pin.b', null, '盐'), h('div.pin.c', null, '晒盐的盐田'), h('div.cap', null, '尕斯库勒湖，柴达木盆地　国际空间站 2024 年 9 月拍摄　照片：NASA'))); shell.controls(h('p.tip', null, '右边一格一格的是盐田：把湖水引进去，让太阳晒干，留下盐。')); },
    },
    { title: '点一条河、一个湖，\n看它的讲解', text: '', enter: spots },
  ],
};
