# 课件 19 素材来源

除 `shale.webp` 以外，照片都来自 Wikimedia Commons，2026-12-18 下载，处理后内嵌；`limestone2.webp`、`shale.webp` 在 2026-12-19 换过照片，`pumice.webp` 在同一天用同一张原照片重新去底色。标本照片出自 GeoDIL（北达科他大学的地质教学图库），只有页岩出自 USGS：https://www.usgs.gov/media/images/oil-shale-sample-2 ，页面注明 Public Domain，是一块油页岩标本。

| 文件 | 原文件名（Commons） | 作者 | 许可 | 处理 | 大小 |
|---|---|---|---|---|---|
| `granite.webp` | Hornblende granite (GeoDIL number - 373).jpg | Mike Davis | CC0 | 去掉底色、裁切、缩小 | 148 KB |
| `basalt.webp` | Vesicular basalt (GeoDIL number - 458).jpg | Nessa Eull | CC0 | 去掉底色、裁切、缩小 | 125 KB |
| `pumice.webp` | Pumice (GeoDIL number - 50).jpg | Joseph H. Hartman | CC0 | 去掉底色（保留背光的底面）、裁切、缩小 | 110 KB |
| `conglomerate.webp` | Conglomerate (GeoDIL number - 466).jpg | Darla Sondrol | CC0 | 去掉底色、裁切、缩小 | 174 KB |
| `sandstone.webp` | Sandstone (GeoDIL number - 474).jpg | Nessa Eull | CC0 | 去掉底色、裁切、缩小 | 129 KB |
| `shale.webp` | Oil Shale Sample 2（`oil_shale_2_0.jpg`，5472×3648，4.2 MB；来自 USGS 网站，不在 Commons 上） | USGS Office of Communications | 公有领域 | 去掉底色、裁切、缩小 | 50 KB |
| `limestone2.webp` | Encrinal limestone (GeoDIL number - 294).jpg | Mike Davis | CC0 | 去掉底色（左侧过曝处手工勾轮廓）、裁切、缩小 | 103 KB |
| `slate.webp` | Gray slate (GeoDIL number - 15).jpg | Dexter Perkins | CC0 | 去掉底色、裁切、缩小 | 68 KB |
| `marble.webp` | Marble (GeoDIL number - 506).jpg | Nessa Eull | CC0 | 去掉底色、裁切、缩小 | 96 KB |
| `gneiss.webp` | Metapelitic gneiss (GeoDIL number - 518).jpg | Dexter Perkins | CC0 | 去掉底色、裁切、缩小 | 135 KB |
| `quartzite.webp` | Quartzite (GeoDIL number - 328).jpg | Mike Davis | CC0 | 去掉底色、裁切、缩小 | 113 KB |
| `fossil.jpg` | 4419 Grand Canyon Fossil Bryozoan in Redwall Limestone (4749596808).jpg | Grand Canyon National Park | CC BY 2.0 | 裁切、缩小 | 150 KB |
| `joints.jpg` | Joshua Tree National Park (GeoDIL number - 2975).jpg | Dexter Perkins | CC0 | 缩小 | 317 KB |
| `vvalley.jpg` | The view from Lower Falls, Grand Canyon of the Yellowstone (32984622493).jpg | Yellowstone National Park | 公有领域 | 缩小 | 269 KB |
| `fan.jpg` | Alluvial fan in Iran.jpg | NASA（Jesse Allen） | 公有领域 | 缩小 | 188 KB |
| `delta.jpg` | Mississippi delta from space.jpg | NASA | 公有领域 | 缩小 | 359 KB |
| `mushroom.jpg` | Arbol de Piedra.jpg | El Guanche | CC BY 2.0 | 缩小 | 196 KB |
| `yardang.jpg` | Dunhuang Yardang National Geopark.jpg | lwtt93 | CC BY 2.0 | 缩小 | 160 KB |
| `dune.jpg` | Dunes at sunset along the southern edge of the dune field in Great Sand Dunes National Park. NPS-Debra Miller (18659276586).jpg | 美国国家公园管理局 Debra Miller | 公有领域 | 缩小 | 114 KB |
| `horn.jpg` | Matterhorn sunset 2016 (Unsplash).jpg | Sam Ferrara | CC0 | 缩小 | 133 KB |
| `uvalley.jpg` | Lauterbrunnen valley mid summer.jpg | Marine4 | 公有领域 | 缩小 | 237 KB |
| `moraine.jpg` | Athabasca Glacier - panoramio.jpg | AB87 | CC BY 3.0 | 缩小 | 271 KB |
| `cliff.jpg` | CliffsofMoher 001.jpg | Höstblomma | CC BY 3.0 | 缩小 | 271 KB |
| `stack.jpg` | Olympic Coast Sea Stacks (f24a5a69-155d-4519-3e4d-8113c1a7b030).JPG | 美国国家公园管理局 | 公有领域 | 缩小 | 147 KB |
| `beach.jpg` | Assateague Island, MD-04 (7001453353).jpg | Erik Anestad | CC BY 2.0 | 缩小 | 119 KB |
| `lava.jpg` | USGS Lava on Makamae Street.jpg | USGS | 公有领域 | 缩小 | 301 KB |

照片合计 4.4 MB。文件页网址：`https://commons.wikimedia.org/wiki/File:` 加原文件名。许可和作者以文件页为准，CC BY 的照片已在画面上署名。去底色用 `tools/cutout.mjs`。

`world.bin`（157 KB）和 `world.json` 是 `tools/terrain.mjs` 算出来的示意地形，不是下载的数据。立体模型、放大镜画面、地貌示意图和循环图都由程序画出，没有描摹课本或地图册。
