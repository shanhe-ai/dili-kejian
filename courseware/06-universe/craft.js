// 舞台：一个航天器模型加背景，可以转、可以缩放。场景四的几个步骤共用。
import { ctx, THREE, onZoom, clamp, lerp } from './common.js';
import { model } from './models.js';
import { backdrop } from './backdrop.js';

const LON = -90; // 镜头正对 +Z，屏幕右边是 +X
let rigLights = null;
function lights() {
  if (rigLights) return rigLights; const g = new THREE.Group(), key = new THREE.DirectionalLight(0xfff4e2, 3.1), rim = new THREE.DirectionalLight(0x7fb0ff, 1.1), amb = new THREE.HemisphereLight(0xbcd2ff, 0x3a3f52, 1.15); g.add(key, key.target, rim, rim.target, amb); Object.assign(g, { key, rim, amb }); return (rigLights = g);
}
/** inset：四周留白；fit：模型大小。返回 { show(model, bg), hide(v) } */
export function makeCraft({ inset = {}, fit = .80, offX = 0 } = {}) {
  const { stage } = ctx, L = stage.add(lights()), root = stage.add(new THREE.Group()), holder = new THREE.Group(), S = { zoom: 1, key: '', vis: 1 }; root.add(holder);
  const e0 = new THREE.Vector3(), dir = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(); let bg = null, cur = null, spin = 0; const el = stage.renderer.domElement;
  stage.globe.root.visible = false; stage.setInset(inset); Object.assign(stage.rig, { wide: 1.25, degPerPx: .22 });
  const F = { light: new THREE.Vector3(), /** x、y：占演示区半宽、半高的比例；z：在模型后面多远；s：半径占演示区半高的比例 */ put(o, x, y, z, s) {
    const c = stage.camera.position, d0 = c.length(), k = (d0 + z) / d0, P = stage.rig.globePx() * Math.sqrt(1 - 1 / (d0 * d0)), W = stage.region.w / 2 / P, H = stage.region.h / 2 / P; dir.copy(c).multiplyScalar(-1 / d0); o.position.copy(dir).multiplyScalar(z).addScaledVector(r, x * W * k).addScaledVector(u, y * H * k); o.scale.setScalar(s * Math.min(H, W * .8) * k); o.updateMatrixWorld(true);
  } };
  const mount = (m, b) => {
    root.remove(bg && bg.obj); holder.clear(); cur = model(m); cur.rotation.set(0, 0, 0); holder.add(cur); bg = backdrop(b); root.add(bg.obj); spin = 0; S.zoom = 1;
    const g = !!bg.ground; stage.rig.latMin = bg.latMin || (g ? 4 : -60); stage.rig.latMax = g ? 50 : 60; stage.rig.target.set(0, bg.up !== undefined ? bg.up : g ? .52 : 0, 0); stage.rig.min = stage.rig.max = fit; stage.home({ lat: bg.lat || (g ? 13 : 16), lon: LON + (g ? 24 : 26), fit, offX, offY: 0 }, 0); stage.touch();
  };
  /** 换一个模型：画面先暗下去，再亮起来 */
  S.show = (m, b, fast) => {
    const id = m + b; if (id === S.key) return; S.key = id; if (fast || !cur) { mount(m, b); return; }
    stage.tween('swap', .18, (t) => { el.style.opacity = 1 - t; }, { done: () => { mount(m, b); stage.tween('swap', .34, (t) => { el.style.opacity = t; S.grow = lerp(.82, 1, t); }); } });
  };
  S.grow = 1; stage.own({ remove() { el.style.opacity = ''; stage.setInset({}); } });
  stage.tick((dt) => { spin += dt * (bg && bg.ground ? 0 : 9); });
  onZoom((k) => { S.zoom = clamp(S.zoom * k, .6, 1.9); stage.touch(); });
  stage.onFrame(() => {
    const e = stage.camera.matrixWorld.elements; r.set(e[0], e[1], e[2]); u.set(e[4], e[5], e[6]); e0.set(e[8], e[9], e[10]); if (!bg) return;
    holder.scale.setScalar(S.zoom * S.grow * (bg.ground ? .92 : 1)); holder.visible = S.vis > .01; holder.position.copy(r).multiplyScalar((1 - S.vis) * -4.5).addScaledVector(u, (1 - S.vis) * 1.6); if (!bg.ground) cur.rotation.y = (spin % 360) * Math.PI / 180;
    if (bg.light) F.light.copy(bg.light); else F.light.copy(r).multiplyScalar(-.80).addScaledVector(u, .42).addScaledVector(e0, .62).normalize();
    L.key.position.copy(F.light).multiplyScalar(10); L.rim.position.copy(F.light).multiplyScalar(-6).addScaledVector(u, 6); bg.frame(F);
  });
  return S;
}
