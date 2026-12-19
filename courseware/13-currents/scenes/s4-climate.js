import { h, button, toggle, slider, grid } from '../../../shared/shell/ui.js';
import { text, arrow, BLUE } from '../../../shared/globe/diagram.js';
import { chart, axes, pair } from '../../../shared/charts/charts.js';
import { ctx, O, sst, sstCanvas, devCanvas, layer, sstLegend, devLegend, globeAt, places, note, CREDIT_SST, named, facts, picks, go, flatOk, fitBox, unfold, round, paint, bytes, once } from '../common.js';
import { STATION } from '../assets/data.js';
import iceBin from '../assets/ice_jan.bin';

const NAME = { cartwright: '卡特赖特（加拿大东岸）', belmullet: '贝尔马利特（爱尔兰西岸）', iquique: '伊基克（智利西岸）', vitoria: '维多利亚（巴西东岸）', alexander: '亚历山大贝（南非西岸）', durban: '德班（南非东岸）', murmansk: '摩尔曼斯克' };
const SHORT = (id) => NAME[id].replace(/（.*/, ''), sum = (a) => a.reduce((x, y) => x + y, 0), CREDIT_ST = '气候数据：NOAA NCEI，1991—2020 年平均';
const pin = (id, color, left) => ctx.stage.label({ text: SHORT(id), lat: STATION[id].lat, lon: STATION[id].lon, cls: left ? 'dot strong left' : 'dot strong', color });
const RED_D = '#ff8a78', BLUE_D = '#6db8ff';

