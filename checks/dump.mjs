// 导出核对知识点用的材料：把成品合集从头走到尾，记下每一步显示的全部文字并截图；
// 另外从源码里抽出所有带中文的字符串（点了按钮、拖了滑块以后才显示的文字也在里面）。只读，不改任何东西。
// 用法：node checks/dump.mjs <输出目录> <dist 里的合集>...
//   每个合集写到 <输出目录>/<课件名>/：
//     steps.md    每一步默认状态下的标题、讲解、控件文字、画面标注、平面图上的文字，按出现顺序
//     strings.md  课件源码里全部带中文的字符串，带文件名和行号
//     shots/      每一步一张默认画面（-a）和一张平面图（-b，有平面图时）
// 一次只开一个浏览器，走 scripts/browser.mjs 的 open()（受全机限流管）。
import { open, sleep } from '../scripts/browser.mjs';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, ...files] = process.argv.slice(2);
const SHOT = 0.6; // 截图 1152×648

const grab = () => {
  const q = (s) => document.querySelector(s);
  const clean = (s) => String(s || '').replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
  const seen = (e) => { for (let p = e; p && p.nodeType === 1; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || parseFloat(c.opacity) < 0.05) return false; } return true; };
  const uniq = (a) => [...new Set(a.filter(Boolean))];
  const svgTexts = (box) => uniq([...box.querySelectorAll('svg text')].filter(seen).map((t) => clean(t.textContent)));
  const brief = q('aside.brief'), ctrl = q('aside.brief .ctrl'), ui = q('.stage-ui'), sheet = q('.sheet'), lab = q('.layer-labels'), bar = q('nav.bar');
  const sheetOn = !!sheet && sheet.classList.contains('show');
  const parts = ui ? [...ui.children].filter((e) => e !== sheet && seen(e)) : [];
  const seg = bar.querySelector('.seg');
  return {
    scene: clean((q('.brief-scene') || {}).textContent), title: clean((brief.querySelector('h1') || {}).textContent),
    body: clean((q('.brief-text') || {}).innerText), ctrl: clean(ctrl ? ctrl.innerText : ''), ctrlSvg: ctrl ? svgTexts(ctrl) : [],
    labels: lab ? uniq([...lab.querySelectorAll('*')].filter((e) => !e.children.length && seen(e)).map((e) => clean(e.textContent))) : [],
    ui: uniq(parts.map((e) => clean(e.innerText))), uiSvg: uniq(parts.flatMap(svgTexts)),
    sheetOn, sheet: sheetOn ? clean(sheet.innerText) : '', sheetSvg: sheetOn ? svgTexts(sheet) : [],
    hasFlat: !!seg && getComputedStyle(seg).display !== 'none',
    next: [...bar.querySelectorAll('button.primary')].map((b) => b.textContent.trim())[0] || '',
  };
};
const call = (f) => '(' + f.toString() + ')()';
const onStep = (p) => `[...document.querySelectorAll(".dots > i")].findIndex((d) => d.classList.contains("on")) === ${p}`;
const inCover = 'document.getElementById("app").classList.contains("in-cover")';
const one = (s) => String(s || '').replace(/\n/g, ' ⏎ ');
const list = (a) => a.map((x) => one(x)).join('｜');

