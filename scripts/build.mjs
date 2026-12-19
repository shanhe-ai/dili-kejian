// 用法：node scripts/build.mjs 01-earth [--dev]
// 把 courseware/<名称>/index.js 打包成 dist/ 下的单个 HTML（合集），所有资源内嵌；
// 再按 course.json 的 scenes 为每个场景各写一个 dist/知识点/<编号>-<序号> <场景名>.html，最后更新目录页 dist/index.html。
// 只写这个课件自己的产物；不写名字时打包全部，某个课件出错不影响其余课件。
import { build } from 'esbuild';
import { access, mkdir, readFile, readdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readMeta, buildCatalog, save, HEAD } from './catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), assets = path.join(root, 'shared', 'assets');
const TARGET = ['chrome80', 'edge80', 'firefox78', 'safari15'];
const dataurl = Object.fromEntries(['.jpg', '.png', '.webp', '.svg', '.bin'].map((e) => [e, 'dataurl']));
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// CSP 禁止一切网络请求，只放行内嵌资源：离线教室里不会有意外的外部依赖
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src data: blob:; media-src data: blob:";
// 静态提示：浏览器太旧、整段脚本都无法解析时仍能看到。外壳启动后把它移除。样式写在行内，不依赖新写法
const HINT = `<div id="boot" style="position:absolute;left:8%;right:8%;top:30%;text-align:center;color:#f3f7fd;font:28px/1.7 'Microsoft YaHei','PingFang SC',sans-serif">
<p style="font-size:36px;margin:0 0 20px">正在打开课件……</p>
<p style="margin:0;color:#b9c8df">如果一直停在这里，说明浏览器版本太旧。请用新版 Edge、Chrome 或 Safari 打开；<br>如果用的是 360、QQ、搜狗浏览器，请切换到“极速模式”。</p>
</div>`;

