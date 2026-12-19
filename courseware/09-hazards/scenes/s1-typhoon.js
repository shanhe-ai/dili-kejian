// 场景 1：台风从哪里来，往哪里走，什么季节最多，认出台风眼。
import { player, segmented, slider, readout, tip } from '../../../shared/shell/ui.js';
import { ctx, h, mode, note, say, clip } from '../common.js';
import { prepareGlobe, names, trackLines, patch, texture, region, setRegion } from '../globe.js';
import { angularDistance } from '../../../shared/globe/geo.js';
import D from '../assets/tracks.json';
import s5 from '../assets/sat5.jpg';
import s6 from '../assets/sat6.jpg';
import s7 from '../assets/sat7.jpg';
import s8 from '../assets/sat8.jpg';
import s9 from '../assets/sat9.jpg';
import s10 from '../assets/sat10.jpg';
import eyeUrl from '../assets/eye.jpg';

const SAT = [s5, s6, s7, s8, s9, s10], BOX = [110, 10, 155, 40], EYE_BOX = [119, 17, 131, 29], EYE = { lat: 23.12, lon: 125.93 };
const SRC = '台风路径：IBTrACS（日本气象厅最佳路径）<br>风力 8 级以上的台风，2001—2025 年，共 608 个', WARM = '#ffb54a';
const HOME = { lat: 21, lon: 134, fit: 1.12 }, FLAT = { lat: 22, lon: 137, fit: 1.5 };
const PLACES = ['亚洲', '太平洋', '南海', '日本群岛', '菲律宾群岛', '海南岛', '台湾岛', '大洋洲'];
const Y0 = 2001, Y1 = 2025, byYear = (y) => D.storms.filter((s) => s[0] === y), MONTHS = Array.from({ length: 12 }, (_, m) => D.storms.filter((s) => s[1] === m + 1).length);
const births = (list, o) => ctx.stage.points(list.map((s, i) => ({ lat: s[3][0] / 10, lon: s[3][1] / 10, size: 11, color: '#ff6a4d', t: i / list.length })), { opacity: .95, outline: 1.5, ...o });
const start = (view = HOME, flat = FLAT) => { const { stage } = ctx; stage.base({}, .5); stage.home(view); setRegion(flat); };

const at = (list, t) => { const i = Math.max(0, Math.min(list.length - 2, Math.floor(t))), f = t - i, a = list[i], b = list[i + 1]; return { lat: a[1] + (b[1] - a[1]) * f, lon: a[2] + (b[2] - a[2]) * f }; };
/** 8 月某日 14 时（北京时间，约是拍云图的时候）是不是台风：达到热带风暴强度 */
const named = (list, day) => { const p = list.find((q) => q[0] === `08-${String(day).padStart(2, '0')} 06`); return !!p && p[3] >= 35; };
const idx = (list, day) => Math.max(0, list.findIndex((p) => p[0] === `08-${String(day).padStart(2, '0')} 06`));

