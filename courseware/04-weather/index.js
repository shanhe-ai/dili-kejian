import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './weather.css';
import { ctx, paper } from './common.js';
import s1 from './scenes/s1-symbols.js';
import s2 from './scenes/s2-temperature.js';
import s3 from './scenes/s3-isotherm.js';
import s4 from './scenes/s4-rain.js';
import s5 from './scenes/s5-world.js';

const SCENES = [s1, s2, s3, s4, s5];
const shell = ctx.shell = createShell({
  title: '气温与降水', subtitle: '七年级上册 第四章', credit: '气温和降水资料：NASA POWER（CC BY 4.0）、NOAA；卫星影像：NASA', scenes: SCENES,
  beforeStep: () => ctx.stage.clear(),
  onCover() {
    const { stage } = ctx; stage.clear(); paper(null); stage.base({}, .8); if (ctx.cover) ctx.cover(); stage.view({ lat: 18, lon: 105, roll: 23.5, fit: .98, offX: 0, offY: 8 }, 1.4);
    stage.tick((dt) => { stage.rig.lon -= dt * 3.2; });
  },
});
createStage(shell).then(async (stage) => {
  ctx.stage = stage; window.__lesson = ctx; await Promise.all(SCENES.map((s) => s.load && s.load())); shell.start(); // 先把气候数据读好、上好色
})
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
