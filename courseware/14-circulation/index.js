import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './circulation.css';
import { ctx, centerLon } from './common.js';
import { curtain, belts, windArrows } from './air3d.js';
import s1 from './scenes/s1-cells.js';
import s2 from './scenes/s2-belts.js';
import s3 from './scenes/s3-season.js';
import s4 from './scenes/s4-monsoon.js';
import s5 from './scenes/s5-climate.js';

const shell = ctx.shell = createShell({
  title: '气压带和风带', subtitle: '高中选择性必修1 第三章 第二、三节', credit: '资料：NOAA、WMO　气候分类：Beck 等（2023）', scenes: [s1, s2, s3, s4, s5],
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：慢慢转动的地球和三圈环流
    const { stage } = ctx; stage.clear(); centerLon(0); stage.base({}, .8); stage.view({ lat: 6, lon: 96, roll: 0, fit: .62, offX: 20, offY: 3 }, 1.4);
    belts({ opacity: .5 }); windArrows({ opacity: .8 }); curtain({}); stage.tick((dt) => { stage.rig.lon -= dt * 3; });
  },
});
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
