import { h, button, toggle, slider, segmented, grid, readout } from '../../../shared/shell/ui.js';
import { ctx, O, flow, windFlow, indian, globeAt, places, note, CREDIT, flatOk, onSize, facts, picks, playButton, go as fly, unfold } from '../common.js';

const CREDIT_WIND = '风：NOAA 再分析，1991—2020 年平均', SEA_C = '#a9e6ff', WIND_C = '#ffd060';
const keyRow = (c, t) => h('div', { html: `<svg viewBox="0 0 80 24"><path d="M2 12H62" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M78 12L60 3v18z" fill="${c}"/></svg>${t}` });
const keys = (...r) => ctx.stage.overlay(h('div.keys', null, r));

// ---------- 俯视一个简化的大洋 ----------
const BELTS = [[45, '西风', 1, 1], [15, '东北信风', -1, -1], [-15, '东南信风', -1, 1], [-43, '西风', 1, -1]];
let SEA = null; // 几步共用一个大洋，换条件时接着流，不从静止重来
/** warm：向高纬度流的染红，向低纬度流的染蓝 */
function ocean({ wind = 1, land = false, turn = false, warm = false, ready = 360 } = {}) {
  const { stage } = ctx; flatOk(false); stage.base({ uDim: .3 }); const S = SEA || (SEA = O.makeSea());
  Object.assign(S, { wind, land, turn }); S.clear(); S.build(); if (ready) S.step(ready);
  const cv = h('canvas'), top = h('canvas'), box = stage.overlay(h('div.scene-box', null, cv, top)), g = cv.getContext('2d'), q = top.getContext('2d'), trail = document.createElement('canvas'), t = trail.getContext('2d');
  const rnd = O.random(7), P = []; let W = 0, H = 0, k = 1, time = 0, fadeW = wind, sway = 0;
  const X = (x) => x * W, Y = (la) => (1 - S.yOf(la)) * H, born = (p) => { for (let i = 0; i < 20; i++) { p.x = rnd(); p.y = rnd(); if (!S.isLand(p.x, S.latOf(p.y * S.ny - .5))) break; } p.life = 1 + rnd() * 3; return p; };
  const still = () => { // 底图：海、陆地、纬线
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#14507f'; g.fillRect(0, 0, W, H); const px = W / 1260;
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2 * px; [60, 30, -30, -60].forEach((la) => { g.setLineDash([12 * px, 12 * px]); g.beginPath(); g.moveTo(0, Y(la)); g.lineTo(W, Y(la)); g.stroke(); }); g.setLineDash([]); g.strokeStyle = '#ff7d76'; g.lineWidth = 4 * px; g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke();
    if (S.land) { g.fillStyle = '#c8b27c'; g.strokeStyle = '#f0e0b4'; g.lineWidth = 4 * px; for (const s of [0, 1]) { const c0 = S.coast(66)[s]; g.beginPath(); g.moveTo(s * W, -9); g.lineTo(W * (s ? .49 : .51), -9); g.lineTo(W * (s ? .49 : .51), Y(66)); for (let la = 66; la >= -50; la -= 1) g.lineTo(X(S.coast(la)[s]), Y(la)); g.lineTo(s * W, Y(-50)); g.closePath(); g.fill(); g.beginPath(); g.moveTo(W / 2, Y(66)); g.lineTo(X(c0), Y(66)); for (let la = 66; la >= -50; la -= 1) g.lineTo(X(S.coast(la)[s]), Y(la)); g.lineTo(s * W, Y(-50)); g.stroke(); } g.fillStyle = '#eef4f9'; g.beginPath(); g.moveTo(0, H + 9); for (let i = 0; i <= 60; i++) g.lineTo(W * i / 60, Y(-68) + Math.sin(i * .9) * 5 * px); g.lineTo(W, H + 9); g.fill(); }
    g.font = `500 ${Math.max(15, 28 * px)}px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,24,44,.8)'; g.lineWidth = 7 * px;
    [[60, '60°N'], [30, '30°N'], [0, '赤道'], [-30, '30°S'], [-60, '60°S']].forEach(([la, s]) => { g.strokeText(s, W - 16 * px, Y(la) - 20 * px); g.fillStyle = '#fff'; g.fillText(s, W - 16 * px, Y(la) - 20 * px); });
    if (S.land) { g.save(); g.fillStyle = '#4a3c17'; g.textAlign = 'center'; g.font = g.font.replace('500', '700'); g.fillText('陆地', X(.062), Y(0) + 40 * px); g.fillText('陆地', X(.938), Y(0) + 40 * px); g.restore(); }
  };
  const size = () => { const r = box.getBoundingClientRect(), d = Math.min(1.5, window.devicePixelRatio || 1); if (!r.width) return; W = Math.round(r.width * d); H = Math.round(r.height * d); k = W / 1260; for (const c of [cv, top, trail]) { c.width = W; c.height = H; } still(); };
  const arrow = (c, x, y, dx, dy, w) => { const L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, hd = w * 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx - ux * hd, y + dy - uy * hd); c.lineWidth = w; c.stroke(); c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx - ux * hd - uy * hd * .62, y + dy - uy * hd + ux * hd * .62); c.lineTo(x + dx - ux * hd + uy * hd * .62, y + dy - uy * hd - ux * hd * .62); c.fill(); };
  for (let i = 0; i < 1100; i++) P.push(born({})); size(); onSize(box, size);
  const o = { S, warm, box, set(v) { Object.assign(S, v); if ('land' in v || 'turn' in v) { S.build(); still(); t.clearRect(0, 0, W, H); } return o; } };
  stage.tick((dt0) => {
    if (!W) return; const dt = Math.min(.05, dt0); time += dt; S.step(3); fadeW += (S.wind - fadeW) * Math.min(1, dt * 4); sway = (sway + dt * .35 * Math.max(.15, S.wind)) % 1;
    t.globalCompositeOperation = 'destination-out'; t.fillStyle = `rgba(0,0,0,${Math.min(.5, dt * 3.4)})`; t.fillRect(0, 0, W, H); t.globalCompositeOperation = 'source-over'; t.lineCap = 'round'; t.lineWidth = 3.4 * k; const seg = [[], [], []];
    for (const p of P) {
      const v = S.at(p.x, p.y); p.life -= dt; if (!v || p.life < 0) { born(p); continue; }
      const sp = Math.hypot(v[0], v[1]), x1 = p.x + v[0] * 75 * dt / S.nx, y1 = p.y + v[1] * 75 * dt / S.ny; if (sp > .004 && x1 > 0 && x1 < 1 && y1 > 0 && y1 < 1) { const la = S.latOf(p.y * S.ny - .5), pole = v[1] * Math.sign(la) / sp; seg[o.warm && Math.abs(la) > 6 ? (pole > .4 ? 1 : pole < -.4 ? 2 : 0) : 0].push(p.x, p.y, x1, y1); } p.x = x1 < 0 ? x1 + 1 : x1 > 1 ? x1 - 1 : x1; p.y = y1;
    }
    seg.forEach((l, i) => { if (!l.length) return; t.lineWidth = (i ? 4.8 : 3.4) * k; t.strokeStyle = ['#c9f0ff', '#ff8170', '#5fb4ff'][i]; t.beginPath(); for (let j = 0; j < l.length; j += 4) { t.moveTo(l[j] * W, (1 - l[j + 1]) * H); t.lineTo(l[j + 2] * W, (1 - l[j + 3]) * H); } t.stroke(); });
    q.clearRect(0, 0, W, H); q.drawImage(trail, 0, 0);
    if (fadeW > .02) { // 盛行风：黄色箭头，随风力变长
      q.fillStyle = q.strokeStyle = WIND_C; q.lineCap = 'butt'; for (const [la, name, e, n] of BELTS) { const L = 96 * k * Math.min(1.5, .35 + .65 * fadeW), a = name === '西风' ? 18 : 35, dx = e * L * Math.cos(a * O.D2R), dy = -n * L * Math.sin(a * O.D2R); for (const c of [.27, .5, .73]) { const sh = (sway - .5) * 70 * k; q.globalAlpha = Math.min(1, fadeW * 1.6) * Math.sin(Math.PI * sway) * .95; arrow(q, c * W - dx / 2 + dx / L * sh, Y(la) - dy / 2 + dy / L * sh, dx, dy, 9 * k); } q.globalAlpha = Math.min(1, fadeW * 1.6); q.font = `700 ${Math.max(15, 30 * k)}px ${getComputedStyle(document.body).fontFamily}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.strokeStyle = 'rgba(8,24,44,.9)'; q.lineWidth = 8 * k; q.lineJoin = 'round'; const tx = .385 * W; q.strokeText(name, tx, Y(la)); q.fillText(name, tx, Y(la)); q.strokeStyle = WIND_C; } q.globalAlpha = 1;
    }
  });
  stage.overlay(h('div.stage-note.boxed.in-box', null, '示意图，未按真实比例')); return o;
}

