# 统计图模块用法

课本规范统计图组件。只依赖 `shared/shell/`，不依赖 three。

规格按课本和地图册的习惯：横轴 1—12 月；气温是红色曲线，对左侧纵轴，单位 ℃；降水量是蓝色柱，对右侧纵轴，单位毫米。气候图里两条纵轴的格数相同，横格线两边都对得上刻度；0 ℃ 线加深。刻度字 32 px，其余不小于 28 px（1080p）。

```js
import { chart, axes, pair, point, range, rule, chartSvg, dataTable } from '../../../shared/charts/charts.js';
```

样式会自动带上，不用另外导入。

## 画一张图

给哪组数据就画哪种图，两组都给就是气候图：

```js
const c = chart({ title: '某地', note: '1991—2020 年平均', temp: [12 个数], rain: [12 个数] });
stage.overlay(h('div.chart-fill', null, c)); // chart-fill：铺满右侧演示区
c.play();                                    // 逐月出现：先柱，后曲线
```

`chart()` 返回一个 DOM 元素，图等比放大铺满它的容器。不用地球引擎时，把它放进 `shell.stageUi`，离开步骤时自己移除。

| 选项 | 说明 |
|---|---|
| `temp`、`rain` | 12 个数。缺测写 `null` |
| `title`、`note` | 图名；统计年份等说明 |
| `theme` | `'paper'`（默认，课本纸面）或 `'night'`（深色面板） |
| `w`、`h` | 设计尺寸，默认 1240 × 860，1 单位 = 1080p 下 1 像素。**写成容器的实际大小**，字号才准 |
| `tAxis`、`rAxis` | 纵轴 `{ min, max, step }`，不写自动定 |
| `smooth`、`dots` | 曲线是否平滑（默认是，不会画过最高点和最低点）；是否画圆点（默认画） |
| `rainSide: 'left'` | 只有降水时，纵轴放到左边 |
| `x` | 横轴，默认 12 个月。一天的变化：`{ values: [0, 1, …, 24], ticks: [[0, '0'], [6, '6'], …], name: '时', line: true }`；点很密时用 `every: 10` 每 10 格画一条刻度线 |

| 方法 | 作用 |
|---|---|
| `.play({ kind, each, onStep(i, kind), done })` | 逐个出现。`kind` 只放一种；`each` 每个数据间隔几秒，默认 0.16 |
| `.hide()`、`.reveal(位置)`、`.bars(位置)` | 先藏起来；让曲线画到、柱子长到横轴第几个位置（可以是小数），用来和别的动画同步，也能暂停 |
| `.set({ temp, rain, title, note, tAxis, rAxis }, 秒)` | 换数据，点和柱滑过去。例如切换地点 |
| `.hot(i)` | 圈出第 i 个月（从 0 起），`null` 取消 |
| `.marks(…)` | 批注，每次整组替换，见下 |
| `.bands([{ from, to, text, color }])` | 给一段月份铺底色，例如雨季 |
| `.lines([{ name, values, color, at, side }], 秒)` | 附加曲线，共用气温轴，用来比较两个地方；`at` 名字写在第几格旁，`side` 1 在下、−1 在上。也可以写进 `chart()`、`chartSvg()` 的选项 `lines` |
| `.xAt(i)`、`.yAt(kind, 值)` | 图上某个位置的屏幕坐标，用来和别的画面对齐 |
| `.axes`、`.values()` | 当前纵轴；当前数据 |

批注：

```js
c.marks(point('temp', 6, '7 月最高'), point('temp', 0, '1 月最低', -1)); // -1：文字写在下方
c.marks(range('气温年较差', { at: 9 }));                                // 最高与最低之差，箭头画在第 10 格
c.marks(rule(12, '正午'));                                              // 竖线
```

## 可以拖动的图

学生能直接拖动点和柱，画面给出结果。只做演示，不判对错，所以没有“对答案”一类的方法。

```js
const c = chart({ temp: T, edit: { temp: true }, snap: { temp: 1 }, onEdit(kind, i, v) { table.set(0, i, v); }, onDrop() {} });
T.forEach((v, i) => c.fill('temp', i, v));  // 由程序画上；逐个调用就是“一个月一个月地画出来”
c.values();                                 // 当前数据 { temp, rain }，拿去算年较差、判断类型等
c.clear();                                  // 擦掉
```

- `temp`、`rain` 只用来定纵轴；画面从空白开始。`edit: { temp: true, rain: true }` 可以同时拖两种，按手指离哪个近来判断。
- 整列都能按，不用对准点。数值显示在手指上方。没画过的点是空心圆，没画过的柱是带箭头的浅色块，`.values()` 里是 `null`。
- `snap` 是取整单位，默认气温 1 ℃、降水 5 毫米。`start: { temp: 10 }` 指定空白时点放在哪里。
- `onEdit` 在拖动中连续调用，`onDrop` 在手指抬起时调用。
- 自动画、之后随便拖的完整例子见 `courseware/04-weather/trace.js`。

## 两张图同屏比较

纵轴必须统一，否则柱子高低不能直接比：

```js
const a = axes([{ temp: T1, rain: R1 }, { temp: T2, rain: R2 }]);
const c1 = chart({ w: 620, title: '甲', temp: T1, rain: R1, tAxis: a.t, rAxis: a.r });
const c2 = chart({ w: 620, title: '乙', temp: T2, rain: R2, tAxis: a.t, rAxis: a.r });
stage.overlay(h('div.chart-fill', null, pair(c1, c2)));  // 左右并排；pair(c1, c2, 'column') 上下排，这时写 { w: 1260, h: 450 }
```

左右并排时每格较窄，横轴按地图册的习惯只标 1、4、7、10 月，刻度线仍是 12 格。

## 数据表

```js
const table = dataTable({ rows: [{ name: '气温（℃）', values: T }], onPick(i) {} });
table.hot(i); table.set(0, i, 25); // 圈出一列，null 取消；改第 0 行第 i 格
```

和图一起放：`h('div.chart-fill', { style: { gridTemplateRows: 'auto 1fr' } }, table, c)`，这时图的 `h` 写 740 左右。

## 平面图按钮

`flat: () => chartSvg({ title, temp, rain, marks: [range('气温年较差')] })`，选项与 `chart()` 相同，返回 1260 × 912 的 SVG 字符串。
