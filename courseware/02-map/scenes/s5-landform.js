import { h, button, toggle } from '../../../shared/shell/ui.js';
import { ctx, num, own, animate, after, playback } from '../common.js';
import { M, K, LOOK, prepareMountain, enterMountain, leaveMountain, lineColor, sheet, sideText } from '../mountain.js';
import { PEAKS, SADDLE, CLIFFS, SLOPES, FLAT as LEVEL, formAt, contourThrough, flowDown } from '../sites.js';
import { pathOf } from '../../../shared/terrain/map.js';
import { FORMS, paint, spots } from '../landforms.js';
import { planMap } from '../planmap.js';

const VIEW = { az: -24, el: 42, fit: 1.2, offX: 1, offY: 2 };
/** 左边立体，右边平面 */
function pair(o = {}, v = {}) {
  const { view } = M; view.setInset({ right: 63 }); lineColor('#fff0cf'); view.look({ ...LOOK.photo, line: .75 }); view.home({ ...VIEW, ...v });
  const map = planMap(o); return map;
}
const cap = (t) => `<i style="background:${FORMS[t].c}"></i><b>${t}</b>：${FORMS[t].how}`;
const tag = (t, x, y, o = {}) => M.view.label({ text: t, cls: 'tag up', color: FORMS[t].c, textColor: '#fff', x, y, through: true, ...o });
/**
 * 两边同时高亮，每种部位一个开关。defs：[{ t 部位, tags: [标注…] }]；o 传给 paint。
 * 进入时依次亮起，开关可以随时关掉，看没有标注的等高线
 */
function marker(map, defs, o = {}, { label = (t) => `标出${t}`, onChange = () => {} } = {}) {
  const on = new Set(); let extra = null, stop = () => {};
  const draw = (grow = 1, t) => { let c = null; if (on.size || extra) { c = paint([...on].filter((x) => x !== t), o); if (t) c.getContext('2d').drawImage(paint([t], { ...o, grow: Math.max(.02, grow) }), 0, 0); if (extra) extra(c.getContext('2d'), 1024 / M.field.width); } map.glow(c); M.view.drape(c, .85); };
  const set = (d, v) => { d.b.put(v); if (v) on.add(d.t); else on.delete(d.t); d.tags.forEach((x) => x.show(v)); stop(); stop = () => {}; if (v) { stop = animate(.8, (q) => draw(q, d.t), () => draw()); own({ remove: stop }); } else draw(); onChange(d.t, v); };
  defs.forEach((d) => { d.b = toggle(label(d.t), false, (v) => { halt(); set(d, v); }, { color: FORMS[d.t].c }); d.tags.forEach((x) => x.show(false)); });
  let halt = () => {}; const next = (i) => { if (i < defs.length) halt = after(i ? 1.1 : 1.4, () => { set(defs[i], true); next(i + 1); }); }; next(0);
  return { el: h('div.forms', { class: defs.length === 1 ? 'one' : '' }, defs.map((d) => d.b)), on, /** 在高亮层上再画点别的：f(画笔, 每米多少像素) */ extra(f) { extra = f; stop(); draw(); } };
}
/** 点任意一边，另一边同一位置也出现标记。after 返回的文字接在海拔后面 */
function link(map, tell) {
  const L = M.view.label({ text: '', cls: 'dot strong', color: '#ffc846', x: 0, y: 0, shown: false, through: true }); L.el.style.color = '#fff';
  const put = (x, y) => { x = Math.max(0, Math.min(4600, x)); y = Math.max(0, Math.min(4600, y)); L.move(x, y).set(`${num(M.field.at(x, y))} 米`).show(true); L.el.classList.toggle('left', x > 2600); map.draw((tell ? tell(x, y) : '') + map.cross(x, y)); };
  map.on({ down: put, move: put }); M.view.onTap((p) => p && put(p.x, p.y)); return put;
}
const svgTag = (t, x, y, dx = 0, dy = -46) => `<g transform="translate(${x * K + dx} ${y * K + dy})"><rect x="-50" y="-29" width="100" height="58" rx="12" fill="${FORMS[t].c}"/><text font-size="38" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${t}</text></g>`;
const img = (types, o) => `<image href="${paint(types, o).toDataURL()}" width="1000" height="1000"/>`;
const SLOPE = { gentle: { c: '#2fa36b', n: '甲' }, steep: { c: '#c2257a', n: '乙' } };
const FLAT = [['山峰'], ['山脊', '山谷'], ['鞍部'], ['陡崖'], null, Object.keys(FORMS)];
const NEAR = { valley: { az: -8, el: 38, fit: 2.3, tx: -.62, tz: .18, ty: .3 }, saddle: { az: 4, el: 30, fit: 2.1, tx: -.1, tz: .24, ty: .36 }, cliff: { az: 38, el: 22, fit: 2.5, tx: .78, tz: -.1, ty: .3 } };
/** 近看和看整幅图之间切换 */
function nearFar(m, v, s, x, y) { m.zoom(s, x, y); const b = button('看整幅图', () => { b.all = !b.all; m.zoom(b.all ? 1 : s, x, y); M.view.view(b.all ? { ...VIEW, tx: 0, ty: 0, tz: 0 } : v); b.set(b.all ? '靠近看' : '看整幅图'); }); return b; }

