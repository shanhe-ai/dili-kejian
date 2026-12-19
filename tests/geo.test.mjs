import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../shared/globe/geo.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} 期望 ${b}±${e}，得到 ${a}`);

test('经纬度与三维坐标互换', () => {
  for (let lat = -85; lat <= 85; lat += 17) for (let lon = -179; lon <= 180; lon += 23) {
    const p = G.vecToLl(G.llToVec(lat, lon, 2.5));
    near(p.lat, lat, 1e-9); near(p.lon, lon, 1e-9);
  }
  assert.deepEqual(G.llToVec(90, 0).map((v) => +v.toFixed(9)), [0, 1, 0]);
  near(G.llToVec(0, 90)[2], -1, 1e-12, '90°E 在 -Z');
});

test('自转方向：从北极上空看，向东转是逆时针', () => {
  // 从 +Y 往下看，取 X 向右、-Z 向上，经度增大应为逆时针
  const a = G.llToVec(0, 0), b = G.llToVec(0, 10);
  const cross = a[0] * -b[2] - -a[2] * b[0];
  assert.ok(cross > 0);
});

test('球面展开的两端分别是球面和等距圆柱平面', () => {
  for (const lon0 of [0, 150]) for (const [lat, lon] of [[39.9, 116.4], [-33.9, 151.2], [51.5, 0], [40.7, -74]]) {
    const s = G.unfoldPoint(lat, G.wrapLon(lon - lon0), lon0, 0), v = G.llToVec(lat, lon);
    s.forEach((x, i) => near(x, v[i], 1e-9));
    const p = G.unfoldPoint(lat, G.wrapLon(lon - lon0), lon0, 1), e = G.llToVec(0, lon0 + 90);
    near(p[1], lat * G.D2R, 1e-9);
    near(p[0] * e[0] + p[2] * e[2], G.wrapLon(lon - lon0) * G.D2R, 1e-9);
  }
});

test('二分二至的日期与课本一致', () => {
  for (const [l, text] of [[0, '3月21日'], [90, '6月22日'], [180, '9月23日'], [270, '12月22日']])
    assert.equal(G.dayToDate(G.dayOfLongitude(l)).text, text);
});

test('太阳直射点纬度', () => {
  near(G.declination(0), 0, 1e-9); near(G.declination(90), 23.5, 1e-9);
  near(G.declination(180), 0, 1e-9); near(G.declination(270), -23.5, 1e-9);
  for (let l = 0; l < 360; l += 15) near(G.declination(l, 0), 0, 1e-9, '倾角为 0');
});

test('公转几何与直射点纬度一致，公转为逆时针', () => {
  for (let l = 0; l < 360; l += 10) {
    const s = G.sunDirection(l), a = G.axisVector();
    near(Math.asin(s[0] * a[0] + s[1] * a[1] + s[2] * a[2]) * G.R2D, G.declination(l), 1e-9);
    const p = G.orbitPosition(l), q = G.orbitPosition(l + 5);
    assert.ok(p[0] * -q[2] - -p[2] * q[0] > 0, '逆时针');
  }
  // 北极倾向太阳时是夏至：地轴朝 +X 倾，地球在 -X
  near(G.orbitPosition(90)[0], -1, 1e-9); near(G.orbitPosition(270)[0], 1, 1e-9);
});

test('北京昼长和正午太阳高度', () => {
  near(G.dayLength(39.9, 23.5), 15, 0.2, '夏至昼长'); near(G.dayLength(39.9, -23.5), 9.2, 0.2, '冬至昼长');
  near(G.dayLength(39.9, 0), 12, 1e-9);
  near(G.noonAltitude(40, 23.5), 73.5, 1e-9); near(G.noonAltitude(40, -23.5), 26.5, 1e-9);
  assert.ok(G.shadowRatio(40, -23.5) > G.shadowRatio(40, 23.5));
});

test('极昼极夜', () => {
  assert.equal(G.dayLength(80, 23.5), 24); assert.equal(G.dayLength(-80, 23.5), 0);
  assert.equal(G.dayLength(80, -23.5), 0); assert.equal(G.dayLength(-80, -23.5), 24);
  assert.ok(G.dayLength(66, 23.5) < 24);
});

test('北京日出时伦敦是黑夜（全年都成立）', () => {
  for (let l = 0; l < 360; l += 5) {
    const dec = G.declination(l), H = G.dayLength(39.9, dec) / 2 * 15, sunLon = 116.4 + H;
    near(G.sunAltitude(39.9, 116.4, dec, sunLon), 0, 1e-6);
    assert.equal(G.sunState(39.9, 116.4, dec, sunLon), 'sunrise');
    assert.ok(G.sunAltitude(51.5, 0, dec, sunLon) < 0, `黄经 ${l}`);
  }
});

test('半球和分带', () => {
  assert.deepEqual(G.hemispheres(39.9, 116.4), { ns: '北半球', ew: '东半球' });
  assert.equal(G.hemispheres(51.5, -10).ew, '东半球'); assert.equal(G.hemispheres(51.5, -21).ew, '西半球');
  assert.equal(G.hemispheres(0, 161).ew, '西半球'); assert.equal(G.hemispheres(0, 180).ew, '西半球');
  assert.equal(G.heatZone(1.3), '热带'); assert.equal(G.heatZone(39.9), '北温带'); assert.equal(G.heatZone(-33.9), '南温带');
  assert.equal(G.heatZone(-62.2), '南温带'); assert.equal(G.heatZone(-69.4), '南寒带'); assert.equal(G.heatZone(78.9), '北寒带');
  assert.equal(G.latitudeBelt(45), '中纬度'); assert.equal(G.formatLon(-49.95, 2), '49.95°W'); assert.equal(G.formatLat(41.73, 2), '41.73°N');
  assert.equal(G.formatLon(180), '180°');
});

test('季节南北相反', () => {
  assert.equal(G.season(90), '夏季'); assert.equal(G.season(90, true), '冬季');
  assert.equal(G.season(350), '春季'); assert.equal(G.season(270), '冬季');
});
