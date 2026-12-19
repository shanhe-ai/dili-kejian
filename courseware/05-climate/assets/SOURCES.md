# 《气候》素材登记

下载日期都是 2026-12-18。成品里只有下面第一张表的文件，原始数据不进成品。处理脚本是 `../tools/build_data.py`。

## 入库文件

| 文件 | 内容 | 大小（字节） | 来自 |
|---|---|---|---|
| `climate_types.bin` | 世界气候类型图，0.2°，游程压缩。由柯本分类归并；华南到中南半岛、波兰、地中海东岸到扎格罗斯山、撒哈拉西段、喜马拉雅山南坡、滇西到缅北、红河谷、天山南缘和开伯尔山口一带几段界线；阿尔泰山的高原山地并入温带大陆性，按同一资料的气温、降水量和海拔划分 | 47 850 | 1、8 |
| `climate_grid.bin` | 陆地逐月气温和降水，1°，1991—2020 年平均 | 574 980 | 1 |
| `wind_air.bin` | 逐月近地面风和气温，2.5°，1991—2020 年平均 | 378 432 | 2 |
| `beijing_daily.bin` | 北京 1991—2020 年逐日平均气温 | 10 950 | 3 |
| `warming.bin` | 各年代气温距平，2°，1880 年代至 2020 年代 | 243 000 | 5 |
| `data.js` | 17 个台站和怀科洛亚的常年值；20°E、48°N 沿线的逐月气温降水；各纬度整圈（海洋和陆地）的逐月气温；全球平均气温和二氧化碳序列 | 64 305 | 1、2、3、4、5、6、7 |

## 原始数据

| 编号 | 数据 | 网址 | 许可 | 下载大小（字节） |
|---|---|---|---|---|
| 1 | Beck 等（2023）柯本气候分类 V3（1991—2020 年）及同套气温、降水 | `https://api.figshare.com/v2/articles/21789074`，文件 61012822（分类）、61012816（气温降水） | CC BY 4.0，可商用，**必须署名** | 130 618 411；94 106 426 |
| 2 | NOAA PSL，NCEP/NCAR 再分析 1991—2020 年各月平均：uwnd、vwnd、air（sig995） | `https://psl.noaa.gov/thredds/fileServer/Datasets/ncep.reanalysis.derived/surface/` | 美国政府数据，公有领域 | 695 247；701 934；657 356 |
| 3 | NOAA GHCN-Daily，北京站 CHM00054511 | `https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/CHM00054511.csv` | 美国政府发布，开放使用 | 3 501 655 |
| 4 | NOAA NCEI，WMO 1991—2020 年常年值（PRCP、TAVG、TMAX、TMIN） | `https://www.ncei.noaa.gov/data/oceans/archive/arc0216/0253808/6.6/data/0-data/data-composite-primary-parameters/` | 美国政府发布，开放使用 | 1 514 189；1 303 555；1 377 783；1 389 351 |
| 4 | NOAA 美国月常年值：希洛 USW00021504、巴罗 USW00027502、怀科洛亚 USC00519144 | `https://www.ncei.noaa.gov/data/normals-monthly/1991-2020/access/` | 公有领域 | 31 464；41 702；18 614 |
| 5 | NASA GISTEMP v4：全球年均距平、格点距平 | `https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv`、`https://data.giss.nasa.gov/pub/gistemp/gistemp1200_GHCNv4_ERSSTv5.nc.gz` | 公有领域 | 12 890；25 904 760 |
| 6 | NOAA GML，冒纳罗亚二氧化碳年平均（1959 年起） | `https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.csv` | 公有领域 | 3 162 |
| 7 | 南极 Law Dome 冰芯二氧化碳（1959 年以前），NOAA NCEI 古气候资料 | `https://www.ncei.noaa.gov/pub/data/paleo/icecore/antarctica/law/law2006.txt` | 开放使用，请引用 MacFarling Meure 等（2006） | 251 543 |
| 8 | NOAA ETOPO 高程，取样 0.1°。用来划出高原山地，以及夏威夷岛沿 19.8°N 的剖面 | `https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.nc` | 公有领域 | 13 018 396 |

下载了但没有用到：NOAA PREC/L 降水 9 994 609、NCEP 海平面气压 552 234。只用来查台站号：`ghcnd-stations.txt` 11 441 526。

## 引用

- Beck, H. E. 等（2023），High-resolution (1 km) Köppen-Geiger maps for 1901–2099 based on constrained CMIP6 projections，Scientific Data 10, 724。课件封面、气候类型图的画面和目录页都有署名。
- GISTEMP Team，GISS Surface Temperature Analysis (GISTEMP) v4，NASA Goddard Institute for Space Studies。
- Kalnay, E. 等（1996），The NCEP/NCAR 40-Year Reanalysis Project。

## 说明

- 气候类型图是把柯本分类归并成课本的类型名称，归并后去掉零碎斑块，“界线从简”；阿拉斯加北岸的寒带很窄，去斑块后按原始资料补回。没有照课本或地图册描图。
- 2026-12-19 补充了地区规则，让界线和课本的说法一致：秦岭—淮河一线、大兴安岭到漠河、渭河上游、云南南部到雷州半岛一线、台湾南部、中亚 35°N 以北、北美东部约 38°N、落基山脉；挪威沿海、冰岛南岸、澳大利亚东北沿海和阿德莱德一带的窄条按原始资料补回。只用网上转载的几幅教材气候类型图对照过大致位置，图片没有进入课件。
- 归并规则写在 `../tools/build_data.py` 第 1 部分。
- 所有图都没有国界、省界。
- 剖面、云雨、温室气体等示意画面由代码现画，没有外部素材。
