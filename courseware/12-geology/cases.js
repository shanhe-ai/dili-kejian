// 各场景用到的地质历史和例子剖面。不依赖界面，tests/12-geology.test.mjs 逐幅核对说明。
import { History, deposit, fold, tilt, fault, erode, dike, pluton, idle, BOX } from './model.js';
import { Valley, stable, uplift } from './valley.js';

const Z = BOX.z + .01;

// ---------- 场景 2 褶皱 ----------
export const F_TOPS = [-.46, -.36, -.26, -.16, -.06, .05, .17], K = .16, UP = -.46, DOWN = .42;
const F_ROCK = [1, 2, 3, 4, 0, 3, 1]; // 背斜、向斜轴部的位置
const F_layers = () => F_TOPS.map((top, i) => ({ top, rock: F_ROCK[i] })), L = (DOWN - UP) * 2;
const bend = (o) => fold({ k: K, a: .215, c: UP / (1 - K), l: L / (1 - K), u: .02, ...o }, 5);
export const plain = () => new History({ layers: F_layers(), events: [deposit(0, 6, 4), idle('海退', 1.4), bend()] });
export const flatCut = () => new History({ layers: F_layers(), events: [deposit(0, 6, 3.4), idle('海退', 1.4), bend(), erode({ b: -.05, r: .022 }, 5)] });
/** 背斜成谷、向斜成山：背斜顶部裂开，先被侵蚀 */
export const inverted = () => new History({ layers: F_layers(), events: [deposit(0, 6, 3), idle('海退', 1.3), bend({ u: .1 }), idle('顶部开裂', 2.4), erode({ b: -.02, a: -.22, c: UP, l: L, r: .035, morph: true }, 6)] });
/** 例子剖面。FOLDS 里 x 是构造中间的位置，up 表示背斜 */
const cut = (f, e, n = 0) => new History({ layers: F_layers(), events: [deposit(0, 6, 2), idle('海退', 1), fold({ k: K, u: .04, ...f }, 4), erode(e, 4)] });
const at = (c, l) => ({ c: c / (1 - K), l: l / (1 - K) });
export const FOLDS = [
  { H: () => cut({ a: .22, ...at(0, 1.9) }, { b: -.06, r: .02 }), x: 0, up: true, why: '中间老、两翼新，是背斜。' },
  { H: () => cut({ a: -.22, ...at(0, 1.9) }, { b: -.06, r: .02 }), x: 0, up: false, why: '中间新、两翼老，是向斜。' },
  { H: () => cut({ a: .21, ...at(-.1, 1.8), u: .1 }, { b: 0, a: -.2, c: -.1, l: 1.8, r: .03, morph: true }), x: -.1, up: true, why: '地面是谷，但中间老、两翼新，是背斜。这是背斜成谷。' },
  { H: () => cut({ a: -.21, ...at(.1, 1.8), u: .16 }, { b: -.04, a: .2, c: .1, l: 1.8, r: .03, morph: true }), x: .1, up: false, why: '地面是山，但中间新、两翼老，是向斜。这是向斜成山。' },
  { H: () => cut({ a: .2, ...at(.35, 1.5), g: .08 }, { b: -.04, a: .07, c: -.5, l: 1.3, r: .03 }), x: .35, up: true, why: '岩层向上拱，中间老、两翼新，是背斜。' },
  { H: () => cut({ a: .2, ...at(.5, 1.6), g: -.06 }, { b: -.05, a: -.06, c: .5, l: 1.5, r: .03 }), x: -.3, up: false, why: '中间新、两翼老，是向斜。' },
];


