#!/usr/bin/env python3
"""把下载的原始数据处理成课件用的小文件。只在制作时运行，不进课件成品。
用法：python build_data.py <原始数据目录> <输出目录 assets/>
需要 numpy scipy h5py tifffile imagecodecs（装在临时的虚拟环境里即可）。原始数据的网址见 assets/SOURCES.md。
"""
import sys, os, csv, json, gzip, collections
import numpy as np, h5py, tifffile
from scipy.io import netcdf_file
from scipy import ndimage as ndi
SRC, OUT = sys.argv[1], sys.argv[2]
src = lambda *p: os.path.join(SRC, *p)
def save(name, data):
    with open(os.path.join(OUT, name), 'wb') as f: f.write(data)
    print(name, len(data))

# ---------- 1. 气候类型：柯本分类归并成课本的类型名称 ----------
KG = 'Af Am Aw BWh BWk BSh BSk Csa Csb Csc Cwa Cwb Cwc Cfa Cfb Cfc Dsa Dsb Dsc Dsd Dwa Dwb Dwc Dwd Dfa Dfb Dfc Dfd ET EF'.split()
TYPES = ['', '热带雨林', '热带草原', '热带季风', '热带沙漠', '亚热带季风和湿润', '地中海', '温带季风', '温带大陆性', '温带海洋性', '寒带', '高原山地']
RAIN, SAV, TMON, TDES, SUB, MED, MON, CON, OCE, POL, MTN = range(1, 12)
kg = tifffile.imread(src('koppen', '1991_2020', 'koppen_geiger_0p1.tif'))          # 0.1°，0 是海洋
H, W = kg.shape
lat = (90 - .05 - np.arange(H) * .1)[:, None] * np.ones((1, W)); lon = np.ones((H, 1)) * (-180 + .05 + np.arange(W) * .1)[None, :]
nc = netcdf_file(src('etopo', 'etopo_0p1.nc'), mmap=False); alt = nc.variables['altitude'][:].astype('f4')[::-1]  # 1801×3601，格点
alt = np.maximum(alt, 0); alt = (alt[:-1, :-1] + alt[1:, 1:]) / 2
high = ndi.uniform_filter(alt, 7, mode='wrap')                                     # 0.7° 平均海拔
h5 = h5py.File(src('koppen', '1991_2020', 'ensemble_mean_0p5.nc'), 'r'); T5 = h5['air_temperature'][:]; P5 = h5['precipitation'][:]
annP = np.kron(np.nan_to_num(P5.sum(0)), np.ones((5, 5)))
K = lambda *n: np.isin(kg, [KG.index(x) + 1 for x in n])
box = lambda a, b, c, d: (lat >= a) & (lat <= b) & (lon >= c) & (lon <= d)
al = np.abs(lat); t = np.zeros_like(kg)
S_ASIA = box(5, 28, 68, 125)                                    # 南亚、中南半岛、华南沿海、菲律宾
E_ASIA = box(33, 56, 104, 146)                                  # 亚欧大陆东部的温带地区
EUROPE = box(38, 72, -12, 60)
t[K('Af')] = RAIN
t[K('Am')] = RAIN; t[K('Am') & S_ASIA & (lat > 8)] = TMON
t[K('Aw')] = SAV; t[K('Aw') & S_ASIA & (lat > 7)] = TMON
t[K('BWh')] = TDES
t[K('BWk')] = CON; t[K('BWk') & (al < 35) & (high < 2500) & ~box(30, 35, 60, 125)] = TDES   # 阿塔卡马、纳米布等沿海荒漠
t[K('BSh')] = SAV; t[K('BSh') & S_ASIA] = TMON; t[K('BSh') & (al > 27)] = TDES; t[K('BSh') & (lat < -20)] = SAV
t[K('BSh') & box(20, 32, 68, 90)] = TMON
t[K('BSk')] = CON; t[K('BSk') & (lat < 0) & ~box(-56, -28, -76, -60)] = SAV                # 南部非洲和澳大利亚的半干旱区
t[K('BSk') & box(34, 44, -6, 12)] = MED; t[K('BSk') & box(28, 37, -10, 40)] = MED
t[K('BSk') & E_ASIA & (annP >= 400)] = MON                                                 # 400 毫米年降水量线以东
t[K('Csa', 'Csb', 'Csc')] = MED; t[K('Csb', 'Csc') & box(42, 62, -135, -115)] = OCE; t[K('Csb', 'Csc') & (lat < -39)] = OCE
t[K('Cfa', 'Cwa')] = SUB
t[K('Cfa') & EUROPE] = CON; t[K('Cfa') & box(38, 47, -10, 14.5)] = MED
t[K('Cwa') & S_ASIA & (lat < 24)] = TMON; t[K('Cwa') & box(20, 32, 70, 92)] = TMON         # 印度北部
t[K('Cwa', 'Cwb', 'Cwc') & box(-25, 20, -20, 52) & (lat > -24)] = SAV                      # 非洲内陆高原
t[K('Cwa', 'Cwb') & box(-20, 8, -62, -35)] = SAV
t[K('Cfb', 'Cfc', 'Cwb', 'Cwc') & (t == 0)] = OCE
t[K('Cwb', 'Cwc', 'Cfb') & box(18, 34, 68, 125)] = SUB                                     # 云贵高原等
t[K('Cfb') & box(25, 43, -100, -72)] = SUB; t[K('Cfb') & box(40, 60, 17, 60)] = CON
t[K('Cfb', 'Cwb') & box(-33, 15, -62, -34)] = SUB
t[K('Cfb', 'Cwb') & box(-36, -20, 15, 35)] = SUB
t[K('Dsa', 'Dsb', 'Dsc', 'Dsd', 'Dfa', 'Dfb', 'Dfc', 'Dfd', 'Dwa', 'Dwb', 'Dwc', 'Dwd')] = CON
t[K('Dwa', 'Dwb', 'Dfa', 'Dfb') & E_ASIA & (annP >= 400) & (lon > 108)] = MON
far = (np.maximum(0, 136 - lon) / 17) ** 2 + (np.maximum(0, lat - 43) / 11.5) ** 2          # 向西、向北收成弧线，大致以大兴安岭和外兴安岭为界
t[K('Dwc', 'Dfc') & box(42, 56, 112, 146) & (annP >= 400)] = MON
t[(t == MON) & (lat > 43) & (far > 1)] = CON
t[K('Dsa', 'Dsb') & box(30, 42, 25, 50)] = CON
t[K('ET', 'EF')] = POL; t[K('ET', 'EF') & (al < 58) & (high > 500)] = MTN; t[K('ET', 'EF') & box(56, 63, -156, -120)] = MTN
t[K('Csa', 'Csb', 'Csc') & box(33, 45, 46, 80)] = CON
t[K('Csa', 'Csb', 'Csc', 'Cfb', 'Cfc', 'Cwb', 'Cwc') & (al < 24) & ~box(18, 24, 90, 125)] = SAV
t[K('Csa', 'Csb', 'Csc', 'Cfb', 'Cfc', 'Cwb', 'Cwc') & (al < 24) & (high > 1500) & ~box(18, 24, 90, 125) & ~box(-24, -5, 10, 40)] = MTN   # 埃塞俄比亚高原、墨西哥高原、新几内亚山地等
t[K('Af', 'Am') & (lat < -21)] = SUB; t[K('Am', 'Af') & box(24, 28, -83, -79)] = SAV
t[K('BWk') & box(-56, -26, -69.5, -60)] = CON
t[(kg > 0) & (high >= 2500) & (al < 60)] = MTN                                             # 一条规则：平均海拔 2500 米以上
t[(t == CON) & box(35, 47, -120, -104) & (high >= 2150)] = MTN; t[(t == CON) & box(47, 58, -130, -112) & (high >= 1500)] = MTN   # 落基山脉较低，门槛放宽
t[K('Cfb', 'Cwb') & box(20, 30, -110, -97)] = MTN; t[K('ET', 'EF') & box(-58, -35, -78, -64)] = MTN
t[(kg > 0) & (lat < -60)] = POL
assert not ((kg > 0) & (t == 0)).any(), [KG[i - 1] for i in np.unique(kg[(kg > 0) & (t == 0)])]

