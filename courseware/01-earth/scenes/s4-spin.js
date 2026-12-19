import { h, button, toggle, player, segmented, grid } from '../../../shared/shell/ui.js';
import { llToVec, wrapLon, sunState, sunAltitude } from '../../../shared/globe/geo.js';
import { orb, svg, text, rays, arcArrow, RED } from '../../../shared/globe/diagram.js';
import { ctx, CITY, flag, sunRays, sequence } from '../common.js';

// 以春分日为例：太阳直射赤道。太阳固定在画面右侧，地球转动就是时间流逝。
// 镜头跟着地球的经度走，所以 rig.lon 减小 = 地球自西向东转。
const SIDE = { lat: 23.5, lon: 60, roll: 0, fit: .72, offX: -9 };
const STATE = { day: '白天', night: '黑夜', sunrise: '日出', sunset: '日落' };
let beams;
const sunLon = () => ctx.stage.rig.lon + 90;
const stateOf = (c) => sunState(c.lat, c.lon, 0, sunLon(), 1.6);

function daylight(view, on = true) {
  const { stage } = ctx; stage.base({ uLight: on ? 1 : 0 }); stage.home(view || SIDE); stage.axis({ len: 1.3 });
  stage.onFrame(() => stage.globe.setSunLl(0, sunLon()));
  const r = sunRays(() => llToVec(0, sunLon())); r.fade(on); beams = r; return r;
}
function cityPanel(list) {
  const el = h('div.cities'), rows = list.map((c) => { const em = h('em'); el.append(h('div', { style: { '--c': c.c } }, h('i'), h('b', null, c.name), em)); return em; });
  ctx.stage.onFrame(() => list.forEach((c, i) => { const s = stateOf(c); if (rows[i].k !== s) { rows[i].k = s; rows[i].className = s; rows[i].textContent = STATE[s]; } }));
  return el;
}
const dirNote = () => {
  const { stage } = ctx, el = stage.overlay(h('div.dir-note'));
  stage.onFrame(() => { const l = stage.rig.lat, t = l > 50 ? '从北极上空看：逆时针' : l < -50 ? '从南极上空看：顺时针' : '从侧面看：自西向东'; if (el.textContent !== t) el.textContent = t; });
};
const VIEWS = [['s', '侧面'], ['n', '北极上空'], ['p', '南极上空']], look = (k) => ctx.stage.view({ lat: { s: 23.5, n: 89, p: -89 }[k] }, 1.6);
function spinner(speed = 24) {
  const { stage } = ctx, s = { on: false, v: 0 };
  stage.tick((dt) => { s.v += ((s.on ? speed : 0) - s.v) * Math.min(1, dt * 4); if (s.v > .01) stage.rig.lon -= s.v * dt; });
  return s;
}

