import { h, button, toggle, slider, segmented, readout, grid } from '../../../shared/shell/ui.js';
import { clamp, llToVec, dayToDate } from '../../../shared/globe/geo.js';
import { orb, svg, text, INK, RED } from '../../../shared/globe/diagram.js';
import { ctx, panelOn, cap, sunRays, paperMap, preparePaper, fullDir } from '../common.js';
import { disc, loadPole, poleTex, discLabel, discLine, discPick, arrowHead, route, dragPoint, DISC_VIEW } from '../disc.js';
import { STATIONS, YELLOW_RIVER, direction, project, decOf, polarState, STATE_NAME, orderToDay, dayToOrder, yearRuns, WARM, isWarm, ahead, atPole, latText, lonText, pointText } from '../calc.js';
import nLand from '../assets/n_land.png'; import sLand from '../assets/s_land.png';

const BY = (k) => STATIONS.find((s) => s.key === k), ROWS = [BY('kunlun'), BY('qinling'), BY('taishan'), BY('zhongshan'), BY('changcheng'), YELLOW_RIVER];
const JUN = 173, DEC = 356, MONTH0 = [182, 213, 244, 274, 305, 335, 1, 32, 60, 91, 121, 152]; // 各月 1 日，从 7 月排起
const la = latText, lo = lonText;