// ---------- 场景 3 断层 ----------
const B_TOPS = [-.45, -.34, -.24, -.12, -.01, .11], B_ROCK = [3, 1, 2, 3, 4, 1];
export const M = .42;
const B_layers = () => B_TOPS.map((top, i) => ({ top, rock: B_ROCK[i] })), base = () => [deposit(0, 5, 3), idle('海退', 1.4)];
export const single = (dv = -.24) => new History({ layers: B_layers(), events: [...base(), fault({ px: .05, m: -M, dv, side: 1, sl: .10 }, 4)] });
/** 地堑：中间一块下降。地垒：中间一块上升（两侧下降，再整体抬高一点） */
export const graben = (d = .24) => new History({ layers: B_layers(), events: [...base(), fault({ px: -.46, m: -M, dv: -d, side: 1, sl: .06 }, 4), { ...fault({ px: .40, m: M, dv: d, side: 1, sl: -.05 }, 4), with: true }] });
export const horst = (d = .24) => new History({ layers: B_layers(), events: [...base(), fault({ px: -.36, m: M, dv: -d, side: -1, sl: .06 }, 4), { ...fault({ px: .36, m: -M, dv: -d, side: 1, sl: -.05 }, 4), with: true }, { ...fold({ u: d * .6 }, 4), with: true }] });
export const FAULTS = [
  { H: () => graben(.2), o: 1, t: '中间一块相对下降，两侧都是断层，是地堑。' },
  { H: () => horst(.2), o: 0, t: '中间一块相对上升，两侧都是断层，是地垒。' },
  { H: () => new History({ layers: B_layers(), events: [...base(), fold({ k: .14, a: -.2, c: 0, l: 2.1, u: .06 }, 4)] }), o: 3, t: '岩层弯曲，没有断开，中间向下弯，是向斜。' },
  { H: () => new History({ layers: B_layers(), events: [...base(), fold({ k: .14, a: .2, c: 0, l: 2.1, u: .02 }, 4)] }), o: 2, t: '岩层弯曲，没有断开，中间向上拱，是背斜。' },
  { H: () => new History({ layers: B_layers(), events: [...horst(.22).events.map(({ t0, t1, s, ...e }) => e), erode({ b: .0, r: .025 }, 3)] }), o: 0, t: '地面虽然削平了，中间一块的岩层还是比两侧同一层高，是地垒。' },
];


// ---------- 场景 4 判断先后 ----------
export const LOW = [[-.46, 1], [-.34, 2], [-.22, 3], [-.10, 4]], mk = (a) => a.map(([top, rock]) => ({ top, rock })), named = (e, o) => ({ ...e, ...o });
export const FULL = [...LOW, [.03, 1], [.15, 3]];
/**
 * 判断先后的五幅剖面。每件事：card 卡片上的名字；why 判断先后的依据。
 * tests/12-geology.test.mjs 逐幅核对：每两件相邻的事，先后都能从剖面上看出来。
 */
