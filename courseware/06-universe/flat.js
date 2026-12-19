// 课本式平面示意图。画布 1260×912，字号不小于 28。只用到线条和颜色，不带贴图。
import { svg, text, arrow, INK, RED, SUN, SOFT, NIGHT } from '../../shared/globe/diagram.js';
const f = (v) => v.toFixed(1), NOTE = (y = 62) => text(1080, y, '示意图，未按真实比例', { size: 30, c: SOFT });
export const FLAT_COLORS = { mercury: '#9a948c', venus: '#e0a040', earth: '#2f86d6', mars: '#cf5b35', jupiter: '#c99a68', saturn: '#d9b65c', uranus: '#79c9cf', neptune: '#3f6fc4' };
const dot = (x, y, r, c, w = 0) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${c}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}/>`;

/** 地球 → 太阳系 → 银河系 → 宇宙 */
export function flatCosmos() {
  const R = 128, C = [[168, 440], [476, 440], [784, 440], [1092, 440]], names = ['地球', '太阳系', '银河系', '宇宙'];
  let s = '<defs><clipPath id="uc">' + C.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${R}"/>`).join('') + '</clipPath></defs>';
  C.forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="${R}" fill="#fff"/>`; });
  s += '<g clip-path="url(#uc)">';
  { // 地球：海洋加上一圈经纬线
    const [x, y] = C[0]; s += dot(x, y, 92, '#d8ebf6', 3) + [.35, .72].map((k) => `<ellipse cx="${x}" cy="${y}" rx="${f(92 * k)}" ry="92" fill="none" stroke="${INK}" stroke-width="1.6"/>`).join('') + [-46, 0, 46].map((d) => `<path d="M${f(x - Math.sqrt(8464 - d * d))} ${y + d}H${f(x + Math.sqrt(8464 - d * d))}" stroke="${d ? INK : RED}" stroke-width="${d ? 1.6 : 3}"/>`).join('');
  }
  { const [x, y] = C[1], rs = [22, 32, 44, 56, 72, 88, 104, 120], keys = Object.keys(FLAT_COLORS); rs.forEach((r, i) => { const a = [40, 200, -35, 120, 250, 20, 160, 310][i] * Math.PI / 180; s += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${SOFT}" stroke-width="1.6"/>` + dot(x + r * Math.cos(a), y - r * Math.sin(a), [4, 5.5, 6, 5, 9.5, 8.5, 7, 7][i], i === 2 ? RED : FLAT_COLORS[keys[i]]); }); s += dot(x, y, 13, SUN); }
  { const [x, y] = C[2]; s += `<ellipse cx="${x}" cy="${y}" rx="30" ry="15" fill="#e9b44c" transform="rotate(-50 ${x} ${y})"/>`; for (const a0 of [0, 90, 180, 270]) { let d = ''; for (let i = 0; i <= 46; i++) { const t = i / 46, a = (a0 + 40 - t * 285) * Math.PI / 180, r = 27 + t * 92; d += `${i ? 'L' : 'M'}${f(x + r * Math.cos(a))} ${f(y + r * Math.sin(a))}`; } s += `<path d="${d}" fill="none" stroke="#6f87c4" stroke-width="${a0 % 180 ? 7 : 11}" stroke-linecap="round" opacity=".75"/>`; } s += dot(x + 4, y + 68, 8, RED); }
  { const [x, y] = C[3]; let r = 17; const rnd = () => ((r = r * 16807 % 2147483647) - 1) / 2147483646; for (let i = 0; i < 60; i++) rnd(); for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * 120, k = 4 + rnd() * 8; if (Math.hypot(q * Math.cos(a) - 30, q * Math.sin(a) - 22) < 22) continue; s += `<ellipse cx="${f(x + q * Math.cos(a))}" cy="${f(y + q * Math.sin(a))}" rx="${f(k)}" ry="${f(k * (.35 + rnd() * .4))}" transform="rotate(${f(rnd() * 180)} ${f(x + q * Math.cos(a))} ${f(y + q * Math.sin(a))})" fill="${['#6f87c4', '#e0a45a', '#8fb7d8'][i % 3]}"/>`; } s += `<ellipse cx="${x + 30}" cy="${y + 22}" rx="12" ry="7" fill="${RED}"/>`; }
  s += '</g>' + C.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${INK}" stroke-width="3.5"/>`).join('');
  // 从上一级的小红点，放大成前一个圆
  const tip = [[C[1][0] + 36, C[1][1] + 25], [C[2][0] + 4, C[2][1] + 68], [C[3][0] + 30, C[3][1] + 22]];
  tip.forEach(([x, y], i) => { const a = Math.atan2(y - C[i][1], x - C[i][0]), d = Math.hypot(x - C[i][0], y - C[i][1]), b = Math.acos(R / d); for (const q of [a - b, a + b]) s += `<path d="M${f(C[i][0] + R * Math.cos(q))} ${f(C[i][1] + R * Math.sin(q))}L${f(x)} ${f(y)}" stroke="${RED}" stroke-width="2.5" stroke-dasharray="9 7"/>`; });
  names.forEach((n, i) => { s += text(C[i][0], 246, n, { size: 42, w: 700 }); });
  ['人类的家园', '太阳、行星、<tspan x="476" dy="42">小行星、彗星等</tspan>', '太阳系只是它的<tspan x="784" dy="42">一小部分</tspan>', '银河系只是它的<tspan x="1092" dy="42">一小部分</tspan>'].forEach((n, i) => { s += text(C[i][0], 618, n, { size: 30, c: SOFT }); });
  s += arrow([[130, 770], [1130, 770]], { c: INK, w: 5, head: 26 }) + text(630, 726, '范围越来越大', { size: 34, w: 700 }) + dot(360, 838, 10, RED) + text(384, 838, '红点表示前一级在这一级里的位置', { size: 30, anchor: 'start' });
  return svg(s + text(250, 62, '地球在宇宙中的位置', { size: 38, w: 700 }) + NOTE());
}
void NIGHT;

