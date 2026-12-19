#!/bin/sh
# 下载《极地》用到的原始数据（约 980 MB）。用法：sh tools/download.sh <原始数据目录>
# 之后运行：python3 -I tools/prepare.py <原始数据目录> assets <预览目录>
set -eu
D="$1"; mkdir -p "$D/etopo" "$D/nsidc/tif" "$D/gibs"
get() { [ -s "$2" ] || curl -fsSL --retry 3 -o "$2" "$1"; }

# 冰面和基岩高程（NOAA ETOPO 2022，60 角秒）
E=https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s
for k in surface bed; do get "$E/60s_${k}_elev_gtif/ETOPO_2022_v1_60s_N90W180_$k.tif" "$D/etopo/$k.tif"; done

# 北极海冰（NSIDC 海冰指数 G02135 第 4 版）
N=https://noaadata.apps.nsidc.org/NOAA/G02135/north/monthly
get "$N/data/N_09_extent_v4.0.csv" "$D/nsidc/N_09_extent_v4.0.csv"
y=1979; while [ $y -le 2026 ]; do get "$N/geotiff/09_Sep/N_${y}09_concentration_v4.0.tif" "$D/nsidc/tif/N_${y}09_concentration_v4.0.tif"; y=$((y + 1)); done
get "$N/geotiff/03_Mar/N_202603_concentration_v4.0.tif" "$D/nsidc/N_202603_concentration_v4.0.tif"

# 卫星影像（NASA GIBS）
gibs() { get "https://gibs.earthdata.nasa.gov/wms/epsg$2/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&FORMAT=image/jpeg&CRS=EPSG:$2&STYLES=&WIDTH=$3&HEIGHT=$3&BBOX=$4&LAYERS=$5${6:+&TIME=$6}" "$D/gibs/$1"; }
M=-3500000,-3500000,3500000,3500000; B=-780000,1310000,-580000,1510000
gibs bmb_n.jpg 3413 2800 $M BlueMarble_ShadedRelief_Bathymetry
gibs bmb_s.jpg 3031 2800 $M BlueMarble_ShadedRelief_Bathymetry
gibs berg_2023-01-21.jpg 3031 1000 $B MODIS_Aqua_CorrectedReflectance_TrueColor 2023-01-21
for d in 2023-01-25 2023-02-05 2023-02-20; do gibs berg_$d.jpg 3031 1000 $B MODIS_Terra_CorrectedReflectance_TrueColor $d; done
