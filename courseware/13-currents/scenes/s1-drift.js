import { h, button, toggle, slider, segmented, grid, readout } from '../../../shared/shell/ui.js';
import { ctx, O, byId, sea, sst, dev, flow, warmCold, globeAt, places, note, CREDIT, CREDIT_SST, drifters, withWind, span, clock, sstCanvas, devCanvas, layer, sstLegend, devLegend, named, facts, picks, playButton, go as fly, round, unfold } from '../common.js';

const START = [9, -178], ROUND = 1950; // 太平洋中间；约 5 年绕一圈
const LEGS = [['在信风带，向西漂', '北赤道暖流', 'w'], ['到了大洋西岸，转向北', '日本暖流', 'w'], ['在西风带，向东漂', '北太平洋暖流', 'w'], ['到了大洋东岸，转向南', '加利福尼亚寒流', 'c']]; // 走到哪一段，由瓶子的位置决定（ocean.js 的 legOf）
/** 等温线：在一小块海上从真实水温算出来。网格对准水温数据的格点（.25、.75 度），缺一个角的格子不画，线不会伸到陆地上 */
function isotherms(b, levels) {
  const g = sst(0), list = []; b = { la0: b.la0 + .25, la1: b.la1 + .25, lo0: b.lo0 + .25, lo1: b.lo1 + .25 }; for (const v of levels) for (const p of O.contour((a, c) => g.at(a, c), v, { ...b, step: .5 })) if (p.length > 14) list.push({ v, p });
  return { list, lines: ctx.stage.lines(list.map((e) => e.p), { color: '#ffffff', width: 4, r: 1.008, order: 4 }) };
}

