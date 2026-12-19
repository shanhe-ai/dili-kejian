// 让地表一步步演化的播放器：场景 1 用。每秒 16 步，和电脑快慢无关。
import { ctx } from './common.js';
import { Land } from './sim.js';
const OPT = { nx: 150, nz: 66 }; let mountain = null;
export const fresh = () => new Land(OPT);
/**
 * inner、outer：内力、外力的强度 0–1。on(land)：每走几步调用一次。max：走到第几步自动停
 * mountainFirst：先由内力快速造出一座山，再从这座山开始
 */
export function evo({ inner = 0, outer = 0, on, onEnd, onReady, max = 1e9, mountainFirst = false } = {}) {
  const { stage, block } = ctx; let acc = 0, start = null;
  const o = { inner, outer, n: 0, run: true, building: false, land: fresh(), max,
    restart() { o.n = 0; acc = 0; if (start) o.land.copy(start); else o.land = fresh(); o.land.wet = o.outer > 0; block.evolve(o.land); if (on) on(o.land, o); },
    sync() { o.land.wet = o.outer > 0; block.sync(); } };
  if (mountainFirst) { if (mountain) { start = mountain; o.land = mountain.clone(); } else o.building = true; } else start = null;
  const ready = () => { o.building = false; o.n = 0; o.land.wet = true; block.evolve(o.land); if (onReady) onReady(o.land, o); if (on) on(o.land, o); };
  let first = true; block.evolve(o.land); // 第一次回调放到第一帧，这时调用者的变量都准备好了
  stage.tick((dt) => {
    if (first) { first = false; if (mountainFirst && !o.building) ready(); else if (on) on(o.land, o); }
    if (o.building) { for (let k = 0; k < 4; k++) { o.land.step(.05, 1, .15); o.n++; } block.sync(); if (o.n >= 160) { mountain = o.land.clone(); start = mountain; ready(); } return; }
    if (!o.run || (o.inner <= 0 && o.outer <= 0)) return;
    acc += Math.min(dt, .12) * 16; let did = 0; while (acc >= 1 && did < 3) { o.land.step(.05, o.inner, o.outer); o.n++; acc--; did++; }
    if (did) { o.sync(); if (on) on(o.land, o); if (o.n >= o.max) { o.run = false; if (onEnd) onEnd(o); } }
  });
  return o;
}
