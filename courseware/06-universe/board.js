// 八颗行星回到各自轨道的操作板：可以依次播放，也可以用手拖，松手后飞到自己的轨道上。
import { h } from '../../shared/shell/ui.js';
import { ctx } from './common.js';
import { makeSun } from './body.js';
import { planetPicture } from './solar.js';
import { PLANETS } from './data.js';

const X = (i) => 11 + i * 11.6, SLOT_Y = 36, TRAY_Y = 79; // 百分比
const TRAY = [3, 6, 0, 5, 7, 1, 4, 2]; // 开始时各行星在下面一排的位置
/** onPlace(i)：第 i 颗回到轨道；onTouch()：有人动手拖了 */
export function makeBoard({ onPlace = () => {}, onTouch = () => {} } = {}) {
  const { stage } = ctx, el = h('div.board'), S = { el, at: PLANETS.map(() => false) }; // at[行星]：是否已经在自己的轨道上
  el.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${PLANETS.map((_, i) => `<path d="M${X(i) - 5} 2Q${X(i) + 5} ${SLOT_Y} ${X(i) - 5} ${SLOT_Y * 2 - 2}" fill="none" stroke="#8fa9d6" stroke-width="3" vector-effect="non-scaling-stroke" opacity=".7"/>`).join('')}</svg>`;
  el.append(...PLANETS.map((_, i) => h('div.slot', { style: { left: X(i) + '%', top: SLOT_Y + '%' } }, String(i + 1))));
  const tokens = PLANETS.map((p) => h('div.token', { 'data-planet': p.key }, h('img', { src: planetPicture(p.key), alt: '', draggable: 'false' }), h('span', null, p.name))); el.append(...tokens);
  const put = (i) => { const t = tokens[i]; t.style.left = X(S.at[i] ? i : TRAY[i]) + '%'; t.style.top = (S.at[i] ? SLOT_Y : TRAY_Y) + '%'; t.style.transform = ''; t.classList.toggle('placed', S.at[i]); };
  S.place = (i) => { S.at[i] = true; put(i); onPlace(i); };
  S.reset = () => { S.at.fill(false); tokens.forEach((_, i) => put(i)); };
  tokens.forEach((t, i) => {
    let id = null, x0 = 0, y0 = 0;
    t.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; t.setPointerCapture(id); x0 = e.clientX; y0 = e.clientY; t.classList.add('held'); onTouch(); });
    t.addEventListener('pointermove', (e) => { if (e.pointerId === id) t.style.transform = `translate(${e.clientX - x0}px,${e.clientY - y0}px) scale(1.12)`; });
    const end = (e) => { if (e.pointerId !== id) return; id = null; t.classList.remove('held'); if (e.type === 'pointerup') S.place(i); else put(i); };
    t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
  });
  // 左边露出半个太阳
  stage.globe.root.visible = false; stage.rig.drag = false; const sun = stage.add(makeSun()), v = new stage.THREE.Vector3();
  stage.onFrame(() => {
    const e = stage.camera.matrixWorld.elements, R = stage.rig.globePx(), b = el.getBoundingClientRect(), x = -stage.region.w / 2 / R - .80, y = (stage.region.y + stage.region.h / 2 - (b.top + b.height * SLOT_Y / 100)) / R;
    sun.position.copy(v.set(e[0] * x + e[4] * y, e[1] * x + e[5] * y, e[2] * x + e[6] * y)); sun.scale.setScalar(.95); sun.face();
  });
  stage.overlay(el); S.reset(); return S;
}
