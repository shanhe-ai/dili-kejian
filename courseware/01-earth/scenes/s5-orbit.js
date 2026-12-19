import { h, button, toggle, player, segmented, slider, grid } from '../../../shared/shell/ui.js';
import * as G from '../../../shared/globe/geo.js';
import { orb, svg, text, line, arrow, RED, SUN, INK } from '../../../shared/globe/diagram.js';
import { ctx, CITY, sequence } from '../common.js';

const R = 3.5, SIZE = .64, BJ = CITY.beijing, SEASON_C = { 春季: '#9bdc8a', 夏季: '#ffb15c', 秋季: '#e8c65a', 冬季: '#9cc9f5' };
const S = { lambda: 0, tilt: G.TILT };
// 回归线的纬度就是倾角。倾角不是真实值时，标注前面加“现在的”；地轴直立时没有回归线
const real = () => Math.abs(S.tilt - G.TILT) < .3, upright = () => S.tilt < .5;
const HOME = { lat: 24, lon: -90, roll: 0, fit: .4 };
const norm = (l) => ((l % 360) + 360) % 360;
const dateOf = (l) => { const t = G.SOLAR_TERMS.find((x) => Math.abs(G.wrapLon(x.lambda - l)) < .6); return t ? { text: t.date, name: t.name } : { text: G.dayToDate(G.dayOfLongitude(l)).text, name: '' }; };

