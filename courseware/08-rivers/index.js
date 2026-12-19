import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './rivers.css';
import { ctx } from './common.js';
import { backdrop } from './solid.js';
import { basin } from './basin.js';
import s1 from './scenes/s1-basin.js';
import s2 from './scenes/s2-season.js';
import s3 from './scenes/s3-levee.js';
import s4 from './scenes/s4-erosion.js';
import s5 from './scenes/s5-squeeze.js';

const SCENES = [s1, s2, s3, s4, s5];
const shell = ctx.shell = createShell({
  title: '河流', subtitle: '八年级上册 第二章　八年级下册 第七章', credit: '降水资料：NOAA　照片：NASA　其余画面为示意模型', scenes: SCENES,
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：有山有海的流域地形，慢慢左右转
    const { stage } = ctx; stage.clear(); backdrop(); basin(); Object.assign(stage.rig, { wide: 1.2, latMin: 5 }); stage.view({ lat: 27, lon: -112, roll: 0, fit: 1.02, offX: -4, offY: -8 }, 1.2); let t = 0;
    stage.tick((dt) => { t += dt; if (t > 1.3) stage.rig.lon += dt * 2.2 * Math.cos((t - 1.3) * .12); });
  },
});
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
