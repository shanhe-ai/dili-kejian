# 底座用法

共用课件底座（外壳、触控控件、旧浏览器兼容与打包脚本）说明。地球引擎的用法另见 [globe/README.md](globe/README.md)。

## 只演示，不出题

本套课件遵循“只演示、不出题”的教学原则：不做选择题、先猜再播放、判断题、配对比对错、对战、计分、计时。

- 进入一步就播放这一步的演示，或者给一个“播放”按钮。拖动、滑块、开关、切换都保留，画面给出结果，不判对错。
- 标题写这一步演示什么或得到什么结论，例如“北京日出的时候，伦敦还是黑夜”，不写问句。封面卡片上的说明（`question`）也一样。
- 外壳里没有选择题、计分和对战的接口。步骤里写 `guess` 不会有任何作用，`shell.game` 不存在，调用会报错。

## 命令（在项目根目录运行）

- `node scripts/build.mjs 02-map`：打包一个课件，只写它自己的产物，再更新目录页：
  - 合集 `dist/02-地图与地形图.html`
  - 每个场景一个文件 `dist/知识点/02-1 比例尺与缩放.html`，打开就进入该场景
  - 目录页 `dist/index.html`，按课本章节列出所有已经打包的文件。别的课件没写完会跳过并提示
  - 加 `--dev` 不压缩，便于调试。写错的参数会报错退出，什么都不打包；**不写课件名是打包全部**
  - 中途打断不会在 `dist/` 留下临时文件或写了一半的文件，但可能有的文件是新的、有的还是旧的，重新打包一次就好
- `node scripts/preview.mjs 02-map 5182`：本地预览，刷新即重新打包，不写 `dist/`。
- `npm test`：运行 `tests/*.test.mjs`。

### 开源组件的许可声明

成品里保留了 three.js 的版权行和 MIT 许可全文，写在每个 HTML 的末尾（不显示在画面上），交付时不要删掉。打包脚本按实际用到的 `node_modules` 包自动附上许可文件；以后新增组件也一样，找不到许可文件会报错。图片和数据素材的来源登记在各自的 `SOURCES.md`，不在这里。

## 新建一个课件

文件夹 `courseware/02-map/`，名字以编号开头。里面必须有 `course.json` 和 `index.js`。

### course.json

