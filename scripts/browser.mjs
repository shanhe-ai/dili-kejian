// 用本机的 Chrome（独立的临时用户目录、无界面）以 file:// 打开打包产物，供自动检查使用。不需要额外依赖。
// 用管道（--remote-debugging-pipe）和 Chrome 通信：这个脚本不管怎样结束，哪怕被强行结束，管道一断 Chrome 就自己退出。
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { acquire } from './slots.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** 删掉 Chrome 81 以后才有的接口，近似模拟 Chrome 80（只覆盖脚本接口，不覆盖渲染差异） */
export const OLD_CHROME = `for (const k of ['WeakRef','FinalizationRegistry','structuredClone','AggregateError']) delete window[k];
for (const [o,k] of [[Element.prototype,'replaceChildren'],[DocumentFragment.prototype,'replaceChildren'],[Array.prototype,'at'],[String.prototype,'at'],[Object.getPrototypeOf(Int8Array.prototype),'at'],[Object,'hasOwn'],[String.prototype,'replaceAll'],[Promise,'any'],[Array.prototype,'findLast'],[Array.prototype,'toSorted'],[AbortSignal,'any'],[Crypto.prototype,'randomUUID']]) delete o[k];`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * browser：'chrome'（默认）、'webkit'（Safari 的内核）、'firefox'。后两种见 browser-pw.mjs。
 * touch: false：Chrome 里点和拖改用鼠标，检查没有触摸屏的电脑。后两种总是用鼠标。
 */
export async function open(file, { width = 1920, height = 1080, scale = 1, init = '', browser = 'chrome', touch = true } = {}) {
  const slot = await acquire(), opt = { browser, width, height, scale, init, useTouch: touch, slot }; // 全机限流：满了在这里排队
  try {
    const b = browser === 'chrome' ? await openChrome(file, opt) : await (await import('./browser-pw.mjs')).openPlaywright(file, opt), close = b.close;
    b.close = async () => { try { await close(); } finally { slot.release(); } };
    return withHelpers(b);
  } catch (e) { slot.release(); throw e; }
}

