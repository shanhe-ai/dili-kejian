// 把 download.sh 下载的原图缩小、裁切成课件用的贴图。用法：node make-assets.mjs 原图文件夹
// 图像处理在本机无界面 Chrome 的 canvas 里做，不需要别的工具；tif 先用 macOS 自带的 sips 转成 png。
import { open } from '../../../scripts/browser.mjs';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const raw = path.resolve(process.argv[2]), out = path.resolve(import.meta.dirname, '../assets'), tmp = await mkdtemp(path.join(tmpdir(), 'universe-'));
for (const n of ['uranus', 'moon']) execFileSync('sips', ['-s', 'format', 'png', path.join(raw, n + '.tif'), '--out', path.join(tmp, n + '.png')], { stdio: 'ignore' });
execFileSync('sips', ['-Z', '2048', path.join(raw, 'galaxy.jpg'), '--out', path.join(tmp, 'galaxy.jpg')], { stdio: 'ignore' });
const src = { uranus: path.join(tmp, 'uranus.png'), moon: path.join(tmp, 'moon.png'), galaxy: path.join(tmp, 'galaxy.jpg') };
for (const n of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rings', 'neptune', 'sun', 'hudf']) src[n] = path.join(raw, n + '.jpg');
// 图片用 Blob 加载：写成 data 网址时，调试连接会因为消息太大而断开
const data = Object.fromEntries(await Promise.all(Object.entries(src).map(async ([n, f]) => [n, [f.endsWith('png') ? 'image/png' : 'image/jpeg', (await readFile(f)).toString('base64')]])));
await writeFile(path.join(tmp, 'page.html'), `<meta charset="utf-8"><body><script>const D = ${JSON.stringify(data)};
for (const n in D) { const i = new Image(); i.id = n; i.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(D[n][1]), (c) => c.charCodeAt(0))], { type: D[n][0] })); document.body.append(i); }</script>`);
const b = await open(path.join(tmp, 'page.html'), { width: 800, height: 600 });
await b.until('document.images.length && [...document.images].every(i => i.complete && i.naturalWidth)');

/** 在页面里执行：准备若干处理函数 */
const lib = `
const $ = (n) => document.getElementById(n);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x]; };
// 逐像素改颜色：f(r, g, b, x, y) → [r, g, b]，0–1
const map = (c, x, f) => { const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = i / 4, q = f(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255, k % c.width, Math.floor(k / c.width)); p[i] = q[0] * 255; p[i + 1] = q[1] * 255; p[i + 2] = q[2] * 255; p[i + 3] = 255; } x.putImageData(d, 0, 0); };
const lum = (r, g, b) => r * .3 + g * .59 + b * .11, mix = (a, b, t) => a + (b - a) * t;
const small = (n, w, h, f) => { const [c, x] = cv(w, h); x.drawImage($(n), 0, 0, w, h); if (f) map(c, x, f); return c.toDataURL('image/jpeg', .86); };
`;
const run = async (name, code) => { const u = await b.evaluate(`(() => { ${lib} ${code} })()`); const buf = Buffer.from(u.split(',')[1], 'base64'); await writeFile(path.join(out, name), buf); console.log(name, buf.length); };

await run('mercury.jpg', `return small('mercury', 1024, 512, (r, g, b) => { const l = Math.min(1, Math.pow(lum(r, g, b), .82) * 1.45); return [l, l * .965, l * .92]; });`);
await run('venus.jpg', `return small('venus', 1024, 512);`);
await run('mars.jpg', `return small('mars', 1440, 720);`);
await run('jupiter.jpg', `return small('jupiter', 2048, 1024);`);
// 原图颜色偏艳，调回肉眼看到的淡黄色；明暗条纹不变
await run('saturn.jpg', `return small('saturn', 1024, 512, (r, g, b) => { const l = lum(r, g, b), t = .72; return [mix(r, Math.min(1, l * 1.22), t) * .98, mix(g, l * 1.08, t), mix(b, l * .80, t)]; });`);
await run('neptune.jpg', `const [c, x] = cv(1024, 512); const i = $('neptune'); x.drawImage(i, 0, 6, i.naturalWidth, i.naturalHeight - 14, 0, 0, 1024, 512); return c.toDataURL('image/jpeg', .86);`);
// 天王星：哈勃这张拼图缺南半球。按纬度取平均色（表面本来几乎没有花纹），缺的部分用最靠近的有效纬度补上
await run('uranus.jpg', `const i = $('uranus'), [c, x] = cv(i.naturalWidth, i.naturalHeight); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, rows = [];
for (let y = 0; y < c.height * .57; y++) { const s = [0, 0, 0]; for (let k = 0; k < c.width; k++) for (let j = 0; j < 3; j++) s[j] += d[(y * c.width + k) * 4 + j] / c.width / 255; rows.push(s); }
const [o, q] = cv(512, 256); map(o, q, (r, g, b, X, Y) => { const s = rows[Math.min(rows.length - 1, Math.round(Y / 256 * c.height))], l = lum(...s); return [mix(l * .74, s[0] * .8, .35), mix(l * .93, s[1], .4), mix(l * .97, s[2], .5)]; }); return o.toDataURL('image/jpeg', .9);`);
await run('moon.jpg', `return small('moon', 1024, 512, (r, g, b) => [Math.min(1, r * 1.12), Math.min(1, g * 1.12), Math.min(1, b * 1.12)]);`);
// 太阳：SDO 拍到的正面圆盘，换算成经纬度贴图；背面用正面的镜像。极紫外影像本来是单色的，按亮度上成橙黄色
await run('sun.jpg', `const i = $('sun'), [c, x] = cv(2048, 2048); x.drawImage(i, 0, 0, 2048, 2048); const d = x.getImageData(0, 0, 2048, 2048).data, [o, q] = cv(1024, 512), R = 826 * .972;
const at = (u, v) => { const X = Math.floor(u), Y = Math.floor(v), f = u - X, g = v - Y, p = (a, b) => { const k = (b * 2048 + a) * 4; return (d[k] + d[k + 1] * 1.1) / 535; }; return (p(X, Y) * (1 - f) + p(X + 1, Y) * f) * (1 - g) + (p(X, Y + 1) * (1 - f) + p(X + 1, Y + 1) * f) * g; };
map(o, q, (r, g, b, X, Y) => { let lo = (X / 1024 - .5) * 2 * Math.PI; const la = (.5 - Y / 512) * Math.PI; if (Math.abs(lo) > Math.PI / 2) lo = Math.sign(lo) * Math.PI - lo; const px = Math.cos(la) * Math.sin(lo), py = Math.sin(la), l = Math.min(1, at(1024 + px * R, 1024 - py * R) * 1.25); const t = Math.pow(l, .9); return [Math.min(1, .62 + t * 1.0), Math.min(1, .18 + t * 1.12), Math.min(1, .02 + t * t * 1.0)]; }); return o.toDataURL('image/jpeg', .86);`);
await run('galaxy.jpg', `return small('galaxy', 1024, 1024);`);
// 土星环：沿半径的一条。宽 1024，右端是最外圈
await run('rings.jpg', `const i = $('rings'), [c, x] = cv(1024, 8); x.drawImage(i, 0, i.naturalHeight * .4, i.naturalWidth, 60, 0, 0, 1024, 8); return c.toDataURL('image/jpeg', .95);`);
// 从哈勃超深场里裁出 16 个真实的星系，拼成 4×4，边缘渐隐到黑色
const G = [[186, 688, 44], [777, 121, 38], [643, 142, 40], [676, 684, 46], [1183, 793, 66], [832, 745, 44], [687, 1205, 60], [127, 833, 32], [1270, 1234, 48], [783, 608, 28], [528, 147, 28], [490, 576, 28], [942, 686, 28], [958, 1418, 30], [450, 1023, 28], [813, 1005, 28]];
await run('galaxies.jpg', `const [c, x] = cv(768, 768), k = $('hudf').naturalWidth / 1600, T = 192; x.fillRect(0, 0, 768, 768); ${JSON.stringify(G)}.forEach(([X, Y, r], n) => x.drawImage($('hudf'), (X - r) * k, (Y - r) * k, 2 * r * k, 2 * r * k, n % 4 * T, Math.floor(n / 4) * T, T, T));
map(c, x, (r, g, b, X, Y) => { const u = (X % T) / T * 2 - 1, v = (Y % T) / T * 2 - 1, e = Math.hypot(u, v), f = Math.max(0, Math.min(1, (1 - e) / .45)), s = f * f * (3 - 2 * f), z = (w) => Math.max(0, w - .055) / .945 * s; return [z(r), z(g), z(b)]; }); return c.toDataURL('image/jpeg', .88);`);
await b.close();

// 亮星星表：每颗星 4 个 int16：赤经 × 90、赤纬 × 300、星等 × 1000、色指数 × 1000。只留肉眼能看到的（6.0 等以内），由亮到暗
const xml = await readFile(path.join(raw, 'stars.xml'), 'utf8'), bin = Buffer.from(xml.match(/<STREAM encoding="base64">([\s\S]*?)<\/STREAM>/)[1].replace(/\s/g, ''), 'base64');
const stars = [];
for (let p = 0; p < bin.length;) { const ra = bin.readDoubleBE(p), dec = bin.readDoubleBE(p + 8), v = bin.readFloatBE(p + 16), bv = bin.readFloatBE(p + 20), n = bin.readInt32BE(p + 24); p += 28 + n; if (Number.isFinite(v) && v <= 6 && Number.isFinite(ra)) stars.push([ra, dec, v, Number.isFinite(bv) ? bv : .5]); }
stars.sort((a, c) => a[2] - c[2]);
await writeFile(path.join(out, 'stars.bin'), Buffer.from(new Int16Array(stars.flatMap(([a, d, v, c]) => [Math.round(a * 90), Math.round(d * 300), Math.round(v * 1000), Math.round(Math.max(-1, Math.min(3, c)) * 1000)])).buffer));
console.log('stars.bin', stars.length, '颗，最亮：', stars[0]);