/** 太阳系模式图：太阳在左，轨道为弧线，行星由近及远 */
export function flatPlanets() {
  const N = [['水星', 'mercury', 12], ['金星', 'venus', 20], ['地球', 'earth', 21], ['火星', 'mars', 15], ['木星', 'jupiter', 56], ['土星', 'saturn', 46], ['天王星', 'uranus', 31], ['海王星', 'neptune', 30]], X = [220, 318, 420, 520, 662, 832, 986, 1132], cy = 440;
  let s = `<defs><clipPath id="sc"><rect x="20" y="100" width="1220" height="680"/></clipPath></defs><g clip-path="url(#sc)">` + dot(-140, cy, 270, '#f6b12c') + `<circle cx="-140" cy="${cy}" r="270" fill="none" stroke="${SUN}" stroke-width="5"/>`;
  N.forEach((n, i) => { const r = X[i] + 140; s += `<circle cx="-140" cy="${cy}" r="${r}" fill="none" stroke="${SOFT}" stroke-width="2"/>`; });
  s += '</g>';
  N.forEach(([name, key, r], i) => { // 各行星沿自己的轨道错开一点，名字不挤在一起
    const a = [-12, 10, -11, 9, -6, 7, -8, 5][i] * Math.PI / 180, q = X[i] + 140, x = -140 + q * Math.cos(a), y = cy + q * Math.sin(a);
    if (key === 'saturn') s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="84" ry="20" fill="none" stroke="#b7965a" stroke-width="11" transform="rotate(-16 ${f(x)} ${f(y)})"/>`;
    s += dot(x, y, r, FLAT_COLORS[key], 2.5);
    if (key === 'saturn') s += `<path d="M${f(x - 84)} ${f(y)}A84 20 0 0 0 ${f(x + 84)} ${f(y)}" fill="none" stroke="#b7965a" stroke-width="11" transform="rotate(-16 ${f(x)} ${f(y)})"/>`;
    s += text(x, y + (a > 0 ? r + 40 : -r - 36), name, { size: 34, w: 700, halo: true, c: key === 'earth' ? RED : INK });
  });
  s += text(62, cy, '太阳', { size: 38, w: 700, c: '#5a3a00' }) + arrow([[150, 826], [1170, 826]], { c: INK, w: 5, head: 26 }) + text(660, 870, '离太阳由近及远', { size: 34, w: 700 });
  return svg(s + text(290, 62, '太阳系的八颗行星', { size: 38, w: 700 }) + NOTE());
}

/** 地球为什么适合生命：上排是远近，下排是大小 */
export function flatLife() {
  const earth = (x, y, r, k) => { // k：hot 蒸干、ok 现在、cold 结冰、bare 没有大气、thick 大气太厚
    const fill = { hot: '#d9a066', ok: '#8cc7ee', cold: '#eef6fc', bare: '#bdb4aa', thick: '#8cc7ee' }[k]; let s = '';
    if (k === 'ok') s += `<circle cx="${x}" cy="${y}" r="${r + 13}" fill="#cfe6f8"/>`; if (k === 'thick') s += `<circle cx="${x}" cy="${y}" r="${r + 40}" fill="#ead9bb"/>`;
    s += dot(x, y, r, fill, 3);
    if (k === 'ok' || k === 'thick') s += `<path d="M${x - r * .62} ${y - r * .35}q${r * .35} ${-r * .4} ${r * .7} ${-r * .12}q${r * .1} ${r * .4} ${-r * .25} ${r * .5}q${-r * .35} ${r * .1} ${-r * .45} ${-r * .38}zM${x + r * .1} ${y + r * .35}q${r * .35} ${-r * .25} ${r * .55} 0q${-r * .1} ${r * .35} ${-r * .4} ${r * .3}z" fill="#8fbf7a" stroke="${INK}" stroke-width="1.5"/>`;
    if (k === 'hot') s += [-.5, 0, .5].map((q) => `<path d="M${x + q * r} ${y - r - 12}c-12 -14 12 -24 0 -40" fill="none" stroke="${SOFT}" stroke-width="4" stroke-linecap="round"/>`).join('');
    if (k === 'cold') s += `<path d="M${x} ${y - r * .6}V${y + r * .6}M${x - r * .52} ${y - r * .3}L${x + r * .52} ${y + r * .3}M${x + r * .52} ${y - r * .3}L${x - r * .52} ${y + r * .3}" stroke="#4a90c8" stroke-width="4" stroke-linecap="round"/>`;
    if (k === 'bare') s += [200, 250, 290, 340].map((a) => { const c = Math.cos(a * Math.PI / 180), q = Math.sin(a * Math.PI / 180); return arrow([[x + c * (r + 10), y + q * (r + 10)], [x + c * (r + 52), y + q * (r + 52)]], { c: '#4a90c8', w: 4, head: 16 }); }).join('');
    return s;
  };
  const col = (x, y, a, b, good) => text(x, y, a, { size: 36, w: 700, c: good ? '#1f8a4c' : INK }) + text(x, y + 44, b, { size: 30, c: SOFT });
  let s = `<defs><clipPath id="lc"><rect x="20" y="100" width="300" height="380"/></clipPath></defs><g clip-path="url(#lc)">` + dot(-20, 260, 130, '#f6b12c') + '</g>' + text(60, 260, '太阳', { size: 36, w: 700, c: '#5a3a00' });
  s += `<path d="M112 260H1190" stroke="${SOFT}" stroke-width="2.5" stroke-dasharray="10 8"/>` + earth(360, 260, 54, 'hot') + earth(700, 260, 54, 'ok') + earth(1050, 260, 54, 'cold') + col(360, 372, '太近', '水被蒸干') + col(700, 372, '不远不近', '有液态的水', true) + col(1050, 372, '太远', '水结成冰');
  s += `<path d="M60 470H1200" stroke="#c9d5e2" stroke-width="2.5"/>` + earth(360, 626, 28, 'bare') + earth(700, 626, 54, 'ok') + earth(1050, 620, 72, 'thick') + col(360, 764, '太小', '留不住大气') + col(700, 764, '不大不小', '大气厚薄合适', true) + col(1050, 764, '太大', '大气太厚');
  s += text(630, 874, '距离太阳不远不近，体积和质量不大不小，地球上才容易形成适合生命的条件', { size: 32, w: 700 });
  return svg(s + text(290, 62, '地球为什么适合生命存在', { size: 38, w: 700 }) + NOTE());
}

/** 太空探索大事记：左边世界，右边我国，从上到下按年份排 */
export function flatExplore() {
  const L = [[1957, '苏联发射第一颗人造地球卫星'], [1961, '加加林进入太空'], [1969, '人类第一次登上月球'], [1970, 0, '第一颗人造地球卫星东方红一号'], [1971, '第一个空间站礼炮1号'], [1976, '海盗1号在火星着陆'], [1990, '哈勃空间望远镜升空'], [1998, '国际空间站开始建造'], [2003, 0, '神舟五号首次载人航天'], [2007, 0, '嫦娥一号探测月球'], [2013, 0, '嫦娥三号月面软着陆'], [2016, 0, '“中国天眼”落成启用'], [2019, 0, '嫦娥四号在月球背面软着陆'], [2020, 0, '北斗三号开通，嫦娥五号采样返回'], [2021, '韦布空间望远镜升空', '天问一号着陆火星'], [2022, 0, '中国空间站全面建成'], [2024, 0, '嫦娥六号月球背面采样返回']], y0 = 196, dy = 40.8, x = 590;
  let s = text(290, 126, '世界', { size: 36, w: 700, c: '#1f78c1' }) + text(930, 126, '我国', { size: 36, w: 700, c: RED }) + `<path d="M${x} 160V${y0 + dy * (L.length - 1) + 34}" stroke="${INK}" stroke-width="4"/>`;
  L.forEach(([y, a, b], i) => { const q = y0 + i * dy; s += `<rect x="${x - 48}" y="${q - 18}" width="96" height="36" rx="8" fill="#f5f8fb" stroke="${INK}" stroke-width="2"/>` + text(x, q, String(y), { size: 30, w: 700 }); if (a) s += text(x - 66, q, a, { size: 30, anchor: 'end' }); if (b) s += text(x + 66, q, b, { size: 30, anchor: 'start' }); });
  return svg(s + text(330, 62, '人类太空探索大事记', { size: 38, w: 700 }) + text(290, 829, '大事记截至 2026 年 12 月', { size: 30, c: SOFT }) + text(1030, 62, '年份之间的间隔未按比例', { size: 30, c: SOFT }));
}
