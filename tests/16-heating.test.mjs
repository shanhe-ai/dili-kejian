// 《大气受热与热力环流》：课件里演示的结论，逐条用模型核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { budget, dayTemps, range, fluxes, PAIR, anomaly, sheetY, pressure, wind, forces, track, ROUGH } from '../courseware/16-heating/calc.js';

const dir = new URL('../courseware/16-heating/', import.meta.url), course = JSON.parse(readFileSync(new URL('course.json', dir)));
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`), argmax = (a) => a.indexOf(Math.max(...a)), argmin = (a) => a.indexOf(Math.min(...a));
test('受热过程：云量 0.6 时等于 NASA 的全球平均值，收支相加为 100', () => {
  const b = budget(.6); near(b.refl, 29); near(b.air, 23); near(b.ground, 48); near(b.back, 100); near(b.window, 12); near(b.space, 59);
  for (const c of [0, .3, 1]) { const q = budget(c); near(q.refl + q.air + q.ground, 100); near(q.trapped + q.window, q.up); near(q.refl + q.window + q.space, 100); assert.ok(q.trapped > q.air, '大气得到的地面辐射多于直接吸收的太阳辐射'); }
});
test('云越多：到达地面的太阳辐射越少，大气逆辐射越强', () => { for (const [a, b] of [[0, .5], [.5, 1]]) { assert.ok(budget(a).ground > budget(b).ground); assert.ok(budget(a).back < budget(b).back); } });
test('一昼夜：晴天白天更热、夜里更冷、日较差更大；最高在 14 时前后，最低在日出前后', () => {
  const a = dayTemps({ cloud: 0 }), b = dayTemps({ cloud: 1 }), A = range(a), B = range(b);
  assert.ok(A.max > B.max + 3 && A.min < B.min - 2 && A.diff > 2 * B.diff, JSON.stringify([A, B])); assert.ok([13, 14, 15].includes(argmax(a)), String(argmax(a))); assert.ok([5, 6].includes(argmin(a)), String(argmin(a)));
});
test('温室气体越多：夜里越暖，日较差越小', () => { const a = range(dayTemps({ gas: .5 })), b = range(dayTemps({ gas: 1.5 })); assert.ok(b.min > a.min && b.diff < a.diff); });
test('霜冻：同样的平均气温，晴夜降到 0 ℃ 以下，阴天的夜晚和放烟雾的夜晚没有', () => {
  const f = (o) => range(dayTemps({ mean: 4.5, ...o })).min; assert.ok(f({}) < -.3, String(f({}))); assert.ok(f({ cloud: 1 }) > 1); assert.ok(f({ smoke: 1 }) > .3, String(f({ smoke: 1 })));
});
test('夜里地面辐射大于大气逆辐射，所以降温；阴天时两者接近', () => { const a = fluxes(0, 12, {}), b = fluxes(0, 12, { cloud: 1 }); assert.equal(a.sun, 0); assert.ok(a.up > a.back && b.up > b.back && b.up - b.back < a.up - a.back); });
test('等压面：热处近地面下凹、高空上凸，冷处相反；中间的不弯', () => {
  const h = anomaly(30, 10); for (const y of PAIR.levels) { const a = sheetY(y, PAIR.xa, h) - y, b = sheetY(y, PAIR.xb, h) - y; if (y < PAIR.ym - .01) assert.ok(a < 0 && b > 0); else if (y > PAIR.ym + .01) assert.ok(a > 0 && b < 0); else near(a, 0); }
});
test('同一高度比气压：热处近地面低、高空高；同一地点总是越高气压越低；没有温差就没有气压差', () => {
  const h = anomaly(30, 10), { xa, xb, high } = PAIR; assert.ok(pressure(xa, 0, h) < pressure(xb, 0, h)); assert.ok(pressure(xa, high, h) > pressure(xb, high, h));
  for (const x of [xa, 0, xb]) assert.ok(pressure(x, 0, h) > pressure(x, high, h)); const z = anomaly(20, 20); near(pressure(xa, 0, z), pressure(xb, 0, z)); near(pressure(xa, high, z), pressure(xb, high, z));
  for (const y of PAIR.levels) near(pressure(.3, sheetY(y, .3, h), h), PAIR.p0 - PAIR.dp * y, 1e-6); // 等压面上气压处处相等
});
test('高空风：地转偏向力与气压梯度力平衡，风向与等压线平行；北半球向右偏、南半球向左偏', () => {
  for (const hemi of [1, -1]) { const o = { hemi }, e = wind(o), F = forces(o, e.v, e.turn); near(e.cross, 0); near(F.press[1] + F.coriolis[1], 0); near(F.press[0] + F.coriolis[0], 0); assert.equal(Math.sign(F.wind[0]), hemi); } // 面向低压，右手边是 +x
});
test('近地面风：三力平衡，斜穿等压线指向低压；陆地夹角 30°、海面更小；风速比高空小', () => {
  for (const hemi of [1, -1]) for (const s of ['land', 'sea']) {
    const o = { hemi, k: ROUGH[s] }, e = wind(o), F = forces(o, e.v, e.turn); for (const i of [0, 1]) near(F.press[i] + F.coriolis[i] + F.friction[i], 0);
    near(F.wind[0] * F.coriolis[0] + F.wind[1] * F.coriolis[1], 0); assert.ok(F.wind[0] * F.friction[0] + F.wind[1] * F.friction[1] < 0); assert.ok(F.wind[1] > 0); near(e.cross, s === 'land' ? 30 : 15); assert.ok(e.v < wind({ hemi }).v);
  }
});
test('等压线越密，风越大；路线从垂直于等压线开始，始终朝低压一侧', () => { assert.ok(wind({ G: 1.6, k: .5 }).v > wind({ G: .7, k: .5 }).v); const t = track({ k: ROUGH.land }); near(t[0].a, 0); near(t[120].a, 60); for (let i = 1; i < t.length; i++) assert.ok(t[i].n >= t[i - 1].n); assert.equal(Math.sign(track({ hemi: -1 })[120].x), -1); });
test('场景清单与代码一致，章节名按人教版 2019 版目录', () => {
  const src = readFileSync(new URL('index.js', dir), 'utf8'); assert.equal(course.scenes.length, 5);
  course.scenes.forEach((s, i) => { assert.ok(existsSync(new URL(s.file, dir)), s.file); assert.ok(src.includes(`import s${i + 1} from './${s.file}'`)); assert.equal(s.chapter, '第二章 地球上的大气'); assert.equal(s.section, '第二节 大气受热过程和大气运动'); }); assert.equal(course.book, '高中必修第一册');
});
test('只演示、不出题：源码里没有 guess、shell.game 和答题按钮，标题和封面说明不是问句', () => {
  for (const f of ['index.js', 'common.js', ...course.scenes.map((s) => s.file)]) { const src = readFileSync(new URL(f, dir), 'utf8'); assert.ok(!/\bguess\b|\.game\b|揭晓|下一题|对答案|quiz/.test(src), f); for (const [, t] of src.matchAll(/(?:title|question): '([^']*)'/g)) assert.ok(!/[？?]/.test(t), `${f} ${t}`); }
});
test('云量变化时，地面放出的辐射总量不变，直接射向宇宙空间的变少', () => { const a = budget(0), b = budget(1); near(a.up, b.up); assert.ok(a.window > b.window && b.window > 5, '阴天也有一小部分直接射向宇宙空间'); for (let c = 0; c < 1; c += .05) assert.ok(budget(c).window > budget(c + .05).window); assert.match(readFileSync(new URL('scenes/s1-heating.js', dir), 'utf8'), /up: \{[^}]*v: b\.up,/); });
test('云量 100% 都叫“阴天”；月球温度用国内教材通用的数值', () => {
  const s = readFileSync(new URL('scenes/s2-blanket.js', dir), 'utf8'); assert.ok(!/多云的夜|'cloud', '多云'/.test(s)); assert.ok(s.includes('约 127 ℃') && s.includes('约 −183 ℃') && !/−130|超过 120/.test(s));
});
