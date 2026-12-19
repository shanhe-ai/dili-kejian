# 素材来源（课件 18《河流地貌》）

下载日期：2026-12-18。全部是美国政府机构的公开数据，属公有领域，可以商用；画面上注明了来源。

## 真实冲积扇（场景 4）

美国死亡谷铜峡谷（Copper Canyon）口的冲积扇。中心 36.1225°N、116.757°W，边长 6400 米。

| 成品文件 | 来源 | 原始文件大小 | 处理 |
|---|---|---|---|
| `fan.png`、`fan.json` | USGS 3DEP 高程，`https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage` | 4 195 937 字节 | 重采样，编码成 PNG，高程单位 0.1 米 |
| `fan.jpg` | USGS NAIP Plus 航空影像，`https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage` | 1 328 138 字节 | 缩放到 1792 × 1792 |

## Landsat 卫星影像（场景 3、5）

USGS、NASA 的 Landsat Collection 2 Level-2，经 Microsoft Planetary Computer 的接口按范围截取（`https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/...`）。处理：裁成正方形、调整亮度和对比度、压缩成 JPEG。

黄河口，范围 118.98–119.42°E、37.55–37.90°N，轨道号 121034，成品边长 38.8 千米：

| 成品文件 | 卫星和拍摄日期 | 原始文件大小（字节） |
|---|---|---|
| `yellow1987.jpg` | Landsat 5，1987-06-08 | 2 621 011 |
| `yellow1995.jpg` | Landsat 5，1995-09-18 | 2 737 812 |
| `yellow2000.jpg` | Landsat 5，2000-10-17 | 2 727 775 |
| `yellow2005.jpg` | Landsat 5，2005-10-15 | 2 791 800 |
| `yellow2010.jpg` | Landsat 5，2010-10-13 | 2 822 553 |
| `yellow2015.jpg` | Landsat 8，2015-10-27 | 2 187 211 |
| `yellow2020.jpg` | Landsat 8，2020-10-24 | 2 304 786 |
| `yellow2025.jpg` | Landsat 9，2025-10-14 | 2 048 291 |

乌卡亚利河（秘鲁），范围 74.62–74.38°W、8.55–8.31°S，轨道号 006066，成品边长 26.5 千米：

| 成品文件 | 卫星和拍摄日期 | 原始文件大小（字节） |
|---|---|---|
| `ucayali1985.jpg` | Landsat 5，1985-07-14 | 1 489 756 |
| `ucayali1989.jpg` | Landsat 5，1989-06-23 | 1 556 384 |
| `ucayali1993.jpg` | Landsat 5，1993-08-05 | 1 538 172 |
| `ucayali2001.jpg` | Landsat 5，2001-08-11 | 1 565 293 |
| `ucayali2015.jpg` | Landsat 8，2015-08-18 | 1 634 205 |
| `ucayali2025.jpg` | Landsat 8，2025-08-29 | 1 723 050 |

影像只说明陆地和河道的变化。不同年份拍摄时的潮位、水位不同，不用来量算面积。

## 自己计算的地形（示意，不是真实地点）

`valley.png`、`meander.png`、`delta.png` 和对应的 `.json`，由 `tools/bake.mjs` 计算生成（`node tools/bake.mjs valley|meander|delta`），没有用外部数据。其余模型在 `model.js` 里实时计算。影像由 `tools/images.py` 处理。
