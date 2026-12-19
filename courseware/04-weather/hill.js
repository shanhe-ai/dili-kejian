// 地形雨立体模型：一列山脉、来自海洋的湿润气流、云、雨。山高和风向都能改。示意，未按真实比例。
// 坐标：X 横穿山脉，Y 向上，Z 沿着山脉；山脊在 X = 0。uDir = 1 表示风从 -X 吹向 +X。1 单位高度 ≈ 1.5 千米
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';

const LX = 5.6, LZ = 2.5, KM = 1 / 1.5;
/** 两侧一年的降水量（毫米），示意：山越高，迎风坡越多，背风坡越少 */
export const hillRain = (km) => ({ wind: Math.round((600 + 550 * km) / 50) * 50, lee: Math.round(600 * Math.exp(-.42 * km) / 10) * 10 });
const NOISE = `float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }`;
// 气流贴着山走的高度
const FLOW = `uniform float uH, uDir, uCloud, uTime; float hill(float x) { return uH * exp(-x * x / 2.6); }`;

let K = null;
function build(stage) {
  const g = new THREE.Group(), u = { uH: { value: 2 }, uDir: { value: 1 }, uCloud: { value: 1 }, uTime: { value: 0 }, uPx: { value: 1 } };
  const mat = (o) => new THREE.ShaderMaterial({ ...o, uniforms: u });
  const put = (geo, m, order = 0) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; g.add(o); return o; };
  // 背景天空
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  put(quad, mat({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: 'precision highp float; varying vec2 v; void main(){ gl_FragColor = vec4(mix(vec3(.80, .88, .94), vec3(.24, .47, .76), smoothstep(.12, 1., v.y)), 1.); }' }), -30);

  // ---------- 地形 ----------
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, sm = (t) => t * t * (3 - 2 * t);
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
  const ridged = (x, y) => { let s = 0, a = .5, w = 1; for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n; s += n * a * w; w = Math.min(1, n * 1.7); a *= .5; const t = x * 1.7 + y * 1.1; y = y * 1.7 - x * 1.1 + 5; x = t; } return s; };
  const shape = (x, z) => { const c = .22 * Math.sin(z * 1.3) + .12 * Math.sin(z * 3.1 + 1), d = x - c, e = Math.exp(-d * d / 2.1), r = ridged(x * .85 + 9, z * .85 + 4); return e * (.46 + .72 * r * (.55 + .45 * e)); };
  const low = (x, z) => .16 + .10 * noise(x * 1.4 + 3, z * 1.4) + .05 * noise(x * 4, z * 4) - .62 * sm(Math.min(1, Math.max(0, (Math.abs(x) - 3.7 - .35 * noise(z * 1.5, 7 + Math.sign(x))) / .9)));
  const NX = 260, NZ = 110, P = [], S = [], G = [], I = [], e = .015;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = -LX + 2 * LX * i / NX, z = -LZ + 2 * LZ * j / NZ; P.push(x, low(x, z), z); S.push(shape(x, z));
    G.push((shape(x + e, z) - shape(x - e, z)) / 2 / e, (shape(x, z + e) - shape(x, z - e)) / 2 / e, (low(x + e, z) - low(x - e, z)) / 2 / e, (low(x, z + e) - low(x, z - e)) / 2 / e);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tg.setAttribute('s', new THREE.Float32BufferAttribute(S, 1)); tg.setAttribute('gr', new THREE.Float32BufferAttribute(G, 4)); tg.setIndex(I);
  // 植被随降水变：迎风坡湿、绿；背风坡干、黄。山高为 0 时两边一样
  const WET = 'float wet(float x) { float k = smoothstep(.1, 1.5, uH); return clamp(.52 - uDir * k * .52 * smoothstep(-1.1, 1.1, x * 1.15) * 2. + uDir * k * .52, 0., 1.); }';
  put(tg, mat({
    vertexShader: `attribute float s; attribute vec4 gr; uniform float uH; varying vec3 p, n; varying float hh; void main(){ p = position + vec3(0., s * uH, 0.); hh = s * uH; n = normalize(vec3(-uH * gr.x - gr.z, 1., -uH * gr.y - gr.w)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `precision highp float; varying vec3 p, n; varying float hh; ${FLOW}${NOISE}${WET}
void main(){ vec3 m = normalize(n); float a = fbm(p.xz * 3.), b = n2(p.xz * 34.), w = wet(p.x + (a - .5) * .9), st = smoothstep(.80, .52, m.y);
  vec3 green = mix(vec3(.10, .27, .10), vec3(.28, .46, .17), a * .9 + b * .25), dry = mix(vec3(.66, .54, .34), vec3(.80, .70, .48), a), c = mix(dry, green, smoothstep(.22, .72, w));
  c = mix(c, mix(vec3(.42, .38, .35), vec3(.55, .50, .45), b), st * .75 * smoothstep(.2, 1., hh)); c *= .86 + .28 * b;
  c = mix(c, vec3(.94, .96, 1.), smoothstep(1.85, 2.25, p.y + (a - .5) * .7 + w * .18) * (1. - st * .6));
  c = mix(vec3(.80, .72, .52), c, smoothstep(.01, .09, p.y));
  float l = max(dot(m, normalize(vec3(-.25, .85, .55))), 0.); float sh = 1. - .28 * uCloud * smoothstep(.2, 1.2, uH) * exp(-pow((p.x + uDir * .9) / 1.1, 2.)); gl_FragColor = vec4(c * (.36 + .86 * l) * sh, 1.); }`,
  }));
  // 切面：前后左右四面
  const wall = (pts) => { const pos = [], sc = [], idx = []; pts.forEach(([x, z], i) => { pos.push(x, low(x, z), z, x, -2, z); sc.push(shape(x, z), 0); if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('s', new THREE.Float32BufferAttribute(sc, 1)); q.setIndex(idx); return q; };
  const cut = mat({ side: THREE.DoubleSide, vertexShader: 'attribute float s; uniform float uH; varying vec3 p; void main(){ p = position + vec3(0., s * uH, 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: `precision highp float; varying vec3 p; ${NOISE} uniform float uH; void main(){ float y = p.y - uH * .45 * exp(-p.x * p.x / 2.1) + fbm(vec2(p.x * 1.3 + p.z, p.y)) * .22, k = fract(y * 3.2), q = n2(vec2(p.x * 30. + p.z * 30., p.y * 40.)); vec3 c = mix(vec3(.55, .43, .33), vec3(.68, .56, .43), smoothstep(.0, .12, k) * smoothstep(.62, .5, k)); gl_FragColor = vec4(c * (.82 + .2 * q) * (abs(p.x) > ${(LX - .01).toFixed(2)} ? .8 : 1.), 1.); }` });
  const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)); for (const z of [-LZ, LZ]) put(wall(line(NX, (t) => [-LX + 2 * LX * t, z])), cut); for (const x of [-LX, LX]) put(wall(line(NZ, (t) => [x, -LZ + 2 * LZ * t])), cut);
  // 两侧的海
  const seaM = mat({ transparent: true, vertexShader: 'varying vec3 p; varying vec3 e; void main(){ p = (modelMatrix * vec4(position, 1.)).xyz; e = normalize(cameraPosition - p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: `precision highp float; varying vec3 p, e; uniform float uTime; ${NOISE} void main(){ bool top = p.y > -.001; vec2 q = p.xz * 5.; vec3 m = normalize(vec3(n2(q + uTime * .5) - .5, 3.2, n2(q + 9. - uTime * .4) - .5)); float s = pow(max(dot(reflect(-normalize(vec3(-.25, .85, .55)), m), e), 0.), 50.); vec3 c = top ? mix(vec3(.08, .34, .58), vec3(.16, .50, .72), n2(q * .6 + uTime * .2)) + s * .5 : vec3(.13, .42, .66); gl_FragColor = vec4(c, top ? .93 : .8); }` });
  for (const s of [-1, 1]) { const o = put(new THREE.BoxGeometry(2.1, 1.98, LZ * 2 - .01), seaM, 2); o.position.set(s * (LX - 1.06), -.99, 0); }

  // ---------- 气流：一条条细长的带子，贴着山坡爬升、下沉 ----------
  const R = (() => { let z = 77; return () => ((z = z * 16807 % 2147483647) - 1) / 2147483646; })(), SEG = 14;
  {
    const N = 64, q = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= SEG; i++) p.push(i / SEG, -1, 0, i / SEG, 1, 0); for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) a.set([i / N + R() * .02, (i * .618) % 1, R(), R()], i * 4);
    q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); q.instanceCount = N;
    put(q, mat({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 a; varying vec2 q; varying float fx, o; ${FLOW}
vec3 at(float s) { float x = (s - .5) * 12.4 * uDir, l = a.z; return vec3(x, .42 + l * 1.5 + hill(x) * (1.16 - .34 * l), mix(-2.1, 2.3, a.y)); }
void main(){ float t = fract(a.x + uTime * .045), len = .075, s = t + (position.x - 1.) * len; vec3 p = at(s), d = at(s + .004) - at(s - .004); vec4 c = modelViewMatrix * vec4(p, 1.), v = modelViewMatrix * vec4(d, 0.); vec2 n = normalize(vec2(-v.y, v.x) + 1e-6); float head = position.x > .86 ? (1. - position.x) / .14 * 2.6 : 1.; c.xy += n * position.y * .032 * head; q = position.xy; fx = (s - .5) * 12.4; o = smoothstep(0., .06, s) * smoothstep(1., .92, s); gl_Position = projectionMatrix * c; }`,
      fragmentShader: 'precision highp float; varying vec2 q; varying float fx, o; uniform float uH; void main(){ float k = smoothstep(-.2, 1.4, fx) * smoothstep(.1, 1.2, uH); vec3 c = mix(vec3(.10, .42, .90), vec3(.93, .46, .12), k); gl_FragColor = vec4(c, o * smoothstep(0., .5, q.x) * .88); }',
    }), 8);
  }
  // ---------- 云 ----------
  {
    const N = 420, q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = N;
    const a = []; for (let i = 0; i < N; i++) a.push([R(), R(), R(), R()]); a.sort((x, y) => x[1] - y[1]); // 由远到近
    q.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(a.flat()), 4));
    put(q, mat({
      transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 a; varying vec2 q; varying float o, id, yy; ${FLOW}
void main(){ float t = fract(a.x + uTime * .012), x = mix(-2.9, .35, t) * uDir, k = smoothstep(.25, 1.3, uH) * uCloud, y = max(1.75, hill(x) * .62 + 1.28) + a.z * a.z * .9 * (.5 + uH * .25);
  o = k * smoothstep(0., .28, t) * smoothstep(1., .72, t) * (.5 + .5 * a.w); id = a.w; yy = a.z; q = position.xy; vec4 c = modelViewMatrix * vec4(x, y, mix(-2.3, 2.0, a.y), 1.); c.xy += position.xy * (.26 + .30 * a.w) * (.5 + .5 * smoothstep(0., .4, t)) * vec2(1.25, .9); gl_Position = projectionMatrix * c; }`,
      fragmentShader: `precision highp float; varying vec2 q; varying float o, id, yy; ${NOISE} void main(){ float r = length(q), n = fbm(q * 2.2 + id * 40.), d = smoothstep(1., .15, r + (n - .5) * .9); float l = clamp(.50 + q.y * .22 + yy * .55 + (n - .5) * .35, 0., 1.); gl_FragColor = vec4(mix(vec3(.46, .52, .60), vec3(1.), l), d * o * .55); }`,
    }), 12);
  }
  // ---------- 雨 ----------
  {
    const N = 1500, q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = N;
    const a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = R(); q.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4));
    put(q, mat({
      transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 a; varying float o; varying vec2 q; ${FLOW}
void main(){ float x = mix(-2.8, .2, a.x) * uDir, top = max(1.75, hill(x) * .62 + 1.28) + .1, y = mix(top, 0., fract(a.y + uTime * (.75 + .3 * a.w))); float k = smoothstep(.3, 2.4, uH) * uCloud; o = step(a.w, k) * smoothstep(0., .3, a.x) * smoothstep(1., .85, a.x); q = position.xy;
  vec4 c = modelViewMatrix * vec4(x + y * .04 * uDir, y + position.y * .20, mix(-2.2, 2.45, a.z), 1.); c.x += position.x * .011; gl_Position = projectionMatrix * c; }`,
      fragmentShader: 'precision highp float; varying float o; varying vec2 q; void main(){ gl_FragColor = vec4(.80, .91, 1., o * .9 * (1. - abs(q.x)) * smoothstep(0., .4, q.y)); }',
    }), 10);
  }
  K = { g, u };
}