async function openChrome(file, { width, height, scale, init, useTouch, slot }) {
  const profile = await mkdtemp(path.join(tmpdir(), 'courseware-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--use-angle=metal', '--hide-scrollbars', `--window-size=${width},${height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const [, , , toChrome, fromChrome] = proc.stdio;
  let id = 0, session; const wait = new Map(), errors = [], requests = [];
  if (proc.pid) slot.browser(proc.pid); slot.expired(() => proc.kill('SIGKILL'));
  const gone = new Promise((r) => proc.once('close', r));
  const failAll = (why) => { wait.forEach(([, bad]) => bad(new Error(why))); wait.clear(); };
  proc.on('error', (e) => failAll('Chrome 没有启动：' + e.message)); proc.on('exit', () => failAll('Chrome 已经退出')); toChrome.on('error', () => {});
  const cleanup = () => { proc.kill('SIGKILL'); rmSync(profile, { recursive: true, force: true }); }; process.once('exit', cleanup); // 脚本报错退出时也不留下浏览器和临时目录
  const onMessage = (d) => {
    if (d.id) { const w = wait.get(d.id); wait.delete(d.id); if (w) d.error ? w[1](new Error(d.error.message)) : w[0](d.result); return; }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) errors.push(d.params.type + ': ' + d.params.args.map((a) => a.value || a.description).join(' '));
    if (d.method === 'Log.entryAdded' && ['error', 'warning'].includes(d.params.entry.level)) errors.push('log: ' + d.params.entry.text);
    if (d.method === 'Network.requestWillBeSent' && !/^(data|blob):/.test(d.params.request.url)) requests.push(d.params.request.url);
  };
  fromChrome.setEncoding('utf8'); // 每条消息以 \0 结尾
  let parts = []; fromChrome.on('data', (t) => { const k = t.split('\0'); parts.push(k[0]); for (let i = 1; i < k.length; i++) { onMessage(JSON.parse(parts.join(''))); parts = [k[i]]; } });
  const send = (method, params = {}) => new Promise((ok, bad) => {
    if (proc.exitCode !== null || proc.signalCode) { bad(new Error('Chrome 已经退出')); return; }
    wait.set(++id, [ok, bad]); toChrome.write(JSON.stringify({ id, method, params, sessionId: /^(Browser|Target)\./.test(method) ? undefined : session }) + '\0');
  });
  try {
  const page = (await send('Target.getTargets')).targetInfos.find((t) => t.type === 'page');
  session = (await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
  await Promise.all(['Runtime', 'Log', 'Network', 'Page'].map((x) => send(x + '.enable')));
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
  if (useTouch) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 10 });
  if (init) await send('Page.addScriptToEvaluateOnNewDocument', { source: init }); // 页面脚本之前执行，例如删掉新接口来模拟旧浏览器
  await send('Page.navigate', { url: pathToFileURL(path.resolve(file)).href });
  } catch (e) { process.off('exit', cleanup); proc.kill('SIGKILL'); await gone; await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); throw e; }
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      .catch((e) => { if (/reference chain|serializ/i.test(e.message)) return { result: {} }; throw e; }); // 返回值是 three 对象之类，忽略
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  const mouse = (type, x, y, o) => send('Input.dispatchMouseEvent', { type, x, y, ...o }), L = { button: 'left', buttons: 1, clickCount: 1 };
  return {
    evaluate, errors, requests, send,
    async wheel(x, y, dy, { ctrl = false } = {}) { await mouse('mouseWheel', x, y, { deltaX: 0, deltaY: dy, modifiers: ctrl ? 2 : 0 }); await sleep(60); },
    async click(x, y) { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, L); await mouse('mouseReleased', x, y, { ...L, buttons: 0 }); await sleep(60); },
    async tap(x, y) { if (!useTouch) { await this.click(x, y); return; } await touch('touchStart', [[x, y]]); await touch('touchEnd', []); await sleep(60); },
    async drag(x0, y0, x1, y1, n = 12) {
      if (!useTouch) {
        await mouse('mouseMoved', x0, y0); await mouse('mousePressed', x0, y0, L);
        for (let i = 1; i <= n; i++) { await mouse('mouseMoved', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, L); await sleep(16); }
        await mouse('mouseReleased', x1, y1, { ...L, buttons: 0 }); await sleep(60); return;
      }
      await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= n; i++) { await touch('touchMove', [[x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]]); await sleep(16); } await touch('touchEnd', []); await sleep(60); },
    async pinch(x, y, d0, d1, n = 10) { for (let i = 0; i <= n; i++) { const d = d0 + (d1 - d0) * i / n; await touch(i ? 'touchMove' : 'touchStart', [[x - d, y], [x + d, y]]); await sleep(16); } await touch('touchEnd', []); },
    async shot(out, scale = 1) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82, clip: { x: 0, y: 0, width, height, scale } }); await writeFile(out, Buffer.from(r.data, 'base64')); },
    async close() {
      send('Browser.close').catch(() => {}); const t = setTimeout(() => proc.kill('SIGKILL'), 3000); await gone; clearTimeout(t);
      process.off('exit', cleanup); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

/** 各浏览器通用的两个：等条件成立、按文字点按钮 */
function withHelpers(b) {
  return Object.assign(b, {
    until: async (expr, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await b.evaluate(expr).catch(() => false)) return; await sleep(50); } throw new Error('等待超时：' + expr); },
    /** 点文字完全匹配的可见按钮 */
    async tapText(text) {
      const p = await b.evaluate(`(() => { const b = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === ${JSON.stringify(text)} && b.offsetParent && !b.disabled && getComputedStyle(b).visibility === 'visible')[0]; if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      if (!p) throw new Error('找不到按钮：' + text);
      await this.tap(...p);
    },
  });
}
