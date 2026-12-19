import { h, button, toggle, slider, segmented, grid } from '../../../shared/shell/ui.js';
import { clamp, lerp, D2R } from '../../../shared/globe/geo.js';
import { svg, text, line, INK, RED, BLUE } from '../../../shared/globe/diagram.js';
import { ctx, regionLabels, skin, note, texture, pixels, player } from '../common.js';
import { tex, loadMaps } from '../maps.js';
import seabedUrl from '../assets/seabed.jpg';
import depthUrl from '../assets/depth.jpg';
import heightUrl from '../assets/height.jpg';
import PROFILE from '../assets/profiles.json';

const HOME = { lat: 10, lon: -35, roll: 0, fit: .84 }, MAX = 11000;
const T = {}; let dep = null, hei = null, job = null;
const load = () => (job = job || Promise.all([loadMaps(), texture(seabedUrl).then((t) => { T.seabed = t; }), texture(depthUrl).then((t) => { T.depth = t; }), pixels(depthUrl, 2048, 1024).then((a) => { dep = a; }), pixels(heightUrl, 1024, 512).then((a) => { hei = a; })]));
/** 某地的高程（米），海面以下为负 */
function elevation(lat, lon) {
  const get = (a, w, hh) => { const x = (lon + 180) / 360 * w - .5, y = clamp((90 - lat) / 180 * hh - .5, 0, hh - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, m = (k) => ((k % w) + w) % w; return lerp(lerp(a[j * w + m(i)], a[j * w + m(i + 1)], f), lerp(a[(j + 1) * w + m(i)], a[(j + 1) * w + m(i + 1)], f), g) / 255; };
  const d = get(dep, 2048, 1024), z = get(hei, 1024, 512); return d > .02 ? -d * d * MAX : z * z * 9000;
}
/** 五种海底地形，颜色在剖面、按钮和地球上一致 */
const PART = { shelf: ['大陆架', '#f2d27a'], slope: ['大陆坡', '#f09a5c'], trench: ['海沟', '#b9a0ff'], basin: ['洋盆', '#6db7f5'], ridge: ['洋中脊', '#ff7d7d'] };
const ABOUT = { shelf: '大陆边缘的浅海，地势平缓。', slope: '大陆架外侧，坡度很陡。', trench: '又深又窄的沟，是海洋最深的地方。', basin: '大洋的主体，深而宽广。', ridge: '大洋中部的海底山脉。' };
const LINES = { // at：各部分在剖面上的起止位置（0–1），对照 ETOPO 剖面标定
  atlantic: { name: '大西洋', part: [['shelf', .045, .12], ['slope', .12, .155], ['basin', .155, .40], ['ridge', .40, .67], ['basin', .67, .885], ['slope', .885, .955], ['shelf', .955, .972]], show: [['shelf', .08], ['slope', .138], ['basin', .26], ['ridge', .555], ['basin', .8], ['slope', .92]], view: { lat: -32, lon: -23 } },
  pacific: { name: '太平洋', part: [['trench', .232, .252], ['basin', .252, .52], ['ridge', .52, .71], ['basin', .71, .95], ['trench', .95, .9655], ['slope', .9655, .9685]], show: [['trench', .241], ['basin', .39], ['ridge', .63], ['basin', .82], ['trench', .961]], view: { lat: -22, lon: -138 } },
};

/** 把海水抽到某一深度的地球 */
function drain(level = 0) {
  const { stage } = ctx;
  const s = skin(/* glsl */`uniform sampler2D uSeabed, uDepth; uniform float uLevel, uMax;
void main() {
  vec2 uv = geoUv(); float l = land(uv), v = tex(uDepth, uv).r, d = v * v * uMax; vec3 bed = tex(uSeabed, uv).rgb;
  float w = max(fwidth(d), 12.), wet = uLevel < 1. ? 1. : smoothstep(-w, w, d - uLevel), q = max(d - uLevel, 0.);
  vec3 sea = mix(vec3(.30, .68, .90), vec3(.03, .14, .36), clamp(pow(q / 5200., .55), 0., 1.));
  sea = mix(bed * vec3(.35, .62, .85), sea, clamp(.45 + q / 1400., 0., .93));
  float shore = uLevel < 1. ? 0. : 1. - smoothstep(0., 2.2, abs(d - uLevel) / w);
  vec3 c = mix(bed, sea, wet) + shore * vec3(.28, .34, .38);
  gl_FragColor = vec4(ball(c), uAlpha * (1. - l));
}`, { uCoast: { value: tex.coast }, uSeabed: { value: T.seabed }, uDepth: { value: T.depth }, uLevel: { value: level }, uMax: { value: MAX } });
  s.level = (v) => { s.u.uLevel.value = v; stage.touch(); };
  s.to = (v, dur = 3, on) => { const a = s.u.uLevel.value; stage.tween('level', dur, (t) => { const x = lerp(a, v, t); s.level(x); if (on) on(x); }); };
  return s;
}

const wrap = (x) => ((x + 180) % 360 + 360) % 360 - 180;
/** 一条剖面：两端的经纬度 → 高程数组。预设的线用原始数据，自己拖的线从深度图里取 */
function sample(a, b, n = 500) {
  const z = [], at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; let km = 0;
  for (let i = 0; i < n; i++) { const [la, lo] = at(i / (n - 1)); z.push(elevation(la, wrap(lo))); if (i) { const [p, q] = at((i - 1) / (n - 1)); km += Math.hypot((lo - q) * Math.cos((la + p) / 2 * D2R), la - p) * D2R * 6371; } }
  return { z, km, at };
}
const preset = (k) => { const p = PROFILE[k]; return { z: p.z.map((v) => v * 10), km: p.km, at: (t) => [lerp(p.a[0], p.b[0], t), lerp(p.a[1], p.b[1], t)], parts: LINES[k] }; };

/** 剖面图面板。横轴是距离，纵轴是高度 */
function chart({ names = true } = {}) {
  const el = h('div.profile'), W = 1240, H = 380, L = 130, R = 1216, X = (t) => L + (R - L) * t, K = 19.7, Y = (z) => 140 - z / 1000 * K; // 海面上下用同一个垂直比例
  let cur = null;
  const o = { el, names, t: null, marks: [],
    draw() {
      if (!cur) return; const n = cur.z.length, pts = cur.z.map((z, i) => `${X(i / (n - 1)).toFixed(1)} ${Y(clamp(z, -MAX, 6000)).toFixed(1)}`), z = o.t === null ? null : cur.z[Math.round(o.t * (n - 1))];
      const px = (R - L) / cur.km, ex = Math.round(K / px / 10) * 10;
      let s = `<defs><linearGradient id="psea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f9fe0"/><stop offset="1" stop-color="#0c2f66"/></linearGradient><linearGradient id="pbed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b98a"/><stop offset="1" stop-color="#6d5448"/></linearGradient></defs>`;
      s += `<rect x="${L}" y="${Y(0)}" width="${R - L}" height="${Y(-MAX) - Y(0)}" fill="url(#psea)"/>`;
      s += `<path d="M${X(0)} ${H}L${pts.join('L')}L${X(1)} ${H}Z" fill="url(#pbed)"/><path d="M${pts.join('L')}" fill="none" stroke="#fff3dc" stroke-width="3" stroke-linejoin="round"/>`;
      if (o.names && cur.parts) for (const [p, a, b] of cur.parts.part) { const i0 = Math.round(a * (n - 1)), i1 = Math.round(b * (n - 1)); if (o.only && !o.only.includes(p)) continue; s += `<path d="M${pts.slice(i0, i1 + 1).join('L')}" fill="none" stroke="${PART[p][1]}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>`; }
      if (o.names && cur.parts) for (const [p, t] of cur.parts.show) {
        if (o.only && !o.only.includes(p)) continue; const z0 = cur.z[Math.round(t * (n - 1))], edge = t > .93, y = p === 'basin' ? Y(z0) + 42 : p === 'ridge' ? Y(0) - 30 : 30, x = X(t) + (edge ? -58 : p === 'slope' ? 46 : 0);
        if (p !== 'basin') s += `<path d="M${X(t)} ${Y(z0) - 8}L${x} ${y + 22}" stroke="${PART[p][1]}" stroke-width="2.5"/>`;
        s += `<text x="${x}" y="${y}" font-size="30" font-weight="700" fill="${p === 'basin' ? '#14233c' : PART[p][1]}" text-anchor="middle" dominant-baseline="central" ${p === 'basin' ? 'stroke="#e9cfa6" stroke-width="7"' : 'stroke="#0d1a30" stroke-width="7"'} paint-order="stroke" stroke-linejoin="round">${PART[p][0]}</text>`;
      }
      for (const v of [0, -4000, -8000]) s += `<text x="${L - 12}" y="${Y(v)}" font-size="28" fill="#b9c8df" text-anchor="end" dominant-baseline="central">${v ? v : '海面'}</text><path d="M${L} ${Y(v)}H${R}" stroke="#fff" stroke-opacity="${v ? .16 : .5}" stroke-width="2"/>`;
      s += `<text x="${L - 12}" y="${H - 22}" font-size="28" fill="#b9c8df" text-anchor="end" dominant-baseline="central">米</text><text x="${R}" y="${H - 22}" font-size="28" fill="#fff3dc" text-anchor="end" dominant-baseline="central" stroke="#4a382f" stroke-width="5" paint-order="stroke">长约 ${Math.round(cur.km / 100) * 100} 千米，垂直方向夸大约 ${ex} 倍</text>`;
      if (o.t !== null) { const x = X(o.t), label = z >= 0 ? `海拔 ${Math.round(z / 10) * 10} 米` : `深 ${Math.round(-z / 10) * 10} 米`; s += `<path d="M${x} 0V${H}" stroke="#ffc846" stroke-width="3"/><circle cx="${x}" cy="${Y(clamp(z, -MAX, 6000))}" r="10" fill="#ffc846" stroke="#fff" stroke-width="3"/><g transform="translate(${clamp(x, L + 120, R - 120)} ${H - 66})"><rect x="-118" y="-24" width="236" height="48" rx="10" fill="#ffc846"/><text font-size="30" font-weight="700" fill="#231a02" text-anchor="middle" dominant-baseline="central">${label}</text></g>`; }
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`;
    },
    set(p) { cur = p; o.draw(); }, get cur() { return cur; },
    go(t) { o.t = t === null ? null : clamp(t, 0, 1); o.draw(); if (o.onMove) o.onMove(o.t); ctx.stage.touch(); },
    part: (t) => { const q = cur.parts && cur.parts.part.find(([, a, b]) => t >= a && t <= b); return q && q[0]; },
  };
  let id = null; const put = (e) => { const r = el.getBoundingClientRect(); o.go(((e.clientX - r.left) / r.width * W - L) / (R - L)); };
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); if (o.onGrab) o.onGrab(); put(e); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  ctx.stage.overlay(el); return o;
}
/** 地球上的剖面线，跟图上的黄点联动 */
function cut(c, key) {
  const { stage } = ctx, at = (t) => { const [a, b] = c.cur.at(t); return [a, wrap(b)]; };
  c.set(preset(key)); const pts = () => Array.from({ length: 61 }, (_, i) => at(i / 60)), l = stage.lines([pts()], { color: '#ffffff', width: 5, ghost: 0 });
  const A = stage.label({ text: '甲', cls: 'dot left strong', color: '#ffffff', lat: 0, lon: 0 }), B = stage.label({ text: '乙', cls: 'dot strong', color: '#ffffff', lat: 0, lon: 0 }), D = stage.label({ text: '', cls: 'dot', color: '#ffc846', lat: 0, lon: 0, shown: false });
  const put = () => { const a = at(0), b = at(1); A.lat = a[0]; A.lon = a[1]; B.lat = b[0]; B.lon = b[1]; l.set([pts()]); stage.touch(); };
  c.onMove = (t) => { D.show(t !== null); if (t !== null) { const p = at(t); D.lat = p[0]; D.lon = p[1]; } };
  put(); l.grow(1.6);
  return { A, B, line: l, put, use(k) { c.set(preset(k)); c.go(null); put(); l.grow(1.4); } };
}
const DOWN = { fit: .56, offY: -19 };

/** 课本式海底地形示意图 */
function diagram() {
  const sea = 210, p = [[40, 120], [130, 128], [210, 190], [250, sea + 14], [390, sea + 46], [440, 400], [500, 600], [545, 790], [596, 622], [650, 604], [780, 606], [850, 560], [905, 460], [936, 400], [950, 424], [964, 400], [995, 460], [1050, 560], [1120, 606], [1220, 610]];
  const P = (i) => p[clamp(i, 0, p.length - 1)], d = p.map((q, i) => { // 过各点的平滑曲线
    if (!i) return `M${q[0]} ${q[1]}`; const a = P(i - 2), b = P(i - 1), c = P(i + 1), k = 1 / 6;
    return `C${b[0] + (q[0] - a[0]) * k} ${b[1] + (q[1] - a[1]) * k} ${q[0] - (c[0] - b[0]) * k} ${q[1] - (c[1] - b[1]) * k} ${q[0]} ${q[1]}`;
  }).join('');
  const brace = (x0, x1, y, t, c) => line(x0, y, x1, y, c, 5) + line(x0, y - 12, x0, y + 12, c, 4) + line(x1, y - 12, x1, y + 12, c, 4) + text((x0 + x1) / 2, y - 36, t, { size: 36, w: 700, c });
  return svg(`<rect x="40" y="${sea}" width="1180" height="650" fill="#bfe0f5"/><path d="${d}L1220 860L40 860Z" fill="#d9c09a" stroke="#6b4f3a" stroke-width="5"/>` + line(212, sea, 1220, sea, BLUE, 3)
    + text(120, 250, '大陆', { size: 38, w: 700 }) + text(1120, 250, '海洋', { size: 38, w: 700, c: BLUE })
    + brace(250, 390, 150, '大陆架', INK) + line(470, 500, 560, 400, INK) + text(572, 392, '大陆坡', { size: 36, w: 700, anchor: 'start' }) + line(545, 776, 545, 690, INK) + line(545, 690, 640, 500, INK) + text(650, 486, '海沟', { size: 36, w: 700, anchor: 'start' })
    + text(740, 660, '洋盆', { size: 36, w: 700 }) + text(1160, 660, '洋盆', { size: 36, w: 700 }) + line(950, 392, 950, 330, INK) + text(950, 305, '洋中脊', { size: 36, w: 700, c: RED }) + text(630, 888, '示意图，未按真实比例', { size: 28, c: '#56677f' }), '海底地形示意图');
}

export default {
  title: '海底地形', question: '抽干海水，看海底的高山和深沟', flat: diagram, load,
  steps: [
    {
      title: '抽干海水，\n海底有高山和深沟', text: '<p>大洋中部有连绵的海底山脉，大洋边缘还有又深又窄的海沟。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home(HOME); const s = drain(0); regionLabels({ sea: false }); let v = 0; stage.tick((dt) => { if (v > .995 && !play.playing && !stage.unfolded) stage.rig.lon -= dt * 5; });
        const play = player('level', 7, (t) => { v = t; s.level(dep_(t)); }, () => v); shell.controls(play); play.start(1);
      },
    },
    {
      title: '一点一点抽水，\n大陆架最先露出', text: '<p>最先露出的是大陆边缘的浅海，叫<b>大陆架</b>。最后剩下水的地方是<b>海沟</b>。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...HOME, lat: 12, lon: 118 }); const s = drain(0); regionLabels({ sea: false });
        const sl = slider({ label: '海面下降', min: 0, max: 1, step: .001, value: 0, format: (t) => `${Math.round(dep_(t) / 50) * 50} 米`, marks: [[q_(200), '200'], [q_(2500), '2 500'], [q_(6000), '6 000'], [1, '11 000']], onInput: (t) => { stage.tween('level', 0, () => {}); s.level(dep_(t)); } });
        const go = (v) => () => s.to(v, 2.2, (x) => sl.set(q_(x)));
        shell.controls(sl, grid(3, button('加满', go(0)), button('降 200 米', go(200)), button('抽干', go(MAX))));
      },
    },
    {
      title: '从大陆到大洋中部，\n海底高低起伏', text: '<p>从大陆到大洋中部，依次是大陆架、大陆坡、洋盆和洋中脊。有的大洋边缘还有海沟。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...LINES.atlantic.view, ...DOWN }); drain(MAX); const c = chart(), k = cut(c, 'atlantic'); c.onMove(null);
        const say = h('div.verdict', null, '按“播放”，或者在剖面图上左右拖动。'), mv = c.onMove; c.onMove = (t) => { mv(t); const p = t !== null && c.part(t); say.textContent = t === null ? '按“播放”，或者在剖面图上左右拖动。' : p ? `${PART[p][0]}：${ABOUT[p]}` : c.cur.z[Math.round(t * (c.cur.z.length - 1))] >= 0 ? '这里是陆地。' : '这里是过渡地带。'; say.style.boxShadow = p ? `inset .9rem 0 0 ${PART[p][1]}` : ''; };
        const play = player('sweep', 16, (t) => c.go(t), () => c.t || 0); c.onGrab = play.stop;
        shell.controls(say, play, segmented([['atlantic', '横穿大西洋'], ['pacific', '横穿太平洋']], 'atlantic', (v) => { play.stop(); k.use(v); stage.home({ ...LINES[v].view, ...DOWN }); }));
      },
    },
    {
      title: '海底地形分为\n五个部分', text: '<p>点一个名称，剖面图和地球上标出它的位置。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...LINES.atlantic.view, ...DOWN }); drain(MAX); const c = chart(), k = cut(c, 'atlantic'); let key = 'atlantic'; c.onMove(null);
        const at = { shelf: ['atlantic', .08], slope: ['atlantic', .138], trench: ['pacific', .241], basin: ['atlantic', .26], ridge: ['atlantic', .555] }, say = h('div.verdict', null, '点一个名称。'); let cur = null;
        const pick = (p) => {
          cur = cur === p ? null : p; for (const q in bs) bs[q].put(q === cur); c.only = cur && [cur]; say.style.boxShadow = cur ? `inset .9rem 0 0 ${PART[p][1]}` : ''; say.textContent = cur ? `${PART[p][0]}：${ABOUT[p]}` : '点一个名称。';
          const [line_, t] = cur ? at[p] : [key, null]; if (line_ !== key) { key = line_; k.use(key); stage.home({ ...LINES[key].view, ...DOWN }); } c.go(t);
        };
        const bs = {}; for (const p in at) bs[p] = toggle(PART[p][0], false, () => pick(p), { color: PART[p][1] });
        shell.controls(say, grid(2, ...Object.values(bs)));
      },
    },
    {
      title: '海洋最深的地方，\n是大洋边缘的海沟', text: '<p>海沟大多在大洋边缘。马里亚纳海沟是世界最深的海沟，最深处超过 1 万米。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ lat: 14, lon: 146, fit: 1.25 }, 2.4); const s = drain(0), n = note('蓝色是海面下降 7 000 米后仍有水的地方'); regionLabels({ cont: false }); let v = 0; n.style.visibility = 'hidden';
        stage.label({ text: '马里亚纳海沟', lat: 11.35, lon: 142.2, cls: 'dot strong', color: '#ffc846' }); stage.label({ text: '日本海沟', lat: 37, lon: 143.8, cls: 'dot strong', color: '#ffc846' });
        const full = q_(7000), set = (t) => { v = t; s.level(dep_(t * full)); n.style.visibility = t > .995 ? '' : 'hidden'; }, play = player('level', 5, set, () => v); shell.controls(play, button('加满海水', () => { play.stop(); set(0); })); play.start(1.6);
      },
    },
    {
      title: '自己画一条剖面线', text: '<p>拖动地球上的甲、乙两点，剖面图跟着变。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ lat: 8, lon: -35, ...DOWN }); drain(MAX); const c = chart({ names: false }), k = cut(c, 'atlantic'), mv = c.onMove; let a = [12, -62], b = [14, -15];
        const draw = () => { c.set(sample(a, b)); c.go(null); mv(null); k.put(); };
        const end = (L, get, set) => stage.grab({ reach: 5.5, xy: () => (L.visible ? L.xy : null), move(x, y) { const ll = stage.pick(x, y - stage.size.rem * 2.5); if (!ll) return; const o = get === 'a' ? b : a; set([clamp(ll.lat, -78, 82), o[1] + wrap(ll.lon - o[1])]); draw(); } });
        end(k.A, 'a', (v) => { a = v; }); end(k.B, 'b', (v) => { b = v; }); draw();
        const pick = (p, q, v) => () => { a = p; b = q; draw(); k.line.grow(1); stage.view(v, 1.4); };
        shell.controls(h('div.tip', null, '在剖面图上左右拖动，可以读出深度。'), grid(2, button('大西洋', pick([12, -62], [14, -15], { lat: 8, lon: -35 })), button('印度洋', pick([-20, 48], [-24, 116], { lat: -20, lon: 82 })), button('日本海沟', pick([40, 138], [36, 152], { lat: 34, lon: 145 })), button('安第斯山脉西侧', pick([-22, -80], [-22, -62], { lat: -22, lon: -72 }))));
      },
    },
  ],
};
// 滑块用平方根刻度：浅的地方拖得细
function dep_(t) { return t * t * MAX; }
function q_(d) { return Math.sqrt(d / MAX); }
