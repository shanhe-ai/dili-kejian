import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
import './universe.css';
import { ctx, loading, listenZoom } from './common.js';
import s1 from './scenes/s1-cosmos.js';
import s2 from './scenes/s2-planets.js';
import s3 from './scenes/s3-life.js';
import s4 from './scenes/s4-explore.js';

const scenes = [s1, s2, s3, s4], shell = ctx.shell = createShell({
  title: '宇宙中的地球', subtitle: '七年级上册 第一章', credit: '影像：NASA、USGS、STScI', scenes: scenes.slice(),
  beforeStep: () => ctx.stage.clear(),
  onCover() { ctx.stage.clear(); ctx.stage.setInset({}); s1.cover(); },
});
createStage(shell).then((stage) => { ctx.stage = stage; listenZoom(shell.canvasLayer); window.__lesson = ctx; return Promise.all(loading); }).then(() => shell.start())
  .catch((e) => { console.error(e); fatal('这台电脑的浏览器没能启动 3D 画面。请换用新版 Edge、Chrome 或 Safari，并在浏览器设置里打开“使用硬件加速”。'); });
