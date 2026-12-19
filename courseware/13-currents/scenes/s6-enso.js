import { h, button, toggle, slider, grid } from '../../../shared/shell/ui.js';
import { ctx, O, globeAt, places, note, facts, picks, playButton, board, write, pointer, stops, ramp, T_STOPS, paint, layer, legend, go, unfold, round, bytes, once } from '../common.js';
import { STATE, NINO34, SEC_LON, SEC_LEV } from '../assets/data.js';
import secBin from '../assets/section.bin';
import anoBin from '../assets/anomaly.bin';
import rainBin from '../assets/rain.bin';

// ---------- 赤道太平洋剖面 ----------
export const mixState = (s) => { const a = STATE.normal, b = s < 0 ? STATE.nino : STATE.nina, k = Math.abs(s), o = {}; for (const i in a) o[i] = a[i] + (b[i] - a[i]) * k; return o; }; // s：−1 厄尔尼诺，0 常年，+1 拉尼娜
const XL = 96, XR = 1178, SY = 440, PX = 1.16, NX = SEC_LON.length, NZ = 92, DZ = 4; // 纵向 1 米 = 1.16 单位，共 366 米
const xOf = (lon) => XL + (lon - SEC_LON[0]) / (SEC_LON[NX - 1] - SEC_LON[0]) * (XR - XL);
/** 三幅水温剖面（1997 年 12 月、常年 12 月、2010 年 12 月）之间插值。返回 NX × NZ 的水温，陆地是 NaN */
const section = /* @__PURE__ */ once(() => { const b = bytes(secBin), N = SEC_LEV.length, at = (k, l, i) => { const q = b[(k * N + l) * NX + i]; return q ? q * .125 : NaN; };
  const F = [0, 1, 2].map((k) => { const a = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) { const z = j * DZ; let l = 0; while (l < N - 2 && SEC_LEV[l + 1] < z) l++; const f = Math.max(0, Math.min(1, (z - SEC_LEV[l]) / (SEC_LEV[l + 1] - SEC_LEV[l]))); for (let i = 0; i < NX; i++) { const p = at(k, l, i), q = at(k, l + 1, i); a[j * NX + i] = p === p && q === q ? p + (q - p) * f : NaN; } } return a; });
  const out = new Float32Array(NX * NZ); return (s) => { const a = F[1], b = F[s < 0 ? 0 : 2], k = Math.abs(s); for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; }; });

