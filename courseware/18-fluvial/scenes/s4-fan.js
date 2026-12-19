import { slider, toggle, segmented } from '../../../shared/shell/ui.js';
import { loadField } from '../../../shared/terrain/field.js';
import { contourSvg } from '../../../shared/terrain/map.js';
import { ctx, begin, panel, timeline, tag, button, picks, say, animate, note } from '../common.js';
import { FAN, fan, FAN_PARTS, fanPart, grainAt } from '../model.js';
import { at } from '../core.js';
import { page, T, P, go, lines, lens, ground, INK, INK2, WATER_L, DEP, frame } from '../draw.js';
import J from '../assets/fan.json'; import demUrl from '../assets/fan.png'; import imgUrl from '../assets/fan.jpg';

const AX = FAN.apex[0], AY = FAN.apex[1], VIEW = { az: 58, el: 33, fit: .95, ty: .10, offX: 2, offY: 3 }, S = { vol: 1, slope: 0, turn: 9, apexes: [AY], info: null };
let field = null, image = null; const REAL = { az: -58, el: 36, fit: .90, tx: -.04, ty: .04, tz: .02, offX: 3, offY: -1, fov: 24 };
function set(v, o) { Object.assign(S, v); S.info = fan(ctx.L, { ...S, ...o }); ctx.block.set(ctx.L); return S.info; }
function open(v, cam, o) { begin({ ...VIEW, ...cam }, { theme: 'green', over: { uGrassA: '#93985a', uGrassB: '#b3ad6c', uForest: '#6f7f45', uDry: .35 }, trees: { density: .35, size: .02 }, floor: .02, ...o }); return set({ vol: 1, slope: 0, turn: 9, apexes: [AY], size: 1, ...v }); }
const zones = (R = S.info.R) => [.10, .48, .90].map((q) => ({ t: fanPart(q).name, q, x: AX + R * q, y: AY + .02 }));
const grainPx = (mm) => 4 * Math.pow(mm / .008, Math.log(58 / 4) / Math.log(15000)); // 图上的大小只分粗细，不按比例

