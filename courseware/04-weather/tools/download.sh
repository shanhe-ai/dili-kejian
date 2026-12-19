#!/bin/sh
# 下载 NASA POWER 多年平均格点数据（CC BY 4.0，不用登录）。用法：sh download.sh 存放目录
set -e
OUT="$1"; B=https://nasa-power.s3.us-west-2.amazonaws.com
M=merra2/spatial/power_merra2_climatology_spatial_utc.zarr
I=imerg/spatial/power_imerg_climatology_spatial_utc.zarr
mkdir -p "$OUT"
for v in T2M PRECTOTCORR; do i=0; while [ $i -le 12 ]; do curl -sSf -o "$OUT/$v.$i" "$B/$M/$v/$i.0.0" & i=$((i+1)); done; wait; done
curl -sSf -o "$OUT/IMERG.12" "$B/$I/IMERG_PRECTOT/12.0.0"
for x in lat lon time; do for p in "$M m" "$I i"; do set -- $p; curl -sSf -o "$OUT/$2_$x" "$B/$1/$x/0"; done; done
for v in T2M PRECTOTCORR; do curl -sSf -o "$OUT/$v.zarray" "$B/$M/$v/.zarray"; done
curl -sSf -o "$OUT/IMERG.zarray" "$B/$I/IMERG_PRECTOT/.zarray"
curl -sSf -o "$OUT/m_zattrs" "$B/$M/.zattrs"; curl -sSf -o "$OUT/i_zattrs" "$B/$I/.zattrs"; curl -sSf -o "$OUT/IMERG.zattrs" "$B/$I/IMERG_PRECTOT/.zattrs"
