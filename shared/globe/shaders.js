// 地球着色器。颜色全程按 sRGB 数值处理，不经过 three 的色彩管理。
// 光照、分带、经纬线都按地理坐标计算，所以球面、展开途中和平面上结果一致。
export const earthVert = /* glsl */`
attribute vec2 aGeo;   // x：相对中央经线的经度（弧度），y：纬度（弧度）
attribute vec2 aHemi;  // x：东 +1 西 -1，y：北 +1 南 -1
uniform float uUnfold, uLon0;
uniform vec3 uEast, uFront;
uniform mat4 uHalfA, uHalfB;
uniform float uCutMode; // 0 不切，1 南北，2 东西
varying vec2 vLL; varying vec3 vGeoN, vWorld, vWN;
void main() {
  float A = aGeo.y, B = aGeo.x, k = 1.0 - uUnfold, x, y, z;
  if (k < 1e-4) { x = B; y = A; z = 1.0; }
  else {
    float ha = sin(k * A * .5), hb = sin(k * B * .5);
    x = cos(k * A) * sin(k * B) / k; y = sin(k * A) / k;
    z = 1.0 - (2.0 * ha * ha + cos(k * A) * 2.0 * hb * hb) / k;
  }
  vec3 p = uEast * x + vec3(0., 1., 0.) * y + uFront * z;
  float lon = B + uLon0;
  vLL = vec2(lon, A);
  vGeoN = vec3(cos(A) * cos(lon), sin(A), -cos(A) * sin(lon));
  vec3 n = vGeoN;
  if (uCutMode > .5) {
    float s = uCutMode < 1.5 ? aHemi.y : aHemi.x;
    mat4 m = s > 0. ? uHalfA : uHalfB;
    p = (m * vec4(p, 1.)).xyz; n = mat3(m) * n;
  }
  vec4 w = modelMatrix * vec4(p, 1.);
  vWorld = w.xyz; vWN = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const earthFrag = /* glsl */`
