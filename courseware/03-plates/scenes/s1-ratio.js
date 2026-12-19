import { h, button, toggle, segmented, grid } from '../../../shared/shell/ui.js';
import { llToVec, formatLat, formatLon } from '../../../shared/globe/geo.js';
import { ctx, cam, CONT, OCEANS, regionLabels, skin, paint, note, pct, randomLl, tour } from '../common.js';
import { tex, loadMaps, loadZone, zoneAt, isLand, CASPIAN } from '../maps.js';

const SEA = '#5aa9ec', LAND = '#f0b64c', HOME = { lat: 14, lon: 150, roll: 0, fit: .84 };
// 陆半球的中心在法国西部，水半球的中心在新西兰附近
const LAND_POLE = { lat: 47.2, lon: -1.6 }, SEA_POLE = { lat: -47.2, lon: 178.4 };

/** 球面上均匀的 60 000 个点，用来量半个地球的海陆比例（按球面面积，不按图片像素） */
let net = null;
function measure(lat, lon) {
  if (!net) {
    const N = 60000; net = { p: new Float32Array(N * 3), l: new Uint8Array(N), n: N };
    for (let i = 0; i < N; i++) { const s = 1 - (2 * i + 1) / N, la = Math.asin(s) * 180 / Math.PI, lo = (i * 137.50776405) % 360 - 180; net.p.set(llToVec(la, lo), i * 3); net.l[i] = isLand(la, lo) ? 1 : 0; }
  }
  const [x, y, z] = llToVec(lat, lon), { p, l, n } = net; let a = 0, b = 0;
  for (let i = 0; i < n; i++) if (p[i * 3] * x + p[i * 3 + 1] * y + p[i * 3 + 2] * z > 0) { a++; b += l[i]; }
  return b / a;
}
export const hemisphereLand = measure;

/** 海陆两色 */
const twoTone = (alpha = .72) => skin(/* glsl */`uniform vec3 uA, uB;
void main() { float l = land(geoUv()); gl_FragColor = vec4(ball(mix(uA, uB, l)), uAlpha); }`, { uCoast: { value: tex.coast }, uA: { value: ctx.stage.color('#2f7fc4') }, uB: { value: ctx.stage.color('#d9a648') } }, { alpha });

/** 撒点并计数 */
function tally() {
  const { stage } = ctx, MAX = 6000, s = { n: 0, sea: 0, hist: [] };
  const nil = new Float32Array(MAX), mk = (color) => stage.points({ lat: nil, lon: nil }, { color, size: 11, outline: 1.6, r: 1.006 });
  const sets = [mk(SEA), mk(LAND)], used = [0, 0]; sets.forEach((p) => { p.data.fill(0); p.obj.geometry.setDrawRange(0, 0); });
  const vs = h('div.v', null, '—'), vl = h('div.v', null, '—'), ns = h('div.n', null, '0 次'), nl = h('div.n', null, '0 次');
  const box = h('div.hit', null, h('div', { style: { '--c': SEA } }, h('div.k', null, '海洋'), vs, ns), h('div', { style: { '--c': LAND } }, h('div.k', null, '陆地'), vl, nl));
  const trace = h('div.trace'); s.box = box; s.trace = trace;
  s.draw = () => {
    const c = s.n ? s.sea / s.n : 0; vs.textContent = s.n ? pct(c) : '—'; vl.textContent = s.n ? `${100 - Math.round(c * 100)}%` : '—'; ns.textContent = `${s.sea} 次`; nl.textContent = `${s.n - s.sea} 次`;
    const X = (n) => 92 + 396 * Math.log10(Math.max(1, n)) / Math.log10(MAX), Y = (v) => 12 + 112 * (1 - v);
    trace.innerHTML = `<svg viewBox="0 0 520 170"><path d="M92 ${Y(.71)}H500" stroke="${SEA}" stroke-width="3" stroke-dasharray="9 7"/><text x="84" y="${Y(.71)}" fill="${SEA}" font-size="28" font-weight="700" text-anchor="end" dominant-baseline="central">71%</text>`
      + `<path d="M92 12V124H500" stroke="rgba(158,188,232,.45)" stroke-width="2" fill="none"/>${s.hist.length > 1 ? `<path d="${s.hist.map(([n, v], i) => `${i ? 'L' : 'M'}${X(n).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>` : ''}`
      + (s.hist.length ? `<circle cx="${X(s.n)}" cy="${Y(c)}" r="7" fill="#ffc846"/>` : '') + `<text x="500" y="152" fill="#b9c8df" font-size="28" text-anchor="end" dominant-baseline="central">一共点了 ${s.n} 次</text></svg>`;
  };
  s.add = (ll, quiet) => {
    if (s.n >= MAX) return null; const l = isLand(ll.lat, ll.lon) ? 1 : 0, p = sets[l], i = used[l]++;
    p.data[i * 3] = ll.lat; p.data[i * 3 + 1] = ll.lon; p.data[i * 3 + 2] = 1.006; p.obj.geometry.setDrawRange(0, used[l]); p.update();
    s.n++; if (!l) s.sea++; const last = s.hist[s.hist.length - 1]; if (!last || s.n < 60 || s.n >= last[0] * 1.03) s.hist.push([s.n, s.sea / s.n]); if (!quiet) s.draw(); return l;
  };
  s.clear = () => { s.n = s.sea = 0; s.hist = []; used.fill(0); sets.forEach((p) => { p.obj.geometry.setDrawRange(0, 0); p.update(); }); s.draw(); };
  /** 自动撒 k 个点，在 dur 秒内 */
  s.rain = (k, dur, done) => { let put = 0; stage.tween('rain', dur, (t) => { const to = Math.round(k * t); while (put < to) { s.add(randomLl(), true); put++; } s.draw(); }, { easing: (t) => t * t, done }); };
  s.full = () => s.n >= MAX; s.draw(); return s;
}