land = kg > 0
# 地区规则：柯本的数值界线和课本的界线不一样的地方，按课本的文字说法改。去斑块前后各用一次
line = lambda x, *p: np.interp(x, [q[0] for q in p], [q[1] for q in p])
QINHUAI = line(lon, (104, 34), (108, 33.9), (110, 33.8), (112, 33.5), (113.5, 32.7), (115.5, 32.6), (117.4, 32.95), (118.6, 33.3), (120.3, 33.9), (123, 33.9))   # 秦岭—淮河一线
TROPIC = line(lon, (99, 24), (101, 23.4), (104, 22.9), (106, 22.7), (107, 22), (108, 21.7), (125, 21.7))                       # 去斑块时的初分，88°—110.9°E 最后由下面的等值线重新划分
KHINGAN = line(lat, (41.8, 116.8), (44, 118.6), (46, 119.9), (48, 121), (56, 121))                                            # 大兴安岭一线，往北收成弧线，漠河在内
NORTHEAST = (lat > 41.8) & (lon > KHINGAN) & (lon < 136) & ((np.maximum(0, 126 - lon) / 5) ** 2.5 + (np.maximum(0, lat - 48) / 6.6) ** 2.5 < 1)
WEIHE = line(lon, (104.4, 34.8), (106, 35.9), (107.3, 36.8), (108.4, 37.8))                                                  # 渭河上游到陕北
ASIA35 = line(lon, (35, 35), (41, 35), (44, 34.4), (48, 34.8), (53, 34.5), (57, 35), (61, 34.6), (66, 34.2), (72, 34.6))       # 亚洲大约 35°N
US38 = line(lon, (-101, 36.8), (-95, 37.5), (-88, 38), (-82, 37.5), (-78, 37.9), (-74, 38.4))                                  # 北美东部大约 38°N
def region(t):
    t = t.copy(); e = (lon > 104.4) & (lon < 123)
    t[e & (lat > QINHUAI) & (lat < 40) & (t == SUB)] = MON; t[e & (lon > 105) & (lat < QINHUAI) & (lat > 28) & np.isin(t, (MON, CON))] = SUB
    t[e & (lat > QINHUAI) & (lat < WEIHE) & (lon < 110) & (annP >= 400) & (high < 2500) & np.isin(t, (CON, MTN))] = MON                      # 渭河上游
    t[(t == CON) & NORTHEAST] = MON                                                                                          # 大兴安岭以东到漠河
    t[(t == TMON) & (lon > 99) & (lon < 123) & (lat > TROPIC)] = SUB
    t[(t == TDES) & box(33, 50, 35, 90) & (lat > ASIA35)] = CON                                                                                # 中亚
    t[(t == SUB) & box(36, 50, -105, -65) & (lat > US38)] = CON                                                                              # 北美东部
    return t
