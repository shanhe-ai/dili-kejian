import { h, button, segmented, slider, grid } from '../../../shared/shell/ui.js';
import { ctx, paper, fold, note, later, player } from '../common.js';
import { loadRain, rainMap, bubble, place, centre, isLand } from '../climate.js';
import { hill, hillRain, hillSvg } from '../hill.js';

const W = '#ffb347', E = '#62c8ff', mm = (v) => `${v >= 100 ? Math.round(v / 10) * 10 : Math.round(v)} 毫米`;
const globe = (v) => { const { stage } = ctx; centre(150); stage.base({ uGrid: .26 }); stage.home({ roll: 0, fit: .84, offY: -4, ...v }); };
const fly = (v) => { const { stage } = ctx; if (!stage.unfolded) stage.view(v, 1.6); };
let S = {}, isHill = false;

/** 平面图的镜头：z 为 1 时整张图，大于 1 时放大并对准 lat、lon */
function flatView({ lat = 0, lon = 150, z = 1 } = {}, dur = 1.2) {
  const { rig, region, size, view } = ctx.stage, px = Math.min(region.w * .95 / 360, region.h * .95 * .96 / 180) * z / size.rem, on = z > 1;
  view({ fit: rig.fitFlat(.95 * z), offX: on ? -(((lon - 150 + 540) % 360) - 180) * px : 0, offY: on ? lat * px : 0 }, dur);
}
const mapFlat = (v) => ctx.shell.labelLayer.classList.toggle('map-flat', v);

// 回归线两侧：同一块大陆的西岸和东岸
const COAST = [['亚洲和非洲', 23.5, -15.5, 114, { lat: 22, lon: 50, fit: .8 }], ['北美洲', 23.5, -110, -98.5, { lat: 24, lon: -104, fit: 1.3 }], ['南美洲', -23.5, -70, -46, { lat: -22, lon: -58, fit: 1.2 }], ['澳大利亚大陆', -25, 114, 152, { lat: -24, lon: 133, fit: 1.2 }]];
/** 两个（或三个）带降水量的标记 */
const marks = (list) => list.map(([name, lat, lon, color, side]) => { const m = bubble({ lat, lon, color, side, drag: false }); m.set(`${name} ${mm(S.map.at(lat, lon))}`); return m; });
function swap(list) { (S.ms || []).forEach((m) => m.pin.remove()); S.ms = marks(list); }

/** 左栏：两坡降水量对比条 */
function bars(X) {
  const el = h('div.drops'), row = (n) => { const b = h('b'), f = h('div.fill'), t = h('span'); el.append(h('div', null, h('div.row', null, t, b), h('div.track', null, f))); return (name, v) => { t.textContent = name; b.textContent = `${v} 毫米`; f.style.transform = `scaleX(${v / 2800})`; }; }, l = row(), r = row();
  el.put = () => { const q = hillRain(X.km), s = X.sign; l(`左坡${X.km ? (s > 0 ? '（迎风坡）' : '（背风坡）') : ''}`, s > 0 ? q.wind : q.lee); r(`右坡${X.km ? (s > 0 ? '（背风坡）' : '（迎风坡）') : ''}`, s > 0 ? q.lee : q.wind); }; el.put(); return el;
}
function model(o) {
  const { stage } = ctx, X = hill(o); stage.overlay(h('div.tag-note', { style: { right: '3rem', top: '2rem' } }, '示意图，未按真实比例；雨量为示意'));
  const tag = (x, cls) => stage.label({ text: '', cls: `slope ${cls}`, at: (v) => v.set(x, -.62, 2.6), low: true }), L = tag(-2.1, ''), R = tag(2.1, '');
  X.tags = () => { const f = (l, wind) => { l.set(X.km ? (wind ? '迎风坡' : '背风坡') : '平地'); l.el.classList.toggle('wet', !!X.km && wind); l.el.classList.toggle('dry', !!X.km && !wind); }; f(L, X.sign > 0); f(R, X.sign < 0); };
  X.tags(); X.onChange = () => { X.tags(); if (X.bars) X.bars.put(); if (ctx.shell.flat) paper(hillSvg(X)); }; return X;
}
const hillStep = (o) => { isHill = true; fold(); S = { X: model(o) }; if (ctx.shell.flat) paper(hillSvg(S.X)); return () => { isHill = false; paper(null); }; };

