// 往地球上叠加数据：颜色图层、换底图、成千上万个点、许多条线、自定义对象。用法见 README.md。
// 位置都在显卡里按经纬度计算，所以展开成平面、换中央经线、切成半球时自动跟着走。
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { D2R, llToVec, vecToLl, wrapLon, angularDistance, lerp } from './geo.js';

/** 着色器片段：自己写顶点着色器时放在最前面，uniforms 里并入 geoUniforms(globe) */
export const GEO_GLSL = /* glsl */`
uniform float uUnfold, uLon0; uniform vec3 uEast, uFront; uniform mat4 uHalfA, uHalfB; uniform float uCutMode;
float geoWrap(float d) { return mod(d + 180., 360.) - 180.; }
mat4 geoHalf(float lat, float lon) { float w = geoWrap(lon); return (uCutMode < 1.5 ? lat >= 0. : w > -20. && w <= 160.) ? uHalfA : uHalfB; }
// p：纬度（度）、相对中央经线的经度（度）、半径（地面是 1）→ 地球本地坐标
vec3 geoLocalA(vec3 p) {
  float A = radians(p.x), B = radians(p.y), k = 1. - uUnfold, h = p.z - 1., x, y, z;
  if (k < 1e-4) { x = B; y = A; z = 1. + h; }
  else {
    float ha = sin(k * A * .5), hb = sin(k * B * .5), cA = cos(k * A), cB = cos(k * B), sB = sin(k * B);
    x = cA * sB / k + h * cA * sB; y = sin(k * A) / k + h * sin(k * A);
    z = 1. - (2. * ha * ha + cA * 2. * hb * hb) / k + h * cA * cB;
  }
  vec3 q = uEast * x + vec3(0., y, 0.) + uFront * z;
  if (uCutMode > .5) q = (geoHalf(p.x, p.y + degrees(uLon0)) * vec4(q, 1.)).xyz;
  return q;
}
// p：纬度（度）、经度（度）、半径 → 地球本地坐标
vec3 geoLocal(vec3 p) { return geoLocalA(vec3(p.x, geoWrap(p.y - degrees(uLon0)), p.z)); }
// 外法线（本地坐标）
vec3 geoNormal(vec3 p) {
  float k = 1. - uUnfold, A = radians(p.x) * k, B = radians(geoWrap(p.y - degrees(uLon0))) * k;
  vec3 n = uEast * (cos(A) * sin(B)) + vec3(0., sin(A), 0.) + uFront * (cos(A) * cos(B));
  if (uCutMode > .5) n = mat3(geoHalf(p.x, p.y)) * n;
  return n;
}
// 朝向镜头的程度：1 正对，0 在边缘，小于 0 转到了背面
float geoFacing(vec3 p) {
  vec3 w = (modelMatrix * vec4(geoLocal(p), 1.)).xyz;
  return dot(normalize(mat3(modelMatrix) * geoNormal(p)), normalize(cameraPosition - w));
}
`;
export const geoUniforms = (globe) => { const u = globe.u; return { uUnfold: u.uUnfold, uLon0: u.uLon0, uEast: u.uEast, uFront: u.uFront, uHalfA: u.uHalfA, uHalfB: u.uHalfB, uCutMode: u.uCutMode }; };

const isPair = (a) => typeof a[0] === 'number';

/** 折线 → 线段。长线段沿大圆加密（不会钻进地面），跨过地图左右边缘的地方断开 */
function segments(paths, lon0, r, dense) {
  const pos = [], dist = [];
  for (const path of paths) {
    let run = 0;
    for (let i = 1; i < path.length; i++) {
      const [la0, lo0] = path[i - 1], [la1, lo1] = path[i], d = angularDistance(la0, lo0, la1, lo1), n = Math.max(1, Math.ceil(d / dense));
      const A = llToVec(la0, lo0), B = llToVec(la1, lo1), w = d * D2R;
      let p = [la0, wrapLon(lo0 - lon0)];
      for (let j = 1; j <= n; j++) {
        let q;
        if (j === n) q = [la1, wrapLon(lo1 - lon0)]; else {
          const t = j / n, ka = Math.sin((1 - t) * w) / Math.sin(w), kb = Math.sin(t * w) / Math.sin(w), v = vecToLl([0, 1, 2].map((c) => A[c] * ka + B[c] * kb)); q = [v.lat, wrapLon(v.lon - lon0)];
        }
        const s = d / n, put = (a, b, t0, t1) => { pos.push(a[0], a[1], r, b[0], b[1], r); dist.push(run + s * t0, run + s * t1); };
        if (Math.abs(q[1] - p[1]) > 180) { // 跨缝
          const e = p[1] > 0 ? 180 : -180, t = (e - p[1]) / (q[1] + 2 * e - p[1] || 1), m = lerp(p[0], q[0], t);
          put(p, [m, e], 0, t); put([m, -e], q, t, 1);
        } else put(p, q, 0, 1);
        run += s; p = q;
      }
    }
  }
  return { pos, dist };
}

