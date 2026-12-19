import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './plates.css';
import { ctx } from './common.js';
import s1 from './scenes/s1-ratio.js';
import s2 from './scenes/s2-seafloor.js';
import s3 from './scenes/s3-drift.js';
import s4 from './scenes/s4-plates.js';
import s5 from './scenes/s5-collide.js';

const scenes = [s1, s2, s3, s4, s5];
const shell = ctx.shell = createShell({
  title: '海陆与板块', subtitle: '七年级上册 第三章', credit: '影像：NASA　地形、火山：NOAA　地震：USGS　其他来源见画面角注', scenes,
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：太平洋朝前，慢慢自转
    const { stage } = ctx; stage.clear(); stage.sky.visible = true; stage.base({}, .6); stage.view({ lat: 12, lon: 172, roll: 0, fit: .98, offX: 0, offY: 8 }, 1.4);
    stage.tick((dt) => { stage.rig.lon -= dt * 3.2; });
  },
});
createStage(shell).then(async (stage) => {
  ctx.stage = stage; window.__lesson = ctx; stage.globe.setCenterLon(150); stage.rebuild();
  await Promise.all(scenes.map((s) => s.load && s.load())); shell.start();
}).catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Chrome 或 Edge，并在浏览器设置里打开“使用硬件加速”。'); });