/** 放进画面。返回 { height(千米, 秒), dir(1|-1, 秒), km, sign, cloud(v, 秒) } */
export function hill({ km = 3, sign = 1, cloud = 1 } = {}) {
  const { stage, shell } = ctx; if (!K) build(stage); const { u } = K, rig = stage.rig;
  stage.globe.root.visible = false; stage.sky.visible = false; shell.app.classList.add('outdoor'); stage.add(K.g);
  stage.own({ remove() { stage.sky.visible = true; shell.app.classList.remove('outdoor'); } });
  rig.target.set(0, 1.05, 0); rig.latMin = 4; rig.latMax = 40; rig.lon = -90; stage.home({ lat: 13, lon: -90, fit: .222, offX: 0, offY: 7 }, 0); rig.min = .17; rig.max = .42;
  stage.tick((dt) => { u.uTime.value += dt; rig.lon = Math.min(-58, Math.max(-122, rig.lon)); });
  const A = { km, sign, onChange: null };
  u.uH.value = km * KM; u.uDir.value = sign; u.uCloud.value = cloud;
  A.height = (v, dur = 0) => { const a = u.uH.value; A.km = v; stage.tween('hill', dur, (t) => { u.uH.value = a + (v * KM - a) * t; }); if (A.onChange) A.onChange(); };
  A.cloud = (v, dur = 1) => { const a = u.uCloud.value; stage.tween('cloud', dur, (t) => { u.uCloud.value = a + (v - a) * t; }); };
  // 换风向：云先散，风掉头，云再生成
  A.dir = (s, dur = 2.4) => { if (s === A.sign) return; A.sign = s; const a = u.uDir.value; stage.tween('cloud', dur, (t) => { u.uCloud.value = Math.max(0, Math.abs(t * 2 - 1) * 1.3 - .3); u.uDir.value = t < .5 ? a : s; }, { easing: (x) => x }); if (A.onChange) A.onChange(); };
  return A;
}

