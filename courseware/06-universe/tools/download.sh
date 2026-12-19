#!/bin/sh
# 下载《宇宙中的地球》用到的原始素材，全部来自 NASA、USGS、STScI。用法：sh download.sh 存放原图的文件夹
set -e
mkdir -p "$1"; cd "$1"
P=https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia
N="https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/Images%20and%20Textures"
get() { [ -s "$1" ] || curl -fL --retry 3 -o "$1" "$2"; }
get mercury.jpg "https://astrogeology.usgs.gov/ckan/dataset/17ebee80-ed66-485a-9b06-5ffd10e935e3/resource/c20d3c86-97d5-4446-8c9d-397ec8fde290/download/mercury_messenger_mdis_basemap_bdr_mosaic_global_1024.jpg"
get venus.jpg "$N/Venus/Venus.jpg"
get mars.jpg "$N/Mars/Mars.jpg"
get jupiter.jpg "$P/pia07/pia07782/PIA07782.jpg"
get saturn.jpg "$N/Saturn/Saturn.jpg"
get rings.jpg "$P/pia08/pia08389/PIA08389.jpg"
get uranus.tif "https://archive.stsci.edu/hlsps/opal/cycle29/uranus/hlsp_opal_hst_wfc3-uvis_uranus-2021a_f467m-f547m-f657n_v1_globalmap.tif"
get neptune.jpg "$N/Neptune/Neptune.jpg"
get moon.tif "https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/lroc_color_poles_2k.tif"
get sun.jpg "https://sdo.gsfc.nasa.gov/assets/img/browse/2026/12/18/20261218_131854_2048_0304.jpg"
get galaxy.jpg "$P/pia10/pia10748/PIA10748.jpg"
get hudf.jpg "https://images-assets.nasa.gov/image/GSFC_20171208_Archive_e001061/GSFC_20171208_Archive_e001061~orig.jpg"
get stars.xml "https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync?REQUEST=doQuery&LANG=ADQL&QUERY=SELECT%20ra,dec,vmag,bv_color,name%20FROM%20bsc5p&MAXREC=10000"
ls -l
