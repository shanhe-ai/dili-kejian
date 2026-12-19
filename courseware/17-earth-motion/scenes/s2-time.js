import { button, toggle, slider, segmented, grid } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import * as C from '../calc.js';
import * as F from '../flat.js';
import { ctx, auto, PLACE, C_EQ, C_LON, C_SUN, sunRays, sunClock, hourRing, clockTag, rows, formula, dragLon, liveFlat, foldBack, corner } from '../common.js';

const OBL = { lat: 58, fit: .6, offX: -4, offY: 2 };
/** 从北半球斜上方看：太阳在右，外面一圈是 24 小时 */
function dial({ bj = 12, rays = true, view = OBL, off = 90 } = {}) {
  const { stage } = ctx, c = sunClock({ bj, off }); stage.base({ uLight: 1 }); stage.home({ ...view, lon: c.lonFor(bj) }); Object.assign(stage.rig, { latMin: 20, latMax: 89 }); stage.axis({ len: 1.2 });
  hourRing(c); if (rays) c.rays = sunRays(c.dir, { wide: 1.2, label: false, skipMid: true }); return c;
}
const P120 = { name: '120°E', lat: 34, lon: 120, c: C_EQ };

// ---------- 时区图层 ----------
const ZC = ['rgba(130,180,255,.34)', 'rgba(10,20,50,.12)'];
function zoneCanvas(sel) {
  const c = document.createElement('canvas'); c.width = 2880; c.height = 8; const g = c.getContext('2d'); // 每度 8 像素
  for (let z = -12; z <= 12; z++) { const a = Math.max(-180, z * 15 - 7.5), b = Math.min(180, z * 15 + 7.5); g.fillStyle = sel === z || (Math.abs(sel) === 12 && Math.abs(z) === 12 && sel !== undefined) ? (sel === z ? 'rgba(255,170,40,.78)' : 'rgba(255,170,40,.36)') : ZC[Math.abs(z) % 2]; g.fillRect((a + 180) * 8, 0, (b - a) * 8, 8); }
  return c;
}
const rangeText = (z) => (z === 12 ? '172.5°E 到 180°' : z === -12 ? '180° 到 172.5°W' : `${G.formatLon(z * 15 - 7.5, 1)} 到 ${G.formatLon(z * 15 + 7.5, 1)}`);

const { svg, text, line, INK, RED, SOFT } = F, BLUE = '#1f78c1';
const cur = { sun: 120, marks: [[120, '120°E', RED], [0, '0°', BLUE]] }; // 平面图跟着当前的画面走
function dialFlat() {
  const cx = 560, cy = 470, r = 270, { sun, marks } = cur, o = F.orb({ cx, cy, r, lat: 90, lon: sun - 90 }); let s = o.disc('#fff6da'); for (let l = 0; l < 360; l += 15) s += o.meridian(l, { w: l % 45 ? 1.2 : 2, back: false });
  s += o.night(G.llToVec(0, sun)) + o.rim();
  for (let k = 0; k < 24; k += 3) { const p = o.at(0, sun + (k - 12) * 15, 1.14); s += text(p.x, p.y, `${k}时`, { size: 30, w: 600 }); }
  marks.forEach(([lo, , c]) => { const p = o.at(0, lo); s += line(cx, cy, p.x, p.y, c, 7); });
  marks.forEach(([lo, n, c], i) => { const k = i ? .86 : .62, p = [cx + (o.at(0, lo).x - cx) * k, cy + (o.at(0, lo).y - cy) * k]; s += text(p[0], p[1] - 30, `${n} ${C.hm(C.hourAt(lo, sun))}`, { w: 700, c, size: 32, halo: true }); });
  return svg(s + `<circle cx="${cx}" cy="${cy}" r="8" fill="${RED}"/>` + F.rays(1080, 960, [300, 385, 470, 555, 640]) + F.arcArrow(cx, cy, 90, 90, 20, 70, { c: RED, w: 6 }) + text(630, 866, '从北极上空看（太阳直射赤道时）。逆时针是向东，越往东，地方时越早', { size: 32, c: SOFT }), '地方时：每隔 15° 相差 1 小时');
}
function zoneFlat() {
  const x0 = 60, W = 1140, y = 330, h = 170, X = (lon) => x0 + (lon + 180) / 360 * W; let s = ''; // 东、西十二区各跨 7.5°，只有半格宽
  for (let z = -12; z <= 12; z++) {
    const half = Math.abs(z) === 12, a = X(Math.max(-180, z * 15 - 7.5)), w = X(Math.min(180, z * 15 + 7.5)) - a, c = C.zoneTime(12, z), m = a + w / 2;
    s += `<rect x="${a.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${h}" fill="${z === 8 ? '#ffd27a' : z % 2 ? '#d8ebf6' : '#eef5fa'}" stroke="${INK}" stroke-width="2"/>` + text(m, y + h + 34, String(c.hour), { size: 28, c: c.days ? RED : INK, w: 600 });
    if (half) s += line(m, y - 20, m, y + h / 2, SOFT, 3) + text(z < 0 ? x0 : x0 + W, y - 40, C.zoneName(z), { size: 28, w: 700, anchor: z < 0 ? 'start' : 'end' });
    else s += text(m, y + 56, z === 0 ? '中' : z > 0 ? '东' : '西', { size: 28 }) + (z ? text(m, y + 100, String(Math.abs(z)), { size: 30, w: 700 }) : '');
  }
  for (const z of [-8, -4, 0, 4, 8]) s += line(X(z * 15), y - 14, X(z * 15), y, INK, 4) + text(X(z * 15), y - 40, G.formatLon(z * 15), { size: 30, w: z === 8 ? 700 : 500 });
  for (const l of [-180, 180]) s += line(X(l), y - 18, X(l), y + h + 10, RED, 5) + text(X(l), y - 82, '180°', { size: 30, c: RED, w: 700, anchor: l < 0 ? 'start' : 'end' });
  return svg(s + text(630, 190, '全球 24 个时区，每个时区跨经度 15°', { size: 34 }) + text(630, 634, '下面一行是北京时间 12 时各时区的区时，<tspan fill="' + RED + '" font-weight="700">红色数字是前一天</tspan>', { size: 32 }) + text(630, 720, '往东 1 个时区加 1 小时，往西 1 个时区减 1 小时', { size: 36, w: 700 }) + text(630, 796, '东十二区和西十二区各跨 7.5°，合为一个时区；时刻相同，日期差一天', { size: 32, c: SOFT }), '时区和区时');
}