/** 课本式平面图 */
export function hillSvg({ km = 3, sign = 1 } = {}) {
  const H = 130 + km * 95, X = (x) => 630 + x * sign, base = 720, r = hillRain(km), T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 40}" font-weight="${o.w || 600}" fill="${o.c || '#1c2b40'}" text-anchor="${o.a || 'middle'}">${s}</text>`;
  const top = base - (km ? H : 14), path = `M${X(-560)} ${base}L${X(-330)} ${base - 10}C${X(-200)} ${base - 30} ${X(-110)} ${top + 20} ${X(0)} ${top}C${X(110)} ${top + 20} ${X(200)} ${base - 30} ${X(330)} ${base - 10}L${X(600)} ${base - 10}V820H${X(-560)}Z`;
  const arrow = (d, c, ex, ey, ang) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/><path d="M0 0l-34 -17v34z" fill="${c}" transform="translate(${ex} ${ey}) scale(${sign} 1) rotate(${ang})"/>`;
  const cy = top - 60, cloud = km ? `<g transform="translate(${X(-120)} ${cy})"><path d="M-130 40a46 46 0 0 1 8 -90a70 70 0 0 1 128 -26a54 54 0 0 1 92 34a42 42 0 0 1 6 82z" fill="#c9d3de" stroke="#5d6f86" stroke-width="5"/></g>` : '';
  let rain = ''; if (km) for (let i = 0; i < 7; i++) { const x = X(-235 + i * 32), y0 = cy + 62; rain += `<path d="M${x} ${y0}l${10 * sign} 46M${x + 14 * sign} ${y0 + 64}l${10 * sign} 40" stroke="#1f78c1" stroke-width="6" stroke-linecap="round"/>`; }
  return `<svg viewBox="0 0 1260 912" xmlns="http://www.w3.org/2000/svg" style="font-family:var(--font)">${T(630, 66, '地形雨示意图', { size: 44, w: 700 })}
