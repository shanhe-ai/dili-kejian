// 《二十四节气》：课件里写出来的名称、顺序、日期、分类和结论，逐条核对。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TERMS, KINDS, SEASONS, term, posOf, lambdaOf, dateAt, nearest, current } from '../courseware/07-solar-terms/terms.js';
import { LORE } from '../courseware/07-solar-terms/lore.js';
import * as C from '../courseware/07-solar-terms/climate.js';
import * as G from '../shared/globe/geo.js';

const dir = new URL('../courseware/07-solar-terms/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8');
const NAMES = '立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至 小寒 大寒'.split(' ');

// 太阳视黄经（Meeus 低精度公式，误差约 0.01°，折合一刻钟左右）
function sunLon(jd) {
  const T = (jd - 2451545) / 36525, r = Math.PI / 180, M = (357.52911 + 35999.05029 * T - .0001537 * T * T) * r, L = 280.46646 + 36000.76983 * T + .0003032 * T * T;
  const c = (1.914602 - .004817 * T) * Math.sin(M) + (.019993 - .000101 * T) * Math.sin(2 * M) + .000289 * Math.sin(3 * M); return G.wrapLon(L + c - .00569 - .00478 * Math.sin((125.04 - 1934.136 * T) * r));
}
/** 某年太阳黄经到达 lambda 的日期（北京时间） */
function when(year, t) {
  let jd = Date.UTC(year, t.m - 1, t.d) / 864e5 + 2440587.5; for (let i = 0; i < 8; i++) jd += G.wrapLon(t.lambda - sunLon(jd)) / .9856; return new Date((jd - 2440587.5) * 864e5 + 8 * 36e5);
}

