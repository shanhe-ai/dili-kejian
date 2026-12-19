import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PLANETS, MODEL, timesEarth, planetRaDec, siderealTime, skyVector } from '../courseware/06-universe/data.js';
import { life, D, SZ } from '../courseware/06-universe/life.js';
import { EVENTS, KINDS, MEANING, listOf, stack } from '../courseware/06-universe/events.js';

test('八颗行星由近到远的顺序与课本一致', () => {
  assert.equal(PLANETS.map((p) => p.name).join(), '水星,金星,地球,火星,木星,土星,天王星,海王星');
  for (let i = 1; i < 8; i++) { assert.ok(PLANETS[i].au > PLANETS[i - 1].au); assert.ok(PLANETS[i].year > PLANETS[i - 1].year); }
  assert.equal([...PLANETS].sort((a, b) => b.d - a.d)[0].name, '木星'); assert.equal([...PLANETS].sort((a, b) => a.d - b.d)[0].name, '水星');
  assert.equal(timesEarth(PLANETS[4].d), '约 11');
  assert.ok(Math.abs(MODEL.sunMm - 109) < 1 && Math.abs(MODEL.neptuneM - 354) < 3);
});
test('2025 年 1 月 20 日木星的位置（对照星历：赤经 4 时 39 分，赤纬 +21.8°）', () => {
  const e = planetRaDec('jupiter', Date.UTC(2025, 0, 20, 11, 30)); assert.ok(Math.abs(e.ra - 69.75) < 1, String(e.ra)); assert.ok(Math.abs(e.dec - 21.8) < .6, String(e.dec));
});
test('2025 年 1 月 20 日 19:30 北京：金星和土星在西南方低空（对照 JPL Horizons 星历）', () => {
  const ms = Date.UTC(2025, 0, 20, 11, 30), lst = siderealTime(ms, 116.4);
  for (const [key, az, alt] of [['venus', 246.73, 18.82], ['saturn', 244.92, 16.82]]) {
    const e = planetRaDec(key, ms), v = skyVector(e.ra, e.dec, lst, 39.9), A = (Math.atan2(v[0], -v[2]) * 180 / Math.PI + 360) % 360, H = Math.asin(v[1]) * 180 / Math.PI;
    assert.ok(Math.abs(A - az) < .5 && Math.abs(H - alt) < .5, `${key} ${A} ${H}`);
  }
});
test('地球为什么适合生命：课本的三条结论', () => {
  assert.ok(life(1, 1).ok);
  const near = life(D.venus, 1), far = life(D.mars, 1), small = life(1, SZ.moon), big = life(1, 2.5);
  assert.ok(near.hot && !near.ok && near.dry > .5 && near.ice === 0); assert.ok(far.cold && !far.ok && far.ice > .5 && far.dry === 0);
  assert.ok(small.bare && !small.ok && small.airAmt < .1); assert.ok(big.thick && !big.ok);
});
test('时间线：日期合法、按顺序、每件都有来源、模型和背景', () => {
  for (const e of EVENTS) {
    const d = new Date(e.t + 'T00:00:00Z'); assert.equal(d.toISOString().slice(0, 10), e.t); assert.ok(e.at >= e.y && e.at < e.y + 1);
    assert.ok(e.t <= '2026-12-18', e.title); assert.match(e.src, /^https?:\/\//); assert.ok(KINDS[e.kind]); assert.ok(e.model && e.bg); assert.ok(e.show.startsWith(String(e.y)));
  }
  assert.equal(listOf('world')[0].t, '1957-10-04'); assert.equal(listOf('cn')[0].t, '1970-04-24');
  assert.equal(listOf('world').length + listOf('cn').length, EVENTS.length); assert.equal(MEANING.length, 5);
  const cn = listOf('cn').map((e) => e.title), at = (t) => cn.findIndex((x) => x.includes(t));
  assert.ok(at('中国空间站全面建成') > at('夸父一号'), '2022 年底全面建成，排在夸父一号后面'); assert.equal(listOf('cn').find((e) => e.title.includes('中国天眼')).t, '2016-09-25');
  const l = listOf('cn'), s = stack(l, 2.15); assert.ok(Math.max(...s) <= 5);
  l.forEach((a, i) => l.forEach((b, j) => { if (j > i && s[i] === s[j]) assert.ok(b.at - a.at >= 2.15); }));
});
test('只做演示、不出题：源码里没有选择题、计分和对战', () => {
  const dir = new URL('../courseware/06-universe/', import.meta.url), files = [...readdirSync(dir).filter((f) => /\.(js|css)$/.test(f)), ...readdirSync(new URL('scenes/', dir)).map((f) => 'scenes/' + f)];
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /\bguess|shell\.game|\bgame\.|揭晓|对战|答对|答错|全对|猜一猜|怎么排？|会怎样？/, f);
});
