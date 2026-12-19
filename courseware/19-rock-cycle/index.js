import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './rock.css';
import { ctx, look } from './common.js';
import { createBlock } from './block.js';
import s1 from './scenes/s1-forces.js';
import s2 from './scenes/s2-outer.js';
import s3 from './scenes/s3-rocks.js';
import s4 from './scenes/s4-cycle.js';
import s5 from './scenes/s5-read.js';

const scenes = [s1, s2, s3, s4, s5];
scenes.forEach((s) => { s.flat = true; const f = s.onFlat; s.onFlat = (v) => { look(1); if (f) f(v); }; });
const shell = ctx.shell = createShell({
  title: '岩石圈物质循环', subtitle: '高中地理 选择性必修1 第二章', credit: '岩石标本照片：GeoDIL、USGS；模型为示意图，未按真实比例', scenes,
  beforeStep() { ctx.stage.clear(); ctx.stage.globe.root.visible = false; ctx.stage.sky.visible = false; ctx.onLook = null; ctx.tl = null; },
  onCover() { // 封面：火山、山地、海洋和地下深处
    const { stage, block } = ctx; stage.clear(); stage.globe.root.visible = false; stage.sky.visible = false; shell.stageUi.classList.remove('has-tl'); ctx.onLook = null; ctx.bottom = 0; block.show(true); block.hi(null, 0); block.world(); block.flat(false); stage.setInset({ bottom: 0 });
    Object.assign(stage.rig, { wide: 1.9, latMin: 3, latMax: 88 }); stage.home({ lat: 17, lon: -84, roll: 0, fit: 1.0, offX: 0, offY: 4 }, 0); let t = 0;
    stage.tick((dt) => { t += dt; block.u.uT.value += dt; stage.rig.lon = -86 + 13 * Math.sin(t * .12); });
  },
});
// 这个课件没有地名，把“地名”开关改成“标注”
for (const b of shell.app.querySelectorAll('.bar .btn')) if (b.textContent === '地名') { b.set('标注', 'label'); b.put(true); }
shell.on('layout', () => ctx.block && ctx.block.resize());
createStage(shell).then((stage) => { ctx.stage = stage; ctx.block = createBlock(); window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Chrome、Edge 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