export default {
  title: '地形部位判读', card: '地形部位<br>判读', question: '点一点立体的山，看山峰、山脊和山谷的等高线是什么样子。',
  prepare: prepareMountain, enter() { enterMountain(); }, leave: leaveMountain,
  flat(step) {
    const list = FLAT[step];
    if (!list) { const L = (k) => { const [a, b] = SLOPES[k], s = SLOPE[k]; return `<path d="M${a[0] * K} ${a[1] * K}L${b[0] * K} ${b[1] * K}" stroke="${s.c}" stroke-width="12" stroke-linecap="round"/><text x="${a[0] * K - 20}" y="${a[1] * K - 24}" font-size="42" font-weight="700" fill="${s.c}" stroke="#fbfaf4" stroke-width="9" paint-order="stroke">${s.n}</text>`; }; return sheet('等高线的疏密', { peaks: false, extra: L('gentle') + L('steep'), side: sideText(['等高线密集，', ['坡度较陡；', { gap: 70 }], '等高线稀疏，', '坡度较缓。']) }); }
    let y = 96; const side = list.map((t) => { const s = sideText([[t, { w: 700, c: FORMS[t].c, size: 34, gap: 46 }], ...FORMS[t].how.match(/.{1,10}/g).map((x) => [x, { size: 29, gap: 40 }])], y); y += 46 + 40 * Math.ceil(FORMS[t].how.length / 10) + 16; return s; }).join('');
    return sheet('地形部位', { back: img(list), extra: spots(list).map((s) => svgTag(s.t, s.x, s.y, s.t === '山脊' ? -76 : s.t === '陡崖' ? -90 : s.t === '鞍部' ? 0 : 60, s.t === '鞍部' ? 66 : s.t === '山峰' ? -50 : 0)).join(''), side });
  },
  steps: [
    {
      title: '山峰：\n等高线闭合，\n越往里数值越大', text: '<p>从四周向中间，等高线一圈比一圈高，最里面就是山峰。</p>',
      enter() {
        const m = pair({ big: true }); link(m); m.caption(cap('山峰')); const k = marker(m, [{ t: '山峰', tags: PEAKS.slice(0, 3).map((p) => tag('山峰', p.x, p.y, { text: `山峰 ${p.h} 米`, dy: .03 })) }]), U = M.view.uniforms, rows = [...m.svg.querySelectorAll('.lines [data-l]')];
        const upTo = (e) => { U.uLineMax.value = e; rows.forEach((r) => { r.style.display = +r.dataset.l <= e ? '' : 'none'; }); M.view.touch(); };
        ctx.shell.controls(k.el, playback('从低到高画一遍等高线', 7, (t) => upTo(t >= 1 ? 9000 : 1450 + 1350 * t))); return () => upTo(9000);
      },
    },
    {
      title: '山脊向低处凸出，\n山谷向高处凸出', text: '<p>看南坡上这两处弯曲。雨水从山脊往两边流，汇到山谷里。</p>',
      enter() {
        const m = pair({ peaks: false }, NEAR.valley), near = nearFar(m, NEAR.valley, 2.4, 820, 2650); link(m); m.caption(`${cap('山脊')}<br>${cap('山谷')}`); const k = marker(m, [{ t: '山脊', tags: [tag('山脊', 672, 2560)] }, { t: '山谷', tags: [tag('山谷', 950, 2850)] }], { only: { 山脊: ['R1'], 山谷: ['V1'] }, strong: .5 });
        const show = (l) => M.field.contour(l, { tol: 3 }).reduce((a, c) => (c.len > a.len ? c : a)).pts.filter((p) => p[0] < 1500 && p[1] > 1900); [2200, 2100].forEach((l) => M.view.line(show(l).map((p) => [p[0], p[1]]), { color: '#ffffff', width: 7 }));
        const W = []; for (let y = 2130; y <= 2860; y += 105) for (let x = 560; x <= 1200; x += 80) W.push(flowDown(M.field, x + (y % 2 ? 30 : 0), y, { n: 70 }));
        const rain = playback('下雨，看水往哪里流', 6, (t) => k.extra((g, s) => { g.lineCap = g.lineJoin = 'round'; for (const P of W) { const n = Math.max(1, Math.round(t * 70)), a = P.slice(Math.max(0, n - 26), n + 1); if (!a.length) continue; g.beginPath(); a.forEach((p, i) => (i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s))); g.lineWidth = 5; g.strokeStyle = 'rgba(20,110,255,.85)'; g.stroke(); const q = a[a.length - 1]; g.beginPath(); g.arc(q[0] * s, q[1] * s, 5, 0, 7); g.fillStyle = '#0b4fd0'; g.fill(); } }));
        ctx.shell.controls(k.el, near, rain);
      },
    },
    {
      title: '鞍部：\n两个山头之间\n较低的地方', text: '<p>它的样子像马鞍，所以叫鞍部。翻山的路常从这里走。</p>',
      enter() { const m = pair({ peaks: false }, NEAR.saddle), near = nearFar(m, NEAR.saddle, 2.3, 2080, 2780); link(m); m.caption(`${cap('鞍部')}。这里海拔 ${num(SADDLE.h)} 米`); [PEAKS[3], PEAKS[2]].forEach((p) => M.view.label({ text: `${num(p.h)} 米`, cls: 'up strong', x: p.x, y: p.y, through: true })); const k = marker(m, [{ t: '鞍部', tags: [tag('鞍部', SADDLE.x, SADDLE.y, { dy: -.02 })] }]); ctx.shell.controls(k.el, near); },
    },
    {
      title: '陡崖：\n等高线重叠', text: '<p>崖壁几乎直上直下。从正上方看，几条不同高度的等高线挤到一起，几乎重叠；崖壁完全直立时，就重叠成一条。</p>',
      enter() { const c = CLIFFS[0], m = pair({ peaks: false }, NEAR.cliff), near = nearFar(m, NEAR.cliff, 3, c.x, c.y); link(m); m.caption(cap('陡崖')); const k = marker(m, [{ t: '陡崖', tags: [tag('陡崖', c.x, c.y, { dy: .06 })] }], { strong: .4, only: { 陡崖: ['K1'] } }); M.view.look({ line: 1 }); ctx.shell.controls(k.el, near); },
    },
    {
      title: '等高线密集处陡，\n稀疏处缓', text: '<p>甲、乙两条路的水平距离都是 600 米。等高线密集，坡度较陡；等高线稀疏，坡度较缓。</p>',
      enter() {
        const { view, field } = M, m = pair({ peaks: false }, { az: 14, el: 40, fit: 1.75, tx: .12, tz: .4, ty: .2 }), X = (d) => 20 + d * .37, R = {}; m.zoom(1.75, 2700, 3200);
        for (const k of ['gentle', 'steep']) { const [a, b] = SLOPES[k], s = SLOPE[k], P = field.profile(a, b, 60), low = Math.min(...P.map((p) => p.h)); view.line(P.map((p) => [p.x, p.y]), { color: s.c, width: 12, through: .35 }); R[k] = { s, a, b, P, low, T: view.label({ html: `<b>${s.n}</b>`, cls: 'mark', color: s.c, textColor: '#fff', x: a[0], y: a[1], through: true }) }; }
        const put = (t) => {
          let g = '', body = ''; for (const k of ['gentle', 'steep']) {
            const { s, a, b, P, low, T } = R[k], Y = (e) => 222 - (e - low) * .37, q = P[Math.round(t * 60)], o = k === 'gentle' ? 0 : 290; T.move(q.x, q.y);
            g += `<path d="M${a[0] * K} ${a[1] * K}L${b[0] * K} ${b[1] * K}" stroke="${s.c}" stroke-width="9" stroke-linecap="round"/><text x="${a[0] * K - 14}" y="${a[1] * K - 18}" font-size="34" font-weight="700" fill="${s.c}" stroke="#fbfaf4" stroke-width="8" paint-order="stroke">${s.n}</text><circle cx="${q.x * K}" cy="${q.y * K}" r="12" fill="${s.c}" stroke="#fff" stroke-width="4"/>`;
            body += `<g transform="translate(${o} 0)"><path d="M${P.map((p) => `${X(p.d).toFixed(1)} ${Y(p.h).toFixed(1)}`).join('L')}L${X(600)} ${Y(low)}L${X(0)} ${Y(low)}Z" fill="${s.c}" opacity=".85"/><circle cx="${X(q.d)}" cy="${Y(q.h)}" r="11" fill="#fff" stroke="${s.c}" stroke-width="5"/><text x="130" y="262" font-size="30" fill="#f3f7fd" text-anchor="middle">${s.n}：下降 ${num(Math.round((P[0].h - q.h) / 10) * 10)} 米</text></g>`;
          } m.draw(g); m.caption(`<svg viewBox="0 0 560 276" style="display:block;width:100%">${body}</svg>`);
        };
        put(0); ctx.shell.controls(playback('沿两条路往下走', 6, put, { auto: 1.6 }));
      },
    },
    {
      title: '点哪里，\n就认出是\n哪种部位', text: '<p>点立体图或平面图上任何一处，看它是什么部位，等高线往哪边凸出。</p>',
      enter() {
        const m = pair({ big: true }), S = spots(), { view, field } = M, hint = '点图上任何一处，看它是哪种部位'; m.caption(hint); const trace = view.line([[0, 0, 0], [0, 0, 1]], { color: '#ffffff', width: 10, through: .6 }).show(false);
        const k = marker(m, Object.keys(FORMS).map((t) => ({ t, tags: S.filter((s) => s.t === t).map((s) => tag(t, s.x, s.y, { dy: .02 })) })), {}, { label: (t) => t });
        link(m, (x, y) => {
          const t = formAt(field, x, y), P = contourThrough(field, x, y), F = FORMS[t], c = F ? F.c : '#1c2b40', g = field.grad(x, y, 40), n = Math.hypot(g[0], g[1]) || 1, ux = g[0] / n, uy = g[1] / n, e = num(field.at(x, y)), deg = Math.round(field.slope(x, y, 40)); if (P.length > 1) trace.set(P).show(true);
          m.caption(F ? `${cap(t)}<br>这里海拔 ${e} 米` : t ? `<b>陡坡</b>：等高线很密<br>这里海拔 ${e} 米，坡度约 ${deg}°` : `<b>${deg < LEVEL ? '平缓的地方' : '山坡'}</b><br>这里海拔 ${e} 米，坡度约 ${deg}°`); const W = (s, d) => { const a = Math.min(970, Math.max(30, (x + ux * d) * K)), b = Math.min(970, Math.max(30, (y + uy * d) * K)); return `<text x="${a}" y="${b}" font-size="40" font-weight="700" fill="${c}" stroke="#fbfaf4" stroke-width="10" paint-order="stroke" text-anchor="middle" dominant-baseline="central">${s}</text>`; };
          return `<path d="${pathOf(P, K, false)}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/><path d="${pathOf(P, K, false)}" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>${t === '山峰' || t === '鞍部' ? '' : W('高', 330) + W('低', -330)}`;
        }); ctx.shell.controls(k.el);
      },
    },
  ],
};