// ---------- 平面图 ----------
const MT = 'M60 110H560C540 190 585 250 560 330C548 370 566 392 590 405L590 455C560 470 552 520 566 570C590 660 540 720 560 820H60Z';
function plan({ arms = true, parts = false, many = false, grains = false } = {}) {
  let b = `<path d="${MT}" fill="#c9b08a"/><path d="${MT}" fill="url(#rock)"/>`; const A = many ? [230, 430, 640] : [430], R = many ? 250 : 400, at2 = (y, a, q) => [572 + Math.cos(a / 57.3) * R * q, y + Math.sin(a / 57.3) * R * q * .86];
  const edge = (y, n) => { const p = [[572, y]]; for (let a = -78; a <= 78; a += 4) p.push(at2(y, a, (1 - .42 * Math.pow(Math.abs(a) / 78, 3)) * (1 + .018 * Math.sin(a * .16 + n)))); return p; };
  b += A.map((y, n) => P(edge(y, n), { z: 1, s: DEP, w: 8 })).join('') + A.map((y, n) => P(edge(y, n), { f: SOIL_F, z: 1 }) + P(edge(y, n), { f: 'url(#dots)', z: 1 })).join('');
  A.forEach((y, n) => { const v = [[50, y - 30 + n * 20], [220, y + 24], [400, y - 14], [572, y]]; b += P(v, { c: 1, s: WATER_L, w: 13 }); if (arms) for (const a of many ? [-30, 4, 34] : [-40, -14, 12, 38]) b += P([[572, y], at2(y, a * .8, .34), at2(y, a * 1.08, .66), at2(y, a, .96)], { c: 1, s: WATER_L, w: 6 }); });
  if (parts) b += FAN_PARTS.map(({ name: t, grain: g }, i) => [t, [640, 790, 925][i], g]).map(([t, x, g]) => T(x, 424, t, { size: 34, w: 700, a: 'middle', halo: '#f0dca6' }) + (grains ? T(x, 468, g, { size: 28, a: 'middle', halo: '#f0dca6' }) : '')).join('');
  return frame(60, 110, 1140, 710, b, '#eef3e2') + T(150, 170, '山地', { size: 36, w: 700, halo: '#c9b08a' }) + T(1170, 170, '平原', { size: 36, w: 700, a: 'end' }) + (many ? '' : T(500, 370, '山口', { size: 32, w: 600, a: 'middle', halo: '#c9b08a' }));
}
const SOIL_F = '#f0dca6';
function flatSection() {
  const f = [[60, 190], [220, 300], [420, 450], [560, 540], [640, 572], [760, 606], [900, 634], [1060, 652], [1200, 660]], old = [[560, 540], [640, 640], [760, 662], [900, 668], [1060, 668], [1200, 668]]; let b = ground([...f.slice(0, 4), ...old.slice(1)], 780) + P([...f.slice(3), ...old.slice(1).reverse()], { f: SOIL_F, z: 1 }) + P([...f.slice(3), ...old.slice(1).reverse()], { f: 'url(#dots)', z: 1, s: DEP, w: 3 }) + P(f, { w: 6 });
  b += T(90, 560, '山地：坡陡流急', { size: 34, w: 600, halo: '#d9c5a3' }) + T(560, 490, '山口', { size: 34, w: 700, a: 'middle' }) + go(120, 180, 250, 270, 'w', 9) + go(620, 520, 740, 556, 'w', 7) + go(900, 590, 980, 602, 'w', 5) + T(760, 500, '地势变缓，流速减慢，泥沙堆积', { size: 32 }) + T(690, 740, '砾石', { size: 30, a: 'middle', halo: '#d9c5a3' }) + T(880, 740, '沙', { size: 30, a: 'middle', halo: '#d9c5a3' }) + T(1090, 740, '粉沙、黏土', { size: 30, a: 'middle', halo: '#d9c5a3' });
  return page('冲积扇的纵剖面', b);
}
let real = null;
const flatReal = () => { real = real || contourSvg(field, { size: 1000, step: 40, bold: 200, font: 30, gap: 150 }).svg; return page('美国死亡谷一处冲积扇的等高线', `<svg x="60" y="100" width="770" height="770" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="#fbfaf4"/>${real}<rect width="1000" height="1000" fill="none" stroke="${INK}" stroke-width="6"/></svg>` + lines(870, 180, ['等高距 40 米', '', '扇面：等高线呈弧形，', '向低处凸出，间隔均匀', '', '山地：等高线密集，', '坡度陡'], { size: 32 }), '高程：USGS'); };
function flatContour() {
  let b = ''; const L = (d) => `<path d="${d}" fill="none" stroke="#8a4a1e" stroke-width="5"/>`;
  b += [0, 1, 2, 3].map((i) => { const r = 120 + i * 62, y = 290 + i * 46; return P(Array.from({ length: 25 }, (_, k) => { const a = (k / 24 * 140 + 20) / 57.3; return [330 + Math.cos(a) * r * .86, y + Math.sin(a) * r]; }), { c: 1, s: '#8a4a1e', w: 5 }) + T(404, y + r - 8, 400 - i * 100, { size: 30, c: '#8a4a1e', a: 'middle', halo: true }); }).join('') + P([[330, 240], [330, 800]], { s: WATER_L, w: 6, dash: '20 10' }) + T(330, 200, '冲积扇：向低处凸出', { size: 36, w: 700, a: 'middle' });
  b += [0, 1, 2, 3].map((i) => L(`M${680 + i * 8} ${470 + i * 96}C800 ${460 + i * 96} 890 ${330 + i * 110} 930 ${290 + i * 110}C970 ${330 + i * 110} 1060 ${460 + i * 96} ${1180 - i * 8} ${470 + i * 96}`) + T(1120, 456 + i * 96, 400 - i * 100, { size: 30, c: '#8a4a1e', a: 'middle' })).join('') + P([[930, 260], [930, 800]], { s: WATER_L, w: 7 }) + T(930, 200, '山谷：向高处凸出', { size: 36, w: 700, a: 'middle' });
  return page('等高线的弯曲方向', b + T(330, 850, '（图的上方地势高）', { size: 28, c: INK2, a: 'middle' }) + T(930, 850, '（图的上方地势高）', { size: 28, c: INK2, a: 'middle' }), '示意图');
}