/** 从极点上空看一年的昼夜。太阳在画面右侧 */
function season(o = {}) {
  const { stage } = ctx, sg = o.north ? 1 : -1, s = { day: o.day || JUN, playing: false };
  stage.base({ uLight: 1 }); stage.home({ lat: sg * 76, lon: o.north ? 0 : 70, fit: .74, offX: -9, ...o.view }); const T = poleTex(o.north ? 'n' : 's'); cap(!o.north, T.top, T.land, { grid: .35 });
  const sunLon = () => stage.rig.lon + 90, dir = () => llToVec(decOf(s.day), sunLon()); stage.onFrame(() => stage.globe.setSunLl(decOf(s.day), sunLon())); s.rays = sunRays(dir);
  stage.line({ lat: sg * 66.5 }, { color: '#ffc846', width: 5, r: 1.006, ghost: 0 }); stage.label({ text: o.north ? '北极圈' : '南极圈', cls: 'deg', lat: sg * 63.5, lon: o.north ? -165 : 130, r: 1.01 });
  s.dots = (o.north ? [YELLOW_RIVER] : o.only || [BY('zhongshan'), BY('changcheng')]).map((p) => stage.label({ text: p.name, lat: p.lat, lon: p.lon, cls: 'dot st', color: p.c, r: 1.006 }));
  stage.tick((dt) => { stage.rig.lon -= dt * 14; if (s.playing) s.set((s.day - 1 + dt * 22) % 365 + 1); });
  s.set = (d) => { s.day = d; if (s.onDay) s.onDay(Math.floor(d)); stage.touch(); };
  // 日期总是往后走：目标在前面就走到下一年
  s.goto = (d, dur = 2.4, delay = 0) => { const a = dayToOrder(Math.floor(s.day)), b = ahead(a, dayToOrder(d)); s.playing = false; stage.tween('day', dur * Math.max(1, (b - a) / 200), (t) => s.set(orderToDay(Math.round(a + (b - a) * t))), { delay }); };
  return s;
}
const L = 170, R = 1222, X = (i) => L + (R - L) * i / 365, FILL = { day: '#ffd35c', night: '#22345c', both: '#7f9cc4' };
/** 年历：一行一个考察站，从 7 月排到次年 6 月 */
function yearSvg(rows, { paper = false, warm = true, names = true, RH = 42 } = {}) {
  const ink = paper ? INK : '#f3f7fd', soft = paper ? '#56677f' : '#b9c8df', F = paper ? { day: '#ffd35c', night: '#41557c', both: '#d3e0ee' } : FILL, H0 = 58, BH = RH - 8; let s = '';
  MONTH0.forEach((d, i) => { const a = X(dayToOrder(d)), b = i < 11 ? X(dayToOrder(MONTH0[i + 1])) : R, w = warm && i >= 4 && i <= 8; s += `<text x="${(a + b) / 2}" y="36" font-size="28" font-weight="${w ? 700 : 500}" fill="${w ? (paper ? '#b3450c' : '#ffb27a') : soft}" text-anchor="middle" dominant-baseline="central">${(i + 6) % 12 + 1}月</text>`; });
  rows.forEach((p, j) => {
    const y = H0 + j * RH; s += `<text x="${L - 14}" y="${y + BH / 2}" font-size="30" font-weight="700" fill="${ink}" text-anchor="end" dominant-baseline="central">${p.name}</text>`;
    for (const r of yearRuns(p.lat)) { const a = X(r.from), b = X(r.to + 1); s += `<rect x="${a}" y="${y}" width="${b - a}" height="${BH}" fill="${F[r.state]}"/>`; if (names && r.state !== 'both' && b - a > 70) s += `<text x="${(a + b) / 2}" y="${y + BH / 2 + 1}" font-size="28" font-weight="700" fill="${r.state === 'day' ? '#2a1e00' : '#dbe7fb'}" text-anchor="middle" dominant-baseline="central">${STATE_NAME[r.state]}</text>`; }
  });
  const yb = H0 + rows.length * RH; if (warm) s += `<rect x="${X(WARM[0])}" y="${H0 - 6}" width="${X(WARM[1] + 1) - X(WARM[0])}" height="${yb - H0 + 4}" rx="8" fill="none" stroke="#ff8a3c" stroke-width="5"/>`;
  return { body: s, yb };
}
function calendar(s, rows) {
  const el = h('div.year'); let cur = null, day = s.day; const put = (d) => { day = d; cur.setAttribute('transform', `translate(${X(dayToOrder(d)).toFixed(1)} 0)`); };
  el.draw = (list) => { const { body, yb } = yearSvg(list), H = yb + 14; el.style.height = `${H / 10}rem`;
  el.innerHTML = `<svg viewBox="0 0 1240 ${H}" preserveAspectRatio="none">${body}<g class="cur"><path d="M0 14V${H - 8}" stroke="#fff" stroke-width="5"/><circle cy="14" r="11" fill="#fff"/></g></svg>`;
  cur = el.querySelector('.cur'); put(day); }; el.put = put; el.draw(rows);
  let id = null; const go = (e) => { const r = el.getBoundingClientRect(), i = clamp(Math.round(((e.clientX - r.left) / r.width * 1240 - L) / (R - L) * 365), 0, 364); ctx.stage.tween('day', 0, () => {}); if (el.onDrag) el.onDrag(); s.set(orderToDay(i)); };
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); go(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) go(e); }); const end = (e) => { if (e.pointerId === id) id = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  ctx.stage.overlay(el); return el;
}
/** 各站此刻的状态 */
function status(rows) { const em = rows.map(() => h('em')), el = h('div.rowtab', null, rows.map((p, i) => h('div', { style: { '--c': p.c } }, h('i'), h('b', null, `${p.name} ${la(p)}`), em[i]))); el.put = (d) => rows.forEach((p, i) => { const k = polarState(p.lat, d); if (em[i].className !== k) { em[i].className = k; em[i].textContent = STATE_NAME[k]; } }); return el; }

