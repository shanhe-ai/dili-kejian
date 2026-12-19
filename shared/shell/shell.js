// 课件外壳：封面目录、场景与步骤、地名显隐、重置、全屏、平面图切换。
// 场景的写法见 shared/README.md。
import './compat.js';
import './shell.css';
import { h, button, toggle, segmented, ICON } from './ui.js';
import { fullscreen } from './input.js';

export function createShell({ title, subtitle, credit, scenes, onCover, beforeStep, labelsName = '地名' }) {
  // 单个知识点文件：打包脚本写入 window.__SOLO__ = { index, count }，只保留这一个场景，打开就进入
  const solo = window.__SOLO__;
  if (solo) {
    if (scenes.length !== solo.count) throw new Error(`course.json 写了 ${solo.count} 个场景，index.js 里有 ${scenes.length} 个`);
    scenes = [scenes[solo.index]]; title = scenes[0].title;
  }
  const app = document.getElementById('app');
  const canvasLayer = h('div.layer.layer-canvas'), labelLayer = h('div.layer.layer-labels');
  const briefTop = h('div.swap'), ctrl = h('div.ctrl.swap');
  const brief = h('aside.brief', null, briefTop, ctrl);
  const stageUi = h('div.stage-ui'), sheet = h('div.sheet');
  stageUi.append(sheet);

  const dots = h('div.dots');
  const bPrev = button('上一步', () => shell.prev(), { icon: 'prev' });
  const bNext = button('下一步', () => shell.next(), { kind: 'primary', icon: 'next' });
  const view = segmented([['3d', '立体图'], ['flat', '平面图']], '3d', (v) => shell.setFlat(v === 'flat'));
  const bLabels = toggle(labelsName, true, (v) => { shell.labels = v; emit('labels', v); }, { icon: 'label' });
  const bReset = button('重置', () => emit('reset'), { icon: 'reset' });
  let bigOn = false;
  try { bigOn = localStorage.getItem('dl_big') === '1'; } catch {}
  if (bigOn) document.documentElement.classList.add('big');
  const bBig = toggle('大屏', bigOn, (v) => {
    document.documentElement.classList.toggle('big', v);
    try { localStorage.setItem('dl_big', v ? '1' : '0'); } catch {}
    emit('layout');
  }, { icon: 'big' });
  const bFull = button('全屏', fullscreen.toggle, { icon: 'full' });
  fullscreen.onChange(() => bFull.set(fullscreen.on ? '退出' : '全屏', 'full'));
  const bar = h('nav.bar', null, solo ? null : button('目录', () => shell.cover(true), { icon: 'menu' }), bPrev, dots, bNext, h('div.spring'), view, bLabels, bReset, bBig, bFull);

  const sub = h('div.sub', null, '正在打开……');
  const cover = h('section.cover.show', null,
    h('div.credit', null, credit || ''), h('h1', null, title), sub,
    solo ? null : h('div.cover-list', null, scenes.map((s, i) => h('button.cover-card', { type: 'button', onClick: () => shell.go(i, 0) },
      h('i', null, String(i + 1)), h('b', { html: s.card || s.title }), h('span', null, s.question || '')))),
    solo ? null : h('a.cover-star', { href: 'https://github.com/shanhe-ai/dili-kejian', target: '_blank', rel: 'noopener noreferrer' }, '★ 开源免费《地理课件》（作者：山禾）· 好用欢迎到 GitHub 点个 Star 支持'));
  app.classList.add('in-cover'); // 载入期间不露出下面的操作条
  if (solo) cover.classList.add('solo');
  app.append(canvasLayer, labelLayer, stageUi, brief, bar, cover);
  const boot = document.getElementById('boot'); if (boot) boot.remove(); // HTML 里的静态提示，脚本能跑到这里就不需要了
  // 打开过程中出错时给出中文提示，不留下一直转圈的封面
  const failed = () => { if (!shell.ready) fatal(BROKEN); };
  addEventListener('error', failed); addEventListener('unhandledrejection', failed);

  // ---------- 事件 ----------
  const handlers = { labels: new Set(), reset: new Set(), layout: new Set() };
  const emit = (k, ...a) => handlers[k].forEach((f) => f(...a));

  // ---------- 场景与步骤 ----------
  let si = -1, pi = 0, leave = null;
  const setText = (head, text) => {
    briefTop.replaceChildren(h('div.brief-scene', null, scenes[si].title), h('h1', null, head), h('div.brief-text', { html: text || '' }));
  };

  const shell = {
    ready: false, app, canvasLayer, labelLayer, stageUi, sheet, labels: true, flat: false,
    on: (k, f) => { handlers[k].add(f); return () => handlers[k].delete(f); },
    get scene() { return si; }, get step() { return pi; }, get inCover() { return cover.classList.contains('show'); },
    /** 素材就绪后调用，封面才能点 */
    start() { shell.ready = true; sub.textContent = subtitle || ''; if (solo) shell.go(0, 0); else shell.cover(true); },
    /** 替换左下方的控件 */
    controls(...els) { ctrl.replaceChildren(...els.flat().filter(Boolean)); },
    say: setText,
    cover(v) {
      cover.classList.toggle('show', v); app.classList.toggle('in-cover', v);
      if (v) { if (leave) leave(); leave = null; shell.setFlat(false); if (si >= 0 && scenes[si].leave) scenes[si].leave(); si = -1; onCover && onCover(); }
      emit('layout');
    },
    go(s, p) {
      if (!shell.ready) return;
      if (leave) { leave(); leave = null; }
      if (s !== si) {
        if (si >= 0 && scenes[si].leave) scenes[si].leave();
        shell.setFlat(false);
        si = s;
        view.style.display = scenes[s].flat ? '' : 'none';
        dots.replaceChildren(...scenes[s].steps.map(() => h('i')));
        cover.classList.remove('show'); app.classList.remove('in-cover');
        if (scenes[s].enter) scenes[s].enter();
        emit('layout');
      }
      pi = p;
      const step = scenes[s].steps[p];
      [...dots.children].forEach((d, i) => { d.className = i === p ? 'on' : i < p ? 'past' : ''; });
      setText(step.title, step.text); ctrl.replaceChildren();
      if (beforeStep) beforeStep();
      leave = (step.enter && step.enter()) || null;
      if (shell.flat) emitFlat();
      const last = p === scenes[s].steps.length - 1;
      bPrev.disabled = s === 0 && p === 0;
      bNext.set(!last ? '下一步' : solo ? '从头再来' : s === scenes.length - 1 ? '回目录' : '下一场景', 'next');
    },
    next() { if (si < 0) return; if (pi < scenes[si].steps.length - 1) shell.go(si, pi + 1); else if (si < scenes.length - 1) shell.go(si + 1, 0); else if (solo) shell.go(0, 0); else shell.cover(true); },
    prev() { if (si < 0) return; if (pi > 0) shell.go(si, pi - 1); else if (si > 0) shell.go(si - 1, scenes[si - 1].steps.length - 1); },
    /** 立体图与课本平面图切换。场景给出 flat(sheet)：返回内容；或 onFlat(v)：自己处理 */
    setFlat(v) { if (shell.flat === v) { view.put(v ? 'flat' : '3d'); return; } shell.flat = v; view.put(v ? 'flat' : '3d'); emitFlat(); },
    redrawFlat() { if (shell.flat) emitFlat(); },
  };
  function emitFlat() {
    const s = scenes[si]; if (!s) { sheet.classList.remove('show'); app.classList.remove('on-paper'); return; }
    if (s.onFlat) { sheet.classList.remove('show'); s.onFlat(shell.flat); return; }
    if (shell.flat && s.flat) sheet.innerHTML = s.flat(pi);
    sheet.classList.toggle('show', shell.flat && !!s.flat); app.classList.toggle('on-paper', shell.flat && !!s.flat);
  }

  // 翻页笔
  addEventListener('keydown', (e) => {
    if (shell.inCover) return;
    if (e.key === 'PageDown' || e.key === 'ArrowRight') shell.next(); else if (e.key === 'PageUp' || e.key === 'ArrowLeft') shell.prev();
  });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('gesturestart', (e) => e.preventDefault()); addEventListener('gesturechange', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  addEventListener('resize', () => emit('layout'));
  return shell;
}

/** 一句话错误提示，例如浏览器不支持 3D */
export const fatal = (text) => { if (!document.querySelector('.fatal')) document.getElementById('app').append(h('div.fatal', null, text)); };
const BROKEN = '课件没能打开。请用新版 Edge、Chrome 或 Safari 打开，并在浏览器设置里开启“硬件加速”；如果用的是 360、QQ、搜狗浏览器，请切换到“极速模式”。';
export { ICON };