const scene = {
  title: '冲积扇', card: '冲积扇', question: '河流出了山口，泥沙铺成一把扇子',
  async prepare() { field = await loadField(demUrl, { ...J, height: J.width }); image = await ctx.view.loadImage(imgUrl); },
  flat: (step) => [() => page('冲积扇的形成（俯视图）', plan()), flatSection, () => page('冲积扇上颗粒的粗细', plan({ parts: true, grains: true, arms: false })), flatReal, () => page('山前冲积平原（俯视图）', plan({ many: true })), flatContour][step](),
  steps: [
    {
      title: '河流出山口，\n堆成冲积扇', text: '<p>河流流出山口后，地势变缓，河道变得开阔，水流速度<b>减慢</b>，携带的砾石和泥沙在山口外<b>堆积</b>，形成扇状的堆积体。</p>',
      enter() {
        open({ vol: 0, turn: 0 }); const m = tag('山口', AX, AY, { e: .20 }); const a = tag('扇顶', AX + .05, AY), c = tag('扇缘', AX + .6, AY + .1);
        timeline([{ name: '刚出山口', to: .22 }, { name: '左右摆动，逐渐铺开', to: .72 }, { name: '扇形展开', to: 1 }], { speed: .10, on(t) { const i = set({ vol: t, turn: t * 15 }); m.show(t <= .45); a.show(t > .45); c.show(t > .45).move(AX + i.R * .88, AY + .04); } }).play();
      },
    },
    {
      title: '坡度越缓，\n流速减慢越明显', text: '<p>调节山口外的坡度。坡度越<b>缓</b>，水流减慢得越明显，泥沙越容易在山口外堆积。</p><p class="soft">这是示意模型，只表示坡度、流速和堆积的关系。</p>',
      enter() {
        open({}); const box = say(), sl = slider({ label: '山口外的坡度', min: 0, max: 1, step: .02, value: 0, format: (v) => (v < .33 ? '平缓' : v < .67 ? '较缓' : '较陡'), ends: ['平缓', '较陡'], onInput: (v) => go2(v) }), go2 = (v) => { set({ slope: v }); box.set(v < .33 ? '<b>流速骤减</b>：泥沙大量堆积在山口外。' : v < .67 ? '<b>流速减慢</b>：部分泥沙继续被带往下游。' : '<b>流速仍快</b>：泥沙多被带往下游，山口外堆积少。'); }; go2(0);
        ctx.shell.controls(box, sl, button('从缓到陡走一遍', () => animate(5, (k) => { const v = k < .5 ? k * 2 : 2 - k * 2; sl.set(v); go2(v); }, null, 'slope'), { kind: 'primary', icon: 'play' }));
      },
    },
    {
      title: '从扇顶到扇缘，\n颗粒由粗变细', text: '<p>流速逐渐减慢，粗大的砾石先沉下来，细小的泥沙被带得更远。</p><p>点扇面上任何一处，放大看那里的颗粒。</p>',
      enter() {
        open({}, { az: 70, el: 40, offY: 5 }); const p = panel('', { w: 46 }), box = say(); let mark = null;
        const look = (q, x, y) => { const mm = grainAt(q), { name, grain: g } = fanPart(q); p.draw(`<svg viewBox="0 0 440 400">${lens(220, 205, 180, grainPx(mm), 5)}</svg>`); p.title(`${name}：${g}`); box.set(`<b>${name}</b>：${g === '砾石' ? '流速还比较快，只有粗大的砾石沉下来。' : g === '沙' ? '流速减慢，沙粒沉下来。' : '流速很慢，细小的粉沙、黏土沉下来。'}`); if (mark) mark.remove(); mark = tag('看这里', x, y); };
        const list = picks(zones().map((z) => ({ name: z.t, z })), ({ z }) => look(z.q, z.x, z.y), { cols: 3 });
        ctx.view.onTap((t) => { if (!t) return; const q = Math.hypot(t.x - AX, t.y - AY) / S.info.R; if (q > .97 || t.x < AX - .02) return; list.querySelectorAll('.btn').forEach((b) => b.classList.remove('on')); look(q, t.x, t.y); });
        ctx.shell.controls(box, list); p.body.insertAdjacentHTML('afterend', '<div class="fl-cap">放大示意，颗粒大小未按比例</div>');
      },
    },
    {
      title: '真实的冲积扇', text: '<p>美国死亡谷的一处冲积扇，扇面宽约 4 千米。山口在扇子的顶端，道路从扇面的下部绕过。</p>',
      enter() {
        const { view, block, shell } = ctx; block.show(false); view.show(true); view.setInset({}); let ex = 1.5; const signs = note('');
        view.setField(field, { exag: ex, base: J.min, floor: J.min - 260 }); view.solid(true); view.setImage(image); view.uniforms.uStep.value = 40; view.uniforms.uBold.value = 200; view.uniforms.uLineCol.value.setStyle('#fff3d6', view.THREE.LinearSRGBColorSpace); view.look({ image: 1, tint: 0, line: 0, water: 0, dim: 1, over: 0, mark: 0, lineMin: -999, lineMax: 9999 }, 0); view.home(REAL, 1.2);
        const K = J.width, pt = (px, py) => [px / 1792 * K, py / 1792 * K], put = (t, px, py) => tag(t, ...pt(px, py)); put('山口', 985, 660); put('扇面', 760, 860); put('扇缘', 520, 1060); const cap = () => { signs.textContent = `竖直方向夸大 ${ex.toFixed(1)} 倍　影像、高程：USGS`; }; cap();
        shell.controls(toggle('显示等高线（每 40 米一条）', false, (v) => view.look({ line: v ? .9 : 0 })), slider({ label: '竖直夸大', min: 1, max: 3, step: .1, value: ex, format: (v) => `${v.toFixed(1)} 倍`, onInput: (v) => { ex = v; view.look({ exag: v }, 0); cap(); } }), segmented([['a', '侧看'], ['b', '俯视']], 'a', (v) => view.home(v === 'a' ? REAL : { az: 0, el: 89, fit: .78, offX: 0, offY: 0, fov: 12 }, 1.4)));
        view.own({ remove() { view.setImage(null); view.look({ image: 0, line: 0 }, 0); view.uniforms.uStep.value = 100; view.uniforms.uBold.value = 500; } });
      },
    },
    {
      title: '许多冲积扇相连，\n成为山前平原', text: '<p>一条山脉的前面往往有许多河流出山。各条河的冲积扇不断扩大，彼此<b>连接</b>起来，形成<b>山前冲积平原</b>。</p>',
      enter() {
        const ys = [.16, .47, .79, 1.10]; open({ vol: 0, apexes: ys, size: .78 }, { az: 66, el: 36 }); const l = tag('山前冲积平原', AX + .42, .63, { shown: false });
        timeline([{ name: '各自成扇', to: .35 }, { name: '不断扩大', to: .7 }, { name: '连成平原', to: 1 }], { speed: .12, on(t) { set({ vol: t, turn: t * 12 }); l.show(t > .72); } }).play();
      },
    },
    {
      title: '等高线图上的\n冲积扇', text: '<p>冲积扇的等高线呈弧形，向<b>低处</b>凸出；山谷的等高线向<b>高处</b>凸出。</p>',
      enter() {
        const top = { az: 0, el: 86, fit: .98, fov: 10, offX: 0, offY: 0, ty: 0 }, side = { az: 64, el: 40, fit: .95 }; open({}, top); const { u } = ctx.block; u.uLine.value = 1; u.uStep.value = .014; const f = tag('向低处凸出', AX + .36, AY), g = tag('山谷：向高处凸出', .36, at(ctx.L.h, .36, AY) ? AY : AY, { color: '#5ccbff' });
        ctx.shell.controls(toggle('显示等高线', true, (v) => { u.uLine.value = v ? 1 : 0; ctx.view.touch(); }), segmented([['b', '俯视'], ['a', '侧看']], 'b', (v) => ctx.view.home({ fov: 24, ...(v === 'a' ? { ...VIEW, ...side } : top) }, 1.4))); f.show(true); g.show(true);
      },
    },
  ],
};
export default scene;
