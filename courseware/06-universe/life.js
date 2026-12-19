// 把地球挪近、挪远、变大、变小，会怎样。只给定性结果，不依赖 three，tests/06-universe.test.mjs 会检查。
// d：离太阳的距离，s：地球的直径，都以现在为 1。分界线是示意值：远近参照金星（0.72）和火星（1.52）的位置，
// 大小参照 NASA 的说法：直径小于地球 0.8 倍的行星留不住大气，大于 2 倍会裹上很厚的大气。
export const D = { min: .5, max: 1.8, venus: .72, mars: 1.52, near: .9, far: 1.15 }, SZ = { min: .25, max: 2.6, moon: .27, mars: .53, small: .8, big: 2 };
const C = (v) => Math.min(1, Math.max(0, v));
export function life(d, s) {
  const hot = d < D.near, cold = d > D.far, bare = s < SZ.small, thick = s > SZ.big;
  return {
    hot, cold, bare, thick, ok: !hot && !cold && !bare && !thick,
    temp: thick ? ['不再适宜', 0] : bare ? ['冷热变化很大', 0] : hot ? ['太热', 0] : cold ? ['太冷', 0] : ['不冷不热', 1],
    water: bare ? ['留不住', 0] : thick ? ['压在厚厚的大气下', 0] : hot ? ['变成水汽，被蒸干', 0] : cold ? ['冻成冰', 0] : ['有液态的水', 1],
    air: bare ? ['太小，留不住', 0] : thick ? ['太厚，太重', 0] : ['厚薄合适', 1],
    // 画面用的量，0–1
    dry: bare ? 1 : hot ? C((D.near - d) / .16 + .25) : 0, ice: !bare && cold ? C((d - D.far) / .3 + .25) : 0,
    heat: hot ? C((D.near - d) / .3) : 0, airAmt: bare ? C((s - .3) / (SZ.small - .3)) * .25 : 1, haze: thick ? C((s - SZ.big) / .35 + .35) : 0,
  };
}
export const whereD = (d) => (Math.abs(d - 1) < .03 ? '现在的位置' : d < .6 ? '近得多' : d < 1 ? '近一些' : d > 1.4 ? '远得多' : '远一些');
export const whereS = (s) => (Math.abs(s - 1) < .04 ? '现在的大小' : s < .5 ? '小得多' : s < 1 ? '小一些' : s > 1.9 ? '大得多' : '大一些');