export const CASES = [
  {
    H: () => new History({ layers: mk(FULL), events: [
      named(deposit(0, 5, 3), { card: '岩层沉积', why: '岩层被岩脉切穿，所以岩层最先形成。' }),
      named(dike({ px: .12, m: .16, w: .05, top: .06 }, 3), { card: '岩脉 A 侵入', why: '岩脉切穿了所有岩层，比岩层新。' }),
      named(erode({ b: -.03, r: .028 }, 3), { card: '地面被侵蚀', why: '岩脉在地下冷却形成，现在却露出来，说明上面的岩石后来被侵蚀掉了。' })] }),
    tags: [['岩脉 A', (H) => [.12 + .16 * -.3, -.3, Z], (H) => H.events[1].s > .7, '#7fd6cf']],
  },
  {
    H: () => new History({ layers: mk([...LOW, [-.05, 1], [.11, 2], [.29, 3]]), events: [
      named(deposit(0, 3, 3), { card: '下部岩层沉积', why: '下部岩层被弄弯了。先有岩层，才能弯曲，所以它们最先沉积。' }),
      named(fold({ k: .1, a: .17, c: -.2, l: 1.9, u: .06 }, 4), { name: '褶皱', card: '褶皱', why: '下部岩层弯曲了，褶皱在它们沉积之后。' }),
      named(erode({ b: -.24, r: .03 }, 3), { card: '侵蚀', why: '弯曲的岩层被削平，侵蚀在褶皱之后。' }),
      named(deposit(4, 6, 3, { from: -.30 }), { card: '上部岩层沉积', why: '上部岩层盖在侵蚀面上，没有弯曲，最新。' })], tail: 1.4 }),
    tags: [['侵蚀面', (H) => [.62, H.E(H.events[2], .62, BOX.z), Z], (H) => H.events[3].s > .3, '#7fc08a']],
  },
  {
    H: () => new History({ layers: mk(FULL), events: [
      named(deposit(0, 5, 3), { card: '岩层沉积', why: '岩层被断层错开，所以岩层最先形成。' }),
      named(fault({ px: -.19, m: -.4, dv: -.14, side: 1 }, 3), { card: '断层 F', why: '断层错开了所有岩层，比岩层新。' }),
      named(dike({ px: .22, m: .75, w: .045, top: -.08 }, 3), { card: '岩脉 A 侵入', why: '岩脉穿过断层，没有被断层错开，比断层新。' }),
      named(erode({ b: -.15, r: .028 }, 3), { card: '地面被侵蚀', why: '岩脉在地下冷却形成，现在却露出来，说明上面的岩石后来被侵蚀掉了。' })] }),
    tags: [['断层 F', () => [-.19 + .4 * .54 + .17, -.54, Z], (H) => H.events[1].s > .7, '#ff8a5c'], ['岩脉 A', () => [.22 - .75 * .54 - .20, -.54, Z], (H) => H.events[2].s > .5, '#7fd6cf']],
  },
  {
    H: () => new History({ layers: mk([[-.42, 1], [-.24, 2], [-.06, 3], [.14, 4], [.08, 0], [.18, 4], [.28, 3]]), events: [
      named(deposit(0, 3, 3), { card: '下部岩层沉积', why: '下部岩层被岩脉切穿，最先形成。' }),
      named(dike({ px: .38, m: .7, w: .045, top: .06 }, 3), { card: '岩脉 A 侵入', why: '岩脉切穿下部岩层，比它们新。' }),
      named(fault({ px: .0, m: -.42, dv: -.17, side: 1 }, 3), { card: '断层 F', why: '断层把岩脉错成两段，比岩脉新。' }),
      named(erode({ b: -.19, r: .02 }, 3), { card: '侵蚀', why: '断层和岩脉都被侵蚀面截断，侵蚀在它们之后。' }),
      named(deposit(4, 6, 3, { from: -.24 }), { card: '上部岩层沉积', why: '上部岩层盖在侵蚀面上，没有被错断，最新。' })], tail: 1.4 }),
    tags: [['断层 F', () => [.42 * .54 + .17, -.54, Z], (H) => H.events[2].s > .7, '#ff8a5c'], ['岩脉 A', (H) => (H.events[2].s > .3 ? [.58, -.30, Z] : [.39, -.30, Z]), (H) => H.events[1].s > .8, '#7fd6cf']],
  },
  {
    H: () => new History({ layers: mk([...LOW, [.0, 1], [.15, 2], [.29, 3]]), events: [
      named(deposit(0, 3, 3), { card: '下部岩层沉积', why: '下部岩层被弄弯了。先有岩层，才能弯曲，所以它们最先沉积。' }),
      named(fold({ k: .1, a: .16, c: -.467, l: 1.7, u: .05 }, 4), { name: '褶皱', card: '褶皱', why: '下部岩层弯曲了，褶皱在它们沉积之后。' }),
      named(pluton({ cx: -.42, cy: -.52, rx: .36, ry: .40, tone: 0 }, 3.5), { card: '岩体 B 侵入', why: '岩体切穿弯曲的岩层，比褶皱新。' }),
      named(erode({ b: -.25, r: .03 }, 3), { card: '侵蚀', why: '岩体在地下冷却，顶部却被削掉，侵蚀在它之后。' }),
      named(deposit(4, 6, 3, { from: -.31 }), { card: '上部岩层沉积', why: '上部岩层盖在侵蚀面上，比侵蚀新。' }),
      named(dike({ px: .66, m: -.14, w: .035, top: .20, tone: 1 }, 3), { card: '岩脉 C 侵入', why: '岩脉切穿了下部和上部岩层，最新。' })], tail: 1 }),
    tags: [['岩体 B', () => [-.42, -.42, Z], (H) => H.events[2].s > .9, '#7fd6cf'], ['岩脉 C', () => [.66 + .14 * .40, -.40, Z], (H) => H.events[5].s > .6, '#d79ad0']],
  },
];

