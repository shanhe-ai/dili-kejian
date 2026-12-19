"""把 NASA POWER 多年平均格点（download.sh 下载）处理成课件用的数据。
用法：python -I grids.py 原始数据目录 输出目录 [预览目录]
需要 numpy、numcodecs、Pillow（只在处理数据时用，不进成品）。

产物（等距圆柱投影，左边缘 180°W，上边缘 90°N）：
  t_jan.png、t_jul.png  2 米气温，灰度 = (℃ + 70) × 2.2，1024×512 双线性
  p_year.png            年降水量，灰度 = sqrt(毫米) × 3.6，1440×720
"""
import json, os, sys
import numpy as np
import numcodecs
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
blosc = numcodecs.Blosc()


def grid(name, shape):
    a = np.frombuffer(blosc.decode(open(os.path.join(SRC, name), "rb").read()), dtype="<f4").astype("f8").reshape(shape)
    return a / 100 + 1000  # fixedscaleoffset：存的是 (x - 1000) × 100


def t2m(i):  # 0–11 各月，12 全年
    return grid(f"T2M.{i}", (361, 576))


def sample(a, lats, lons, lat0, dlat, lon0, dlon):
    """双线性取样；a 的纬度从南到北，经度循环"""
    y = np.clip((lats - lat0) / dlat, 0, a.shape[0] - 1.0001); x = ((lons - lon0) / dlon) % a.shape[1]
    j = np.floor(y).astype(int); i = np.floor(x).astype(int); fy = (y - j)[:, None]; fx = (x - i)[None, :]; k = (i + 1) % a.shape[1]
    return (a[j][:, i] * (1 - fx) + a[j][:, k] * fx) * (1 - fy) + (a[j + 1][:, i] * (1 - fx) + a[j + 1][:, k] * fx) * fy


def centers(w, h):
    return 90 - (np.arange(h) + .5) * 180 / h, -180 + (np.arange(w) + .5) * 360 / w


def save(a, name):
    Image.fromarray(np.clip(np.round(a), 0, 255).astype("u1")).save(os.path.join(OUT, name), optimize=True)
    print(name, os.path.getsize(os.path.join(OUT, name)))


def precip():
    """年降水量（毫米）。IMERG 的卫星反演在高纬冰雪面上偏差大，纬度 55°–65° 之间过渡到 MERRA-2 校正降水"""
    la, lo = centers(1440, 720)
    raw = grid("IMERG.12", (1800, 3600)) * 365.25
    im = sum(sample(raw, la + dy, lo + dx, -89.95, .1, -179.95, .1) for dy in (-.08, 0, .08) for dx in (-.08, 0, .08)) / 9  # 0.1° 取平均到 0.25°
    me = sample(grid("PRECTOTCORR.12", (361, 576)) * 365.25, la, lo, -90, .5, -180, .625)
    w = np.clip((np.abs(la) - 55) / 10, 0, 1)[:, None]
    return im * (1 - w) + me * w, im, me


# 陆海对照点的逐月气温，直接打印，抄进 data.js
POINTS = [(40, 105), (40, 110), (40, 100), (40, -170), (40, 180), (40, -100), (45, 90), (50, 100), (50, -160), (40, -40)]


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    la, lo = centers(1024, 512)
    for i, n in ((0, "t_jan"), (6, "t_jul")):
        save((sample(t2m(i), la, lo, -90, .5, -180, .625) + 70) * 2.2, n + ".png")
    p, im, me = precip(); save(np.sqrt(np.maximum(p, 0)) * 3.6, "p_year.png")
    if len(sys.argv) > 3:
        edges = [25, 50, 100, 200, 500, 1000, 1500, 2000, 3000]
        cols = np.array([[250, 224, 160], [247, 236, 190], [240, 243, 205], [214, 236, 190], [160, 216, 180], [100, 190, 205], [60, 145, 205], [40, 100, 180], [30, 60, 145], [60, 30, 120]], "u1")
        Image.fromarray(np.vstack([cols[np.digitize(q, edges)] for q in (p, im, me)])).resize((1440, 2160)).save(os.path.join(sys.argv[3], "precip.png"))
    for p_ in POINTS:
        v = [round(float(sample(t2m(i), np.array([p_[0]], "f8"), np.array([p_[1]], "f8"), -90, .5, -180, .625)[0, 0]), 1) for i in range(12)]
        print(p_, v, "max", v.index(max(v)) + 1, "min", v.index(min(v)) + 1)