export default {
  title: '自转：昼夜和时间', card: '自转：<br>昼夜和时间', question: '看昼夜交替，东边的地方先看到日出',
  flat: () => {
    const S = [1, 0, 0], mk = (cx, lat) => orb({ cx, cy: 430, r: 150, lat, lon: -90 }), A = mk(195, 0), N = mk(610, 90), P = mk(1025, -90);
    const body = [A, N, P].map((o, i) => {
      let s = o.disc('#fff6da') + (i ? '' : [30, 60, -30, -60].map((l) => o.parallel(l, { w: 1.6, back: false })).join('') + o.parallel(0, { c: RED, w: 4, back: false }));
      if (i) s += [30, 60].map((l) => o.parallel(i === 1 ? l : -l, { w: 1.6, back: false })).join('');
      for (let l = 0; l < 360; l += 30) s += o.meridian(l, { w: 1.6, back: false });
      return s + o.night(S) + o.rim() + rays(o.cx + 212, o.cx + 162, [350, 390, 430, 470, 510]);
    }).join('');
    const t = text(93, 392, '夜', { c: '#fff', size: 40, w: 700 }) + text(297, 392, '昼', { size: 40, w: 700, halo: false });
    const pole = (o, n) => `<circle cx="${o.cx}" cy="${o.cy}" r="9" fill="${RED}"/>` + text(o.cx, o.cy - 34, n, { w: 700, halo: true, size: 32 });
    return svg(body + A.axis(1.28) + t + pole(N, '北极') + pole(P, '南极')
      + arcArrow(195, 450, 180, 46, 205, 335, { c: RED, w: 6, head: 24 }) + arcArrow(610, 430, 176, 176, 215, 325, { c: RED, w: 6, head: 24 }) + arcArrow(1025, 430, 176, 176, 325, 215, { c: RED, w: 6, head: 24 })
      + text(195, 690, '侧面：自西向东') + text(610, 690, '北极上空：逆时针') + text(1025, 690, '南极上空：顺时针') + text(630, 800, '太阳光从右侧照来，以春分日为例', { c: '#56677f' }), '地球自转与昼夜');
  },
  steps: [
    {
      title: '太阳只能照亮\n地球的一半', text: '<p>任何时刻都是这样：亮的一半是<b>昼半球</b>，暗的一半是<b>夜半球</b>。</p>',
      enter() {
        const { stage, shell } = ctx; daylight(SIDE, false); const at = (k) => (v) => v.set(...llToVec(-38, stage.rig.lon + k, 1));
        const tags = [stage.label({ text: '昼半球', cls: 'tag', color: '#ffd978', textColor: '#2a1e00', shown: false, at: at(38) }), stage.label({ text: '夜半球', cls: 'tag', color: '#1e2f50', shown: false, at: at(-38) })];
        const light = (v) => { stage.look({ uLight: v ? 1 : 0 }, 1.6); beams.fade(v); tags.forEach((t) => t.show(v)); };
        const sun = toggle('太阳光', false, (v) => { stop(); light(v); }, { color: '#ffc846' }), stop = sequence([() => {}, () => { sun.put(true); light(true); }], 1.2); // 先看没有阳光的地球，再照亮
        shell.controls(sun);
      },
    },
    {
      title: '地球自西向东自转', text: '<p>地球绕地轴自转。从北极上空看是<b>逆时针</b>，从南极上空看是<b>顺时针</b>，都是自西向东。</p>',
      enter() {
        const { stage, shell } = ctx; daylight(); stage.spinArrow({ r: 1.2 }); dirNote(); const s = spinner(20); s.on = true;
        const seg = segmented(VIEWS, 's', (k) => { stop(); look(k); }), to = (k) => () => { seg.put(k); look(k); };
        const stop = sequence([() => {}, to('n'), to('p'), to('s')], 3.6); // 依次从三个方向看
        shell.controls(seg, player('转动', true, (v) => { s.on = v; }));
      },
    },
    {
      title: '自转带来昼夜交替', text: '<p>地球不停地自转，同一个地方就会白天、黑夜轮流出现。</p><p>自转一周的时间是<b>一天</b>。</p>',
      enter() {
        const { stage, shell } = ctx; daylight(); stage.spinArrow({ r: 1.2 }); dirNote(); const s = spinner(26); s.on = true; flag(CITY.beijing);
        shell.controls(cityPanel([CITY.beijing]), segmented(VIEWS, 's', look), player('转动', true, (v) => { s.on = v; }));
      },
    },
    {
      title: '北京日出的时候，\n伦敦还是黑夜', text: '<p>伦敦在北京的西边。地球自西向东转，北京先转到太阳照亮的一面，这时伦敦还在夜半球。</p>',
      enter() {
        const { stage, shell } = ctx; daylight({ ...SIDE, lat: 48, lon: 158 }); stage.spinArrow({ r: 1.2 }); Object.values(CITY).forEach(flag); const s = spinner(20);
        const turn = player('转动', false, (v) => { stop(); s.on = v; }), sunrise = (dur) => { s.on = false; s.v = 0; turn.put(false); stage.view({ lon: CITY.beijing.lon }, dur); };
        const stop = sequence([() => {}, () => sunrise(3.2)], 1.4); // 转到北京日出的时刻停下
        shell.controls(cityPanel([CITY.beijing, CITY.london, CITY.newyork]), grid(2, button('北京日出', () => { stop(); sunrise(1.6); }), turn));
      },
    },
    {
      title: '东边的地方\n先看到日出', text: '<p>经度不同的地方，看到日出有先有后，时间也不同。</p>',
      enter() {
        const { stage, shell } = ctx, list = Object.values(CITY); daylight({ ...SIDE, lat: 48, lon: 140 }); stage.spinArrow({ r: 1.2 }); list.forEach(flag);
        const slots = [0, 1, 2].map((i) => h('div', null, String(i + 1))); let seen = [], run = false, left = 0;
        const start = () => { go.disabled = true; seen = []; slots.forEach((s, i) => { s.textContent = i + 1; s.className = ''; }); stage.view({ lon: 140 }, .9, { done: () => { run = true; left = 360; } }); };
        const go = button('再转一天', start, { icon: 'reset' });
        stage.tick((dt) => {
          if (!run) return; const d = Math.min(left, 34 * dt); stage.rig.lon -= d; left -= d;
          list.forEach((c) => { if (!seen.includes(c) && wrapLon(sunLon() - c.lon) > 0 && sunAltitude(c.lat, c.lon, 0, sunLon()) >= 0) { const s = slots[seen.length]; seen.push(c); s.textContent = c.name; s.className = 'on'; } });
          if (left <= 0) { run = false; go.disabled = false; }
        });
        shell.controls(h('p.tip', null, '转一天，日出的先后顺序'), h('div.order', null, slots), cityPanel(list), go); start();
      },
    },
  ],
};
