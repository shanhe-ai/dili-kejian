// 世界地形图上不和大洋连通、又低于 0 米的格子：哪些是低于海平面的陆地，哪些是湖泊。纯计算，tests/02-map.test.mjs 会核对。
// 海拔低于 0 米不等于是海：吐鲁番盆地是陆地；贝加尔湖读到的是湖底的海拔，不是水深。
export const LOW = 1, LAKE = 2;
/** 每一处给一个落在里面的点 [名称, 纬度, 经度]，从这个点向四周找出连成一片的负值格子 */
export const SPOTS = {
  [LOW]: [['吐鲁番盆地', 42.8, 89.2], ['盖塔拉洼地', 29.7, 27.4], ['法尤姆洼地', 29.5, 30.7], ['阿法尔洼地', 14.1, 40.4], ['阿法尔洼地南段', 12.9, 41.1], ['阿尔及利亚和突尼斯交界的盐沼', 34.2, 6.2], ['约旦河谷', 31.9, 35.5], ['索尔顿湖周围', 33.1, -115.7], ['利比亚的洼地', 29.8, 19.7], ['利比亚的洼地', 29.1, 20.1], ['里海东边的洼地', 43, 54.4], ['里海东边的洼地', 42.9, 52.9], ['里海东南的低地', 39.5, 54.1], ['里海西南的低地', 39.7, 48.7], ['里海西南的低地', 40.1, 48.5], ['巴塔哥尼亚的洼地', -40.3, -65.4], ['巴塔哥尼亚的洼地', -49.5, -68.3]],
  [LAKE]: [['里海', 41.8, 50.8], ['里海东北部', 45.7, 55], ['里海东北部', 46.3, 54.8], ['里海东岸的海湾', 40.7, 53.5], ['贝加尔湖北段', 53.9, 108.4], ['贝加尔湖南段', 51.8, 105.2], ['贝加尔湖中段', 52.5, 106.3], ['苏必利尔湖', 47.7, -87.2], ['苏必利尔湖', 48.1, -89.1], ['苏必利尔湖', 47.9, -89.5], ['苏必利尔湖', 47.4, -85.3], ['苏必利尔湖', 47.2, -91.2], ['苏必利尔湖', 47.1, -89.7], ['密歇根湖', 44.5, -86.8], ['安大略湖', 43.6, -77.9], ['马拉开波湖', 9.7, -71.5]],
};
/** 洼地里的湖面：[名称, 南, 北, 西, 东] */
const WATER = [['死海', 31.2, 31.8, 35.4, 35.6], ['索尔顿湖', 33.2, 33.4, -116, -115.6]];
/** data 按行排列，第一行最北；left 是左边缘的经度。runs 是大湖占的格子：[行, 从 180°W 数起的列, 连续几格, …]。返回每格一个标记：0、LOW 或 LAKE */
export function classify({ data, w, h }, left, runs = []) {
  const c = new Uint8Array(w * h), col = (lon) => Math.floor((((lon - left) % 360) + 360) % 360 / 360 * w + 1e-6), row = (lat) => Math.floor((90 - lat) / 180 * h + 1e-6), near = [-1, 0, 1];
  for (const k of [LOW, LAKE]) for (const [, lat, lon] of SPOTS[k]) {
    const i0 = col(lon), j0 = row(lat), go = []; for (let r = 0; r < 4 && !go.length; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = (j0 + j) * w + (i0 + i + w) % w; if (!go.length && data[q] < 0 && !c[q]) { c[q] = k; go.push(q); } }
    while (go.length) { const q = go.pop(), i = q % w, j = (q - i) / w; for (const b of near) for (const a of near) { const y = j + b, p = y * w + (i + a + w) % w; if (y >= 0 && y < h && data[p] < 0 && !c[p]) { c[p] = k; go.push(p); } } }
  }
  for (const [, s, n, e0, e1] of WATER) for (let j = row(n); j < row(s); j++) for (let i = col(e0); i < col(e1); i++) if (c[j * w + i]) c[j * w + i] = LAKE;
  const s = Math.round((left + 180) / 360 * w); for (let n = 0; n < runs.length; n += 3) for (let i = 0; i < runs[n + 2]; i++) c[runs[n] * w + (runs[n + 1] + i - s + w) % w] = LAKE; // 水面高出海平面的大湖
  return c;
}
/** 着色用的高程：低于海平面的陆地按 1 米着色，用陆地最低一档的绿色 */
export const paintData = (data, c) => data.map((v, i) => (c[i] === LOW ? 1 : v));
/** 读数：u、v 是图上 0–1 的位置，e 是那里的海拔。数字取整到 50 米 */
export function reading({ data, w, h }, c, u, v, e) {
  const i = Math.round(u * (w - 1)), j = Math.round(v * (h - 1)); let k = c[j * w + i]; if (k === LAKE) return { kind: 'lake' };
  if (!k && e >= 0) for (const b of [-1, 0, 1]) for (const a of [-1, 0, 1]) { const y = j + b; if (y >= 0 && y < h && c[y * w + (i + a + w) % w] === LAKE) e = data[j * w + i]; } // 湖边的陆地只看自己这一格，不和湖底的高程混在一起
  const r = Math.round(e / 50) * 50; if (!k && r < 0 && data[j * w + i] >= 0) for (const b of [-1, 0, 1]) for (const a of [-1, 0, 1]) { const y = j + b; if (y >= 0 && y < h) k = k || c[y * w + (i + a + w) % w]; } // 洼地和湖泊的边上
  if (r < 0 && k === LAKE) return { kind: 'lake' }; return { kind: r >= 0 ? 'land' : k === LOW ? 'low' : 'sea', e: r + 0 || 0 };
}
