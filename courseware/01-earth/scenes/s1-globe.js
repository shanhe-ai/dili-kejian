import { h, button, toggle, player, segmented, grid, readout } from '../../../shared/shell/ui.js';
import { llToVec, angularDistance, clamp } from '../../../shared/globe/geo.js';
import { orb, svg, text, line, RED } from '../../../shared/globe/diagram.js';
import { ctx, regionLabels, sequence, onTouch, CONTINENTS, OCEANS } from '../common.js';

const ROLL = 23.5, HOME = { lat: 14, lon: 105, roll: ROLL, fit: .86 };
const STAR = '<svg viewBox="0 0 40 40"><path d="M20 1l4.500 14.500L39 20l-14.500 4.500L20 39l-4.500-14.500L1 20l14.500-4.500z" fill="#fff6d8"/></svg>';

function parts3() { // 地轴、两极、赤道，各自点亮
  const { stage } = ctx, ax = stage.axis({ len: 1.36 }); ax.visible = false;
  const up = stage.worldLine([0, 1.36, 0, 0, 1.72, 0], { color: '#ffe3a0', width: 4, dashed: true, parent: stage.globe.root }); up.progress(0);
  const star = stage.label({ html: STAR + '北极星方向', cls: 'star', shown: false, at: (v) => v.set(0, 1.78, 0) });
  const north = stage.label({ text: '北极', lat: 90, lon: 0, cls: 'dot strong', color: '#8fd0ff', shown: false, edge: -.35 });
  const south = stage.label({ text: '南极', lat: -90, lon: 0, cls: 'dot left strong', color: '#8fd0ff', shown: false, edge: -.35 });
  const eq = stage.line({ lat: 0, from: 15 }, { color: '#ff5f57', width: 8, ghost: .25 }); eq.progress(0);
  const eqL = stage.label({ text: '赤道', cls: 'strong', color: '#ff9c97', shown: false, edge: -.2, at: (v) => v.set(...llToVec(-7, stage.rig.lon - 30, 1.02)) });
  return {
    axis(v) { ax.visible = v; star.show(v); if (v) { ax.scale.y = .01; stage.tween('ax', .9, (t) => { ax.scale.y = t; }); up.grow(.4, { delay: .8 }); } else { stage.tween('ax', 0, () => {}); up.progress(0); } stage.touch(); },
    north: (v) => north.show(v), south: (v) => south.show(v),
    equator(v) { eqL.show(v); if (v) eq.grow(1.2); else eq.progress(0); },
  };
}