export default {
  title: '台风', question: '看台风从哪里来、往哪里走，再从卫星云图上认出台风眼', flat: true, onFlat: (v) => region(v),
  async prepare() { await prepareGlobe(); await Promise.all([...SAT, eyeUrl].map(texture)); },
  enter() { mode('globe'); },
  leave() { const { stage } = ctx; stage.clear(); },
  cover() { // 封面：25 年的台风路径一条条长出来
    const { stage } = ctx; mode('globe'); stage.base({}, .6); stage.view({ lat: 22, lon: 138, roll: 0, fit: .98, offX: 0, offY: 8 }, 1.4);
    const T = trackLines(D.storms, { width: 2.1, opacity: .8 }); let t = 0; stage.tick((dt) => { t += dt; T.set({ age: Math.min(999, t * 9) }); if (t > 1.6) stage.rig.lon = 138 - 9 * Math.sin((t - 1.6) * .16); });
  },
  steps: [
    {
      title: '台风在温暖的\n热带洋面上生成', text: '',
      enter() {
        const { stage, shell } = ctx; start(); names(PLACES); note(SRC); const B = births(D.storms); stage.line({ lat: 23.5 }, { color: '#ff9c5a', width: 3, opacity: .8 }); stage.line({ lat: 0 }, { color: '#ff5f57', width: 4 }); stage.label({ text: '北回归线', lat: 23.5, lon: 158, cls: 'line-name', place: true }); stage.label({ text: '赤道', lat: 0, lon: 158, cls: 'line-name', place: true });
        shell.controls(say('每个红点是一个台风生成的地方。它们几乎都在西北太平洋和南海的温暖洋面上。'), clip(5, (t) => B.progress(t)));
      },
    },
    {
      title: '台风大多先向西\n或西北移动', text: '<p>有的登陆，有的在海上转向东北。</p>',
      enter() {
        const { stage, shell } = ctx; start(); names(PLACES); note(SRC); births(D.storms, { opacity: .55, outline: 0 }); const T = trackLines(D.storms, { width: 2.2, opacity: .8 }); let hit = null;
        const text = tip('点一下海面，看从那里生成的台风往哪走。'), all = clip(7, (t) => T.set({ age: t >= 1 ? 999 : t * 70 })); all.onplay = () => wipe();
        const wipe = () => { if (hit) { hit.forEach((o) => o.remove()); hit = null; } T.u.uOpacity.value = .8; text.textContent = '点一下海面，看从那里生成的台风往哪走。'; };
        stage.onTap((p) => { if (!p) return; wipe(); const L = D.storms.filter((s) => angularDistance(p.lat, p.lon, s[3][0] / 10, s[3][1] / 10) < 3); all.seek(1); if (!L.length) { text.textContent = '这一带没有台风生成。换一个地方点。'; return; } T.u.uOpacity.value = .1; const H = trackLines(L, { width: 4.4, color: '#ffe27a' }); H.play(3.2); hit = [H, births(L, { size: 15 })]; text.textContent = `25 年里，这一带生成了 ${L.length} 个台风。`; });
        shell.controls(text, all);
      },
    },
    {
      title: '一年一年看', text: '<p>亮线是这一年的台风，暗线是以前各年的。有的年份多，有的年份少。</p>',
      enter() {
        const { stage, shell } = ctx; start(); names(PLACES); note(SRC); const T = trackLines(D.storms, { width: 3.6 }).set({ old: .16 }); let y = Y0, auto = false, dots = null;
        const tag = stage.overlay(h('div.big-tag')), n = readout('这一年生成的台风', '', { unit: '个' });
        const put = (v, anim = true) => { y = v; sl.set(v); tag.textContent = `${v} 年`; const L = byYear(v); n.set(L.length); T.set({ year: v }); if (dots) dots.remove(); dots = births(L, { opacity: 1 }); if (anim) { dots.grow(2); T.play(auto ? 2.6 : 3.2, { to: 62, done: () => { if (!auto) return; if (y < Y1) put(y + 1); else stop(); } }); } };
        const stop = () => { auto = false; play.put(false); };
        const sl = slider({ label: '年份', min: Y0, max: Y1, value: Y0, format: (v) => `${v} 年`, marks: [[2001, '2001'], [2013, '2013'], [2025, '2025']], onInput: (v) => { stop(); if (v !== y) put(v); } });
        const play = player('逐年播放', true, (v) => { auto = v; if (v) put(y === Y1 ? Y0 : y); });
        shell.controls(n, sl, play); auto = true; put(Y0);
      },
    },
    {
      title: '夏秋季节\n台风最多', text: '',
      enter() {
        const { stage, shell } = ctx; start({ ...HOME, lat: 14, fit: 1.0, offY: -14 }, { ...FLAT, lat: 10, fit: 1.35 }); names(PLACES); const T = trackLines(D.storms, { width: 2.6 }).set({ month: -2, dim: .05 }), top = Math.max(...MONTHS); let cur = 0, auto = true;
        const bars = MONTHS.map((v, m) => h('button', { type: 'button', onClick: () => { auto = false; run.put(false); pick(m); } }, h('em', null, String(v)), h('i', { style: { height: `${v / top * 15}rem` } }), h('span', null, `${m + 1}月`)));
        const pick = (m) => { cur = m; bars.forEach((b, i) => b.classList.toggle('on', i === m)); T.set({ month: m + 1 }); T.play(auto ? 1.3 : 3, { to: 60, done: () => { if (!auto) return; if (m < 11) pick(m + 1); else { auto = false; run.put(false); pick(7); } } }); };
        const run = player('逐月播放', true, (v) => { auto = v; if (v) pick(cur === 11 || cur === 7 ? 0 : cur); });
        stage.overlay(h('div.months.show', null, h('div.k', null, '2001—2025 年各月生成的台风数（个）'), h('div.cols', null, bars))); shell.controls(say('7—10 月尤其集中。登陆我国的台风多在 7—9 月。点月份，看这个月的路径。'), run); pick(0);
      },
    },
    {
      title: '卫星看到的台风', text: '<p>2019 年 8 月的真实云图。白色的大漩涡就是台风，这几天先后有三个。</p><p>拖动日期，看它们往哪里走。</p>',
      enter() {
        const { stage, shell } = ctx; start({ lat: 24, lon: 131, fit: 2.1 }, { lat: 25, lon: 132.5, fit: 2.6 }); stage.rig.max = 5; names(['日本群岛', '菲律宾群岛', '台湾岛', '海南岛', '朝鲜半岛']); note('云图：NASA 卫星影像，每天中午前后拍摄'); let on = true, cur = -1, auto = true, t = 0; const P = [];
        const line = stage.lines([[0, 0], [0, 1]], { color: '#ffc846', width: 6, r: 1.01, order: 6 }), lineK = stage.lines([[0, 0], [0, 1]], { color: '#7fd4ff', width: 6, r: 1.01, order: 6 }), lineF = stage.lines([[0, 0], [0, 1]], { color: '#ff9c9c', width: 6, r: 1.01, order: 6 });
        const mk = (name, c) => stage.label({ html: `${name}`, cls: 'tag up', color: c, textColor: '#231a02', lat: 20, lon: 130, r: 1.012, edge: 0 }), L = mk('利奇马', '#ffc846'), K = mk('罗莎', '#7fd4ff'), Fr = mk('范斯高', '#ff9c9c');
        const tag = stage.overlay(h('div.big-tag')), put = (i) => {
          sl.set(i); tag.textContent = `8 月 ${5 + i} 日`; if (i === cur) return; P.forEach((p, k) => { if (p) p.fade(k === i ? 1 : 0, k === i ? .5 : .9); }); cur = i;
          const a = idx(D.lekima, 5 + i), b = idx(D.krosa, 5 + i), A = at(D.lekima, a), B = at(D.krosa, b); Object.assign(L, A); Object.assign(K, B);
          const path = (l, n) => l.slice(0, n + 1).map((p) => [p[1], p[2]]); line.set(path(D.lekima, Math.max(1, a))); lineK.set(path(D.krosa, Math.max(1, b))); const kr = named(D.krosa, 5 + i), c = named(D.francisco, 5 + i) ? idx(D.francisco, 5 + i) : -1; L.show(named(D.lekima, 5 + i)); K.show(kr); lineK.show(kr); Fr.show(c >= 0); lineF.show(c >= 0); if (c >= 0) { Object.assign(Fr, at(D.francisco, c)); lineF.set(path(D.francisco, Math.max(1, c))); }
        };
        const stop = () => { auto = false; play.put(false); };
        const sl = slider({ label: '日期', min: 0, max: 5, value: 0, format: (v) => `8 月 ${5 + v} 日`, marks: [[0, '5 日'], [5, '10 日']], ticks: [0, 1, 2, 3, 4, 5], onInput: (v) => { stop(); put(v); } }), play = player('播放', true, (v) => { auto = v; t = 0; if (v && cur === 5) put(0); });
        stage.tick((dt) => { if (!auto || cur < 0) return; t += dt; if (t > 1.6) { t = 0; if (cur < 5) put(cur + 1); else stop(); } }); shell.controls(sl, play);
        Promise.all(SAT.map(texture)).then((T) => { if (!on) return; T.forEach((x, i) => { P[i] = patch(x, BOX, { order: 2 + i * .1, opacity: 0 }); }); cur = -1; put(0); }); return () => { on = false; };
      },
    },
    {
      title: '台风中心的小圆洞\n叫台风眼', text: '',
      enter() {
        const { stage, shell } = ctx, W = { lat: 23, lon: 126, fit: 6.6 }, WF = { lat: 23, lon: 125.6, fit: 5.6 }; start(W, WF); Object.assign(stage.rig, { max: 16, min: 2 }); note('“利奇马”，2019 年 8 月 8 日　云图：NASA，加强了明暗对比'); let on = true, id = 0;
        stage.label({ html: '<svg viewBox="-50 -50 100 100"><circle r="40" fill="none" stroke="#ffc846" stroke-width="8"/></svg>', cls: 'ring', ...EYE, r: 1.012 }); stage.label({ text: '台风眼', cls: 'tag up high', color: '#ffc846', textColor: '#231a02', ...EYE, r: 1.012 });
        const go = (v) => { if (stage.unfolded) region(true, 1.8, v === 'eye' ? { ...EYE, fit: 8.5 } : WF); else stage.view(v === 'eye' ? { ...EYE, fit: 8.5 } : W, 2); }, seg = segmented([['all', '看全貌'], ['eye', '看台风眼']], 'all', (v) => { clearTimeout(id); go(v); });
        shell.controls(say('台风眼经过时，风雨会突然变小。这时不能出门，狂风暴雨很快又会来。'), seg, tip('双指或滚轮可以放大、缩小。')); id = setTimeout(() => { seg.put('eye'); go('eye'); }, 2600);
        Promise.all([texture(s8), texture(eyeUrl)]).then(([a, b]) => { if (!on) return; patch(a, BOX, { opacity: 1 }); patch(b, EYE_BOX, { opacity: 1, order: 3, edge: .1 }); }); return () => { on = false; clearTimeout(id); };
      },
    },
  ],
};