/** 极地圆盘加考察站 */
function stationMap(k, { lat = 88 } = {}) {
  const { stage } = ctx; stage.base(); stage.rig.latMin = 30; stage.home({ ...DISC_VIEW, lat, fit: .9 }); const d = disc(k, { net: 1 }), list = k === 's' ? STATIONS : [YELLOW_RIVER], sg = k === 's' ? -1 : 1, own = [], lab = (o) => { const l = discLabel(d, o); own.push(l); return l; };
  [[0, '0°'], [30, '30°E'], [60, '60°E'], [90, '90°E'], [120, '120°E'], [150, '150°E'], [180, '180°'], [-30, '30°W'], [-60, '60°W'], [-90, '90°W'], [-120, '120°W'], [-150, '150°W']].forEach(([l, t]) => lab( { text: t, lat: sg * 58.4, lon: l, cls: 'deg' }));
  [80, 70].forEach((v) => lab({ text: `${v}°${k === 's' ? 'S' : 'N'}`, lat: sg * v, lon: -135, cls: 'deg' })); lab({ text: k === 's' ? '南极圈' : '北极圈', lat: sg * 66.5, lon: k === 's' ? 15 : -15, cls: 'deg' });
  const tags = {}; list.forEach((p) => { tags[p.key] = lab({ text: p.name, lat: p.lat, lon: p.lon, cls: `dot st${p.key === 'kunlun' ? ' left' : p.key === 'taishan' ? ' low' : ''}`, color: p.c }); }); return { d, tags, list, remove() { own.forEach((l) => l.remove()); d.remove(); } };
}
/** 过一点的纬线和经线 */
const cross = (d, p, dur = 1) => { const sg = p.lat < 0 ? -1 : 1, a = p.lon; if (atPole(p)) return [discLabel(d, { text: la(p), lat: sg * 86.5, lon: 180, cls: 'strong plate', color: '#ffb27a' })]; // 极点没有经度
  const draw = (l) => (dur ? l.grow(dur) : l); return [draw(discLine(d, Array.from({ length: 121 }, (_, i) => [p.lat, a + i * 3]), { color: '#ff9c5a', width: 7 })), draw(discLine(d, Array.from({ length: 31 }, (_, i) => [sg * (90 - i), a]), { color: '#5ccbff', width: 7 })), discLabel(d, { text: la(p), lat: p.lat, lon: a + (p.key === 'changcheng' ? 200 : sg < 0 ? 180 : 150), cls: 'strong plate', color: '#ffb27a' }), discLabel(d, { text: lo(p), lat: p.key === 'changcheng' ? -71 : sg * 57.6, lon: a, cls: 'strong plate', color: '#8fdcff' })]; };

/** 从极点上空看的昼夜图（课本画法） */
function polarDiagram(north) {
  const one = (cx, day, name) => { const dec = decOf(day), o = orb({ cx, cy: 430, r: 235, lat: north ? 90 : -90, lon: 0 }), sg = north ? 1 : -1; let s = o.disc('#fff6da'); for (let l = 0; l < 360; l += 30) s += o.meridian(l, { w: 1.6, back: false }); s += o.parallel(sg * 30, { w: 1.6, back: false }) + o.night(llToVec(dec, 90)) + o.parallel(sg * 66.5, { c: RED, w: 4, back: false, dash: '14 9' }) + o.rim(); const day_ = sg * dec > 0; s += `<circle cx="${cx}" cy="430" r="8" fill="${RED}"/>` + text(cx, 482, day_ ? '极昼' : '极夜', { size: 40, w: 700, c: day_ ? INK : '#fff' }) + text(cx, 396, north ? '北极' : '南极', { size: 30, w: 700, c: day_ ? INK : '#fff' }); return s + text(cx, 735, name, { size: 38, w: 700 }); };
  return svg(one(315, north ? DEC : DEC, '12 月 22 日前后') + one(945, JUN, '6 月 22 日前后') + text(630, 800, '太阳光从右侧照来，红色虚线是极圈', { size: 30 }) + text(630, 850, '示意图，未按真实比例', { size: 28, c: '#56677f' }), `从${north ? '北' : '南'}极上空看昼夜`);
}
function stationDiagram() {
  const S = paperMap('s', 440, 480, 330); let s = S.svg; STATIONS.forEach((p) => { const [x, y] = S.at(p.lat, p.lon), [dx, dy, an] = { kunlun: [-18, 0, 'end'], taishan: [-8, 36, 'middle'], zhongshan: [6, -30, 'middle'] }[p.key] || [18, 0, 'start']; s += `<circle cx="${x}" cy="${y}" r="10" fill="${RED}" stroke="#fff" stroke-width="3"/>` + text(x + dx, y + dy, p.name, { size: 30, w: 700, anchor: an, halo: true }); });
  s += text(890, 200, '我国的极地考察站', { size: 34, w: 700, anchor: 'start' }); [...STATIONS, YELLOW_RIVER].forEach((p, i) => { s += text(890, 270 + i * 78, p.name, { size: 34, w: 700, anchor: 'start' }) + text(1010, 270 + i * 78, `${la(p)}，${lo(p)}`, { size: 32, anchor: 'start' }); });
  return svg(s + text(890, 760, '黄河站在北极地区，', { size: 28, anchor: 'start', c: '#56677f' }) + text(890, 800, '不在左图的范围里。', { size: 28, anchor: 'start', c: '#56677f' }), '');
}

