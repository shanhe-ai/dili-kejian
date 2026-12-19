#!/bin/bash
# 下载《自然灾害》用到的原始数据。用法：bash download.sh <存放目录>。已经有的文件跳过。
set -u; R="$1"; mkdir -p "$R"; cd "$R" || exit 1
get() { [ -s "$1" ] || curl -sSfL --retry 3 -o "$1" "$2" || echo "没有下载成功：$1"; }
get wp.csv https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.WP.list.v04r01.csv &
# ERA5 的 2 米气温，Google 的公开副本 ARCO-ERA5，每小时一个文件；文件名是 1900 年 1 月 1 日 0 时（世界时）起的小时数
mkdir -p era5; for k in $(seq 0 44); do n=$((1017228 + k * 6)); echo $n; done | xargs -P 6 -I{} sh -c '[ -s era5/{}.blosc ] || curl -sSfL --retry 3 -o era5/{}.blosc https://storage.googleapis.com/gcp-public-data-arco-era5/ar/full_37-1h-0p25deg-chunk-1.zarr-v3/2m_temperature/{}.0.0'
G="https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&STYLES=&SRS=EPSG:4326&FORMAT=image/jpeg"
for d in 05 06 07 08 09 10; do get sat_$d.jpg "$G&LAYERS=VIIRS_SNPP_CorrectedReflectance_TrueColor&BBOX=110,10,155,40&WIDTH=3072&HEIGHT=2048&TIME=2019-08-$d" & done
get sat_zoom.jpg "$G&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&BBOX=119,17,131,29&WIDTH=2600&HEIGHT=2600&TIME=2019-08-08" &
E3="https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?f=image&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&bboxSR=3857&imageSR=3857"
# 方框：中心经纬度和实地边长（米）换成 EPSG:3857
box() { awk -v a="$1" -v o="$2" -v s="$3" 'BEGIN{p=atan2(0,-1);R=6378137;x=o*p/180*R;t=a*p/180;y=R*log((1+sin(t))/cos(t));h=s/2/cos(t);printf "%.2f,%.2f,%.2f,%.2f",x-h,y-h,x+h,y+h}'; }
B1=$(box 34.4625 -119.6215 3000); B2=$(box 36.85 -119.95 240000)
get gully.tif "$E3&size=1400,1400&bbox=$B1" &
get gully.jpg "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?f=image&format=jpg&bboxSR=3857&imageSR=3857&size=2048,2048&bbox=$B1" &
get quake.tif "$E3&size=1000,1000&bbox=$B2" &
get quake.jpg "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export?f=image&format=jpg&bboxSR=3857&imageSR=3857&size=2000,2000&bbox=$B2" &
wait; ls -l
