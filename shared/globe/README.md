# 地球引擎用法

3D 地球渲染与交互引擎。接入方式参考 `courseware/01-earth/index.js`：

```js
import { createShell, fatal } from '../../shared/shell/shell.js';
import { createStage } from '../../shared/globe/stage.js';
let stage;
const shell = createShell({ title: '海陆与板块', scenes: [/* … */], beforeStep: () => stage.clear() });
createStage(shell).then((s) => { stage = s; shell.start(); }).catch((e) => { console.error(e); fatal('3D 画面没能启动。'); });
```

地球本身固定不动，转的是镜头：`stage.rig.lon` 减小，画面上就是地球自西向东转。凡是加到地球上的东西都跟着地球走。**在一个步骤里加的东西，离开这一步时由 `stage.clear()` 全部撤掉**，不用自己清理。

## 镜头和外观

- `stage.home({ lat, lon, roll, fit, offX, offY })`：这一步的默认视角，“重置”会回到这里。`fit` 是地球直径占演示区短边的比例，`roll` 是地轴在画面上的倾角。
- `stage.view({ … }, 秒)`：把镜头移过去。`stage.rig.wide = 1.35`：画面内容比地球宽时（右边还有箭头之类）设宽高比，窄窗口上会自动缩小。
- `stage.base({ uGrid, uLight, uBands, uSeason, uDim })`：经纬网、昼夜、五带着色、1 月影像、明暗，都是 0–1；没写到的恢复默认。`stage.look({ … }, 秒)` 只改写到的。
- `stage.unfold(true)`：展开成平面地图。接到“平面图”按钮：场景写 `flat: true, onFlat: (v) => stage.unfold(v)`。
- `stage.globe.setCenterLon(150)` 后调用 `stage.rebuild()`：换平面地图的中央经线。
- `stage.label({ text, lat, lon, cls })`、`stage.line({ lat } 或 { lon })`、`stage.axis()`、`stage.sun()`。
- `stage.tween(名称, 秒, (t) => {})`、`stage.tick((dt) => {})` 每帧调用、`stage.onTap((ll) => {})` 点到的经纬度（没点到地球时是 null）。

## 叠加数据

下面这些在展开、换中央经线、切成半球时都自动跟着走。地图数据一律用等距圆柱投影：左边缘 180°W，右边缘 180°E，上边缘 90°N。

### 颜色图层（气温、降水、气候类型、海底地形）

```js
import tempUrl from './assets/temp_july.png';
const t = stage.layer(tempUrl, { opacity: .8 });   // 图片网址或 canvas；图片透明的地方露出底图
t.fade(0, 1);                                      // 渐变透明度；另有 show(v)、set(新图)、remove()
```

- 贴在底图上面、经纬网下面。最多同时 4 层。1 月换 7 月：放两层，一层 `fade(0)`，一层 `fade(.8)`。
- `filter: 'nearest'`：分类图（气候类型）用，颜色之间不混合。`relief: .6`：透出底图的地形明暗。
- 用 canvas 现画（从数据网格上色）：画完传进来；以后改了内容，调用 `t.update()`。
- 图片建议 2048×1024，最大 4096×2048。进入步骤就要立即看到时，先在 `index.js` 里 `await stage.preload([tempUrl])`；用了 `filter: 'nearest'` 的写 `stage.preload([url], 'nearest')`。

### 换底图

```js
stage.baseMap(reliefUrl);                  // 离开步骤时恢复卫星影像；raw: false 会像卫星影像那样提亮
await createStage(shell, { maps: { day } }); // 整个课件都换
```

### 许多个点（地震、火山）

```js
const p = stage.points(quakes.map((q) => ({ lat: q.lat, lon: q.lon, size: 6 + q.mag, color: '#ffb02e', t: q.order })), { opacity: .9 });
p.grow(4);   // 按 t（0–1）的先后在 4 秒内依次出现；另有 progress(t)、fade(v)、show(v)、remove()
```

也可以传数组列 `{ lat: [...], lon: [...], size: [...] }`。`size` 是 1080p 下的直径（像素）。选项：`outline` 白边宽度，`soft: true` 边缘柔化，`r` 离地高度（地面是 1）。转到背面的点自动隐藏。点数上万没有问题。

点会动时（风的粒子），直接改 `p.data`，每个点三个数：纬度、经度、半径。

```js
const wind = stage.points(seeds, { size: 6, soft: true, r: 1.02 });
stage.tick((dt) => { for (let i = 0; i < wind.count; i++) wind.data[i * 3 + 1] += speed[i] * dt; wind.update(); });
```

### 许多条线（板块边界、等温线）

```js
const l = stage.lines([[[40, 140], [35, 142]], [[0, 20], [5, 22]]], { color: '#ff5f57', width: 6, ghost: .2 });
l.grow(2);   // 依次画出；另有 set(新的线)、progress(t)、fade(v)、color(c)、show(v)、remove()
```

点的写法是 `[纬度, 经度]`。长线段自动沿大圆加密，跨过地图左右边缘处自动断开（所以平面图上不会出现横穿的线）。`ghost` 是转到背面后仍透出来的程度；`dashed: true` 画虚线，`dash: [实, 空]` 单位是度。

有几百条线时用 `stage.lines` 一次画完，不要循环调用 `stage.line`。

### 自己的 three 对象

```js
import { THREE, GEO_GLSL, geoUniforms } from '../../shared/globe/stage.js'; // three 从这里拿，不要另外 import
stage.pin(obj, { lat: 35, lon: 139 });          // 钉在地面上：Y 轴朝天，X 轴朝东，-Z 轴朝北
stage.add(obj, stage.globe.root);               // 用地球本地坐标自己摆（geo.js 的 llToVec），不跟着展开
```

要让整片网格或自己的粒子跟着展开，就在顶点着色器里用引擎的函数：顶点存经纬度，`vertexShader: GEO_GLSL + '…'`，`uniforms: { ...geoUniforms(stage.globe), … }`。可用的函数：

- `vec3 geoLocal(vec3(纬度, 经度, 半径))`：地球本地坐标，再乘 `projectionMatrix * modelViewMatrix`
- `vec3 geoNormal(同上)`：外法线；`float geoFacing(同上)`：小于 0 表示在背面
- 跨过地图左右边缘的三角形会被拉长，网格要在中央经线的背面断开

这类对象设 `frustumCulled = false`。写完用 `stage.add(obj, stage.globe.root)` 加进去；自己建的材质和几何体要 `dispose()` 时，用 `stage.own({ remove() { … } })` 登记清理。

## 省掉用不到的影像

引擎自带三张影像，每个文件都会带上。用不到就在 `course.json` 里省掉，写在最外层对整个课件有效，写在某个场景里只对它的知识点文件有效：

```json
"omit": ["earth_night.jpg", "earth_day_january.jpg"]
```

- `earth_night.jpg`：用了昼夜（`uLight`）才需要
- `earth_day_january.jpg`：用了 1 月影像（`uSeason`）才需要
- `earth_day_july.jpg`：默认底图；整个课件都换了底图时可以省

省错了，控制台会报错提醒。

## 计算

`geo.js` 不依赖 three，可以在 Node 里测试：`llToVec`、`vecToLl`、`distanceKm`、`declination`、`dayLength`、`heatZone` 等。约定：角度用度，北纬和东经为正。`diagram.js` 画课本式平面图，画布 1260×912，字号不小于 28。
