import { createShell, fatal } from '../../shared/shell/shell.js';
import './map.css';
import { ctx, clearTemp } from './common.js';
import s1 from './scenes/s1-scale.js';
import s2 from './scenes/s2-direction.js';
import s3 from './scenes/s3-projection.js';
import s4 from './scenes/s4-contour.js';
import s5 from './scenes/s5-landform.js';
import s6 from './scenes/s6-profile.js';

const scenes = [s1, s2, s3, s4, s5, s6];
// 换场景时先把三维画面都藏起来，用得到的场景自己再显示
scenes.forEach((s) => { const e = s.enter; s.enter = function () { ctx.views.forEach((v) => v.show(false)); if (e) e.call(s); }; });
const shell = ctx.shell = createShell({
  title: '地图与地形图', subtitle: '七年级上册 第二章', credit: '高程和影像：USGS、NASA、NOAA', scenes,
  beforeStep: clearTemp,
  onCover() { clearTemp(); const s = scenes.find((x) => x.cover); if (s && ctx.ready) s.cover(); },
});
// 每个场景自己准备素材（单个知识点文件里，别的场景是空壳）
Promise.all(scenes.map((s) => s.prepare && s.prepare())).then(() => { ctx.ready = true; window.__lesson = ctx; window.__busy = () => ctx.playing.size > 0 || [...ctx.views].some((v) => v.busy); shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Chrome、Edge 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
