# 地形引擎用法

把一块高程数据画成立体地形或平面地形图：等高线、分层设色、影像、水面、剖切、标注、镜头和触控。

| 文件 | 内容 | 依赖 three |
|---|---|---|
| `field.js` | 高程场：读数、坡度、等高线、剖面、山峰、鞍部 | 否，可在 Node 里测试 |
| `tint.js` | 分层设色的颜色，画成底图 canvas | 否 |
| `map.js` | 等高线地形图和比例尺（SVG） | 否 |
| `view.js`、`shaders.js` | 三维地形台 | 是 |

坐标一律用米：`x` 从左边缘向东，`y` 从上边缘向南，原点在左上角。海拔也用米。

## 高程场

```js
import { loadField } from '../../shared/terrain/field.js';
import url from './assets/mountain.png';
const f = await loadField(url, { base: 1462, unit: .1, width: 4600 }); // width、height 是实地边长（米）
```

PNG 的编码：海拔 = `base + (R × 256 + G) × unit`。生成方法见 `courseware/02-map/tools/prepare.py` 的 `pack()`。

| 用法 | 返回 |
|---|---|
| `f.at(x, y)`、`f.slope(x, y, r)`、`f.grad(x, y, r)` | 海拔；坡度（度）；向东、向南每米升高多少 |
| `f.profile([x0, y0], [x1, y1], 份数)` | 剖面 `[{ d, x, y, h }]`，`d` 是离起点的距离 |
| `f.contour(海拔, { tol, minLen })` | `[{ pts, closed, len }]`，沿线前进时高处在右手边 |
| `f.contours(等高距, …)` | `[{ level, lines }]` |
| `f.peaks(半径)`、`f.pass(a, b)` | 局部最高点；两点之间的鞍部 `{ x, y, h }` |

## 平面图

```js
import { contourSvg, scaleBar } from '../../shared/terrain/map.js';
import { ATLAS, tintCanvas } from '../../shared/terrain/tint.js';
const { svg } = contourSvg(f, { size: 1000, step: 100, bold: 500, font: 26 }); // 放进 <svg viewBox="0 0 1000 1000">
const canvas = tintCanvas(f, { bands: ATLAS, relief: 1, strength: .5, w: 1000 }); // 分层设色加晕渲
```

`bands` 是 `{ levels: [分界…], colors: [颜色…] }`，颜色比分界多一个，最多 12 个分界。`ATLAS` 是地图册习惯的海陆配色，从 −6000 米到 5000 米。`relief` 是晕渲用的竖直夸大倍数，大范围地形要调到几十。

## 三维地形台

```js
import { createTerrainView } from '../../shared/terrain/view.js';
const view = createTerrainView(shell);             // 外壳建好以后再建，整个课件只建一个
view.setField(f, { exag: 1, base: 1400, floor: 1240 });
view.setImage(await view.loadImage(影像网址));       // 可省略
view.show(true);                                     // 离开场景时 view.show(false)
view.look({ image: 1, tint: 0, line: .8 });
view.home({ az: -24, el: 36, fit: .92 });
```

每一步开始前调用 `view.clear()`，它会清掉上一步加的线、标注、监听和剖切。

| 用法 | 说明 |
|---|---|
| `setField(f, { exag, base, floor, bands })` | 换地形。`exag` 竖直夸大倍数；`base` 画面零点的海拔；`floor` 底座底面的海拔 |
| `look({…}, 秒)` | 渐变外观：`image` 影像、`tint` 分层设色、`line` 等高线、`lineMin`、`lineMax` 只画这个海拔范围的等高线、`water` 水面、`level` 水位、`exag`、`base`、`floor`、`dim` 明暗、`mark` 加 `markAt` 描出某条等高线 |
| `home({…}, 秒)`、`view({…}, 秒)` | 镜头。`home` 会成为“重置”的目标。`az` 0 是从南往北看，正数绕到东边；`el` 俯角；`fit` 大小；`tx ty tz` 看向哪里；`offX offY` 在画面上平移（rem）；俯视平面图用 `{ az: 0, el: 90, fov: 4 }`，近似平行投影 |
| `setInset({ left, right, top, bottom, rightPart })` | 演示区四周留白（rem），用来给旁边的平面图让位 |
| `setCut(a, b)`、`setCut(null)` | 沿 a、b 的竖直面切开，去掉前进方向右手边的一半 |
| `line([[x, y, 海拔], …], { color, width, through, dashed })` | 空间里的线，海拔省略则贴地；返回 `.set() .show() .grow() .remove()` |
| `contourLayer(海拔, { color, width })` | 一整层等高线，可以用 `.at(高度)` 上下移动 |
| `label({ text, x, y, e, cls, color, through })` | 标注，样式类沿用外壳的 `up`、`dot`、`tag`、`strong`。`place: true` 的受“地名”开关控制 |
| `drape(canvas, 不透明度)` | 在地面上盖一层画，铺满整幅图 |
| `onTap(f)`、`pick(屏幕x, 屏幕y)` | 点到的位置 `{ x, y, h }`，没点到是 `null` |
| `grab({ xy, move, start, end, reach })` | 可以拖的东西。`xy()` 返回它在屏幕上的位置 |
| `tween(名字, 秒, f)`、`tick(f)`、`onFrame(f)` | 动画；每帧调用 |
| `add(three物体)`、`world(x, y, 海拔)`、`Y(海拔)` | 加自定义物体；换算成画面坐标（地形长边是 2） |
| `uniforms.uStep`、`uBold`、`uLineCol` | 等高距、粗线间隔、线的颜色。改过之后记得改回来 |

拖动旋转、双指捏合、滚轮缩放都已做好；`view.rig.drag = false` 可以关掉。连续卡顿时会自动降低分辨率。

## 注意

- 竖直方向夸大时，画面上要注明倍数。
- 高程网格不超过 512 × 512，集成显卡才流畅。
- 用法示例：`courseware/02-map/mountain.js` 和 `scenes/s4-contour.js`。