export default {
  title: '极昼极夜与科学考察', card: '极昼极夜<br>与科学考察', question: '转动一年，看昼夜变化；认识考察站',
  load: async () => { await Promise.all([loadPole('s'), loadPole('n'), preparePaper('s', sLand), preparePaper('n', nLand)]); ctx.southCap = () => { const T = poleTex('s'); cap(true, T.top, T.land); }; },
  flat: (i) => (i === 0 ? polarDiagram(false) : i === 6 ? polarDiagram(true) : i < 3 ? svg(`<g transform="translate(10 150)">${yearSvg(ROWS, { paper: true, RH: 66 }).body}</g>` + text(630, 690, '黄色：极昼　深蓝：极夜　浅色：有昼有夜', { size: 32 }) + text(630, 750, '橙色框：南极的暖季（11 月到次年 3 月）', { size: 32, c: '#b3450c', w: 700 }) + text(630, 810, '按太阳直射点的位置计算，实际起止日期会差几天', { size: 28, c: '#56677f' }), '各考察站的极昼和极夜') : stationDiagram()),
  steps: [
    {
      title: '去南极考察，选在\n11 月到次年 3 月', text: '<p>这时是南极的<b>暖季</b>，气温较高。南极圈以内的极昼也出现在这段时间里，白天长。</p>',
      enter() {
        const { stage, shell } = ctx, s = season({ day: JUN }), el = stage.overlay(h('div.big-year.low')); s.onDay = (d) => { const q = dayToDate(d); el.innerHTML = `${q.month} 月 ${q.day} 日<small>${isWarm(d) ? '南极的暖季' : '南极的寒季'}</small>`; }; s.set(JUN);
        shell.controls(grid(2, button('寒季：6月22日', () => s.goto(JUN, 3)), button('暖季：12月22日', () => s.goto(DEC, 3)))); s.goto(DEC, 5, 1);
      },
    },
    {
      title: '转动一年：\n极昼和极夜', text: '<p>橙色框是<b>暖季</b>（11 月到次年 3 月）。在年历上左右拖动，看各站的变化。</p>',
      enter() {
        const { shell } = ctx, s = season({ day: 274, view: { fit: .58, offY: -13.5 } }), cal = (panelOn(), calendar(s, ROWS)), st = status([BY('kunlun'), BY('zhongshan'), BY('changcheng')]), out = readout('日期', '');
        const play = toggle('播放', false, (v) => { s.playing = v; play.set(v ? '暂停' : '播放', v ? 'pause' : 'play'); }, { icon: 'play' }), stop = () => { s.playing = false; play.put(false); play.set('播放', 'play'); }; cal.onDrag = stop;
        s.onDay = (d) => { const q = dayToDate(d); out.set(`${q.month} 月 ${q.day} 日`, isWarm(d) ? '日期（南极的暖季）' : '日期（南极的寒季）'); cal.put(d); st.put(d); }; s.set(274);
        const go = (d) => () => { stop(); s.goto(d, 1.8); }; shell.controls(out, st, grid(3, button('6月22日', go(JUN)), button('12月22日', go(DEC)), play)); s.playing = true; play.put(true); play.set('暂停', 'pause');
      },
    },
    {
      title: '纬度越高，\n极昼越长', text: '<p>极昼和极夜只出现在极圈以内。长城站（62°S）在南极圈以外，每天都有昼有夜。</p>',
      enter() {
        const { stage, shell } = ctx, s = season({ day: DEC, only: [BY('changcheng'), BY('zhongshan')], view: { fit: .7, offY: -10 } }); panelOn(); let lat = 62, ring = null, run = null; const here = () => ({ name: '虚线处', lat: -lat }), rows = () => [here(), BY('zhongshan'), BY('changcheng')], c = calendar(s, rows()); s.onDay = (d) => c.put(d);
        const count = (k) => yearRuns(-lat).filter((r) => r.state === k).reduce((n, r) => n + r.to - r.from + 1, 0), a = readout('极昼', ''), b = readout('极夜', '');
        const set = (v) => { lat = v; if (ring) ring.remove(); ring = stage.line({ lat: -Math.min(89.4, lat) }, { color: '#ff8a5c', width: 5, dashed: true, r: 1.007 }); c.draw(rows()); a.set(count('day') ? `约 ${count('day')} 天` : '没有'); b.set(count('night') ? `约 ${count('night')} 天` : '没有'); stage.touch(); };
        const sl = slider({ label: '虚线的纬度', min: 60, max: 90, step: .5, value: lat, format: (v) => `${v}°S`, marks: [[66.5, '南极圈'], [80.5, '昆仑站'], [89, '极点']], onInput: (v) => { stage.tween('lat', 0, () => {}); set(v); } });
        shell.controls(h('div.days', null, a, b), sl, grid(2, button('移向极点', run = (_, delay = 0) => { const f = lat >= 89.5 ? 60 : lat; stage.tween('lat', 5, (t) => { const v = Math.round((f + (90 - f) * t) * 2) / 2; if (v !== lat) { sl.set(v); set(v); } }, { easing: (x) => x, delay }); }, { kind: 'primary', icon: 'play' }), button('回到长城站', () => { stage.tween('lat', 0, () => {}); sl.set(62); set(62); }))); set(lat); run(null, 1.2);
      },
    },
    {
      title: '我国的极地考察站', text: '<p>极地是科学考察的宝地，也是<b>天然的实验室</b>。点一个站，看它在哪条纬线和经线上。</p>',
      enter() {
        const { stage, shell } = ctx, box = h('div.card'), ALL = [...STATIONS, YELLOW_RIVER]; let m = null, ex = [], k = null, on = false, at = 0, acc = 0;
        const bs = ALL.map((p) => toggle(p.name, false, () => { stop(); pick(p); }, { color: p.c })), play = toggle('依次介绍', false, (v) => { on = v; acc = 9; at = -1; play.set(v ? '暂停' : '依次介绍', v ? 'pause' : 'play'); }, { icon: 'play' }), stop = () => { on = false; play.put(false); play.set('依次介绍', 'play'); };
        function pick(p) {
          const n = p.lat < 0 ? 's' : 'n'; ex.forEach((l) => l.remove()); if (n !== k) { if (m) m.remove(); m = stationMap(n); k = n; } ex = cross(m.d, p); box.style.setProperty('--c', p.c); bs.forEach((b, i) => b.put(ALL[i] === p)); m.list.forEach((q) => m.tags[q.key].el.classList.toggle('on', q === p));
          box.replaceChildren(h('div.t', null, `${p.name}（${p.year} 年建成）`), h('div.p', { html: `<span>${la(p)}</span><span>${lo(p)}</span>` }), h('div.n', null, p.note));
        }
        stage.tick((dt) => { if (!on) return; acc += dt; if (acc < 3.6) return; acc = 0; if (++at >= ALL.length) { stop(); return; } pick(ALL[at]); });
        stage.onTap((_, x, y) => { let b = null, bd = 7 * stage.size.rem; m.list.forEach((p) => { const q = m.tags[p.key].xy, r = (m.tags[p.key].el.firstElementChild || m.tags[p.key].el).getBoundingClientRect(), e = x > r.left && x < r.right && y > r.top && y < r.bottom ? 0 : q ? Math.hypot(q.x - x, q.y - y) : 1e9; if (e < bd) { bd = e; b = p; } }); if (b) { stop(); pick(b); } });
        shell.controls(box, play, grid(3, ...bs)); pick(BY('changcheng')); play.click(); at = 0; acc = 0; // 打开就依次介绍
      },
    },
    {
      title: '拖动圆点，\n读经纬度', text: '<p>离极点越近，纬度越高。<b>橙色</b>圈是纬线，<b>蓝色</b>线是经线。</p>',
      enter() {
        const { stage, shell } = ctx; let m = null, ex = [], k = null; const pos = h('div.q'), say = h('div.n');
        const show = () => { ex.forEach((l) => l.remove()); const c = { key: '', lat: P.lat, lon: P.lon }; ex = cross(m.d, c, 0); pos.innerHTML = atPole(c) ? `<span class="la">${pointText(c)}</span>` : `<span class="la">${la(c)}</span>，<span class="lo">${lo(c)}</span>`; const t = project(c.lat, c.lon, k === 's'), near = m.list.find((s) => { const q = project(s.lat, s.lon, k === 's'); return Math.hypot(q[0] - t[0], q[1] - t[1]) < .07; }), sg = k === 's' ? '南' : '北'; say.textContent = near ? `这里是${near.name}附近。` : Math.abs(c.lat) > 66.5 ? `在${sg}极圈以内，有极昼和极夜。` : `在${sg}极圈以外，没有极昼和极夜。`; };
        const P = dragPoint(() => m.d, { color: '#ff5f57', lat: -75, lon: 40, onMove: show }), use = (n) => { if (m) { ex.forEach((l) => l.remove()); ex = []; m.remove(); P.set(-P.lat, P.lon); } k = n; m = stationMap(n); show(); };
        stage.onTap((_, x, y) => { if (discPick(m.d, x, y)) P.to(x, y); });
        shell.controls(h('div.task', null, h('div.k', null, '圆点的位置'), pos, say), segmented([['s', '南极地区'], ['n', '北极地区']], 's', use), h('p.tip', null, '也可以直接点地图，圆点会移过去。')); use('s');
      },
    },
    {
      title: '考察站之间的方向', text: '<p>越靠近南极点越靠<b>南</b>，顺着地球自转的方向是<b>东</b>。</p>',
      enter() {
        const { shell } = ctx, m = stationMap('s'), q = h('div.q'), n = h('div.n'); let A = BY('changcheng'), B = BY('zhongshan'), ex = [];
        discLine(m.d, Array.from({ length: 13 }, (_, i) => [-61.2, 33 + i * 1.8]), { color: '#ff7a3c', width: 9 }); arrowHead(m.d, [-61.2, 54], [-61.2, 56], '#ff7a3c'); discLabel(m.d, { text: '向东自转', lat: -63.8, lon: 41, cls: 'strong', color: '#ffb27a' });
        const opt = STATIONS.map((p) => [p.key, p.name[0] + p.name[1]]), show = () => { ex.forEach((l) => l.remove()); const r = route(m.d, A, B, 1.1); ex = r.lines; sa.put(A.key); sb.put(B.key); m.list.forEach((p) => m.tags[p.key].el.classList.toggle('on', p === A || p === B)); q.textContent = `${B.name}在${A.name}的${fullDir(direction(A, B))}方向`; n.textContent = `从${A.name}出发，${r.text}。`; };
        const sa = segmented(opt, A.key, (v) => { const p = BY(v); if (p === B) B = A; A = p; show(); }), sb = segmented(opt, B.key, (v) => { const p = BY(v); if (p === A) A = B; B = p; show(); });
        shell.controls(h('div.task', null, q, n), h('div.pair', null, h('b', null, '从'), sa), h('div.pair', null, h('b', null, '到'), sb), grid(2, button('走一遍', show, { kind: 'primary', icon: 'play' }), button('反过来', () => { [A, B] = [B, A]; show(); }))); show();
      },
    },
    {
      title: '北极的黄河站：\n季节和南极相反', text: '<p>黄河站在 79°N。6 月 22 日前后是北半球的夏季，黄河站是<b>极昼</b>；12 月 22 日前后是<b>极夜</b>。南极和北极的季节正好相反。</p>',
      enter() {
        const { shell } = ctx; panelOn(); const s = season({ north: true, day: DEC, view: { fit: .74, offY: -8 } }), c = calendar(s, [YELLOW_RIVER, BY('zhongshan')]), out = readout('日期', ''), st = status([YELLOW_RIVER, BY('zhongshan')]); s.onDay = (d) => { const q = dayToDate(d); out.set(`${q.month} 月 ${q.day} 日`); c.put(d); st.put(d); }; s.set(DEC);
        shell.controls(out, st, grid(2, button('12月22日', () => s.goto(DEC, 3)), button('6月22日', () => s.goto(JUN, 3)))); s.goto(JUN, 5, 1);
      },
    },
  ],
};