def strip(codes, b, grow, top=1e9):  # 沿海窄条：原始资料里有，去斑块时会被抹掉。略微加宽连成一条
    return ndi.binary_dilation(K(*codes) & box(*b), iterations=grow) & land & (high < top)

def mode(a, land, size, rounds):  # 众数滤波：去掉零碎斑点，界线从简
    for _ in range(rounds):
        n = np.stack([ndi.uniform_filter((a == k).astype('f4'), size, mode=('nearest', 'wrap')) for k in range(1, 12)])
        a = np.where(land, n.argmax(0) + 1, 0).astype('u1')
    return a
arctic = (t == POL) & box(70, 72, -168, -140); t = mode(region(t), land, 9, 3)
# 小于约 1.5 平方度的孤立斑块并入周围
for _ in range(2):
    for k in range(1, 12):
        lb, n = ndi.label(t == k)
        if not n: continue
        size = ndi.sum(np.cos(np.radians(lat)), lb, range(1, n + 1)); small = np.isin(lb, np.where(size < 260)[0] + 1)
        if not small.any(): continue
        rest = np.where(small, 0, t); d, (iy, ix) = ndi.distance_transform_edt(rest == 0, return_indices=True)
        t = np.where(small & (d < 16), rest[iy, ix], t)
t[arctic] = POL                                                                             # 阿拉斯加北岸的寒带很窄，去斑块时会被抹掉，这里补回
t = mode(region(t), land, 5, 1); t[arctic] = POL
t[land & box(21.8, 23.4, 120, 121.6)] = TMON                                                                                 # 台湾南部
t[strip(['Cfb', 'Cfc'], (57, 69, 4, 16), 3, 900)] = OCE; t[strip(['Cfb', 'Cfc'], (63, 64.3, -24, -13), 2, 500)] = OCE          # 挪威沿海、冰岛南岸
t[strip(['Af', 'Am'], (-19.2, -15.5, 144, 147), 3)] = RAIN; t[strip(['Csa', 'Csb'], (-39, -32.5, 135, 141), 3)] = MED          # 澳大利亚东北沿海、阿德莱德一带
# ---------- 1b. 按气温和高程重新划分的两段界线：不用经线、纬线、折线，也不用任何国界数据 ----------
fill = lambda f: f[tuple(ndi.distance_transform_edt(np.isnan(f), return_indices=True)[1])]
fine = lambda f, rate=0: ndi.map_coordinates(fill(f + rate * alt.reshape(360, 5, 720, 5).mean((1, 3))), np.meshgrid((90 - .25 - lat[:, 0]) / .5, (lon[0] + 179.75) / .5, indexing='ij'), order=1, mode='nearest')
soft = lambda f, s: ndi.gaussian_filter(np.where(land, f, 0).astype('f4'), s) / np.maximum(ndi.gaussian_filter(land.astype('f4'), s), 1e-3)
def settle(t, dom, kinds, s):  # 只在 dom 里把 kinds 几类的界线磨圆
    k = np.array(kinds); r = k[np.stack([soft(t == x, s) for x in kinds]).argmax(0)]; return np.where(dom & np.isin(t, kinds), r, t).astype('u1')