let top = null, hook = null; // top：画面上方有数据框时，地图要往下让；hook：这一步自己还要做的切换
const onFlat = (v) => { const { stage } = ctx; stage.unfold(v, 2.2, top || {}); if (v) stage.view({ offY: top ? top.offY : 0 }, 2.2); if (hook) hook(v); };

export default {
  title: '海陆比例', question: '地球表面七分是海洋，三分是陆地',
  flat: true, onFlat, load: () => Promise.all([loadMaps(), loadZone()]),
  steps: [
    {
      title: '随机撒 2 000 个点，\n大约七成落在海里', text: '<p>海洋约占地球表面的<b>71%</b>，陆地约占<b>29%</b>。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); top = { fit: .72, offY: 8 }; stage.own({ remove() { top = null; } }); stage.home({ ...HOME, ...top }); regionLabels();
        const t = tally(); let a = 0; stage.overlay(h('div', { style: { right: '3rem', top: '3rem', width: '52rem' } }, t.box)); stage.tick((dt) => { a += dt; if (!stage.unfolded) stage.rig.lon -= 34 * dt * Math.min(1, a * 2) * Math.max(0, Math.min(1, 7 - a)); });
        const go = () => { a = 0; t.clear(); t.rain(2000, 6); }; shell.controls(button('再撒一遍', go, { kind: 'primary', icon: 'play' })); go();
      },
    },
    {
      title: '自己点地球，\n看看点到哪里', text: '<p>先按“转地球”，再在地球上随意点一下。点得越多，比例越接近 71%。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...HOME, fit: .78, offX: -15 }); stage.rig.wide = 1.3; const t = tally(), say = h('div.verdict', null, '点一下地球。'); let spin = 0;
        const tell = (txt, c) => { say.style.boxShadow = c ? `inset .9rem 0 0 ${c}` : ''; say.textContent = txt; };
        const bs = button('转地球', () => { if (stage.unfolded) return; spin = spin ? 0 : 1; bs.set(spin ? '停' : '转地球'); if (spin) { cam({ lat: Math.random() * 100 - 50 }, 1.2); tell('在地球上随意点一下。'); } }, { kind: 'primary' });
        stage.tick((dt) => { if (spin) stage.rig.lon -= 300 * dt; });
        stage.onTap((ll) => {
          if (!ll) return; spin = 0; bs.set('转地球'); const l = t.add(ll); if (l === null) return;
          tell(zoneAt(ll.lat, ll.lon) === CASPIAN ? '点到里海了。它是陆地上的湖泊，算在陆地里。' : `点到${l ? '陆地' : '海洋'}了。（${formatLat(ll.lat)}，${formatLon(ll.lon)}）`, l ? LAND : SEA);
          const m = stage.label({ lat: ll.lat, lon: ll.lon, cls: 'dot strong', text: l ? '陆地' : '海洋', color: l ? LAND : SEA }); stage.tween('mark', 1.6, () => {}, { done: () => m.remove() });
        });
        const add = (k, d) => () => { if (!t.full()) { tell(`自动点了 ${k} 次。`); t.rain(k, d); } else tell('已经点满 6 000 次。'); };
        t.trace.style.width = '46rem'; stage.overlay(h('div.low', { style: { right: '3rem' } }, t.trace)); shell.controls(say, t.box, bs, grid(3, button('点 100 次', add(100, 2)), button('点 1000 次', add(1000, 3.5)), button('清空', () => { stage.tween('rain', 0, () => {}); t.clear(); tell('点一下地球。'); })));
      },
    },
    {
      title: '陆地主要集中\n在北半球', text: '<p>沿赤道把地球切开，分别量一量。海洋大多分布在南半球。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...HOME, lat: 0, fit: .62 }); const eq = stage.line({ lat: 0 }, { color: '#ff5f57', width: 5 }); twoTone(.55); let on = true, cut = 0;
        const n = measure(90, 0), s = measure(-90, 0), bar = (v) => h('div.split', { style: { width: '78rem' } }, h('div.sea', { style: { width: pct(1 - v, 1) } }, `海洋 ${pct(1 - v)}`), h('div.land', null, h('b', null, `陆地 ${pct(v)}`)));
        const put = (v, tag, pos) => stage.overlay(h(tag, { style: { left: '50%', marginLeft: '-39rem', opacity: 0, transition: 'opacity .6s', ...pos } }, bar(v))), bars = [put(n, 'div', { top: '3rem' }), put(s, 'div.low')];
        const show = (delay = 0) => { // 平面图上不切开，也不压住地图
          const v = on && !stage.unfolded, a = cut, b = v ? 1 : 0; eq.fade(1 - b); if (!v) bars.forEach((e) => { e.style.opacity = 0; });
          stage.tween('cut', 1.6, (t) => { cut = a + (b - a) * t; stage.globe.setCut(cut > .001 ? 'ns' : null, .22 * cut); }, { delay, done: () => { if (v) bars.forEach((e) => { e.style.opacity = 1; }); } });
        };
        const seg = segmented([['cut', '切开'], ['whole', '合上']], 'cut', (k) => { on = k === 'cut'; if (on && stage.unfolded) shell.setFlat(false); else show(); });
        hook = () => show(); stage.own({ remove() { hook = null; } }); shell.controls(seg); show(1);
      },
    },
    {
      title: '北极周围是海洋，\n南极周围是陆地', text: '<p>北极在北冰洋里，南极在南极洲上。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ lat: 78, lon: 100, fit: .84 }); regionLabels(); twoTone(.45);
        stage.label({ text: '北极', lat: 90, lon: 150, cls: 'dot strong', color: '#ff8f88' }); stage.label({ text: '南极', lat: -90, lon: 150, cls: 'dot strong', color: '#ff8f88' });
        shell.controls(segmented([['n', '看北极'], ['s', '看南极']], 'n', (k) => { if (stage.unfolded) shell.setFlat(false); stage.home({ lat: k === 'n' ? 78 : -78, lon: 100, fit: .84 }, 1.8); }));
      },
    },
    {
      title: '即使在陆半球，\n海洋也比陆地大', text: '<p>右上角是正对着你的这半个地球。用手指转动地球，比例跟着变。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...HOME, lon: 110, fit: .76, offY: 5 }); regionLabels(); const tone = twoTone(.35); let key = '';
        const sea = h('div.sea'), ld = h('b'), say = h('div.verdict'), top_ = h('div', { style: { right: '3rem', top: '3rem', width: '58rem' } }, h('div.split', null, sea, h('div.land', null, ld))); stage.overlay(top_);
        stage.onFrame(() => {
          if (stage.unfolded) { if (key !== 'flat') { key = 'flat'; top_.style.visibility = 'hidden'; say.textContent = '平面图看不出半球。点“立体图”，再转动地球。'; } return; }
          top_.style.visibility = ''; const la = stage.rig.lat, lo = stage.rig.lon, k = la.toFixed(1) + lo.toFixed(1); if (k === key) return; key = k;
          const v = measure(la, lo); sea.style.width = pct(1 - v, 1); sea.textContent = `海洋 ${pct(1 - v)}`; ld.textContent = `陆地 ${pct(v)}`;
          say.textContent = v > .465 ? '这是陆半球，陆地最多的半个地球。海洋面积仍大于陆地。' : v < .12 ? '这是水半球，几乎全是海洋。' : `这半个地球，海洋占 ${pct(1 - v)}，陆地占 ${pct(v)}。`;
        });
        const go = (p, d = 1.8) => () => { if (stage.unfolded) shell.setFlat(false); cam(p, d); };
        shell.controls(say, grid(2, button('陆半球', go(LAND_POLE)), button('水半球', go(SEA_POLE))), toggle('海陆两色', false, (v) => tone.fade(v ? .92 : .35))); cam(LAND_POLE, 4);
      },
    },
    {
      title: '七大洲和四大洋', text: '<p>点一个大洲或大洋，显示它的特点。亚洲与欧洲合称<b>亚欧大陆</b>。</p>',
      enter() {
        const { stage, shell } = ctx; stage.base(); stage.home({ ...HOME, lon: 100 }); regionLabels(); const p = paint(tex, 0, CONT, { alpha: .62, landOnly: true });
        stage.label({ text: '苏伊士运河', lat: 30.6, lon: 32.3, cls: 'dot', color: '#ffffff', place: true }); stage.label({ text: '巴拿马运河', lat: 9.1, lon: -79.7, cls: 'dot', color: '#ffffff', place: true });
        const say = h('div.verdict', null, '点一个大洲或大洋。'), T = ['', '面积最大的大洲。', '', '和亚洲的分界线是苏伊士运河。', '和南美洲的分界线是巴拿马运河。', '', '面积最小的大洲。', '唯一没有人类定居的大洲。'];
        const tell = (k) => { p.only(k ? [k] : null); say.style.boxShadow = k ? `inset .9rem 0 0 ${CONT[k].c}` : ''; };
        const SEA_T = { 8: '太平洋。面积最大的大洋，几乎占全球海洋面积的一半。', 9: '大西洋。', 10: '印度洋。', 11: '北冰洋。面积最小的大洋，主要位于北极圈内。', [CASPIAN]: '里海。世界上最大的湖泊，不属于四大洋。' };
        stage.onTap((ll) => {
          if (!ll) return; play.stop(); const k = zoneAt(ll.lat, ll.lon); if (k < 8) { tell(k); say.textContent = `${CONT[k].name}。${T[k]}`; return; }
          tell(0); say.textContent = SEA_T[k];
        });
        const turn = (lon, lat) => () => { cam({ lat, lon }, 1.6); };
        const all = [1, 2, 3, 4, 5, 6, 7].map((k) => ({ k, name: CONT[k].name, lat: CONT[k].lat, lon: CONT[k].lon })).concat(OCEANS.map(([name, lat, lon]) => ({ name, lat, lon })));
        const play = tour(all.length, 3.2, (i) => { const o = all[i]; cam({ lat: o.lat * .8, lon: o.lon }, 1.6); if (o.k) { tell(o.k); say.textContent = `${o.name}。${T[o.k]}`; } else { tell(0); p.only([0]); say.textContent = SEA_T[zoneAt(o.lat, o.lon)]; } });
        shell.controls(say, play, grid(2, button('全部显示', () => { play.stop(); tell(0); say.textContent = '点一个大洲或大洋。'; }), button('转到背面', () => { play.stop(); turn(stage.rig.lon + 180, 10)(); })));
        note('各洲的界线为自然地理界线');
      },
    },
  ],
};