// ---------- 三个联动小图 ----------
const K = 'font-family="var(--font)" fill="#b9c8df" font-size="30"';
function subsolarCard(dec) {
  const T = real() ? G.TILT : S.tilt, y = (l) => 84 - l / 40 * 72, tx = (Y, t) => `<text x="124" y="${Y}" text-anchor="end" dominant-baseline="central" ${K}>${t}</text>`;
  const rows = [[0, '赤道', '#ff5f57'], ...(upright() ? [] : [[T, '北回归线', '#ffc9a3'], [-T, '南回归线', '#ffc9a3']])];
  // 真实倾角：文字就在线的左边。其他倾角：文字分两行放在固定位置，用细线引到回归线
  const name = (l, n) => (!l || real() ? tx(y(l), n) : tx(l > 0 ? 15 : 123, '现在的') + tx(l > 0 ? 45 : 153, n) + `<path d="M128 ${l > 0 ? 45 : 123}L146 ${y(l)}" stroke="#ffc9a3" stroke-width="2" opacity=".7"/>`);
  return `<svg viewBox="0 0 270 168">${rows.map(([l, n, c]) => `<path d="M${!l || real() ? 132 : 146} ${y(l)}H262" stroke="${c}" stroke-width="3"${l ? ' stroke-dasharray="9 7"' : ''}/>${name(l, n)}`).join('')}<path d="M256 ${y(dec)}H214" stroke="#ffc846" stroke-width="6"/><circle cx="198" cy="${y(dec)}" r="13" fill="#ffc846" stroke="#fff" stroke-width="4"/></svg>`;
}
function shadowCard(dec) {
  const alt = G.noonAltitude(BJ.lat, dec), a = alt * G.D2R, px = 98, g = 138, H = 62, len = Math.min(168, H * G.shadowRatio(BJ.lat, dec)), L = 74;
  const sx = px - Math.cos(a) * (H / Math.sin(a) * 0 + L * 1.25), sy = g - H - Math.sin(a) * L * 1.25;
  return `<svg viewBox="0 0 280 168"><path d="M4 ${g}H276" stroke="#5d7397" stroke-width="4"/><path d="M${px} ${g}h${len.toFixed(1)}" stroke="#0a1120" stroke-width="13" stroke-linecap="round"/><path d="M${sx.toFixed(1)} ${sy.toFixed(1)}L${(px + len).toFixed(1)} ${g - 3}" stroke="#ffc846" stroke-width="3" stroke-dasharray="8 7"/><path d="M${px} ${g}V${g - H}" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M${px + 2} ${g - H}h28v18h-28z" fill="#ff5f57"/><circle cx="${sx.toFixed(1)}" cy="${Math.max(16, sy).toFixed(1)}" r="15" fill="#ffc846"/><text x="6" y="${g + 18}" dominant-baseline="central" ${K}>南</text><text x="274" y="${g + 18}" text-anchor="end" dominant-baseline="central" ${K}>北</text></svg>`;
}
function dayCard(dec) {
  const n = G.dayLength(BJ.lat, dec), w = 258 * n / 24, x = 6 + (258 - w) / 2;
  return `<svg viewBox="0 0 270 168"><defs><clipPath id="dc"><rect x="6" y="44" width="258" height="56" rx="16"/></clipPath></defs><g clip-path="url(#dc)"><rect x="6" y="44" width="258" height="56" fill="#0a1226"/><rect x="${x.toFixed(1)}" y="44" width="${w.toFixed(1)}" height="56" fill="#ffd978"/></g><text x="135" y="73" text-anchor="middle" dominant-baseline="central" font-family="var(--font)" font-size="30" font-weight="700" fill="#2a1e00">昼</text><text x="6" y="126" dominant-baseline="central" ${K}>0时</text><text x="135" y="126" text-anchor="middle" dominant-baseline="central" ${K}>12时</text><text x="264" y="126" text-anchor="end" dominant-baseline="central" ${K}>24时</text></svg>`;
}
function cards() {
  const mk = (k) => { const v = h('div.v'), p = h('div', { style: { display: 'contents' } }); return { v, p, el: h('div.card', null, h('div.k', null, k), v, p) }; };
  const d = mk('日期'), s = mk('太阳直射点'), f = mk('北京正午的旗杆影子'), l = mk('北京的昼长');
  const how = h('p.cards-note', null, '季节按二分二至前后划分，以立春、立夏、立秋、立冬为界');
  ctx.stage.overlay(h('div.cards', null, d.el, s.el, f.el, l.el, how));
  let key = '';
  return () => {
    const k = S.lambda.toFixed(2) + S.tilt; if (k === key) return; key = k;
    const dec = G.declination(S.lambda, S.tilt), dt = dateOf(S.lambda), none = upright();
    how.style.visibility = none ? 'hidden' : '';
    d.v.textContent = dt.text;
    const chip = (n, south) => { const x = G.season(S.lambda, south); return `<div class="s"><span>${n}</span><b style="background:${none ? '#b9c8df' : SEASON_C[x]}">${none ? '没有四季' : x}</b></div>`; };
    d.p.innerHTML = `<div class="s" style="color:var(--accent);font-weight:700;min-height:4.4rem">${dt.name}</div>` + chip('北半球', false) + chip('南半球', true);
    const a = Math.abs(dec), T = S.tilt; s.v.textContent = a < .3 ? '赤道' : a > T - .15 && T === G.TILT ? (dec > 0 ? '北回归线' : '南回归线') : G.formatLat(dec, 1); s.p.innerHTML = subsolarCard(dec);
    const r = G.shadowRatio(BJ.lat, dec); f.v.textContent = r < .5 ? '很短' : r < 1.25 ? '中等' : '很长'; if (none) f.v.textContent = '一直不变'; f.p.innerHTML = shadowCard(dec);
    const n = G.dayLength(BJ.lat, dec); l.v.textContent = `约 ${n.toFixed(0)} 小时`; l.p.innerHTML = dayCard(dec);
  };
}

// ---------- 立体场景 ----------
function tiltQ(T, tilt, spin = 0) { return new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -tilt * G.D2R).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), spin)); }