COLD = fine(T5.min(0), .006) - .006 * ndi.uniform_filter(alt, 3, mode='wrap')               # 最冷月平均气温，按 0.6 ℃/100 米订正到 0.1°
RANGE = fine(T5.max(0) - T5.min(0))                                                          # 气温年较差
disk = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r
def south_asia(t):
    """88°—110.9°E 热带季风、亚热带季风、高原山地的界线。
    热带和亚热带：最冷月平均气温减去（年较差 − 12），取附近偏暖的格子（代表谷地），平滑后以 14.5 ℃ 为界。年较差 12 ℃ 的地方就相当于最冷月 14.5 ℃，
    比通行的 15 ℃ 略低；两广受寒潮影响，年较差大，界线偏南，滇南年较差小，界线偏北。高原山地：平滑后的海拔，喜马拉雅山 3500 米，往东渐变到云贵高原西侧的 2500 米。"""
    dom = land & np.isin(t, (TMON, SUB, MTN)) & (lon > 88) & (lon < 110.9) & (lat > 17) & (lat < 30) & ~((lat > 28.8) & (lon > 98)); win = np.s_[500:850, 2600:3000]
    idx = np.where(land, COLD - (RANGE - 12), -99); v = np.full(idx.shape, 10.); v[win] = np.maximum(ndi.percentile_filter(idx[win], 70, footprint=disk(4)), -20)
    mtn = soft(alt, 4) >= 3500 - 1000 * np.clip((lon - 97) / 4, 0, 1); sub = land & ~mtn & (soft(v, 6) < 14.5)
    wide = ndi.binary_opening(sub | (~land & (lon > 106) & (lat < 22)), disk(12)) & sub; thin = sub & ~wide; trop = land & ~mtn & ~sub   # 山坡上很窄的亚热带条带，按远近并入山地或低地
    n = np.where(mtn, MTN, np.where(wide, SUB, TMON)); n = np.where(thin, np.where(ndi.distance_transform_edt(~mtn) * 2 < ndi.distance_transform_edt(~trop), MTN, TMON), n)
    t = settle(np.where(dom, n, t), dom, (TMON, SUB, MTN), 5)
    for a, b in ((TMON, SUB), (SUB, TMON)):  # 海岸边的碎块
        lb, _ = ndi.label(t == a); size = np.bincount(lb.ravel())
        for j, sl in enumerate(ndi.find_objects(lb), 1):
            if size[j] < 60 and 2680 < sl[1].start and sl[1].stop < 2910 and sl[0].start > 600 and sl[0].stop < 730:
                m = lb == j
                if (ndi.binary_dilation(m) & (t == b)).any(): t[m] = b
    return settle(t, land & box(27.8, 30, 99.5, 104), (SUB, MTN), 4)                          # 和北面原有的山地界线接平
def poland(t):  # 温带海洋性和温带大陆性：最冷月平均气温 −0.5 ℃ 等温线
    dom = land & np.isin(t, (OCE, CON)) & box(51.2, 55, 13, 21); return settle(np.where(dom, np.where(soft(COLD, 5) > -.5, OCE, CON), t), land & box(50.8, 55, 13, 21), (OCE, CON), 4)
t0 = south_asia(t); t = poland(t0)

