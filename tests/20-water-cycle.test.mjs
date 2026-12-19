// 《水循环》：计算和方向核对
import test from 'node:test';
import assert from 'node:assert/strict';
import { share, flood, pond, SPONGE, STORM, DAM, river, KIND, peak, month, ratio, sum, exchange, pass, SUMMER, DRAIN, springFlood, fall, grade, LIGHT } from '../courseware/20-water-cycle/calc.js';
import { buildLand, table, LAND, RIVERS } from '../courseware/20-water-cycle/land.js';
const mon = (a) => month(peak(a)) + 1, mean = (a, m0, m1) => { const v = a.filter((_, d) => month(d) + 1 >= m0 && month(d) + 1 <= m1); return sum(v) / v.length; };

test('降水的去向：四档与资料一致，合计 100%', () => {
  for (const [h, r, s, a] of [[0, 10, 50, 40], [.15, 20, 42, 38], [.425, 30, 35, 35], [.875, 55, 15, 30]]) assert.deepEqual(share(h), { runoff: r, soak: s, air: a });
  for (let h = 0; h <= 1; h += .05) { const s = share(h); assert.ok(Math.abs(s.runoff + s.soak + s.air - 100) < 1e-9); }
});
test('硬化越多：洪峰越高、来得越早，平时的水越少', () => { let p = flood({ hard: 0 }); for (const h of [.2, .4, .6, .85]) { const q = flood({ hard: h }); assert.ok(q.top > p.top && q.when <= p.when && q.base < p.base, `${h}`); p = q; } });
test('城市化后的洪峰是原来的 2—8 倍（美国地质调查局的观测范围）', () => { const k = flood({ hard: .85 }).top / flood({ hard: 0 }).top; assert.ok(k > 2 && k < 8, k); });
test('植被越多，洪峰越低、越晚，平时的水越多', () => { const a = flood({ veg: 0 }), b = flood({ veg: 1 }); assert.ok(b.top < a.top && b.when >= a.when && b.base > a.base); });
test('水库：削减洪峰，水量守恒', () => { for (const hard of [0, .3, .6]) { const a = flood({ hard }), b = flood({ hard, dam: true }), dt = STORM.dt; assert.ok(b.top < a.top); assert.ok(Math.abs(sum(a.q) * dt - sum(b.q) * dt - b.store[b.store.length - 1] * DAM.cap) < 1e-6); assert.ok(Math.min(...b.store) >= -1e-9 && Math.max(...b.store) <= 1 + 1e-9); } });
test('积水：没有设施时积水，设施越多积水越浅；雨太大时全用上也挡不住', () => { const max = (c, r) => Math.max(...pond({ cut: c, rain: r })), all = 1 - SPONGE.reduce((k, s) => k * (1 - s.cut), 1); assert.ok(max(0, 1) > 20); assert.ok(max(all, 1) < max(SPONGE[0].cut, 1)); assert.ok(max(all, 2.2) > 10); assert.equal(Math.max(...pond({ hard: 0 })), 0); assert.ok(DRAIN > 0); });

