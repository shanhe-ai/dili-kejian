import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './polar.css';
import { ctx } from './common.js';
import s1 from './scenes/s1-poles.js';
import s2 from './scenes/s2-season.js';
import s3 from './scenes/s3-melt.js';

const scenes = [s1, s2, s3];
const shell = ctx.shell = createShell({
  title: '极地', subtitle: '七年级下册 第十一章 极地地区', credit: '影像：NASA　高程：NOAA　海冰：NSIDC', scenes,
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：从南极上空看，慢慢转动
    const { stage } = ctx; stage.clear(); stage.base({}, .6); stage.view({ lat: -62, lon: 60, roll: 0, fit: .98, offX: 0, offY: 8 }, 1.4); if (ctx.southCap) ctx.southCap();
    stage.tick((dt) => { stage.rig.lon -= dt * 3.2; });
  },
});
createStage(shell).then(async (stage) => {
  ctx.stage = stage; window.__lesson = ctx; await Promise.all(scenes.map((s) => s.load && s.load())); shell.start();
}).catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