# ---------- 1c. 几个方框里的界线按自然指标重新划分，方框外一格不变 ----------
within = lambda b: (lat > b[0]) & (lat < b[1]) & (lon > b[2]) & (lon < b[3])
gap = lambda m: np.clip(ndi.distance_transform_edt(m) - ndi.distance_transform_edt(~m), -30, 30)   # 到界线的距离，里面为正
pctl = lambda f, q, r, w: ndi.percentile_filter(f[w], q, footprint=disk(r))
def merge(t, n, b, rim=1.5, clean=90):
    """方框 b（南、北、西、东）里用 n，离边缘 rim 度之内逐渐过渡到 t，接缝处不出现直线。rim 也可以按南、北、西、东分别给"""
    R = slice(int(round((90 - b[1]) * 10)) - 40, int(round((90 - b[0]) * 10)) + 40); C = slice(int(round((180 + b[2]) * 10)) - 40, int(round((180 + b[3]) * 10)) + 40)
    inn = within(b)[R, C]; T = t[R, C]; N = np.where(inn, n[R, C], T); la, lo = lat[R, C], lon[R, C]; r = np.broadcast_to(rim, 4)
    w = np.clip(np.minimum.reduce([(la - b[0]) / r[0], (b[1] - la) / r[1], (lo - b[2]) / r[2], (b[3] - lo) / r[3]]), 0, 1); w = w * w * (3 - 2 * w)
    ks = [k for k in range(1, 12) if ((T == k) | (N == k)).any()]; o = np.array(ks)[np.stack([(gap(N == k) if (N == k).any() else -30) * w + (gap(T == k) if (T == k).any() else -30) * (1 - w) for k in ks]).argmax(0)]
    o = np.where(inn & land[R, C], o, T)
    for k in ks:  # 碎块并入周围
        lb, _ = ndi.label(o == k); size = np.bincount(lb.ravel())
        for j in range(1, len(size)):
            m = lb == j
            if size[j] < clean and not (m & ~inn).any():
                g = ndi.binary_dilation(m) & ~m & (o > 0)
                if g.any(): o[m] = np.bincount(o[g]).argmax()
    t = t.copy(); t[R, C] = o; return t
YEARP = fine(P5.sum(0)); YEART = fine(T5.mean(0))
def rain(s, k, lim):  # 年降水量，按地形高低订正：比周围 1.1° 平均每高 100 米，多 k
    return soft(YEARP, s) * (1 + k * np.clip(ndi.gaussian_filter(alt, 1) - ndi.uniform_filter(alt, 11), -lim, lim) / 100)
def levant(t):
    """地中海东岸到两河流域上游。南面按年降水量：250 毫米以上是地中海，150—250 毫米是温带大陆性（草原、半荒漠），150 毫米以下是热带沙漠。
    北面地中海和温带大陆性的界线：最冷月平均气温 0.2 ℃。"""
    b = (33.5, 38.5, 35.5, 43.5); sub = within(b); lb, _ = ndi.label((t == CON) & sub); steppe = lb == lb[540, 2190]                # 35.95°N，39.05°E 所在的一块
    north = sub & ((t == CON) & ~steppe | (t == MED)) & (lat > 36.9); south = sub & ~north & (steppe | (t == TDES) | (t == MED)); P = rain(1, .1, 400)
    n = np.where(south, np.where(P >= 250, MED, np.where(P >= 150, CON, TDES)), t); return merge(t, np.where(north, np.where(soft(COLD, 1) > .2, MED, CON), n), b, (1.5, .2, 1.5, 1.5))
def zagros(t):
    """两河流域到扎格罗斯山。地中海：最冷月平均气温 4.5 ℃ 以上（山前低地），而且年降水量在 250 毫米以上；离地中海越远，海上来的水汽越少，
    600 千米以外每远 1 千米，门槛提高 2 毫米，所以这一带向东逐渐收尖。其余地方年降水量 130 毫米以上是温带大陆性，以下是热带沙漠。"""
    w = np.s_[490:600, 2110:2340]; sea = ~land[w] & (lat[w] > 31) & (lat[w] < 37) & (lon[w] < 37); far = np.full(t.shape, 9999.)
    far[w] = ndi.distance_transform_edt(~sea, sampling=(11.12, 11.12 * np.cos(np.radians(35.5)))); P = rain(1, .1, 400)
    n = np.where((soft(COLD, 2) >= 4.5) & (P >= 250 + 2 * np.maximum(0, far - 600)), MED, np.where(rain(1, .25, 300) >= 130, CON, TDES))
    return merge(t, np.where(land & np.isin(t, (MED, CON, TDES)) & (lon < 49.5), n, t), (32, 38.5, 41.5, 50), (3, 2.2, 2.2, 2.2))
def khyber(t):
    """开伯尔山口一带。高原山地：平滑后的海拔 2500 米以上；亚热带季风和温带大陆性：最冷月平均气温 7 ℃。"""
    n = np.where(soft(alt, 2) >= 2500, MTN, np.where(soft(COLD, 5) >= 7, SUB, CON)); return merge(t, np.where(land & np.isin(t, (SUB, CON, MTN)), n, t), (32.5, 35.5, 68, 74), .7, 60)
def sahel(t):  # 撒哈拉沙漠西段的南缘：年降水量 200 毫米；5.5°W 以东逐渐提高到方框外原有界线处的 418 毫米，斜着接上
    return merge(t, np.where(np.isin(t, (TDES, SAV)), np.where(rain(.5, .3, 300) < 200 + 218 * np.clip(lon + 5.5, 0, 1), TDES, SAV), t), (13, 18.5, -17.5, -4.5), (1, 1.5, .3, .4))