function pacific(start = 0) {
  const { stage } = ctx, S = { aim: start, air: true, line: true, onState: null }, img = document.createElement('canvas'), ig = img.getContext('2d'); img.width = NX; img.height = NZ; const im = ig.createImageData(NX, NZ); let s = start, last = 9, t = 0, d20 = [], T = null;
  const rnd = O.random(4), drops = Array.from({ length: 70 }, () => ({ x: rnd(), p: rnd() })), FI = Array.from({ length: 12 }, () => ({ x: rnd(), y: rnd(), a: rnd() * 6 })), W = Array.from({ length: 70 }, () => ({ x: XL + rnd() * (XR - XL), y: rnd() }));
  const redraw = () => { T = section()(s).slice(); d20 = [];
    for (let j = 0; j < NZ; j++) { const r = j * NX; for (let i = 1; i < NX; i++) if (T[r + i] !== T[r + i]) T[r + i] = T[r + i - 1]; for (let i = NX - 2; i >= 0; i--) if (T[r + i] !== T[r + i]) T[r + i] = T[r + i + 1]; if (j) for (let i = 0; i < NX; i++) if (T[r + i] !== T[r + i]) T[r + i] = T[r - NX + i]; } // 海底和岸边的空格用旁边的水温补上，再由陆地盖住
    for (let i = 0; i < NX; i++) { let d = null; for (let j = 0; j < NZ; j++) { const v = T[j * NX + i], p = (j * NX + i) * 4; if (v !== v) { im.data[p + 3] = 0; continue; } const c = ramp(T_STOPS, v); im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 255; if (d === null && j && T[(j - 1) * NX + i] >= 20 && v < 20) d = j - 1 + (T[(j - 1) * NX + i] - 20) / (T[(j - 1) * NX + i] - v); } d20.push(d); } ig.putImageData(im, 0, 0); last = s; };
  const cloud = (g, x, y, k, a) => { g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); for (const [p, q, r] of [[-70, 8, 34], [-30, -14, 46], [24, -22, 54], [72, 4, 38], [0, 14, 44]]) { g.moveTo(x + (p + r) * k, y + q * k); g.arc(x + p * k, y + q * k, r * k, 0, 7); } g.fill(); g.globalAlpha = 1; };
  const rain = (g, x, w, y0, y1, k) => { g.strokeStyle = '#2f6fb0'; g.lineWidth = 5; drops.forEach((d, i) => { if (i > k * 70) return; const y = y0 + d.p * (y1 - y0), q = x + (d.x - .5) * w; g.beginPath(); g.moveTo(q, y); g.lineTo(q - 5, y + 20); g.stroke(); }); };
  board((g, dt, v) => {
    t += dt; const d = S.aim - s; s = Math.abs(d) < .003 ? S.aim : s + d * Math.min(1, dt * 1.6); if (Math.abs(s - last) > .012 || (s === S.aim && last !== s)) redraw(); if (S.onState) S.onState(s); drops.forEach((q) => { q.p = (q.p + dt * 1.5) % 1; });
    const st = mixState(s), tilt = 11 * st.trade, yS = (x) => SY + tilt * ((x - XL) / (XR - XL) - .5); let q = g.createLinearGradient(0, v.y0, 0, SY); q.addColorStop(0, '#6fa7d6'); q.addColorStop(1, '#dcebf4'); g.fillStyle = q; g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    // 海水：按真实水温上色，海面西高东低（夸大）
    g.save(); g.beginPath(); g.moveTo(XL - 40, yS(XL - 40)); g.lineTo(XR + 30, yS(XR + 30)); g.lineTo(XR + 30, 912); g.lineTo(XL - 40, 912); g.clip(); g.fillStyle = '#4f86c6'; g.fillRect(XL - 40, SY - 60, XR - XL + 80, 560); g.transform(1, tilt / (XR - XL), 0, 1, 0, -tilt / (XR - XL) * (XL + XR) / 2); g.imageSmoothingEnabled = true; g.drawImage(img, XL, SY, XR - XL, NZ * DZ * PX); g.drawImage(img, 1, 0, 1, NZ, XL - 40, SY, 42, NZ * DZ * PX); g.drawImage(img, NX - 4, 0, 1, NZ, XR - 12, SY, 60, NZ * DZ * PX); g.drawImage(img, 0, NZ - 1, NX, 1, XL - 40, SY + NZ * DZ * PX - 2, XR - XL + 80, 140);
    if (S.line) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([18, 12]); g.beginPath(); let pen = false; for (let i = 2; i < NX - 6; i++) { if (d20[i] === null || i < 14) { pen = false; continue; } const x = XL + (i + .5) / NX * (XR - XL), y = SY + d20[i] * DZ * PX; if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; } g.stroke(); g.setLineDash([]); } g.restore();
    // 表层海水跟着信风走
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; for (const p of W) { const sp = 22 * st.trade; p.x -= sp * dt; if (p.x < XL + 10) p.x = XR - 20; const y = yS(p.x) + 10 + p.y * 34; g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x + 6 + sp * .28, y); g.stroke(); }
    if (st.trade > 2) { const k = Math.min(1.4, st.trade / 4); for (const x of [990, 1080]) pointer(g, x, 690, 0, -120 * k, 12 + 5 * k, 'rgba(190,226,255,.95)'); }
    // 两岸
    const land = (p) => { g.fillStyle = '#b98f55'; g.strokeStyle = '#6fa35c'; g.lineWidth = 12; g.beginPath(); p(); g.fill(); }, yL = yS(XL), yR = yS(XR);
    land(() => { g.moveTo(v.x0 - 9, yL - 62); g.bezierCurveTo(20, yL - 70, 60, yL - 30, XL + 4, yL + 6); g.bezierCurveTo(XL + 18, 620, XL + 10, 800, XL + 30, 930); g.lineTo(v.x0 - 9, 930); }); land(() => { g.moveTo(v.x1 + 9, yR - 190); g.bezierCurveTo(1236, yR - 180, 1214, yR - 40, XR - 6, yR + 6); g.bezierCurveTo(XR - 22, 620, XR - 14, 800, XR - 34, 930); g.lineTo(v.x1 + 9, 930); });
    FI.forEach((f, i) => { const a = Math.max(0, Math.min(1, st.trade * 3 - i)); if (a < .05) return; const x = 900 + f.x * 220 + Math.sin(t * .6 + f.a) * 30, y = yS(x) + 44 + f.y * 70, e = Math.cos(t * .6 + f.a) > 0 ? 1 : -1; g.globalAlpha = a; g.save(); g.translate(x, y); g.scale(e * .72, .72); g.fillStyle = '#f3f8fc'; g.beginPath(); g.ellipse(0, 0, 26, 11, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-20, 0); g.lineTo(-40, -13); g.lineTo(-40, 13); g.fill(); g.restore(); g.globalAlpha = 1; });
    // 大气：暖水上空上升、多雨；冷水上空下沉、少雨
    const cx = s < 0 ? 250 + 520 * -s : 250 - 30 * s, e = Math.max(0, -s), puff = Math.sin(t * 1.2) * 4; n = Math.max(0, s), ink = { size: 28, c: '#24405c', w: 700 }, red = { size: 28, c: '#8e3a1d', w: 700 };
    if (S.air) { // 环流始终是同一个方向：暖水上空上升 → 高空向东 → 东侧下沉 → 信风向西。厄尔尼诺时上升区东移、箭头变细，拉尼娜时箭头变粗
      const c = '#3a5f86', bw = 12 - 6 * e + 5 * n; for (const p of [-46, 46]) pointer(g, cx + p, yS(cx) - 24, 0, -120 - puff, 13 + 3 * n, '#d2603c');
      g.globalAlpha = .95; pointer(g, cx + 110, 88, Math.max(60, 1040 - cx - 120), 0, bw, c); pointer(g, 1096, 110, 0, 150 - 60 * e, bw, c); g.globalAlpha = 1; write(g, '气流上升', cx, 36, red);
      if (e > .5) { g.globalAlpha = Math.min(1, (e - .5) * 4); write(g, '下沉减弱', 1170, 146, ink); pointer(g, 176, yS(176) - 42, 0, -78 - puff, 6, '#d2603c'); write(g, '上升气流减弱，', 138, 222, { ...red, align: 'left' }); write(g, '降水减少', 138, 260, { ...red, align: 'left' }); write(g, '信风减弱，沃克环流减弱，上升气流区东移', 336, 96, { size: 30, c: '#24405c', w: 700, halo: 'rgba(214,229,241,.9)' }); g.globalAlpha = 1; }
      else { write(g, '下沉', 1166, 190, ink); write(g, `沃克环流${s > .5 ? '加强' : ''}`, (cx + 1096) / 2, 252, { size: 36, c: '#24405c', w: 700, halo: 'rgba(214,229,241,.9)' }); }
    }
    cloud(g, cx, 178, 1.15, 1); rain(g, cx, 190, 222, yS(cx) - 8, .9); const wet = st.indo / 219, pe = (st.peru - 95) / 193; cloud(g, 66, 236, .62, Math.max(.55, Math.min(1, (wet - .5) * 3))); rain(g, 60, 90, 262, yL - 50, Math.max(.09, (wet - .5) * .9)); if (pe > .15) { cloud(g, 1186, 176 + 60, .62, Math.min(1, pe * 1.5)); rain(g, 1182, 100, 262, yR - 90, pe * .5); }
    // 信风
    for (let i = 0; i < 3; i++) { const p = (t * (.05 + .04 * st.trade) + i / 3) % 1, L = 30 + 26 * st.trade, x = 1060 - p * 640; g.globalAlpha = Math.sin(Math.PI * p); pointer(g, x, yS(x) - 44, -L, 0, 8 + st.trade * 1.6, '#b97a00'); } g.globalAlpha = 1; write(g, `信风${s < -.3 ? '减弱' : s > .3 ? '加强' : ''}`, 700 - 250 * e, yS(700) - 92, { size: 34, c: '#7a4f00', w: 700, halo: 'rgba(225,236,245,.9)' });
    const hl = 'rgba(16,30,60,.75)'; write(g, '印度尼西亚', 8, yL + 60, { size: 28, c: '#3d2a0e', w: 700, align: 'left', halo: 'rgba(240,222,186,.9)' }); write(g, '南美洲', 1250, yR + 60, { size: 28, c: '#3d2a0e', w: 700, align: 'right', halo: 'rgba(240,222,186,.9)' }); write(g, '暖水', 300 + 260 * Math.max(0, -s), 520, { size: 44, halo: hl }); write(g, '冷水', 640, 770, { size: 44, halo: hl }); if (st.trade > 2) write(g, '上升流', 930, 720, { size: 32, halo: hl }); if (S.line && d20[60]) write(g, '温跃层：上暖下冷的分界', 430, SY + d20[44] * DZ * PX + 62, { size: 28, halo: hl });
    g.fillStyle = 'rgba(11,21,41,.86)'; // 深度
    for (const z of [100, 200, 300]) { const y = SY + z * PX; write(g, `${z} 米`, XL + 34, y - tilt * .4, { size: 28, halo: hl, align: 'left' }); }
  });
  note('水温：NOAA GODAS。示意图，未按真实比例', 'in-box'); return S;
}
/** 左栏：读数和信风滑块 */
function panel(D, s0, auto) {
  const { stage, shell } = ctx, f = facts(), r5 = (v) => Math.round(v / 5) * 5; let key = '', hold = auto === undefined;
  D.onState = (s) => { const m = mixState(s), k = [m.trade, m.west, m.east].map((v) => v.toFixed(1)).join() + r5(m.indo) + r5(m.peru); if (k === key) return; key = k; f.set(['海面水温', `西侧 ${m.west.toFixed(1)} ℃，东侧 ${m.east.toFixed(1)} ℃`], ['月降水量', `印度尼西亚 ${r5(m.indo)} 毫米<br>秘鲁北部和厄瓜多尔沿岸 ${r5(m.peru)} 毫米`]); };
  const set = (v) => { hold = true; sl.set(v); D.aim = v / 100; mark(); }, sl = slider({ label: '信风（赤道太平洋中部）', min: -100, max: 100, step: 5, value: s0 * 100, ticks: [0], format: (v) => `${mixState(v / 100).trade.toFixed(1)} 米／秒`, onInput: (v) => { hold = true; D.aim = v / 100; mark(); } });
  const B = [['厄尔尼诺', -100], ['常年', 0], ['拉尼娜', 100]].map(([t, v]) => [button(t, () => set(v)), v]), mark = () => B.forEach(([b, v]) => b.classList.toggle('on', sl.value === v)); mark();
  if (auto !== undefined) stage.tween(null, 2.4, () => {}, { done: () => { if (!hold) set(auto); } }); shell.controls(f, sl, grid(3, ...B.map((b) => b[0])));
}

