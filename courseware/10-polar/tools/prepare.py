#!/usr/bin/env python3
"""把下载的原始数据处理成课件素材。只在制作时运行，不进成品。
用法：python3 -I tools/prepare.py <原始数据目录> <输出目录> <预览目录> [relief ice berg]
需要 numpy、scipy、Pillow。原始数据的来源见 assets/SOURCES.md，下载命令见 tools/download.sh。

极地图一律用方位等距投影：极点在正中，半径与“离极点的纬度差”成正比，边缘是 60°。
南极：0° 经线朝上，90°E 朝右；北极：0° 经线朝下，90°E 朝右（和地图册一致，也就是从极点上空看到的样子）。"""
import sys, site, struct, math, json, csv, glob
sys.path.append(site.getusersitepackages())
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
RAW, OUT, PREVIEW = sys.argv[1:4]; TODO = sys.argv[4:] or ['relief', 'ice', 'berg']
D2R = math.pi / 180; EDGE = 30.0


def polar(n, south, edge=EDGE):
    """n × n 像素的极地图 → 每个像素的纬度、经度、到极点的纬度差"""
    c = (np.arange(n) + .5) / n * 2 - 1; x, y = np.meshgrid(c, -c); r = np.hypot(x, y) * edge
    lon = np.arctan2(x, y if south else -y) / D2R
    return np.where(True, (90 - r) * (-1 if south else 1), 0), lon, r


def stereo(lat, lon, south, ts, lon0=0., a=6378137., e=0.0818191908426):
    """极球面投影（米）。ts：标准纬线"""
    p = np.abs(lat) * D2R; l = (lon - lon0) * D2R; c = ts * D2R
    t = lambda f: np.tan(math.pi / 4 - f / 2) / (((1 - e * np.sin(f)) / (1 + e * np.sin(f))) ** (e / 2))
    m = math.cos(c) / math.sqrt(1 - (e * math.sin(c)) ** 2); r = a * m * t(p) / t(c)
    return r * np.sin(l), (r if south else -r) * np.cos(l)


def sample_ll(a, lat, lon, order=1):
    h, w = a.shape; pad = 4; p = np.concatenate([a[:, -pad:], a, a[:, :pad]], 1)
    y = np.clip((90 - lat) / 180 * h - .5, 0, h - 1); x = (lon + 180) / 360 * w - .5
    return ndi.map_coordinates(p, [y, x + pad], order=order, mode='nearest')


def ramp(v, stops):
    xs = [s[0] for s in stops]; c = np.array([[int(s[1][i:i + 2], 16) for i in (1, 3, 5)] for s in stops], float)
    return np.stack([np.interp(v, xs, c[..., k]) for k in range(3)], -1)


def shade(z, n, k):
    d = 2 * EDGE * 111200 / n; gy, gx = np.gradient(z * k / d); q = np.sqrt(gx ** 2 + gy ** 2 + 1)
    L = np.array([-.55, -.55, .63]); return (-gx * L[0] - gy * L[1] + L[2]) / q


def jpg(a, name, q=84):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{OUT}/{name}', quality=q, optimize=True)


