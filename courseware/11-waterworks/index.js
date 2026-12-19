import { createShell, fatal } from '../../shared/shell/shell.js';
import './water.css';
import { ctx } from './common.js';
import s1 from './scenes/s1-reservoir.js';
import s2 from './scenes/s2-dujiangyan.js';
import s3 from './scenes/s3-karez.js';

const scenes = [s1, s2, s3];
const clear = () => ctx.view && ctx.view.clear();
const shell = ctx.shell = createShell({
  title: '水利工程', subtitle: '八年级上册 第三章、第五章　八年级下册 第九章', credit: '模型为示意　都江堰分水数据：《都江堰志》', scenes,
  beforeStep: clear,
  onCover() { clear(); const s = scenes.find((x) => x.cover); if (s && ctx.ready) s.cover(); },
});
// 每个场景自己准备模型（单个知识点文件里，别的场景是空壳）
Promise.resolve().then(async () => {
  for (const s of scenes) if (s.prepare) { await new Promise((r) => setTimeout(r)); s.prepare(); } // 分开做，封面先出来
  ctx.ready = true; window.__lesson = ctx; window.__busy = () => !!ctx.view && ctx.view.busy; shell.start();
}).catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Chrome、Edge 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
