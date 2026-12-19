import { h, button, segmented, grid } from '../../../shared/shell/ui.js';
import { formatLat, formatLon, wrapLon } from '../../../shared/globe/geo.js';
import { ctx, regionLabels, marker, coord, sequence, PIN, LAT, LON } from '../common.js';

// 第一个用课本的例子，其余取自然地物的位置，四舍五入到整度
const PLACES = [
  { lat: 41.73, lon: -49.95, d: 2, name: '“泰坦尼克号”', note: '“泰坦尼克号”失事的地方，在大西洋' },
  { lat: 28, lon: 87, name: '珠穆朗玛峰', note: '珠穆朗玛峰，世界最高峰' },
  { lat: -34, lon: 18, name: '好望角', note: '好望角，在非洲西南端' },
  { lat: 11, lon: 142, name: '马里亚纳海沟', note: '马里亚纳海沟，海洋最深的地方' },
  { lat: 53, lon: 108, name: '贝加尔湖', note: '贝加尔湖，世界最深的湖' },
  { lat: 20, lon: -156, name: '夏威夷岛', note: '夏威夷岛，在太平洋中' },
  { lat: -69, lon: 76, name: '中山站', note: '中国南极中山站' },
  { lat: 0, lon: -50, name: '亚马孙河口', note: '亚马孙河的入海口' },
];

function graticuleLabels() {
  const { stage } = ctx, L = [];
  for (let lo = -150; lo <= 180; lo += 30) L.push(stage.label({ text: formatLon(lo), cls: 'deg', lat: 0, lon: lo, edge: .25, color: LON, low: true }));
  const lats = [-60, -30, 0, 30, 60].map((la) => stage.label({ text: formatLat(la), cls: 'deg', lat: la, lon: 0, edge: .2 }));
  [...L, ...lats].forEach((l, i) => { l.el.style.color = i < L.length ? '#a6e2ff' : '#ffc9a3'; });
  stage.onFrame(() => {
    const flat = stage.globe.unfold > .5, c = stage.globe.lon0;
    L.forEach((l) => { l.lat = flat ? -95 : -3; l.a = flat ? wrapLon(l.lon - c) : undefined; });
    const m = Math.round((stage.rig.lon - 66) / 30) * 30 + 15; lats.forEach((l) => { l.lon = wrapLon(m); l.a = flat ? -172 : undefined; });
  });
}
const base = (v) => { const { stage } = ctx; stage.base({ uGrid: .34 }); stage.globe.u.uGridStep.value.set(10, 10); stage.home({ lat: 22, lon: 100, roll: 0, fit: .88, ...v }); graticuleLabels(); };
let center = 0;
const flip = (v) => ctx.stage.unfold(v);

export default {
  title: '用经纬网定位', card: '用经纬网<br>定位', question: '拖动标记读经纬度，按经纬度找地点', flat: true, onFlat: flip,
  leave() { center = 0; ctx.stage.tween('u-lon0', 2.3, () => {}, { done: () => ctx.stage.globe.setCenterLon(0) }); },
  steps: [
    {
      title: '拖动标记，读出经纬度', text: '<p>任何一个地点，都在一条经线和一条纬线的交点上。</p><p>拖动标记，或者直接点地球。</p>',
      enter() {
        const { shell } = ctx; base(); regionLabels(); const r = coord();
        const m = marker({ lat: 39.9, lon: 116.4, onMove: (x) => r.put(x) }); r.put(m); shell.controls(r);
      },
    },
    {
      title: '按经纬度找到地点', text: '<p>先找到纬线，再找到经线，<b>交点</b>就是这个地点。</p>',
      enter() {
        const { stage, shell } = ctx; base({ lon: 0 }); regionLabels(); let items = [];
        const put = (o) => { items.push(o); return o; }, head = h('div.k'), pos = h('div.v'), card = h('div.task', null, head, pos);
        const find = (i) => {
          const q = PLACES[i]; items.forEach((o) => o.remove()); items = []; bs.forEach((b, k) => b.classList.toggle('on', k === i));
          const la = formatLat(q.lat, q.d || 0), lo = formatLon(q.lon, q.d || 0); pos.innerHTML = `<span>${la}</span><span>${lo}</span>`;
          if (!stage.unfolded) stage.view({ lat: q.lat * .6, lon: q.lon + 8 }, 1.2);
          sequence([
            () => { head.textContent = `先找纬线 ${la}`; put(stage.line({ lat: q.lat, from: q.lon - 90 }, { color: LAT, width: 8, ghost: .2 })).grow(1.4); },
            () => { head.textContent = `再找经线 ${lo}`; put(stage.line({ lon: q.lon }, { color: LON, width: 8, ghost: .2 })).grow(1.4); },
            () => { head.textContent = q.note; put(stage.label({ html: PIN('#ff4d5e'), cls: 'pin', lat: q.lat, lon: q.lon, r: 1, edge: -.02 })); },
          ], 1.7);
        };
        const bs = PLACES.map((q, i) => button(q.name, () => find(i)));
        shell.controls(card, grid(2, bs)); find(0);
      },
    },
    {
      title: '把地球展开成平面', text: '<p>展开以后，经线和纬线都变成直线，互相垂直。</p><p>同一个地点，经纬度不变。</p>',
      enter() {
        const { stage, shell } = ctx; base({ lon: 60 }); regionLabels(); const r = coord();
        const m = marker({ lat: 39.9, lon: 116.4, onMove: (x) => r.put(x) }); r.put(m);
        const seg = segmented([[0, '0° 居中'], [150, '150°E 居中']], center, (v) => {
          stop(); center = v; const was = stage.unfolded; shell.setFlat(false);
          stage.tween('lon0', was ? 2.3 : 0, () => {}, { done: () => { stage.globe.setCenterLon(v); stage.rebuild(); shell.setFlat(true); } });
        });
        const stop = sequence([() => {}, () => shell.setFlat(true)], 1.2); // 进入后自动展开
        shell.controls(r, seg, grid(2, button('展开', () => { stop(); shell.setFlat(true); }, { kind: 'primary' }), button('收回成球', () => { stop(); shell.setFlat(false); })));
      },
    },
  ],
};
