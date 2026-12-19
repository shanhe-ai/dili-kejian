import { h, button, slider, grid } from '../../../shared/shell/ui.js';
import { llToVec, vecToLl, angularDistance, clamp, D2R } from '../../../shared/globe/geo.js';
import { ctx, note, player } from '../common.js';
import { loadMaps } from '../maps.js';
import { loadDrift, continents, plainSea, rider, groupsOf, groupQuat, rotate, MAIN, MAX_AGE } from '../drift.js';

const HOME = { lat: 2, lon: -8, roll: 0, fit: .86 };
const NAMES = [['亚洲', 7, 62, 95], ['欧洲', 7, 55, 32], ['非洲', 4, -2, 22], ['北美洲', 1, 48, -100], ['南美洲', 2, -10, -56], ['大洋洲', 5, -25, 134], ['南极洲', 3, -80, 70], ['印度半岛', 9, 20, 78]];
const SIGN = '示意图：海岸线和浅海用今天的轮廓，不表示当时的海岸线<br>大陆位置：Müller 等 2019（CC BY 4.0），有简化';
const UP = { fit: .78, offY: -5 }; // 地球往上让一点，给右下角的三行说明留位置
const SIGN2 = SIGN.replace('<br>', '<br>亚洲当时还没有完全拼合，课本的示意图作了简化<br>');
const say_ = (a) => (a < .5 ? '现在' : a >= 199 ? '2 亿年前' : a >= 100 ? `${(a / 100).toFixed(1).replace('.0', '')} 亿年前` : `${Math.round(a) * 100} 万年前`);
const qmul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
const conj = (q) => [-q[0], -q[1], -q[2], q[3]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** 把 a 转到 b 的最短旋转 */
function arc(a, b) { const c = cross(a, b), w = 1 + dot(a, b), n = Math.hypot(c[0], c[1], c[2], w) || 1; return [c[0] / n, c[1] / n, c[2] / n, w / n]; }
const around = (v, ang) => { const s = Math.sin(ang / 2); return [v[0] * s, v[1] * s, v[2] * s, Math.cos(ang / 2)]; };

/** 拼图：南美洲可以拖动，离正确位置越近，转角越接近重建模型给出的角度 */
export const FIT = 150; // 用 1.5 亿年前两块大陆的相对位置作为拼合位置
export function puzzleTarget() { return qmul(conj(groupQuat(MAIN.非洲, FIT)), groupQuat(MAIN.南美洲, FIT)); }

/** 某个年代的一句话说明 */
const about = (a) => (a < .5 ? '形成了现在的七大洲和四大洋。' : a >= 175 ? '各大洲相连成一块大陆。' : a > 101 ? '大陆分裂，北美洲和非洲分开，大西洋开始出现。' : a >= 65 ? '南美洲和非洲分开，大西洋越来越宽。' : a >= 50 ? '印度半岛向北漂移，靠近亚欧大陆。' : a >= 20 ? '印度洋板块和亚欧板块开始碰撞。当时印度大陆的北部比今天的轮廓大，后来挤到了青藏高原下面。' : '海陆分布已经接近今天。');

/** 年代滑块和播放按钮。jumps：直接跳到某个年代的按钮 */
function timeline(stage, shell, { dur = 16, onAge, tell = about, jumps } = {}) {
  plainSea(); const land = continents(), age = h('div.readout', null, h('div.k', null, '年代'), h('div.v')), val = age.querySelector('.v'), say = h('div.verdict');
  NAMES.forEach(([t, g, la, lo]) => rider(land, g, la, lo, t, { place: true, cls: t === '印度半岛' ? 'strong' : 'region' }));
  const set = (a, quiet) => { land.age(a); val.textContent = say_(a); say.textContent = tell(a); if (!quiet) sl.set(MAX_AGE - a); if (onAge) onAge(a); };
  const sl = slider({ label: '', min: 0, max: MAX_AGE, step: 1, value: 0, format: () => '', ends: ['2 亿年前', '现在'], onInput: (x) => { play.stop(); set(MAX_AGE - x, true); } });
  sl.firstChild.style.display = 'none';
  const play = player('drift', dur, (p) => set(MAX_AGE * (1 - p)), () => 1 - land.now / MAX_AGE);
  const jump = (b) => () => { play.stop(); const a = land.now; stage.tween('drift', 1.6, (t) => set(a + (b - a) * t)); };
  shell.controls(age, say, sl, jumps && grid(3, ...jumps.map((a) => button(say_(a), jump(a)))), play); set(MAX_AGE); note(SIGN2);
  return { land, play };
}

export default {
  title: '大陆漂移', question: '从两亿年前的一块大陆，到今天的七大洲',
  load: () => Promise.all([loadMaps(), loadDrift()]),
  flat: true,
  onFlat(v) { const { stage } = ctx; if (v && !stage.unfolded) { stage.globe.setCenterLon(15); stage.rebuild(); } stage.unfold(v); },
  leave() { const { stage } = ctx; stage.globe.setCenterLon(150); stage.rebuild(); },
  steps: [
    {
      title: '把南美洲推回非洲，\n两岸轮廓十分吻合', text: '<p>用手指按住南美洲，拖到非洲西岸旁边。也可以按“播放”。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home(HOME); plainSea('#1b5f95'); const SA = groupsOf([5]), AF = groupsOf([3]).filter((g) => g !== 43), land = continents({ groups: [...SA, ...AF], tint: .5 });
        const C = llToVec(-14, -57), qT = puzzleTarget(), CT = rotate(qT, C), full = angularDistance(-14, -57, vecToLl(CT).lat, vecToLl(CT).lon);
        const q1 = qmul(conj(arc(C, CT)), qT), twist = 2 * Math.atan2(dot(q1, C), q1[3]); let c = C; // qT = 平移 ∘ 绕自身转动
        const gap = () => Math.acos(clamp(dot(c, CT), -1, 1)) / D2R;
        const pose = () => { const s = clamp(1 - gap() / full, 0, 1); land.pose(SA, qmul(arc(C, c), around(C, twist * s * s * (3 - 2 * s)))); };
        rider(land, MAIN.非洲, 5, 20, '非洲', { place: true }); rider(land, MAIN.南美洲, -10, -56, '南美洲', { place: true });
        const hand = stage.label({ text: '按住这里拖动', cls: 'hand', lat: -27, lon: -57, place: false }); note(SIGN);
        const IDLE = '两块大陆现在隔着大西洋。', say = h('div.verdict', null, IDLE), tell = () => { const g = gap(); say.textContent = g < .5 ? '两岸的轮廓十分吻合，浅海部分也能对上。' : full - g < .5 ? IDLE : `离拼合的位置还有大约 ${Math.max(1, Math.round(g * 111.2 / 100)) * 100} 千米。`; };
        const slide = (to, dur) => { const a = c; hand.show(false); stage.tween('snap', dur, (t) => { const v = [0, 1, 2].map((i) => a[i] + (to[i] - a[i]) * t), n = Math.hypot(...v); c = v.map((x) => x / n); pose(); tell(); }); };
        let last = null;
        stage.grab({
          reach: 21, xy: () => { const p = vecToLl(c), v = stage.globe.local(p.lat, p.lon, 1); return stage.project(v); },
          start() { last = null; hand.show(false); stage.tween('snap', 0, () => {}); },
          move(x, y) {
            const p = stage.pick(x, y); if (!p) { last = null; return; } const v = llToVec(p.lat, p.lon); if (last) { c = rotate(arc(last, v), c); const n = Math.hypot(...c); c = c.map((k) => k / n); pose(); tell(); } last = v;
          },
          end() { if (gap() < 9) slide(CT, .6); }, // 靠得很近时自动贴合
        });
        pose(); shell.controls(say, grid(2, button('播放', () => { if (gap() < .5) { c = C; pose(); } slide(CT, 3); }, { kind: 'primary', icon: 'play' }), button('放回原处', () => slide(C, 1.2))));
      },
    },
    {
      title: '两亿年前，各大洲\n相连成一块大陆', text: '<p>德国科学家魏格纳根据大西洋两岸的轮廓，提出了<b>大陆漂移说</b>。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ lat: 8, lon: 5, ...UP }); plainSea(); const land = continents(), age = h('div.readout', null, h('div.k', null, '年代'), h('div.v')), val = age.querySelector('.v');
        NAMES.slice(0, 7).forEach(([t, g, la, lo]) => rider(land, g, la, lo, t, { place: true })); note(SIGN2); const set = (p) => { land.age(MAX_AGE * p); val.textContent = say_(MAX_AGE * p); };
        const play = player('drift', 9, set, () => land.now / MAX_AGE); shell.controls(age, play); set(0); play.start(1.2);
      },
    },
    {
      title: '大陆分裂、漂移，\n形成今天的海陆', text: '',
      enter() { const { stage, shell } = ctx; stage.base(); stage.home({ lat: 8, lon: 15, ...UP }); timeline(stage, shell, { jumps: [200, 100, 0] }).play.start(1.6); },
    },
    {
      title: '印度半岛向北漂移，\n撞出喜马拉雅山脉', text: '<p>黄线是印度半岛走过的路。</p>',
      enter() {
        const { stage, shell } = ctx, trail = []; stage.base(); stage.home({ lat: -4, lon: 62, ...UP }); let line = null;
        for (let a = MAX_AGE; a >= 0; a -= 4) { const p = vecToLl(rotate(groupQuat(MAIN.印度, a), llToVec(20, 78))); trail.push([p.lat, p.lon]); }
        const { play } = timeline(stage, shell, { dur: 13, onAge: (a) => { if (line) line.progress(1 - a / MAX_AGE); }, tell: (a) => (a >= 130 ? '印度半岛在南半球，靠近非洲和南极洲。' : a >= 50 ? '印度半岛离开南极洲，一路向北漂移。' : a >= .5 ? '印度洋板块和亚欧板块碰撞，喜马拉雅山脉开始隆起。当时印度大陆的北部比今天的轮廓大，后来挤到了青藏高原下面。' : '印度洋板块和亚欧板块碰撞，形成了喜马拉雅山脉。') });
        line = stage.lines([trail], { color: '#ffc846', width: 7, ghost: .15 }); line.progress(0); play.start(1.4);
      },
    },
  ],
};
