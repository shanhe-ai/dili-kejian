import { h, button, segmented, grid, slider } from '../../../shared/shell/ui.js';
import { D2R, llToVec, wrapLon, formatLat, formatLon, hemispheres, clamp } from '../../../shared/globe/geo.js';
import { orb, svg, text, line, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, LAT, LON, sequence, marker, regionLabels } from '../common.js';

const EQ = '#ff5f57', HOME = { lat: 22, lon: 100, roll: 0, fit: .84 };
const BELT = ['#8f9dff', '#3fbfae', '#f2b84b'];
const twoColor = () => { const { stage } = ctx; stage.globe.u.uLatCol.value = stage.color(LAT); stage.globe.u.uLonCol.value = stage.color(LON); };

export default {
  title: '经线、纬线和经纬度', card: '经线、纬线<br>和经纬度', question: '认识经线和纬线，划分东西半球',
  flat: () => {
    const a = orb({ cx: 275, cy: 450, r: 220, lat: 0, lon: 70 }), n = orb({ cx: 925, cy: 450, r: 220, lat: 90, lon: 0 });
    let s = a.disc() + n.disc();
    for (const l of [60, 30, -30, -60]) { s += a.parallel(l, { c: LAT, w: 2.5 }); if (l > 0) s += n.parallel(l, { c: LAT, w: 2.5 }); }
    for (let l = -170; l <= 180; l += 30) s += a.meridian(l, { c: BLUE, w: 2, back: false });
    for (let l = 0; l < 360; l += 30) s += n.meridian(l, { c: BLUE, w: 2, back: false });
    s += a.parallel(0, { c: RED, w: 6 }) + a.rim() + n.rim();
    const d1 = n.at(0, -20), d2 = n.at(0, 160); s += line(d1.x, d1.y, d2.x, d2.y, '#7a3fb0', 5, '16 9');
    for (const l of [90, 60, 30, 0, -30, -60, -90]) { const p = a.at(l, 160); s += text(p.x + 16, p.y + (l > 80 ? -20 : l < -80 ? 22 : 0), formatLat(l), { anchor: Math.abs(l) > 80 ? 'middle' : 'start', size: 32 }); }
    for (let l = 0; l < 360; l += 30) { const p = n.at(0, l, 1.21); s += text(p.x, p.y, formatLon(l), { size: 32 }); }
    const c1 = n.at(0, -20, 1.3), c2 = n.at(0, 160, 1.3);
    s += text(c1.x - 14, c1.y + 34, '20°W', { c: '#7a3fb0', w: 700, size: 32 }) + text(c2.x + 8, c2.y - 34, '160°E', { c: '#7a3fb0', w: 700, size: 32 });
    s += text(290, 800, '侧视：纬线互相平行', {}) + text(925, 800, '从北极上空看：经线从极点向外伸展', {}) + text(925, 852, '紫色虚线是东西半球的分界', { size: 32, c: '#7a3fb0' }) + text(290, 852, '红色是赤道，也是南北半球的分界', { size: 32, c: RED });
    return svg(s, '经纬网');
  },
  steps: [
    {
      title: '画出经线和纬线', text: `<p><b style="color:${LON}">经线</b>连接南北两极。</p><p><b style="color:${LAT}">纬线</b>与赤道平行。</p>`,
      enter() {
        const { stage, shell } = ctx, g = stage.globe.u; twoColor(); stage.base({ uGrid: .95 }, .3); stage.home(HOME);
        g.uGridStep.value.set(15, 15); g.uGrow.value.set(0, 0); g.uGrowStart.value = stage.rig.lon - 100;
        const draw = (k, dur) => () => { const from = g.uGrow.value[k] > .99 ? 0 : g.uGrow.value[k]; g.uGrowStart.value = ((Math.round((stage.rig.lon - 100) / 15) * 15) % 360 + 360) % 360; stage.tween('grow' + k, dur, (t) => { g.uGrow.value[k] = from + (1 - from) * t; }, { easing: (t) => t }); };
        const wipe = () => { stop(); stage.tween('growx', 0, () => {}); stage.tween('growy', 0, () => {}); g.uGrow.value.set(0, 0); stage.touch(); };
        let stop = sequence([() => {}, draw('y', 4), () => {}, () => {}, draw('x', 4)], 1.4); // 先画经线，再画纬线
        shell.controls(grid(2, button('画经线', () => { stop(); draw('y', 4.5)(); }, { color: LON }), button('画纬线', () => { stop(); draw('x', 4.5)(); }, { color: LAT })), button('擦掉重画', wipe));
      },
    },
    {
      title: '经线和纬线的不同', text: '',
      enter() {
        const { stage, shell } = ctx; twoColor(); stage.base({ uGrid: .3 }); stage.home(HOME);
        const txt = h('div.task'), extra = h('div.grid'); let items = [];
        const put = (o) => { items.push(o); return o; };
        const T = {
          shape: `<p><b style="color:${LON}">经线</b>是半圆弧，连接两极。</p><p><b style="color:${LAT}">纬线</b>是圆圈，两极处缩成一点。</p>`,
          len: `<p><b style="color:${LON}">经线</b>长度都相等。</p><p><b style="color:${LAT}">纬线</b>从赤道向两极逐渐变短。</p>`,
          dir: `<p><b style="color:${LON}">经线</b>指示南北方向。</p><p><b style="color:${LAT}">纬线</b>指示东西方向。</p>`,
        };
        const show = (k) => {
          items.forEach((o) => o.remove()); items = []; extra.replaceChildren(); txt.innerHTML = T[k]; stage.tween('ring', 0, () => {});
          stage.view({ lat: k === 'shape' ? 32 : 22, lon: 100, fit: .84 }, 1);
          if (k === 'shape') { put(stage.line({ lon: 105 }, { color: LON, width: 12, ghost: .3 })).grow(1.2); put(stage.line({ lat: 30, from: 10 }, { color: LAT, width: 12, ghost: .4 })).grow(1.6, { delay: 1 }); }
          if (k === 'len') {
            const ring = put(stage.line({ lat: 0 }, { color: LAT, width: 12, ghost: .4 })), fill = h('div.bar-fill', { style: { '--c': LAT } });
            for (const l of [80, 120]) put(stage.line({ lon: l }, { color: LON, width: 8 }));
            const bars = h('div.bars', null, h('span', null, '赤道'), h('div.bar-track', null, h('div.bar-fill', { style: { '--c': EQ } })), h('span', null, '选中的纬线'), h('div.bar-track', null, fill));
            const sl = slider({ label: '选一条纬线', min: -90, max: 90, value: 0, ticks: [0], color: LAT, format: (v) => formatLat(v), ends: ['南极', '赤道', '北极'], onInput: (v) => { stage.tween('ring', 0, () => {}); put1(v); stage.view({ lat: clamp(v * .75, -50, 50) }, .5); } });
            const put1 = (v) => { ring.set({ lat: clamp(v, -89.9, 89.9) }); fill.style.transform = `scaleX(${Math.max(.004, Math.cos(v * D2R))})`; };
            extra.append(bars, sl); stage.view({ lat: 40 }, 1.2);
            // 先演示一遍：从赤道移到北极附近再回来，圆圈由大变小
            stage.tween('ring', 6, (t, x) => { const v = Math.round(85 * Math.sin(Math.PI * x)); sl.set(v); put1(v); }, { delay: 1 });
          }
          if (k === 'dir') {
            put(stage.line({ lon: 100 }, { color: LON, width: 10 })).grow(.9); put(stage.line({ lat: 22, from: 10 }, { color: LAT, width: 10 })).grow(.9);
            [['北', 62, 100, LON], ['南', -22, 100, LON], ['东', 22, 145, LAT], ['西', 22, 55, LAT]].forEach(([text, lat, lon, color]) => put(stage.label({ text, lat, lon, cls: 'tag', color, textColor: '#10202c' })));
          }
        };
        shell.controls(txt, extra, segmented([['shape', '形状'], ['len', '长度'], ['dir', '方向']], 'shape', show)); show('shape');
      },
    },
    {
      title: '选一条经线或纬线', text: '<p>经度从<b>本初子午线</b>起，向东、向西各分 180°。纬度从<b>赤道</b>起，向北、向南各分 90°。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .22 }); stage.home({ lat: 22, lon: 20, roll: 0, fit: .84 });
        const st = { mode: 'lon', lon: 0, lat: 0 };
        stage.line({ lon: 0 }, { color: '#ffffff', width: 5 }); stage.line({ lat: 0 }, { color: EQ, width: 5 });
        stage.label({ text: '本初子午线', cls: 'strong', lat: 62, lon: 0, edge: .12 }); const eqL = stage.label({ text: '赤道', cls: 'strong', color: '#ff9c97', at: (v) => v.set(...llToVec(-5, stage.rig.lon + 42, 1.01)) });
        const hot = stage.line({ lon: 0 }, { color: LON, width: 12, ghost: .25 }), sweep = stage.line({ path: [[0, 0], [0, .1]] }, { color: LON, width: 14 });
        const tag = stage.label({ text: '', cls: 'tag up', lat: 0, lon: 0, color: LON, textColor: '#08202c', edge: .02 });
        const slot = h('div');
        const name = (v) => (st.mode === 'lon' ? v === 0 ? '本初子午线' : Math.abs(v) === 180 ? '180° 经线' : `${v > 0 ? '东经' : '西经'} ${Math.abs(v)}°` : v === 0 ? '赤道' : Math.abs(v) === 90 ? (v > 0 ? '北极点' : '南极点') : `${v > 0 ? '北纬' : '南纬'} ${Math.abs(v)}°`);
        const put = (v, dur = .35) => {
          const L = st.mode === 'lon'; st[st.mode] = v; const c = L ? LON : LAT;
          hot.obj.material.color.set(stage.color(c)); hot.ghost.material.color.set(stage.color(c)); sweep.obj.material.color.set(stage.color(c));
          delete hot.spec.lat; delete hot.spec.lon; hot.set(L ? { lon: v } : { lat: clamp(v, -89.9, 89.9) });
          const base = L ? 0 : clamp(Math.round(stage.rig.lon / 30) * 30, -180, 180);
          if (!L && st.base === undefined) st.base = base;
          sweep.spec.path = Array.from({ length: 91 }, (_, i) => (L ? [0, (v || .01) * i / 90] : [(v || .01) * i / 90, st.base])); sweep.rebuild();
          tag.lat = L ? 0 : v; tag.lon = L ? v : st.base; tag.set(L ? formatLon(v) : formatLat(v)); tag.color_(c); out.set(v);
          eqL.show(!(L && Math.abs(wrapLon(stage.rig.lon + 42 - v)) < 14));
          const d = L ? wrapLon(v - stage.rig.lon) : 0; if (Math.abs(d) > 45) stage.view({ lon: stage.rig.lon + d - Math.sign(d) * 45 }, dur);
          if (!L) stage.view({ lat: clamp(v * .7, -50, 50) || 12 }, dur);
        };
        let out;
        const build = () => {
          const L = st.mode === 'lon'; st.base = undefined;
          out = slider({ label: '', min: L ? -180 : -90, max: L ? 180 : 90, value: st[st.mode], ticks: [0], color: L ? LON : LAT, format: name, ends: L ? ['180°', '西经 W', '0°', '东经 E', '180°'] : ['90°S', '南纬 S', '0°', '北纬 N', '90°N'], onInput: (v) => put(v, .25) });
          slot.replaceChildren(out); put(st[st.mode]);
        };
        const seg = segmented([['lon', '经度'], ['lat', '纬度']], 'lon', (v) => { st.mode = v; build(); });
        const jump = (m, v) => () => { if (st.mode !== m) { st.mode = m; seg.put(m); build(); } put(v, 1); };
        shell.controls(seg, slot, grid(3, button('0° 经线', jump('lon', 0)), button('180°', jump('lon', 180)), button('赤道', jump('lat', 0)))); build();
      },
    },
    {
      title: '东西半球以 20°W\n和 160°E 为界', text: '<p>一般用 20°W 和 160°E 组成的经线圈划分东西半球，这样就不会把欧洲和非洲的大陆分到两个半球。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .3 }); stage.home({ lat: 10, lon: -2, roll: 0, fit: .84 }); stage.globe.u.uGridStep.value.set(20, 20); regionLabels();
        const note = h('div.task'), mk = (ring, color, textColor, texts) => ({ line: stage.line({ ring }, { color, width: 11, ghost: .3 }), tags: texts.map(([text, lon]) => stage.label({ text, lat: -25, lon, cls: 'tag', color, textColor, shown: false })) });
        const L = { a: mk(-20, '#e3b3ff', '#2b1040', [['20°W', -20], ['160°E', 160]]), b: mk(0, '#ffffff', '#10202c', [['0°', 0], ['180°', 180]]) };
        const T = { a: '20°W 经线基本上从大洋上穿过，欧洲和非洲的大陆都在它的东边，属于东半球。', b: '如果用 0° 经线，它穿过欧洲和非洲，会把它们分到两个半球。' };
        const show = (k) => { for (const i in L) { L[i].line.progress(0); L[i].tags.forEach((t) => t.show(i === k)); } L[k].line.grow(1.6); note.textContent = T[k]; stage.view({ lon: -2, lat: 10 }, 1); };
        shell.controls(note, segmented([['a', '20°W 和 160°E'], ['b', '0° 和 180°']], 'a', show)); show('a');
      },
    },
    {
      title: '把地球切成两个半球', text: '<p><b>赤道</b>把地球平分为南北两个半球。</p><p><b>20°W 和 160°E</b> 组成的经线圈分出东西两个半球。</p>',
      enter() {
        const { stage, shell } = ctx, g = stage.globe; stage.base({ uGrid: .25 }); g.u.uGridStep.value.set(20, 20); stage.home({ lat: 14, lon: 100, roll: 0, fit: .66 });
        const e = llToVec(0, 70), pos = (s, x, y) => (v) => v.set(s * e[0] * (1.2 + x), y, s * e[2] * (1.2 + x));
        const L = {
          ns: [stage.label({ text: '北半球', cls: 'tag', at: (v) => v.set(...llToVec(40, stage.rig.lon, 1)).setY(1.02) }), stage.label({ text: '南半球', cls: 'tag', at: (v) => v.set(...llToVec(-40, stage.rig.lon, 1)).setY(-1.02) }), stage.label({ text: '赤道', cls: 'strong', color: '#ff9c97', at: (v) => v.set(0, 0, 0) })],
          ew: [stage.label({ text: '西半球', cls: 'tag', at: pos(-1, 0, 1.14) }), stage.label({ text: '东半球', cls: 'tag', at: pos(1, 0, 1.14) }),
            ...[[-1, -.86], [1, .86]].map(([s, x]) => stage.label({ text: '160°E', cls: 'strong', at: pos(s, Math.abs(x), -.84) })), ...[-1, 1].map((s) => stage.label({ text: '20°W', cls: 'strong', at: pos(s, -.86, -.84) }))],
        };
        const all = [...L.ns, ...L.ew]; let cur = 'none', p = 0;
        const apply = (t) => { if (cur === 'ns') g.setCut('ns', .42 * t); if (cur === 'ew') g.setCut('ew', 1.2 * Math.min(1, t / .5), Math.max(0, (t - .5) / .5)); if (t <= 0) g.setCut(null); };
        const to = (v, dur, done) => { const a = p; stage.tween('cut', dur, (t) => { p = a + (v - a) * t; apply(p); }, { done }); };
        const show = (k) => {
          all.forEach((l) => l.show(false));
          const go = () => {
            cur = k; p = 0; if (k === 'none') return;
            stage.view(k === 'ew' ? { lon: -20, lat: 0, fit: .545 } : { lon: 100, lat: 14, fit: .66 }, 1.1);
            stage.tween('wait', k === 'ew' ? 1 : .3, () => {}, { done: () => to(1, k === 'ew' ? 2.4 : 1.2, () => L[k].forEach((l) => l.show(true))) });
          };
          stage.tween('wait', 0, () => {}); if (p > 0) to(0, .9, go); else go();
        };
        stage.rig.drag = false;
        show('ns'); shell.controls(segmented([['none', '合上'], ['ns', '南北半球'], ['ew', '东西半球']], 'ns', show));
      },
    },
    {
      title: '低、中、高纬度', text: '<p><b>0°—30°</b> 是低纬度，<b>30°—60°</b> 是中纬度，<b>60°—90°</b> 是高纬度。南北半球都这样分。</p>',
      enter() {
        const { stage, shell } = ctx, u = stage.globe.u; stage.bandColors([BELT[0], BELT[1], BELT[2], BELT[1], BELT[0]]); u.uBandLim.value.set(30, 60); stage.base({ uBands: .95, uGrid: .0 }); stage.home({ lat: 0, lon: 100, roll: 0, fit: .84 });
        for (const l of [60, 30, 0, -30, -60]) { stage.line({ lat: l }, { color: l ? '#ffffff' : EQ, width: l ? 4 : 7 }); stage.label({ text: l ? formatLat(l) : '赤道 0°', cls: 'strong', edge: -.1, at: (v) => v.set(...llToVec(l + 4.5, stage.rig.lon + 48, 1.0)) }); }
        [['高纬度', 70, 0], ['中纬度', 45, 1], ['低纬度', 15, 2], ['低纬度', -15, 2], ['中纬度', -45, 1], ['高纬度', -70, 0]].forEach(([text, lat, i]) => stage.label({ text, cls: 'tag', color: BELT[i], textColor: '#10202c', at: (v) => v.set(...llToVec(lat, stage.rig.lon - 8, 1.0)) }));
        shell.controls(segmented([['all', '全部'], ['2', '低'], ['1', '中'], ['0', '高']], 'all', (k) => {
          const a = u.uBandOn.value.slice(), b = [0, 1, 2, 1, 0].map((i) => (k === 'all' || +k === i ? 1 : 0)); stage.tween('bands', .5, (t) => { u.uBandOn.value = a.map((x, i) => x + (b[i] - x) * t); });
        }));
      },
    },
    {
      title: '每个地点\n既分南北半球，\n又分东西半球', text: '<p>拖动标记，或者点地球上任意一个地方。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .3 }); stage.globe.u.uGridStep.value.set(20, 20); stage.home({ lat: 15, lon: 60, roll: 0, fit: .84 });
        stage.line({ lat: 0 }, { color: EQ, width: 6 }); stage.line({ ring: -20 }, { color: '#e3b3ff', width: 6 });
        stage.label({ text: '20°W', lat: 4, lon: -20, cls: 'strong', color: '#e3b3ff' }); stage.label({ text: '160°E', lat: 4, lon: 160, cls: 'strong', color: '#e3b3ff' });
        const ns = h('div.s'), ew = h('div.s'), fill = (el, deg, color, t) => el.replaceChildren(h('b', { style: { color } }, deg), h('span', null, t));
        const m = marker({ lat: 39.9, lon: 116.4, onMove: (x) => {
          const la = Math.round(x.lat), lo = Math.round(x.lon), s = hemispheres(la, lo), a = Math.abs(la);
          fill(ns, formatLat(la), LAT, la === 0 ? '赤道，南北半球的分界' : `${s.ns}，${a === 30 ? '低、中纬度的分界' : a === 60 ? '中、高纬度的分界' : a < 30 ? '低纬度' : a < 60 ? '中纬度' : '高纬度'}`);
          fill(ew, formatLon(lo), LON, lo === -20 || lo === 160 ? '东西半球的分界' : s.ew);
        } });
        m.put(m.lat, m.lon);
        shell.controls(h('div.task', null, ns, ew), button('随便选一个地方', () => { const la = Math.asin(Math.random() * 1.8 - .9) / D2R, lo = Math.random() * 360 - 180; m.put(la, lo); stage.view({ lat: clamp(la * .6, -50, 50), lon: lo + 12 }, 1); }));
      },
    },
  ],
};
