import { h, button, toggle, slider, readout, segmented, grid } from '../../../shared/shell/ui.js';
import { clamp, lerp } from '../../../shared/globe/geo.js';
import { svg, text, line, arrow, INK, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, panelOn, cap, texture, pixels, paperMap, preparePaper } from '../common.js';
import { iceChange, wan } from '../calc.js';
import { bergShow, PHASE } from '../berg.js';
import DATA from '../assets/extent.json'; import iceUrl from '../assets/ice.png'; import earlyUrl from '../assets/ice_early.png';
import nTop from '../assets/n_top.jpg'; import nLand from '../assets/n_land.png'; import sTop from '../assets/s_top.jpg'; import sLand from '../assets/s_land.png';
import b1 from '../assets/berg1.jpg'; import b2 from '../assets/berg2.jpg'; import b3 from '../assets/berg3.jpg'; import b4 from '../assets/berg4.jpg';

const EXT = DATA.extent, Y0 = DATA.first, N = EXT.length, LAST = Y0 + N - 1, CH = iceChange(EXT), LOW = EXT.indexOf(Math.min(...EXT)), PCT = Math.round(CH.lost * 100);
const T = {};
const ICE_HEAD = /* glsl */`uniform sampler2D uIce, uEarly; uniform float uYear, uRef;
float h2(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float frame(float i, vec2 uv) { vec2 q = clamp(uv, .004, .996); return texture2D(uIce, vec2((mod(i, 8.) + q.x) / 8., 1. - (floor(i / 8. + .001) + 1. - q.y) / 6.)).r; }
`, ICE_BODY = /* glsl */`
  float l = texture2D(uLand, uv).r - .502, sea = 1. - clamp(l / max(fwidth(l), 1e-4) + .5, 0., 1.), i = floor(uYear), k = mix(frame(i, uv), frame(min(i + 1., ${(N - 1).toFixed(1)}), uv), uYear - i), n = ns(p * 90.) * .6 + ns(p * 240.) * .4;
  float a = smoothstep(.15, .42, k + (n - .5) * .22 * (1. - k)) * sea; c = mix(c, mix(vec3(.66, .80, .91), vec3(.97, .99, 1.), clamp(k * 1.3 - .35 + (n - .5) * .25, 0., 1.)), a);
  float e = texture2D(uEarly, uv).r - .15, g = max(length(vec2(dFdx(e), dFdy(e))), 1e-4); c = mix(c, vec3(1., .56, .16), (1. - smoothstep(1.3, 2.8, abs(e) / g)) * sea * uRef);`;