test('雨水补给：和降水同步，夏季最多', () => { const r = river(KIND.rain); assert.ok([7, 8].includes(mon(r.total)), mon(r.total)); });
test('积雪融水：春季融雪成春汛，夏季降水成更大的夏汛，中间落下去', () => { const r = river(KIND.snow), t = r.total, s = peak(t.slice(0, 150)), low = Math.min(...t.slice(s, 200)), top = peak(t); assert.ok([4, 5].includes(month(s) + 1)); assert.ok([7, 8].includes(month(top) + 1)); assert.ok(t[top] > 1.3 * t[s] && low < .7 * t[s]); assert.ok(r.snow[s] > r.rain[s] && r.rain[top] > 10 * r.snow[top]); assert.ok(mean(r.snow, 7, 8) < .02 * Math.max(...r.snow)); });
test('春汛的说明从涨水一直显示到峰顶过后，换句时积雪已经融完', () => { const r = river(KIND.snow), w = springFlood(r); assert.ok(r.T[w.from] >= 0 && w.from < w.top && w.to - w.top >= 8 && w.to < 151, JSON.stringify(w)); assert.ok(r.pack[w.to] < .5); assert.ok(r.total[w.to] < .8 * r.total[w.top]); });
test('雨的等级跟着雨量走（12 小时雨量，GB/T 28592—2012）', () => { assert.equal(fall(1), 110); assert.equal(fall(2.2), 242); for (let k = 10; k <= 22; k++) assert.equal(grade(fall(k / 10)), fall(k / 10) >= 140 ? '特大暴雨' : '大暴雨'); });
test('海绵城市一步的雨：60 到 132 毫米，没有特大暴雨；调低以后各档积水的深浅不变', () => { for (let k = 10; k <= 22; k++) { const r = k / 10, mm = fall(r * LIGHT); assert.equal(mm, k * 6); assert.equal(grade(mm), mm >= 70 ? '大暴雨' : '暴雨'); for (const cut of [0, .3, .57]) { const a = Math.max(...pond({ cut, rain: r })), b = Math.max(...pond({ cut, rain: r * LIGHT, drain: DRAIN * LIGHT })); assert.ok(Math.abs(b / LIGHT - a) < 1e-9); } } });
test('冰川融水：夏季最多，冬季几乎断流', () => { const r = river(KIND.ice); assert.ok([7, 8].includes(mon(r.total)), mon(r.total)); assert.ok(mean(r.total, 1, 2) < .05 * Math.max(...r.total)); assert.ok(sum(r.ice) > .6 * sum(r.total)); });
test('地下水：全年变化最小；经过湖泊调节后变化变小、洪峰推迟', () => { const R = Object.fromEntries(Object.keys(KIND).map((k) => [k, river(KIND[k]).total])); for (const k of ['rain', 'snow', 'ice', 'lake']) assert.ok(ratio(R.ground) < ratio(R[k]), k); assert.ok(ratio(R.ground) < 1.6, ratio(R.ground)); assert.ok(ratio(R.lake) < ratio(R.rain) * .6 && peak(R.lake) > peak(R.rain)); });
test('水量平衡：一年流走的水等于来水（经过多年稳定后）', () => { const c = { ...KIND.rain, P: SUMMER }, r = river(c); let y = 0; for (let d = 0; d < 365; d++) { const t = r.T[d]; y += SUMMER[month(d)] / 30.4 * Math.min(.75, Math.max(.3, .75 - .012 * Math.max(0, t))); } assert.ok(Math.abs(sum(r.total) - y) / y < .05, `${sum(r.total)} ${y}`); });
test('气温升高：冰川融水增加；积雪融化提前', () => { const a = river(KIND.ice), b = river({ ...KIND.ice, mean: KIND.ice.mean + 3 }); assert.ok(sum(b.ice) > sum(a.ice)); const c = river(KIND.snow), d = river({ ...KIND.snow, mean: KIND.snow.mean + 4 }); assert.ok(peak(d.snow) < peak(c.snow)); });

test('补给方向：洪水期河水流向地下和湖泊，枯水期相反', () => { assert.deepEqual(exchange(1), { ground: 1, lake: 1 }); assert.deepEqual(exchange(-1), { ground: -1, lake: -1 }); assert.deepEqual(exchange(0), { ground: 0, lake: 0 }); });
test('湖泊：越大，洪峰削减越多、推迟越久；没有湖泊时不变', () => { const z = pass(0); assert.deepEqual(z.inn, z.out); let p = { cut: 0, late: 0 }; for (const s of [.2, .5, 1]) { const q = pass(s); assert.ok(q.cut > p.cut && q.late > p.late); p = q; } });

test('地形：河流一路向下流到海里；剖面上地下水面在地面以下，向海洋倾斜', () => {
  const L = buildLand(); L.lines.forEach((l) => { for (let i = 1; i < l.pts.length; i++) assert.ok(l.pts[i].y <= l.pts[i - 1].y + 2e-3); }); assert.equal(RIVERS[0].to, 1); assert.ok(L.lines[0].pts[0].y > .2 && L.lines[0].pts.slice(-1)[0].y <= 0);
  for (let x = -LAND.x; x < .55; x += .02) assert.ok(table(x) < L.h(x, LAND.z), `${x.toFixed(2)}`); for (let x = -.6; x < .6; x += .05) assert.ok(table(x) >= table(x + .05));
});