/** 打进成品的开源组件：按实际用到的 node_modules 包，附上各自的许可全文（MIT 等许可要求每份副本都带） */
async function licenses(inputs) {
  const dirs = new Map();
  for (const f of inputs) { const m = /^(.*node_modules\/((?:@[^/]+\/)?[^/]+))\//.exec(f); if (m) dirs.set(m[2], path.resolve(root, m[1])); }
  const list = await Promise.all([...dirs].sort().map(async ([name, dir]) => {
    const file = (await readdir(dir)).find((f) => /^licen[cs]e/i.test(f)); if (!file) throw new Error(`${name} 没有许可文件，不能打进成品`);
    return `${name}\n\n${(await readFile(path.join(dir, file), 'utf8')).trim()}`;
  }));
  return list.length ? `<!--\n本文件包含以下开源组件：\n\n${list.join('\n\n').replace(/--/g, '- -')}\n-->\n` : '';
}

/** 打包时换掉一些文件：stub 里的场景换成空场景，omit 里的共用素材换成空字符串 */
const slim = (stub, omit) => ({
  name: 'slim',
  setup(b) {
    if (stub.size) b.onLoad({ filter: /\.m?js$/ }, (a) => (stub.has(a.path) ? { contents: "export default { title: '', steps: [] };", loader: 'js' } : undefined));
    if (omit.size) b.onLoad({ filter: /\.(jpg|png|webp|svg|bin)$/ }, (a) => (omit.has(a.path) ? { contents: "export default '';", loader: 'js' } : undefined));
  },
});

export async function buildCourse(name, { dev = false, solos = true } = {}) {
  const dir = path.join(root, 'courseware', name);
  const meta = await readMeta(name);
  const must = async (f, what) => { await access(f).catch(() => { throw new Error(`courseware/${name}/course.json：${what}，找不到 ${path.relative(root, f)}`); }); return f; };
  const omitted = async (list) => new Set(await Promise.all((list || []).map((f) => must(path.join(assets, f), 'omit 写错了'))));
  const files = await Promise.all(meta.scenes.map((s) => s.file && must(path.join(dir, s.file), `“${s.name}”的 file 写错了`)));

  async function bundle(stub, omit) {
    const out = await build({
      absWorkingDir: root,
      entryPoints: [path.join(dir, 'index.js')],
      outdir: path.join(root, 'dist'), // 不写盘，只用来让 esbuild 同时产出 js 和 css
      bundle: true, write: false, metafile: true, format: 'iife', target: TARGET, charset: 'utf8', plugins: [slim(stub, omit)],
      minify: !dev, legalComments: 'eof', loader: { ...dataurl, '.glsl': 'text' }, logLevel: 'warning',
    });
    const pick = (ext) => out.outputFiles.filter((f) => f.path.endsWith(ext)).map((f) => f.text).join('\n');
    return { js: pick('.js').replace(/<\/script/gi, '<\\/script'), css: pick('.css').replace(/<\/style/gi, '<\\/style'), notice: await licenses(Object.keys(out.metafile.inputs)) };
  }
  const page = ({ js, css, notice }, title, solo) => `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
${HEAD}
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>${esc(title)}</title>
<style>${css}</style>
</head>
<body style="background:#050a16">
${HINT}
<div id="app"></div>
${solo ? `<script>window.__SOLO__=${JSON.stringify(solo)}</script>\n` : ''}<script>${js}</script>
${notice}</body>
</html>
`;
  const pack = (rel, html) => ({ file: path.join(root, 'dist', rel), html, bytes: Buffer.byteLength(html) });
  const series = / · (.+)$/.exec(meta.title || ''); // 知识点文件的网页标题沿用课件 title 的后半句
  const omit = await omitted(meta.omit);
  const whole = pack(meta.output, page(await bundle(new Set(), omit), meta.title));
  return {
    ...whole, meta,
    solos: solos ? await Promise.all(meta.scenes.map(async (s, i) => pack(s.out, page(
      // 写了 file 的场景：别的场景换成空壳，它们的素材就不会带进来
      await bundle(new Set(files[i] ? files.filter((f, k) => f && k !== i && f !== files[i]) : []), new Set([...omit, ...await omitted(s.omit)])),
      `${s.title} · ${series ? series[1] : '中学地理可视化课件'}`, { index: i, count: meta.scenes.length })))) : [],
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dev = args.includes('--dev'), odd = args.filter((a) => a.startsWith('-') && a !== '--dev');
  if (odd.length) { console.error(`不认识的参数：${odd.join(' ')}。什么都没有打包。\n用法：node scripts/build.mjs 01-earth [--dev]。不写名字时打包全部课件`); process.exit(1); }
  for (const [k, n] of [['SIGINT', 2], ['SIGTERM', 15], ['SIGHUP', 1]]) process.once(k, () => process.exit(128 + n)); // 走正常退出，清掉写了一半的临时文件
  process.stdout.on('error', (e) => { if (e.code !== 'EPIPE') throw e; }); // 输出被 | head 截断时照常打包完
  let names = args.filter((a) => !a.startsWith('--'));
  if (!names.length) names = (await readdir(path.join(root, 'courseware'), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const points = path.join(root, 'dist', '知识点');
  await mkdir(points, { recursive: true });
  for (const n of names) {
    try {
      const r = await buildCourse(n, { dev });
      for (const f of [r, ...r.solos]) {
        await save(f.file, f.html);
        console.log(`${path.relative(root, f.file)}  ${(f.bytes / 1048576).toFixed(2)} MB`);
      }
      // 场景改名或删除后，清掉本课件以前打包出来的旧文件
      const keep = new Set(r.solos.map((f) => path.basename(f.file)));
      for (const f of await readdir(points)) if (new RegExp(`^${r.meta.id}-\\d+ .*\\.html$`).test(f) && !keep.has(f)) { await unlink(path.join(points, f)); console.log(`删除旧文件 dist/知识点/${f}`); }
    } catch (e) { console.error(`没有打包成功：${n}\n${e.message}`); process.exitCode = 1; }
  }
  console.log(path.relative(root, await buildCatalog()));
}
