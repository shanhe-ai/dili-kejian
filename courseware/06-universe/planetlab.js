// 场景三的地球：海水能蒸干、能结冰，大气能逃走、能变厚。
import { airVert, airFrag } from '../../shared/globe/shaders.js';
import { ctx, THREE, random } from './common.js';

const NOISE = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return ns(p) * .5 + ns(p * 2.03 + 3.1) * .26 + ns(p * 4.1 + 7.7) * .15 + ns(p * 8.3 + 1.3) * .09; }`;

let made = null;
export function makeLab() {
  if (made) return made;
  const g = new THREE.Group(), u = { t: { value: ctx.stage.textures.day }, uSun: { value: new THREE.Vector3(-1, .2, .4) }, uTime: { value: 0 }, uDry: { value: 0 }, uIce: { value: 0 }, uHeat: { value: 0 }, uAir: { value: 1 }, uHaze: { value: 0 }, uSteam: { value: 0 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'varying vec2 vU; varying vec3 vP, vN, vW; void main(){ vU = uv; vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vP, vN, vW; uniform sampler2D t; uniform vec3 uSun; uniform float uTime, uDry, uIce, uHeat, uAir, uHaze, uSteam;
${NOISE}
void main(){
 vec3 day = texture2D(t, vU).rgb; float ocean = smoothstep(.02, .14, day.b - day.r), lum = dot(day, vec3(.3, .55, .15)), n = fbm(vP * 5.), fine = fbm(vP * 22.);
 day = pow(day, vec3(.82)) * 1.1 + ocean * vec3(0., .025, .055);
 // 海水：先露出浅海，再露出深海
 float deep = 1. - smoothstep(.08, .42, lum), lim = uDry * 1.45 - .25, water = ocean * smoothstep(lim, lim + .14, deep + (n - .5) * .35);
 vec3 bed = mix(vec3(.62, .48, .34), vec3(.34, .25, .19), deep) * (.62 + .75 * fine); vec3 land = mix(day, vec3(.74, .55, .36) * (.45 + .95 * lum) * (.75 + .5 * fine), uDry * .85);
 vec3 c = mix(mix(land, bed, ocean), day, water);
 // 冰：从两极向赤道铺开
 float la = abs(asin(clamp(vP.y, -1., 1.))), edge = mix(1.75, -.60, uIce) + (n - .5) * .5, ice = smoothstep(edge, edge + .10, la) * step(.001, uIce);
 float crack = smoothstep(.05, .0, abs(fbm(vP * 9.) - .5)) * ocean; vec3 snow = mix(vec3(.80, .89, .97), vec3(.94, .97, 1.), fine) * (.80 + .35 * lum) - crack * vec3(.22, .12, .05); c = mix(c, snow, ice);
 c = mix(c, c * vec3(1.35, .78, .52), uHeat);
 // 云和水汽
 float cl = fbm(vP * 3.2 + vec3(uTime * .02, 0., uTime * .013) + fbm(vP * 2.1) * .9); float k = mix(.56, .30, uSteam); float cloud = smoothstep(k, k + .22, cl) * mix(.82, .95, uSteam) * uAir * (1. - uIce * .55);
 c = mix(c, vec3(.96, .97, 1.), cloud);
 // 太厚的大气：一层层的浓雾
 float band = fbm(vec3(vP.x * .8 + uTime * .03, vP.y * 7. + fbm(vP * 3.) * 1.1, vP.z * .8)); c = mix(c, mix(vec3(.66, .50, .36), vec3(.95, .87, .74), band), uHaze * .96);
 vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float s = dot(N, normalize(uSun)), f = max(dot(N, V), 0.);
 c *= .10 + 1.05 * pow(max(s, 0.), .6) * smoothstep(-.06, .2, s); c += vec3(.28, .52, 1.) * pow(1. - f, 3.) * uAir * (1. - uHaze) * smoothstep(-.3, .5, s) * .9;
 gl_FragColor = vec4(c, 1.); }` }));
  g.add(ball);
  const a = { uCenter: { value: new THREE.Vector3() }, uSunW: { value: u.uSun.value }, uR: { value: 1 }, uAmt: { value: 1 }, uLight: { value: 1 } };
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 24), new THREE.ShaderMaterial({ uniforms: a, vertexShader: airVert, fragmentShader: airFrag, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); air.renderOrder = -1; g.add(air);
  // 逃走的气体：从受光面向外飞散
  const rnd = random(8), p = [], sd = []; for (let i = 0; i < 900; i++) { const z = rnd() * 2 - 1, q = rnd() * 6.2832, r = Math.sqrt(1 - z * z); p.push(r * Math.cos(q), z, r * Math.sin(q)); sd.push(rnd()); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); pg.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 1));
  const pu = { uTime: u.uTime, uAmt: { value: 0 }, uPx: { value: 1 }, uCol: { value: new THREE.Vector3(.55, .78, 1) }, uSun: u.uSun };
  const gas = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pu,
    vertexShader: 'attribute float sd; varying float a; uniform float uTime, uAmt, uPx; uniform vec3 uSun; void main(){ float f = fract(sd * 7.3 + uTime * (.12 + sd * .10)); vec3 p = position * (1.02 + f * (.5 + sd * .9)) - normalize(uSun) * f * f * .8; a = uAmt * smoothstep(0., .08, f) * pow(1. - f, 1.4); gl_PointSize = (5. + sd * 11.) * (1. + f) * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'precision highp float; varying float a; uniform vec3 uCol; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uCol * a * .55 * smoothstep(1., 0., d), 1.); }' }));
  gas.frustumCulled = false; g.add(gas);
  g.u = u; g.ball = ball; g.gas = pu; g.sync = () => { g.getWorldPosition(a.uCenter.value); a.uR.value = g.scale.x; a.uAmt.value = u.uAir.value * (1 + u.uHaze.value * .5); pu.uPx.value = ctx.stage.px; u.uTime.value = performance.now() / 1000; };
  return (made = g);
}