precision highp float;
varying vec2 vLL; varying vec3 vGeoN, vWorld, vWN;
uniform sampler2D uDay, uWinter, uNight;
uniform float uSeason;                  // 0 用 7 月影像，1 用 1 月影像
uniform vec3 uSun; uniform float uLight, uUnfold; // uSun：地球本地坐标中太阳的方向
uniform float uBands, uDim; uniform vec2 uBandLim; uniform vec3 uBandCol[5]; uniform float uBandOn[5];
uniform float uGrid; uniform vec2 uGridStep, uGrow; uniform float uGrowStart, uPx; uniform vec3 uLatCol, uLonCol;
uniform sampler2D uL0, uL1, uL2, uL3; uniform vec4 uLayerA, uLayerR; uniform float uRaw;
const float PI = 3.14159265;
float hit(float w, float f) { return 1. - smoothstep(w - .5, w + .5, abs(fract(f - .5) - .5) / max(fwidth(f), 1e-5)); }
void main() {
  vec2 uv = vec2(vLL.x / (2. * PI) + .5, vLL.y / PI + .5);
  vec3 day = texture2D(uDay, uv).rgb;
  if (uSeason > .001) day = mix(day, texture2D(uWinter, uv).rgb, uSeason);
  float ocean = smoothstep(.02, .14, day.b - day.r);
  day = mix(pow(day, vec3(.82)) * 1.10 + ocean * vec3(.0, .025, .055), day, uRaw);
  vec3 n = normalize(vGeoN), V = normalize(cameraPosition - vWorld), wn = normalize(vWN);
  float facing = max(dot(wn, V), 0.);
  float round_ = 1. - uUnfold;

  // 均匀照明：边缘略暗，保留球体感
  vec3 flatLit = day * mix(1., .62 + .42 * pow(facing, .55), round_);

  // 昼夜：晨昏线附近柔和过渡，带一点暖色
  float s = dot(n, uSun), d = smoothstep(-.07, .13, s);
  vec3 lit = day * (.20 + .92 * pow(max(s, 0.), .55)) * mix(vec3(1.16, .84, .62), vec3(1.), smoothstep(-.02, .2, s));
  vec3 lamp = texture2D(uNight, uv).rgb;
  float city = smoothstep(.02, .16, lamp.r - lamp.b * .82);            // 灯光偏黄，雪地和荒漠的底色偏紫蓝
  vec3 night = day * vec3(.075, .10, .17) + vec3(dot(lamp, vec3(.33))) * vec3(.16, .24, .42) * (1. - city) + lamp * city * vec3(1.7, 1.4, 1.0);
  vec3 c = mix(flatLit, mix(night, lit, d), uLight);

  // 分带着色
  float la = degrees(vLL.y), al = abs(la);
  int b = al <= uBandLim.x ? 2 : al <= uBandLim.y ? (la > 0. ? 1 : 3) : (la > 0. ? 0 : 4);
  vec3 bc; float on;
  if (b == 0) { bc = uBandCol[0]; on = uBandOn[0]; } else if (b == 1) { bc = uBandCol[1]; on = uBandOn[1]; }
  else if (b == 2) { bc = uBandCol[2]; on = uBandOn[2]; } else if (b == 3) { bc = uBandCol[3]; on = uBandOn[3]; }
  else { bc = uBandCol[4]; on = uBandOn[4]; }
  float lum = dot(day, vec3(.3, .55, .15));
  float shade = mix(mix(1., .62 + .42 * pow(facing, .55), round_), mix(.26, .5 + .55 * pow(max(s, 0.), .5), d), uLight);
  // 颜色图层：贴图已预乘透明度
  if (uLayerA.x > .001) { vec4 t = texture2D(uL0, uv) * uLayerA.x; c = c * (1. - t.a) + t.rgb * mix(1., .55 + .9 * lum, uLayerR.x) * shade; }
  if (uLayerA.y > .001) { vec4 t = texture2D(uL1, uv) * uLayerA.y; c = c * (1. - t.a) + t.rgb * mix(1., .55 + .9 * lum, uLayerR.y) * shade; }
  if (uLayerA.z > .001) { vec4 t = texture2D(uL2, uv) * uLayerA.z; c = c * (1. - t.a) + t.rgb * mix(1., .55 + .9 * lum, uLayerR.z) * shade; }
  if (uLayerA.w > .001) { vec4 t = texture2D(uL3, uv) * uLayerA.w; c = c * (1. - t.a) + t.rgb * mix(1., .55 + .9 * lum, uLayerR.w) * shade; }
  c = mix(c, bc * (.62 + .62 * lum) * shade, uBands * on * .72);

  // 经纬网：线宽按屏幕像素计，4K 下不会变成一像素
  if (uGrid > .001) {
    float lo = degrees(vLL.x), fx = lo / uGridStep.y, fy = la / uGridStep.x;
    float ord = mod(floor(fx + .5) * uGridStep.y - uGrowStart + 720., 360.) / 360.;
    float seen = step((90. - la) / 180., clamp((uGrow.y - ord * .8) / .2, 0., 1.) + 1e-4) * step(1e-4, uGrow.y);
    float ml = hit(uPx, fx) * seen * (1. - smoothstep(.22, .5, fwidth(fx)));
    float pr = clamp((uGrow.x - abs(floor(fy + .5) * uGridStep.x) / 90. * .7) / .3, 0., 1.);
    float pl = hit(uPx, fy) * step(mod(lo - uGrowStart + 720., 360.) / 360., pr + 1e-4) * step(1e-4, uGrow.x) * step(al, 89.);
    c = mix(c, uLonCol, ml * uGrid); c = mix(c, uLatCol, pl * uGrid);
  }
  // 大气：球面边缘泛蓝
  float rim = pow(1. - facing, 3.2) * round_;
  c += vec3(.28, .52, 1.) * rim * mix(.55, d * .8 + .04, uLight);
  gl_FragColor = vec4(c * uDim, 1.);
}`;

// 大气边缘辉光：按视线与地球的最近距离计算，比菲涅耳近似更匀
export const airVert = /* glsl */`
varying vec3 vP;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const airFrag = /* glsl */`
precision highp float;
varying vec3 vP; uniform vec3 uCenter, uSunW; uniform float uR, uAmt, uLight;
void main() {
  vec3 rd = normalize(vP - cameraPosition), oc = uCenter - cameraPosition;
  vec3 q = cameraPosition + rd * dot(oc, rd) - uCenter;
  float b = length(q) / uR, h = max(b - 1., 0.);
  float g = exp(-h * 60.) * .8 + exp(-h * 15.) * .22;
  g *= 1. - smoothstep(.12, .2, h);
  float s = dot(q / max(length(q), 1e-4), uSunW);
  g *= mix(.75, smoothstep(-.35, .45, s) * 1.1 + .05, uLight);
  gl_FragColor = vec4(mix(vec3(.22, .5, 1.), vec3(.55, .78, 1.), exp(-h * 60.)) * g * uAmt, 1.);
}`;

export const sunFrag = /* glsl */`
precision highp float;
varying vec3 vP; uniform vec3 uCenter; uniform float uTime;
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  vec3 n = normalize(vP - uCenter), v = normalize(cameraPosition - vP);
  float m = dot(n, v), t = uTime * .12;
  float f = ns(n * 5. + t) * .5 + ns(n * 11. - t) * .3 + ns(n * 26. + t) * .2;
  vec3 c = mix(vec3(1., .50, .08), vec3(1., .93, .62), smoothstep(.25, .72, f) * .55 + pow(max(m, 0.), .7) * .5);
  gl_FragColor = vec4(c, 1.);
}`;