/** 场景 4 自由编排：事件名字的清单 → 一段地质历史。岩脉的顶停在当时的地面以下 DEEP，后来的侵蚀削到岩脉的顶以下，岩脉才露出来 */
const DEEP = .07, THICK = .14, LOW_G = -.2; // THICK：最老一层多厚出来的部分，剖面削低以后也不会太薄；LOW_G：褶皱、断层之后地面最低不低于这里
const ROCK = [1, 2, 3, 4, 0, 3, 1, 2, 4, 1];
export function compose(ev) {
  const layers = [], out = []; let y = BOX.y + .02, n = { dep: 0, fold: 0, fault: 0, dike: 0, ero: 0 }, base = -.02;
  const now = () => { const H = new History({ layers, events: out }); return H.at(H.total); }, buried = []; // buried：还没有露出来的岩脉
  const lowest = () => { const H = now(); let g = 9; for (const z of [-BOX.z, -.29, 0, .29, BOX.z]) for (let x = -H.w; x <= H.w + .001; x += .01) g = Math.min(g, H.height(x, z)); return g; };
  for (const e of ev) {
    const i = n[e]++;
    if (e === 'dep') { const f = layers.length, m = i ? 2 : 4, th = i ? .085 : .125, lo = i ? base - .05 : y; let t = i ? base + .03 : y; for (let j = 0; j < m; j++) { t += th + (i || j ? 0 : THICK); layers.push({ top: t, rock: ROCK[layers.length] }); } out.push(deposit(f, f + m - 1, 2.4, i ? { from: lo } : {})); base = t - .03; y = t; }
    else if (e === 'fold') { const o = i ? { k: .06, a: .08, c: .35, l: 1.5, u: .03 } : { k: .1, a: .15, c: -.25, l: 1.8, u: .05 }; out.push(fold(o, 3)); const d = LOW_G - lowest(); if (d > 0) out[out.length - 1] = fold({ ...o, u: o.u + d }, 3); } // 地面已经很低时，褶皱整体多抬高一些，给后面的侵蚀留出厚度
    else if (e === 'fault') { const o = i ? { px: .72, m: .4, dv: .13, side: 1 } : { px: -.05, m: -.4, dv: -.18, side: 1 }; out.push(fault(o, 2.6)); if (o.dv < 0 && !buried.length && lowest() < LOW_G) out[out.length - 1] = fault({ ...o, dv: -o.dv, side: -1 }, 2.6); } // 地面已经很低时，改成左边上升，两边的相对错动不变；地下有没露出来的岩脉时不这样做，免得把岩脉抬到断层崖上
    else if (e === 'dike') {
      const H = now(), d = dike([{ px: .3, m: .25, w: .045 }, { px: -.55, m: -.2, w: .04, tone: 1 }][i], 2.6); let top = 0;
      for (let k = 0; k < 4; k++) { const x = d.px + d.m * top; let g = 9; for (const z of [-BOX.z, 0, BOX.z]) for (let s = -.1; s <= .1; s += .02) g = Math.min(g, H.height(x + s, z)); top = g - DEEP; }
      buried.push({ i: out.length, x: d.px + d.m * top, y: top }); out.push({ ...d, top });
    }
    else {
      base = Math.min(base - (i ? .10 : .05), lowest() - .04); // 削到当时最低的地面以下（起伏最多 .028），削完才是平的
      if (buried.length) { const H = now(); for (const q of buried.splice(0)) base = Math.min(base, H.forward(q.x, q.y, BOX.z, q.i + 1)[1] - .035); }
      out.push(erode({ b: base, r: .028 }, 2.6));
    }
  }
  return new History({ layers, events: out, ages: 7, tail: .8 });
}

// ---------- 场景 6 读阶地剖面图 ----------
const vs = (...w) => () => new Valley({ phases: w.flatMap((x, i) => (i ? [uplift(w.length > 4 ? .14 : .17), stable(x)] : [stable(x)])) });
export const threeSteps = vs(.98, .74, .52, .31);
/** 例子剖面。n：阶地级数 */
export const PROFILES = [
  { H: vs(.9, .5), n: 1 },
  { H: vs(.98, .72, .42), n: 2 },
  { H: vs([.98, .92], [.72, .50], [.40, .62]), n: 2, odd: '右侧的一级阶地后来被河流侵蚀掉了，所以两侧级数不同。按级数多的一侧数。' },
  { H: vs(.99, .78, .57, .38, .2), n: 4 },
];
