# 《自然灾害》素材登记

下载日期：ERA5 是 2026-12-19，其余是 2026-12-18。成品里只有下面第一张表的文件，原始数据不进成品。下载脚本 `../tools/download.sh`，处理脚本 `../tools/prepare.py`。应急包、灾害、教室等小图标和插画是自己画的（`../icons.js`、`../rooms.js`），没有照着任何图描。

## 入库文件

| 文件 | 内容 | 大小（字节） | 来自 |
|---|---|---|---|
| `tracks.json` | 2001—2025 年西北太平洋 608 个台风（热带风暴及以上）的路径，年份和月份取第一次达到热带风暴强度的时刻；2019 年利奇马、罗莎、范斯高的逐 6 小时位置 | 123 913 | 1 |
| `cold.bin` | 2016 年 1 月 18—28 日每 6 小时的 2 米气温（前后 24 小时平均）：全球 2°，东亚一带（5—70°N、60—150°E）0.5°，0.4 ℃ 一级 | 1 643 731 | 2 |
| `cold-spots.json` | 五个地名旁边的气温，从 0.25° 原始网格取，位置是气象站：二连浩特、陵县、武汉、郴州、琼海 | 1 084 | 2 |
| `sat5.jpg`—`sat10.jpg` | 2019 年 8 月 5—10 日真彩色云图，110—155°E、10—40°N | 577 504；513 023；487 766；510 352；499 001；517 464 | 3 |
| `eye.jpg` | 2019 年 8 月 8 日台风利奇马云图，119—131°E、17—29°N。拉开了亮部的反差，让台风眼看得清 | 528 597 | 4 |
| `gully.png`、`gully.jpg` | 山沟的高程（480×480，边长 3 千米，为了画面略作平滑）和影像 | 304 027；840 661 | 5、6 |
| `flow.png`、`depth.png` | 由上面的高程算出来的汇流路径、离沟底的高度、泥石流厚度（示意） | 160 289；109 988 | 5 |
| `quake.png`、`quake.jpg` | 地震场景的高程（480×480，边长 240 千米）和影像 | 228 117；531 008 | 5、7 |
| `meta.json` | 上面各文件的尺寸、单位和山沟主线的坐标 | 2 311 | — |

## 原始数据

| 编号 | 数据 | 网址 | 许可 | 下载大小（字节） |
|---|---|---|---|---|
| 1 | NOAA NCEI，IBTrACS v04r01 西北太平洋，取其中日本气象厅的最佳路径（TOKYO_ 各列） | `https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.WP.list.v04r01.csv` | IBTrACS 网页写明公开提供，商业使用以世界气象组织第 40 号决议为准。日本气象厅的资料按其 Public Data License 1.0（与 CC BY 4.0 兼容）使用，**必须注明来源**；本课件截取、改写过。封面已注明 | 114 745 451 |
| 2 | ERA5 逐小时资料的 2 米气温（0.25°），哥白尼气候变化服务（C3S）/ 欧洲中期天气预报中心（ECMWF），doi:10.24381/cds.adbb2d47。从 Google 的公开副本 ARCO-ERA5 下载，不用账号；取 2016-01-17 12 时到 01-28 12 时（世界时）每 6 小时一个，共 45 个文件 | `https://storage.googleapis.com/gcp-public-data-arco-era5/ar/full_37-1h-0p25deg-chunk-1.zarr-v3/2m_temperature/<1900 年起的小时数>.0.0` | ARCO-ERA5 的说明写按 Copernicus 许可使用，商业用户**必须署名**；Copernicus 官网的数据页现在写的是 CC-BY。两种都要求署名，画面、目录页和下面都写了 | 共 105 625 491，处理完已删除 |
| 3 | NASA GIBS，VIIRS（SNPP）真彩色，2019-08-05 到 08-10 | `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi` | NASA 影像在美国一般不受版权限制，要求注明来源，商用时不得暗示 NASA 认可。GIBS 网站没有单独的商用条款 | 1 332 048；1 154 763；1 089 731；1 149 017；1 121 398；1 160 378 |
| 4 | NASA GIBS，MODIS（Terra）真彩色，2019-08-08 | 同上 | 同上 | 794 655 |
| 5 | USGS 3DEP 高程：34.4625°N 119.6215°W 边长 3 千米；36.85°N 119.95°W 边长 240 千米 | `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer` | 公有领域，没有限制，请求注明来自 U.S. Geological Survey, National Geospatial Program | 7 931 970；4 195 962 |
| 6 | USGS NAIP Plus 航空影像，范围同山沟 | `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer` | 同上 | 1 040 932 |
| 7 | USGS The National Map 影像底图，范围同地震场景 | `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer` | 同上 | 1 393 658 |

引用：NOAA's International Best Track Archive for Climate Stewardship (IBTrACS) data, accessed on 2026-12-18. 数据集 doi:10.25921/82ty-9e16。

ERA5 的署名：Contains modified Copernicus Climate Change Service information 2026. Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains.

下载了但没有用到：`air.2m.gauss.2015.nc` 37 108 942；挑选地点和日期时的几张预览图。`air.2m.gauss.2016.nc`（NOAA PSL，NCEP/NCAR 再分析 1）36 992 285，原来用它做寒潮气温，网格太粗，和气象站差 5—8 ℃，已换成 ERA5。处理数据用的 numpy、pillow、scipy、numcodecs 装在项目外的临时虚拟环境里，不进成品。

核对用、不进成品：NOAA GSOD 2016 年逐日资料 `https://www.ncei.noaa.gov/data/global-summary-of-the-day/access/2016/<站号>99999.csv`，NOAA ISD 逐时资料 `https://noaa-global-hourly-pds.s3.amazonaws.com/2016/<站号>99999.csv`（美国政府数据，公有领域）。对照结果见 `../依据.md`。
