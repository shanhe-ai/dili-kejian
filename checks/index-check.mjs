// 目录页：每个链接指向的文件是否存在、有没有外链，并截图。
import { open } from '../scripts/browser.mjs';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2];
const b = await open(path.join(root, 'dist/index.html'), { width: 1920, height: 1080 });
try {
  await b.until('document.readyState === "complete"', 30000);
  const info = await b.evaluate(`(() => {
    const links = [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim().replace(/\\s+/g, ' ').slice(0, 40) }));
    const heads = [...document.querySelectorAll('h1,h2,h3')].map((h) => h.tagName + ' ' + h.textContent.trim().replace(/\\s+/g, ' ').slice(0, 60));
    return { title: document.title, links, heads, height: document.documentElement.scrollHeight, text: document.body.innerText.length, foot: (document.querySelector('footer') || {}).innerText || '' };
  })()`);
  const local = info.links.filter((l) => !/^(https?:|#|mailto:)/.test(l.href));
  const missing = local.filter((l) => !existsSync(path.join(root, 'dist', decodeURIComponent(l.href))));
  const targets = new Set(local.map((l) => decodeURIComponent(l.href)));
  console.log('标题：' + info.title + '｜页面高 ' + info.height + 'px');
  console.log('链接 ' + info.links.length + ' 个，指向 ' + targets.size + ' 个不同文件；失效 ' + missing.length + ' 个；外链 ' + info.links.filter((l) => /^https?:/.test(l.href)).length + ' 个');
  if (missing.length) console.log('失效：' + missing.map((l) => l.href).join('；'));
  console.log('各级标题：\n  ' + info.heads.join('\n  '));
  console.log('页脚（前 600 字）：' + info.foot.replace(/\s+/g, ' ').slice(0, 600));
  console.log('报错 ' + b.errors.length + '；请求 ' + b.requests.length);
  await b.shot(path.join(out, 'index-top.jpg'), 0.5);
} finally { await b.close(); }
