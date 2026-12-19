import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './heating.css';
import { ctx } from './common.js';
import { world, view } from './world.js';
import { ring, loop } from './flow.js';
import s1 from './scenes/s1-heating.js';
import s2 from './scenes/s2-blanket.js';
import s3 from './scenes/s3-cell.js';
import s4 from './scenes/s4-local.js';
import s5 from './scenes/s5-wind.js';

const scenes = [s1, s2, s3, s4, s5];
const shell = ctx.shell = createShell({
  title: '大气受热与热力环流', subtitle: '高中地理 必修第一册 第二章第二节', credit: '模型为示意图，未按真实比例', scenes,
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：海边的一圈热力环流，慢慢从白天变到夜晚再变回来
    const { stage } = ctx; stage.clear(); const w = world('coast', { cloud: .3 }); w.sun(.90, .26); view({ lat: 13, lon: -80, fit: 1.04, offY: -13, offX: 2, wide: 1.8 }, 0);
    const day = loop({ hot: .86, cold: -.86 }), night = loop({ hot: -.86, cold: .86 }), r = ring({ path: day }); let t = 0, on = true;
    stage.tick((dt) => { t = (t + dt) % 28; const k = t < 12 ? 1 : t < 14 ? 1 - (t - 12) / 2 : t < 26 ? 0 : (t - 26) / 2; w.day(k); const d = k > .5; w.sun(.90, .26, d, !d); if (d !== on) { on = d; r.set(d ? day : night); } r.u.uFade.value = Math.min(1, Math.abs(k - .5) * 3); stage.rig.lon = -82 + 7 * Math.sin(t / 28 * Math.PI * 2); });
  },
});
// 这个课件没有地名，把“地名”开关改成“标注”（与课件 12 相同）
for (const b of shell.app.querySelectorAll('.bar .btn')) if (b.textContent === '地名') { b.set('标注', 'label'); b.put(true); }
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Chrome、Edge 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