function orbit({ withCards = true, terms = true, ghosts = false, ray = true } = {}) {
  const { stage, shell } = ctx, T = stage.THREE, g = stage.globe, V = (a) => new T.Vector3(...a);
  stage.setInset({ bottom: 10.8 + (withCards ? 36 : 0), top: withCards ? 1 : 2 });
  stage.base({ uLight: 1 }, .6); g.root.scale.setScalar(SIZE);
  Object.assign(stage.rig, { skyFixed: true, latMin: 6, latMax: 89, min: .2, max: 1, degPerPx: .16, wide: withCards ? 2.05 : 1.36 }); stage.home(withCards ? HOME : { ...HOME, lat: 30, fit: .31 });
  stage.sun({ radius: .56 });
  const ring = []; for (let i = 0; i <= 180; i++) ring.push(...G.orbitPosition(i * 2, R)); stage.worldLine(ring, { color: '#8fa9d6', width: 4, opacity: .75 });
  // 公转方向箭头（自西向东，从北极上空看为逆时针）
  for (const l0 of [38, 204]) {
    const p = []; for (let i = 0; i <= 24; i++) p.push(...G.orbitPosition(l0 - 14 + i, R)); stage.worldLine(p, { color: '#ffc846', width: 9, order: 3 });
    const c = stage.add(new T.Mesh(new T.ConeGeometry(.12, .34, 20), new T.MeshBasicMaterial({ color: stage.color('#ffc846') }))), a = V(G.orbitPosition(l0 + 12, R)), b = V(G.orbitPosition(l0 + 13, R));
    c.position.copy(a); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
  }
  stage.axis({ len: 1.5, thick: .022 }); stage.line({ lat: 0 }, { color: '#ff5f57', width: 4 }); const tropics = [1, -1].map((k) => ({ k, l: stage.line({ lat: k * G.TILT }, { color: '#ffc9a3', width: 2.5 }) }));
  const beam = ray && stage.worldLine([0, 0, 0, 1, 0, 0], { color: '#ffd978', width: 5, opacity: .85 });
  stage.label({ text: '北', lat: 90, lon: 0, r: 1.62, cls: 'strong', edge: -2 });
  if (terms) G.SOLAR_TERMS.forEach((t) => {
    const side = t.key === 'summer' ? -1 : t.key === 'winter' ? 1 : 0;
    stage.label({ html: `${t.name}<br><small style="font-size:2.8rem;font-weight:500;color:#b9c8df">${t.date}</small>`, cls: 'strong', at: (v) => { v.set(...G.orbitPosition(t.lambda, R)); v.y += side ? -1.12 : t.key === 'spring' ? 1.3 : -1.12; v.x += t.key === 'spring' ? -1.5 : t.key === 'autumn' ? -1.7 : 0; if (t.key === 'autumn') v.y = -.1; if (t.key === 'spring') v.y = .35; } }).el.style.textAlign = 'center';
  });
  // 四个位置上的地球，显示地轴倾斜方向始终不变
  const gs = [];
  if (ghosts) G.SOLAR_TERMS.forEach((t) => {
    const x = stage.newGlobe({ segment: 6, atmosphere: false }); x.root.scale.setScalar(SIZE * .8); x.root.position.set(...G.orbitPosition(t.lambda, R)); x.u.uLight.value = 1;
    stage.axis({ len: 1.5, thick: .022, parent: x.root }); stage.line({ lat: 0 }, { globe: x, color: '#ff5f57', width: 3 });
    gs.push({ x, t });
  });
  const draw = withCards ? cards() : () => {}; const s = { spin: 2.0, playing: false, speed: 26 };
  const pos = new T.Vector3(); let tilt = G.TILT;
  stage.onFrame(() => {
    if (S.tilt !== tilt) { tilt = S.tilt; tropics.forEach(({ k, l }) => { l.obj.visible = !upright(); l.set({ lat: k * tilt }); }); shell.redrawFlat(); } // 回归线和平面图跟着倾角变
    if (terms) termsNote.style.display = upright() ? '' : 'none';
    const dir = V(G.sunDirection(S.lambda)); pos.set(...G.orbitPosition(S.lambda, R));
    g.root.position.copy(pos); g.root.quaternion.copy(tiltQ(T, S.tilt, s.spin)); g.root.updateMatrixWorld(true); g.setSunWorld(dir);
    g.u.uSeason.value = (1 + Math.cos((S.lambda - 285) * G.D2R)) / 2 * (S.tilt > .5 ? 1 : 0);
    if (beam) { const a = dir.clone().multiplyScalar(-.75), b = pos.clone().addScaledVector(dir, SIZE * 1.02); beam.setPoints([...a.toArray(), ...b.toArray()]); }
    gs.forEach(({ x, t }) => { x.root.visible = Math.abs(G.wrapLon(t.lambda - S.lambda)) > 20; x.root.quaternion.copy(tiltQ(T, S.tilt, 2)); x.root.updateMatrixWorld(true); x.setSunWorld(V(G.sunDirection(t.lambda))); });
    draw();
  });
  stage.tick((dt) => { s.spin += dt * (s.playing ? 1.5 : .25); if (s.playing) S.lambda = norm(S.lambda + s.speed * dt); });
  // 拖着地球沿轨道走
  stage.grab({
    reach: 11, xy: () => stage.project(pos.clone()), start: () => { s.stop(); },
    move(x, y) { const p = new T.Vector3(); if (stage.rayAt(x, y).intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), p)) S.lambda = norm(Math.atan2(-p.z, p.x) * G.R2D - 90); },
  });
  s.play = (v) => { stage.tween('go', 0, () => {}); s.playing = v; s.btn.put(v); }; s.stop = () => s.play(false);
  s.btn = player('播放一年', false, (v) => s.play(v));
  s.go = (l, dur = 1.6) => { s.stop(); const a = S.lambda, d = norm(l - a); stage.tween('go', d < .01 ? 0 : dur, (t) => { S.lambda = norm(a + d * t); }); };
  s.terms = () => grid(2, G.SOLAR_TERMS.map((t) => button(t.name, () => s.go(t.lambda))));
  const termsNote = h('div', null, '四个节气名称按真实情况标注');
  stage.overlay(h('div.stage-note', { style: { top: '2.6rem', bottom: 'auto' } }, '示意图，未按真实比例', terms ? termsNote : null));
  return s;
}

