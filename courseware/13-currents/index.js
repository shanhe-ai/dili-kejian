import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './currents.css';
import { ctx, flow, warmCold, centerLon, HOME_LON } from './common.js';
import s1 from './scenes/s1-drift.js';
import s2 from './scenes/s2-pattern.js';
import s3 from './scenes/s3-cause.js';
import s4 from './scenes/s4-climate.js';
import s5 from './scenes/s5-fishing.js';
import s6 from './scenes/s6-enso.js';

const shell = ctx.shell = createShell({
  title: '洋流', subtitle: '高中选择性必修1 第四章 第二、三节', credit: '表层洋流：NOAA 全球漂流浮标计划，Laurindo 等（2017）', scenes: [s1, s2, s3, s4, s5, s6],
  beforeStep: () => { ctx.stage.clear(); shell.app.classList.remove('no-view'); },
  onCover() { // 封面：慢慢转动的地球，线是真实的洋流，红色偏暖，蓝色偏冷
    const { stage } = ctx; stage.clear(); centerLon(HOME_LON); stage.base({ uDim: .72 }, .8); stage.view({ lat: 18, lon: 170, roll: 0, fit: .98, offX: 0, offY: 8 }, 1.4);
    flow({ color: warmCold, count: 3800 }); stage.tick((dt) => { stage.rig.lon -= dt * 3; });
  },
});
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