<rect x="${sign > 0 ? 10 : 1010}" y="${base - 4}" width="240" height="104" fill="#a9d3ee"/><path d="${path}" fill="#d9c9a3" stroke="#6b5a3c" stroke-width="5"/>
${km ? `<path d="M${X(-330)} ${base - 10}C${X(-200)} ${base - 30} ${X(-110)} ${top + 20} ${X(0)} ${top}" fill="none" stroke="#3f8f4a" stroke-width="16"/><path d="M${X(0)} ${top}C${X(110)} ${top + 20} ${X(200)} ${base - 30} ${X(330)} ${base - 10}" fill="none" stroke="#c89b4a" stroke-width="16"/>` : ''}
${rain}${cloud}
${arrow(`M${X(-590)} ${base - 130}H${X(-440)}`, '#1f78c1', X(-420), base - 130, 0)}${km ? arrow(`M${X(-400)} ${base - 130}Q${X(-330)} ${base - 135} ${X(-270)} ${base - 210}`, '#1f78c1', X(-256), base - 230, -54) + arrow(`M${X(120)} ${top + 10}Q${X(230)} ${top + 60} ${X(330)} ${base - 130}`, '#d9782a', X(346), base - 106, 52) : ''}
${T(X(-490), base - 170, '湿润气流')}${km ? T(X(-470), base - 330, '迎风坡', { size: 46, w: 700, c: '#2c7a38' }) + T(X(-470), base - 276, '多雨', { c: '#2c7a38' }) + T(X(440), base - 270, '背风坡', { size: 46, w: 700, c: '#a8701c' }) + T(X(440), base - 216, '少雨', { c: '#a8701c' }) : T(630, base - 300, '没有高山，两边差不多')}
${T(630, 886, '示意图，未按真实比例', { size: 30, w: 500, c: '#56677f' })}</svg>`;
}
