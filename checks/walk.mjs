// 逐步走查：把成品从头走到最后一步，记录每一步的报错、出题字样、问句标题、控件出界，并截缩略图。
// 用法：node walk.mjs <输出目录> <full|solo> <dist 里的文件>...
//   full：合集。从封面进第一个场景，每一步切一次平面图，用“下一场景”一路走到“回目录”。
//   solo：单个知识点文件。打开就进入场景，走完每一步，不切平面图、不截图。
// 一次只开一个浏览器，全部通过 scripts/browser.mjs 的 open()（受全机限流管）。
import { open, sleep, OLD_CHROME } from '../scripts/browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, mode, ...files] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const full = mode === 'full';
// 环境：WALK_BROWSER=webkit｜WALK_OLD=1（近似旧版 Chrome）｜WALK_SIZE=1440x900｜WALK_TOUCH=0（只用鼠标）｜WALK_SHOTS=0（不截图）
const E = process.env, [VW, VH] = (E.WALK_SIZE || '1920x1080').split('x').map(Number);
const OPT = { width: VW, height: VH, scale: 0.5, browser: E.WALK_BROWSER || 'chrome', init: E.WALK_OLD ? OLD_CHROME : '', touch: E.WALK_TOUCH !== '0' };
const SHOTS = E.WALK_SHOTS !== '0';

