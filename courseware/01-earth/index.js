import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './earth.css';
import { ctx } from './common.js';
import s1 from './scenes/s1-globe.js';
import s2 from './scenes/s2-grid.js';
import s3 from './scenes/s3-locate.js';
import s4 from './scenes/s4-spin.js';
import s5 from './scenes/s5-orbit.js';
import s6 from './scenes/s6-zones.js';

const shell = ctx.shell = createShell({
  title: '地球', subtitle: '七年级上册 第一章', credit: '卫星影像：NASA', scenes: [s1, s2, s3, s4, s5, s6],
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：慢慢自转的地球
    const { stage } = ctx; stage.clear(); stage.base({ uLight: 1 }, .8); stage.view({ lat: 22, lon: 110, roll: 23.5, fit: .98, offX: 0, offY: 8 }, 1.4);
    stage.onFrame(() => stage.globe.setSunLl(8, stage.rig.lon + 48)); stage.tick((dt) => { stage.rig.lon -= dt * 3.2; });
  },
});
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
