// 《地质构造与河流阶地》：模型、剖面说明和地质规则的核对
import test from 'node:test';
import assert from 'node:assert/strict';
import { History, DEP, ERO, DIKE, PLUTON, FOLD, BOX } from '../courseware/12-geology/model.js';
import { Valley, stable, uplift, WIDE, YR } from '../courseware/12-geology/valley.js';
import { flatCut, inverted, UP, DOWN, FOLDS, FAULTS, graben, horst, single, CASES, PROFILES, threeSteps, compose } from '../courseware/12-geology/cases.js';

const Z = BOX.z, end = (H) => H.at(H.total), surf = (H, x) => H.rock(x, H.height(x) - .004, Z).k;
/** 某层顶面在 x 处的高度 */
const topOf = (H, k, x) => { const b = H.bands(x, Z, H.before(x), -1.2).filter((q) => q.k === k); return b.length ? b[b.length - 1].y1 : null; };

test('没有颠倒的岩层，从下到上由老到新；倾斜以后顺序不变', () => {
  for (const P of [CASES[0], CASES[2]]) { const H = end(P.H()); for (let x = -1.2; x <= 1.2; x += .1) { const k = H.bands(x).filter((b) => b.k !== undefined).map((b) => b.k); for (let i = 1; i < k.length; i++) assert.ok(k[i] >= k[i - 1] || H.events.some((e) => e.kind === 3), `x=${x} 顺序 ${k}`); } }
});
test('削平以后：背斜中间老、两翼新；向斜中间新、两翼老', () => {
  const H = end(flatCut()); for (const d of [-.36, .36]) { assert.ok(surf(H, UP) < surf(H, UP + d), '背斜'); assert.ok(surf(H, DOWN) > surf(H, DOWN + d), '向斜'); }
});
test('背斜成谷、向斜成山：地形倒过来，岩层的新老关系不变', () => {
  const H = inverted(); H.at(H.events[2].t1); assert.ok(H.height(UP) > H.height(DOWN) + .2, '开始时背斜高'); end(H); assert.ok(H.height(UP) < H.height(DOWN) - .1, '最后背斜低'); assert.ok(surf(H, UP) < surf(H, UP - .36) && surf(H, UP) < surf(H, UP + .36)); assert.ok(surf(H, DOWN) > surf(H, DOWN + .36));
});
test('六幅褶皱剖面的说明都对', () => FOLDS.forEach((q, i) => {
  const H = end(q.H()), s = .3, k = surf(H, q.x), a = surf(H, q.x - s), b = surf(H, q.x + s);
  assert.ok(q.up ? k <= a && k <= b && k < Math.max(a, b) : k >= a && k >= b && k > Math.min(a, b), `第 ${i + 1} 幅：${a} ${k} ${b}`);
  const t = topOf(H, 2, q.x), l = topOf(H, 2, q.x - s), r = topOf(H, 2, q.x + s); assert.ok(q.up ? t > l && t > r : t < l && t < r, `第 ${i + 1} 幅岩层弯曲方向`);
}));
test('断层：同一层在两侧高低不同；地垒中间高，地堑中间低', () => {
  const H = end(single()); assert.ok(topOf(H, 3, -.7) - topOf(H, 3, .9) > .15);
  const g = end(graben()), h = end(horst()); for (const x of [-1, 1]) { assert.ok(topOf(g, 3, 0) < topOf(g, 3, x) - .1, '地堑'); assert.ok(topOf(h, 3, 0) > topOf(h, 3, x) + .1, '地垒'); }
});
test('地垒、地堑的断层面倾向：地垒相背，地堑相向', () => { // x = px + m·y，m 大于 0 表示越往上越靠右
  const m = (H) => H.events.filter((e) => e.kind === 3).sort((a, b) => a.px - b.px).map((e) => Math.sign(e.m)); assert.deepEqual(m(horst()), [1, -1]); assert.deepEqual(m(graben()), [-1, 1]);
});
test('五幅断层剖面的说明都对', () => FAULTS.forEach((q, i) => {
  const H = end(q.H()), c = topOf(H, 2, 0), a = topOf(H, 2, -.95), b = topOf(H, 2, .95), broken = H.events.some((e) => e.kind === 3), up = c > a && c > b; assert.ok(up || (c < a && c < b)); assert.equal(q.o, broken ? (up ? 0 : 1) : up ? 2 : 3, `第 ${i + 1} 幅`);
}));
test('判断先后：每两件相邻的事，换个先后剖面就不一样，所以顺序是唯一的', () => CASES.forEach((P, n) => {
  const H = end(P.H()), E = H.events; assert.ok(E.every((e) => e.card && e.why));
  const pic = (Q) => { const o = []; for (let x = -1.2; x <= 1.2; x += .03) { const h = Q.height(x); for (let y = -.6; y < .5; y += .02) { const r = y < h ? Q.rock(x, y) : null; o.push(!r ? '空' : r.ig !== undefined ? '岩浆岩' : r.k); } } return o; }, A = pic(H);
  for (let i = 1; i < E.length; i++) {
    if (E[i].kind === DEP || E[i - 1].kind === DEP) continue; // 含沉积的由下一项测试核对
    if ((E[i - 1].kind === DIKE || E[i - 1].kind === PLUTON) && E[i].kind === ERO) { // 画面分不出先后，依据是：岩浆岩在地下冷却，现在顶部被侵蚀面削掉
      const d = E[i - 1]; let cut = false; for (let x = -1.2; x <= 1.2; x += .005) if (H.inside(d, x, H.E(E[i], x, Z) + .06, Z) < 0) cut = true; assert.ok(cut, `第 ${n + 1} 幅，${d.card} 应该伸到侵蚀面以上`); assert.match(E[i].why, /地下冷却/); continue;
    }
    if (E[i].kind === ERO) { // 褶皱、断层之后的侵蚀：平的侵蚀面削断了弯曲或错开的岩层，面上能碰到好几层
      const hit = new Set(), lv = []; for (let x = -1.2; x <= 1.2; x += .02) { const y = H.E(E[i], x, Z), r = H.rock(x, y - .012); if (r && r.k !== undefined) hit.add(r.k); lv.push(y); } assert.ok(hit.size >= 2, `第 ${n + 1} 幅，侵蚀面只碰到 ${hit.size} 层`); assert.ok(Math.max(...lv) - Math.min(...lv) < .08, '侵蚀面基本是平的'); continue;
    }
    const ev = P.H().events.map(({ t0, t1, s, cut, ...e }) => e);[ev[i - 1], ev[i]] = [ev[i], ev[i - 1]]; const B = pic(end(new History({ layers: H.layers, events: ev }))), d = A.filter((v, k) => v !== B[k]).length / A.length; assert.ok(d > .004, `第 ${n + 1} 幅，${E[i - 1].card} 和 ${E[i].card} 换序后只差 ${(d * 100).toFixed(2)}%`);
  }
}));
test('判断先后：后来的沉积盖住侵蚀面，没有被更早的断层、褶皱、岩脉影响', () => CASES.forEach((P, n) => {
  const H = end(P.H()), E = H.events; E.forEach((d, i) => {
    if (d.kind !== DEP || !i) return; assert.equal(E[i - 1].kind, ERO); for (let x = -1.1; x <= 1.1; x += .1) { const g = H.E(E[i - 1], x, Z), over = H.rock(x, g + .02), under = H.rock(x, g - .02); const cut = E.slice(i).findIndex((e) => e.kind === DIKE && H.inside(e, x, g, Z) < .03) >= 0; if (cut) continue; assert.ok(over.k >= d.first, `第 ${n + 1} 幅 x=${x.toFixed(1)} 侵蚀面上方应是上部岩层`); assert.ok(under.ig !== undefined || under.k < d.first, '侵蚀面下方应是下部岩层或岩浆岩'); }
  });
}));
test('侵蚀截断岩脉和岩体；岩脉切穿的岩层都比它老', () => CASES.forEach((P) => { const H = end(P.H()); H.events.forEach((e, i) => { if (e.kind !== DIKE && e.kind !== PLUTON) return; const er = H.events.slice(i).find((q) => q.kind === ERO); if (!er) return; let hit = false; for (let x = -1.2; x <= 1.2; x += .005) { const r = H.rock(x, H.E(er, x, Z) - .012); if (r && r.ig === i) hit = true; } assert.ok(hit, `${e.card} 应该出露在侵蚀面上`); }); }));

