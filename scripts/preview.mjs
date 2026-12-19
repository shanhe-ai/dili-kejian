// 用法：node scripts/preview.mjs 01-earth [端口]
// 每次刷新页面都会重新打包（不写 dist/），只监听本机。
import http from 'node:http';
import { buildCourse } from './build.mjs';

const [name = '01-earth', port = '5180'] = process.argv.slice(2);
http.createServer(async (req, res) => {
  if (req.url.split('?')[0] !== '/') { res.writeHead(404).end(); return; }
  try {
    const { html } = await buildCourse(name, { dev: true, solos: false });
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(html);
  } catch (e) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end(String(e.message || e));
  }
}).listen(Number(port), '127.0.0.1', () => console.log(`预览：http://127.0.0.1:${port}/`));
