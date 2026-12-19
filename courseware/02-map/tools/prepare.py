# 把下载的原始数据处理成课件素材。用法：python3 prepare.py <原始数据目录>
# 依赖（只在处理数据时用，不进课件）：numpy pillow scipy netCDF4。原始数据的下载地址见 assets/SOURCES.md。
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, label, map_coordinates
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); raw = lambda p: os.path.join(RAW, p); out = lambda p: os.path.join(OUT, p)
meta = {}

def pack(name, z, unit, **extra):
    """高程写成 PNG：R 为高 8 位，G 为低 8 位，值 = base + (R*256+G)*unit"""
    base = float(math.floor(z.min())); q = np.round((z - base) / unit).astype(np.uint32); assert q.max() < 65536
    Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype(np.uint8)).save(out(name + '.png'), optimize=True)
    meta[name] = dict(w=z.shape[1], h=z.shape[0], base=base, unit=unit, min=round(float(z.min()), 1), max=round(float(z.max()), 1), **extra)

# ---------- 主地形：4.6 km 见方 ----------
LA, LO, HALF = 48.81771, -113.66135, 2300.
z = np.array(Image.open(raw('dem/w2.tif')), dtype=float); cell = 2 * HALF / z.shape[0]
z = gaussian_filter(z, 9 / cell)                     # 轻度平滑（标准差 9 米），去掉碎石、树冠留下的毛刺
N = 512; g = (np.arange(N) / (N - 1)) * (z.shape[0] - 1); yy, xx = np.meshgrid(g, g, indexing='ij')
pack('mountain', map_coordinates(z, [yy, xx], order=1), .1, size=2 * HALF, lat=LA, lon=LO)
Image.open(raw('img/naip.jpg')).resize((1792, 1792), Image.LANCZOS).save(out('mountain.jpg'), quality=80, optimize=True, progressive=True)

# ---------- 主地形上的湖泊、河流、公路、步道（局部坐标：米，x 向东，y 向南，原点在左上角） ----------
kx = 111320 * math.cos(math.radians(LA)); ky = 111200
loc = lambda p: (round((p[0] - LO) * kx + HALF, 1), round(HALF - (p[1] - LA) * ky, 1))
def lines(f, keep=lambda p: True):
    r = []
    for x in json.load(open(raw(f)))['features']:
        if not keep(x['properties']): continue
        g = x['geometry']; cs = g['coordinates']; parts = [cs] if g['type'] == 'LineString' else [cs[0]] if g['type'] == 'Polygon' else cs if g['type'] == 'MultiLineString' else [c[0] for c in cs]
        for c in parts:
            pts = [loc(p) for p in c]; q = [pts[0]]
            for p in pts[1:-1]:
                if math.hypot(p[0] - q[-1][0], p[1] - q[-1][1]) > 12: q.append(p)
            q.append(pts[-1])
            if any(-50 < a < 2 * HALF + 50 and -50 < b < 2 * HALF + 50 for a, b in q): r.append([v for p in q for v in p])
    return r
vec = dict(lake=lines('vec/nhd12.json'), river=lines('vec/nhd6.json', lambda p: p.get('ftype') in (460, 558)), road=lines('vec/tr32.json'), trail=lines('vec/tr37.json'))
json.dump(vec, open(out('legend.json'), 'w'), separators=(',', ':'))

# ---------- 场景 1：同一中心、五级比例尺的影像，投影到 UTM 11N ----------
def utm_inv(E, N_, lon0=-117.):
    a, f, k0 = 6378137., 1 / 298.257222101, .9996; e2 = f * (2 - f); ep = e2 / (1 - e2); x = E - 500000; M = N_ / k0
    mu = M / (a * (1 - e2 / 4 - 3 * e2**2 / 64)); e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    p = mu + (3 * e1 / 2 - 27 * e1**3 / 32) * np.sin(2 * mu) + 21 * e1**2 / 16 * np.sin(4 * mu) + 151 * e1**3 / 96 * np.sin(6 * mu)
    C = ep * np.cos(p)**2; T = np.tan(p)**2; n = a / np.sqrt(1 - e2 * np.sin(p)**2); r = a * (1 - e2) / (1 - e2 * np.sin(p)**2)**1.5; D = x / (n * k0)
    la = p - n * np.tan(p) / r * (D**2 / 2 - (5 + 3 * T + 10 * C - 4 * C**2 - 9 * ep) * D**4 / 24 + (61 + 90 * T + 298 * C + 45 * T**2) * D**6 / 720)
    lo = (D - (1 + 2 * T + C) * D**3 / 6 + (5 - 2 * C + 28 * T) * D**5 / 120) / np.cos(p)
    return np.degrees(la), lon0 + np.degrees(lo)