export default {
  title: '洋流为什么这样流', card: '洋流为什么<br>这样流', question: '风、陆地和地转偏向力，一步步造出大洋环流', flat: true, onFlat: unfold,
  steps: [
    {
      title: '盛行风推动\n表层的海水', text: '<p>低纬度的信风向西吹，中纬度的西风向东吹，长年不停。表层海水被风推着，也是低纬度向西，中纬度向东。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 4, lon: -150 }); places(['太平洋']); stage.line({ lat: 0 }, { color: '#ff5f57', width: 3 }); note(`${CREDIT}<br>${CREDIT_WIND}`); keys(keyRow(WIND_C, '盛行风'), keyRow(SEA_C, '表层海水')); const s = flow({ count: 3600 }), w = windFlow({ year: true });
        const L = [[14, '东北信风', -150], [-15, '东南信风', -150], [44, '西风', -150], [-40, '西风', -172]].map(([lat, text, lon]) => stage.label({ text, lat, lon, cls: 'strong', color: WIND_C, place: true }));
        shell.controls(segmented([['w', '只看风'], ['s', '只看海水'], ['b', '叠在一起']], 'b', (v) => { w.show(v !== 's'); s.show(v !== 'w'); L.forEach((l) => l.show(v !== 's')); }), picks([['太平洋', () => fly({ lat: 4, lon: -150 })], ['大西洋', () => fly({ lat: 10, lon: -38 })], ['南印度洋', () => fly({ lat: -22, lon: 78 })], ['南极大陆外围', () => fly({ lat: -62, lon: 20 })]]), h('p.tip', null, '大洋中部，海水大体随风走；靠近大陆的地方，海水沿着海岸拐弯。'));
      },
    },
    {
      title: '只有风：\n海水绕着地球转', text: '<p>先假设地球上没有陆地，只让盛行风吹。信风带的海水向西流，西风带的海水向东流，连不成大洋环流。</p>',
      enter() { const { stage, shell } = ctx, D = ocean({ wind: 0, ready: 0 }), put = (v) => { D.set({ wind: v ? 1 : 0 }); t.put(v); t.set(v ? '风：开' : '风：关'); }, t = toggle('风：关', false, put); stage.tween(null, .9, () => {}, { done: () => put(true) }); shell.controls(t, h('p.tip', null, '关掉风，海水慢慢停下；再打开，海水又被推动。')); },
    },
    {
      title: '加上陆地：\n海水沿岸转弯', text: '<p>海水流到岸边，被陆地挡住，沿海岸向南北两侧分开，再汇入另一个纬度的海流，连成一圈一圈的<b>环流</b>。</p>',
      enter() { const { stage, shell } = ctx, D = ocean({ land: false }), put = (v) => { D.set({ land: v }); t.put(v); t.set(v ? '陆地：有' : '陆地：没有'); }, t = toggle('陆地：没有', false, put); stage.tween(null, 2, () => {}, { done: () => put(true) }); shell.controls(t, h('p.tip', null, '最南边没有陆地阻挡，海水仍然绕着地球转，这就是西风漂流。')); },
    },
    {
      title: '加上地转偏向力：\n海流发生偏转', text: '<p>海水流动时，北半球向右偏，南半球向左偏。洋流的方向受盛行风、陆地形状和地转偏向力的共同影响。</p><p><span class="w">红色</span>向高纬度流，是暖流；<span class="c">蓝色</span>向低纬度流，是寒流。</p>',
      enter() { const { stage, shell } = ctx, D = ocean({ land: true, turn: false, warm: true }), put = (v) => { D.set({ turn: v }); t.put(v); t.set(v ? '地转偏向力：开' : '地转偏向力：关'); tip.textContent = v ? '拓展，课本不作要求：大洋西岸的海流又窄又急，例如墨西哥湾暖流和日本暖流。图上西岸的线更密、更长。' : '没有偏向力时，环流左右对称。'; }, tip = h('p.tip'), t = toggle('', false, put); put(false); stage.tween(null, 3, () => {}, { done: () => put(true) }); shell.controls(tip, t); },
    },
    {
      title: '风停了，\n表层洋流也会停', text: '<p>拖动滑块改变风力，也可以去掉陆地或地转偏向力，看海水怎样变。</p>',
      enter() {
        const { stage, shell } = ctx, D = ocean({ land: true, turn: true, warm: true, ready: 1100 }), base = D.S.speed(), r = readout('海水的平均流速', '100%'); let acc = 0;
        stage.tick((dt) => { acc += dt; if (acc > .25) { acc = 0; r.set(`${Math.round(D.S.speed() / base * 100)}%`); } });
        const s = slider({ label: '盛行风的风力', min: 0, max: 150, step: 10, value: 100, ticks: [0, 100], format: (v) => (v ? `${v}%` : '没有风'), ends: ['没有风', '加强'], onInput: (v) => { D.set({ wind: v / 100 }); } });
        const l = toggle('陆地', true, (v) => D.set({ land: v })), t = toggle('地转偏向力', true, (v) => D.set({ turn: v }));
        shell.controls(r, s, grid(2, l, t), h('p.tip', null, '盛行风是表层洋流的主要动力。海洋深处的海水，还会因为密度不同而流动。'));
      },
    },
    {
      title: '北印度洋：\n风向变，洋流也变', text: '<p>冬季刮东北季风，海水向西流；夏季刮西南季风，海水向东流。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 7, lon: 72, fit: 1.35, lon0: 75 }); places(['印度洋', '太平洋', '大洋洲', '欧洲']); stage.label({ text: '北印度洋', lat: 15.5, lon: 64, cls: 'sea', place: true }); note(`${CREDIT}（逐月）<br>${CREDIT_WIND}`); keys(keyRow(WIND_C, '盛行风'), keyRow(SEA_C, '表层海水')); const B = { lat: 8, lon: 72, dlat: 20, dlon: 35 };
        const s = flow({ field: (a, b, m) => indian().at(a, b, m), month: 0, count: 1700, box: B, share: 1, width: 6 }), w = windFlow({ month: 0, count: 700, box: B, share: 1 }), tag = stage.overlay(h('div.big-tag', null, '1 月')), f = facts(); let m = 0, on = true, acc = -1.5;
        const put = (k) => { m = k; s.set(m); w.set(m); tag.firstChild.textContent = `${m + 1} 月`; sl.set(m + 1); const nw = m > 10 || m < 3, sw = m > 4 && m < 9; f.set(['盛行风', nw ? '东北季风' : sw ? '西南季风' : '两种季风正在交替'], ['北部的海水', nw ? '向西流' : sw ? '向东流' : '正在换方向']); };
        const p = playButton(true, (v) => { on = v; acc = 0; }), sl = slider({ label: '月份', min: 1, max: 12, step: 1, value: 1, format: (v) => `${v} 月`, ends: ['1 月', '12 月'], onInput: (v) => { on = false; p.put(false); if (v - 1 !== m) put(v - 1); } }), jump = (k) => () => { on = false; p.put(false); put(k); };
        stage.tick((dt) => { if (!on) return; acc += dt; if (acc > 1.8) { acc = 0; put((m + 1) % 12); } });
        shell.controls(f, sl, grid(2, button('1 月', jump(0)), button('7 月', jump(6))), p); put(0);
      },
    },
  ],
};
