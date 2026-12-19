// 无界面检查：把每个场景的每一步、每个按钮、每根滑条都操作一遍，记录报错、网络请求和版面问题。
// 用法：node courseware/08-rivers/tools/check.mjs 环境 [截图文件夹]    环境：touch | mouse | webkit | old | solo
import { readdirSync } from 'node:fs';
import { open, sleep, OLD_CHROME } from '../../../scripts/browser.mjs';
const [env = 'touch', out] = process.argv.slice(2), root = new URL('../../../dist/', import.meta.url).pathname;
const OPT = { touch: {}, mouse: { touch: false, width: 1440, height: 900 }, webkit: { browser: 'webkit', width: 1440, height: 900 }, old: { init: OLD_CHROME, width: 1366, height: 768 }, solo: {} }[env];
const files = env === 'solo' ? readdirSync(root + '知识点').filter((f) => f.startsWith('08-')).map((f) => root + '知识点/' + f) : [root + '08-河流.html'];
const LAYOUT = `(() => { const R = parseFloat(getComputedStyle(document.documentElement).fontSize), P = [], see = (e) => e.offsetParent && getComputedStyle(e).visibility === 'visible', t = document.querySelector('.brief-text'), c = document.querySelector('.ctrl'), h1 = document.querySelector('.brief h1');
  const top = t && t.textContent.trim() ? t : h1; if (top && c && c.getBoundingClientRect().height && top.getBoundingClientRect().bottom > c.getBoundingClientRect().top + 2) P.push('讲解和控件重叠');
  for (const b of document.querySelectorAll('.brief button, .bar button')) if (see(b)) { const r = b.getBoundingClientRect(); if (Math.min(r.height, r.width) / R < 6.2) P.push('按钮太小 ' + b.textContent); if (b.scrollWidth > b.clientWidth + 2) P.push('按钮文字放不下 ' + b.textContent); }
  for (const e of document.querySelectorAll('.brief *, .stage-ui *:not(svg *), .layer-labels *')) if (see(e) && !e.closest('.hide') && (!e.closest('.label') || +getComputedStyle(e.closest('.label')).opacity > .5) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { const f = parseFloat(getComputedStyle(e).fontSize) / R, r = e.getBoundingClientRect(); if (f < 2.79) P.push('字太小 ' + f.toFixed(1) + ' ' + e.textContent); if (r.right > innerWidth + 1 || r.left < -1) P.push('出界 ' + e.textContent.slice(0, 12)); }
  for (const e of document.querySelectorAll('.stage-ui svg text')) if (see(e.closest('div')) && (!e.closest('.sheet') || document.querySelector('.on-paper'))) { const r = e.getBoundingClientRect(), p = e.closest('svg').getBoundingClientRect(); if (r.width && (r.right > p.right + 1 || r.left < p.left - 1 || r.bottom > p.bottom + r.height * .35)) P.push('图上的字出界 ' + e.textContent); if (r.width && r.height / R < 2.6) P.push('图上的字太小 ' + e.textContent); }
  return [...new Set(P)]; })()`;