```json
{
  "title": "地图与地形图 · 初中地理可视化课件",
  "name": "地图与地形图",
  "output": "02-地图与地形图.html",
  "book": "七年级上册",
  "credit": "高程数据：NASA",
  "scenes": [
    { "name": "比例尺与缩放", "chapter": "第二章 地图", "section": "第一节 地图的阅读" }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `title` | 合集的网页标题，必填。写成“课件名 · 初中地理可视化课件”，高中课件写“高中地理可视化课件”；后半句也用作知识点文件的网页标题 |
| `output` | 合集文件名，必填 |
| `name` | 目录页上的课件名 |
| `book` | 哪一册，默认“七年级上册”。目录页的顺序：七年级上册、七年级下册、八年级上册、八年级下册、高中必修第一册、高中选择性必修1。册名要一字不差，其他写法排在最后 |
| `credit` | 素材来源，显示在目录页页脚 |
| `scenes` | 场景清单，个数和顺序必须与 `index.js` 一致。没有这一项就只打合集 |
| `scenes[].name` | 用作文件名，只能用汉字、数字、短横线和空格 |
| `scenes[].title` | 显示名，可省略；名字里要有顿号等标点时才写 |
| `scenes[].chapter`、`section` | 对应课本的章、节（初中按人教版 2024 版教材目录，高中按人教版 2019 版教材目录），两项都必填。带“第×章”“第×节”的按序号排；不带的（例如“跨学科主题学习”）排在后面；不分节的章，`section` 写这一章的名字 |
| `scenes[].book` | 这个场景属于哪一册，可省略，默认用课件的 `book`。一个课件跨两册时才写，合集会在两册里各列一次 |
| `scenes[].file` | 场景代码的位置，例如 `scenes/s1-scale.js`，用默认导出。写了它，知识点文件就不带别的场景和它们的素材，体积小很多；每个场景都写 |
| `omit` | 不需要的共用素材，见 [globe/README.md](globe/README.md)。写在最外层或某个场景里 |

### index.js

```js
import { createShell } from '../../shared/shell/shell.js';
import { button, player } from '../../shared/shell/ui.js';
const scene = {
  title: '场景名', question: '封面卡片上的一句说明',
  flat: (step) => '<svg viewBox="0 0 1260 912"></svg>', // “平面图”按钮显示的课本示意图
  steps: [
    { title: '标题，\n可换行', text: '<p>讲解</p>', enter() { shell.controls(button('按钮', () => {})); } },
    { title: '这一步的结论', text: '<p>讲解</p>', enter() { play(true); shell.controls(player('播放', true, play)); } }, // 进入就播放，按钮可以暂停
  ],
};
const play = (on) => { /* 开始或暂停动画 */ };
const shell = createShell({ title: '课件名', subtitle: '七年级上册 第二章', credit: '素材来源', scenes: [scene] });
shell.start();
```

`import` 的 js、css、jpg、png、webp、svg、bin 都会内嵌进单个 HTML（图片和 bin 得到 data: 网址），页面禁止一切网络请求。

## 场景

照着 `courseware/01-earth/` 写：`index.js` 把外壳和画面接起来，`common.js` 放共用部件，`scenes/` 一个场景一个文件。`scenes/s4-spin.js` 的长度和结构最适合当样板。

- 场景：`{ title, card, question, flat, onFlat, enter, leave, steps }`
  - `question`：封面卡片上的一句说明，写这个场景演示什么，不写问句
  - `card`：封面卡片上的名字，可以带 `<br>`；省略时用 `title`
  - `flat(step)` 返回平面图的 SVG。要自己处理切换时，写 `flat: true` 和 `onFlat(v)`
- 步骤：`{ title, text, enter }`。`title` 用 `\n` 换行，一行不超过 10 个字；`text` 是 HTML；`enter()` 可以返回一个函数，离开这一步时调用
- 单个知识点文件只带一个场景，所以场景之间不要互相依赖，准备工作写在自己的 `enter` 里

## 外壳 shell

| 用法 | 作用 |
|---|---|
| `shell.controls(...元素)` | 换掉左下方的控件 |
| `shell.canvasLayer`、`shell.stageUi` | 放画布；放演示区里的浮层 |
| `shell.labels`、`shell.on('labels', f)` | “地名”开关的状态和变化 |
| `shell.on('reset', f)`、`shell.on('layout', f)` | 点了“重置”；窗口大小或版面变了 |
| `shell.setFlat(v)`、`shell.redrawFlat()` | 切换平面图；重画平面图 |
| `createShell({ onCover, beforeStep })` | 回到封面时；每一步开始前（用来清理上一步的东西） |
| `createShell({ labelsName: '标注' })` | 改“地名”按钮的名字，给画面上没有地名的课件用。不写就是“地名” |

控件都在 `shell/ui.js`，尺寸已经满足触控要求：

- `button(文字, 点击, { kind: 'primary', icon, color })`，一屏只放一个 `primary`
- `toggle(文字, 初值, 变化, 选项)`，用 `.put(v)` 改状态
- `player(文字, 初值, 变化, 选项)`：播放按钮，播放时自动变成“暂停”。拖动或点了别的按钮要停下来时，用 `.put(false)` 改状态
- `segmented([[值, 文字], …], 初值, 变化)`
- `slider({ label, min, max, step, value, format, ticks, marks, ends, onInput })`，`marks: [[值, 文字], …]` 把文字写在刻度正下方
- `grid(列数, ...元素)`、`readout(名称, 值, { unit })`、`tip(html)`、`h(标签, 属性, ...子元素)`

颜色、字号、间距用 `shell/tokens.css` 的变量，长度写 `rem`：1080p 下 1rem = 10px，随屏幕缩放。左边 60rem 是讲解栏，底部 10.8rem 是操作条，其余是演示区。

左栏放不下时不会报错，也不会滚动，要自己看一遍每一步：

- 讲解文字和控件加起来太高时，最下面的控件会被底部操作条盖住。删短文字，或者把一部分控件移到演示区
- 数字框并排放两列（`.readout.pair`）时数字不换行，太长会撑出左栏。每个数字连单位最多 5 个汉字宽左右，更长就改成上下放

## 兼容旧浏览器和 Mac

- 脚本和样式只用 Chrome 80 和 Safari 15 都支持的写法。`shell/compat.js` 已补上 `replaceChildren`、`at`、`Object.hasOwn`、`replaceAll`、`structuredClone`，由外壳最先导入。
- CSS 不用 `inset`、`aspect-ratio`、flex 的 `gap`（网格用 `grid-gap`）、`:has()`、嵌套写法。
- 点和拖用 Pointer Events，鼠标、触控板、手指都能用。地球引擎已经支持双指捏合、滚轮和触控板缩放；自己的画面要缩放时用 `shell/input.js` 的 `wheelZoom(画布, (倍数) => {})`，触摸屏的双指捏合自己用 Pointer Events 处理。
- 全屏按钮外壳已经处理。浏览器太旧或 3D 启动失败时的中文提示也由打包脚本和外壳给出。
- 窗口不是 16:9 时，`rem` 按较紧的一边算，控件不会出界；画面内容要自己按 `shell.on('layout')` 重新摆。

## 无界面检查

```js
import { open } from '../../../scripts/browser.mjs'; // 按自己的位置改路径
const b = await open('dist/02-地图与地形图.html', { width: 1920, height: 1080 });
await b.tapText('下一步');                    // 按文字点按钮
await b.until('document.querySelector(".dots .on")'); // 等到条件成立，不要固定等几秒
console.log(await b.evaluate('document.title'));
await b.shot('/某个临时目录/1.jpg', .5);         // 截图，缩小一半
console.log(b.errors, b.requests);            // 报错；发出的请求（只应有打开的文件本身）
await b.close();
```

**一个脚本一次只开一个浏览器，不要并行。** 一个环境跑完、`close()` 以后再开下一个；不要用 `Promise.all`、`&` 或几个脚本同时跑。检查在当前这一轮里跑完，不要放到后台就结束。

**全机限流。** 整台电脑同时最多开 4 个检查浏览器，所有并发进程合起来算。满了 `open()` 会自动排队，每 15 秒打印一行“排队等浏览器名额，已等 X 秒”，这不是卡死；等满 8 分钟还没轮到就报错。

- 给检查命令留足超时：在原来要用的时间上再加几分钟，最多 10 分钟。检查多就分成几条命令跑
- 一个浏览器最多开 20 分钟，到时会被自动关掉，名额让给别人
- 调上限：把数字写进 `/tmp/courseware-browsers/limit`，之后的每次 `open()`（包括正在排队的）立即按新数字算，已经开着的不受影响。环境变量 `COURSEWARE_BROWSERS` 优先于这个文件
- `/tmp/courseware-browsers/` 里 `run-*` 是正在用的，`wait-*` 是在排队的，不用手动清理

**日常看画面用 `scale: .5`**：`open(文件, { scale: .5 })`。版面和点击坐标不变，渲染的像素约为四分之一，截图是 960×540。文字会变糊，看小字、线条粗细和最终验收时用默认的 `scale: 1`。

脚本正常结束、报错、被中断或被强行结束，浏览器都会跟着退出。脚本如果自己卡住不退出，浏览器也会一直开着，所以等待要有时限（`until` 自带），跑完看一眼脚本有没有结束。不要绕过 `open` 自己启动 Chrome。

还有 `tap(x, y)`、`drag(x0, y0, x1, y1)`、`pinch(x, y, 起始距离, 结束距离)`、`wheel(x, y, 滚动量)`。`open` 的其他选项：

- `browser: 'webkit'`（Safari 的内核）：已经装好，直接用。只用鼠标操作。这是近似检查，不等于真的 Safari
- `browser: 'firefox'`：没有安装，不要用
- `touch: false`：在 Chrome 里只用鼠标操作
- `init: OLD_CHROME`（同一文件导出）：近似模拟 Chrome 80
