// 把岩石标本照片的纯色背景去掉，裁到标本大小，存成带透明的 webp。
// 用法：node courseware/19-rock-cycle/tools/cutout.mjs 输入.jpg,输出.webp[,容差=34,边长=640,洞的x,洞的y,保留区]（逗号隔开；洞是标本中间透出底色的地方，位置用 0–1 的比例，没有洞写 0,0；
// 保留区是一圈折线点 "x y x y …"，单位是输入图的像素，圈里一定算标本，用在标本过曝、和白底分不开的地方）
import { open } from '../../../scripts/browser.mjs'; import { readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path';
const jobs = process.argv.slice(2).map((s) => s.split(',')); const page = path.join(tmpdir(), `cutout-${process.pid}.html`); writeFileSync(page, '<!doctype html><title>x</title>');
const b = await open(page, { width: 400, height: 300 });
for (const [src, dst, tol = 34, side = 640, hx = 0, hy = 0, keep = ''] of jobs) {
  const url = 'data:image/jpeg;base64,' + readFileSync(src).toString('base64');
  const out = await b.evaluate(`(async () => {
    const im = new Image(); im.src = ${JSON.stringify(url)}; await im.decode(); const W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, W, H), d = D.data, bg = new Uint8Array(W * H), q = [];
    const T = ${tol}, dist = (i, j) => Math.hypot(d[i*4]-d[j*4], d[i*4+1]-d[j*4+1], d[i*4+2]-d[j*4+2]), M = 14;
    const med = (f) => { const a = []; for (let x = M; x < W - M; x += 5) { a.push(f(x, M), f(x, H - M - 1)); } for (let y = M; y < H - M; y += 5) a.push(f(M, y), f(W - M - 1, y)); a.sort((p, r) => p - r); return a[a.length >> 1]; };
    const B = [0, 1, 2].map((k) => med((x, y) => d[(y * W + x) * 4 + k])), off = (i) => Math.hypot(d[i*4]-B[0], d[i*4+1]-B[1], d[i*4+2]-B[2]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < M || y < M || x >= W - M || y >= H - M) { const i = y * W + x; bg[i] = 1; if (x === M - 1 || y === M - 1 || x === W - M || y === H - M) q.push(i); }
    const K = ${JSON.stringify(keep.split(' ').filter(Boolean).map(Number))}, kc = document.createElement('canvas'); kc.width = W; kc.height = H; const kg = kc.getContext('2d'); if (K.length) { kg.beginPath(); for (let i = 0; i < K.length; i += 2) kg.lineTo(K[i], K[i + 1]); kg.fill(); } const kd = kg.getImageData(0, 0, W, H).data, kept = (i) => kd[i * 4 + 3] > 127;
    if (${hx}) { const r = 30, cx = W * ${hx} | 0, cy = H * ${hy} | 0; for (let y = cy - r; y < cy + r; y++) for (let x = cx - r; x < cx + r; x++) { const i = y * W + x; if (!bg[i] && off(i) < T) { bg[i] = 1; q.push(i); } } }
    while (q.length) { const i = q.pop(), x = i % W; for (const j of [i - 1, i + 1, i - W, i + W]) { if (j < 0 || j >= W * H || bg[j] || Math.abs(j % W - x) > 1) continue; if (off(j) < T && !kept(j)) { bg[j] = 1; q.push(j); } } }
    // 只留最大的一块
    const id = new Int32Array(W * H); let best = 0, bn = 0, n = 0; for (let s = 0; s < W * H; s++) if (!bg[s] && !id[s]) { n++; let m = 0; const st = [s]; id[s] = n; while (st.length) { const i = st.pop(); m++; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !bg[j] && !id[j]) { id[j] = n; st.push(j); } } if (m > bn) { bn = m; best = n; } }
    const a = new Float32Array(W * H); for (let i = 0; i < W * H; i++) a[i] = id[i] === best ? 1 : 0; const R = 2, o = new Float32Array(W * H);
    for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { let s = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) s += a[(y + v) * W + x + u]; s /= 25; o[y * W + x] = Math.max(0, Math.min(1, (s - .55) / .4)); }
    let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let i = 0; i < W * H; i++) { d[i * 4 + 3] = o[i] * 255; if (o[i] > .5) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } g.putImageData(D, 0, 0);
    const w = x1 - x0 + 9, h = y1 - y0 + 9, k = Math.min(1, ${side} / Math.max(w, h)), e = document.createElement('canvas'); e.width = w * k; e.height = h * k; const G = e.getContext('2d'); G.imageSmoothingQuality = 'high'; G.drawImage(c, x0 - 4, y0 - 4, w, h, 0, 0, w * k, h * k); return e.toDataURL('image/webp', .86);
  })()`);
  writeFileSync(dst, Buffer.from(out.split(',')[1], 'base64')); console.log(dst, Math.round(out.length * .75 / 1024) + ' KB');
}
await b.close();