// ---------- 地球上的图层 ----------
const R_STOPS = stops([[-300, '#7a4a12'], [-120, '#a8691f'], [-40, '#d6a656'], [-12, '#efe6d0'], [0, '#f3f4ee'], [12, '#dcefe4'], [40, '#6cc29c'], [120, '#1f8f6c'], [300, '#0f6b5a']]);
const rainData = /* @__PURE__ */ once(() => { const b = bytes(rainBin), s = new Int8Array(b.buffer, b.byteOffset, b.length); return Float32Array.from(s, (q) => Math.sign(q) * (q / 127) ** 2 * 500); });
const rainCanvas = (k) => paint(document.createElement('canvas'), (i, j) => { // 2.5° 网格放大画，边缘平滑
  const d = rainData(), y = Math.max(0, Math.min(70.999, (i + .5) / 4 - .5)), x = (j + .5) / 4 - .5 + 144, a = Math.floor(y), c = Math.floor(x), p = y - a, q = x - c, g = (m, n) => d[(k * 72 + m) * 144 + n % 144], v = (g(a, c) * (1 - q) + g(a, c + 1) * q) * (1 - p) + (g(a + 1, c) * (1 - q) + g(a + 1, c + 1) * q) * p; const z = ramp(R_STOPS, v); return [z[0], z[1], z[2], Math.min(240, 110 + Math.abs(v) * 2.6)];
}, 576, 288);
const anomaly = /* @__PURE__ */ once(() => { const b = bytes(anoBin); return new Int8Array(b.buffer, b.byteOffset, b.length); });
const A_STOPS = stops([[-4, '#16469c'], [-2, '#3f86d8'], [-.6, '#b5d3ef'], [0, '#f3f4f2'], [.6, '#f8cfae'], [2, '#ee7d4c'], [4, '#a5121f']]);
const ym = (k) => `${NINO34[k][0] / 100 | 0} 年 ${NINO34[k][0] % 100} 月`, K0 = NINO34.findIndex((q) => q[0] === 199701);

