// 自由操作检查：每个场景从封面进入，每一步把看得见的按钮都点一遍、滑块都拖一遍，
// 再在画面上拖动、滚轮缩放、点“重置”，看有没有报错、有没有被带到别的地方。不判断画面内容对不对。
// 用法：node poke.mjs <输出目录> <dist 里的合集>...
import { open, sleep } from '../scripts/browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, ...files] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const targets = () => {
  const q = (s) => document.querySelector(s);
  const shown = (e) => {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility !== 'visible') return false;
    for (let p = e; p && p.nodeType === 1; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || parseFloat(c.opacity) < 0.05) return false; }
    return true;
  };
  const barEl = q('nav.bar'), bar = barEl.getBoundingClientRect();
  const ok = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= bar.top + 2; };
  const center = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 12)]; };
  const btn = (box, max) => [...box.querySelectorAll('button')].filter((e) => !e.disabled && !e.closest('.sheet') && shown(e) && ok(e)).slice(0, max).map(center);
  const sliders = [...document.querySelectorAll('aside.brief .slider-track, .stage-ui .slider-track')].filter((e) => shown(e) && ok(e)).slice(0, 3)
    .map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + r.height / 2), Math.round(r.width)]; });
  const known = ['目录', '上一步', '下一步', '下一场景', '回目录', '从头再来', '立体图', '平面图', '重置', '全屏', '退出'];
  const label = [...barEl.querySelectorAll('button')].filter((e) => shown(e) && !known.includes(e.textContent.trim())).map(center)[0] || null;
  const seg = barEl.querySelector('.seg');
  const flatBtn = [...barEl.querySelectorAll('button')].filter((e) => e.textContent.trim() === '平面图' && shown(e) && e.offsetParent)[0];
  return {
    brief: btn(q('aside.brief'), 8), stage: btn(q('.stage-ui'), 5), sliders, label, hasFlat: !!flatBtn && !!seg && getComputedStyle(seg).display !== 'none',
    scene: (q('.brief-scene') || {}).textContent || '', step: [...document.querySelectorAll('.dots > i')].findIndex((d) => d.classList.contains('on')),
    steps: document.querySelectorAll('.dots > i').length, cover: document.getElementById('app').classList.contains('in-cover'),
  };
};
const call = (f) => '(' + f.toString() + ')()';
const inCover = 'document.getElementById("app").classList.contains("in-cover")';
const short = (x) => String(x).replace(/\s+/g, ' ').slice(0, 150);

let okFiles = 0;
for (const f of files) {
  const id = path.basename(f, '.html');
  const res = { file: f, id, problems: [], taps: 0, drags: 0, steps: 0 };
  const bad = (where, what) => res.problems.push(where + '：' + what);
  const t0 = Date.now();
  let b;
  try {
    b = await open(path.join(root, f), { width: 1920, height: 1080, scale: 0.5 });
    await b.until('document.querySelector(".fatal") || (document.querySelector("nav.bar") && document.querySelector(".cover .sub") && document.querySelector(".cover .sub").textContent !== "正在打开……")', 90000);
    const fatal = await b.evaluate('(document.querySelector(".fatal") || {}).textContent || ""');
    if (fatal) throw new Error('页面提示：' + short(fatal));
    const cards = await b.evaluate('document.querySelectorAll(".cover.show .cover-card").length');
    for (let s = 0; s < cards; s++) {
      await b.until(inCover, 20000);
      const pc = await b.evaluate('(() => { const r = document.querySelectorAll(".cover.show .cover-card")[' + s + '].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()');
      await b.tap(...pc);
      await b.until('!' + inCover + ' && document.querySelectorAll(".dots > i").length > 0 && document.querySelector(".brief-scene")', 40000);
      await sleep(700);
      const first = await b.evaluate(call(targets));
      const n = first.steps, sceneName = first.scene;
      let lost = false;
      for (let p = 0; p < n && !lost; p++) {
        const where = '场景' + (s + 1) + '第' + (p + 1) + '步';
        const e0 = b.errors.length;
        await sleep(350);
        const t = await b.evaluate(call(targets));
        const done = [];
        for (const [x, y, name] of [...t.brief, ...t.stage]) { await b.tap(x, y); res.taps++; done.push(name); await sleep(80); }
        for (const [l, y, w] of t.sliders) { await b.drag(l + w * 0.15, y, l + w * 0.85, y, 5); await b.drag(l + w * 0.85, y, l + w * 0.4, y, 4); res.drags++; }
        await b.drag(1100, 450, 1320, 540, 6); res.drags++;
        await b.wheel(1250, 480, -240); await b.wheel(1250, 480, 240);
        if (p === 0) {
          await b.pinch(1250, 480, 60, 140, 6); await b.pinch(1250, 480, 140, 60, 6);
          if (t.label) { await b.tap(t.label[0], t.label[1]); await sleep(150); await b.tap(t.label[0], t.label[1]); await sleep(100); }
          if (t.hasFlat) { try { await b.tapText('平面图'); await sleep(350); await b.tap(1250, 480); await b.drag(1100, 450, 1300, 520, 5); await b.tapText('立体图'); await sleep(200); } catch (e) { bad(where, '平面图 ' + short(e.message)); } }
        }
        try { await b.tapText('重置'); } catch (e) { bad(where, '点不到“重置”'); }
        await sleep(250);
        res.steps++;
        const errs = b.errors.slice(e0);
        if (errs.length) bad(where, '报错 ' + errs.slice(0, 2).map(short).join(' ‖ ') + '（点过：' + done.join('、') + '）');
        const now = await b.evaluate(call(targets));
        if (now.cover || now.scene !== sceneName || now.step !== p) {
          bad(where, '操作后离开了这一步（现在：' + (now.cover ? '封面' : now.scene + ' 第' + (now.step + 1) + '步') + '；点过：' + done.join('、') + '）');
          lost = true; break;
        }
        if (p < n - 1) { await b.tapText('下一步'); await b.until(`[...document.querySelectorAll(".dots > i")].findIndex((d) => d.classList.contains("on")) === ${p + 1}`, 20000); }
      }
      if (!(await b.evaluate(inCover))) { await b.tapText('目录'); }
      await b.until(inCover, 20000);
    }
    res.errors = b.errors.slice();
    const outside = b.requests.filter((u) => !u.startsWith('file://'));
    if (outside.length) bad('网络', '向外请求 ' + outside.slice(0, 3).join(' '));
  } catch (e) {
    bad('中断', short(e.message || e));
    if (b) { res.errors = b.errors.slice(); await b.shot(path.join(out, id + '.fail.jpg'), 0.5).catch(() => {}); }
  } finally { if (b) await b.close().catch(() => {}); }
  res.ms = Date.now() - t0;
  writeFileSync(path.join(out, id + '.json'), JSON.stringify(res, null, 1));
  if (!res.problems.length) okFiles++;
  console.log((res.problems.length ? '✗ ' : '✓ ') + id + '｜' + res.steps + ' 步｜点了 ' + res.taps + ' 次按钮，拖了 ' + res.drags + ' 次｜报错 ' + (res.errors || []).length + '｜' + Math.round(res.ms / 1000) + ' 秒');
  for (const p of res.problems.slice(0, 10)) console.log('    ⚠ ' + p);
  if (res.problems.length > 10) console.log('    … 另有 ' + (res.problems.length - 10) + ' 条，见 ' + id + '.json');
}
console.log('—— 本批 ' + okFiles + '/' + files.length + ' 个没有发现问题');
