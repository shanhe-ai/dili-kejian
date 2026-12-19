import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './climate.css';
import { ctx, typeLayer, centerLon } from './common.js';
import s1 from './scenes/s1-weather.js';
import s2 from './scenes/s2-graph.js';
import s3 from './scenes/s3-world.js';
import s4 from './scenes/s4-factors.js';
import s5 from './scenes/s5-monsoon.js';
import s6 from './scenes/s6-warming.js';

const shell = ctx.shell = createShell({
  title: '气候', subtitle: '七年级上册 第四章　七年级下册 第七章', credit: '资料：NOAA、NASA　气候分类：Beck 等（2023）', scenes: [s1, s2, s3, s4, s5, s6],
  beforeStep: () => { ctx.stage.clear(); shell.app.classList.remove('no-view'); },
  onCover() { // 封面：慢慢转动的地球，颜色是气候类型
    const { stage } = ctx; stage.clear(); centerLon(0); stage.base({}, .8); stage.view({ lat: 16, lon: 96, roll: 23.5, fit: .98, offX: 0, offY: 8 }, 1.4);
    typeLayer(null, .82); stage.tick((dt) => { stage.rig.lon -= dt * 3.2; });
  },
});
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
