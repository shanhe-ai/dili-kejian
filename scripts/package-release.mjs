// 把 dist/ 打包成面向老师的离线分发压缩包（写入 release/）：
//   release/dili-kejian-all.zip     完整版（初高中全套 20 套合集 + 100 个单知识点 + 总目录）
//   release/dili-kejian-junior.zip  初中版（01–11 共 11 套合集 + 51 个单知识点 + 初中目录）
//   release/dili-kejian-senior.zip  高中版（12–20 共 9 套合集 + 49 个单知识点 + 高中目录）
// 用纯 Node.js 生成标准 ZIP 并显式设置 UTF-8 标志位（Bit 11），确保 Windows / macOS / Linux 解压中文文件名不乱码。
import { createWriteStream } from 'node:fs';
import { access, mkdir, readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { deflateRawSync, crc32 as nativeCrc32 } from 'node:zlib';
import { readMeta, renderCatalog } from './catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'release');

// 兼容 Node 18/20 与 Node 22+ 的 CRC32
const crcTable = (() => {
  if (typeof nativeCrc32 === 'function') return null;
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  if (typeof nativeCrc32 === 'function') return nativeCrc32(buf) >>> 0;
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(date = new Date()) {
  const time = ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((date.getSeconds() >> 1) & 31);
  const dosDate = (((Math.max(1980, date.getFullYear()) - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31);
  return { time, dosDate };
}

async function writeZip(zipPath, entries) {
  const ws = createWriteStream(zipPath);
  const done = new Promise((ok, bad) => ws.once('finish', ok).once('error', bad));
  const writeBuf = (buf) => new Promise((ok, bad) => {
    if (ws.write(buf)) return ok();
    const onDrain = () => { ws.off('error', onErr); ok(); };
    const onErr = (e) => { ws.off('drain', onDrain); bad(e); };
    ws.once('drain', onDrain).once('error', onErr);
  });
  const { time, dosDate } = dosDateTime();
  const central = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const nameBuf = Buffer.from(name.replace(/\\/g, '/'), 'utf8');
    const deflated = deflateRawSync(raw, { level: 6 });
    const useDeflate = deflated.length < raw.length;
    const body = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;
    const sum = crc32(raw);

    // Local File Header（Flag = 0x0800 表示文件名严格按 UTF-8 编码）
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(time, 10);
    lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(sum, 14);
    lh.writeUInt32LE(body.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);

    await writeBuf(lh);
    await writeBuf(nameBuf);
    await writeBuf(body);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE((3 << 8) | 20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(time, 12);
    ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(sum, 16);
    ch.writeUInt32LE(body.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    ch.writeUInt32LE(offset, 42);

    central.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + body.length;
  }

  const cdStart = offset;
  let cdSize = 0;
  for (const b of central) {
    await writeBuf(b);
    cdSize += b.length;
  }

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(cdStart, 16);
  eocd.writeUInt16LE(0, 20);

  await writeBuf(eocd);
  ws.end();
  await done;
  return cdStart + cdSize + eocd.length;
}

function guideText(label, countSets, countPoints) {
  const lines = [
    `地理课件 · ${label}（共 ${countSets} 套合集，${countPoints} 个知识点）`,
    '====================================================',
    '',
    '一、怎么打开（非常重要）',
    '1. 请先把整个压缩包【完整解压】到电脑或 U 盘的文件夹里。',
    '   不要在压缩软件里面直接双击，否则点目录链接会打不开！',
    '2. 解压后，直接双击文件夹里的 index.html，即可看到按课本分册和章节排好的总目录。',
    '3. 全套课件纯离线运行，教室没有网络也能正常使用。',
    '',
    '二、文件夹里有什么',
    '- index.html               总目录页（推荐平时从这里进入）',
    '- 01-xxx.html 等           整章专题合集，包含该专题全部场景',
    '- 知识点/                  单个独立知识点文件，打开直达对应画面',
    '                           可直接拷进 U 盘，或在 PPT 里插入超链接跳转到单个 .html 文件',
    '',
    '三、教室大屏与浏览器提示',
    '- 推荐使用新版 Edge、Chrome 或 macOS Safari 打开。',
    '- 如果教室电脑用的是 360、QQ、搜狗等浏览器，请切换到“极速模式”。',
    '- 支持手指触控拖动、双指缩放、鼠标滚轮缩放，以及翻页笔上下翻页（方向键 / PageUp / PageDown）。',
    '- 左下角“立体图 / 平面图”按钮可一键切换三维演示与课本标准平面示意图。',
    '',
    '四、如果觉得好用，欢迎点个 Star 支持开源！',
    '- 本套课件由山禾完全免费开源（MIT 协议），如果您觉得对课堂教学有帮助，',
    '  欢迎有空时打开 GitHub 主页，点一下右上角的 ★ Star 支持作者，让更多地理老师看到：',
    '  https://github.com/shanhe-ai/dili-kejian',
    '- 也欢迎把这套课件分享给地理教研组的同事，或在 GitHub Issues 中提出改进建议。',
    '',
    '五、数据来源说明',
    '- 课件中的卫星影像、高程模型、气象与地震数据均来自 NASA、USGS、NOAA 等公开机构，',
    '  完整来源与许可说明见项目仓库的 SOURCES.md。',
    '',
  ];
  // UTF-8 BOM + CRLF：保证老旧 Windows 记事本与 macOS 文本编辑打开都不乱码
  return '\uFEFF' + lines.join('\r\n');
}

const EDITIONS = [
  { zip: 'dili-kejian-all.zip', folder: '地理课件-完整版', label: '初高中完整离线版', title: '地理课件 · 中学地理可视化课件', filter: () => true },
  { zip: 'dili-kejian-junior.zip', folder: '地理课件-初中版', label: '初中离线版（七至八年级）', title: '地理课件 · 初中地理可视化课件', filter: (d) => Number(d.slice(0, 2)) <= 11 },
  { zip: 'dili-kejian-senior.zip', folder: '地理课件-高中版', label: '高中离线版（必修一与选择性必修1）', title: '地理课件 · 高中地理可视化课件', filter: (d) => Number(d.slice(0, 2)) >= 12 },
];

async function main() {
  await access(path.join(distDir, 'index.html')).catch(() => {
    throw new Error('找不到 dist/index.html，请先运行 npm run build 打包课件');
  });
  await mkdir(outDir, { recursive: true });

  const dirs = (await readdir(path.join(root, 'courseware'), { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  const metas = await Promise.all(dirs.map(async (d) => ({ dir: d, meta: await readMeta(d, true) })));

  for (const ed of EDITIONS) {
    const picked = metas.filter(({ dir }) => ed.filter(dir));
    const entries = [];
    let pointCount = 0;

    const indexHtml = await renderCatalog({ filter: ed.filter, title: ed.title });
    entries.push({ name: `${ed.folder}/index.html`, data: indexHtml });

    for (const { meta } of picked) {
      const setBuf = await readFile(path.join(distDir, meta.output));
      entries.push({ name: `${ed.folder}/${meta.output}`, data: setBuf });
      for (const s of meta.scenes) {
        const soloBuf = await readFile(path.join(distDir, s.out));
        entries.push({ name: `${ed.folder}/${s.out}`, data: soloBuf });
        pointCount++;
      }
    }

    entries.splice(1, 0, { name: `${ed.folder}/使用说明.txt`, data: guideText(ed.label, picked.length, pointCount) });

    const target = path.join(outDir, ed.zip);
    const bytes = await writeZip(target, entries);
    console.log(`${path.relative(root, target)}  ${(bytes / 1048576).toFixed(2)} MB  (${picked.length} 套合集 + ${pointCount} 个知识点)`);
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
