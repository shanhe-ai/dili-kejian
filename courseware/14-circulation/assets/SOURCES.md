# 《气压带和风带》素材登记

下载日期都是 2026-12-18。成品里只有第一张表的文件，原始数据不进成品。处理脚本是 `../tools/build_data.py`。

## 入库文件

| 文件 | 内容 | 大小（字节） | 来自 |
|---|---|---|---|
| `air.bin` | 逐月海平面气压和近地面风，2.5°，1991—2020 年平均 | 378 432 | 1 |
| `rain.bin` | 逐月降水，2.5°，1991—2020 年平均 | 124 416 | 2 |
| `climate_types.bin` | 世界气候类型图，0.2°。复制自课件 05，也用来画海岸线 | 47 642 | 4 |
| `data.js` | 7 个台站的常年值（新加坡、巴马科、因萨拉赫、阿尔及尔、伦敦、珀斯、上海）；从赤道非洲向北，经撒哈拉沙漠到欧洲西部的路线（0°—66°N）逐月气温和降水（44°N、59°N 落在海上，用两侧插值） | 8 633 | 3、4 |

## 原始数据

| 编号 | 数据 | 网址 | 许可 | 下载大小（字节） |
|---|---|---|---|---|
| 1 | NOAA PSL，NCEP/NCAR 再分析 1991—2020 年各月平均：slp、uwnd.sig995、vwnd.sig995 | `https://psl.noaa.gov/thredds/fileServer/Datasets/ncep.reanalysis.derived/surface/` | 美国政府数据，公有领域；PSL 请使用者注明来源 | 552 234；695 247；701 934 |
| 2 | GPCP 2.3 版月降水 1991—2020 年各月平均，NOAA PSL 提供 | `https://psl.noaa.gov/thredds/fileServer/Datasets/gpcp/precip.mon.ltm.1991-2020.nc` | 公开数据：美国政府目录 data.gov 上这个数据集（GPCP CDR 2.3 月数据）的许可一栏是 CC0 1.0。GPCP 项目方的产品许可写明任何人可免费使用，但要显示“copyright (年份) GPCP”，所以课件里保留署名 | 677 810 |
| 3 | NOAA NCEI，WMO 1991—2020 年常年值（PRCP、TAVG） | `https://www.ncei.noaa.gov/data/oceans/archive/arc0216/0253808/6.6/data/0-data/data-composite-primary-parameters/` | 美国政府发布，开放使用 | 1 514 189；1 303 555 |
| 4 | Beck 等（2023）柯本气候分类 V3 和同套气温、降水（1991—2020 年）。没有重新下载，取自课件 05 处理好的 `climate_types.bin`、`climate_grid.bin` | 见课件 05 的 `assets/SOURCES.md` | CC BY 4.0，可商用，**必须署名** | 0 |

下载了但没有用到：air.sig995.mon.ltm.1991-2020.nc，657 356 字节。

## 引用

- Kalnay, E. 等（1996），The NCEP/NCAR 40-Year Reanalysis Project。NCEP Reanalysis Derived data provided by the NOAA PSL。
- © GPCP。Adler, R. 等（2016），Global Precipitation Climatology Project (GPCP) Climate Data Record (CDR), Version 2.3 (Monthly)，NOAA NCEI，doi:10.7289/V56971M6。GPCP data provided by the NOAA PSL。
  - 许可核对：`https://catalog.data.gov/dataset/global-precipitation-climatology-project-gpcp-climate-data-record-cdr-version-2-3-monthly`、`https://ecds.ecmwf.int/licences/global-precipitation-climatology-project`
- Beck, H. E. 等（2023），High-resolution (1 km) Köppen-Geiger maps for 1901–2099，Scientific Data 10, 724。封面、相关画面和目录页都有署名。

## 说明

- 所有图都没有国界、省界。环流圈、气压带、风带箭头和平面示意图由代码按纬度计算画出，没有照课本或地图册描图。
- 场景 2、3、4 里理想模式的移动幅度取南北各 5°（全年 10°）。人教版 2019 版正文不给数字；这个值取自本数据中太平洋中部（170°E—130°W）副热带高压带中心的实际移动（1 月约 26°N，7 月约 37°N）。
- 场景 5 的理想模式另用一套：每条界线在冬、夏两个位置之间移动（10°—回归线，回归线—30°，30°—40°），使各纬度由谁控制与教材五种气候的纬度范围一致；移动比太阳直射点滞后一个月，依据是上面数据里北太平洋副热带高压带 8 月最偏北，以及各台站的雨季。60° 以上的界线教材没有给数字，只是示意。
