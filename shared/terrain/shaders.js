// 地形的着色器。高度一律以“米”传入，减去基准高度后再乘比例，避免精度损失。
const COMMON = `precision highp float; precision highp int;`;
const BANDS = `
uniform float uLv[12]; uniform vec3 uCol[13]; uniform int uN;
vec3 band(float h){ float w = max(fwidth(h) * .7, .01); vec3 c = uCol[0]; for (int i = 0; i < 12; i++) { if (i >= uN) break; c = mix(c, uCol[i + 1], smoothstep(uLv[i] - w, uLv[i] + w, h)); } return c; }`;
// 世界坐标：x 向东、z 向南，幅宽 2；y 向上
const PLACE = `uniform float uScale, uExag, uBase; float Y(float h){ return (h - uBase) * uScale * uExag; }`;

export const groundVert = `${COMMON} ${PLACE}
attribute float aH; attribute vec2 aG; attribute float aO; varying vec3 vP; varying float vH, vO; varying vec2 vG;
void main(){ vH = aH; vG = aG; vO = aO; vP = vec3(position.x, Y(aH), position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
export const groundFrag = `${COMMON} ${BANDS}
varying vec3 vP; varying float vH, vO; varying vec2 vG;
uniform sampler2D uImage, uOver; uniform float uImg, uTint, uOverAmt, uExag, uLine, uStep, uBold, uLineMin, uLineMax, uPx, uLevel, uShore, uDim, uRelief; uniform vec3 uPlain, uLineCol; uniform vec3 uCut; uniform float uCutOn, uMark, uMarkAmt; uniform vec2 uSize;
float ln(float v, float w){ float f = max(fwidth(vH), 1e-5); return 1. - smoothstep(w * uPx - .5, w * uPx + .6, abs(v) / f); }
void main(){
  if (uCutOn > .5 && dot(uCut.xy, vP.xz) > uCut.z) discard;
  vec2 uv = vP.xz / (uSize * 2.) + .5; uv.y = 1. - uv.y;
  vec3 c = mix(mix(uPlain, band(vH), uTint), pow(texture2D(uImage, uv).rgb, vec3(.86)) * 1.06, uImg);
  vec3 n = normalize(vec3(-vG.x * uExag * uRelief, 1., -vG.y * uExag * uRelief));
  vec3 sun = normalize(mix(vec3(-.62, .62, -.55), vec3(.55, .78, .45), uImg)); // 影像自带东南方向的阳光，顺着它补光
  float d = max(dot(n, sun), 0.), k = mix(.50 + .74 * d, .66 + .46 * d, uImg) * mix(1., vO, .75);
  c *= k * uDim; c += vec3(.02, .035, .06) * (1. - vO);
  c = mix(c, texture2D(uOver, uv).rgb * mix(.8, 1.05, d), texture2D(uOver, uv).a * uOverAmt);
  if (uLine > 0.) {
    float m = (fract(vH / uStep + .5) - .5) * uStep, b = (fract(vH / uBold + .5) - .5) * uBold, in_ = step(uLineMin - uStep * .3, vH) * step(vH, uLineMax + uStep * .3);
    c = mix(c, uLineCol, max(ln(m, 1.15), ln(b, 2.1)) * uLine * in_);
  }
  if (uMarkAmt > 0.) c = mix(c, vec3(1., .78, .27), ln(vH - uMark, 2.8) * uMarkAmt);
  if (uShore > 0.) { c = mix(c, vec3(1.), ln(vH - uLevel, 2.6) * uShore); if (vH < uLevel) c *= vec3(.55, .72, .82); }
  gl_FragColor = vec4(c, 1.);
}`;

// 侧壁、剖切面：position.x/z 是平面位置，aT 是这一列的地面高度，aV 是 0（底）到 1（顶）
export const wallVert = `${COMMON} ${PLACE}
attribute float aT, aV; uniform float uFloor; varying float vH, vT; varying vec3 vP;
void main(){ vH = mix(uFloor, aT, aV); vT = aT; vP = vec3(position.x, Y(vH), position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
export const wallFrag = `${COMMON} ${BANDS}
varying float vH, vT; varying vec3 vP; uniform vec3 uA, uB; uniform float uStep, uPx, uLine, uLevel, uShore, uCutOn, uFace, uFloor, uTint, uDim, uMark, uMarkAmt, uTop; uniform vec3 uCut, uLineCol;
float ln(float v, float w){ float f = max(fwidth(vH), 1e-5); return 1. - smoothstep(w * uPx - .5, w * uPx + .6, abs(v) / f); }
void main(){
  if (uFace < .5 && uCutOn > .5 && dot(uCut.xy, vP.xz) > uCut.z) discard;
  float t = clamp((vH - uFloor) / max(uTop - uFloor, 1.), 0., 1.); vec3 c = mix(uA, uB, t);
  c = mix(c, band(vH) * .86, uTint * uFace); c *= .92 + .08 * step(.5, fract(vH / uStep * .5));
  c = mix(c, uLineCol, ln((fract(vH / uStep + .5) - .5) * uStep, .9) * uLine * .8);
  c = mix(c, vec3(1., .86, .5), ln(vH - vT, mix(1.6, 3.4, uFace)));
  if (uMarkAmt > 0.) c = mix(c, vec3(1., .78, .27), ln(vH - uMark, 2.4) * uMarkAmt);
  if (uShore > 0. && vH < uLevel) c *= vec3(.55, .72, .82);
  gl_FragColor = vec4(c * uDim, 1.);
}`;

export const waterVert = `${COMMON} ${PLACE}
uniform float uLevel; attribute float aT, aV; varying vec3 vP; varying float vT, vV; uniform float uSide;
void main(){ float h = uSide > .5 ? mix(min(aT, uLevel), uLevel, aV) : uLevel; vT = aT; vV = aV; vP = vec3(position.x, Y(h) , position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
export const waterFrag = `${COMMON}
varying vec3 vP; varying float vT, vV; uniform sampler2D uDepth; uniform float uLevel, uShore, uSide, uTime, uDeep, uLow; uniform vec2 uSize; uniform vec3 uEye; uniform vec3 uCut; uniform float uCutOn;
void main(){
  if (uCutOn > .5 && dot(uCut.xy, vP.xz) > uCut.z) discard;
  if (uSide > .5) { if (vT > uLevel) discard; gl_FragColor = vec4(mix(vec3(.05, .24, .42), vec3(.17, .50, .72), vV), .80 * uShore); return; }
  vec2 uv = vP.xz / (uSize * 2.) + .5; float h = texture2D(uDepth, uv).r + uLow, d = uLevel - h; if (d < 0.) discard;
  float k = 1. - exp(-d / uDeep); vec3 e = normalize(uEye - vP);
  float r = sin(vP.x * 70. + uTime * .8) * .5 + sin(vP.z * 93. - uTime * .9 + vP.x * 31.) * .5; vec3 n = normalize(vec3(r * .006, 1., r * .005));
  float f = pow(1. - max(dot(e, n), 0.), 4.);
  vec3 c = mix(vec3(.30, .66, .80), vec3(.06, .30, .52), k) + vec3(.35, .45, .5) * f + vec3(.005) * r;
  gl_FragColor = vec4(c, mix(.50, .88, k) * uShore);
}`;