test('河流阶地：级数、抬升次数、位置越高形成越早', () => {
  for (const [n, P] of [...PROFILES.entries(), [9, { H: threeSteps, n: 3 }]]) { const V = end(P.H()), T = V.terraces(), U = V.phases.filter((p) => p.type === 'uplift').length; assert.equal(T.length, P.n, `第 ${n + 1} 幅级数`); assert.equal(U, P.n); for (let i = 1; i < T.length; i++) { assert.ok(T[i].y > T[i - 1].y); assert.ok(T[i].floor < T[i - 1].floor, '越高越早'); } }
});
test('阶地标签的位置真的在平台上', () => { for (const P of PROFILES) { const V = end(P.H()); for (const T of V.terraces()) for (const s of T.spots) { const x = V.axis(Z) + (s.side ? 1 : -1) * (s.d0 * .42 + s.d1 * .58); assert.ok(Math.abs(V.height(x) - T.y) < .03, `${T.no} 级：地面 ${V.height(x).toFixed(3)}，阶地 ${T.y.toFixed(3)}`); } } });
test('第三幅图右侧少一级', () => { const V = end(PROFILES[2].H()), c = [0, 0]; V.terraces().forEach((T) => T.spots.forEach((s) => c[s.side]++)); assert.deepEqual(c, [2, 1]); });
test('大洪水淹没河漫滩，淹不到一级阶地', () => { const V = end(threeSteps()), w = YR + .125; assert.ok(V.height(V.axis(Z) + .2) < w); assert.ok(V.terraces()[0].y > w); });
test('连续抬升、中间没有稳定，不会多出阶地；稳定时谷底变宽', () => {
  const one = end(new Valley({ phases: [stable(WIDE[0]), uplift(), uplift(), stable(WIDE[1])] })); assert.equal(one.terraces().length, 1);
  const V = new Valley({ phases: [stable(WIDE[0])] }); V.at(1); const a = V.flood().w[0]; V.at(4); assert.ok(V.flood().w[0] > a * 2);
});
test('自己造阶地的每一种按法都不出错', () => { const L = ['S', 'U']; for (let m = 0; m < 256; m++) { let i = -1, ext = 0, open = false; const ph = ['S', ...Array.from({ length: 8 }, (_, k) => L[m >> k & 1])]; const V = new Valley({ phases: ph.map((p) => { if (p === 'U') { open = false; return uplift(.14); } if (!open) { i++; ext = 0; open = true; } else ext += .07; return stable((WIDE[i] || .12) + ext); }) }); end(V); const h = V.height(.3); assert.ok(Number.isFinite(h) && V.terraces().length <= 5); } });
/** 侵入过程中岩浆岩离当时地面最近的距离；0 表示冒出了地面 */
const cover = (H, i) => { const e = H.events[i]; let m = 9; for (let s = .1; s <= 1.001; s += .1) { H.at(e.t0 + s * (e.t1 - e.t0)); for (const z of [-Z, 0, Z]) for (let x = -H.w; x <= H.w; x += .02) { const g = H.height(x, z); for (let y = g; y > g - .3; y -= .01) if (H.inside(e, x, y, z) < 0) { m = Math.min(m, g - y); break; } } } return m; };
const shows = (H, i) => { for (let x = -H.w; x <= H.w; x += .004) { const r = H.rock(x, H.height(x) - .004); if (r && r.ig === i) return true; } return false; };
test('岩浆停在当时的地面以下；后来的侵蚀削掉上面的岩层，岩脉和岩体才露出来', () => CASES.forEach((P, n) => {
  const H = P.H(); H.events.forEach((e, i) => { if (e.kind !== DIKE && e.kind !== PLUTON) return; assert.ok(cover(H, i) > .05, `第 ${n + 1} 幅 ${e.card} 冒出了地面`); const j = H.events.findIndex((q, k) => k > i && q.kind === ERO); if (j < 0) return; H.at(H.events[j].t1); assert.ok(shows(H, i), `第 ${n + 1} 幅 ${e.card} 侵蚀后应该露出来`); });
}));
test('第三幅：岩脉在剖面中部穿过断层，两侧连成一条直线，没有错开', () => {
  const H = end(CASES[2].H()), [, f, d] = H.events, y0 = (d.px - f.px) / (f.m - d.m), x0 = f.px + f.m * y0; assert.ok(y0 - BOX.y > .2 && H.height(x0) - y0 > .2, '交点上下都有一长段岩脉');
  const mid = (y) => { const a = []; for (let x = -1.2; x <= 1.2; x += .002) { const r = H.rock(x, y); if (r && r.ig === 2) a.push(x); } return (a[0] + a[a.length - 1]) / 2; }; let l = 0, r = 0;
  for (let y = -.58; y <= -.18; y += .04) { const x = mid(y), s = x - f.px - f.m * y; assert.ok(Math.abs(x - d.px - d.m * y) < .02, '在一条直线上'); if (s < -.05) l++; if (s > .05) r++; } assert.ok(l >= 3 && r >= 3, '断层两侧都有岩脉');
});
test('自由编排：岩脉先停在地下，侵蚀后露出来', () => {
  const L = ['dep dike ero', 'dep fold dike ero', 'dep fault dike ero', 'dep dike fault ero', 'dep dike fold ero dep dike', 'dep ero dike ero dike ero', 'dep fold fault dike dike ero dep'];
  for (const q of L) { const ev = q.split(' '), H = compose(ev); ev.forEach((e, i) => { if (e !== 'dike') return; assert.ok(cover(H, i) > .03, `${q} 第 ${i + 1} 件事冒出了地面`); const j = ev.indexOf('ero', i); if (j < 0) return; H.at(H.events[j].t1); assert.ok(shows(H, i), `${q} 侵蚀后应该露出来`); }); }
});
test('地面上的“老、新”标签：标“老”的岩层都比标“新”的老', () => { const H = end(flatCut()), k = (x) => H.rock(x, H.height(x, -.1) - .004, -.1).k, old = [UP, DOWN + .60].map(k), young = [UP - .40, UP + .40, DOWN].map(k); assert.ok(Math.max(...old) < Math.min(...young), `${old} ${young}`); });

