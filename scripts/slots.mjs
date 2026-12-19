// 检查用浏览器的全机名额：整台电脑同时最多开 N 个，跨进程共享上限。用法见 shared/README.md 的“无界面检查”。
// 每个名额是文件夹里一个名字不重复的文件：run-* 正在用，wait-* 在排队，内容是进程号。先写上自己的 run-*，再数一遍，超过上限就退回去，
// 所以两个脚本同时抢也不会超。名字从不重复，收回别人的过期文件时不会误删新的。
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** 固定位置，不跟 TMPDIR 走：避免不同进程环境的 TMPDIR 不一致 */
export const DIR = path.join(process.platform === 'win32' ? tmpdir() : '/tmp', 'courseware-browsers');
const DEFAULT = 4, GIVE_UP = 8 * 60e3, EXPIRE = 20 * 60e3, TELL = 15e3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const read = (f) => { try { return readFileSync(path.join(DIR, f), 'utf8'); } catch { return ''; } };
const drop = (f) => rmSync(path.join(DIR, f), { force: true });
let serial = 0, mine = 0;

/** 上限：环境变量 COURSEWARE_BROWSERS → 文件夹里的 limit 文件 → 4。每次都重新读，改了马上生效 */
export function limit() {
  for (const v of [process.env.COURSEWARE_BROWSERS, read('limit')]) { const n = parseInt(v, 10); if (n >= 1) return n; }
  return DEFAULT;
}

/** 还有效的文件，按时间排。文件名：类别-时间-脚本进程号-序号；内容：浏览器进程号（知道的话） */
function list(kind) {
  return readdirSync(DIR).filter((f) => f.startsWith(kind + '-')).filter((f) => {
    const [, time, pid] = f.split('-'), browser = +read(f);
    const ok = Date.now() - time < EXPIRE && (alive(+pid) || (browser > 0 && alive(browser))); // 脚本没了但浏览器还没退完，也算占着
    if (!ok) drop(f);
    return ok;
  }).sort((a, b) => a.split('-')[1] - b.split('-')[1] || (a < b ? -1 : 1));
}

/** 拿一个名额，满了就排队。返回 { browser(进程号), expired(回调), release() } */
export async function acquire() {
  mkdirSync(DIR, { recursive: true });
  if (mine) process.stderr.write(`提醒：这个脚本已经开着 ${mine} 个浏览器。一个脚本一次只开一个，用完 close() 再开下一个\n`);
  const t0 = Date.now(), name = (kind) => `${kind}-${kind === 'run' ? Date.now() : t0}-${process.pid}-${++serial}`;
  const wait = name('wait'); let run = '', told = t0;
  const release = () => { process.off('exit', release); clearTimeout(timer); if (run) mine--; drop(wait); if (run) drop(run); run = ''; };
  let timer; process.once('exit', release);
  writeFileSync(path.join(DIR, wait), '');
  try {
    for (;;) {
      const n = limit(), free = n - list('run').length, at = list('wait').indexOf(wait);
      if (free > 0 && at < free) { // 先来的先拿
        const f = name('run'); writeFileSync(path.join(DIR, f), '');
        if (list('run').length <= n) { run = f; mine++; drop(wait); break; }
        drop(f);
      }
      const t = Date.now();
      if (t - t0 > GIVE_UP) throw new Error(`等浏览器名额等了 ${GIVE_UP / 60e3} 分钟还没轮到（全机上限 ${n} 个）。等别的检查跑完再试；占用情况看 ${DIR}`);
      if (t - told >= TELL) { told = t; process.stderr.write(`排队等浏览器名额，已等 ${Math.round((t - t0) / 1000)} 秒（上限 ${n} 个，前面还有 ${Math.max(0, at)} 个在排）\n`); }
      await sleep(300 + Math.random() * 400);
    }
  } catch (e) { release(); throw e; }
  return {
    release,
    browser: (pid) => writeFileSync(path.join(DIR, run), String(pid)),
    /** 名额到期会让给别人，所以到期时要把自己的浏览器关掉，不然总数会超 */
    expired: (f) => { timer = setTimeout(() => { process.stderr.write(`这个浏览器开了 ${EXPIRE / 60e3} 分钟，名额到期，已关掉\n`); f(); }, EXPIRE - 5e3); timer.unref(); },
  };
}
