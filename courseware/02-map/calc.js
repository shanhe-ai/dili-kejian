// 比例尺和方向的换算。纯计算，tests/02-map.test.mjs 会核对。
import { num } from './common.js';
const R = Math.PI / 180;
/** 图幅宽（厘米）。场景 1 把屏幕上的图当作 24 厘米宽的纸质地图 */
export const CM = 24;
/** 图幅宽 w 千米时的比例尺分母，保留两位有效数字左右 */
export const den = (w) => { const d = w * 1e5 / CM, p = Math.pow(10, Math.max(0, Math.floor(Math.log10(d)) - 1)); return Math.round(d / p) * p; };
/** 米 → 好读的距离 */
export const dist = (m) => (m >= 9950 ? `${num(m / 1000)} 千米` : m >= 1000 ? `${+(m / 1000).toFixed(1)} 千米` : `${num(m / 10) * 10 || 0} 米`);
const DIR = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'];
/** 方位角（从北顺时针，度）→ 八个方向。偏差在 5° 以内才叫正北、正东、正南、正西，其余按所在的象限叫东北、东南、西南、西北 */
export const dirOf = (a) => { const d = ((a % 360) + 360) % 360, q = Math.round(d / 90); return Math.abs(d - q * 90) <= 5 + 1e-6 ? DIR[q % 4 * 2] : DIR[Math.floor(d / 90) * 2 + 1]; };
/** 图面上从 a 指向 b 的角度，向上为 0，顺时针；坐标 y 向下 */
export const bearing = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) / R;
/** 以极点为中心的图：圆心是极点，离圆心的远近按纬度等分，边缘是 EDGE 纬度。s = 1 是北极图（经度向东为逆时针，0° 经线朝下），s = −1 是南极图（顺时针，0° 经线朝上） */
export const EDGE = 40;
export const project = (lat, lon, s) => { const r = (90 - s * lat) / (90 - EDGE), a = lon * R; return [r * Math.sin(a), s * r * Math.cos(a)]; };
export const unproject = (x, y, s) => ({ lat: s * (90 - Math.hypot(x, y) * (90 - EDGE)), lon: Math.atan2(x, s * y) / R });
