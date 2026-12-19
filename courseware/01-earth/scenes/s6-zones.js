import { h, button, toggle, player, segmented, slider, grid, readout } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import { orb, svg, text, line, RED, INK } from '../../../shared/globe/diagram.js';
import { ctx, CITY, sunRays, marker, pair, sequence } from '../common.js';
import { ZONE_COLORS } from '../../../shared/globe/globe.js';

const ZONES = [['北寒带', 78], ['北温带', 45], ['热带', 8], ['南温带', -45], ['南寒带', -78]];
const LINES = [[66.5, '北极圈', '66.5°N'], [23.5, '北回归线', '23.5°N'], [0, '赤道', '0°'], [-23.5, '南回归线', '23.5°S'], [-66.5, '南极圈', '66.5°S']];
const HOME = { lat: 0, lon: 100, roll: 0, fit: .84 }, YEAR = { lat: 0, lon: 60, roll: 0, fit: .7, offX: -9 };
const PLACES = [
  { name: '新加坡', lat: 1.3, lon: 103.8 }, { name: '北京', lat: 39.9, lon: 116.4 }, { name: '悉尼', lat: -33.9, lon: 151.2 },
  { name: '中国北极黄河站', lat: 78.9, lon: 11.9, note: '黄河站在北极圈以内。' }, { name: '中国南极长城站', lat: -62.2, lon: -59, note: '长城站在南极洲，但它在南极圈以外。' }, { name: '中国南极中山站', lat: -69.4, lon: 76.4, note: '中山站在南极圈以内。' },
];
const ABOUT = { 热带: '在南、北回归线之间，有太阳直射。', 温带: '在回归线和极圈之间，没有太阳直射，也没有极昼和极夜。', 寒带: '在极圈以内，有极昼和极夜。' };
const limb = (lat, k, r = 1) => (v) => v.set(...G.llToVec(lat, ctx.stage.rig.lon + k, r));
function circles(names = true) {
  const { stage } = ctx;
  LINES.forEach(([l, n, d]) => { stage.line({ lat: l }, { color: l ? '#fff3dc' : '#ff5f57', width: l ? 5 : 7, ghost: 0 }); if (names) stage.label({ text: `${n} ${l ? d : ''}`, cls: 'strong', occlude: true, at: (v) => { const p = G.llToVec(l, stage.rig.lon + 90, 1.05); v.set(...p); } }).el.firstChild.style.transform = 'translate(0,-50%)'; });
}
/** 太阳在画面右侧，直射点纬度随日期在南北回归线之间移动 */
function year(o = {}) {
  const { stage } = ctx, s = { day: o.day || 80, playing: false, spin: true }; stage.base({ uLight: 1, uBands: o.bands === undefined ? .6 : o.bands }); stage.home({ ...YEAR, ...o.view });
  s.dec = () => G.declination(G.sunLongitude(s.day)); const sunLon = () => stage.rig.lon + 90;
  stage.axis({ len: 1.25 }); stage.onFrame(() => stage.globe.setSunLl(s.dec(), sunLon())); s.rays = sunRays(() => G.llToVec(s.dec(), sunLon()));
  stage.tick((dt) => { if (s.spin && !stage.rig.hold) stage.rig.lon -= dt * (s.playing ? 40 : 14); if (s.playing) { s.day = (s.day - 1 + dt * 30) % 365 + 1; } if (s.onTick) s.onTick(); });
  s.goto = (d, dur = 1.6) => { const a = s.day; stage.tween('day', dur, (t) => { s.day = a + (d - a) * t; }); };
  return s;
}

/** 某个纬度这一天是极昼、极夜，还是有昼有夜 */
function polarState(el, lat, dec) {
  const n = G.dayLength(lat, dec), k = n === 24 ? ['day', '极昼'] : n === 0 ? ['night', '极夜'] : ['wait', '有昼有夜'];
  if (el.textContent !== k[1]) { el.textContent = k[1]; el.className = k[0]; }
}
const polarRows = (N, P, north, south) => h('div.cities', null, h('div', { style: { '--c': ZONE_COLORS[0] } }, h('i'), h('b', null, north), N), h('div', { style: { '--c': ZONE_COLORS[4] } }, h('i'), h('b', null, south), P));