export default {
  title: '地球仪与地轴', question: '地球的大小，地轴、两极和赤道',
  flat: () => {
    const o = orb({ cx: 600, cy: 480, r: 270, lat: 14, lon: 105, roll: ROLL }), n = o.at(90, 0), s = o.at(-90, 0), a = o.at(90, 0, 1.45), e = o.at(0, 150);
    return svg(o.disc() + [30, 60, -30, -60].map((l) => o.parallel(l, { w: 1.6, back: false })).join('') + Array.from({ length: 12 }, (_, i) => o.meridian(i * 30, { w: 1.6, back: false })).join('')
      + o.parallel(0, { c: RED, w: 6 }) + o.rim() + o.axis(1.4, '#1c2b40', 5)
      + `<circle cx="${n.x}" cy="${n.y}" r="10" fill="#1f78c1"/><circle cx="${s.x}" cy="${s.y}" r="10" fill="#1f78c1"/>`
      + text(n.x + 130, n.y - 14, '北极', { size: 36, w: 700 }) + text(s.x - 120, s.y + 10, '南极', { size: 36, w: 700 }) + text(a.x + 36, a.y - 6, '地轴（北端指向北极星）', { anchor: 'start' })
      + line(e.x + 10, e.y, 930, e.y + 40, RED) + text(940, e.y + 40, '赤道', { size: 36, w: 700, c: RED, anchor: 'start' }), '地球仪');
  },
  steps: [
    {
      title: '地球的大小', text: '<p>人造地球卫星确证了地球的形状，并精确测量了它的大小。</p><p>赤道是最大的纬线圈，绕它走一圈约 <b style="white-space:nowrap">4 万千米</b>。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home(HOME);
        const D = { r: ['平均半径', '约 6 371', '千米'], s: ['表面积', '约 5.1', '亿平方千米'], c: ['最大周长', '约 4', '万千米'] };
        const box = h('div'); let items = [];
        const put = (o) => { items.push(o); return o; };
        const show = (k) => {
          items.forEach((o) => o.remove()); items = [];
          box.replaceChildren(readout(D[k][0], D[k][1], { unit: D[k][2] }));
          stage.bandColors(Array(5).fill('#ffc846')); stage.base({ uDim: k === 'r' ? .42 : 1, uBands: k === 's' ? .75 : 0 }, 1);
          if (k === 'r') {
            const L = put(stage.worldLine([0, 0, 0, .01, 0, 0], { color: '#ffc846', width: 9 })); L.obj.material.depthTest = false; L.obj.renderOrder = 8;
            const c = put(stage.label({ text: '地心', cls: 'dot left strong', color: '#ffc846', at: (v) => v.set(0, 0, 0) })); c.el.style.color = '#fff';
            let t = 0; stage.tween('radius', 1.1, (x) => { t = x; });
            const f = () => { const e = stage.camera.matrixWorld.elements; L.setPoints([0, 0, 0, e[0] * t || .001, e[1] * t, e[2] * t]); };
            stage.onFrame(() => { if (k === 'r' && items.includes(L)) f(); });
            put(stage.label({ text: '半径', cls: 'strong up', at: (v) => { const e = stage.camera.matrixWorld.elements; v.set(e[0] * .5, e[1] * .5, e[2] * .5); } }));
          }
          if (k === 'c') { // 红线沿赤道走一圈，数字跟着增加
            put(stage.line({ lat: 0, from: stage.rig.lon - 90 }, { color: '#ff5f57', width: 9, ghost: .25 })).grow(2.6);
            const n = put(stage.label({ text: '', cls: 'num', color: '#ffb3ae', at: (v) => v.set(...llToVec(-15, stage.rig.lon, 1)) }));
            stage.tween('count', 2.6, (t) => n.set(`约 ${(4 * t).toFixed(t < 1 ? 1 : 0)} 万千米`));
          }
        };
        shell.controls(box, segmented([['c', '周长'], ['r', '半径'], ['s', '表面积']], 'c', show)); show('c');
      },
    },
    {
      title: '地轴、两极和赤道', text: '<p><b>地轴</b>是假想的轴，它是倾斜的。地轴与地表相交的两点叫<b>两极</b>：对着北极星方向的是<b>北极</b>，另一点是<b>南极</b>。</p><p><b>赤道</b>与两极的距离相等。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .16 }); stage.home({ ...HOME, lat: 4, fit: .62, offY: 4 }); const p = parts3();
        let stop = () => {};
        const tg = [['地轴', 'axis', '#ffe3a0'], ['北极', 'north', '#8fd0ff'], ['南极', 'south', '#8fd0ff'], ['赤道', 'equator', '#ff5f57']].map(([n, k, color]) => {
          const t = toggle(n, false, (v) => { stop(); p[k](v); }, { color }); t.light = (v) => { if (t.state !== v) { t.put(v); p[k](v); } }; return t;
        });
        const play = () => { stop(); tg.forEach((t) => t.light(false)); stop = sequence([() => {}, ...tg.map((t) => () => t.light(true))], 1.3); };
        shell.controls(grid(2, tg), button('依次演示', play, { icon: 'play' })); play();
      },
    },
    {
      title: '地球仪转动时，\n只有两极位置不动', text: '<p>地球绕地轴转动，南、北两极在地轴上，所以位置不动。其他地点都跟着转圈，越靠近赤道，圈越大。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uGrid: .16 }); stage.home({ lat: 28, lon: 105, roll: ROLL, fit: .74 }); stage.axis();
        // 三个地点转过的路线：随着转动从起点向西拖出来，转满一圈就合成一个圆
        const trails = [[0, '#ff5f57'], [30, '#ffc846'], [60, '#8fe0b0']].map(([lat, c]) => { stage.label({ lat, lon: 105, cls: 'dot', color: c }); const l = stage.line({ lat, from: 105 }, { color: c, width: 5, ghost: .2 }); l.progress(0); return l; });
        stage.label({ text: '北极', lat: 90, lon: 0, cls: 'dot strong', color: '#8fd0ff', edge: -.05 }); stage.label({ text: '南极', lat: -90, lon: 0, cls: 'dot left strong', color: '#8fd0ff', edge: -.05 });
        let on = true, v = 0, turned = 0;
        stage.tick((dt) => {
          v += ((on ? 45 : 0) - v) * Math.min(1, dt * 3); if (v < .05) return; stage.rig.lon -= v * dt;
          if (turned < 360) { turned = Math.min(360, turned + v * dt); trails.forEach((l) => { l.set({ from: 105 - turned }); l.progress(turned / 360); }); }
        });
        shell.controls(segmented([['s', '侧面看'], ['n', '北极上空看']], 's', (k) => stage.view({ lat: k === 's' ? 28 : 89, roll: k === 's' ? ROLL : 0 }, 1.6)), player('转动', true, (x) => { on = x; }));
      },
    },
    {
      title: '七大洲和四大洋', text: '<p>点名字，地球会转到那里。也可以用手指转，把哪个名字转到画面中间附近，它就亮起来。</p><p>第三章会细讲。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...HOME, roll: 0 });
        const all = [...CONTINENTS, ...OCEANS], labs = regionLabels(); let stop = () => {};
        const to = (i) => stage.view({ lat: clamp(all[i][1] * .85, -70, 70), lon: all[i][2] }, 1.5);
        const bs = all.map(([name], i) => button(name, () => { halt(); to(i); }));
        const tour = player('依次看一遍', false, (v) => { stop(); if (v) stop = sequence([...all.map((_, i) => () => to(i)), () => tour.put(false)], 2.4); });
        const halt = () => { stop(); tour.put(false); }; onTouch(halt);
        stage.onFrame(() => { // 离画面正中最近的那一个
          let best = 17, k = -1; all.forEach(([, la, lo], i) => { const d = angularDistance(la, lo, stage.rig.lat, stage.rig.lon); if (d < best) { best = d; k = i; } });
          bs.forEach((b, i) => { b.classList.toggle('on', i === k); labs[i].el.classList.toggle('here', i === k); });
        });
        shell.controls(grid(3, bs), tour);
      },
    },
  ],
};
