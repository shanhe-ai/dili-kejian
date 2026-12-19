// 地球：贴图、昼夜、经纬网、分带、球面展开、切开成两个半球。可以同时建多个（共用贴图）。
import * as THREE from 'three';
import { earthVert, earthFrag, airVert, airFrag } from './shaders.js';
import { D2R, R2D, llToVec, vecToLl, unfoldPoint, wrapLon, clamp } from './geo.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
export const ZONE_COLORS = ['#69aef2', '#62b96a', '#f0654e', '#62b96a', '#69aef2'];

/** 按经纬度分块建网格：在赤道、20°W、160°E 和中央经线的背面断开，这样能切开也能展开 */
function buildGeometry(lon0, step) {
  const cuts = [-180, 180, wrapLon(-20 - lon0), wrapLon(160 - lon0)].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  const pos = [], geo = [], hemi = [], idx = [];
  for (let c = 0; c < cuts.length - 1; c++) for (const ns of [1, -1]) {
    const a0 = cuts[c], a1 = cuts[c + 1], nx = Math.ceil((a1 - a0) / step), ny = Math.ceil(90 / step);
    const mid = wrapLon((a0 + a1) / 2 + lon0), ew = mid > -20 && mid < 160 ? 1 : -1, base = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const a = a0 + (a1 - a0) * i / nx, la = ns > 0 ? 90 * j / ny : -90 + 90 * j / ny;
      pos.push(...llToVec(la, a + lon0)); geo.push(a * D2R, la * D2R); hemi.push(ew, ns);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const p = base + j * (nx + 1) + i, q = p + nx + 1;
      idx.push(p, p + 1, q + 1, p, q + 1, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aGeo', new THREE.Float32BufferAttribute(geo, 2));
  g.setAttribute('aHemi', new THREE.Float32BufferAttribute(hemi, 2));
  g.setIndex(idx);
  return g;
}

export class Globe {
  constructor({ textures, segment = 2.5, atmosphere = true }) {
    this.root = new THREE.Group();
    this.segment = segment; this.slots = [null, null, null, null]; this.lon0 = 0; this.cutMode = 0; this.cut = 0; this.cutTurn = 0;
    this.halfA = new THREE.Matrix4(); this.halfB = new THREE.Matrix4();
    const c = (s) => new THREE.Color().setStyle(s, THREE.LinearSRGBColorSpace);
    this.u = {
      uDay: { value: textures.day }, uWinter: { value: textures.winter }, uNight: { value: textures.night },
      uSeason: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uLight: { value: 0 }, uUnfold: { value: 0 }, uLon0: { value: 0 },
      uEast: { value: V(llToVec(0, 90)) }, uFront: { value: V(llToVec(0, 0)) }, uHalfA: { value: this.halfA }, uHalfB: { value: this.halfB }, uCutMode: { value: 0 },
      uBands: { value: 0 }, uBandLim: { value: new THREE.Vector2(23.5, 66.5) }, uBandCol: { value: ZONE_COLORS.map(c) }, uBandOn: { value: [1, 1, 1, 1, 1] }, uDim: { value: 1 },
      uGrid: { value: 0 }, uGridStep: { value: new THREE.Vector2(30, 30) }, uGrow: { value: new THREE.Vector2(1, 1) }, uGrowStart: { value: 0 }, uPx: { value: 1.2 },
      uLatCol: { value: c('#ffffff') }, uLonCol: { value: c('#ffffff') },
      // 颜色图层（stage.layer）：四个槽位的贴图、透明度、透出底图明暗的程度；uRaw：底图按原色显示
      uL0: { value: null }, uL1: { value: null }, uL2: { value: null }, uL3: { value: null }, uLayerA: { value: new THREE.Vector4(0, 0, 0, 0) }, uLayerR: { value: new THREE.Vector4(0, 0, 0, 0) }, uRaw: { value: 0 },
    };
    this.mesh = new THREE.Mesh(buildGeometry(0, segment), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: earthVert, fragmentShader: earthFrag, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);

    // 切面
    const face = new THREE.CircleGeometry(.9985, 96);
    const mat = (col) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: c(col) } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 v; uniform vec3 c; void main(){ float r = length(v); gl_FragColor = vec4(mix(c * .72, c, smoothstep(0., .97, r)) + smoothstep(.972, .985, r) * .25, 1.); }' });
    this.capA = new THREE.Mesh(face, mat('#c98a5a')); this.capB = new THREE.Mesh(face, mat('#c98a5a'));
    for (const m of [this.capA, this.capB]) { m.matrixAutoUpdate = false; m.visible = false; this.root.add(m); }

    if (atmosphere) {
      this.airU = { uCenter: { value: new THREE.Vector3() }, uSunW: { value: new THREE.Vector3(1, 0, 0) }, uR: { value: 1 }, uAmt: { value: 1 }, uLight: this.u.uLight };
      this.air = new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 24), new THREE.ShaderMaterial({ uniforms: this.airU, vertexShader: airVert, fragmentShader: airFrag, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.air.renderOrder = -1; this.root.add(this.air);
    }
  }
  get unfold() { return this.u.uUnfold.value; }
  set unfold(t) { this.u.uUnfold.value = t; }
  /** 换中央经线（展开后的地图以它居中） */
  setCenterLon(lon0) {
    if (lon0 === this.lon0) return;
    this.lon0 = lon0; this.u.uLon0.value = lon0 * D2R;
    this.u.uEast.value.set(...llToVec(0, lon0 + 90)); this.u.uFront.value.set(...llToVec(0, lon0));
    this.mesh.geometry.dispose(); this.mesh.geometry = buildGeometry(lon0, this.segment);
  }
  /** 切开。mode：'ns' 南北，'ew' 东西，null 合上；gap 分开的距离；turn 0–1 把两半转到正面（只用于东西） */
  setCut(mode, gap = 0, turn = 0) {
    this.cutMode = mode && (gap > 1e-4) ? (mode === 'ns' ? 1 : 2) : 0; this.u.uCutMode.value = this.cutMode;
    const on = this.cutMode > 0; this.capA.visible = this.capB.visible = on;
    const A = this.halfA.identity(), B = this.halfB.identity();
    if (!on) return;
    const m = new THREE.Matrix4(), face = new THREE.Matrix4();
    if (mode === 'ns') {
      A.makeTranslation(0, gap, 0); B.makeTranslation(0, -gap, 0); face.makeRotationX(-Math.PI / 2);
    } else {
      const e = llToVec(0, 70), ang = turn * Math.PI / 2;
      A.makeTranslation(e[0] * gap, 0, e[2] * gap).multiply(m.makeRotationY(-ang));
      B.makeTranslation(-e[0] * gap, 0, -e[2] * gap).multiply(m.makeRotationY(ang));
      face.makeRotationY(70 * D2R + Math.PI / 2);
    }
    this.capA.matrix.multiplyMatrices(A, face); this.capB.matrix.multiplyMatrices(B, face);
  }
  /** 经纬度 → 本地坐标，跟随展开和切开 */
  local(lat, lon, r = 1, out = new THREE.Vector3(), a) {
    const p = this.unfold > 0 ? unfoldPoint(lat, a === undefined ? wrapLon(lon - this.lon0) : a, this.lon0, this.unfold, r) : llToVec(lat, a === undefined ? lon : a + this.lon0, r);
    out.set(p[0], p[1], p[2]);
    if (this.cutMode) { const w = wrapLon(lon); out.applyMatrix4((this.cutMode === 1 ? lat >= 0 : w > -20 && w <= 160) ? this.halfA : this.halfB); }
    return out;
  }
  /** 经纬度处的外法线（本地坐标），用来判断标注是否转到背面 */
  normal(lat, lon, out = new THREE.Vector3()) {
    const k = 1 - this.unfold, a = wrapLon(lon - this.lon0);
    const p = llToVec(lat * k, this.lon0 + a * k); out.set(p[0], p[1], p[2]);
    if (this.cutMode) { const w = wrapLon(lon); out.transformDirection((this.cutMode === 1 ? lat >= 0 : w > -20 && w <= 160) ? this.halfA : this.halfB); }
    return out;
  }
  /** 射线（世界坐标）→ 经纬度；没碰到返回 null。展开途中和切开时不可用 */
  pick(ray) {
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert(), r = ray.clone().applyMatrix4(inv), t = new THREE.Vector3();
    if (this.cutMode) return null;
    if (this.unfold < .001) { return r.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), t) ? vecToLl([t.x, t.y, t.z]) : null; }
    if (this.unfold < .999) return null;
    const f = this.u.uFront.value, e = this.u.uEast.value;
    if (!r.intersectPlane(new THREE.Plane(f.clone(), -1), t)) return null;
    const x = t.dot(e) * R2D, y = t.y * R2D;
    if (Math.abs(x) > 184 || Math.abs(y) > 94) return null;
    return { lat: clamp(y, -90, 90), lon: wrapLon(clamp(x, -179.99, 180) + this.lon0) };
  }
  /** 太阳方向（世界坐标）写进着色器 */
  setSunWorld(dir) {
    const q = this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.u.uSun.value.copy(dir).applyQuaternion(q).normalize();
  }
  setSunLl(lat, lon) { this.u.uSun.value.set(...llToVec(lat, lon)); }
  sync() {
    if (!this.air) return;
    this.root.getWorldPosition(this.airU.uCenter.value);
    this.airU.uR.value = this.root.getWorldScale(new THREE.Vector3()).x;
    this.airU.uSunW.value.copy(this.u.uSun.value).transformDirection(this.root.matrixWorld);
    this.airU.uAmt.value = Math.max(0, 1 - this.unfold * 6) * (this.cutMode ? 0 : 1) * this.u.uDim.value;
    this.air.visible = this.airU.uAmt.value > .001;
  }
}
