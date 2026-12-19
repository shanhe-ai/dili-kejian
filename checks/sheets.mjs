// 把走查时截的缩略图拼成总览图：每张 5 列 4 行。
import { open } from '../scripts/browser.mjs';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const js = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
const sets = { cover: [], a: [], b: [] };
for (const j of js) {
  if (existsSync(path.join(dir, j.id + '.cover.jpg'))) sets.cover.push({ img: j.id + '.cover.jpg', label: j.id });
  j.scenes.forEach((s, i) => {
    const no = j.id.slice(0, 2) + '-' + (i + 1) + ' ' + s.name;
    for (const k of ['a', 'b']) { const f = j.id + '.' + (i + 1) + '.' + k + '.jpg'; if (existsSync(path.join(dir, f))) sets[k].push({ img: f, label: no + (k === 'b' ? (s.steps[Math.floor(s.steps.length / 2)].hasFlat ? '（平面图）' : '（中间一步）') : '') }); }
  });
}
const per = 20;
for (const [k, list] of Object.entries(sets)) {
  for (let s = 0; s * per < list.length; s++) {
    const part = list.slice(s * per, s * per + per);
    const html = '<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:#1b1b1b;font:15px -apple-system,"PingFang SC",sans-serif;color:#fff}'
      + '.c{float:left;width:384px}.c img{display:block;width:384px;height:216px}.c div{height:28px;line-height:28px;padding:0 6px;white-space:nowrap;overflow:hidden;background:#333}</style>'
      + part.map((r) => '<div class="c"><img src="' + encodeURI(r.img) + '"><div>' + r.label + '</div></div>').join('');
    const page = path.join(dir, 'sheet-' + k + (s + 1) + '.html');
    writeFileSync(page, html);
    const b = await open(page, { width: 1920, height: Math.ceil(part.length / 5) * 244 });
    try { await b.until('document.readyState === "complete" && [...document.images].every((i) => i.complete && i.naturalWidth > 0)', 30000); await b.shot(path.join(dir, 'sheet-' + k + (s + 1) + '.jpg'), 1); } finally { await b.close(); }
    console.log('sheet-' + k + (s + 1) + '.jpg：' + part.length + ' 张，' + part[0].label + ' … ' + part[part.length - 1].label);
  }
}