const views = () => segmented([['s', '侧面看'], ['n', '北极上空看']], 's', (k) => ctx.stage.view(k === 's' ? { lat: 30, lon: -90, fit: .31 } : { lat: 88, lon: -90, fit: .255 }));
function tiltTo(v, dur) { const a = S.tilt; ctx.stage.tween('tilt', dur, (t) => { S.tilt = a + (v - a) * t; }); }

export default {
  title: '公转与四季', question: '地轴倾斜着公转，形成春夏秋冬',
  leave() { S.tilt = G.TILT; ctx.stage.setInset({}); ctx.stage.globe.u.uSeason.value = 0; },
  // 标准公转示意图：四个位置、昼夜、地轴都由同一套几何关系算出
  flat: () => {
    const cx = 630, cy = 452, rx = 430, VIEW = { lat: 39, lon: -90 }, ry = rx * Math.sin(VIEW.lat * G.D2R);
    let s = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${INK}" stroke-width="3"/>`;
    const P = (l) => { const p = G.orbitPosition(l); return [cx + rx * p[0], cy + ry * p[2]]; };
    for (const l of [42, 146, 214, 318]) s += arrow(Array.from({ length: 12 }, (_, i) => P(l - 8 + i * 1.5)), { c: RED, w: 6, head: 26 });
    s += `<circle cx="${cx}" cy="${cy}" r="52" fill="${SUN}"/>` + text(cx, cy, '太阳', { c: '#fff', w: 700, size: 34 });
    const T = real() ? G.TILT : S.tilt;
    for (const t of G.SOLAR_TERMS) {
      const [x, y] = P(t.lambda), sun = G.sunDirection(t.lambda), o = orb({ cx: x, cy: y, r: 74, ...VIEW, tilt: S.tilt });
      const d = Math.hypot(cx - x, cy - y), ux = (cx - x) / d, uy = (cy - y) / d;
      s += arrow([[cx - ux * 62, cy - uy * 62], [x + ux * 88, y + uy * 88]], { c: SUN, w: 4, head: 18 });
      s += o.disc('#fff6da') + o.parallel(0, { c: RED, w: 4 }) + (upright() ? '' : [T, -T].map((l) => o.parallel(l, { w: 1.8, back: false, dash: '7 5' })).join('') + [90 - T, T - 90].map((l) => o.parallel(l, { w: 1.8, back: false, dash: '3 5' })).join('')) + o.night(sun, undefined, .68) + o.rim(3) + o.axis(1.42, INK, 4);
      const n = o.at(90, 0, 1.62); s += text(n.x, n.y, 'N', { size: 32, w: 700 });
      if (t.key === 'autumn' && !real() && !upright()) for (const k of [1, -1]) { // 倾角改过：在秋分的地球旁边标出两条回归线
        const e = o.at(k * T, VIEW.lon + 62), ly = y + 46 - k * 24; s += line(e.x, e.y, x + 112, ly, '#56677f', 2) + text(x + 120, ly, k > 0 ? '现在的北回归线' : '现在的南回归线', { size: 32, anchor: 'start', halo: true });
      }
      const tx = t.key === 'spring' ? x - 205 : t.key === 'autumn' ? x - 205 : x, ty = t.key === 'spring' ? y - 22 : t.key === 'autumn' ? y + 2 : y + 138;
      s += text(tx, ty, t.name, { size: 38, w: 700, halo: true }) + text(tx, ty + 42, t.date, { size: 32, c: '#56677f', halo: true });
    }
    s += text(630, 882, '箭头表示公转方向：自西向东，从北极上空看为逆时针', { size: 32, c: '#56677f' });
    return svg(s + text(1080, 62, '示意图，未按真实比例', { size: 32, c: '#56677f' }), '').replace('</svg>', text(170, 62, '地球公转示意图', { size: 38, w: 700 }) + (upright() ? text(1238, 106, '四个节气名称按真实情况标注', { size: 32, c: '#56677f', anchor: 'end' }) : '') + '</svg>');
  },
  steps: [
    {
      title: '地球绕着太阳公转', text: '<p>方向<b>自西向东</b>，从北极上空看是逆时针。公转一周的时间是<b>一年</b>。</p><p>用手指拖着地球沿轨道走。</p>',
      enter() { S.tilt = G.TILT; S.lambda = 30; const s = orbit({ withCards: false, terms: false, ray: false }); ctx.shell.controls(views(), s.btn); s.play(true); },
    },
    {
      title: '地轴倾斜的方向\n始终不变', text: '<p>地轴是倾斜的。公转到哪个位置，倾斜的方向都一样，北端总是指向北极星。</p>',
      enter() { S.tilt = G.TILT; S.lambda = 45; const s = orbit({ withCards: false, terms: false, ray: false, ghosts: true }); ctx.shell.controls(views(), s.btn); s.play(true); },
    },
    {
      title: '四个特殊的日子', text: '<p>夏至日前后，北半球获得的太阳光热较多，是夏季；冬至日前后较少，是冬季。南半球相反。</p>',
      enter() { S.tilt = G.TILT; S.lambda = 0; const s = orbit({ ghosts: true }); ctx.shell.controls(s.terms(), s.btn); },
    },
    {
      title: '地轴如果直立，\n就没有四季变化', text: '<p>假设地轴直立，太阳一直直射赤道，各地一年里得到的光热不变，四季就消失了。</p>',
      enter() {
        S.tilt = G.TILT; S.lambda = 90; const s = orbit(), set = (v) => tiltTo(v ? G.TILT : 0, 1.6);
        const seg = segmented([[1, '真实的倾斜'], [0, '地轴直立']], 1, (v) => { stop(); set(v); });
        const stop = sequence([() => {}, () => { seg.put(0); set(0); }, () => s.play(true)], 2); // 先把地轴立起来，再播放一年
        ctx.shell.controls(seg, s.btn);
      },
    },
    {
      title: '调一调地轴的倾角', text: '<p>倾角变化时，看直射点、影子和昼长怎样变。</p><p>直立时是 0°；真实的地轴偏离直立约 23.5°，也就是和公转轨道面成 66.5° 的夹角。</p>',
      enter() {
        const { shell } = ctx; S.tilt = G.TILT; S.lambda = 90; const s = orbit({ ghosts: true }); let show = false;
        const fmt = (v) => (v < .5 ? (show ? '0°，直立' : '直立') : Math.abs(v - G.TILT) < .3 ? (show ? '约 23.5°，真实' : '真实的倾斜') : show ? `${v.toFixed(0)}°` : v < G.TILT ? '倾斜变小' : '倾斜变大');
        const sl = slider({ label: '倾角', min: 0, max: 35, step: .5, value: G.TILT, ticks: [0, G.TILT], format: fmt, ends: ['0', '更斜'], onInput: (v) => { S.tilt = v; } });
        const set = (v) => () => { tiltTo(v, 1); sl.set(v); };
        shell.controls(sl, grid(2, button('直立', set(0)), button('恢复真实', set(G.TILT))), grid(2, s.btn, toggle('显示度数', false, (v) => { show = v; sl.set(sl.value); })));
      },
    },
  ],
};