export function layers(stage, { aniso, onSync, base }) {
  const { globe: main } = stage, cache = new Map();
  const prep = (t, filter) => {
    t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; t.premultiplyAlpha = true;
    if (filter === 'nearest') { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
    return t;
  };
  /** 网址的贴图会缓存，画布每次新建 */
  function texture(src, filter = 'linear') {
    if (src && src.isTexture) return { t: src, ready: Promise.resolve(src) };
    if (typeof src !== 'string') { const t = prep(new THREE.CanvasTexture(src), filter); return { t, own: true, ready: Promise.resolve(t) }; }
    const key = filter + src; let c = cache.get(key);
    if (!c) {
      c = { t: null }; cache.set(key, c);
      c.ready = new Promise((ok, bad) => new THREE.TextureLoader().load(src, (t) => { c.t = prep(t, filter); ok(c.t); }, undefined, () => { cache.delete(key); bad(new Error('图层贴图加载失败')); }));
    }
    return c;
  }
  const report = (e) => console.error(e);

  return {
    /** 提前载入贴图，进入步骤时立即可见。filter 要和使用时一致 */
    preload: (list, filter) => Promise.all(list.map((s) => texture(s, filter).ready.then((t) => { stage.renderer.initTexture(t); return t; }))),

    /** 等距圆柱投影的颜色图层，贴在底图上面、经纬网下面。最多同时 4 层 */
    layer(src, { opacity = 1, filter = 'linear', relief = 0, globe = main } = {}) {
      const slot = globe.slots.indexOf(null); if (slot < 0) throw new Error('颜色图层最多同时 4 层，先 remove() 不用的');
      const A = globe.u.uLayerA.value, put = (v) => { A.setComponent(slot, L.on ? v : 0); stage.touch(); };
      let cur = null, gone = false;
      const L = {
        on: false, opacity,
        set(next) {
          const c = cur, n = texture(next, filter), use = (t) => {
            if (gone || cur !== n) return; globe.u['uL' + slot].value = t; L.on = true; put(L.opacity); if (c && c !== n && c.own) c.t.dispose();
          };
          cur = n; if (n.t) use(n.t); else n.ready.then(use, report);
          L.ready = n.ready; return L;
        },
        /** 画布内容改了以后调用 */
        update() { if (cur && cur.t) { cur.t.needsUpdate = true; stage.touch(); } return L; },
        show(v) { L.opacity = v; put(v); return L; },
        fade(v, dur = .8) { const a = L.opacity; stage.tween(null, dur, (t) => L.show(lerp(a, v, t))); return L; },
        remove() { if (gone) return; gone = true; A.setComponent(slot, 0); globe.u['uL' + slot].value = null; globe.slots[slot] = null; if (cur && cur.own) cur.t.dispose(); stage.touch(); },
      };
      globe.slots[slot] = L; globe.u.uLayerR.value.setComponent(slot, relief);
      return stage.own(L.set(src));
    },

    /** 换底图（等距圆柱投影）。raw：按原色显示，不做卫星影像的提亮。离开步骤时恢复 */
    baseMap(src, { raw = true, globe = main } = {}) {
      const u = globe.u, n = texture(src); let gone = false;
      const use = (t) => { if (!gone) { u.uDay.value = t; u.uRaw.value = raw ? 1 : 0; stage.touch(); } };
      if (n.t) use(n.t); else n.ready.then(use, report);
      return stage.own({ ready: n.ready, remove() { if (gone) return; gone = true; u.uDay.value = base(); u.uRaw.value = 0; if (n.own) n.t.dispose(); stage.touch(); } });
    },

    /**
     * 许多个点。data：[{ lat, lon, size, color, r, t }, …]，或 { lat, lon, size, color, r, t } 六个数组（后四个可省略）。
     * size 是 1080p 下的直径（像素）；color 是 '#rrggbb'；t 是 0–1 的出现次序，配合 progress(t)
     */
    points(data, { size = 8, color = '#ff5f57', opacity = 1, outline = 0, outlineColor = '#ffffff', soft = false, r = 1.004, globe = main, order = 3 } = {}) {
      const A = Array.isArray(data), n = A ? data.length : data.lat.length, get = (k, i, d) => { const v = A ? data[i][k] : data[k] && data[k][i]; return v === undefined ? d : v; };
      const pos = new Float32Array(n * 3), sz = new Float32Array(n), col = new Float32Array(n * 3), at = new Float32Array(n), seen = new Map();
      const rgb = (c) => { let v = seen.get(c); if (!v) { v = stage.color(c); seen.set(c, v); } return v; };
      for (let i = 0; i < n; i++) { pos.set([get('lat', i), get('lon', i), get('r', i, r)], i * 3); sz[i] = get('size', i, size); rgb(get('color', i, color)).toArray(col, i * 3); at[i] = get('t', i, 0); }
      const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3);
      g.setAttribute('position', P); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); g.setAttribute('aT', new THREE.BufferAttribute(at, 1));
      const u = { ...geoUniforms(globe), uScale: { value: 1 }, uOpacity: { value: opacity }, uShow: { value: 1 }, uRing: { value: outline }, uRingCol: { value: stage.color(outlineColor) }, uSoft: { value: soft ? 1 : 0 } };
      const m = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthTest: false, depthWrite: false,
        vertexShader: `${GEO_GLSL}attribute float aSize, aT; attribute vec3 aColor; uniform float uScale, uShow; varying vec3 vC; varying float vS, vE;
void main() { vC = aColor; vS = aSize * uScale; vE = smoothstep(.0, .12, geoFacing(position)); gl_PointSize = vS + 1.;
  gl_Position = aT > uShow || vE <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(geoLocal(position), 1.); }`,
        fragmentShader: `precision highp float; varying vec3 vC; varying float vS, vE; uniform float uOpacity, uRing, uSoft, uScale; uniform vec3 uRingCol;
void main() { float R = vS * .5, d = length(gl_PointCoord - .5) * (vS + 1.); float a = mix(1. - smoothstep(R - .6, R + .4, d), smoothstep(R, 0., d), uSoft); if (a < .004) discard;
  float w = uRing * uScale; gl_FragColor = vec4(w > 0. ? mix(vC, uRingCol, smoothstep(R - w - .5, R - w + .5, d)) : vC, a * uOpacity * vE); }`,
      }));
      m.frustumCulled = false; m.renderOrder = order; globe.root.add(m);
      const off = onSync(() => { u.uScale.value = stage.px; });
      const o = {
        obj: m, count: n, data: pos, // data：每个点的纬度、经度、半径，改完调用 update()
        update() { P.needsUpdate = true; stage.touch(); return o; },
        /** 只显示次序 t 以内的点 */
        progress(t) { u.uShow.value = t; stage.touch(); return o; },
        grow(dur = 3, opt) { o.progress(0); stage.tween(null, dur, (t) => o.progress(t), { easing: (t) => t, ...opt }); return o; },
        fade(v, dur = .6) { const a = u.uOpacity.value; stage.tween(null, dur, (t) => { u.uOpacity.value = lerp(a, v, t); }); return o; },
        show(v) { m.visible = v; stage.touch(); return o; },
        remove() { off(); if (m.parent) m.parent.remove(m); g.dispose(); m.material.dispose(); stage.touch(); },
      };
      stage.touch(); return stage.own(o);
    },

    /** 许多条线，一次画完。paths：[[[纬度, 经度], …], …]，也可以只给一条 */
    lines(paths, { color = '#ffffff', width = 4, opacity = 1, ghost = 0, dashed = false, dash = [2, 1.6], r = 1.004, dense = 2, globe = main, order = 2 } = {}) {
      const norm = (p) => (p.length && isPair(p[0]) ? [p] : p); let src = norm(paths), g = null, total = 0, p = 1, lon0 = null;
      const mk = (op, depth) => {
        const m = new LineMaterial({ color: stage.color(color), linewidth: width * stage.rem10, transparent: true, opacity: op, dashed, dashSize: dash[0], gapSize: dash[1], depthTest: depth, depthWrite: false });
        Object.assign(m.uniforms, geoUniforms(globe));
        m.vertexShader = GEO_GLSL + m.vertexShader.replace('vec4( instanceStart, 1.0 )', 'vec4( geoLocalA( instanceStart ), 1.0 )').replace('vec4( instanceEnd, 1.0 )', 'vec4( geoLocalA( instanceEnd ), 1.0 )');
        if (!/geoLocalA\( instanceEnd/.test(m.vertexShader)) throw new Error('three 的线条着色器变了，layers.js 要跟着改');
        return m;
      };
      const list = [[mk(opacity, true), order], ...(ghost ? [[mk(ghost, false), order - 1]] : [])].map(([m, ord]) => { const l = new LineSegments2(new LineSegmentsGeometry(), m); l.frustumCulled = false; l.renderOrder = ord; globe.root.add(l); return l; });
      const build = () => {
        lon0 = globe.lon0; const s = segments(src, lon0, r, dense), old = g; total = s.dist.length / 2;
        g = new LineSegmentsGeometry(); g.setPositions(s.pos.length ? s.pos : [0, 0, 0, 0, 0, 0]);
        const b = new THREE.InstancedInterleavedBuffer(new Float32Array(s.dist.length ? s.dist : [0, 0]), 2, 1);
        g.setAttribute('instanceDistanceStart', new THREE.InterleavedBufferAttribute(b, 1, 0)); g.setAttribute('instanceDistanceEnd', new THREE.InterleavedBufferAttribute(b, 1, 1));
        list.forEach((l) => { l.geometry = g; }); if (old) old.dispose(); cut();
      };
      const cut = () => { const c = Math.round(total * p); g.instanceCount = c; list.forEach((l) => { l.visible = o.shown && c > 0; }); stage.touch(); };
      const off = onSync(() => { if (lon0 !== globe.lon0) build(); list.forEach((l) => { l.material.linewidth = width * stage.rem10; }); });
      const o = {
        obj: list[0], shown: true,
        set(next) { src = norm(next); build(); return o; },
        progress(t) { p = t; cut(); return o; },
        grow(dur = 1.6, opt) { o.progress(0); stage.tween(null, dur, (t) => o.progress(t), opt); return o; },
        fade(v, dur = .4) { const a = list[0].material.opacity; stage.tween(null, dur, (t) => { list[0].material.opacity = lerp(a, v, t); }); return o; },
        color(c) { list.forEach((l) => l.material.color.copy(stage.color(c))); stage.touch(); return o; },
        show(v) { o.shown = v; cut(); return o; },
        remove() { off(); list.forEach((l) => { if (l.parent) l.parent.remove(l); l.material.dispose(); }); g.dispose(); stage.touch(); },
      };
      build(); return stage.own(o);
    },

    /** 把自己的 three 对象钉在某个经纬度：本地 Y 轴朝天，X 轴朝东，-Z 轴朝北。展开时跟着走 */
    pin(obj, { lat, lon, r = 1, globe = main }) {
      const P = { obj, lat, lon, r }, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m = new THREE.Matrix4();
      globe.root.add(obj);
      const place = () => {
        globe.local(P.lat, P.lon, P.r, obj.position); globe.normal(P.lat, P.lon, Y);
        const e = llToVec(0, globe.lon0 + wrapLon(P.lon - globe.lon0) * (1 - globe.unfold) + 90); X.set(e[0], e[1], e[2]); Z.crossVectors(X, Y);
        obj.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z));
      };
      const off = onSync(place); place(); stage.touch();
      P.remove = () => { off(); if (obj.parent) obj.parent.remove(obj); stage.touch(); };
      return stage.own(P);
    },
  };
}
