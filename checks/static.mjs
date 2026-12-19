// 静态核对：course.json 的字段、成品是否齐全、成品是不是比源码和底座都新、素材登记在不在。
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const newest = (dir, skip = /^(tools|node_modules|raw|\.cache|tmp)$/) => {
  let best = { t: 0, f: '' };
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!skip.test(e.name)) walk(p); }
    else { const t = statSync(p).mtimeMs; if (t > best.t) best = { t, f: p }; }
  } };
  if (existsSync(dir)) walk(dir);
  return best;
};
const hm = (t) => new Date(t).toLocaleString('zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const base = ['shared/shell', 'shared/globe', 'shared/charts', 'shared/terrain', 'shared/catalog', 'shared/assets', 'scripts'].map((d) => ({ d, ...newest(path.join(root, d)) }));
console.log('底座各部分最后改动：' + base.map((b) => b.d.replace('shared/', '') + ' ' + hm(b.t)).join('；'));
const baseT = Math.max(...base.filter((b) => !/scripts/.test(b.d)).map((b) => b.t));
const junior = ['七年级上册', '七年级下册', '八年级上册', '八年级下册'], senior = ['高中必修第一册', '高中选择性必修1'];
let total = 0;
for (const dir of readdirSync(path.join(root, 'courseware')).filter((d) => !d.startsWith('.')).sort()) {
  const cdir = path.join(root, 'courseware', dir);
  if (!existsSync(path.join(cdir, 'course.json'))) { console.log(dir + ' ✗ 没有 course.json'); continue; }
  const c = JSON.parse(readFileSync(path.join(cdir, 'course.json'), 'utf8'));
  const no = Number(dir.slice(0, 2)), hi = no >= 12, notes = [];
  if (!c.title.endsWith(hi ? '高中地理可视化课件' : '初中地理可视化课件')) notes.push('title 后半句不对：' + c.title);
  const books = new Set([c.book || '七年级上册', ...(c.scenes || []).map((s) => s.book).filter(Boolean)]);
  for (const b of books) if (!(hi ? senior : junior).includes(b)) notes.push('book 写法不对：' + b);
  const scenes = c.scenes || [];
  for (const [i, s] of scenes.entries()) {
    if (!s.chapter || !s.section) notes.push('场景' + (i + 1) + '缺章节');
    if (!s.file) notes.push('场景' + (i + 1) + '没写 file');
    else if (!existsSync(path.join(cdir, s.file))) notes.push('场景' + (i + 1) + '的 file 不存在');
    const solo = path.join(root, 'dist/知识点', dir.slice(0, 2) + '-' + (i + 1) + ' ' + s.name + '.html');
    if (!existsSync(solo)) notes.push('缺知识点文件 ' + path.basename(solo));
    else { const st = statSync(solo); if (st.size < 200000) notes.push(path.basename(solo) + ' 只有 ' + st.size + ' 字节'); }
  }
  total += scenes.length;
  const out = path.join(root, 'dist', c.output);
  if (!existsSync(out)) { console.log(dir + ' ✗ 没有合集 ' + c.output); continue; }
  const ot = statSync(out).mtimeMs, src = newest(cdir);
  if (src.t > ot + 1000) notes.push('源码比成品新：' + path.relative(cdir, src.f) + ' ' + hm(src.t));
  if (baseT > ot + 1000) notes.push('底座比成品新');
  const so = path.join(cdir, 'assets/SOURCES.md'), hasAssets = existsSync(path.join(cdir, 'assets'));
  const srcNote = existsSync(so) ? '登记 ' + readFileSync(so, 'utf8').split('\n').length + ' 行' : (hasAssets ? '✗ 有 assets 但没有 SOURCES.md' : '无素材文件夹');
  console.log(dir.padEnd(18) + ' ' + scenes.length + ' 个场景｜' + [...books].join('、') + '｜成品 ' + hm(ot) + ' ' + (statSync(out).size / 1048576).toFixed(1) + 'MB｜' + srcNote + (notes.length ? '\n     ⚠ ' + notes.join('；') : ''));
}
console.log('场景合计 ' + total + ' 个；dist/知识点 里有 ' + readdirSync(path.join(root, 'dist/知识点')).filter((f) => f.endsWith('.html')).length + ' 个文件');
