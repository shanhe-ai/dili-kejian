// 气候数据的读取和判断。不依赖浏览器和 three，可以在 Node 里测试。
export const TYPES = [null,
  { name: '热带雨林气候', zone: '热带', c: '#1f8a4c' },
  { name: '热带草原气候', zone: '热带', c: '#c9c23a' },
  { name: '热带季风气候', zone: '热带', c: '#7cc24f' },
  { name: '热带沙漠气候', zone: '热带', c: '#f0a868' },
  { name: '亚热带季风和湿润气候', zone: '亚热带', c: '#f07a4a' },
  { name: '地中海气候', zone: '亚热带', c: '#c069c9' },
  { name: '温带季风气候', zone: '温带', c: '#3fb0c4' },
  { name: '温带大陆性气候', zone: '温带', c: '#ecdfa2' },
  { name: '温带海洋性气候', zone: '温带', c: '#9ad0ff' },
  { name: '寒带气候', zone: '寒带', c: '#cfdcf0' },
  { name: '高原山地气候', zone: '', c: '#94806c' },
];
export const T_W = 1800, T_H = 900;
export function unpackTypes(b) { const o = new Uint8Array(T_W * T_H); let k = 0; for (let i = 0; i < b.length; i += 2) { o.fill(b[i], k, k + b[i + 1]); k += b[i + 1]; } return o; }
/** 某地的气候类型编号；海上返回 0。near：找不到时在附近几格里找（海岸线） */
export function typeAt(map, lat, lon, near = 0) {
  const r0 = Math.min(T_H - 1, Math.max(0, Math.floor((90 - lat) * 5))), c0 = Math.floor((((lon + 180) % 360 + 360) % 360) * 5);
  for (let d = 0; d <= near; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== d) continue;
    const r = r0 + i; if (r < 0 || r >= T_H) continue; const v = map[r * T_W + (c0 + j + T_W) % T_W]; if (v) return v;
  }
  return 0;
}

/** 1° 网格的逐月气温和降水 */
export function climateGrid(b) {
  const N = 180 * 360, idx = new Int32Array(N).fill(-1); let n = 0;
  for (let i = 0; i < N; i++) if (b[i >> 3] & (128 >> (i & 7))) idx[i] = n++;
  const base = N / 8;
  return (lat, lon, near = 1) => {
    const r0 = Math.min(179, Math.max(0, Math.floor(90 - lat))), c0 = Math.floor(((lon + 180) % 360 + 360) % 360);
    for (let d = 0; d <= near; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== d || r0 + i < 0 || r0 + i > 179) continue;
      const k = idx[(r0 + i) * 360 + (c0 + j + 360) % 360]; if (k < 0) continue;
      const g = (m) => b[base + m * n + k];
      return { temp: Array.from({ length: 12 }, (_, m) => g(m) * .5 - 70), rain: Array.from({ length: 12 }, (_, m) => Math.round(Math.pow(g(m + 12) / 255, 2) * 1200)) };
    }
    return null;
  };
}

/** 1991—2020 年各月平均的近地面风和气温，2.5° 网格。month：0–11，可以是小数 */
export function windField(b) {
  const s = new Int8Array(b.buffer, b.byteOffset, b.length), N = 73 * 144, K = [.12, .12, .5];
  const cell = (k, m, i, j) => s[(k * 12 + m) * N + i * 144 + j];
  const at = (k, month, lat, lon) => {
    const m = ((month % 12) + 12) % 12, m0 = Math.floor(m), m1 = (m0 + 1) % 12, fm = m - m0;
    const y = Math.min(71.999, Math.max(0, (90 - lat) / 2.5)), x = ((lon % 360 + 360) % 360) / 2.5, i = Math.floor(y), j = Math.floor(x) % 144, q = (j + 1) % 144, fy = y - i, fx = x - Math.floor(x);
    const one = (mm) => (cell(k, mm, i, j) * (1 - fx) + cell(k, mm, i, q) * fx) * (1 - fy) + (cell(k, mm, i + 1, j) * (1 - fx) + cell(k, mm, i + 1, q) * fx) * fy;
    return (fm ? one(m0) * (1 - fm) + one(m1) * fm : one(m0)) * K[k];
  };
  return { u: (m, la, lo) => at(0, m, la, lo), v: (m, la, lo) => at(1, m, la, lo), t: (m, la, lo) => at(2, m, la, lo) };
}

export const sum = (a) => a.reduce((x, y) => x + y, 0), avg = (a) => sum(a) / a.length;
export const hi = (a) => a.indexOf(Math.max(...a)), lo = (a) => a.indexOf(Math.min(...a));
export const spread = (a) => Math.max(...a) - Math.min(...a);

/**
 * 按课本对四种典型类型的描述判断。界线是为操作方便定的，从简；其余情况不硬套名称。
 * 返回 { type, heat, rain }：type 是类型编号或 0；heat、rain 是两步读图得到的描述
 */
export function judge(T, R) {
  const a = Math.min(...T), b = Math.max(...T), dry = R.filter((r) => r < 60).length, total = sum(R), top = hi(R), share = total ? sum(R.slice(4, 9)) / total : 0;
  const heat = b < 10 ? '气温终年很低' : a >= 18 ? '全年高温' : a < 0 && b >= 20 && hi(T) >= 4 && hi(T) <= 8 ? '夏季高温，冬季寒冷' : a < 0 ? '冬季寒冷' : '冬季不冷';
  const rain = total < 250 ? '全年降水很少' : dry === 0 && total >= 1500 ? '全年多雨' : dry >= 3 && Math.max(...R) >= 100 && a >= 18 ? '有明显的干湿两季' : share >= .6 && top >= 5 && top <= 7 ? '降水集中在夏季' : '降水没有明显集中';
  let type = 0;
  if (b < 10) type = 10;
  else if (a >= 18 && dry === 0 && total >= 1500) type = 1;
  else if (a >= 18 && dry >= 3 && Math.max(...R) >= 100 && total >= 500) type = 2;
  else if (heat === '夏季高温，冬季寒冷' && rain === '降水集中在夏季' && Math.max(...R) >= 100) type = 7;
  return { type, heat, rain };
}
/** 四种典型类型，描述照课本 */
export const TYPICAL = [
  { id: 1, place: 'singapore', where: '赤道附近', say: '全年高温多雨', plant: '植物常绿' },
  { id: 2, place: 'bamako', where: '热带雨林气候区的南北两侧', say: '终年高温，有明显的干湿两季', plant: '高草稀树' },
  { id: 7, place: 'beijing', where: '温带地区，亚欧大陆东部', say: '夏季高温多雨，冬季寒冷干燥，四季分明', plant: '落叶阔叶林' },
  { id: 10, place: 'barrow', where: '极圈以内', say: '气温很低', plant: '常被冰雪覆盖' },
];
export const PLACE = {
  singapore: '新加坡', pontianak: '坤甸（印度尼西亚）', belem: '贝伦（巴西）', bamako: '巴马科（马里）', kano: '卡诺（尼日利亚）', tindal: '廷德尔（澳大利亚北部）', beijing: '北京', harbin: '哈尔滨', seoul: '首尔（韩国）',
  barrow: '巴罗（美国阿拉斯加）', dikson: '迪克森（俄罗斯）', resolute: '雷索卢特（加拿大）',
};
/** 海拔每升高 100 米，气温约下降 0.6 ℃ */
export const LAPSE = .6;
export const cooler = (t, meters) => t - meters / 100 * LAPSE;
