// 分层设色：颜色带、晕渲、画成底图。不依赖 three。
/** 地图册习惯的分层设色：深海深蓝、浅海浅蓝、平原绿、丘陵黄绿、高处黄到褐。levels 是分界，colors 比 levels 多一个 */
export const ATLAS = {
  levels: [-6000, -4000, -2000, -200, 0, 200, 500, 1000, 2000, 3000, 5000],
  colors: ['#3d78b8', '#5b97cf', '#82b6e0', '#a9d1ee', '#d2e9f7', '#7dbb6e', '#b9d98a', '#f3ecaa', '#ecc982', '#d59f62', '#b5754a', '#8c5140'],
};
export const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const bandOf = (bands, h) => { let i = 0; while (i < bands.levels.length && h >= bands.levels[i]) i++; return i; };
export const tintOf = (bands, h) => bands.colors[bandOf(bands, h)];

/** 画一张底图 canvas：分层设色加晕渲（光从左上方来）。bands 省略时只画晕渲；relief 是晕渲的竖直夸大，0 为不画 */
export function tintCanvas(field, { bands = null, relief = 1, strength = .6, w = field.w, h = Math.round(w * field.height / field.width), paper = '#fbfaf4' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), o = im.data;
  const cols = (bands ? bands.colors : [paper]).map(rgb), sx = field.width / w, sy = field.height / h, rx = Math.max(sx, field.dx);
  const lx = -.5, ly = -.5, lz = Math.SQRT1_2;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) {
    const x = (i + .5) * sx, y = (j + .5) * sy, col = cols[bands ? bandOf(bands, field.at(x, y)) : 0]; let s = 1;
    if (relief) { const [a, b] = field.grad(x, y, rx), p = -a * relief, q = -b * relief; s = 1 + strength * ((p * lx + q * ly + lz) / Math.sqrt(p * p + q * q + 1) / lz - 1); }
    o[k] = col[0] * s; o[k + 1] = col[1] * s; o[k + 2] = col[2] * s; o[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
