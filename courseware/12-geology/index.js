import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './geology.css';
import { ctx, look, VALLEY_VIEW } from './common.js';
import { createBlock } from './block.js';
import { coverValley } from './cover.js';
import s1 from './scenes/s1-layers.js';
import s2 from './scenes/s2-fold.js';
import s3 from './scenes/s3-fault.js';
import s4 from './scenes/s4-order.js';
import s5 from './scenes/s5-terrace.js';
import s6 from './scenes/s6-read.js';

const scenes = [s1, s2, s3, s4, s5, s6];
scenes.forEach((s) => { s.flat = true; s.onFlat = () => look(1); });
const shell = ctx.shell = createShell({
  title: '地质构造与河流阶地', subtitle: '高中地理 选择性必修1 第二章', credit: '模型为示意图，未按真实比例', scenes,
  beforeStep() { ctx.stage.clear(); ctx.stage.globe.root.visible = false; ctx.stage.sky.visible = false; ctx.flatOff = 0; },
  onCover() { // 封面：一条河谷，从抬升之前播放到多级阶地
    const { stage, block } = ctx; stage.clear(); stage.globe.root.visible = false; ctx.tlOn = false; look(0); Object.assign(stage.rig, { wide: 1.9 });
    block.load(coverValley(), { t: 0 }); stage.home({ ...VALLEY_VIEW, lat: 27, fit: 1.06, offX: 1, offY: 9 }, 0); let t = 8; block.set(t);
    stage.tick((dt) => { block.u.uT.value += dt; if (t < block.model.total) { t += dt * 1.2; block.set(Math.min(t, block.model.total)); } stage.rig.lon = -90 + 16 * Math.sin(block.u.uT.value * .12); });
  },
});
// 这个课件没有地名，把“地名”开关改成“标注”
for (const b of shell.app.querySelectorAll('.bar .btn')) if (b.textContent === '地名') { b.set('标注', 'label'); b.put(true); }
shell.on('layout', () => ctx.block && ctx.block.resize());
createStage(shell).then((stage) => { ctx.stage = stage; ctx.block = createBlock(); window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Chrome、Edge 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
