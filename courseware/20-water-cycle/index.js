import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './water.css';
import { ctx } from './common.js';
import { world, worldRig, links, skies, VIEW } from './world.js';
import s1 from './scenes/s1-links.js';
import s2 from './scenes/s2-three.js';
import s3 from './scenes/s3-human.js';
import s4 from './scenes/s4-supply.js';
import s5 from './scenes/s5-ground.js';

const scenes = [s1, s2, s3, s4, s5];
const shell = ctx.shell = createShell({
  title: '水循环', subtitle: '高中地理 必修第一册 第三章　选择性必修1 第四章', credit: '模型和曲线为示意图，未按真实比例', scenes,
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：从海到山的剖面，水在流动，慢慢左右转
    const { stage } = ctx; stage.clear(); const w = world(); worldRig(); stage.rig.wide = 1.5; links(['evap', 'move', 'river', 'ground', 'plant']); const s = skies(); s.land.amount(.6); s.land.cloud(.9); s.sea.cloud(.55); w.u.uRiver.value = .3;
    stage.view({ ...VIEW, lat: 20, fit: 1.06, offX: 2, offY: -2 }, 0); let t = 0; stage.tick((dt) => { t += dt; stage.rig.lon = -90 + 11 * Math.sin(t * .14); });
  },
});
for (const b of shell.app.querySelectorAll('.bar .btn')) if (b.textContent === '地名') { b.set('标注', 'label'); b.put(true); } // 没有地名，把“地名”开关改成“标注”
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
