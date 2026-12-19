// WebKit（Safari 的内核）和 Firefox 的无界面检查，由 browser.mjs 的 open(file, { browser }) 调用。只在开发时用，不进成品。
// 第一次使用前在项目根目录下载内核（放在 node_modules 里，不动系统）：
//   PLAYWRIGHT_BROWSERS_PATH=0 node node_modules/playwright-core/cli.js install webkit
// Firefox 没有安装：它在制作用的这台 Mac（macOS 27.3）上启动不了。别的机器要用时，同样的命令换成 firefox
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function openPlaywright(file, { browser, width, height, scale, init, slot }) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
  const pw = (await import('playwright-core')).default;
  // 不让 playwright 接管信号：否则收到 SIGTERM 时它只关浏览器，脚本自己卡着不退出。脚本一结束，管道断开，浏览器跟着退出
  const b = await pw[browser].launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, ...(browser === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true } } : {}) });
  slot.expired(() => b.close());
  const page = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale })).newPage(), errors = [], requests = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()}: ${m.text()}`); });
  page.on('request', (r) => { if (!/^(data|blob):/.test(r.url())) requests.push(r.url()); });
  if (init) await page.addInitScript(init);
  await page.goto(pathToFileURL(path.resolve(file)).href).catch(async (e) => { await b.close(); throw e; });
  const evaluate = (code) => page.evaluate(async (c) => { const v = await (0, eval)(c); try { return JSON.parse(JSON.stringify(v === undefined ? null : v)); } catch (e) { return undefined; } }, code);
  const m = page.mouse;
  return {
    errors, requests, page, version: b.version(),
    evaluate, click: (x, y) => m.click(x, y),
    async tap(x, y) { await m.click(x, y); },
    async drag(x0, y0, x1, y1, n = 12) { await m.move(x0, y0); await m.down(); await m.move(x1, y1, { steps: n }); await m.up(); },
    async wheel(x, y, dy) { await m.move(x, y); await m.wheel(0, dy); },
    async pinch() { throw new Error('WebKit 和 Firefox 的检查不支持模拟双指，请用 wheel'); },
    async shot(out, k = 1) {
      const png = await page.screenshot({ type: 'jpeg', quality: 82 }); if (k === 1) { await writeFile(out, png); return; }
      const p = await b.newPage({ viewport: { width: Math.round(width * k), height: Math.round(height * k) } });
      await p.setContent(`<body style="margin:0"><img style="display:block;width:100vw" src="data:image/jpeg;base64,${png.toString('base64')}">`); await p.screenshot({ path: out, type: 'jpeg', quality: 82 }); await p.close();
    },
    close: () => b.close(),
  };
}
