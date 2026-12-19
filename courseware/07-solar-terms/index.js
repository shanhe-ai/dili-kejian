import { createShell, fatal } from '../../shared/shell/shell.js';
import { h } from '../../shared/shell/ui.js';
import { createStage } from '../../shared/globe/stage.js';
import './terms.css';
import { ctx, S } from './common.js';
import { orbit } from './orbit.js';
import s1 from './scenes/s1-orbit.js';
import s2 from './scenes/s2-shadow.js';
import s3 from './scenes/s3-farm.js';

const scenes = [s1, s2, s3];
const shell = ctx.shell = createShell({
  title: '二十四节气', subtitle: '八年级下册 跨学科主题学习', credit: h('span', { style: { display: 'block', textAlign: 'right' } }, '卫星影像：NASA；气温和降水资料：NOAA', h('br'), '日期是大致日期，各年相差一两天'), scenes,
  beforeStep: () => ctx.stage.clear(),
  onCover() { // 封面：地球沿轨道走，经过的节气依次亮起
    const { stage } = ctx; stage.clear(); S.lambda = 315; const o = orbit({ names: 'all', cover: true }); o.playing = true; o.speed = 12;
  },
});
createStage(shell).then((stage) => { ctx.stage = stage; window.__lesson = ctx; shell.start(); })
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
