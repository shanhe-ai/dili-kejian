# 《宇宙中的地球》素材来源

全部于 2026-12-18 下载，原始网址在 `../tools/download.sh`，裁切和调整在 `../tools/make-assets.mjs`。银河背景和地球影像用的是共用素材，登记在 `shared/assets/SOURCES.md`。

许可：NASA、USGS 的影像属于公有领域；JPL 图像注明来源后可以自由使用；STScI 的哈勃影像按公有领域使用。

| 文件 | 内容和来源 | 做过的处理 | 原图字节 | 成品字节 |
|---|---|---|---|---|
| mercury.jpg | 水星全球拼图，USGS，信使号 | 压缩 | 193330 | 171160 |
| venus.jpg | 金星表面，NASA 3D Resources，麦哲伦号雷达影像；橙色是处理时上的颜色，不是肉眼所见 | 缩小 | 1166974 | 134368 |
| mars.jpg | 火星，NASA 3D Resources，海盗号 | 缩小 | 972896 | 218426 |
| jupiter.jpg | 木星，NASA/JPL PIA07782，卡西尼号 | 缩小 | 441285 | 266615 |
| saturn.jpg | 土星，NASA 3D Resources | 颜色调淡 | 275735 | 64402 |
| rings.jpg | 土星环，NASA/JPL PIA08389，卡西尼号 | 取一条径向剖面 | 604542 | 2512 |
| uranus.jpg | 天王星，STScI OPAL 2021a，哈勃 | 没有拍到的南半球用同色补上 | 792994 | 3250 |
| neptune.jpg | 海王星，NASA 3D Resources，旅行者2号 | 缩小 | 210528 | 71000 |
| moon.jpg | 月球，NASA SVS 4720，月球勘测轨道器 | 缩小 | 3339438 | 111754 |
| sun.jpg | 太阳，NASA SDO AIA 304，2026-12-18 | 背面用正面的镜像补上，按亮度上色 | 871886 | 135705 |
| galaxy.jpg | 银河系俯视图，NASA/JPL-Caltech/R. Hurt，PIA10748；根据观测绘制，不是照片 | 缩小 | 2049707 | 111106 |
| galaxies.jpg | 哈勃超深场里的 16 个星系，NASA，GSFC_20171208_Archive_e001061 | 裁出后拼在一起 | 7239894 | 70451 |
| stars.bin | 亮星星表 BSC5P，NASA HEASARC，取 6.0 等以内的 5080 颗 | 转成二进制 | 432075 | 40640 |

航天器、月面、火星表面和小行星都是用代码画的简化模型，没有使用照片或现成模型。