/** 按课件按钮的限制，列出“自己编一段地质历史”的全部组合 */
const combos = () => {
  const LIM = { dep: 3, fold: 2, fault: 2, dike: 2, ero: 3 }, all = [], bent = (ev) => ev.slice(Math.max(ev.lastIndexOf('dep'), ev.lastIndexOf('ero')) + 1).some((e) => e === 'fold' || e === 'fault');
  const go = (ev) => { all.push(ev); if (ev.length >= 7) return; const last = ev[ev.length - 1]; for (const k in LIM) { if (ev.filter((e) => e === k).length >= LIM[k] || (k === 'dep' && (bent(ev) || last === 'dep' || last === 'dike')) || (k === 'ero' && last === 'ero')) continue; go([...ev, k]); } }; go(['dep']); return all;
};
test('自由编排的全部组合：侵蚀完地面就是侵蚀面；再沉积只新增新岩层，老岩层不变；地面不低于模型底面', () => {
  const A = combos(); assert.equal(A.length, 3078); const id = (r) => (r.ig === undefined ? r.k : `i${r.ig}`);
  for (const ev of A) {
    const last = ev[ev.length - 1], q = ev.join(' '); if (ev.length < 2 || (last !== 'ero' && last !== 'dep')) continue; const H = compose(ev), e = H.events[ev.length - 1];
    if (last === 'ero') { end(H); for (const z of [-Z, 0, Z]) for (let x = -H.w; x <= H.w; x += .02) { const y = H.height(x, z); assert.ok(Math.abs(y - H.E(e, x, z)) < 1e-9, `${q} x=${x.toFixed(2)} 没有削平`); assert.ok(y > BOX.y + .04, `${q} 地面太低`); } continue; }
    H.at(e.t0); const old = [], top = []; for (let x = -1; x <= 1; x += .1) { const h = H.height(x); top.push([x, h]); for (let y = BOX.y; y < h - .002; y += .04) old.push([x, y, id(H.rock(x, y))]); }
    end(H); for (const [x, y, r] of old) assert.equal(id(H.rock(x, y)), r, `${q} 老岩层变了`); for (const [x, h] of top) for (let y = h + .002; y < H.height(x); y += .02) { const r = H.rock(x, y); assert.ok(r.k >= e.first && r.k <= e.last, `${q} 新增的部分不是新岩层`); }
  }
});