export default {
  title: '五带与极昼极夜', card: '五带与<br>极昼极夜', question: '看直射点移动，认识五带、极昼和极夜',
  flat: () => {
    const o = orb({ cx: 600, cy: 470, r: 330 }), y = (l) => o.cy - o.r * Math.sin(l * G.D2R), x = (l) => o.r * Math.cos(l * G.D2R);
    const lim = [90, 66.5, 23.5, -23.5, -66.5, -90], fill = ['#bcdcf7', '#bfe3b9', '#f8c0b2', '#bfe3b9', '#bcdcf7']; let s = '';
    for (let i = 0; i < 5; i++) { const a = lim[i], b = lim[i + 1], p = []; for (let k = 0; k <= 20; k++) { const l = a + (b - a) * k / 20; p.push([o.cx + x(l), y(l)]); } for (let k = 20; k >= 0; k--) { const l = a + (b - a) * k / 20; p.push([o.cx - x(l), y(l)]); } s += `<path d="${p.map((q, k) => `${k ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('')}Z" fill="${fill[i]}"/>`; }
    LINES.forEach(([l, n, d]) => { s += line(o.cx - x(l), y(l), o.cx + x(l), y(l), l ? INK : RED, l ? 3 : 5, l ? '14 8' : '') + text(o.cx + x(l) + 22, y(l), l ? `${n}（${d}）` : '赤道（0°）', { anchor: 'start', size: 32, c: l ? INK : RED, w: l ? 500 : 700 }); });
    ZONES.forEach(([n, l]) => { const cold = Math.abs(l) === 78, Y = cold ? y(Math.sign(l) * 72) : y(l === 8 ? 11 : l); s += cold ? line(o.cx - 60, Y, o.cx - 225, Y, INK, 2.5) + text(o.cx - 240, Y, n, { size: 42, w: 700, anchor: 'end' }) : text(o.cx, Y, n, { size: 42, w: 700 }); });
    return svg(s + o.rim(4) + line(o.cx, y(90), o.cx, y(90) - 46, INK, 5) + line(o.cx, y(-90), o.cx, y(-90) + 46, INK, 5) + text(o.cx + 50, y(90) - 26, '北极', { anchor: 'start', size: 32 }) + text(o.cx + 50, y(-90) + 30, '南极', { anchor: 'start', size: 32 }), '');
  },
  steps: [
    {
      title: '地球上的五带', text: '<p>按获得太阳光热的多少，地球表面分为五带，以<b>回归线</b>和<b>极圈</b>为界。</p>',
      enter() {
        const { stage, shell } = ctx, u = stage.globe.u; u.uBandOn.value = [0, 0, 0, 0, 0]; stage.base({ uBands: 1 }, .1); stage.home({ ...HOME, offX: -8 }); circles();
        const tags = ZONES.map(([text, lat], i) => stage.label({ text, cls: 'tag', color: ZONE_COLORS[i], textColor: '#10202c', shown: false, at: limb(lat, -6) }));
        const put = (i, v) => { const a = u.uBandOn.value[i]; stage.tween('b' + i, .5, (t) => { u.uBandOn.value[i] = a + (v - a) * t; }); tags[i].show(!!v); };
        const tg = ZONES.map(([n], i) => toggle(n, false, (v) => { stop(); put(i, v ? 1 : 0); }, { color: ZONE_COLORS[i] }));
        const light = (...k) => () => k.forEach((i) => { tg[i].put(true); put(i, 1); });
        const all = button('依次点亮', () => play()), play = () => { tg.forEach((t, i) => { if (t.state) { t.put(false); put(i, 0); } }); stop(); stop = sequence([() => {}, light(2), light(1, 3), light(0, 4)], 1.2); };
        let stop = () => {}; play(); // 从热带到温带，再到寒带
        shell.controls(grid(2, tg[0], tg[1], tg[2], tg[3], tg[4], all));
      },
    },
    {
      title: '直射点只在南北\n回归线之间移动', text: '<p>所以只有<b>热带</b>有太阳直射。北京大约在 40°N，在北回归线以北，一年里都没有太阳直射。</p>',
      enter() {
        const { stage, shell } = ctx, s = year({ day: 80, bands: .35, view: { lat: 8, lon: 85, offX: -8 } }); circles(); s.spin = false; s.rays.fade(false);
        stage.label({ text: '北京', lat: 39.9, lon: 116.4, cls: 'dot', color: CITY.beijing.c });
        const sun = () => stage.rig.lon + 4; stage.onFrame(() => stage.globe.setSunLl(s.dec(), sun())); // 把直射点转到正面来看
        stage.label({ text: '太阳直射点', cls: 'dot strong', color: '#ffc846', edge: -1, at: (v) => v.set(...G.llToVec(s.dec(), sun(), 1.005)) });
        const D = readout('日期'), P = readout('太阳直射点');
        s.onTick = () => { const d = s.dec(), a = Math.abs(d); D.set(G.dayToDate(Math.floor(s.day)).text); P.set(a < .5 ? '赤道' : a > G.TILT - .1 ? (d > 0 ? '北回归线' : '南回归线') : G.formatLat(d)); };
        s.playing = true; shell.controls(pair(D, P), player('播放', true, (v) => { s.playing = v; }));
      },
    },
    {
      title: '一年里的极昼和极夜', text: '<p>热带有太阳直射；寒带有<b>极昼</b>和<b>极夜</b>；温带两样都没有。</p>',
      enter() {
        const { stage, shell } = ctx, s = year({ day: 80 }); circles(false);
        const day = (l) => G.dayOfLongitude(l), N = h('em'), P = h('em'), tab = polarRows(N, P, '北极附近', '南极附近');
        const pn = stage.label({ text: '80°N', lat: 80, lon: 60, cls: 'dot', color: ZONE_COLORS[0], edge: -.08 }), ps = stage.label({ text: '80°S', lat: -80, lon: 60, cls: 'dot', color: ZONE_COLORS[4], edge: -.08 }); void pn; void ps;
        const sl = slider({ label: '', min: 1, max: 365, value: 80, ticks: [0, 90, 180, 270].map((l) => Math.floor(day(l))), format: (d) => { const t = G.SOLAR_TERMS.find((x) => Math.abs(day(x.lambda) - d) < 1.2); return G.dayToDate(d).text + (t ? `，${t.name}` : ''); }, marks: G.SOLAR_TERMS.map((t) => [Math.floor(day(t.lambda)), t.name]), onInput: (d) => { halt(); s.day = d; } });
        const play = player('播放', true, (v) => { stage.tween('day', 0, () => {}); s.playing = v; }), halt = () => { stage.tween('day', 0, () => {}); s.playing = false; play.put(false); };
        s.onTick = () => { sl.set(Math.floor(s.day)); polarState(N, 80, s.dec()); polarState(P, -80, s.dec()); };
        const go = (l) => () => { halt(); s.goto(day(l)); }; s.playing = true;
        shell.controls(tab, sl, grid(3, button('夏至', go(90)), button('冬至', go(270)), play));
      },
    },
    {
      title: '看 80°N 转一整天：\n冬至极夜，夏至极昼', text: '<p>冬至日，北极圈以内整天见不到太阳；夏至日，整天都能见到太阳。南极圈以内正好相反。</p>',
      enter() {
        const { stage, shell } = ctx, s = year({ day: G.dayOfLongitude(270), bands: .2, view: { lat: 34 } }), N = h('em'), P = h('em'); circles(false);
        stage.line({ lat: 80, from: 60 }, { color: '#9fd2ff', width: 5, ghost: .4 }); stage.label({ text: '80°N', lat: 80, lon: 60, cls: 'dot strong', color: '#9fd2ff', edge: -.4 });
        s.onTick = () => { polarState(N, 80, s.dec()); polarState(P, -80, s.dec()); };
        shell.controls(polarRows(N, P, '80°N', '80°S'), segmented([[270, '冬至日'], [90, '夏至日']], 270, (l) => s.goto(G.dayOfLongitude(l))), player('转动', true, (v) => { s.spin = v; }));
      },
    },
    {
      title: '纬度决定一个地方\n属于哪一带', text: '<p>拖动标记，或者点下面的名字。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base({ uBands: .6, uGrid: 0 }); stage.home({ ...HOME, lat: 12, offX: -8 }); circles();
        const head = h('div.k'), val = h('div.v'), note = h('p'), bs = [];
        const m = marker({ lat: 39.9, lon: 116.4, meridian: false, onMove: (x) => {
          const z = G.heatZone(x.lat), p = PLACES.find((q) => q.lat === x.lat && q.lon === x.lon);
          head.textContent = p ? p.name : '标记的位置'; val.innerHTML = `<span>${G.formatLat(x.lat)}</span> ${z}`; note.textContent = p && p.note ? p.note + ABOUT[z.slice(-2)].replace(/^在.*?，/, '这一带') : ABOUT[z.slice(-2)];
          bs.forEach((b, i) => b.classList.toggle('on', PLACES[i] === p));
        } });
        bs.push(...PLACES.map((p) => button(p.name, () => { m.put(p.lat, p.lon); stage.view({ lon: p.lon, lat: G.clamp(p.lat * .55, -40, 40) }, 1.4); })));
        shell.controls(h('div.task', null, head, val, note), grid(2, bs)); m.put(m.lat, m.lon);
      },
    },
  ],
};
