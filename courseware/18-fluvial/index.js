import { createShell, fatal } from '../../shared/shell/shell.js';
import './fluvial.css';
import { ctx, prepare } from './common.js';
import s1 from './scenes/s1-erosion.js';
import s2 from './scenes/s2-valley.js';
import s3 from './scenes/s3-bend.js';
import s4 from './scenes/s4-fan.js';
import s5 from './scenes/s5-delta.js';
import s6 from './scenes/s6-village.js';

const scenes = [s1, s2, s3, s4, s5, s6];
const shell = ctx.shell = createShell({
  title: '河流地貌', subtitle: '高中地理　必修第一册第四章、选择性必修 1 第二章', credit: '影像和高程：USGS、NASA　模型为示意图，未按真实比例', scenes,
  beforeStep: () => ctx.view.clear(),
  onCover() { ctx.view.clear(); const s = scenes.find((x) => x.cover); if (s && ctx.ready) s.cover(); },
});
// 每个场景自己准备素材（单个知识点文件里，别的场景是空壳）
Promise.resolve().then(prepare).then(() => Promise.all(scenes.map((s) => s.prepare && s.prepare()))).then(() => { ctx.ready = true; window.__lesson = ctx; window.__busy = () => ctx.view.busy; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Chrome、Edge 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