// ---------- 剖面：海上吹来的风经过暖流或寒流 ----------
const W = 1260, H = 912, SY = 560;
function airBox() {
  const { stage } = ctx; flatOk(false); stage.base({ uDim: .3 });
  const land = `M790 ${SY}C840 ${SY - 14} 880 ${SY - 70} 960 ${SY - 84}S1120 ${SY - 130} 1500 ${SY - 150}V1300H760Z`;
  const box = stage.overlay(h('div.scene-box', { html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky4" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7fb4de"/><stop offset="1" stop-color="#dcebf4"/></linearGradient></defs>
    <rect x="-900" y="-900" width="3200" height="${SY + 900}" fill="url(#sky4)"/><rect class="sea" x="-900" y="${SY}" width="3200" height="1300" fill="#888"/><g class="vap"></g><g class="cloud" fill="#fff"><ellipse cx="900" cy="236" rx="170" ry="56"/><ellipse cx="820" cy="206" rx="92" ry="62"/><ellipse cx="930" cy="186" rx="112" ry="76"/><ellipse cx="1040" cy="216" rx="104" ry="58"/></g><g class="rain" stroke="#2f6fb0" stroke-width="5" stroke-linecap="round"></g>
    <g class="fog"><ellipse cx="420" cy="${SY - 34}" rx="330" ry="34" fill="#fff"/><ellipse cx="640" cy="${SY - 56}" rx="240" ry="36" fill="#fff"/><ellipse cx="230" cy="${SY - 60}" rx="220" ry="30" fill="#fff"/></g><path d="${land}" fill="#b98f55"/><path class="green" d="${land}" fill="none" stroke-width="26"/><g class="trees"></g><g class="wind"></g><g class="labels"></g></svg>` })), $ = (q) => box.querySelector(q); fitBox(box, W, H);
  $('.wind').innerHTML = [0, 1, 2].map((i) => `<g>${arrow([[0, 0], [150, 0]], { c: '#3a5674', w: 9, head: 34 })}</g>`).join(''); const winds = [...$('.wind').children], rnd = O.random(5);
  const vap = Array.from({ length: 26 }, () => ({ x: 40 + rnd() * 720, p: rnd(), s: .7 + rnd() * .6 })), drops = Array.from({ length: 44 }, () => ({ x: 800 + rnd() * 270, p: rnd() }));
  $('.vap').innerHTML = vap.map(() => '<path d="M0 0c-16-18 16-32 0-52s16-30 0-50" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>').join(''); $('.rain').innerHTML = drops.map(() => '<path d="M0 0l-8 26"/>').join('');
  const TREES = [[880, 494], [960, 470], [1030, 456], [1110, 434], [1180, 424]]; $('.trees').innerHTML = TREES.map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 4V-34" stroke="#6b4a24" stroke-width="9"/><circle cy="-58" r="34" fill="#4f9a4b"/></g>`).join('');
  const vs = [...$('.vap').children], rs = [...$('.rain').children], trees = [...$('.trees').children]; let t = 0, v = 0, aim = 0;
  const mix = (a, b, k) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
  const draw = () => {
    const k = (v + 1) / 2, wet = Math.max(0, v), dry = Math.max(0, -v); // v：−1 寒流，+1 暖流
    $('.sea').setAttribute('fill', v > 0 ? mix([96, 150, 176], [226, 96, 62], v) : mix([96, 150, 176], [36, 92, 190], -v)); $('.cloud').setAttribute('opacity', (.15 + .85 * k * k).toFixed(2)); $('.cloud').setAttribute('transform', `translate(${940 * (1 - (.5 + .5 * k))} ${210 * (1 - (.5 + .5 * k))}) scale(${(.5 + .5 * k).toFixed(3)})`); $('.fog').setAttribute('opacity', (dry * .85).toFixed(2));
    $('.green').setAttribute('stroke', mix([214, 182, 120], [86, 156, 78], k)); trees.forEach((e, i) => e.setAttribute('opacity', Math.max(0, Math.min(1, k * 6 - i - .4)).toFixed(2)));
    vs.forEach((e, i) => { const d = vap[i]; e.setAttribute('transform', `translate(${d.x + d.p * 60} ${SY - 10 - d.p * 200 * (.4 + .6 * k)}) scale(${d.s})`); e.setAttribute('opacity', (Math.sin(Math.PI * d.p) * (i / 26 < .12 + .88 * k * k ? .9 : 0)).toFixed(2)); });
    rs.forEach((e, i) => { const d = drops[i]; e.setAttribute('transform', `translate(${d.x - d.p * 50} ${280 + d.p * 190})`); e.setAttribute('opacity', wet * 44 > i ? .85 : 0); });
    winds.forEach((e, i) => { const p = (t * .16 + i / 3) % 1; e.setAttribute('transform', `translate(${80 + p * 640} ${400 - p * p * 110 - i * 8})`); e.setAttribute('opacity', Math.sin(Math.PI * p).toFixed(2)); });
    $('.labels').innerHTML = text(250, SY + 120, v > .15 ? '暖流' : v < -.15 ? '寒流' : '水温与同纬度相当', { size: 46, c: '#fff', w: 700 }) + text(250, SY + 178, v > .15 ? '水温比流经的海区高' : v < -.15 ? '水温比流经的海区低' : '', { size: 30, c: '#fff' }) + text(1060, SY + 120, '沿岸陆地', { size: 34, c: '#3d2a0e', w: 700 }) + text(400, 300, '海上吹来的风', { size: 30, c: '#26425f', w: 600 });
  };
  stage.tick((dt) => { t += dt; v += (aim - v) * Math.min(1, dt * 3); vap.forEach((d) => { d.p = (d.p + dt * .28 * d.s) % 1; }); drops.forEach((d) => { d.p = (d.p + dt * 1.1) % 1; }); draw(); }); draw(); note('示意图，未按真实比例', 'in-box');
  return { set(x) { aim = x; } };
}

const ice = /* @__PURE__ */ once(() => bytes(iceBin));
export default {
  title: '寒流、暖流与气候', card: '寒流、暖流<br>与气候', question: '同一纬度的两个海岸：暖流增温增湿，寒流降温减湿', flat: true, onFlat: unfold,
  steps: [
    {
      title: '同在北纬 54°，\n冬天相差 20 ℃', text: '<p>大西洋两岸的两个小镇，纬度几乎一样。<span class="w">北大西洋暖流</span>流过爱尔兰外海，<span class="c">拉布拉多寒流</span>流过加拿大东岸。</p>',
      enter() {
        const { stage, shell } = ctx, A = STATION.cartwright, B = STATION.belmullet; globeAt({ lat: 52, lon: -30, fit: 1.12, offX: -20 }); layer(sstCanvas(1), 0).fade(.85, 1); sstLegend('1 月海面水温'); note(`${CREDIT_ST}<br>${CREDIT_SST}`, 'left'); stage.line({ lat: 54 }, { color: '#ffffff', width: 3, opacity: .6 }); pin('cartwright', BLUE_D); pin('belmullet', RED_D); named(['labrador', 'nac'], { w: 2, each: .8, names: false }); [['拉布拉多寒流', 59.5, -49, BLUE_D], ['北大西洋暖流', 48, -22, RED_D]].forEach(([t, lat, lon, color]) => stage.label({ text: t, lat, lon, cls: 'cur', color }));
        const c = chart({ w: 620, h: 460, title: '两地的月平均气温', note: '红：贝尔马利特　蓝：卡特赖特', temp: B.temp, tAxis: { min: -20, max: 20, step: 10 }, lines: [{ name: '', values: A.temp, color: BLUE, at: 2, side: 1 }] }); stage.overlay(h('div.side', null, c)); c.play();
        shell.controls(facts(['1 月平均气温', `<i class="w">${round(B.temp[0], 1)} ℃</i> 和 <i class="c">${round(A.temp[0], 1)} ℃</i>`], ['年降水量', `${Math.round(sum(B.rain))} 毫米和 ${Math.round(sum(A.rain))} 毫米`]), button('再画一遍曲线', () => c.play(), { icon: 'reset' }), h('p.tip', null, '冬季这里盛行西风：吹到爱尔兰的风来自温暖的海面，吹到加拿大东岸的风来自寒冷的大陆，这也加大了两地的差别。'));
      },
    },
    {
      title: '暖流岸边多雨，\n寒流岸边少雨', text: '<p>同一块大陆，纬度相近的两个地方。大陆东岸有暖流，西岸有寒流。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: -21, lon: -56, fit: .7, offX: -31, lon0: -20 }); layer(devCanvas(), 0).fade(.8, 1); const f = facts(), side = stage.overlay(h('div.side.tall')); let live = [];
        const tip = h('p.tip'), put = (v, w, e, ids, lat, years) => () => {
          live.forEach((k) => k()); live = []; stage.home({ ...v, fit: .7, offX: -31 }); go({ ...v, fit: .7, offX: -31 }); const A = STATION[w], B = STATION[e], a = axes([{ temp: A.temp, rain: A.rain }, { temp: B.temp, rain: B.rain }]), mk = (id, S) => chart({ w: 620, h: 450, title: NAME[id], temp: S.temp, rain: S.rain, tAxis: a.t, rAxis: a.r }), c = [mk(w, A), mk(e, B)]; side.replaceChildren(pair(c[0], c[1], 'column')); c.forEach((x) => x.play());
          const N = named(ids, { w: 2, each: .8, at: { benguela: [-17, -7], agulhas: [-39, 36], peru: [-33, -92] } }), P = [pin(w, BLUE_D, true), pin(e, RED_D)], l = stage.line({ lat }, { color: '#ffffff', width: 3, opacity: .6 }); live.push(() => { N.show(false); P.forEach((p) => p.remove()); if (l && l.remove) l.remove(); });
          f.set(['西岸，寒流经过', `<i class="c">年降水量 ${sum(A.rain) < 10 ? sum(A.rain).toFixed(1) : Math.round(sum(A.rain))} 毫米</i>`], ['东岸，暖流经过', `<i class="w">年降水量 ${Math.round(sum(B.rain))} 毫米</i>`]); tip.innerHTML = `海面红色：比同纬度暖；蓝色：比同纬度冷。<br>气候数据：NOAA，${years} 年平均`;
        };
        shell.controls(f, picks([['南美洲，南纬 20°', put({ lat: -21, lon: -56 }, 'iquique', 'vitoria', ['peru', 'brazil'], -20.4, '1991—2020')], ['非洲南部，南纬 29° 附近', put({ lat: -28, lon: 23 }, 'alexander', 'durban', ['benguela', 'agulhas'], -29.3, '1961—1990')]], { cols: 1 }), tip);
        return () => { live = []; };
      },
    },
    {
      title: '暖流增温增湿，\n寒流降温减湿', text: '<p>拖动滑块，把岸边的暖流换成寒流，看风把什么带到陆地上。</p>',
      enter() {
        const { stage, shell } = ctx, D = airBox(), f = facts(); let auto = true, t = 0;
        const put = (v) => { D.set(v); f.set(...(v > .15 ? [['空气经过暖流', '得到热量和水汽，变暖变湿'], ['沿岸气候', '<i class="w">增温增湿</i>，容易成云致雨']] : v < -.15 ? [['空气经过寒流', '下层变冷，水汽少，不容易上升'], ['沿岸气候', '<i class="c">降温减湿</i>，多雾少雨']] : [['海面水温', '和同纬度差不多'], ['沿岸气候', '洋流的影响不明显']])); };
        const s = slider({ label: '岸边的洋流', min: -100, max: 100, step: 10, value: 100, ticks: [0], format: (v) => (v > 15 ? '暖流' : v < -15 ? '寒流' : '都没有'), onInput: (v) => { auto = false; p.put(false); put(v / 100); } });
        const to = (v) => () => { auto = false; p.put(false); s.set(v); put(v / 100); }; const p = button('自动演示', () => p.put(!auto, true), { kind: 'primary', icon: 'play' }); p.put = (v, tell) => { if (tell) { auto = v; t = 0; } p.set(v ? '暂停演示' : '自动演示', v ? 'pause' : 'play'); }; p.put(true);
        stage.tick((dt) => { if (!auto) return; t += dt; if (t > 5.5) { t = 0; const v = s.value > 0 ? -100 : 100; s.set(v); put(v / 100); } }); shell.controls(f, s, grid(2, button('换成寒流', to(-100)), button('换成暖流', to(100))), p); put(1);
      },
    },
    {
      title: '寒流经过的海岸，\n荒漠伸到海边', text: '<p>这几处荒漠都在大陆西岸，外海都有寒流。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: -20, lon: -72, fit: 1.3, lon0: -40 }); layer(devCanvas(), 0).fade(.85, 1); devLegend(); note(CREDIT_SST); const f = facts(); let live = [];
        const put = (v, ids, name, la, lo, say) => () => { live.forEach((k) => k()); go(v); const N = named(ids, { w: 2 }), l = stage.label({ text: name, lat: la, lon: lo, cls: 'dot strong', color: '#ffc846' }); live = [() => N.show(false), () => l.remove()]; f.set(['外海', `<i class="c">${N.list[0].c.name}</i>`], ['沿岸', say]); };
        shell.controls(f, picks([
          ['南美洲西岸', put({ lat: -20, lon: -78, fit: 1.3 }, ['peru'], '阿塔卡马沙漠', -23.5, -69, '阿塔卡马沙漠，南北狭长，紧靠海岸')],
          ['非洲西南岸', put({ lat: -22, lon: 8, fit: 1.3 }, ['benguela'], '纳米布沙漠', -23.5, 15.3, '纳米布沙漠，沿海岸延伸')],
          ['非洲西北岸', put({ lat: 24, lon: -16, fit: 1.3 }, ['canary'], '撒哈拉沙漠', 22, -11, '撒哈拉沙漠一直伸到大西洋岸边')],
        ]), h('p.tip', null, '这些地方终年或大部分时间受副热带高气压和信风影响，本来就少雨；寒流使沿岸更加干燥。'));
      },
    },
    {
      title: '北极圈里的\n不冻港', text: '<p>摩尔曼斯克在北纬 69°，深入北极圈。北大西洋暖流的余脉流到这里，港口终年不结冰。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 66, lon: 8, fit: 1.35, lon0: 0 }); places(['太平洋', '大西洋', '印度洋']); layer(sstCanvas(1), 0).fade(.85, 1); sstLegend('1 月海面水温'); note(`海面水温、海冰：NOAA OISST，1991—2020 年 1 月平均<br>${CREDIT_ST}`);
        const cv = paint(document.createElement('canvas'), (i, j) => { if (i >= 100) return null; const c = ice()[i * 720 + j] / 200; return c > .15 ? [246, 250, 255, 110 + 145 * c] : null; }), I = layer(cv, 0); I.fade(1, 1.4); stage.line({ lat: 66.56 }, { color: '#ffffff', width: 3, opacity: .7, dashed: true }); stage.label({ text: '北极圈', lat: 66.56, lon: -8, cls: 'strong' }); named(['nac'], { w: 1.8, grow: 2.6 }); pin('murmansk', '#ffc846'); stage.label({ text: '同纬度的格陵兰岛东岸', lat: 69, lon: -25, cls: 'dot strong left', color: BLUE_D });
        const at = (la, lo) => sst(1).at(la, lo); let on = true; const t = toggle('1 月的海冰（白色）', true, (v) => { on = v; I.fade(on ? 1 : 0, .5); });
        shell.controls(facts(['摩尔曼斯克以北的海面', `<i class="w">1 月水温约 ${round(at(70.5, 33.5))} ℃</i>，没有海冰`], ['同纬度的格陵兰岛东岸', `<i class="c">1 月水温约 ${round(at(69, -22.5))} ℃</i>，被海冰封住`]), t, grid(2, button('从北极上空看', () => go({ lat: 80, lon: 10, fit: 1.1 })), button('回到挪威海', () => go({ lat: 66, lon: 8, fit: 1.35 }))));
      },
    },
  ],
};