/** 从 JS 源码里抽出带中文的字符串：跳过注释；模板字符串整段保留 */
function cjkStrings(src) {
  const res = [], n = src.length, has = (s) => /[\u3400-\u9fff]/.test(s);
  let i = 0, line = 1;
  const readTemplate = () => { // 从反引号之后开始，返回结束位置
    while (i < n) {
      const c = src[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { i++; return; }
      if (c === '\n') line++;
      if (c === '$' && src[i + 1] === '{') { i += 2; let depth = 1; while (i < n && depth) { const d = src[i]; if (d === '\n') line++; if (d === '{') depth++; else if (d === '}') depth--; else if (d === '`') { i++; readTemplate(); continue; } else if (d === '"' || d === "'") { i++; while (i < n && src[i] !== d && src[i] !== '\n') { if (src[i] === '\\') i++; i++; } } i++; } continue; }
      i++;
    }
  };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
    if (c === '"' || c === "'") {
      const at = line, a = ++i;
      while (i < n && src[i] !== c && src[i] !== '\n') { if (src[i] === '\\') i++; i++; }
      const s = src.slice(a, i); i++;
      if (has(s)) res.push([at, s]);
      continue;
    }
    if (c === '`') { const at = line, a = ++i; readTemplate(); const s = src.slice(a, i - 1); if (has(s)) res.push([at, s]); continue; }
    i++;
  }
  return res;
}
function walkDir(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || ['node_modules', 'tools', 'raw'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkDir(p, acc); else acc.push(p);
  }
  return acc;
}
function stringsOf(folder) {
  const dir = path.join(root, 'courseware', folder);
  let md = `# ${folder} 源码里全部带中文的字符串\n\n每行：行号 + 字符串原文（HTML 标签和 \${…} 照原样）。点了按钮、拖了滑块以后才显示的文字也在这里。\n`;
  for (const f of walkDir(dir).sort()) {
    const rel = path.relative(root, f), size = statSync(f).size;
    if (/\.js$/.test(f) && size < 600000) {
      const items = cjkStrings(readFileSync(f, 'utf8'));
      if (!items.length) continue;
      md += `\n## ${rel}\n\n`;
      const seenS = new Set();
      for (const [ln, s] of items) { const t = s.replace(/\s+/g, ' ').trim(); if (seenS.has(t)) continue; seenS.add(t); md += `- ${ln}: ${t.length > 900 ? t.slice(0, 900) + '…（太长，看源码）' : t}\n`; }
    } else if (/\.json$/.test(f) && size < 300000 && path.basename(f) !== 'package.json') {
      const got = [...new Set((readFileSync(f, 'utf8').match(/"(?:[^"\\\n]|\\.)*[\u3400-\u9fff](?:[^"\\\n]|\\.)*"/g) || []))];
      if (!got.length) continue;
      md += `\n## ${rel}（数据文件里的中文，共 ${got.length} 条${got.length > 400 ? '，只列前 400 条' : ''}）\n\n${got.slice(0, 400).join(' ')}\n`;
    }
  }
  return md;
}