def himalaya(t):
    """喜马拉雅山南坡到横断山。高原山地：附近较低处（下四分位数）的海拔在 2900 米以上，往东到 98.5°E 渐变为 2700 米，界线随河谷进退。热带和亚热带的判据和 south_asia 相同，平滑减轻。"""
    b = (23, 30.5, 86, 99.5); w = np.s_[560:700, 2620:2840]; c = np.s_[580:690, 2640:2820]; i = np.s_[20:130, 20:200]; low = np.zeros(t.shape, 'f4'); warm = np.full(t.shape, 10., 'f4')
    low[c] = ndi.gaussian_filter(pctl(alt, 25, 1, w).astype('f4'), .7)[i]; warm[c] = ndi.gaussian_filter(np.maximum(pctl(np.where(land, COLD - (RANGE - 12), -20), 70, 4, w), -20).astype('f4'), 3)[i]
    mtn = low >= 2900 - 200 * np.clip((lon - 96.5) / 2, 0, 1); sub = land & ~mtn & (warm < 14.5); W = np.s_[500:740, 2560:2900]; wide = np.zeros(t.shape, bool)
    wide[W] = ndi.binary_opening(np.where(lon > 99.5, t == SUB, sub)[W], disk(8)); wide &= sub; thin = sub & ~wide; trop = land & ~mtn & ~sub; near = np.zeros(t.shape, bool)
    near[W] = ndi.distance_transform_edt(~mtn[W]) * 2 < ndi.distance_transform_edt(~trop[W]); n = np.where(mtn, MTN, np.where(wide, SUB, np.where(thin & near, MTN, TMON)))
    return merge(t, np.where(within(b) & np.isin(t, (TMON, SUB, MTN)), n, t), b)
t = np.where((lat < 53) & within((50.8, 55, 13, 21)), merge(t0, t, (50.8, 55, 13, 21), 2), t)     # 波兰南边：在 2° 以内逐渐过渡到原来的界线
t = khyber(zagros(himalaya(sahel(levant(t)))))
t[land & (lat < 21.6) & (lat > 20.1) & (lon > 109.6) & (lon < 110.7)] = TMON                  # 雷州半岛全部是热带季风
def spread(w, f, q, r, s):  # 窗口 w 里先取半径 r 格以内的 q 百分位，再平滑 s 格
    o = np.full(t.shape, -20, 'f4'); o[w] = ndi.gaussian_filter(pctl(f.astype('f4'), q, r, w), s); return o
WARM = np.where(land, COLD - (RANGE - 12), -20)                                              # 和 south_asia 相同的冷暖指标
def hengduan(t):
    """滇西、缅甸北部。高原山地：附近 0.7° 以内较高处（上四分位数）的海拔平滑后在 2500 米以上；热带和亚热带：冷暖指标取附近的 40 百分位（偏向山地，不偏向谷地），平滑后以 12 ℃ 为界。"""
    w = np.s_[560:710, 2620:2890]; n = np.where(spread(w, alt, 75, 7, 8) >= 2500, MTN, np.where(spread(w, WARM, 40, 3, 4) < 12, SUB, TMON))
    return merge(t, np.where(land & np.isin(t, (TMON, SUB, MTN)), n, t), (23.8, 28.8, 94.5, 99.5), 1.5, 250)
def red_river(t):  # 红河谷：冷暖指标取附近偏暖的格子（70 百分位，代表谷地），平滑后以 12 ℃ 为界，热带沿河谷向上游伸
    n = np.where(spread(np.s_[640:700, 2790:2880], WARM, 70, 3, 5) < 12, SUB, TMON); return merge(t, np.where(land & np.isin(t, (TMON, SUB)), n, t), (21.8, 24.2, 101.3, 105.5), .9, 250)
def tianshan(t):  # 天山南缘：平滑后的海拔 1900 米以上都算高原山地，南边落到塔里木盆地北缘的山脚
    return merge(t, np.where((t == CON) & (soft(alt, 3) >= 1900) & (lat < 41.9), MTN, t), (39.5, 42.3, 75.5, 81), .6, 120)
def sulaiman(t):  # 苏莱曼山一带，温带大陆性和热带沙漠：最冷月平均气温 7 ℃
    return merge(t, np.where(np.isin(t, (CON, TDES)), np.where(soft(COLD, 1) >= 7, TDES, CON), t), (30.5, 33, 68, 72), .5, 60)
