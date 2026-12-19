// “沙子和水”模拟实验：两只玻璃盆、两盏灯、两支温度计。长度单位随意；温度由简单的升温、散热算式算出，只表示快慢的差别。
import { THREE } from '../../shared/globe/stage.js';
import { ctx } from './common.js';

const NOISE = 'float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }';
const SX = 2, R = .72, TOP = .34; // 两盆左右位置、半径、装到多高
export const T0 = 20, SAND = { q: 3, tau: 9 }, WATER = { q: .6, tau: 40 };
/** 走 dt 分钟。on：开灯 */
export const stepTemp = (T, m, on, dt) => { const eq = T0 + (on ? m.q * m.tau : 0); return eq + (T - eq) * Math.exp(-dt / m.tau); };

let K = null;
function build(stage) {
  const g = new THREE.Group(), u = { uOn: { value: 0 }, uTime: { value: 0 } };
  const vs = 'varying vec3 n, p, e; void main(){ n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; e = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }';
  const LIT = `precision highp float; varying vec3 n, p, e; uniform float uOn, uTime; ${NOISE}
vec3 lamp(vec3 q, vec3 m) { vec3 s = vec3(0.); for (int i = 0; i < 2; i++) { vec3 L = vec3(i == 0 ? -2. : 2., 1.62, 0.) - q; float d = length(L); L /= d; float cone = smoothstep(.74, .90, L.y); s += vec3(1., .83, .58) * max(dot(m, L), 0.) * cone * 1.9 / (.5 + d * d); } return vec3(.40, .43, .50) * (.8 + .3 * m.y) + s * uOn; }`;
  const mat = (fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...u, ...(o.uniforms || {}) }, vertexShader: vs, fragmentShader: LIT + fs, transparent: !!o.t, depthWrite: !o.t, side: o.side || THREE.FrontSide, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const put = (geo, m, x, y, z, par = g, ord = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.renderOrder = ord; par.add(o); return o; };
  // 桌面
  const table = put(new THREE.CircleGeometry(9, 64), mat('void main(){ vec2 q = p.xz; float a = n2(vec2(q.x * .9, q.y * 14.)), b = n2(vec2(q.x * 3., q.y * 60.)); vec3 c = mix(vec3(.30, .21, .15), vec3(.46, .34, .24), a * .7 + b * .3); float ao = 1.; for (int i = 0; i < 2; i++) ao *= 1. - .55 * exp(-max(length(q - vec2(i == 0 ? -2. : 2., 0.)) - .74, 0.) * 9.); gl_FragColor = vec4(c * lamp(p, vec3(0., 1., 0.)) * ao * 1.25, smoothstep(8.5, 3.4, length(q))); }', { t: true }), 0, 0, 0, g, -5); table.rotation.x = -Math.PI / 2;
  const glass = (side, k) => mat(`void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(e))), 2.4); vec3 l = lamp(p, vec3(0., 1., 0.)); gl_FragColor = vec4(vec3(.62, .78, .92) * (.55 + l * .6) + f * .25, (${k.toFixed(2)}) * (.10 + .75 * f)); }`, { t: true, side });
  const sand = mat('void main(){ vec3 m = normalize(n); float a = n2(p.xz * 60.), b = n2(p.xz * 9.), c0 = n2(vec2(atan(p.x, p.z) * 50., p.y * 60.)); if (m.y > .5) m = normalize(m + vec3(n2(p.xz * 9. + 3.) - .5, 0., n2(p.xz * 9. + 7.) - .5) * .7 + vec3(n2(p.xz * 60. + 3.) - .5, 0., n2(p.xz * 60. + 9.) - .5) * .6); else a = c0; vec3 c = mix(vec3(.80, .62, .38), vec3(.95, .80, .55), b * .5 + a * .5) * (.82 + .3 * a); gl_FragColor = vec4(c * lamp(p, m) * 1.15, 1.); }');
  const waterSide = mat('void main(){ float f = 1. - abs(dot(normalize(n), normalize(e))); vec3 l = lamp(vec3(p.x, .34, p.z), vec3(0., 1., 0.)); gl_FragColor = vec4(mix(vec3(.10, .42, .72), vec3(.35, .72, .92), f * .6 + p.y) * (.35 + l * .75), .86); }', { t: true });
  const waterTop = mat('void main(){ vec2 q = p.xz * 9.; float t = uTime; vec3 m = normalize(vec3((n2(q + t * .5) + n2(q * 1.7 - t * .4) - 1.) * .22, 1., (n2(q + 5. + t * .45) + n2(q * 1.7 + 9. - t * .5) - 1.) * .22)); vec3 l = lamp(p, m); float i = p.x < 0. ? -2. : 2.; vec3 L = normalize(vec3(i, 1.62, 0.) - p); float s = pow(max(dot(reflect(-L, m), normalize(e)), 0.), 60.) * uOn; gl_FragColor = vec4(vec3(.16, .52, .80) * (.35 + l * .8) + vec3(1., .9, .7) * s * 1.6, .9); }', { t: true });
  const metal = mat('void main(){ vec3 m = normalize(n); float f = .45 + .4 * m.y + .25 * m.x; gl_FragColor = vec4(vec3(.50, .56, .64) * f, 1.); }', { side: THREE.DoubleSide });
  const bulb = mat('void main(){ gl_FragColor = vec4(mix(vec3(.45, .46, .48), vec3(1., .93, .75), uOn), 1.); }');
  const beam = mat('void main(){ float y = p.y / 1.5, f = pow(abs(dot(normalize(n), normalize(e))), 1.6); gl_FragColor = vec4(vec3(1., .80, .48) * uOn * f * .34 * smoothstep(-.02, .25, y) * mix(.35, 1., y), 1.); }', { t: true, add: true, side: THREE.DoubleSide });
  const white = mat('void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(e))), 1.5); gl_FragColor = vec4(vec3(.92, .95, .98) * (.75 + .3 * uOn) , .35 + .5 * f); }', { t: true }), red = mat('void main(){ gl_FragColor = vec4(vec3(.90, .16, .13), 1.); }');
  const cols = [];
  [-SX, SX].forEach((x, k) => {
    const s = new THREE.Group(); s.position.x = x; g.add(s);
    put(new THREE.CylinderGeometry(R, R, .5, 96, 1, true), glass(THREE.BackSide, .8), 0, .26, 0, s, 4); put(new THREE.CylinderGeometry(R, R, .5, 96, 1, true), glass(THREE.FrontSide, 1), 0, .26, 0, s, 12);
    const rim = put(new THREE.TorusGeometry(R, .012, 12, 96), glass(THREE.FrontSide, 1.2), 0, .51, 0, s, 13); rim.rotation.x = Math.PI / 2;
    const r = R - .015; if (k) { put(new THREE.CylinderGeometry(r, r, TOP, 96, 1, true), waterSide, 0, .02 + TOP / 2, 0, s, 6); const t = put(new THREE.CircleGeometry(r, 96), waterTop, 0, .02 + TOP, 0, s, 7); t.rotation.x = -Math.PI / 2; } else { put(new THREE.CylinderGeometry(r, r, TOP, 96, 1, true), sand, 0, .02 + TOP / 2, 0, s, 0); const t = put(new THREE.CircleGeometry(r, 96), sand, 0, .02 + TOP, 0, s, 0); t.rotation.x = -Math.PI / 2; }
    put(new THREE.CylinderGeometry(.1, .34, .24, 48, 1, true), metal, 0, 1.66, 0, s); put(new THREE.CylinderGeometry(.018, .018, 1, 12), metal, 0, 2.26, 0, s); put(new THREE.SphereGeometry(.1, 32, 20), bulb, 0, 1.6, 0, s);
    put(new THREE.CylinderGeometry(.3, R * .98, 1.2, 64, 1, true), beam, 0, .96, 0, s, 15);
    // 温度计：斜插在盆里
    const th = new THREE.Group(); th.position.set(.30, TOP - .04, .30); th.rotation.z = -.16; s.add(th); const H = .78;
    put(new THREE.CylinderGeometry(.036, .036, H + .06, 24), white, 0, (H + .06) / 2, 0, th, 14); const col = put(new THREE.CylinderGeometry(.017, .017, 1, 16), red, 0, 0, 0, th, 13); cols.push((T) => { const q = H * Math.min(1, Math.max(.02, (T - 10) / 35)); col.scale.y = q; col.position.y = q / 2; });
  });
  K = { g, u, cols };
}

/** 放进画面。返回 { light(v), temps(沙, 水), spot(0|1) → 屏幕位置 } */
export function lab() {
  const { stage } = ctx; if (!K) build(stage); const { u } = K, v = new THREE.Vector3();
  stage.globe.root.visible = false; stage.add(K.g); const rig = stage.rig; rig.target.set(0, .86, 0); rig.drag = false; rig.latMin = 0;
  stage.home({ lat: 13, lon: -90, fit: .385, offX: 0, offY: -25.5 }, 0); rig.min = rig.max = .385;
  stage.tick((dt) => { u.uTime.value += dt; });
  const api = { light(on, dur = .4) { const a = u.uOn.value; stage.tween('lamp', dur, (t) => { u.uOn.value = a + ((on ? 1 : 0) - a) * t; }); }, temps(a, b) { K.cols[0](a); K.cols[1](b); stage.touch(); }, spot: (k) => stage.project(v.set((k ? 1 : -1) * (SX - R - .12), .42, 0)) };
  u.uOn.value = 0; api.temps(T0, T0); return api;
}