for (const f of files) {
  const id = path.basename(f, '.html'), num = id.slice(0, 2);
  const folder = readdirSync(path.join(root, 'courseware')).find((d) => d.startsWith(num + '-'));
  const dir = path.join(out, id), shots = path.join(dir, 'shots');
  mkdirSync(shots, { recursive: true });
  const course = JSON.parse(readFileSync(path.join(root, 'courseware', folder, 'course.json'), 'utf8'));
  let md = `# ${id}（${course.title || ''}）\n\n源码：courseware/${folder}/　成品：${f}\n\ncourse.json：\n\n\`\`\`json\n${JSON.stringify(course, null, 1)}\n\`\`\`\n\n以下是成品每一步在默认状态下显示的文字（没有点任何按钮、没有拖动）。“⏎”表示换行，“｜”分隔并列的几项。\n`;
  let b, steps = 0, imgs = 0; const t0 = Date.now(), notes = [];
  try {
    b = await open(path.join(root, f), { width: 1920, height: 1080, scale: 1 });
    await b.until('document.querySelector(".fatal") || (document.querySelector("nav.bar") && document.querySelector(".cover .sub") && document.querySelector(".cover .sub").textContent !== "正在打开……")', 90000);
    const cover = await b.evaluate('({ h1: document.querySelector(".cover h1").textContent, sub: document.querySelector(".cover .sub").textContent, credit: (document.querySelector(".cover .credit") || {}).textContent || "", cards: [...document.querySelectorAll(".cover.show .cover-card")].map((c) => c.innerText.replace(/\\s*\\n\\s*/g, " — ")) })');
    md += `\n## 封面\n\n- 标题：${one(cover.h1)}　副标题：${one(cover.sub)}\n- 场景卡片：${list(cover.cards)}\n- 封面底部的说明：${one(cover.credit)}\n`;
    await sleep(500); await b.shot(path.join(shots, 'cover.jpg'), SHOT); imgs++;
    const p0 = await b.evaluate('(() => { const r = document.querySelector(".cover.show .cover-card").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()');
    await b.tap(...p0);
    for (let s = 0; s < cover.cards.length; s++) {
      await b.until('!' + inCover + ' && document.querySelectorAll(".dots > i").length > 0 && document.querySelector(".brief-scene")', 40000);
      await b.until(onStep(0), 20000);
      const n = await b.evaluate('document.querySelectorAll(".dots > i").length');
      md += `\n## 场景 ${s + 1}：${await b.evaluate('document.querySelector(".brief-scene").textContent')}（共 ${n} 步）\n`;
      for (let p = 0; p < n; p++) {
        await b.until(onStep(p), 20000);
        await sleep(p === 0 ? 1500 : 800);
        const a = await b.evaluate(call(grab)), tag = `s${s + 1}-${String(p + 1).padStart(2, '0')}`;
        await b.shot(path.join(shots, tag + '-a.jpg'), SHOT); imgs++;
        md += `\n### 场景 ${s + 1} 第 ${p + 1} 步：${one(a.title)}\n\n- 讲解：${one(a.body)}\n`;
        if (a.ctrl) md += `- 控件区的文字：${one(a.ctrl)}\n`;
        if (a.ctrlSvg.length) md += `- 控件区图里的字：${list(a.ctrlSvg)}\n`;
        if (a.labels.length) md += `- 画面上的标注：${list(a.labels)}\n`;
        if (a.ui.length) md += `- 画面上的其他文字：${list(a.ui)}\n`;
        if (a.uiSvg.length) md += `- 画面上图里的字：${list(a.uiSvg)}\n`;
        if (a.sheetOn) md += `- 这一步默认就显示平面图：${one(a.sheet)}${a.sheetSvg.length ? '　图里的字：' + list(a.sheetSvg) : ''}\n`;
        let shotB = '';
        if (a.hasFlat) {
          try {
            await b.tapText('平面图'); await sleep(700);
            const fl = await b.evaluate(call(grab));
            await b.shot(path.join(shots, tag + '-b.jpg'), SHOT); imgs++; shotB = `、shots/${tag}-b.jpg（平面图）`;
            const bits = [];
            if (fl.sheetOn && (fl.sheet || fl.sheetSvg.length)) bits.push(`纸面上的文字：${one(fl.sheet) || '（无）'}${fl.sheetSvg.length ? '　图里的字：' + list(fl.sheetSvg) : ''}`);
            if (list(fl.labels) !== list(a.labels) && fl.labels.length) bits.push('标注：' + list(fl.labels));
            if (list(fl.ui) !== list(a.ui) && fl.ui.length) bits.push('其他文字：' + list(fl.ui));
            if (list(fl.uiSvg) !== list(a.uiSvg) && fl.uiSvg.length) bits.push('图里的字：' + list(fl.uiSvg));
            if (fl.body !== a.body) bits.push('讲解变成：' + one(fl.body));
            if (fl.ctrl !== a.ctrl && fl.ctrl) bits.push('控件区变成：' + one(fl.ctrl));
            md += `- 切到平面图以后：${bits.length ? bits.join('；') : '文字和立体图一样，只是画面换成平面图（见截图）'}\n`;
            await b.tapText('立体图'); await sleep(300);
          } catch (e) { notes.push(`场景${s + 1}第${p + 1}步：平面图按钮点不到（${String(e.message || e).slice(0, 40)}）`); md += `- 这一步平面图按钮不可用\n`; }
        } else md += `- 这一步没有平面图切换\n`;
        md += `- 截图：shots/${tag}-a.jpg（默认画面）${shotB}\n`;
        steps++;
        await b.tapText(a.next);
      }
    }
    await b.until(inCover, 20000);
    if (b.errors.length) notes.push('导出过程中页面报错 ' + b.errors.length + ' 条：' + b.errors.slice(0, 2).join(' ‖ ').slice(0, 200));
  } catch (e) { notes.push('中断：' + String(e.message || e).replace(/\s+/g, ' ').slice(0, 200)); }
  finally { if (b) await b.close().catch(() => {}); }
  if (notes.length) md += `\n## 导出时的备注\n\n${notes.map((x) => '- ' + x).join('\n')}\n`;
  writeFileSync(path.join(dir, 'steps.md'), md);
  const str = stringsOf(folder);
  writeFileSync(path.join(dir, 'strings.md'), str);
  console.log((notes.some((x) => x.startsWith('中断')) ? '✗ ' : '✓ ') + id + '｜' + steps + ' 步｜截图 ' + imgs + ' 张｜steps.md ' + Math.round(md.length / 1000) + ' 千字｜strings.md ' + Math.round(str.length / 1000) + ' 千字｜' + Math.round((Date.now() - t0) / 1000) + ' 秒' + (notes.length ? '｜备注 ' + notes.length + ' 条' : ''));
  for (const x of notes.slice(0, 5)) console.log('    · ' + x);
}