test('24 个节气：名称、顺序、黄经', () => {
  assert.deepEqual(TERMS.map((t) => t.name), NAMES); TERMS.forEach((t, i) => { assert.equal(t.lambda, (315 + 15 * i) % 360, t.name); assert.equal(posOf(t.lambda), i); assert.equal(lambdaOf(i), t.lambda); });
  for (const [n, l] of [['春分', 0], ['夏至', 90], ['秋分', 180], ['冬至', 270]]) assert.equal(term(n).lambda, l);
});
test('日期：2001—2050 年逐年推算，与课件写的“前后”最多差 2 天', () => {
  for (const t of TERMS) for (let y = 2001; y <= 2050; y++) { const w = when(y, t), d = (Date.UTC(y, w.getUTCMonth(), w.getUTCDate()) - Date.UTC(y, t.m - 1, t.d)) / 864e5; assert.ok(Math.abs(d) <= 2, `${t.name} ${y} 差 ${d} 天`); }
});
test('2026 年 12 个中气的日期与香港天文台公布的相同', () => {
  const want = { 大寒: '1-20', 雨水: '2-18', 春分: '3-20', 谷雨: '4-20', 小满: '5-21', 夏至: '6-21', 大暑: '7-23', 处暑: '8-23', 秋分: '9-23', 霜降: '10-23', 小雪: '11-22', 冬至: '12-22' };
  for (const n in want) { const w = when(2026, term(n)); assert.equal(`${w.getUTCMonth() + 1}-${w.getUTCDate()}`, want[n], n); }
});
test('二分二至与《地球》（01）的日期一致', () => {
  for (const t of G.SOLAR_TERMS) { const m = TERMS.find((x) => x.lambda === t.lambda); assert.ok(m); assert.match(JSON.stringify(t), new RegExp(`${m.m}月${m.d}日`)); }
});
test('相邻两个节气隔 13—17 天；拖动时日期不倒退，落在节气上就是节气的日期', () => {
  TERMS.forEach((t, i) => { const g = (TERMS[(i + 1) % 24].doy - t.doy + 365) % 365; assert.ok(g >= 13 && g <= 17, `${t.name} ${g}`); assert.equal(dateAt(t.lambda).text, t.short); assert.equal(nearest(t.lambda).term.name, t.name); assert.equal(current(t.lambda).name, t.name); });
  let last = dateAt(315).doy, turn = 0; for (let k = 0; k < 720; k++) { const d = dateAt(315 + k / 2).doy; if (d < last) turn++; last = d; } assert.equal(turn, 1); // 只在跨年时变小
});
test('分类：季节 8、气温 5、降水和水汽 7、物候和农事 4', () => {
  const by = (k) => TERMS.filter((t) => t.kind === k).map((t) => t.name).sort(), eq = (k, s) => assert.deepEqual(by(k), s.split(' ').sort());
  assert.equal(Object.keys(KINDS).length, 4); eq('season', '立春 立夏 立秋 立冬 春分 夏至 秋分 冬至'); eq('heat', '小暑 大暑 处暑 小寒 大寒'); eq('water', '雨水 谷雨 白露 寒露 霜降 小雪 大雪'); eq('nature', '惊蛰 清明 小满 芒种');
  assert.deepEqual(SEASONS.map((s) => TERMS[s.from].name), ['立春', '立夏', '立秋', '立冬']);
});
test('冬至表：公历、农历日期逐条核对', () => {
  const src = read('scenes/s1-orbit.js').match(/SOLSTICE = (\[\[.*?\]\]);/)[1], list = JSON.parse(src.replace(/'/g, '"')); assert.equal(list.length, 5);
  const f = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' }), num = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  for (const [y, solar, lunar] of list) {
    const w = when(y, term('冬至')); assert.equal(`${w.getUTCMonth() + 1}月${w.getUTCDate()}日`, solar, String(y)); const p = f.formatToParts(new Date(Date.UTC(y, w.getUTCMonth(), w.getUTCDate(), 4))), d = +p.find((q) => q.type === 'day').value.replace(/\D/g, '') || p.find((q) => q.type === 'day').value;
    const cn = typeof d === 'number' ? (d <= 10 ? '初' + num[d] : d < 20 ? '十' + num[d - 10] : d === 20 ? '二十' : d < 30 ? '廿' + num[d - 20] : '三十') : d; assert.equal(p.find((q) => q.type === 'month').value, '十一月'); assert.equal(`十一月${cn}`, lunar, String(y));
  }
});
test('北纬 35°：夏至昼最长、影最短，冬至相反，春分秋分昼夜等长', () => {
  const day = (t) => G.dayLength(35, G.declination(t.lambda)), sh = (t) => G.shadowRatio(35, G.declination(t.lambda)), top = (f, s) => TERMS.reduce((a, b) => (s * f(b) > s * f(a) ? b : a)).name;
  assert.equal(top(day, 1), '夏至'); assert.equal(top(day, -1), '冬至'); assert.equal(top(sh, -1), '夏至'); assert.equal(top(sh, 1), '冬至');
  for (const n of ['春分', '秋分']) assert.ok(Math.abs(day(term(n)) - 12) < .05); assert.ok(Math.abs(sh(term('春分')) - sh(term('秋分'))) < 1e-6);
  assert.equal(Math.round(day(term('夏至'))), 14); assert.equal(Math.round(day(term('冬至'))), 10);
  for (let i = 21; i < 33; i++) { assert.ok(day(TERMS[(i + 1) % 24]) > day(TERMS[i % 24])); assert.ok(sh(TERMS[(i + 1) % 24]) < sh(TERMS[i % 24])); }
});
test('郑州气候：课件里的结论和数字', () => {
  const T = (n) => C.TERM_T[term(n).i], P = (n) => C.TERM_P[term(n).i]; assert.equal(C.TERM_T.length, 24); assert.equal(C.TERM_P.length, 24);
  assert.equal(Math.max(...C.TERM_T), T('大暑')); assert.equal(T('大暑'), 27.9); assert.ok(T('大暑') > T('夏至') && T('大暑') > T('立秋')); assert.equal(Math.min(...C.TERM_T), T('小寒')); assert.ok(T('大寒') > T('小寒')); assert.ok(T('冬至') > T('小寒'));
  const [a, b] = [...C.TERM_P].sort((x, y) => y - x); assert.equal(a, P('小暑')); assert.equal(b, P('大暑')); assert.equal(Math.round(P('小暑')), 85); assert.equal(Math.round(P('雨水')), 10); assert.equal(Math.round(P('谷雨')), 22); assert.ok(P('谷雨') > 2 * P('春分')); assert.ok(P('清明') > 2 * P('春分')); // “到清明、谷雨，雨才比早春明显增多”
  { const s = read('scenes/s3-farm.js'); for (const n of ['雨水', '谷雨', '小暑']) assert.ok(s.includes(`'${n} 约 ${Math.round(P(n))} 毫米'`), n); }
  const sum = (x) => x.reduce((p, q) => p + q, 0); assert.ok(Math.abs(sum(C.TERM_P) - sum(C.MONTH_P)) < 12); // 两种分法的年降水量应当接近
});
test('农事：芒种收麦种玉米，秋分前后收玉米，寒露种麦；作物不会同时占着田', async () => {
  const src = read('crops.js'), list = (n) => JSON.parse(src.match(new RegExp(`${n} = (\\[\\[.*?\\]\\]);`))[1].replace(/'/g, '"').replace(/([[ ,])\./g, '$10.')), W = list('WHEAT'), K = list('CORN');
  const on = (l, s, p) => l.some(([n, a, b]) => n === s && p >= a && p < b); assert.ok(on(W, '成熟收割', term('芒种').i)); assert.ok(on(K, '成熟收割', term('秋分').i)); assert.ok(on(W, '播种', term('寒露').i)); for (const [n, s] of [['霜降', '出苗、分蘖'], ['大雪', '出苗、分蘖'], ['冬至', '越冬'], ['小寒', '越冬'], ['立春', '越冬'], ['雨水', '返青、起身'], ['惊蛰', '返青、起身'], ['春分', '返青、起身'], ['清明', '拔节'], ['谷雨', '抽穗、开花'], ['立夏', '灌浆'], ['小满', '灌浆']]) { const p = term(n).i; assert.ok(on(W, s, p) || on(W, s, p + 24), `${n} ${s}`); } assert.ok(on(K, '幼苗', term('夏至').i));
  W.slice(1).forEach((w, i) => assert.ok(Math.abs(w[1] % 24 - W[i][2] % 24) < 1e-9, w[0])); assert.equal(K[K.length - 1][2], W[0][1]);
});
test('24 个节气的含义、农事、民俗都写全；没有出现公式', () => {
  assert.deepEqual(Object.keys(LORE), NAMES); for (const n of NAMES) { const l = LORE[n]; assert.ok(l.mean && l.farm[0] && l.custom[0], n); }
  assert.equal(LORE.谷雨.farm[0], '小麦孕穗、抽穗，及时浇水'); assert.equal(LORE.处暑.farm[1], ''); assert.match(LORE.秋分.farm[1], /传统农谚.*早晚不同/); assert.equal(LORE.立秋.farm[0], '立秋雨淋淋，遍地是黄金');
  assert.doesNotMatch(read('scenes/s2-shadow.js').replace(/\/\/.*|import .*/g, ''), /太阳高度角|90°\s*[−-]/);
});
test('course.json：场景齐全，章节标注准确', () => {
  const m = JSON.parse(read('course.json')); assert.equal(m.book, '八年级下册'); assert.equal(m.scenes.length, 3);
  for (const s of m.scenes) { assert.ok(existsSync(new URL(s.file, dir))); assert.equal(s.chapter, '跨学科主题学习'); assert.equal(s.section, '了解二十四节气'); assert.ok(read(s.file).includes(`title: '${s.title || s.name}'`), s.name); }
});
test('场景之间不互相引用（单个知识点文件只带一个场景）', () => { for (const s of JSON.parse(read('course.json')).scenes) assert.doesNotMatch(read(s.file), /from '\.\/s\d/); });
test('只演示，不出题：没有选择题、对战、计时；标题和封面说明不写问句', async () => {
  for (const f of ['index.js', 'common.js', 'orbit.js', 'land.js', 'crops.js', 'scenes/s1-orbit.js', 'scenes/s2-shadow.js', 'scenes/s3-farm.js']) { const s = read(f); assert.doesNotMatch(s, /guess|\bgame\b|揭晓|答案|得 1 分|红队|蓝队/, f); for (const m of s.matchAll(/(?:title|question): '([^']*)'/g)) { assert.doesNotMatch(m[1], /[？?]/, m[1]); for (const l of m[1].split('\\n')) if (m[1].includes('\\n')) assert.ok(l.length <= 10, l); } }
});
