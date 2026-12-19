// 写 8 位 RGB 的 PNG。只在开发时用，不进成品。
import { deflateSync } from 'node:zlib';
const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, d.length + 8)), d.length + 8); return b; };
export function png(w, h, rgb) {
  const R = w * 3, raw = Buffer.alloc((R + 1) * h), z = new Uint8Array(R), row = [0, 1, 2, 3, 4].map(() => new Uint8Array(R));
  for (let y = 0; y < h; y++) {
    const c = rgb.subarray(y * R, y * R + R), u = y ? rgb.subarray((y - 1) * R, y * R) : z; let best = 0, bs = Infinity;
    for (let f = 0; f < 5; f++) { let s = 0; const o = row[f]; for (let i = 0; i < R; i++) { const a = i > 2 ? c[i - 3] : 0, b = u[i], d = i > 2 ? u[i - 3] : 0; let p = 0; if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1; else if (f === 4) { const e = a + b - d, A = Math.abs(e - a), B = Math.abs(e - b), C = Math.abs(e - d); p = A <= B && A <= C ? a : B <= C ? b : d; } const v = (c[i] - p) & 255; o[i] = v; s += v < 128 ? v : 256 - v; } if (s < bs) { bs = s; best = f; } }
    raw[y * (R + 1)] = best; raw.set(row[best], y * (R + 1) + 1);
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
