// 场景 4 的坡面：两块并排的坡，上面下雨，下面的量杯接住流下来的水和泥沙。
import { THREE } from '../../shared/globe/stage.js';
import { ctx, clamp } from './common.js';
import { solid, plant, rain, random } from './solid.js';

export const PL = { x: .58, z: .72, y: -.50, gap: .80, cup: { z: 1.06, r: .20, h: .50 } };
const GLSL = /* glsl */`
float rill(vec2 p) { float w = p.x + .05 * vn(vec2(p.y * 3., p.x * 2.)) + .03 * sin(p.y * 8. + p.x * 5.), a = abs(fract(w * 6.5 + .2) - .5) * 2.; float b = abs(fract(w * 12. + .4) - .5) * 2.; return max(smoothstep(.42, .0, a), .55 * smoothstep(.34, .0, b) * smoothstep(-.35, .2, p.y)) * smoothstep(-.70, -.25, p.y) * smoothstep(.545, .50, p.y); }
float slopeH(float z) { float run = max(.54 - z, 0.), s = run / 1.26 * 6., st = (floor(s) + smoothstep(.80, 1., fract(s))) / 6. * 1.26; return mix(run, st, uTerr) * uTan; }
float surf(vec2 p) {
  float h = slopeH(p.y) + .010 * (fbm(p * 8.) - .5); h += uTerr * .012 * smoothstep(.06, .0, abs(fract(max(.54 - p.y, 0.) / 1.26 * 6.) - .02)) * step(p.y, .5);
  h -= uErode * .040 * rill(p); if (uDam > 0.) { float d = slopeH(.32) + .115; h = max(h, mix(-1., d - .9 * max(abs(p.y - .33) - .030, 0.), uDam)); if (p.y < .33) h = max(h, mix(-1., d - .022, uDam * uSiltUp)); }
  if (p.y > .56) h = p.y < .68 ? -.040 : .0; float e = max(abs(p.x) - .545, -(p.y + .69)); if (e > 0. && p.y < .56) h = slopeH(p.y) + .030; return h;
}
float wat(vec2 p) { return p.y > .56 && p.y < .68 && abs(p.x) < .56 ? -.032 + .022 * uRun : -9.; }
vec3 topc(vec3 p, vec3 n) {
  vec2 q = p.xz; float a = fbm(q * 6.), b = vn(q * 70.); if (p.z > .545) return vec3(.56, .60, .66) * (.9 + .1 * b); if (max(abs(q.x) - .545, -(q.y + .69)) > 0.) return mix(vec3(.60, .44, .28), vec3(.50, .36, .22), vn(vec2(q.x * 60., q.y * 8.)));
  vec3 c = mix(mix(vec3(.54, .40, .28), vec3(.64, .49, .34), a), mix(vec3(.80, .62, .38), vec3(.90, .74, .50), a), uLoose) * (.86 + .24 * b); c *= 1. - uLoose * .10 * smoothstep(.6, .8, vn(q * 26.)); c = mix(c, c * .72, smoothstep(.15, .8, uErode * rill(q)));
  float g = smoothstep(a * .8, a * .8 + .22, uVeg * 1.05); c = mix(c, grassy(q), g * .92); c *= 1. - .18 * uWet;
  if (uDam > .01) { float d = smoothstep(.06, .045, abs(q.y - .33)); vec2 w = vec2(q.x * 9., p.y * 22.); w.x += .5 * mod(floor(w.y), 2.); vec2 wf = abs(fract(w) - .5); c = mix(c, vec3(.72, .70, .66) * (.80 + .22 * h2(floor(w))) * (1. - .35 * smoothstep(.42, .48, max(wf.x, wf.y))), d * uDam); c = mix(c, vec3(.84, .68, .44) * (.9 + .12 * b), uDam * uSiltUp * step(q.y, .29) * smoothstep(.02, .0, abs(p.y - (slopeH(.32) + .093)))); }
  float f = vn(vec2(q.x * 44. + 2. * vn(q * 8.), (q.y - uAdv) * 7.)), r = rill(q); float run = uRun * smoothstep(-.7, .1, q.y) * (smoothstep(.62, .95, f) * .75 + uErode * r * .9 + .12); vec3 w = mix(vec3(.52, .74, .88), vec3(.66, .45, .20), uMud); return mix(c, w, clamp(run, 0., .88));
}
vec3 cutc(vec3 p, float t) { float d = t - p.y; if (p.z > .545 && abs(p.x) < .59 && p.y > -.075) return vec3(.50, .54, .60); vec3 c = mix(vec3(.50, .37, .26), vec3(.78, .61, .40), uLoose) * (.88 + .20 * vn(vec2((p.x + p.z) * 50., p.y * 50.))); if (uLoose < .5) c *= 1. - .22 * smoothstep(.60, .75, vn(vec2((p.x + p.z) * 16., p.y * 26.))); else c *= 1. - .25 * smoothstep(.78, .86, vn(vec2((p.x + p.z) * 70., p.y * 70.))); return mix(c, vec3(.40, .33, .27), smoothstep(.26, .30, d)); }
`;
const shade = (c, o = {}) => new THREE.ShaderMaterial({ uniforms: { c: { value: ctx.stage.color(c) }, o: { value: 1 } }, vertexShader: 'varying vec3 n, v; void main() { n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'precision highp float; varying vec3 n, v; uniform vec3 c; uniform float o; void main() { float l = .62 + .45 * max(dot(normalize(n), normalize(vec3(-.5, .6, .6))), 0.); gl_FragColor = vec4(c * l, o); }', ...o });
function cup(parent) {
  const { stage } = ctx, { r, h, z } = PL.cup, g = new THREE.Group(); g.position.set(0, PL.y, z); const own = [], add = (geo, m, order) => { const o = new THREE.Mesh(geo, m); o.renderOrder = order; g.add(o); own.push(geo, m); return o; };
  const cyl = (rr) => { const q = new THREE.CylinderGeometry(rr, rr, 1, 40); q.translate(0, .5, 0); return q; }, mud = add(cyl(r * .95), shade('#8a5a2c'), 4), wat = add(cyl(r * .95), shade('#58a9dd', { transparent: true, depthWrite: false }), 5);
  add(new THREE.CylinderGeometry(r, r, h, 48, 1, true).translate(0, h / 2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 n, v; varying float y, x; void main() { n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = normalize(-p.xyz); y = position.y; x = atan(position.x, position.z); gl_Position = projectionMatrix * p; }', fragmentShader: `precision highp float; varying vec3 n, v; varying float y, x; void main() { float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.2), t = y / ${h.toFixed(2)} * 10., k = abs(t - floor(t + .5)) * ${(h / 10).toFixed(3)}; float m = step(k, .0022) * step(abs(x - .25), mod(floor(t + .5), 5.) < .5 ? .30 : .17) * step(.5, t) * step(t, 9.6) * step(0., dot(normalize(n), normalize(v)) * 1.); float rim = smoothstep(${(h - .012).toFixed(3)}, ${h.toFixed(3)}, y); gl_FragColor = vec4(mix(vec3(.80, .92, 1.), vec3(1.), m), max(max(.10 + f * .75, m * .95), rim * .8)); }` }), 9);
  const stream = add(cyl(.016), shade('#58a9dd', { transparent: true }), 6); stream.position.set(0, 0, -.16); const spout = add(new THREE.BoxGeometry(.08, .03, .20), shade('#8f99a6'), 1); spout.position.set(0, -PL.y - .035, -.26); parent.add(g); stage.own({ remove() { own.forEach((o) => o.dispose()); } });
  const clear = stage.color('#58a9dd'), dirty = stage.color('#8e6128');
  return { /** water、sand：0—100；muddy：0—1；run：正在流 */ put(water, sand, muddy, run) { const a = Math.max(.001, clamp(water / 100, 0, 1) * h * .88), b = Math.max(.0005, clamp(sand / 100, 0, 1) * h * .42); mud.scale.y = b; mud.visible = sand > .6; wat.scale.y = Math.max(.001, a - b); wat.position.y = b; wat.visible = water > .3; const k = clamp(Math.pow(muddy, .7) * 1.1, 0, 1); wat.material.uniforms.c.value.copy(clear).lerp(dirty, k); wat.material.uniforms.o.value = .62 + .34 * k; stream.visible = run > .02; stream.material.uniforms.c.value.copy(wat.material.uniforms.c.value); stream.position.y = a; stream.scale.set(.5 + run, Math.max(.01, -PL.y - .03 - a), .5 + run); stage.touch(); } };
}
/** 一块坡。side：−1 左，1 右 */
export function plot(side, { trees = false } = {}) {
  const { stage } = ctx, root = new THREE.Group(); root.position.x = side * PL.gap; stage.add(root);
  const m = solid({ box: PL, glsl: GLSL, uniforms: { uTan: .36, uVeg: 0, uLoose: 1, uErode: 0, uRun: 0, uWet: 0, uTerr: 0, uDam: 0, uSiltUp: 0 }, res: [170, 210], parent: root }), R = random(side > 0 ? 41 : 17), G = [], T = [];
  for (let i = 0; i < 620; i++) G.push([-.53 + 1.06 * R(), -.67 + 1.19 * R(), .085 + .045 * R(), .03 + .95 * R()]); for (let i = 0; i < 30; i++) T.push([-.46 + .92 * R(), -.62 + .84 * R(), .17 + .07 * R(), R()]);
  const grass = plant(m, 'grass', G, { amount: 0 }), tree = plant(m, 'tree', T, { amount: 0 }), r = rain({ x0: -.54, x1: .54, z0: -.68, z1: .52, top: 1.08, low: -.1, n: 620, parent: root, clouds: true }), c = cup(root), u = m.u; void trees;
  stage.tick((dt) => { u.uTime.value += dt; u.uAdv.value += dt * (.35 + .8 * (u.uTan.value - .087) / .38); });
  return { root, m, rain: r, cup: c, look({ slope, veg, loose }) { u.uTan.value = Math.tan(slope * Math.PI / 180); u.uVeg.value = veg; u.uLoose.value = loose; grass.amount(veg); tree.amount(clamp((veg - .45) * 1.6, 0, 1)); stage.touch(); } };
}
export function table() { // 两块坡站在一张深色台面上
  const { stage } = ctx, g = new THREE.PlaneGeometry(9, 6).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 q; void main() { float r = length(q * vec2(.42, .62) - vec2(0., .10)); gl_FragColor = vec4(mix(vec3(.17, .25, .38), vec3(.05, .09, .16), smoothstep(0., 1., r)), smoothstep(1., .45, r) * .9); }' }), o = new THREE.Mesh(g, m); o.position.y = PL.y - .002; o.renderOrder = -5; stage.add(o); stage.own({ remove() { g.dispose(); m.dispose(); } });
}