/** 北冰洋，可以放到任意一年（序号可带小数） */
function arctic(o = {}) {
  const { stage } = ctx; stage.base(); stage.rig.max = 3; stage.home({ lat: 82, lon: 0, fit: 1.42, ...o.view }); const u = { uIce: { value: T.ice }, uEarly: { value: T.early }, uYear: { value: 0 }, uRef: { value: 0 } }; cap(false, T.nTop, T.nLand, { head: ICE_HEAD, body: ICE_BODY, uniforms: u });
  [['北冰洋', 86.5, -60, 'sea onice'], ['亚洲', 63, 88, 'region'], ['欧洲', 62, 26, 'region'], ['北美洲', 64, -112, 'region'], ['格陵兰岛', 73, -41, 'region']].forEach(([t, lat, lon, cls]) => stage.label({ text: t, lat, lon, cls, place: true }));
  const big = stage.overlay(h('div.big-year')), s = { y: 0, onYear: null };
  s.set = (v) => { s.y = clamp(v, 0, N - 1); u.uYear.value = s.y; const i = Math.round(s.y); if (big.i !== i) { big.i = i; big.innerHTML = `${Y0 + i} 年 9 月<small>海冰范围 ${wan(EXT[i])}平方千米</small>`; } if (s.onYear) s.onYear(s.y, i); stage.touch(); };
  s.ref = (v) => stage.tween('ref', .5, (t) => { u.uRef.value = lerp(v ? 0 : 1, v ? 1 : 0, t); });
  s.play = (from, to, dur, done) => stage.tween('year', dur, (t) => s.set(lerp(from, to, t)), { easing: (t) => t, done }); s.stop = () => stage.tween('year', 0, () => {});
  s.set(0); return s;
}
/** 逐年曲线。upTo：画到哪一年 */
function curveBody({ w, hh, L = 120, R = 30, top = 40, bot = 50, upTo = N - 1, mean = false, paper = false, cursor = null }) {
  const X = (i) => L + 10 + (w - L - R - 20) * i / (N - 1), Y = (v) => top + (9 - v) / 9 * (hh - top - bot), ink = paper ? INK : '#f3f7fd', soft = paper ? '#56677f' : '#b9c8df', col = paper ? BLUE : '#8fd0ff', n = Math.floor(upTo); let s = '';
  for (const v of [0, 3, 6, 9]) s += `<path d="M${L} ${Y(v)}H${w - R}" stroke="${ink}" stroke-opacity="${v ? .16 : .7}" stroke-width="2"/><text x="${L - 12}" y="${Y(v)}" font-size="28" fill="${soft}" text-anchor="end" dominant-baseline="central">${v * 100}</text>`;
  for (const y of [1980, 1990, 2000, 2010, 2020]) s += `<path d="M${X(y - Y0)} ${Y(0)}v10" stroke="${soft}" stroke-width="2"/><text x="${X(y - Y0)}" y="${Y(0) + 28}" font-size="28" fill="${soft}" text-anchor="middle" dominant-baseline="central">${y}</text>`;
  const pts = EXT.slice(0, n + 1).map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`); s += `<path d="M${X(0)} ${Y(0)}L${pts.join('L')}L${X(n)} ${Y(0)}Z" fill="${col}" opacity=".24"/><path d="M${pts.join('L')}" fill="none" stroke="${col}" stroke-width="5" stroke-linejoin="round"/>` + pts.map((q) => { const [x, y] = q.split(' '); return `<circle cx="${x}" cy="${y}" r="5" fill="${col}"/>`; }).join('');
  if (mean) for (const [a, b, v, t] of [[0, 9, CH.a, '前十年平均'], [N - 10, N - 1, CH.b, '近十年平均']]) s += `<path d="M${X(a)} ${Y(v)}H${X(b)}" stroke="${paper ? RED : '#ff9c5a'}" stroke-width="7" stroke-linecap="round"/><text x="${a ? X(b) + 8 : X(a)}" y="${Y(v) + (a ? -62 : 44)}" font-size="28" font-weight="700" fill="${paper ? RED : '#ffc39a'}" text-anchor="${a ? 'end' : 'start'}" dominant-baseline="central">${t} ${wan(v).replace(' ', '')}</text>`;
  if (cursor !== null) { const i = Math.round(cursor); s += `<path d="M${X(cursor)} ${top - 6}V${Y(0)}" stroke="#ffc846" stroke-width="4"/><circle cx="${X(i)}" cy="${Y(EXT[i])}" r="11" fill="#ffc846" stroke="#fff" stroke-width="3"/>`; }
  return { body: s, X, at: (x) => clamp((x - L - 10) / (w - L - R - 20) * (N - 1), 0, N - 1) };
}
function curve(s, { whole = false } = {}) {
  const { stage } = ctx, el = h('div.curve'), o = { el, mean: false, seen: whole ? N - 1 : 0 }; let at = null, id = null; panelOn();
  o.draw = () => { o.seen = Math.max(o.seen, s.y); const c = curveBody({ w: 1240, hh: 350, top: 58, upTo: o.seen, mean: o.mean, cursor: s.y }); at = c.at; el.innerHTML = `<svg viewBox="0 0 1240 350" preserveAspectRatio="none"><text x="20" y="26" font-size="28" fill="#b9c8df" dominant-baseline="central">每年 9 月北极海冰范围（万平方千米）</text>${c.body}</svg>`; };
  const go = (e) => { const r = el.getBoundingClientRect(); s.stop(); if (o.onDrag) o.onDrag(); s.set(Math.round(at((e.clientX - r.left) / r.width * 1240))); };
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); go(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) go(e); }); const end = (e) => { if (e.pointerId === id) id = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  stage.overlay(el); s.onYear = o.draw; o.draw(); return o;
}
const DOWN = { fit: 1.06, offY: -16.5 }, NOTE = '卫星微波观测；海冰范围指海冰占 15% 以上的海面';

// ---------- 冰山照片 ----------
const SHOTS = [['2023 年 1 月 21 日', b1, '冰架还连在一起'], ['2023 年 1 月 25 日', b2, '裂开几天后，缝隙变宽'], ['2023 年 2 月 5 日', b3, '冰山离开冰架'], ['2023 年 2 月 20 日', b4, '漂得更远']];
const SPOT = [null, [350, 560], [340, 655], [240, 810]];
// ---------- 极地面临的问题：标题、影响、怎样保护 ----------
const HARM = [['全球变暖', '极地的冰川和海冰消融加快。', '少排放二氧化碳，例如多乘公共交通工具。'], ['石油泄漏', '污染海水和冰面，伤害海洋生物。', '防止油轮泄漏，泄漏后及时清理。'], ['极地旅游', '游客走得太近会惊扰企鹅，垃圾会污染环境。', '和动物保持距离，把垃圾带走。'], ['过度捕杀鲸和海豹', '动物数量减少，生态很难恢复。', '禁止过度捕杀，保护极地动物。']];

/** 某一年海冰轮廓画在图纸上：把 15% 以上的格子涂成白色 */
let sheets = null;
async function makeSheets() {
  const a = await pixels(iceUrl, 2048, 1536), land = await pixels(nLand, 1024, 1024), M = 512, one = (f) => { const c = document.createElement('canvas'); c.width = c.height = M; const g = c.getContext('2d'), im = g.createImageData(M, M); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const l = land[y * 2 * 1024 + x * 2]; if (l > 130) continue; const u = clamp(x / 2 - .25, 0, 254.9), v = clamp(y / 2 - .25, 0, 254.9), i = Math.floor(u), j = Math.floor(v), q = (p, r) => f(p, r), z = lerp(lerp(q(i, j), q(i + 1, j), u - i), lerp(q(i, j + 1), q(i + 1, j + 1), u - i), v - j) / 255; const k = clamp((z - .13) / .05, 0, 1); im.data.set([255, 255, 255, 255 * k], (y * M + x) * 4); } g.putImageData(im, 0, 0); return c.toDataURL('image/png'); };
  const fr = (n) => (x, y) => a[(Math.floor(n / 8) * 256 + y) * 2048 + n % 8 * 256 + x], avg = (n0) => (x, y) => { let s = 0; for (let n = n0; n < n0 + 10; n++) s += fr(n)(x, y); return s / 10; }; sheets = [one(avg(0)), one(avg(N - 10))];
}
function iceSheet() {
  let s = ''; [[315, 0, '1979—1988 年平均', CH.a], [945, 1, `${LAST - 9}—${LAST} 年平均`, CH.b]].forEach(([cx, i, t, v]) => { const R = 216, m = paperMap('n', cx, 350, R, { spin: false }), cut = m.svg.indexOf('<circle cx', m.svg.indexOf('</clipPath>')); s += m.svg.slice(0, cut) + `<image href="${sheets[i]}" x="${cx - R}" y="${350 - R}" width="${R * 2}" height="${R * 2}" clip-path="url(#pmn${cx})"/>` + m.svg.slice(cut) + text(cx, 648, t, { size: 34, w: 700 }) + text(cx, 696, `约 ${wan(v)}平方千米`, { size: 34, w: 700, c: RED }); });
  return svg(s + text(630, 770, `每年 9 月的北极海冰范围，少了约 ${PCT}%`, { size: 36, w: 700 }) + text(630, 830, '白色是海冰，红色虚线是北极圈', { size: 28, c: '#56677f' }), '北极海冰的变化');
}
function bergSheet() {
  const sea = 380; return svg(`<rect x="40" y="${sea}" width="1180" height="440" fill="#bfe0f5"/><path d="M40 260C200 300 330 420 480 470C640 530 700 700 1220 740V820H40Z" fill="#d9c09a" stroke="#6b4f3a" stroke-width="4"/><path d="M40 130C260 160 480 280 690 332L700 560C620 530 560 500 480 470C330 420 200 300 40 260Z" fill="#fff" stroke="${INK}" stroke-width="4"/><path d="M900 322L1010 300L1062 336L1070 520L1000 590L905 540Z" fill="#fff" stroke="${INK}" stroke-width="4"/>`
    + `<path d="M590 306l-12 60 16 52-14 60 8 30" fill="none" stroke="${INK}" stroke-width="5"/>` + line(700, sea, 900, sea, BLUE, 3) + line(1066, sea, 1220, sea, BLUE, 3) + arrow([[230, 220], [400, 300]], { c: RED, w: 7, head: 28 }) + arrow([[735, 440], [865, 440]], { c: RED, w: 7, head: 28 }) + text(345, 130, '大陆冰川', { size: 38, w: 700, halo: true }) + text(330, 338, '① 下滑', { size: 34, w: 700, c: RED, halo: true }) + text(640, 250, '② 崩裂', { size: 34, w: 700, c: RED }) + text(800, 400, '③ 入海', { size: 34, w: 700, c: RED }) + text(985, 440, '冰山', { size: 40, w: 700 }) + text(220, 620, '大陆', { size: 38, w: 700 }) + text(1140, 620, '海洋', { size: 38, w: 700, c: BLUE }) + text(630, 868, '示意图，未按真实比例', { size: 28, c: '#56677f' }), '冰山的形成');
}

export default {
  title: '正在消融的冰', question: '逐年播放北极海冰，看冰山的形成',
  load: async () => { const g = [['ice', iceUrl, false], ['early', earlyUrl, false], ['nTop', nTop], ['nLand', nLand], ['sTop', sTop], ['sLand', sLand]]; await Promise.all([...g.map(([k, u, m = true]) => texture(u, { mip: m }).then((t) => { T[k] = t; })), preparePaper('n', nLand), makeSheets()]); },
  flat: (i) => (i < 1 ? iceSheet() : bergSheet()),
  steps: [
    {
      title: `北极 9 月的海冰\n四十多年少了约 ${PCT}%`, text: '<p>总的趋势是<b>减少</b>。橙色线是 1979—1988 年 9 月的平均范围，近十年平均比它少约 ' + PCT + '%。</p>',
      enter() {
        const { shell } = ctx, s = arctic({ view: DOWN }), c = curve(s), out = readout('比 1979—1988 年平均', ''), draw = s.onYear; s.onYear = (y, i) => { draw(); const d = Math.round((EXT[i] / CH.a - 1) * 100); out.set(d === 0 ? '差不多' : `${d > 0 ? '多' : '少'} ${Math.abs(d)}%`, `${Y0 + i} 年，比 1979—1988 年平均`); }; s.set(0); s.ref(true);
        const play = toggle('逐年播放', false, (v) => { if (!v) { s.stop(); play.set('逐年播放', 'play'); return; } play.set('暂停', 'pause'); const a = s.y >= N - 1 ? 0 : s.y; s.play(a, N - 1, (N - 1 - a) * .22 + .1, () => { off(); avg(true); }); }, { icon: 'play' }), off = () => { play.put(false); play.set('逐年播放', 'play'); }; c.onDrag = off;
        const mean = toggle('十年平均', false, (v) => avg(v)), avg = (v) => { mean.put(v); if (v) c.seen = N - 1; c.mean = v; c.draw(); };
        const go = (i) => () => { off(); s.play(s.y, i, 1.4); };
        shell.controls(out, play, grid(3, button(`${Y0}年`, go(0)), button(`${Y0 + LOW}年`, go(LOW)), button(`${LAST}年`, go(N - 1))), grid(2, toggle('橙色对比线', true, (v) => s.ref(v)), mean), h('p.tip', null, `${NOTE}。每年 9 月海冰最少。`)); play.click();
      },
    },
    {
      title: '冰山：大陆冰川\n崩裂入海', text: '<p>大陆上的冰川慢慢下滑，伸到海里，崩裂以后漂在海上，就成了冰山。它是<b>淡水冰</b>。</p>',
      enter() {
        const { stage, shell } = ctx; panelOn(); stage.globe.root.visible = false; const li = h('div.phases', null, PHASE.map((t, i) => h('div', null, `${i + 1}. ${t}`)));
        const play = toggle('暂停', true, (v) => { b.run = v; play.set(v ? '暂停' : '播放', v ? 'pause' : 'play'); }, { icon: 'pause' }), sl = slider({ label: '过程', min: 0, max: 100, value: 0, format: () => '', onInput: (v) => { b.run = false; play.put(false); play.set('播放', 'play'); b.set(v / 100); stage.touch(); } });
        const b = bergShow({ onPhase: (i) => [...li.children].forEach((e, k) => e.classList.toggle('on', k === i)), onTime: (p) => sl.set(p * 100) }); b.box.append(li); shell.controls(sl, play);
      },
    },
    {
      title: '卫星看到的\n冰山诞生', text: '<p>南极布伦特冰架，一座约 1 550 平方千米的冰山裂开、漂走。</p><p>这一次是<b>自然过程</b>，不是变暖引起的。</p>',
      enter() {
        const { stage, shell } = ctx; stage.globe.root.visible = false; panelOn();
        const im = SHOTS.map(([, u]) => h('img', { src: u, alt: '' })), day = h('div.day'), mark = h('div', { style: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' } }), say = h('div.verdict'); stage.overlay(h('div.photo', null, h('div', null, im, mark, day)));
        const seg = segmented(SHOTS.map((_, i) => [i, `第 ${i + 1} 张`]), 0, (i) => { stop(); put(i); });
        const put = (i) => { im.forEach((e, k) => e.classList.toggle('on', k === i)); day.textContent = SHOTS[i][0]; say.textContent = SHOTS[i][2] + '。'; seg.put(i); const q = SPOT[i], t = (x, y, s, c = '#fff', a = 'middle') => `<text x="${x}" y="${y}" font-size="36" font-weight="700" fill="${c}" stroke="#08142a" stroke-width="8" paint-order="stroke" stroke-linejoin="round" text-anchor="${a}" dominant-baseline="central">${s}</text>`; mark.innerHTML = `<svg viewBox="0 0 1000 1000">${q ? t(q[0], q[1], '冰山', '#ffc846') : ''}${t(760, 420, '冰架')}${t(120, 330, '海')}<path d="M710 930H960M710 918v24M960 918v24" stroke="#08142a" stroke-width="12"/><path d="M710 930H960M710 918v24M960 918v24" stroke="#ffc846" stroke-width="6"/>${t(835, 890, '50 千米', '#ffc846')}</svg>`; };
        let on = false, acc = 0, cur = 0; const play = toggle('连续播放', false, (v) => { on = v; acc = 2; play.set(v ? '暂停' : '连续播放', v ? 'pause' : 'play'); }, { icon: 'play' }), stop = () => { on = false; play.put(false); play.set('连续播放', 'play'); };
        stage.tick((dt) => { if (!on) return; acc += dt; if (acc > 1.8) { acc = 0; cur = ((seg.value || 0) + 1) % 4; put(cur); } }); im[0].style.opacity = ''; put(0);
        shell.controls(say, seg, play, h('p.tip', null, '影像：NASA Terra、Aqua 卫星。黑色是海水，白色是冰和云。')); play.click();
      },
    },
    {
      title: '极地生态脆弱，\n破坏后难以恢复', text: '<p>这四个问题都和人类活动有关。绿色的是保护的办法，点卡片可以收起或展开。</p>',
      enter() {
        const { stage, shell } = ctx; stage.globe.root.visible = false; panelOn();
        const cs = HARM.map(([t, a, b]) => { const e = h('button.harm-card', { type: 'button', onClick: () => { stop(); e.classList.toggle('on'); sync(); } }, h('div.t', null, t), h('div.a', null, a), h('div.b', null, b)); return e; }), open = () => cs.every((e) => e.classList.contains('on')), stop = () => stage.tween('cards', 0, () => {}), sync = () => all.set(open() ? '全部收起' : '全部展开');
        const all = button('全部展开', () => { stop(); const v = !open(); cs.forEach((e) => e.classList.toggle('on', v)); sync(); }, { kind: 'primary' }); stage.overlay(h('div.harm', null, cs)); shell.controls(all); let n = 0; stage.tween('cards', 5, (t) => { while (n < 4 && t * 5 > .8 + n * 1.2) cs[n++].classList.add('on'); sync(); }, { easing: (x) => x }); // 打开后逐张展开
      },
    },
    {
      title: '保护极地，\n要靠各国合作', text: '<p>国际社会为南极和北极制定了保护环境的约定。</p>',
      enter() {
        const { stage, shell } = ctx; stage.globe.root.visible = false; panelOn();
        stage.overlay(h('div.deals', null, h('div', { style: { '--c': '#7cc4ff' } }, h('div.w', null, '南极　1991 年签订'), h('div.t', null, '《关于环境保护的南极条约议定书》'), h('p', { html: '把南极定为<b>只用于和平与科学的自然保护区</b>。除科学研究外，禁止开发矿产资源。1998 年生效。' })), h('div', { style: { '--c': '#ffb27a' } }, h('div.w', null, '北极　1991 年通过'), h('div.t', null, '《北极环境保护战略》'), h('p', { html: '北极地区的国家约定<b>共同监测和防治污染</b>，保护北极的环境和生物。' }))));
        shell.controls(button('再看一遍海冰的变化', () => shell.go(shell.scene, 0)));
      },
    },
  ],
};