CX, CY = 276700., 4180900.
def warp(f, box, km, W=1600, H=1200):
    im = np.array(Image.open(raw(f)).convert('RGB'), dtype=float); w = km * 1000; h = w * .75
    e = CX - w / 2 + (np.arange(W) + .5) / W * w; n = CY + h / 2 - (np.arange(H) + .5) / H * h; E, NN = np.meshgrid(e, n); la, lo = utm_inv(E, NN)
    px = (lo - box[0]) / (box[2] - box[0]) * im.shape[1] - .5; py = (box[3] - la) / (box[3] - box[1]) * im.shape[0] - .5; assert px.min() > -1 and py.min() > -1 and px.max() < im.shape[1] and py.max() < im.shape[0], (px.min(), px.max(), py.min(), py.max())
    return np.dstack([map_coordinates(im[..., c], [py, px], order=1, mode='nearest') for c in range(3)])
def tone(a, gain, gamma): return Image.fromarray(np.clip(255 * np.clip(a * gain / 255, 0, 1)**gamma, 0, 255).astype(np.uint8))
tone(warp('img/g_bm.jpg', (-125.6, 33.6, -113.4, 41.9), 960), 1.2, .9).save(out('scale1.jpg'), quality=80, optimize=True, progressive=True)
tone(warp('img/g_weld.jpg', (-121.1, 36.6, -118., 39.), 240), 1., 1.).save(out('scale2.jpg'), quality=78, optimize=True, progressive=True)
tone(warp('img/g_weld60.jpg', (-119.95, 37.5, -119.1, 38.), 60), 1., 1.).save(out('scale3.jpg'), quality=78, optimize=True, progressive=True)
tone(np.array(Image.open(raw('img/z12.jpg')).convert('RGB'), dtype=float), 1.1, .85).save(out('scale4.jpg'), quality=78, optimize=True, progressive=True)
tone(np.array(Image.open(raw('img/z2.4.jpg')).convert('RGB'), dtype=float), 1.05, .9).save(out('scale5.jpg'), quality=78, optimize=True, progressive=True)

# ---------- 场景 6：世界地形和五块典型地形（ETOPO 2022） ----------
import netCDF4
def nc(n):
    d = netCDF4.Dataset(raw('etopo/' + n + '.nc')); z = np.ma.filled(d['z'][:], 0).astype(float); la, lo = np.array(d['latitude'][:]), np.array(d['longitude'][:])
    return (z, la, lo) if la[0] > la[-1] else (z[::-1], la[::-1], lo)
z, la, lo = nc('world'); assert z.shape == (1800, 3599)
z = np.roll(np.hstack([z, z[:, -1:]]), 1800, axis=1)      # 最东一列服务器没给，用相邻列补；左边缘改为 180°W
sea, _n = label(z < 0); ocean = np.bincount(sea[sea > 0].ravel()).argmax(); below = (z < 0) & (z > -28.5) & (sea != ocean)
z[below] = 1                                           # 里海沿岸等低于海平面的陆地按 1 米着色，免得画成海
z = (z[0::2, 0::2] + z[1::2, 0::2] + z[0::2, 1::2] + z[1::2, 1::2]) / 4
pack('world', np.round(z / 5) * 5, 5)
for name, (a0, a1, o0, o1) in dict(andes=(-14, -6, 280, 290), congo=(-13, 10, 9, 34), amazon=(-11, 3, 289, 311), brazil=(-25, -13, 307, 321), kazakh=(48.2, 51.4, 66, 72)).items():
    z, la, lo = nc(dict(andes='peru', brazil='brazil1').get(name, name)); m = (la >= a0) & (la <= a1); n = (lo >= o0) & (lo <= o1); z = z[m][:, n]; mid = math.radians((a0 + a1) / 2)
    W_, H_ = (o1 - o0) * 111.32 * math.cos(mid), (a1 - a0) * 111.2; S = 320; nx = S if W_ >= H_ else round(S * W_ / H_); ny = S if H_ > W_ else round(S * H_ / W_)
    z = gaussian_filter(z, max(.1, z.shape[1] / nx / 2.2)); yy, xx = np.meshgrid(np.linspace(0, z.shape[0] - 1, ny), np.linspace(0, z.shape[1] - 1, nx), indexing='ij')
    pack(name, map_coordinates(z, [yy, xx], order=1), 1, km=[round(W_), round(H_)], box=[a0, a1, o0, o1])
json.dump(meta, open(out('meta.json'), 'w'), indent=1)
print(json.dumps(meta)); [print(f, os.path.getsize(out(f))) for f in sorted(os.listdir(OUT))]
