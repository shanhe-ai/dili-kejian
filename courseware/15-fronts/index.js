import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './fronts.css';
import { ctx, backdrop } from './common.js';
import { front, rig, VIEW } from './front.js';
import { LOOKS } from './parts.js';
import s1 from './scenes/s1-front.js';
import s2 from './scenes/s2-cold.js';
import s3 from './scenes/s3-warm.js';
import s4 from './scenes/s4-still.js';
import s5 from './scenes/s5-vortex.js';
import s6 from './scenes/s6-chart.js';

const reset = () => { const { stage } = ctx; stage.clear(); stage.setInset({}); stage.globe.root.visible = false; stage.sky.visible = false; stage.rig.drag = true; };
const shell = ctx.shell = createShell({
  title: '天气系统', subtitle: '高中地理 选择性必修1 第三章 大气的运动', credit: '模型和等压线图为示意图，未按真实比例', scenes: [s1, s2, s3, s4, s5, s6],
  beforeStep: reset,
  onCover() { reset(); const { stage } = ctx; backdrop(); rig(); const m = front({ kind: 'cold', F: 1 }); m.to({ ...LOOKS.storm, dark: .7 }, 0); m.bolt = 1; let t = 0; stage.tick((dt) => { t += dt; m.F = .6 + .9 * Math.sin(t * .22); }); stage.home({ ...VIEW, lat: 14, lon: -84, fit: 1.14, offX: 3, offY: -13 }, 0); },
});
// 这个课件没有地球，“地名”按钮管的是模型上的标注，换个名字
for (const b of shell.app.querySelectorAll('.bar .btn')) if (b.textContent === '地名') { b.set('标注', 'label'); b.put(true); }
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); }).catch((e) => { console.error(e); fatal('3D 画面没能启动。'); });
