# 素材登记（02 地图与地形图）

下载日期都是 2026-12-18。处理脚本是 `../tools/prepare.py`，原始数据没有放进项目。大小单位是字节。

| 文件 | 内容 | 来源 | 许可 | 原始大小 | 入库大小 |
|---|---|---|---|---|---|
| `mountain.png` | 主地形高程，512×512，4.6 千米见方，中心 48.81771°N、113.66135°W（落基山脉北段） | USGS 3DEP，`https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage` | 美国政府数据，公有领域 | 5 310 210 | 257 593 |
| `mountain.jpg` | 同一范围的航空影像，1792×1792 | USGS NAIP Plus，`https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage` | 公有领域 | 1 550 818 | 722 925 |
| `legend.json` | 同一范围的湖泊、河流、公路、小路 | 湖泊和河流：USGS NHD，`https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer`（图层 12、6）；公路和小路：USGS 交通数据，`https://carto.nationalmap.gov/arcgis/rest/services/transportation/MapServer`（图层 32、37） | 公有领域 | 81 274；84 970；53 052；205 913 | 63 803 |
| `scale1.jpg` | 宽 960 千米 | NASA Blue Marble（带地形和海底），经 NASA GIBS `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi` | NASA 影像，公有领域 | 743 086 | 331 290 |
| `scale2.jpg`、`scale3.jpg` | 宽 240、60 千米 | Landsat 年度合成影像（WELD），经 NASA GIBS，同上 | 公有领域 | 1 103 126；914 091 | 444 523；438 564 |
| `scale4.jpg`、`scale5.jpg` | 宽 12、2.4 千米 | USGS National Map 影像，`https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export` | 公有领域 | 889 995；578 129 | 658 919；425 673 |
| `world.png` | 世界海陆高程，0.2° 一格 | NOAA NCEI ETOPO 2022（60 角秒），经 NOAA ERDDAP `https://oceanwatch.pifsc.noaa.gov/erddap/` | 数据说明写明可以免费使用和再分发 | 25 962 120 | 1 736 266 |
| `lakes.json` | 大湖占了 `world.png` 的哪些格子（只有格子编号，没有湖岸线） | Natural Earth 1:1000 万湖泊 5.0.0，`https://naciscdn.org/naturalearth/10m/physical/ne_10m_lakes.zip`，2026-12-19 下载 | 公有领域；只用了自然水体，没有用国界 | 2 349 685 | 5 625 |
| `andes.png`、`congo.png`、`amazon.png`、`brazil.png`、`kazakh.png` | 五块典型地形 | 同上 | 同上 | 2 444 060；2 357 296；1 402 940；3 253 340；1 866 616 | 112 276；113 217；63 734；116 403；56 036 |

共用素材 `shared/assets/earth_day_july.jpg` 的来源见 `shared/assets/SOURCES.md`。

处理时做过的改动：

- 主地形做了轻度平滑（标准差 9 米），去掉碎石和树冠留下的毛刺。课件画面上已注明“真实地形，高程略作平滑”。
- 五级影像中心相同（半圆顶，约 37.75°N、119.53°W），统一到 UTM 11N 投影，上方为北，并调过亮度。
- 世界高程最东边一列服务器没有给出，用相邻一列补齐；里海沿岸等低于海平面的陆地按 1 米着色，避免画成海。
- 更低的洼地（吐鲁番盆地、盖塔拉洼地、阿法尔洼地等）在 `world.png` 里保留真实的负值，由 `../inland.js` 认出来：着色用陆地最低一档的绿色，读数写“低于海平面的陆地”。里海、贝加尔湖、苏必利尔湖等湖泊也由它认出来，只显示“湖泊”，因为数据给的是湖底的海拔，不是水深。
- `lakes.json` 由 `../tools/lakes.py` 生成：收 2 000 平方千米以上的天然湖，不收水库、平时干涸的盐湖和南咸海。只影响点图时的读数（显示“湖泊”），不改 `world.png` 的高程和颜色。
- `kazakh.png` 在 2026-12-19 换过取样范围，从 47.8°—51°N、70.5°—76.5°E 换到 48.2°—51.4°N、66°—72°E（原来那块大部分在 500～1 000 米，不像丘陵）。用的还是原来下载的文件，没有重新下载。
- 五块典型地形缩小前做了平滑，画面上注明竖直放大的倍数。
- 所有素材都不含国界、省界。

数据机构不为本产品背书。使用说明：USGS <https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits>，NASA <https://www.nasa.gov/nasa-brand-center/images-and-media/>，ETOPO 2022 <https://www.ncei.noaa.gov/products/etopo-global-relief-model>。
