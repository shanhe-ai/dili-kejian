// 读取各课件的 course.json，生成目录页 dist/index.html（由 build.mjs 调用，对所有课件通用）。
// 只列出 dist/ 里已经打包好的文件，不会出现点不开的链接。
import { transform } from 'esbuild';
import { rmSync } from 'node:fs';
import { access, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(root, 'dist');
const REPO_URL = 'https://github.com/shanhe-ai/dili-kejian';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** 国产双核浏览器看到这两行会自动用“极速模式”（Chromium 内核）打开 */
export const HEAD = '<meta name="renderer" content="webkit">\n<meta name="force-rendering" content="webkit">';
/** 先写临时文件再改名：多个进程同时打包时，不会有人读到写了一半的文件。临时文件不放在 dist/ 里，打包被强行结束也不会在那里留下东西 */
const TMP = path.join(root, 'node_modules', '.cache', 'courseware'), writing = new Set();
process.on('exit', () => writing.forEach((t) => rmSync(t, { force: true })));
export async function save(file, text) {
  const t = path.join(TMP, `${process.pid}-${path.basename(file)}`);
  await mkdir(TMP, { recursive: true }); writing.add(t); await writeFile(t, text); await rename(t, file); writing.delete(t);
}
/** 目录页按这个顺序排；不在这里的册名排在最后 */
const BOOKS = ['七年级上册', '七年级下册', '八年级上册', '八年级下册', '高中必修第一册', '高中选择性必修1'];
const NUM = '一二三四五六七八九十';
/** “第三章 ……”“第十一节 ……”里的序号，认不出的排在最后 */
const order = (s) => {
  const m = /^第([一二三四五六七八九十]+)[章节]/.exec(s || ''); if (!m) return 99;
  const [a, b] = m[1].split('十'); return b === undefined ? NUM.indexOf(a) + 1 : (a ? NUM.indexOf(a) + 1 : 1) * 10 + (b ? NUM.indexOf(b) + 1 : 0);
};

/** 读并检查 course.json，补上编号 id、每个场景的显示名 title 和输出路径 out */
export async function readMeta(name, quiet) {
  const bad = (t) => { throw new Error(`courseware/${name}/course.json：${t}`); };
  const text = await readFile(path.join(root, 'courseware', name, 'course.json'), 'utf8').catch(() => bad('还没有这个文件'));
  let meta; try { meta = JSON.parse(text); } catch (e) { bad(`格式不对（${e.message}）`); }
  const id = (/^\d+/.exec(name) || [])[0] || bad('课件文件夹名要以编号开头，例如 02-map');
  if (!meta.output) bad('缺少 output');
  const book = meta.book || BOOKS[0];
  const scenes = (meta.scenes || []).map((s, i) => {
    if (!/^[\p{Script=Han}\d\- ]+$/u.test(s.name || '')) bad(`第 ${i + 1} 个场景的 name 只能用汉字、数字、短横线和空格（顿号等写在 title 里）`);
    if (!s.chapter || !s.section) bad(`“${s.name}”缺少 chapter 或 section`);
    return { ...s, book: s.book || book, no: `${id}-${i + 1}`, title: s.title || s.name, out: `知识点/${id}-${i + 1} ${s.name}.html` };
  });
  if (!scenes.length && !quiet) console.warn(`提醒：courseware/${name}/course.json 没有写 scenes，不会导出单个知识点文件`);
  return { ...meta, id, name: meta.name || meta.output.replace(/^\d+-|\.html$/g, ''), book, scenes };
}

const exists = (rel) => access(path.join(dist, rel)).then(() => true, () => false);
const group = (list, key) => { const m = new Map(); for (const x of list) m.set(key(x), [...(m.get(key(x)) || []), x]); return [...m]; };

export async function buildCatalog() {
  const file = path.join(dist, 'index.html');
  // 多个进程可能同时打包：写完再核对一次，确保新生成的文件也会列上
  let html = await render(true);
  for (let i = 0; i < 5; i++) { await save(file, html); const again = await render(false); if (again === html) break; html = again; }
  return file;
}

export async function renderCatalog({ filter = () => true, title = '中学地理可视化课件' } = {}) {
  return render(false, filter, title);
}

async function render(warn, filter = () => true, pageTitle = '中学地理可视化课件') {
  const dirs = (await readdir(path.join(root, 'courseware'), { withFileTypes: true })).filter((d) => d.isDirectory() && filter(d.name)).map((d) => d.name).sort();
  const sets = [], points = [];
  for (const d of dirs) {
    const meta = await readMeta(d, true).catch((e) => { if (warn) console.warn(`目录页跳过：${e.message}`); return null; }); // 别的课件可能正在制作
    if (!meta) continue;
    const ready = []; for (const s of meta.scenes) if (await exists(s.out)) ready.push({ ...s, courseName: meta.name });
    points.push(...ready);
    if (!await exists(meta.output)) continue;
    // 合集在它涉及的每一册、每一章各列一次
    const seen = new Set();
    for (const { book, chapter } of meta.scenes.length ? meta.scenes : [{ book: meta.book, chapter: '其他' }]) {
      const key = `${book}/${chapter}`; if (seen.has(key)) continue;
      seen.add(key); sets.push({ ...meta, book, chapter, total: meta.scenes.length });
    }
  }
  const link = (rel, cls, inner, extra = '') => `<a class="${cls}" href="${encodeURI(rel)}"${extra}>${inner}</a>`;
  const chapterHtml = (book, chapter) => {
    const its = sets.filter((x) => x.book === book && x.chapter === chapter), ps = points.filter((x) => x.book === book && x.chapter === chapter);
    return `<section class="chapter" data-chapter="${esc(chapter)}">
<div class="chapter-head"><h3>${esc(chapter)}</h3><div class="sets">${its.map((x) => link(x.output, 'set', `<b>《${esc(x.name)}》合集</b><span>${x.total ? `${x.total} 知识点 →` : '进入 →'}</span>`)).join('')}</div></div>
${group(ps, (p) => p.section).sort((a, b) => order(a[0]) - order(b[0])).map(([sec, list]) => `<div class="section"><h4>${esc(sec)}</h4><div class="points">${list.map((p) => link(p.out, 'point', `<i>${esc(p.no)}</i><b>${esc(p.title)}</b><span class="arr" aria-hidden="true">›</span>`, ` data-q="${esc(`${p.no} ${p.title} ${p.courseName || ''} ${sec} ${chapter} ${book}`)}"`)).join('')}</div></div>`).join('\n')}
</section>`;
  };
  const all = [...sets, ...points], rank = (b) => (BOOKS.indexOf(b) + 1 || 99);
  const groupedBooks = group(all, (x) => x.book).sort((a, b) => rank(a[0]) - rank(b[0]));
  const isSenior = (b) => b.startsWith('高中');
  const hasJunior = groupedBooks.some(([b]) => !isSenior(b)), hasSenior = groupedBooks.some(([b]) => isSenior(b));
  const uniqueSets = new Set(sets.map((x) => x.output)).size, totalPoints = points.length;
  const body = groupedBooks.map(([book, list]) => {
    const stage = isSenior(book) ? 'senior' : 'junior';
    const label = stage === 'senior' ? '高中' : '初中';
    return `<div class="book-group" data-stage="${stage}" data-book="${esc(book)}">
<div class="book-head"><span class="stage-tag ${stage}">${label}</span><h2>${esc(book)}</h2><span class="line"></span></div>
${[...new Set(list.map((x) => x.chapter))].sort((a, b) => order(a) - order(b)).map((c) => chapterHtml(book, c)).join('\n')}
</div>`;
  }).join('\n');
  const tabsHtml = (hasJunior && hasSenior)
    ? `<div class="tabs"><button type="button" class="tab on" data-stage="all">全部 (${uniqueSets})</button><button type="button" class="tab" data-stage="junior">初中地理</button><button type="button" class="tab" data-stage="senior">高中地理</button></div>`
    : `<div class="tabs"><button type="button" class="tab on" data-stage="all">全部 (${uniqueSets} 套 · ${totalPoints} 知识点)</button></div>`;
  const chipsHtml = groupedBooks.map(([book]) => `<button type="button" class="book-chip" data-book="${esc(book)}" data-stage="${isSenior(book) ? 'senior' : 'junior'}">${esc(book)}</button>`).join('');
  const credits = [...new Set(sets.map((x) => x.credit).filter(Boolean))].join('；');
  const css = await readFile(path.join(root, 'shared', 'catalog', 'catalog.css'), 'utf8');
  const { code } = await transform(css, { loader: 'css', minify: true, target: 'chrome80', charset: 'utf8' });
  const js = `(function(){var r=document.documentElement,b=document.getElementById('bigBtn'),q=document.getElementById('q'),clr=document.getElementById('qClear'),st='all',bk='all',stat=document.getElementById('stat'),empty=document.getElementById('empty');try{if(localStorage.getItem('dl_big')==='1'){r.classList.add('big');b.classList.add('on');}}catch(e){}b.addEventListener('click',function(){var on=r.classList.toggle('big');b.classList.toggle('on',on);try{localStorage.setItem('dl_big',on?'1':'0');}catch(e){}});function apply(){var kw=(q.value||'').trim().toLowerCase(),shown=0;clr.classList.toggle('show',kw.length>0);[].forEach.call(document.querySelectorAll('.book-chip'),function(c){c.classList.toggle('hidden',st!=='all'&&c.getAttribute('data-stage')!==st);c.classList.toggle('on',c.getAttribute('data-book')===bk);});[].forEach.call(document.querySelectorAll('.book-group'),function(g){var gs=g.getAttribute('data-stage'),gb=g.getAttribute('data-book'),ok=(st==='all'||gs===st)&&(bk==='all'||gb===bk),any=false;[].forEach.call(g.querySelectorAll('.chapter'),function(ch){var chAny=false,chMatch=!kw||ch.getAttribute('data-chapter').toLowerCase().indexOf(kw)>=0;[].forEach.call(ch.querySelectorAll('.section'),function(sec){var sAny=false;[].forEach.call(sec.querySelectorAll('.point'),function(p){var hit=ok&&(chMatch||p.getAttribute('data-q').toLowerCase().indexOf(kw)>=0);p.classList.toggle('hidden',!hit);if(hit){sAny=true;shown++;}});sec.classList.toggle('hidden',!sAny);if(sAny)chAny=true;});ch.classList.toggle('hidden',!chAny);if(chAny)any=true;});g.classList.toggle('hidden',!any);});stat.textContent='共 '+shown+' 个知识点';empty.classList.toggle('show',shown===0);}[].forEach.call(document.querySelectorAll('.tab'),function(t){t.addEventListener('click',function(){st=t.getAttribute('data-stage');bk='all';[].forEach.call(document.querySelectorAll('.tab'),function(x){x.classList.toggle('on',x===t);});apply();});});[].forEach.call(document.querySelectorAll('.book-chip'),function(c){c.addEventListener('click',function(){var v=c.getAttribute('data-book');bk=bk===v?'all':v;apply();});});q.addEventListener('input',apply);clr.addEventListener('click',function(){q.value='';q.focus();apply();});document.getElementById('resetAll').addEventListener('click',function(){st='all';bk='all';q.value='';[].forEach.call(document.querySelectorAll('.tab'),function(x,i){x.classList.toggle('on',i===0);});apply();});})();`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
${HEAD}
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(pageTitle)}</title>
<style>${code.trim()}</style>
</head>
<body>
<nav class="nav">
<div class="nav-in">
<div class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg><span>地理课件</span><small>${uniqueSets} 套合集 · ${totalPoints} 知识点</small></div>
<div class="nav-actions">
<button type="button" id="bigBtn" class="nav-pill">大屏字号</button>
<a class="nav-pill star" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">★ 点 Star 支持</a>
</div>
</div>
</nav>
<main class="wrap">
<header class="hero">
<h1>${esc(pageTitle)}</h1>
<p>纯离线单文件交互式自然地理课件 · 支持 3D 立体演示与课本平面图一键切换。点击任意专题合集或单个知识点即可直接开始演示。</p>
</header>
<div class="toolbar">
${tabsHtml}
<div class="search-box">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
<input id="q" type="search" placeholder="搜索知识点，如：板块、洋流、锋面" autocomplete="off">
<button type="button" id="qClear" class="search-clear" aria-label="清空搜索">×</button>
</div>
</div>
<div class="books-bar">${chipsHtml}<span id="stat" class="stat">共 ${totalPoints} 个知识点</span></div>
${body}
<div id="empty" class="empty"><p>没有找到匹配的知识点，换个关键词试试。</p><button type="button" id="resetAll">显示全部课件</button></div>
<footer>
<div class="foot-card">
<p><strong>开源免费项目《地理课件》</strong>（作者：山禾 · MIT 协议）—— 如果对您的课堂有帮助，欢迎点一颗 ★ Star 让更多老师看到。</p>
<a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">★ 前往 GitHub 点 Star</a>
</div>
${credits ? `<p class="credits">数据与素材致谢：${esc(credits)}</p>\n` : ''}</footer>
</main>
<script>${js}</script>
</body>
</html>
`;
}