function timeline(onPick) {
  const W = 1250, H = 250, X0 = 110, X1 = 1226, Y = (v) => 128 - v * 33, X = (k) => X0 + (k - K0) / 23 * (X1 - X0), D = NINO34.slice(K0, K0 + 24), line = (sel) => D.map(([, v], i) => `${i ? 'L' : 'M'}${X(i + K0).toFixed(1)} ${Y(v).toFixed(1)}`).join('') + sel;
  const area = (up) => `M${X(K0)} ${Y(0)}` + D.map(([, v], i) => `L${X(i + K0).toFixed(1)} ${Y(up ? Math.max(0, v) : Math.min(0, v)).toFixed(1)}`).join('') + `L${X(K0 + 23)} ${Y(0)}Z`, tx = (x, y, t, o = '') => `<text x="${x}" y="${y}" font-size="28" fill="#1c2b40" dominant-baseline="central" ${o}>${t}</text>`;
  const el = ctx.stage.overlay(h('div.timeline', { html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${area(true)}" fill="#f2a58c"/><path d="${area(false)}" fill="#9cc6ee"/>${[-2, 0, 2].map((v) => `<line x1="${X0}" x2="${X1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#8595a8" stroke-width="${v ? 1.5 : 3}"/>${tx(X0 - 14, Y(v), `${v > 0 ? '+' : ''}${round(v)} ℃`, 'text-anchor="end"')}`).join('')}<path d="${line('')}" fill="none" stroke="#1c2b40" stroke-width="5" stroke-linejoin="round"/>${[0, 6, 12, 18].map((i) => `<line x1="${X(K0 + i)}" x2="${X(K0 + i)}" y1="206" y2="216" stroke="#1c2b40" stroke-width="3"/>${tx(X(K0 + i), 232, `${1997 + (i / 12 | 0)} 年 ${i % 12 + 1} 月`, `text-anchor="${i ? 'middle' : 'start'}"`)}`).join('')}${tx(X1, 26, '赤道太平洋中、东部水温', 'text-anchor="end"')}<g class="now"><line y1="10" y2="206" stroke="#e0a100" stroke-width="5"/><circle r="13" fill="#ffc846" stroke="#1c2b40" stroke-width="4"/></g></svg>` })), now = el.querySelector('.now'), dot = now.querySelector('circle'); let id = null;
  const at = (e) => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W; onPick(Math.max(0, Math.min(23, (x - X0) / (X1 - X0) * 23))); };
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); at(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); }); const up = (e) => { if (e.pointerId === id) id = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  return { set(m) { const i = Math.min(22, Math.floor(m)), f = m - i, v = D[i][1] * (1 - f) + D[i + 1][1] * f; now.setAttribute('transform', `translate(${X(K0 + m)} 0)`); dot.setAttribute('cy', Y(v)); return v; } };
}

