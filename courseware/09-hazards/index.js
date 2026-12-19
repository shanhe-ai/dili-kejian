import { createShell, fatal } from '../../shared/shell/shell.js';
import './hazards.css';
import { ctx, clean, mode } from './common.js';
import s1 from './scenes/s1-typhoon.js';
import s2 from './scenes/s2-cold.js';
import s3 from './scenes/s3-quake.js';
import s4 from './scenes/s4-debris.js';
import s5 from './scenes/s5-kit.js';

const scenes = [s1, s2, s3, s4, s5];
const shell = ctx.shell = createShell({
  title: '自然灾害', subtitle: '八年级上册 第五章 第一节', credit: '资料：NOAA、日本气象厅、哥白尼气候变化服务、NASA、USGS　避险做法：应急管理部等', scenes,
  beforeStep: clean,
  onCover() { clean(); mode('none'); const s = scenes.find((x) => x.cover); if (s && ctx.ready) s.cover(); },
});
// 每个场景自己准备素材（单个知识点文件里，别的场景是空壳，不会带上用不到的引擎）
(async () => { for (const s of scenes) if (s.prepare) await s.prepare(); })().then(() => { ctx.ready = true; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