let bad = 0; const said = new Set(), say = (k, list) => list.forEach((m) => { const s = `${k} ${m}`; if (!said.has(s)) { said.add(s); bad++; console.log('  ' + s); } });
for (const file of files) {
  const b = await open(file, OPT), n = file.split('/').pop(); await b.until('window.__lesson ? __lesson.shell.ready : document.querySelector(".brief h1")'); const solo = env === 'solo'; let steps = 0, acts = 0;
  if (!solo) { if (out) { await sleep(1800); await b.shot(`${out}/${env}-cover.jpg`, .5); } await b.evaluate('document.querySelector(".cover-card").click()'); }
  const key = () => b.evaluate('document.querySelector(".brief-scene").textContent + "/" + document.querySelector(".brief h1").textContent'), seen = new Set();
  for (;;) {
    await b.until('document.querySelector(".ctrl") && !document.querySelector(".cover.show")'); await sleep(700); const k = await key(), short = k.replace(/\s/g, ''); if (seen.has(k)) break; seen.add(k); steps++; say(short, await b.evaluate(LAYOUT));
    // 滑条：拖到两头
    const tracks = await b.evaluate(`[...document.querySelectorAll('.ctrl .slider-track')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top + r.height / 2]; })`);
    for (const [l, r, y] of tracks) { await b.drag(l + (r - l) * .5, y, r - 3, y, 6); await sleep(250); say(short, await b.evaluate(LAYOUT)); await b.drag(r - 4, y, l + 3, y, 6); await sleep(250); say(short, await b.evaluate(LAYOUT)); acts += 2; }
    // 场景 5：直接拖右岸的堤；场景 1：点地形，雨滴落下并计数
    const hand = () => b.evaluate(`(() => { const e = [...document.querySelectorAll('.label.hand svg')].pop(); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`), h0 = await hand();
    if (h0) { const wide = () => b.evaluate('window.__river.b'), w0 = await wide(), cx = await b.evaluate('innerWidth * .66'); const to = h0[0] + (h0[0] - cx) * .5; await b.drag(h0[0], h0[1], to, h0[1], 14); await sleep(300); const w1 = await wide(), h1 = await hand(); await b.drag(h1[0], h1[1], h1[0] - (h1[0] - cx) * .5, h1[1], 14); await sleep(300); const w2 = await wide(); acts += 2; console.log(`  拖堤：${w0.toFixed(0)} → ${w1.toFixed(0)} → ${w2.toFixed(0)} 米`); if (!(w1 > w0 && w2 < w1)) say(short, ['拖堤没有反应']); }
    if (short.includes('一滴雨')) { const n0 = await b.evaluate(`[...document.querySelectorAll('.tally b')].map(e => +e.textContent)`); for (const [i, [x, y]] of [[.82, .42], [.42, .42]].entries()) { await b.tap(...(await b.evaluate(`[innerWidth * ${x}, innerHeight * ${y}]`))); await b.until(`[...document.querySelectorAll('.tally b')].reduce((a, e) => a + +e.textContent, 0) > ${n0[0] + n0[1] + i}`).catch(() => say(short, ['点地形没有计数'])); } console.log('  落雨：流进海洋、没有流进海洋 =', await b.evaluate(`[...document.querySelectorAll('.tally b')].map(e => +e.textContent)`)); acts += 2; }
    // 按钮：一个个点，走两轮
    const count = async () => b.evaluate(`document.querySelectorAll('.ctrl button').length`);
    for (let turn = 0; turn < 2; turn++) for (let i = 0; i < await count(); i++) { const p = await b.evaluate(`(() => { const e = document.querySelectorAll('.ctrl button')[${i}]; if (!e || e.disabled || !e.offsetParent || getComputedStyle(e).pointerEvents === 'none') return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (p) { await b.tap(...p); acts++; await sleep(160); say(short, await b.evaluate(LAYOUT)); } }
    await sleep(1600); if (out) await b.shot(`${out}/${env}-${solo ? n.slice(0, 4) : 'a'}-${String(steps).padStart(2, '0')}.jpg`, env === 'touch' ? .5 : .6);
    // 平面图、重置；不应再有计分和揭晓答案
    if (await b.evaluate(`[...document.querySelectorAll('.bar button')].some(e => e.textContent.trim() === '平面图' && e.offsetParent)`)) { await b.tapText('平面图'); await sleep(350); say(short + '〔平面图〕', await b.evaluate(LAYOUT)); await b.tapText('立体图'); }
    if (await b.evaluate(`[...document.querySelectorAll('button')].some(e => /计分|揭晓/.test(e.textContent))`)) say(short, ['还有计分或揭晓答案的按钮']);
    await b.tapText('重置'); await sleep(300); say(short + '〔重置〕', await b.evaluate(LAYOUT));
    const next = await b.evaluate(`[...document.querySelectorAll('.bar button')].map(e => e.textContent.trim()).find(t => t === '下一步' || t === '下一场景') || ''`); if (!next || (solo && next === '下一场景')) break; if (next && !(await b.evaluate(`[...document.querySelectorAll('.bar button')].some(e => e.textContent.trim() === ${JSON.stringify(next)} && e.offsetParent && !e.disabled)`))) break; await b.tapText(next);
  }
  const e = [...new Set(b.errors)]; if (e.length) bad++; console.log(`${env} ${n}：${steps} 步，${acts} 次操作，报错 ${e.length}，请求 ${b.requests.length}`, e.slice(0, 5)); await b.close();
}
console.log(bad ? `有 ${bad} 处要看` : '全部正常'); process.exit(0);