t = sulaiman(tianshan(red_river(hengduan(t))))
t[within((45.5, 51.5, 84, 94)) & (t == MTN)] = CON                                           # 阿尔泰山面积小，并入温带大陆性
t2 = t[::2, ::2]                                                                            # 0.2°，1800×900
def rle(a):
    o = bytearray(); f = a.ravel(); i = 0; cut = np.append(np.where(np.diff(f) != 0)[0] + 1, f.size)
    for c in cut:
        while i < c: n = min(255, c - i); o += bytes((int(f[i]), int(n))); i += n
    return bytes(o)
save('climate_types.bin', rle(t2))
area = np.cos(np.radians(lat)); print({TYPES[k]: round(float(area[t == k].sum() / area[t > 0].sum() * 100), 1) for k in range(1, 12)})

# ---------- 2. 各地逐月气温和降水 ----------
encP = lambda p: np.clip(np.round(np.sqrt(np.maximum(p, 0) / 1200) * 255), 0, 255).astype('u1')
encT = lambda x: np.clip(np.round((x + 70) / .5), 1, 255).astype('u1')                      # 0 表示没有数据
def coarse(a, n):
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore'); return np.nanmean(a.reshape(12, 360 // n, n, 720 // n, n), axis=(2, 4))
T1, P1 = coarse(T5, 2), coarse(P5, 2); ok = ~np.isnan(T1[0]) & ~np.isnan(P1[0])
g = np.zeros((24, 180, 360), 'u1'); g[:12] = np.where(ok, encT(np.nan_to_num(T1)), 0); g[12:] = np.where(ok, encP(np.nan_to_num(P1)), 0)
yy, xx = np.where(ok); save('climate_grid.bin', np.packbits(ok).tobytes() + g[:, yy, xx].tobytes())

def r1(a, n=1): return [round(float(v), n) for v in a]
walk = {'lon': [], 'lat': []}
for i in range(179, 19, -1):                                                                # 沿 20°E 从赤道向北
    la = 89.75 - .5 * i; a, b = T5[:, i, 399:402], P5[:, i, 399:402]
    v = ~np.isnan(a[0]) & ~np.isnan(b[0]); walk['lon'].append([la, None, None] if not v.any() else [la, r1(a[:, v].mean(1)), r1(b[:, v].mean(1), 0)])
I = int((90 - 48) / .5)
for j in range(350, 644):                                                                   # 沿 48°N 从大西洋岸向东
    lo = -179.75 + .5 * j; a, b = T5[:, I - 1:I + 1, j], P5[:, I - 1:I + 1, j]
    v = ~np.isnan(a[0]) & ~np.isnan(b[0]); walk['lat'].append([lo, None, None] if not v.any() else [lo, r1(a[:, v].mean(1)), r1(b[:, v].mean(1), 0)])

# ---------- 3. 风、气温（NCEP/NCAR 再分析，1991—2020 年各月平均） ----------
def psl(v, f): return h5py.File(src('wind', f), 'r')[v][:]
u, v, a = psl('uwnd', 'uwnd.sig995.mon.ltm.1991-2020.nc'), psl('vwnd', 'vwnd.sig995.mon.ltm.1991-2020.nc'), psl('air', 'air.sig995.mon.ltm.1991-2020.nc')
print('wind max', np.abs(u).max(), np.abs(v).max(), 'air', a.min(), a.max())
i1 = lambda x, k: np.clip(np.round(x / k), -127, 127).astype('i1').tobytes()
save('wind_air.bin', i1(u, .12) + i1(v, .12) + i1(a, .5))                                   # 12×73×144，北极在前，经度从 0° 起

# 各纬度整圈（海洋和陆地）的逐月平均气温，前后 5° 再平均：赤道附近云雨多，只看陆地时 15°N 反而比赤道热
ring = np.stack([np.interp(np.arange(-5, 91), np.arange(-90, 90.1, 2.5), m[::-1].mean(1)) for m in a])
zonal = [r1(ring[:, la:la + 11].mean(1)) for la in range(0, 81)]; print('纬圈年平均气温', [round(float(np.mean(z)), 1) for z in zonal[::5]])

# ---------- 4. 北京 1991—2020 年逐日平均气温 ----------
day = {}; rain = collections.defaultdict(float); rainn = collections.Counter()
with open(src('station', 'CHM00054511.csv')) as f:
    for x in csv.reader(f):
        if x[0] != 'CHM00054511' or x[5]: continue
        if x[2] == 'TAVG': day[x[1]] = int(x[3]) / 10
DM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; D = np.array([[day[f'{y}{m + 1:02d}{d + 1:02d}'] for m in range(12) for d in range(DM[m])] for y in range(1991, 2021)])
print('北京逐日', D.shape, D.min(), D.max(), D.mean()); save('beijing_daily.bin', np.round((D + 25) / .25).astype('u1').tobytes())
cut = np.cumsum([0] + DM); bjm = [round(float(D[:, cut[m]:cut[m + 1]].mean()), 1) for m in range(12)]; print('北京逐月', bjm)

