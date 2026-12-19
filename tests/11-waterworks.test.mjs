// 《水利工程》：计算和事实核对
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflow, DAYS, RES, day, year, goodRule, state, split, sand, evaporate, outlet, MEAN_LS, KZ } from '../courseware/11-waterworks/calc.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m} 期望 ${b}±${e}，得到 ${a}`);
const all = Array.from({ length: DAYS }, (_, d) => inflow(d));

test('来水：夏秋多、冬春少；汛期超过警戒线，枯水期低于用水线', () => {
  const m = (a, b) => all.slice(a, b).reduce((s, v) => s + v, 0) / (b - a);
  assert.ok(m(181, 243) > 5 * m(0, 59)); assert.ok(Math.max(...all) > 900); assert.ok(Math.min(...all) < 70);
  const top = all.indexOf(Math.max(...all)); assert.ok(top > 181 && top < 243, '洪峰在 7、8 月');
});
test('没有水库：一年里既有淹的日子，也有缺水的日子', () => { const n = { ok: 0, flood: 0, short: 0 }; all.forEach((q) => n[state(q)]++); assert.ok(n.flood > 60 && n.short > 90, JSON.stringify(n)); });
test('水量守恒：来水 = 放水 + 存水变化', () => { let v = RES.start, i = 0, o = 0; for (let d = 0; d < DAYS; d++) { const r = day(v, all[d], d % 90 < 45 ? 900 : 0); i += all[d]; o += r.out; assert.ok(r.v <= RES.cap + 1e-6 && r.v >= RES.dead - 1e-6 && r.out >= 0); v = r.v; } near(i - o, v - RES.start, 1e-3, '存水变化'); });
test('洪水期蓄水、枯水期放水：全年都在两条线之间，年底的存水不少于年初', () => { const y = year(goodRule); assert.equal(y.n.ok, 365, JSON.stringify(y.n)); assert.ok(y.end >= RES.start * .9, `年底 ${y.end}`); assert.ok(y.store[240] > y.store[135], '汛期存水增加'); assert.ok(y.store[90] < RES.start, '枯水期存水减少');
  const pct = y.store.map((v) => (v - RES.dead) / (RES.cap - RES.dead) * 100), lo = Math.min(...pct); assert.ok(lo >= 10 && lo <= 20, `汛期前最低 ${lo}%`); assert.ok(Math.max(...pct) < 99, '没有蓄满'); assert.ok(all.some((q, d) => d > 120 && d < 200 && q < y.out[d] - 8), '汛期前有一段在腾库容'); });
test('方向反了或者不调闸门都不行', () => {
  const wrong = year((d) => (d >= 135 && d < 275 ? 100 : 480)).n; assert.ok(wrong.ok < 200, JSON.stringify(wrong));
  for (const q of [0, 160, 200, 250, 300, 350, 400, 480, 900]) assert.ok(year(() => q).n.ok < 345, `一直放 ${q}`);
});
test('都江堰：与《都江堰志》表 2-1 一致', () => {
  for (const [q, inner, mouth, weir, pct] of [[1000, 550, 420, 130, 23.6], [2000, 1020, 520, 500, 49], [4000, 1800, 640, 1160, 64.4], [5000, 2300, 660, 1640, 71.3], [6000, 2460, 680, 1780, 72.4], [7000, 2800, 700, 2100, 75]]) {
    const s = split(q); near(s.inner, inner, .5, '内江'); near(s.mouth, mouth, .5, '宝瓶口'); near(s.weir, weir, .5, '飞沙堰'); near(s.weir / s.inner * 100, pct, .1, '百分比');
  }
});
test('枯水期内江约六成，大洪水时约四成；水小的时候飞沙堰不过水', () => { near(split(300).inner / 300, .575, .01, '枯水'); near(split(7000).inner / 7000, .4, .005, '洪水'); near(split(400).weir, 0, 1e-9, '飞沙堰'); for (let q = 300; q <= 7000; q += 50) { const s = split(q); near(s.outer + s.weir + s.mouth, q, 1e-6, '守恒'); assert.ok(s.weir >= -1e-9); } });
test('来水涨到 7 倍，宝瓶口进水不到 2 倍', () => assert.ok(split(7000).mouth / split(1000).mouth < 1.7));
test('飞沙堰修低了春灌水不够，修高了洪水进平原太多', () => { assert.ok(split(600, 1).mouth < 200); assert.ok(split(600).mouth >= 329); assert.ok(split(6000, 4).mouth > 1300); const a = split(6000, 1).mouth; assert.ok(a > 330 && a < 680, `1 米、洪水 ${a}`); });
test('沙石：进宝瓶口的约占 8%（志书）', () => { const s = sand(2000); near(s.outer + s.weir + s.mouth, 100, 1e-9, '合计'); near(s.mouth, 8, 2, '宝瓶口'); });

test('坎儿井：平均每条每秒二十多升', () => { near(MEAN_LS, 21.4, .2, '流量'); });
test('明渠蒸发：渠越长、水越少，损失的比例越大', () => { near(evaporate(5, 5).lost, 18000, 1, '5 千米一年'); near(evaporate(5, 5).share, .114, .002, '5 升/秒'); near(evaporate(5, 20).share, .0285, .001, '20 升/秒'); assert.ok(evaporate(25, 5).share > .55); assert.ok(evaporate(25, 1).share <= 1); });
test('暗渠坡度：比地面缓才能露出地面', () => { near(outlet(.0025), 4000, 1, '4 千米'); assert.equal(outlet(KZ.ground), Infinity); assert.ok(outlet(.021) < KZ.longest && outlet(.0215) > KZ.longest, '每千米降 21 米以内才显示长度'); assert.ok(outlet(.008) > outlet(.001)); });
test('飞沙堰的画面：文字说翻过去时整个堰面都有水，越来越厚；说没翻时堰顶是干的', async () => {
  const { weirDepth } = await import('../courseware/11-waterworks/dujiangyan.js'); let last = 0, wet = 0, dry = 0;
  for (let q = 300; q <= 7000; q += 50) { const d = weirDepth(q); assert.ok(d.n > 500); if (split(q).weir < 1) { dry++; assert.ok(d.top < -1, `来水 ${q} 堰顶应该是干的，水深 ${d.top}`); } else { wet++; assert.ok(d.min >= .9, `来水 ${q} 堰面最浅 ${d.min}`); assert.ok(d.min > last, `来水 ${q} 水层没有变厚`); last = d.min; } }
  assert.equal(dry, 6); assert.equal(wet, 129);
});