def fields(n, south, over=3):
    """冰面（陆地和海底表面）、冰下基岩，单位米。过采样后平均，避免锯齿"""
    m = n * over; lat, lon, _ = polar(m, south); out = []
    for f in ('surface', 'bed'):
        im = Image.open(f'{RAW}/etopo/{f}.tif'); W, H = im.size
        a = np.asarray(im.crop((0, H - H // 5, W, H) if south else (0, 0, W, H // 5)), np.float32)
        full = np.zeros((H, W), np.float32); full[-a.shape[0]:] = a if south else full[-a.shape[0]:]
        if not south: full[:a.shape[0]] = a
        out.append(sample_ll(full, lat, lon).reshape(n, over, n, over).mean((1, 3)))
    return out


def ice_base(surf, bed, ice):
    """冰的底面：搁在岩石上的取基岩；漂着的冰架按浮力算（冰 917，海水 1028 千克/立方米）"""
    return np.where(ice, np.maximum(bed, -surf / (1028 / 917 - 1)), surf)


def ice_mask(surf, bed):
    m = (surf - bed > 12) & (surf > 1); return ndi.binary_opening(m, iterations=1)


def do_relief():
    stats = {}
    for south in (0, 1):
        s = 's' if south else 'n'; n = 1536; surf, bed = fields(n, south, 2); lat, lon, r = polar(n, south)
        ice = ice_mask(surf, bed)
        # 卫星影像（NASA 蓝色弹珠）重投影到方位等距
        im = np.asarray(Image.open(f'{RAW}/gibs/bmb_{s}.jpg'), np.float32); N = im.shape[0]
        x, y = stereo(lat, lon, south, 71 if south else 70, 0 if south else -45)
        px, py = (x + 3.5e6) / 7e6 * N - .5, (3.5e6 - y) / 7e6 * N - .5
        sat = np.stack([ndi.map_coordinates(im[..., k], [py, px], order=1, mode='nearest') for k in range(3)], -1)
        sat = 255 * (sat / 255) ** .84
        snow = sat.min(-1) > 150; k = shade(surf, n, 26)  # 冰面坡度很小，夸大后才看得出起伏
        lit = np.clip(.60 + .62 * k, .45, 1.2)[..., None]
        c = np.where(snow[..., None] | ice[..., None], np.array([232, 243, 252]) * lit, sat * np.clip(.72 + .48 * shade(surf, n, 9), .6, 1.25)[..., None])
        jpg(c, f'{s}_top.jpg', 84)
        # 冰下：陆地按地图册分层设色，海洋按深浅；被冰盖住、低于海平面的陆地用深绿
        shelf = ice & (ice_base(surf, bed, ice) > bed + 60)  # 漂着的冰架，下面是海
        sea = (bed < 0) & (~ice | shelf); low = (bed < 0) & ice & ~shelf
        land = ramp(bed, [(0, '#6fae62'), (300, '#a9c973'), (800, '#e6d488'), (1500, '#d9a860'), (2500, '#b97c48'), (4000, '#8f5636')])
        deep = ramp(-bed, [(0, '#b9e3f4'), (200, '#8fcbea'), (1000, '#5aa3d8'), (2500, '#3577ba'), (4000, '#1f5396'), (6000, '#123a72')])
        dark = ramp(-bed, [(0, '#5f9c62'), (800, '#3f7d5c'), (2000, '#2b5f55'), (3500, '#1d4850')])
        c = np.where(sea[..., None], deep, np.where(low[..., None], dark, land)) * np.clip(.50 + .80 * shade(bed, n, 16), .35, 1.4)[..., None]
        jpg(c, f'{s}_bed.jpg', 84)
        # 海陆分界（原本的陆地加冰盖，不含漂浮的海冰）：到边界的距离，128 是边界
        m = 2048; sb, bb = fields(m, south, 1); lm = (sb > 0); sd = ndi.distance_transform_edt(lm) - ndi.distance_transform_edt(~lm)
        sd = np.asarray(Image.fromarray(sd.astype(np.float32)).resize((1024, 1024), Image.BOX)); Image.fromarray(np.clip(128 + sd * 12, 0, 255).astype(np.uint8)).save(f'{OUT}/{s}_land.png', optimize=True)
        # 高程网格：R、G 存基岩（10 米一级，加 1000），B 存冰厚（20 米一级）；冰架的底面不贴基岩，所以冰面 = 底面 + 冰厚
        g = 385; S, B = fields(g, south, 4); I = ice_mask(S, B); base = ice_base(S, B, I); th = np.where(I, S - base, 0)
        b = np.round(B / 10).astype(int) + 1000; t = np.clip(np.round(th / 20), 0, 255).astype(int); t = np.where(I & (t < 1), 1, t)
        afl = I & (base > B + 60)  # 漂着的冰架
        z = np.where(I, S, np.where(B > 0, B, 0)); z = np.clip(np.round(z / 20), 0, 255).astype(np.uint8)
        Image.fromarray(np.stack([b >> 8, b & 255, t], -1).astype(np.uint8)).save(f'{OUT}/{s}_h.png', optimize=True)
        Image.fromarray(z).save(f'{OUT}/{s}_z.png', optimize=True)
        la, lo, rr = polar(g, south); w = np.where(rr < EDGE, np.sin(rr * D2R) / np.maximum(rr * D2R, 1e-6), 0); cell = (2 * EDGE / g * D2R * 6371) ** 2
        gr = I & ~afl if south else I & (lo < -10) & (lo > -75)
        stats[s] = dict(ice_area_wan=round(float((w * gr).sum() * cell / 1e4)), mean_thick=round(float((w * gr * th).sum() / (w * gr).sum())), max_thick=round(float(th.max())),
                        mean_thick_with_shelf=round(float((w * I * th).sum() / (w * I).sum())), mean_surface=round(float((w * I * S).sum() / (w * I).sum())), pole_surface=round(float(S[g // 2, g // 2])), pole_bed=round(float(B[g // 2, g // 2])), pole_thick=round(float(th[g // 2, g // 2])),
                        bed_below_sea=round(float((w * gr * (B < 0)).sum() / (w * gr).sum()), 3))
    json.dump(stats, open(f'{PREVIEW}/stats.json', 'w'), indent=1); print(json.dumps(stats, indent=1))
    W = Image.new('RGB', (1800, 1200))
    for i, s in enumerate('sn'):
        for j, k in enumerate(['top.jpg', 'bed.jpg', 'land.png']): W.paste(Image.open(f'{OUT}/{s}_{k}').convert('RGB').resize((600, 600)), (j * 600, i * 600))
    W.save(f'{PREVIEW}/relief.jpg')


def tif16(p):
    b = open(p, 'rb').read(); o = struct.unpack('<I', b[4:8])[0]; t = {}
    for i in range(struct.unpack('<H', b[o:o + 2])[0]):
        q = o + 2 + i * 12; k, ty, c = struct.unpack('<HHI', b[q:q + 8]); f = {3: 'H', 4: 'I'}.get(ty)
        if not f: continue
        n = struct.calcsize(f'<{c}{f}'); at = q + 8 if n <= 4 else struct.unpack('<I', b[q + 8:q + 12])[0]; v = struct.unpack(f'<{c}{f}', b[at:at + n]); t[k] = (c, v[0], v)
    w, h = t[256][1], t[257][1]; assert t[259][1] == 1 and t[258][1] == 16
    off, cnt = t[273][2], t[279][2]
    return np.frombuffer(b''.join(b[p:p + n] for p, n in zip(off, cnt)), '<u2').reshape(h, w).astype(np.float32)


def ice_frame(p, n=256):
    """NSIDC 25 千米网格的海冰密集度 → 方位等距 n × n，0–1。极点附近卫星看不到的圆洞和陆地格子按最近的值补"""
    a = tif16(p); hole, land, miss = a == 2510, (a == 2530) | (a == 2540), a == 2550
    v = np.where(a <= 1000, a / 1000, 0); bad = hole | land | miss
    dist, (iy, ix) = ndi.distance_transform_edt(bad, return_indices=True); v = np.where((dist <= 2.9) | hole, v[iy, ix], 0)  # 只往陆地里补两三格，免得河湾里出现假的冰
    if hole.any():  # NSIDC 统计面积时也把这个圆洞算作有冰；填充后抹匀，不留圆圈
        v[hole] = np.maximum(v[hole], .6); s = v.copy(); near = ndi.binary_dilation(hole, iterations=2)
        for _ in range(60): s = np.where(near, ndi.uniform_filter(s, 3), v)
        v = s
    lat, lon, _ = polar(n * 3, 0); x, y = stereo(lat, lon, 0, 70, -45, 6378273., 0.081816153)
    f = ndi.map_coordinates(v, [(5850000 - y) / 25000 - .5, (x + 3850000) / 25000 - .5], order=1, mode='constant')
    return f.reshape(n, 3, n, 3).mean((1, 3)), int(miss.sum())


def do_ice():
    rows = [r for r in csv.reader(open(f'{RAW}/nsidc/N_09_extent_v4.0.csv'))][1:]; years = [int(r[0]) for r in rows]; ext = [float(r[4]) for r in rows]
    assert years == list(range(1979, 2027)); A = Image.new('L', (2048, 1536)); early = []
    for i, y in enumerate(years):
        f, miss = ice_frame(f'{RAW}/nsidc/tif/N_{y}09_concentration_v4.0.tif'); A.paste(Image.fromarray(np.round(f * 255).astype(np.uint8)), (i % 8 * 256, i // 8 * 256))
        if i < 10: early.append(f)
        if miss: print(y, '缺测格数', miss)
    Image.fromarray(np.round(np.mean(early, 0) * 255).astype(np.uint8)).save(f'{OUT}/ice_early.png', optimize=True)  # 1979—1988 年 9 月平均，用来画对比线
    A.save(f'{OUT}/ice.png', optimize=True); A.resize((1024, 768)).save(f'{PREVIEW}/ice.jpg')
    f, _ = ice_frame(f'{RAW}/nsidc/N_202603_concentration_v4.0.tif', 512); Image.fromarray(np.round(f * 255).astype(np.uint8)).save(f'{OUT}/ice_march.png', optimize=True)
    json.dump(dict(first=1979, extent=ext), open(f'{OUT}/extent.json', 'w')); m = lambda a: sum(a) / len(a)
    print('1979—1988 平均', round(m(ext[:10]), 3), '2017—2026 平均', round(m(ext[-10:]), 3), '减少', round(1 - m(ext[-10:]) / m(ext[:10]), 3), '最小', min(ext), years[ext.index(min(ext))])


def do_berg():
    for i, d in enumerate(['2023-01-21', '2023-01-25', '2023-02-05', '2023-02-20']):
        Image.open(f'{RAW}/gibs/berg_{d}.jpg').convert('RGB').save(f'{OUT}/berg{i + 1}.jpg', quality=82, optimize=True)


for t in TODO: globals()['do_' + t]()