export default {
  title: '世界降水分布和地形雨', card: '世界降水分布<br>和地形雨', question: '一座山的两边，迎风坡雨多', flat: true,
  load: loadRain,
  onFlat(v) { if (isHill) { paper(v ? hillSvg(S.X) : null); return; } paper(null); mapFlat(v); ctx.stage.unfold(v); if (v) flatView(S.zoom, 2.2); },
  leave() { if (ctx.stage.unfolded) flatView({}, 0); isHill = false; mapFlat(false); paper(null); centre(0); },
  steps: [
    {
      title: '赤道附近降水多，\n两极附近降水少', text: '<p>拖动标记，或者点地图，读一读各地的年降水量。</p>',
      enter() {
        const { stage, shell } = ctx; globe({ lat: 8, lon: 108 }); const map = rainMap({ on: false }); S = { map }; map.show(1.6); stage.line({ lat: 0 }, { color: '#ff7a6e', width: 6, ghost: .15 });
        const r = h('div.two'), s = h('span'), b = h('b'); r.append(h('div', { style: { '--c': W } }, h('i'), s, b));
        const put = (q) => { const v = map.at(q.lat, q.lon), L = isLand(q.lat, q.lon); q.set(L ? mm(v) : '海洋'); s.textContent = place(q); b.textContent = L ? mm(v) : '—'; };
        const m = bubble({ lat: 0, lon: 114, color: W, onMove: put }), SPOT = [['赤道附近', 0, 114, 8, 108], ['北极附近', 80, -40, 62, -40], ['南极附近', -80, 110, -62, 110]]; put(m); stage.onTap((p) => { if (p) m.put(p.lat, p.lon); });
        const go = (i) => { m.put(SPOT[i][1], SPOT[i][2]); fly({ lat: SPOT[i][3], lon: SPOT[i][4] }); }, bs = SPOT.map((q, i) => button(q[0], () => go(i)));
        shell.controls(note('颜色越蓝，降水越多；颜色越黄，降水越少。'), r, grid(3, ...bs)); return shell.on('reset', () => m.put(0, 114));
      },
    },
    {
      title: '南北回归线两侧，\n大陆东岸降水多，\n西岸降水少', text: '<p>两条虚线是南、北回归线。换一块大陆，规律也一样。</p>',
      enter() {
        const { stage, shell } = ctx; globe({ ...COAST[0][4] }); S = { map: rainMap({ on: false }) }; S.map.show(1.6); for (const lat of [23.43, -23.43]) stage.line({ lat }, { color: '#ffe08a', width: 5, dashed: true, ghost: .15 });
        const go = (k) => { const [, la, w, e, v] = COAST[k]; swap([['西岸', la, w, W, k ? 'to-l' : 'to-r'], ['东岸', la, e, E, k === 2 ? 'to-r f-end' : k ? 'to-r' : '']]); fly(v); bs.forEach((b, i) => b.classList.toggle('on', i === k)); }, bs = COAST.map((c, i) => button(c[0], () => go(i)));
        go(0); shell.controls(grid(2, ...bs)); return shell.on('reset', () => go(0));
      },
    },
    {
      title: '中纬度地区，\n沿海降水多，\n内陆降水少', text: '<p>沿 45°N，从亚欧大陆西岸走到东岸。离海近，降水多；离海远，降水少。</p>',
      enter() {
        const { stage, shell } = ctx; globe({ lat: 48, lon: 72, fit: .9 }); const map = rainMap({ on: false }); S = { map }; map.show(1.6); stage.lines([Array.from({ length: 48 }, (_, i) => [45, -2 + i * 3.04])], { color: '#ffffff', width: 5 });
        swap([['西岸', 45, -1, E, 'f-r'], ['内陆', 45, 90, W, 'f-up'], ['东岸', 45, 136, E, 'f-r']]);
        const m = bubble({ lat: 45, lon: -1, color: '#ffe27a', side: 'low', drag: false }), put = (lon) => { m.put(45, lon); m.set(isLand(45, lon) ? mm(map.at(45, lon)) : '水面'); s.set(lon); };
        const s = slider({ label: '沿 45°N 移动', min: -1, max: 136, value: -1, marks: [[8, '西岸'], [90, '内陆'], [131, '东岸']], ticks: [-1, 90, 136], format: (v) => `${Math.abs(Math.round(v))}°${v < 0 ? 'W' : 'E'}`, onInput: (v) => { P.seek((v + 1) / 137); put(v); } });
        const P = player({ sec: 12, name: '从西走到东', at: (k) => put(-1 + 137 * k) }); put(-1); shell.controls(s, P.button); P.play(); return shell.on('reset', () => P.restart());
      },
    },
    {
      title: '安第斯山脉南部，\n西边降水多，\n东边降水少', text: '<p>同在 45°S，两地相距只有 300 千米左右。风常年从西边的海上吹来。</p>',
      enter() {
        const { stage, shell } = ctx; globe({ lat: -43, lon: -72, fit: 3.4, offY: 0 }); stage.rig.max = 5; const map = rainMap({ on: false, bar: true }); S = { map, zoom: { lat: -43, lon: -72, z: 9 } };
        // 外壳在“重置”和改变窗口大小时会回到整张图，这里再放大一次
        for (const e of ['reset', 'layout']) stage.own({ remove: shell.on(e, () => { if (stage.unfolded) flatView(S.zoom, .6); }) });
        // 风：由西向东的箭头
        const P = []; for (const la of [-41.5, -45, -48.5]) { P.push([[la, -84], [la, -78]], [[la + .7, -78.9], [la, -78], [la - .7, -78.9]]); } const wind = stage.lines(P, { color: '#ffffff', width: 9, r: 1.004 }); wind.grow(1.6);
        stage.label({ text: '风向', cls: 'sea', lat: -39.8, lon: -81 }); stage.label({ text: '安第斯山脉', cls: 'sea', lat: -39, lon: -71.4, place: true });
        const rain = () => { map.show(1); swap([['西边', -45, -73.5, E, 'to-l'], ['东边', -45, -69.6, W, 'to-r']]); }, seg = segmented([['photo', '卫星影像'], ['rain', '年降水量']], 'photo', (v) => { stage.tween('look', 0, () => {}); if (v === 'rain') rain(); else { map.hide(.8); swap([]); } });
        later(2.4, () => { seg.put('rain'); rain(); }, 'look');
        shell.controls(note('西边的年降水量是东边的好几倍。卫星影像上，西边的山坡是绿的，东边是黄的。'), seg);
      },
    },
    {
      title: '湿润气流爬坡，\n雨下在迎风坡', text: '<p>蓝色箭头是从海上吹来的湿润气流。</p>',
      enter() {
        const { shell, stage } = ctx, off = hillStep({ km: 3, sign: 1 }), X = S.X, T = [['① 遇到高山，爬升', (v) => v.set(-3.3, 1.5, 2.2)], ['② 气温降低，成云致雨', (v) => v.set(-1.3, 4.3, 0)], ['③ 翻过山下沉，雨很少', (v) => v.set(3.1, 2.3, 1.6)]];
        const TXT = ['湿润气流遇到山地阻挡，被迫沿山坡爬升。', '越往高处气温越低，空气里的水汽凝结成云，降下雨来。这就是地形雨。', '气流翻过山顶以后下沉，气温升高，水汽又少，所以背风坡雨少。'];
        const L = T.map(([t, at]) => stage.label({ text: t, cls: 'phase', at, shown: false })), say = h('div.verdict', null, TXT[0]); let run = 0;
        const bs = ['①', '②', '③'].map((t, i) => button(t, () => { run++; go(i); })), go = (i) => { bs.forEach((b, k) => b.classList.toggle('on', k === i)); L.forEach((l, k) => l.show(k <= i)); say.textContent = TXT[i]; };
        const play = () => { const me = ++run; go(0); X.cloud(0, 0); const next = (i) => stage.tween('phase', 4.2, () => {}, { done: () => { if (me !== run) return; go(i); if (i === 1) X.cloud(1, 1.6); if (i < 2) next(i + 1); } }); next(1); };
        bs.forEach((b, i) => b.addEventListener('click', () => X.cloud(i ? 1 : 0, .8)));
        const again = button('再看一遍', play, { kind: 'primary', icon: 'play' }); shell.controls(say, grid(3, ...bs), again); play(); const r = shell.on('reset', play); return () => { run++; r(); off(); };
      },
    },
    {
      title: '改变风向和山高，\n看两坡的雨', text: '',
      enter() {
        const { shell } = ctx, off = hillStep({ km: 3, sign: 1 }), { X } = S, say = note(), b = X.bars = bars(X), put = b.put;
        b.put = () => { put(); say.textContent = !X.km ? '没有山，两边降水一样多。' : `风从${X.sign > 0 ? '左' : '右'}边吹来，${X.sign > 0 ? '左' : '右'}坡是迎风坡，降水多。把山调低，两坡的差别变小；没有山，两边一样多。`; }; b.put();
        const seg = segmented([[1, '风从左边来'], [-1, '风从右边来']], 1, (v) => X.dir(v)), s = slider({ label: '山的高度', min: 0, max: 4, step: .5, value: 3, ticks: [0, 1, 2, 3, 4], marks: [[0, '0'], [2, '2'], [4, '4 千米']], format: (v) => `${v} 千米`, onInput: (v) => { if (v !== X.km) X.height(v, .35); } });
        shell.controls(say, b, seg, s); const r = shell.on('reset', () => { seg.put(1); s.set(3); X.dir(1); X.height(3, .6); }); return () => { r(); off(); };
      },
    },
  ],
};