test('自由编排的全部组合：侵入以后还没有侵蚀过的岩浆岩，每一步结束时都整个在地面以下', () => {
  for (const ev of combos()) {
    const le = ev.lastIndexOf('ero'), U = ev.map((e, i) => i).filter((i) => ev[i] === 'dike' && i > le); if (!U.length) continue; const H = end(compose(ev));
    for (const z of [-Z, Z]) for (let x = -H.w; x <= H.w; x += .015) { const h = H.height(x, z); for (const d of [.003, .02, .04]) { const r = H.rock(x, h - d, z); assert.ok(!r || !U.includes(r.ig), `${ev.join(' ')} 岩浆岩离地面只有 ${d}，x=${x.toFixed(2)}`); } }
  }
});
test('五幅剖面：侵蚀完地面处处是平的；再沉积前后，原有各层的厚度不变', () => CASES.forEach((P, n) => {
  const H = P.H(); H.events.forEach((e, i) => {
    if (e.kind === ERO) { H.at(e.t1); for (let x = -H.w; x <= H.w; x += .01) assert.ok(Math.abs(H.height(x) - H.E(e, x, Z)) < 1e-9, `第 ${n + 1} 幅 x=${x.toFixed(2)} 没有削平`); }
    if (e.kind === DEP && i) { H.at(e.t0); const A = []; for (let x = -1.2; x <= 1.2; x += .1) for (let y = BOX.y; y < H.height(x) - .002; y += .01) { const r = H.rock(x, y); A.push([x, y, r.ig === undefined ? r.k : `i${r.ig}`]); } const g = A.map(([x]) => H.height(x)); H.at(e.t1); A.forEach(([x, y, id], j) => { const r = H.rock(x, y), up = H.rock(x, g[j] + .004); assert.equal(r.ig === undefined ? r.k : `i${r.ig}`, id); assert.ok(up.k >= e.first, `第 ${n + 1} 幅 侵蚀面上方应是新岩层`); }); }
  });
}));