export default {
  title: '洋流是怎样流的', card: '洋流是<br>怎样流的', question: '一只漂流瓶跟着海水，用五年绕北太平洋走一圈', flat: true, onFlat: unfold,
  steps: [
    {
      title: '漂流瓶绕大洋一圈', text: '<p>瓶子没有帆，也没有桨。带着它走的是<b>洋流</b>。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 22, lon: -176 }); places(['太平洋']); note(`${CREDIT}<br>按平均流速推算，加入了涡旋的随机扰动`); flow({ opacity: .55, width: 4.5 });
        const r = clock('瓶子已经漂了', '0 个月'), f = facts(), D = drifters({ rate: 75, jitter: .4, onTime(d) { r.set(span(d)); tell(d); if (d >= ROUND && D.playing) { D.playing = false; p.put(false); } } }); let at = -1;
        const tell = (d) => { const e = D && D.list[0], i = d && e ? O.legOf(Math.max(0, at), e.la, e.lo) : 0; if (i === at) return; at = i; f.set(['现在', LEGS[i][0]], ['跟着哪支洋流', `<i class="${LEGS[i][2]}">${LEGS[i][1]}</i>`]); };
        const start = () => { D.clear(); D.drop(...START, { seed: 396 }); D.playing = true; }, p = playButton(true, (v) => { if (v && D.days >= ROUND) start(); else D.playing = v; });
        shell.controls(f, slider({ label: '快慢', min: 15, max: 150, step: 15, value: 75, format: (v) => `1 秒漂 ${v} 天`, onInput: (v) => { D.rate = v; } }), grid(2, p, button('从头再放', () => { start(); p.put(true); }, { icon: 'reset' }))); start();
      },
    },
    {
      title: '海水有固定的路线', text: '<p>白线沿着真实的海流移动，线越长，流得越快。转动地球，大洋西岸和赤道附近流得最快。</p><p>海洋中的海水，常年比较稳定地沿着一定方向作大规模的流动，叫作<b>洋流</b>。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 30, lon: -64 }); places(); note(CREDIT); flow({ count: 4200 });
        const r = readout('点一下海面，看流速', '—', { unit: '' }); const tag = stage.label({ text: '', lat: 0, lon: 0, cls: 'tag up', color: '#ffc846', textColor: '#231a02', shown: false });
        const put = (p) => { const q = p && O && ctx.sea().at(p.lat, p.lon); if (!q) { r.set('—', p ? '这里没有数据' : '点一下海面，看流速'); tag.show(false); return; } const v = Math.hypot(...q), d = O.dirOf(...q); r.set(`${(v * 86.4).toFixed(v * 86.4 < 10 ? 1 : 0)}`, `向${d}流，每天约多少千米`); tag.lat = p.lat; tag.lon = p.lon; tag.set(`向${d}，每天约 ${(v * 86.4).toFixed(0)} 千米`); tag.show(true); };
        stage.onTap(put); const go = (lat, lon) => () => { fly({ lat, lon }); };
        shell.controls(r, grid(2, button('大西洋西岸', go(32, -66)), button('太平洋西岸', go(30, 144)), button('赤道附近', go(3, -135)), button('南极大陆外围', go(-58, 60))));
      },
    },
    {
      title: '自己放漂流瓶', text: '<p>点一下海面就放下一只，最多 6 只。</p><p>同一个地方放下的两只，也会越漂越散，因为海里到处有涡旋。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 18, lon: -150 }); places(); note(`${CREDIT}<br>按平均流速推算，加入了涡旋的随机扰动`); flow({ opacity: .5, width: 4.5 });
        const r = readout('漂流时间', '0 个月'), D = drifters({ rate: 45, jitter: .3, limit: 6, onTime: (d) => r.set(span(d)) });
        stage.onTap((p) => { if (p && ctx.sea().at(p.lat, p.lon)) D.drop(p.lat, p.lon); });
        const play = toggle('暂停', false, (v) => { D.playing = !v; play.set(v ? '继续' : '暂停', v ? 'play' : 'pause'); }, { icon: 'pause' });
        shell.controls(r, slider({ label: '快慢', min: 15, max: 120, step: 15, value: 45, format: (v) => `1 秒漂 ${v} 天`, onInput: (v) => { D.rate = v; } }), grid(2, play, button('全部收回', () => D.clear())));
        D.drop(12, -140); D.drop(-8, -110);
      },
    },
    {
      title: '小黄鸭漂到了\n阿拉斯加', text: '<p>1992 年 1 月，一艘货船在北纬 45° 附近遇到风浪，2.8 万多只塑料玩具掉进太平洋。当年下半年，阿拉斯加的海滩上开始有人捡到它们。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 47, lon: -172, fit: 1.15 }); places(['太平洋']); stage.label({ text: '太平洋', lat: 28, lon: -165, cls: 'sea', place: true }); note(`${CREDIT}；风：NOAA 再分析<br>按平均流速推算，风的推动取风速的 2%`); let windy = true;
        flow({ opacity: .45, width: 4.5, box: { lat: 48, lon: -165, dlat: 18, dlon: 40 } }); stage.label({ text: '落水的地方', lat: 41, lon: 178.1, cls: 'strong', color: '#ffc846' }); stage.label({ text: '阿拉斯加', lat: 64, lon: -152, cls: 'region', edge: .2 });
        const r = clock('小黄鸭已经漂了', '0 个月'), D = drifters({ rate: 24, jitter: .3, limit: 9, field: (d) => (windy ? withWind(d) : sea()), onTime(d) { r.set(span(d)); if (d >= 300 && D.playing) { D.playing = false; p.put(false); } } });
        const start = () => { D.clear(); for (let i = 0; i < 7; i++) D.drop(44.7 + (i % 3 - 1) * .9, 178.1 + (i - 3) * .9, { duck: true, seed: (i + 1) * 7 + 3 }); D.playing = true; p.put(true); }, p = playButton(true, (v) => { if (v && D.days >= 300) start(); else D.playing = v; });
        const tip = h('p.tip'), say = () => { tip.textContent = windy ? '玩具高出水面，西风也推着它走，十个月就到了北美洲岸边。科学家用捡到的时间和地点检验洋流的快慢。' : '只靠海流，十个月还在太平洋中间。'; };
        shell.controls(tip, segmented([[1, '海流和风一起推'], [0, '只有海流']], 1, (v) => { windy = !!v; say(); start(); }), grid(2, p, button('从头再放', start, { icon: 'reset' }))); say(); start();
      },
    },
    {
      title: '暖流和寒流：\n和流经的海区比', text: '<p>从水温高的海区流向水温低的海区，是<span class="w">暖流</span>；从水温低的海区流向水温高的海区，是<span class="c">寒流</span>。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 38, lon: 150, fit: 1.5 }, { uDim: .9 }); places(['太平洋', '大西洋']); note(`${CREDIT}<br>${CREDIT_SST}`); layer(sstCanvas(), 0).fade(.88, 1); sstLegend(); flow({ width: 5, count: 5200, opacity: .8 }); let N = null; const f = facts(), tag = stage.label({ text: '', lat: 0, lon: 0, cls: 'tag up', shown: false });
        const put = (v, ids, say) => () => { if (N) N.show(false); fly(v); N = named(ids, { w: 2 }); f.set(...say); tag.show(false); };
        stage.onTap((p) => { const t = p ? sst(0).at(p.lat, p.lon) : NaN; if (t !== t) { tag.show(false); return; } const d = t - dev().mean(p.lat); tag.lat = p.lat; tag.lon = p.lon; tag.set(`${round(t)} ℃，比同纬度平均${Math.abs(d) < .5 ? '水温差不多' : `${d > 0 ? '高' : '低'} ${round(Math.abs(d))} ℃`}`); tag.show(true); });
        shell.controls(f, picks([
          ['日本附近', put({ lat: 38, lon: 150, fit: 1.5 }, ['kuroshio', 'oyashio'], [['南边来的', '<i class="w">日本暖流</i>，流向较冷的海区'], ['北边来的', '<i class="c">千岛寒流</i>，流向较暖的海区']])],
          ['北大西洋', put({ lat: 50, lon: -32, fit: 1.4 }, ['nac', 'labrador'], [['南边来的', '<i class="w">北大西洋暖流</i>，到挪威外海只有 8 ℃ 左右，仍是暖流'], ['北边来的', '<i class="c">拉布拉多寒流</i>']])],
          ['南美洲两岸', put({ lat: -26, lon: -62, fit: 1.3 }, ['brazil', 'peru'], [['东岸', '<i class="w">巴西暖流</i>，从低纬度来'], ['西岸', '<i class="c">秘鲁寒流</i>，从高纬度来；水温约 20 ℃，仍是寒流']])],
          ['非洲两岸', put({ lat: -28, lon: 20, fit: 1.3 }, ['agulhas', 'benguela'], [['东岸', '<i class="w">厄加勒斯暖流</i>，从低纬度来'], ['西岸', '<i class="c">本格拉寒流</i>，从高纬度来']])],
        ]), h('p.tip', null, '点一下海面，看那里的水温。'));
      },
    },
    {
      title: '哪里的海水\n比同纬度暖，\n哪里比同纬度冷', text: '<p>把每一处的水温和同纬度的平均水温相比：<span class="w">红色</span>偏暖，<span class="c">蓝色</span>偏冷。</p><p>大陆沿岸的暖流、寒流在图上最明显；赤道附近和西风带里的洋流，课本按它从哪里流向哪里来定寒暖，在这张图上不一定是红色。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 12, lon: -110 }); places(); note(`${CREDIT}<br>${CREDIT_SST}`); let L = null; const f = flow({ color: warmCold, count: 4200, width: 6 }), lg = devLegend(), lt = sstLegend(); lg.style.display = lt.style.display = 'none';
        const put = (k) => { if (L) { L.fade(0, .5); const x = L; stage.tween(null, .6, () => {}, { done: () => x.remove() }); L = null; } if (k === 'd') L = layer(devCanvas(), 0); if (k === 't') L = layer(sstCanvas(), 0); if (L) L.fade(.82, .7); lg.style.display = k === 'd' ? '' : 'none'; lt.style.display = k === 't' ? '' : 'none'; };
        const at = (lat, lon) => () => fly({ lat, lon });
        shell.controls(segmented([['', '只看海流'], ['t', '水温'], ['d', '冷暖偏差']], 'd', put), grid(2, button('太平洋西侧', at(15, 150)), button('太平洋东侧', at(5, -105)), button('大西洋', at(20, -38)), button('印度洋', at(-18, 75)))); put('d');
      },
    },
    {
      title: '等温线凸向哪边，\n海水就流向哪边', text: '<p>白线连着水温相同的地方。洋流把等温线推弯了：凸向高纬度的是暖流，凸向低纬度的是寒流。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: -22, lon: -90, fit: 1.35, lon0: -40 }, { uDim: .9 }); places(['太平洋', '大西洋']); layer(sstCanvas(), .8); sstLegend(); note(CREDIT_SST); let live = [], N = null, on = true; const f = facts();
        const put = (v, b, lv, ids, say) => () => { // 换一处海岸：移动视角，画出等温线并标上度数
          live.forEach((k) => k()); live = []; fly(v); const done = new Set(), l = isotherms(b, lv); l.lines.grow(1.6); live.push(() => l.lines.remove());
          const open = (la, lo) => [[0, 3.5], [0, -3.5], [1.6, 0], [-1.6, 0], [1.6, 3], [-1.6, 3], [1.6, -3], [-1.6, -3]].every(([a, c]) => { const x = sst(0).at(la + a, lo + c); return x === x; }); // 四周都是海，数字才不会压到陆地
          const used = [], cur = byId(ids[0]).path, gap = (q, P) => Math.min(99, ...P.map((c) => Math.hypot(c[0] - q[0], (c[1] - q[1]) * Math.cos(q[0] * O.D2R))));
          for (const e of l.list.sort((p, q) => q.p.length - p.p.length)) { // 度数写在离洋流和别的度数都远的地方
            if (done.has(e.v) || e.p.length < 24) continue; let q = null, m = -1; for (let n = 1; n < 24; n++) { const c = e.p[Math.floor(e.p.length * n / 24)]; if (!open(...c)) continue; const d = Math.min(gap(c, used) * .8, gap(c, cur)); if (d > m) { m = d; q = c; } } if (!q) continue; done.add(e.v); used.push(q); const t = stage.label({ text: `${e.v} ℃`, lat: q[0], lon: q[1], cls: 'iso' }); live.push(() => t.remove()); }
          const n = N = named(ids, { w: 2, grow: 2, at: { nac: [45.5, -17], brazil: [-19, -27] } }); n.show(on); live.push(() => n.show(false)); f.set(...say);
        };
        const t = toggle('显示洋流', true, (v) => { on = v; N.show(v); });
        shell.controls(f, picks([
          ['南美洲西岸', put({ lat: -22, lon: -90, fit: 1.35 }, { la0: -44, la1: -2, lo0: -118, lo1: -69 }, [14, 17, 20, 23], ['peru'], [['等温线', '凸向赤道，也就是凸向低纬度'], ['沿岸流过的', '<i class="c">秘鲁寒流</i>，从南向北流']])],
          ['北大西洋东部', put({ lat: 56, lon: -18, fit: 1.35 }, { la0: 42, la1: 72, lo0: -50, lo1: 12 }, [6, 8, 10, 12], ['nac'], [['等温线', '凸向北方，也就是凸向高纬度'], ['这里流过的', '<i class="w">北大西洋暖流</i>，向东北流']])],
          ['非洲西南岸', put({ lat: -22, lon: 0, fit: 1.35 }, { la0: -40, la1: -5, lo0: -30, lo1: 18 }, [17, 19, 21, 23], ['benguela'], [['等温线', '凸向赤道，也就是凸向低纬度'], ['沿岸流过的', '<i class="c">本格拉寒流</i>，从南向北流']])],
          ['南美洲东岸', put({ lat: -30, lon: -42, fit: 1.35 }, { la0: -46, la1: -14, lo0: -62, lo1: -20 }, [14, 17, 20, 23], ['brazil'], [['等温线', '凸向南方，也就是凸向高纬度'], ['沿岸流过的', '<i class="w">巴西暖流</i>，从北向南流']])],
        ]), t);
      },
    },
  ],
};