export default {
  title: '地方时和时区', question: '东边的时刻总比西边早',
  leave() { ctx.stage.setInset({}); },
  flat: (p) => (p === 2 ? zoneFlat() : dialFlat()),
  steps: [
    {
      title: '东边先迎来正午', text: '<p>地球自西向东转。北京时间 12 点时，伦敦还要再转 8 小时才到正午，那里是凌晨 4 点。</p>',
      enter() {
        const { stage, shell } = ctx, c = dial({ bj: 12, view: { ...OBL, lat: 66 } }); let run = false; cur.marks = [[120, '北京时间', RED], [0, '伦敦', BLUE]];
        clockTag({ ...PLACE.beijing, c: C_EQ }, () => c.bj); ['london', 'newyork'].forEach((k) => clockTag({ ...PLACE[k], c: C_LON }, (p) => C.zoneTime(c.bj, p.lon < -10 ? -5 : 0).hour));
        const p = rows([['北京', C_EQ], ['伦敦', C_LON], ['纽约', C_LON]]); c.onChange = () => { cur.sun = c.sun; liveFlat(); p.put(C.hm(c.bj), C.hm(C.zoneTime(c.bj, 0).hour), C.hm(C.zoneTime(c.bj, -5).hour)); };
        const bPlay = toggle('转动地球', false, (v) => { run = v; bPlay.set(v ? '暂停' : '转动地球', v ? 'pause' : 'play'); if (!v) shell.redrawFlat(); }, { icon: 'play' }), to = (bj) => () => { if (run) bPlay.click(); const d = ((bj - c.bj) % 24 + 24) % 24; stage.view({ lon: stage.rig.lon - d * 15 }, .6 + d * .25); stage.tween('flat', .7 + d * .25, () => {}, { done: shell.redrawFlat }); };
        stage.tick((dt) => { if (run) stage.rig.lon -= 15 * dt; });
        shell.controls(p, grid(2, button('北京正午', to(12)), button('伦敦正午', to(20))), bPlay); auto(2.4, () => { if (!run) bPlay.click(); });
      },
    },
    {
      title: '经度不同，\n地方时不同', text: '<p>经度差 15° 差 1 小时，差 1° 差 4 分钟。<b>东加西减</b>。蓝线可以拖。</p>',
      enter() {
        const { stage, shell } = ctx, c = dial({ bj: 10 }), p = { name: '', lat: 34, lon: 75, c: C_LON };
        stage.line({ lon: 120 }, { color: C_EQ, width: 6 }); const b = stage.line({ lon: 75 }, { color: C_LON, width: 6 });
        clockTag(P120, () => c.bj); const info = rows([['120°E 地方时', C_EQ], ['这条经线', C_LON], ['经度差'], ['时间差']]);
        const tag = clockTag(p, (q) => C.hourAt(q.lon, c.sun)), put = (v) => { v = Math.round(v); sl.set(v); cur.marks = [[120, '120°E', RED], [v, G.formatLon(v), BLUE]]; p.name = G.formatLon(v); b.set({ lon: v }); tag.move(34, v); shell.redrawFlat(); };
        c.onChange = () => { cur.sun = c.sun; liveFlat(); const h = C.localTime(c.bj, 120, p.lon), d = p.lon - 120; info.put(C.hm(c.bj), `${h.days < 0 ? '前一天 ' : h.days > 0 ? '第二天 ' : ''}${C.hm(h.hour)}`, d ? `${Math.abs(Math.round(d))}°，在${d > 0 ? '东' : '西'}` : '0°', d ? `${d > 0 ? '＋' : '－'}${C.durText(Math.abs(d) / 15)}` : '0'); };
        const sl = slider({ label: '这条经线的经度', min: -180, max: 180, step: 1, value: 75, ticks: [-120, -60, 0, 60, 120], marks: [[-120, '120°W'], [0, '0°'], [120, '120°E']], format: (v) => G.formatLon(v), onInput: put }); dragLon(() => tag, put);
        shell.controls(info, sl, toggle('让时间流逝', false, (v) => { run = v; shell.redrawFlat(); }, { icon: 'play' }));
        let run = false; stage.tick((dt) => { if (run) stage.rig.lon -= 12 * dt; }); put(75);
      },
    },
    {
      title: '把全球分成\n24 个时区', text: '<p>每个时区跨经度 15°，用<b>中央经线</b>的地方时作为区时。</p><p>点地图上的时区，看它的区时。</p>',
      enter() {
        const { stage, shell } = ctx, c = sunClock({ bj: 12 }); c.map = true; stage.base({ uLight: .0 }); stage.home({ lat: 12, lon: 110, fit: .84 }); let sel = 8; corner('按经度划分的理论时区，各地实际使用的时间有调整');
        const lay = stage.layer(zoneCanvas(sel), { opacity: 1, relief: .5 }), mid = stage.line({ lon: 120 }, { color: '#ffffff', width: 5, dashed: true, dash: [.05, .04] });
        const tags = []; for (let z = -12; z <= 12; z += 1) { const L = stage.label({ text: '', lat: z % 2 ? -50 : -58, lon: Math.abs(z) === 12 ? Math.sign(z) * 174 : z * 15, cls: 'small', edge: .12 }); tags.push([z, L]); L.sync = () => L.set(`${C.zoneTime(bj, z).hour}时`); }
        let bj = 12; const info = rows([['时区'], ['中央经线'], ['范围'], ['区时', C_SUN]]);
        const draw = () => { const t = C.zoneTime(bj, sel); tags.forEach(([, L]) => L.sync()); c.set(bj); info.put(C.zoneName(sel), Math.abs(sel) === 12 ? '180°' : G.formatLon(sel * 15), rangeText(sel), `${t.days < 0 ? '前一天 ' : t.days > 0 ? '第二天 ' : ''}${C.hm(t.hour)}`); };
        const pick = (z) => { sel = z; lay.set(zoneCanvas(z)); mid.set({ lon: Math.abs(z) === 12 ? 180 : z * 15 }); draw(); };
        stage.onTap((p) => { if (p) { const z = C.zoneOf(p.lon); pick(Math.abs(z) === 12 ? (p.lon > 0 ? 12 : -12) : z); } });
        Object.values({ 北京: PLACE.beijing, 伦敦: PLACE.london, 纽约: PLACE.newyork }).forEach((p) => stage.label({ text: p.name, lat: p.lat, lon: p.lon, cls: 'dot', color: C_EQ, place: true }));
        shell.controls(info, slider({ label: '北京时间（东八区区时）', min: 0, max: 23, step: 1, value: 12, format: (v) => `${v}:00`, onInput: (v) => { bj = v; draw(); } }), segmented([[true, '世界地图'], [false, '地球']], true, (v) => stage.unfold(v)));
        stage.unfold(true); pick(8); return foldBack;
      },
    },
    {
      title: '北京时间是\n120°E 的地方时', text: '<p>北京时间是东八区的区时。北京在 116°E，地方时比它晚约 16 分钟；乌鲁木齐在 88°E，晚约 2 小时 8 分。</p>',
      enter() {
        const { stage, shell } = ctx, c = dial({ bj: 12, rays: false, off: 42, view: { lat: 34, fit: .72 } }); stage.rig.latMin = 10; stage.line({ lon: 120 }, { color: C_EQ, width: 6 }); cur.marks = [[120, '120°E', RED], [PLACE.urumqi.lon, '乌鲁木齐', BLUE]];
        clockTag({ ...P120, lat: 8, side: 'right' }, () => c.bj); clockTag({ ...PLACE.urumqi, c: C_LON, side: 'left' }, (p) => C.hourAt(p.lon, c.sun)); clockTag({ ...PLACE.beijing, c: '#7be0a3', side: 'up' }, (p) => C.hourAt(p.lon, c.sun));
        const r = rows([['北京时间', C_EQ], ['北京地方时', '#7be0a3'], ['乌鲁木齐地方时', C_LON]]); c.onChange = () => { cur.sun = c.sun; r.put(C.hm(c.bj), C.hm(C.hourAt(PLACE.beijing.lon, c.sun)), C.hm(C.hourAt(PLACE.urumqi.lon, c.sun))); };
        const sl = slider({ label: '北京时间', min: 6, max: 18, step: .25, value: 12, ticks: [12], format: C.hm, onInput: (v) => { c.set(v); cur.sun = C.sunLonAt(v); shell.redrawFlat(); } }), go = (v) => () => { c.set(v, 1.6); sl.set(v); cur.sun = C.sunLonAt(v); shell.redrawFlat(); };
        shell.controls(r, sl, grid(2, button('120°E 正午', go(12)), button('乌鲁木齐正午', go(12 + (120 - PLACE.urumqi.lon) / 15))));
      },
    },
    {
      title: '时间换算：\n东加西减', text: '<p>拖红、蓝两点或滑块，算式跟着变。</p>',
      enter() {
        const { stage, shell } = ctx; stage.setInset({ bottom: 10.8 + 29, top: 0 }); const c = dial({ bj: 14, rays: false, view: { lat: 64, fit: .62, offX: 0, offY: 0 } }), A = { name: '甲', lat: 24, lon: 120, c: C_EQ, side: 'right' }, B = { name: '乙', lat: 42, lon: 75, c: C_LON, side: 'left' }, s = { t: 14, a: 120, b: 75 };
        const la = stage.line({ lon: 120 }, { color: C_EQ, width: 6 }), lb = stage.line({ lon: 75 }, { color: C_LON, width: 6 }), hour = (p) => C.hourAt(p.lon, c.sun), ta = clockTag(A, hour), tb = clockTag(B, hour), card = formula(['经度差', '时间差', '东加西减', '乙地时刻']);
        const sun = () => G.wrapLon(s.a + (12 - s.t) * 15), five = (v) => G.clamp(Math.round(v / 5) * 5, -175, 175);
        const place = (dur) => { A.name = G.formatLon(s.a); B.name = G.formatLon(s.b); la.set({ lon: s.a }); lb.set({ lon: s.b }); ta.move(24, s.a); tb.move(42, s.b); sa.set(s.a); sb.set(s.b); st.set(s.t); cur.sun = sun(); cur.marks = [[s.a, A.name, RED], [s.b, B.name, BLUE]]; stage.view({ lon: cur.sun - 90 }, dur); shell.redrawFlat(); };
        const put = (o) => { Object.assign(s, o); place(0); card.put(C.timeSteps(s.t, s.a, s.b)); };
        const play = (t, a, b) => () => { Object.assign(s, { t, a, b }); place(1.4); ta.both(true); tb.both(false); lb.progress(0); card.play(C.timeSteps(t, a, b), (i) => { if (i === 0) lb.grow(.8); if (i === 3) tb.both(true); }); };
        const show = (f) => (v) => { tb.both(true); lb.progress(1); put(f(v)); };
        const sl = (label, color, f) => slider({ label, color, min: -175, max: 175, step: 5, value: 0, ticks: [-120, -60, 0, 60, 120], format: (v) => G.formatLon(v), onInput: show(f) }), sa = sl('甲地经度（已知）', C_EQ, (a) => ({ a })), sb = sl('乙地经度', C_LON, (b) => ({ b })), st = slider({ label: '甲地时刻', min: 0, max: 23.5, step: .5, value: 14, ticks: [12], format: C.hm, onInput: show((t) => ({ t })) });
        dragLon(() => tb.dot, (v) => show((b) => ({ b }))(five(v)));
        dragLon(() => ta.dot, (v) => { const a = five(v), d = G.wrapLon(a - s.a); show((x) => ({ a: x, t: C.wrap24(s.t + d / 15) }))(a); });
        shell.controls(sa, sb, st, grid(2, button('东八区→东五区', play(14, 120, 75)), button('东八区→中时区', play(20, 120, 0)), button('东八区→西五区', play(8, 120, -75)), button('中时区→东九区', play(18, 0, 135)))); play(14, 120, 75)();
      },
    },
  ],
};