export default {
  title: '厄尔尼诺和拉尼娜', card: '厄尔尼诺<br>和拉尼娜', question: '信风一弱，赤道太平洋东部变暖，许多地方的天气跟着变', flat: true, onFlat: unfold,
  steps: [
    {
      title: '常年：太平洋赤道上\n西边暖，东边冷', text: '<p>沿赤道把太平洋切开看。信风把表层暖水吹向西边，堆在印度尼西亚一侧；东边深处的冷水升上来补充。</p>',
      enter() { const D = pacific(0), { shell } = ctx, m = STATE.normal; shell.controls(facts(['海面水温', `西侧 ${m.west.toFixed(1)} ℃，东侧 ${m.east.toFixed(1)} ℃`], ['暖水上空', '气流上升，多雨'], ['冷水上空', '气流下沉，少雨']), grid(2, toggle('气流', true, (v) => { D.air = v; }), toggle('温跃层', true, (v) => { D.line = v; }))); },
    },
    {
      title: '厄尔尼诺：信风减弱，\n暖水东移', text: '<p>信风推不动暖水，暖水向东铺开，上升流减弱，太平洋中、东部的海面异常变暖。</p>',
      enter() { panel(pacific(0), 0, -100); },
    },
    {
      title: '拉尼娜：信风加强，\n东边更冷', text: '<p>信风把更多暖水吹向西边，东边的上升流增强，太平洋中、东部的海面异常变冷。</p>',
      enter() { panel(pacific(0), 0, 100); },
    },
    {
      title: '海水一变，\n许多地方的雨也变了', text: '<p>颜色是 12 月到次年 2 月的降水和常年相比：绿色多雨，棕色少雨。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 0, lon: -160, fit: .98 }, { uDim: .7 }); shell.setFlat(true); // 太平洋两岸要同时看到，进来就是平面图
        stage.line({ lat: 0 }, { color: '#ffffff', width: 3, opacity: .6 }); const L = [layer(rainCanvas(0), 0), layer(rainCanvas(1), 0)], f = facts(), G = [[['印度尼西亚：少雨，干旱', -4, 122, 1], ['太平洋中部：多雨', 4, -158, 0], ['秘鲁沿岸：多雨，洪涝', -8, -84, 0]], [['印度尼西亚：多雨', -2, 122, 0], ['澳大利亚东部：多雨', -27, 148, 0], ['太平洋中部：少雨', 3, -166, 1]]].map((l, k) => l.map(([text, lat, lon, dry]) => stage.label({ text, lat, lon, cls: 'tag', color: dry ? '#8a5a1c' : '#12705c', textColor: '#ffffff', shown: false, edge: .12 })));
        legend('降水量和常年相比（毫米／月）', R_STOPS, -300, 300, ['−300', '一样', '+300']); note('降水：NOAA GPCP，和 1991—2020 年平均相比');
        const put = (k) => { L.forEach((l, i) => l.fade(i === k ? .95 : 0, .8)); G.forEach((l, i) => l.forEach((x) => x.show(i === k))); f.set(['这一次', k ? '2010—2011 年的拉尼娜' : '1997—1998 年的厄尔尼诺'], ['太平洋两岸', k ? '西岸多雨；东岸的秘鲁沿岸和常年接近' : '西岸干旱，东岸多雨']); };
        shell.controls(f, picks([['厄尔尼诺', () => put(0)], ['拉尼娜', () => put(1)]]), picks([['西侧', () => go({ lat: -8, lon: 135, fit: 1.25 })], ['两岸', () => go({ lat: 0, lon: -160, fit: .98 })], ['东侧', () => go({ lat: -5, lon: -100, fit: 1.25 })]], { cols: 3, first: 1 }), h('p.tip', null, '这是两次真实事件。每一次的强弱不同，各地受到的影响也不完全一样。'));
        return () => shell.setFlat(false);
      },
    },
    {
      title: '1997—1998 年的\n厄尔尼诺全过程', text: '<p>红色表示海面比常年暖，蓝色表示比常年冷。1997 年底最暖，1998 年下半年转成拉尼娜。</p>',
      enter() {
        const { stage, shell } = ctx; globeAt({ lat: 0, lon: -140, fit: .86, offY: -12 }, { uDim: .7 }); places(['太平洋', '北冰洋', '南极洲']); stage.line({ lat: 0 }, { color: '#ffffff', width: 3, opacity: .6 }); legend('海面水温和常年相比', A_STOPS, -4, 4, ['−4 ℃', '一样', '+4 ℃']); const cv = document.createElement('canvas'), N = 43200; let m = 0, on = true, last = -1;
        const draw = () => { const A = anomaly(), i = Math.min(22, Math.floor(m)), k = m - i; paint(cv, (r, c) => { if (r < 30 || r >= 150) return null; const p = (r - 30) * 360 + c, a = A[i * N + p], b = A[(i + 1) * N + p]; return a === -128 || b === -128 ? null : ramp(A_STOPS, (a + (b - a) * k) * .05); }, 360, 180); last = m; }; draw(); const L = layer(cv, .9), f = facts(), tag = stage.overlay(h('div.big-tag'));
        const show = () => { const v = T.set(m), k = K0 + Math.round(m); if (Math.abs(m - last) > .12 || last < 0) { draw(); L.update(); } tag.textContent = ym(k); f.set(['赤道太平洋中、东部', `比常年${v >= 0 ? '高' : '低'} ${Math.abs(v).toFixed(1)} ℃`], ['水温表现为', v >= .5 ? '<i class="w">厄尔尼诺状态</i>' : v <= -.5 ? '<i class="c">拉尼娜状态</i>' : '接近常年']); };
        const T = timeline((x) => { on = false; p.put(false); m = x; show(); }), p = playButton(true, (v) => { if (v && m >= 23) m = 0; on = v; }); const jump = (x) => () => { on = false; p.put(false); m = x; show(); };
        stage.tick((dt) => { if (!on) return; m = Math.min(23, m + dt * 1.1); show(); if (m >= 23) { on = false; p.put(false); } });
        shell.controls(f, p, grid(2, button('最暖的时候', jump(11)), button('变冷以后', jump(23))), h('p.tip', null, '厄尔尼诺和拉尼娜每隔 2 到 7 年出现一次。海面水温：NOAA OISST。')); show();
      },
    },
  ],
};