const collect = () => {
  const q = (s) => document.querySelector(s);
  const W = innerWidth, H = innerHeight;
  const shown = (e) => {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility !== 'visible') return false;
    for (let p = e; p && p.nodeType === 1; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || parseFloat(c.opacity) < 0.05) return false; }
    return true;
  };
  const name = (e) => String((e.textContent || '').trim() || e.getAttribute('aria-label') || e.className || e.tagName).replace(/\s+/g, ' ').slice(0, 16);
  const barEl = q('nav.bar'), brief = q('aside.brief'), stageUi = q('.stage-ui'), ctrl = q('aside.brief .ctrl');
  const bar = barEl.getBoundingClientRect();
  const layout = [], small = [];
  for (const box of [brief, barEl, stageUi]) {
    for (const e of box.querySelectorAll('button, input, select, .slider-track')) {
      if (!shown(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.left < -2 || r.top < -2 || r.right > W + 2 || r.bottom > H + 2) layout.push('出界：' + name(e));
      else if (box !== barEl && r.bottom > bar.top + 3 && r.top < bar.bottom - 3) layout.push('压到操作条：' + name(e));
      if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 60 * Math.min(W / 1920, H / 1080) - 0.5) small.push(name(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    }
  }
  const cr = ctrl.getBoundingClientRect(), txt = q('.brief-text');
  if (ctrl.children.length && cr.height > 0 && cr.bottom > bar.top + 3) layout.push('控件区低于操作条上沿 ' + Math.round(cr.bottom - bar.top) + 'px');
  if (txt && ctrl.children.length) { const xr = txt.getBoundingClientRect(); if (xr.height > 0 && xr.bottom > cr.top + 3) layout.push('讲解文字压到控件 ' + Math.round(xr.bottom - cr.top) + 'px'); }
  if (brief.scrollHeight > brief.clientHeight + 3) layout.push('讲解栏内容超高 ' + (brief.scrollHeight - brief.clientHeight) + 'px');
  const text = [brief, stageUi, q('.layer-labels')].map((e) => (e ? e.innerText : '')).join('\n');
  const quiz = text.match(/揭晓|计分|红队|蓝队|得分|抢答|答对|答错|正确答案|猜一猜|猜猜|选一选|考考|小测|练一练|你选|判断对错|对战|比赛|挑战/g) || [];
  if (q('.guess-opt')) quiz.push('guess 卡片');
  const title = (brief.querySelector('h1') || {}).textContent || '';
  const body = (txt || {}).innerText || '';
  const seg = barEl.querySelector('.seg');
  const next = [...barEl.querySelectorAll('button.primary')].map((b) => b.textContent.trim())[0] || '';
  return {
    title: title.replace(/\s+/g, ' '), bodyLen: body.length, ask: /[？?]/.test(title), bodyAsk: (body.match(/[？?]/g) || []).length,
    ctrl: ctrl.children.length, hasFlat: !!seg && getComputedStyle(seg).display !== 'none', layout, small, quiz: [...new Set(quiz)], next,
    canvases: document.querySelectorAll('canvas').length,
  };
};
const flatInfo = () => { const s = document.querySelector('.sheet'), a = document.getElementById('app'); return { show: s.classList.contains('show'), paper: a.classList.contains('on-paper'), kids: s.children.length }; };
const call = (f) => '(' + f.toString() + ')()';
const onStep = (p) => `[...document.querySelectorAll(".dots > i")].findIndex((d) => d.classList.contains("on")) === ${p}`;
const inCover = 'document.getElementById("app").classList.contains("in-cover")';

let grand = { files: 0, ok: 0 };
for (const f of files) {
  const id = path.basename(f, '.html');
  const res = { file: f, id, mode, scenes: [], problems: [] };
  const t0 = Date.now();
  let b;
  const bad = (where, what) => res.problems.push(where + '：' + what);
  try {
    b = await open(path.join(root, f), OPT);
    await b.until('document.querySelector(".fatal") || (document.querySelector("nav.bar") && document.querySelector(".cover .sub") && document.querySelector(".cover .sub").textContent !== "正在打开……")', 90000);
    const fatal = await b.evaluate('(document.querySelector(".fatal") || {}).textContent || ""');
    if (fatal) throw new Error('页面提示：' + fatal.replace(/\s+/g, ' ').slice(0, 90));
    res.title = await b.evaluate('document.title');
    res.loadMs = Date.now() - t0;
    let sceneCount = 1;
    if (full) {
      res.cover = await b.evaluate('({ h1: document.querySelector(".cover h1").textContent, sub: document.querySelector(".cover .sub").textContent, credit: document.querySelector(".cover .credit").textContent, cards: [...document.querySelectorAll(".cover.show .cover-card")].map((c) => ({ name: c.querySelector("b").textContent, note: c.querySelector("span").textContent })) })');
      sceneCount = res.cover.cards.length;
      if (!sceneCount) throw new Error('封面上没有场景卡片');
      for (const [i, c] of res.cover.cards.entries()) if (/[？?]/.test(c.note)) bad('封面卡片' + (i + 1), '说明是问句「' + c.note + '」');
      if (SHOTS) await b.shot(path.join(out, id + '.cover.jpg'), 0.5);
      const p0 = await b.evaluate('(() => { const r = document.querySelector(".cover.show .cover-card").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()');
      await b.tap(...p0);
    }
    for (let s = 0; s < sceneCount; s++) {
      await b.until('!' + inCover + ' && document.querySelectorAll(".dots > i").length > 0 && document.querySelector(".brief-scene")', 40000);
      await b.until(onStep(0), 20000);
      const n = await b.evaluate('document.querySelectorAll(".dots > i").length');
      const scene = { name: await b.evaluate('document.querySelector(".brief-scene").textContent'), steps: [] };
      res.scenes.push(scene);
      const mid = Math.floor(n / 2);
      for (let p = 0; p < n; p++) {
        const where = '场景' + (s + 1) + '第' + (p + 1) + '步';
        await b.until(onStep(p), 20000);
        const e0 = b.errors.length;
        await sleep(p === 0 ? (full ? 1600 : 900) : (full ? 800 : 450));
        const info = await b.evaluate(call(collect));
        if (SHOTS && full && p === 0) { await b.shot(path.join(out, id + '.' + (s + 1) + '.a.jpg'), 0.5); }
        if (full && info.hasFlat) {
          try {
            await b.tapText('平面图'); await sleep(450);
            info.flat = await b.evaluate(call(flatInfo));
            if (SHOTS && p === mid) await b.shot(path.join(out, id + '.' + (s + 1) + '.b.jpg'), 0.5);
            await b.tapText('立体图'); await sleep(250);
          } catch (e) { bad(where, '切换平面图失败 ' + String(e.message || e).slice(0, 60)); }
        } else if (SHOTS && full && p === mid) { await b.shot(path.join(out, id + '.' + (s + 1) + '.b.jpg'), 0.5); }
        info.errors = b.errors.slice(e0);
        scene.steps.push(info);
        if (info.errors.length) bad(where, '报错 ' + info.errors.map((x) => String(x).replace(/\s+/g, ' ').slice(0, 140)).slice(0, 2).join(' ‖ '));
        if (info.quiz.length) bad(where, '出题字样 ' + info.quiz.join('、') + '（标题「' + info.title + '」）');
        if (info.ask) bad(where, '标题是问句「' + info.title + '」');
        if (info.layout.length) bad(where, [...new Set(info.layout)].slice(0, 4).join('；'));
        if (!info.title) bad(where, '没有标题');
        const last = p === n - 1;
        const want = !last ? '下一步' : !full ? '从头再来' : s === sceneCount - 1 ? '回目录' : '下一场景';
        if (info.next !== want) bad(where, '翻页按钮写的是「' + info.next + '」，应为「' + want + '」');
        await b.tapText(info.next || want);
      }
    }
    if (full) {
      await b.until(inCover, 20000);
      // 再从封面直接进最后一个场景，然后回目录：检查不按顺序进入也正常
      const e0 = b.errors.length;
      await sleep(500);
      const pl = await b.evaluate('(() => { const c = [...document.querySelectorAll(".cover.show .cover-card")].pop().getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2]; })()');
      await b.tap(...pl);
      await b.until('!' + inCover, 20000); await sleep(900);
      await b.tapText('目录'); await b.until(inCover, 20000);
      if (b.errors.length > e0) bad('从封面直接进最后一个场景', '报错 ' + b.errors.slice(e0).map((x) => String(x).slice(0, 140)).slice(0, 2).join(' ‖ '));
    } else {
      await b.until(onStep(0), 20000); await sleep(400);
    }
    res.errors = b.errors.slice();
    res.requests = b.requests.slice();
    const outside = res.requests.filter((u) => !u.startsWith('file://'));
    if (outside.length) bad('网络', '向外请求 ' + outside.slice(0, 3).join(' '));
    if (res.requests.filter((u) => u.startsWith('file://')).length !== 1) bad('网络', '读了 ' + res.requests.length + ' 个本地文件（应只有它自己）');
  } catch (e) {
    bad('中断', String(e.message || e).replace(/\s+/g, ' ').slice(0, 200));
    if (b) { res.errors = b.errors.slice(); await b.shot(path.join(out, id + '.fail.jpg'), 0.5).catch(() => {}); }
  } finally { if (b) await b.close().catch(() => {}); }
  res.ms = Date.now() - t0;
  const steps = res.scenes.reduce((a, s) => a + s.steps.length, 0);
  const smalls = new Set(res.scenes.flatMap((s) => s.steps.flatMap((x) => x.small)));
  const flats = res.scenes.reduce((a, s) => a + s.steps.filter((x) => x.hasFlat).length, 0);
  const asks = res.scenes.reduce((a, s) => a + s.steps.reduce((k, x) => k + x.bodyAsk, 0), 0);
  res.summary = { scenes: res.scenes.length, steps, flats, smalls: [...smalls], bodyAsk: asks };
  writeFileSync(path.join(out, id + '.json'), JSON.stringify(res, null, 1));
  grand.files++; if (!res.problems.length) grand.ok++;
  console.log((res.problems.length ? '✗ ' : '✓ ') + id + '｜' + res.scenes.length + ' 个场景 ' + steps + ' 步' + (full ? '，其中 ' + flats + ' 步切了平面图' : '') + '｜报错 ' + (res.errors || []).length + '｜小于 60px 的按钮 ' + smalls.size + ' 种｜讲解里的问号 ' + asks + '｜' + Math.round(res.ms / 1000) + ' 秒');
  for (const p of res.problems.slice(0, 12)) console.log('    ⚠ ' + p);
  if (res.problems.length > 12) console.log('    … 另有 ' + (res.problems.length - 12) + ' 条，见 ' + id + '.json');
}
console.log('—— 本批 ' + grand.ok + '/' + grand.files + ' 个没有发现问题');