# ---------- 5. 变暖：各年代气温距平（相对 1951—1980 年平均） ----------
with gzip.open(src('giss', 'gistemp.nc.gz')) as f, open(src('giss', 'gistemp.nc'), 'wb') as o: o.write(f.read())
try: G = h5py.File(src('giss', 'gistemp.nc'), 'r'); anom = G['tempanomaly'][:].astype('f4'); fill = 32767; sc = G['tempanomaly'].attrs.get('scale_factor', 1.); glat = G['lat'][:]
except OSError: G = netcdf_file(src('giss', 'gistemp.nc'), mmap=False); V = G.variables['tempanomaly']; anom = V[:].astype('f4'); fill = 32767; sc = V.scale_factor; glat = G.variables['lat'][:]
anom = np.where(anom >= 32000, np.nan, anom * np.float32(np.ravel(sc)[0])); out = []
for y0 in range(1880, 2021, 10):
    y1 = min(y0 + 9, 2025); s = anom[(y0 - 1880) * 12:(y1 - 1880 + 1) * 12]; n = (~np.isnan(s)).sum(0)
    with np.errstate(all='ignore'): m = np.nanmean(s, 0)
    m = np.where(n >= s.shape[0] * .4, m, np.nan)[::-1]; out.append(np.where(np.isnan(m), -128, np.clip(np.round(np.nan_to_num(m) / .05), -127, 127)).astype('i1'))
assert glat[0] < 0; save('warming.bin', np.stack(out).tobytes())                            # 15×90×180，北在前，经度从 180°W 起

glb = {}
for x in csv.reader(open(src('giss', 'GLB.csv'))):
    if x and x[0].isdigit() and int(x[0]) <= 2025: glb[int(x[0])] = float(x[13])
base = np.mean([glb[y] for y in range(1880, 1910)]); print('1880-1909 基准', base, '近十年', np.mean([glb[y] for y in range(2016, 2026)]) - base, max(glb, key=glb.get))
ice = {}; on = False
for l in open(src('co2', 'law2006.txt'), encoding='latin1'):
    if l.startswith('YearAD CH4spl'): on = True; continue
    q = l.split()
    if on and len(q) >= 7 and q[0].isdigit(): ice[int(float(q[4]))] = float(q[5])
    elif on and ice: break
mlo = {int(x.split(',')[0]): float(x.split(',')[1]) for x in open(src('co2', 'mlo.csv')) if x[0].isdigit()}
print('冰芯', min(ice), max(ice), ice.get(1880), ice.get(1958), 'MLO', mlo[1959], max(mlo), mlo[max(mlo)])
co2 = [round(mlo[y] if y in mlo else ice[y], 1) for y in range(1880, 2026)]

# ---------- 6. 台站（1991—2020 年平均） ----------
def wmo(v):
    o = {}
    for x in csv.reader(open(src('station', f'wmo_{v}.csv'), encoding='latin1')):
        try: o[x[2]] = [float(q) for q in x[9:21]]; o[x[2] + 'm'] = (float(x[4]), float(x[5]), float(x[6]))
        except ValueError: pass
    return o
WT, WP = wmo('TAVG'), wmo('PRCP'); st = {}
for key, sid in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stations.json'))).items():
    m = WT[sid + 'm']; st[key] = dict(id=sid, lat=m[0], lon=m[1], alt=m[2], temp=WT[sid], rain=WP[sid]); assert min(WT[sid] + WP[sid]) > -90, key
w = [float(r['MLY-PRCP-NORMAL']) * 25.4 for r in csv.DictReader(open(src('station', 'us_USC00519144.csv')))]
st['waikoloa'] = dict(id='USC00519144', lat=19.9094, lon=-155.8753, alt=24.4, temp=None, rain=r1(w))
with open(os.path.join(OUT, 'data.js'), 'w') as f:
    f.write('// 由 tools/build_data.py 生成，不要手改。来源见 SOURCES.md。\n')
    for k, v in dict(STATION=st, WALK=walk, ZONAL=zonal, BEIJING_MONTHLY=bjm, ANOMALY=[round(glb[y] - base, 2) for y in range(1880, 2026)], ANOMALY_BASE=round(float(base), 3), CO2=co2).items():
        f.write(f'export const {k} = {json.dumps(v, ensure_ascii=False, separators=(",", ":"))};\n')
print('data.js', os.path.getsize(os.path.join(OUT, 'data.js')))
