#!/usr/bin/env python3
"""把下载的原始数据处理成课件用的小文件。只在制作时运行，不进课件成品。
用法：python -I build_data.py <原始数据目录> <05 课件的 assets 目录> <输出目录 assets/>
需要 numpy h5py（装在临时的虚拟环境里即可）。原始数据的网址见 assets/SOURCES.md。
"""
import sys, os, csv, json, shutil
import numpy as np, h5py
SRC, C05, OUT = sys.argv[1:4]
src = lambda *p: os.path.join(SRC, *p)
def save(name, data):
    with open(os.path.join(OUT, name), 'wb') as f: f.write(data)
    print(name, len(data))
grid = lambda v, f: h5py.File(src(*f), 'r')[v][:]

# ---------- 1. 海平面气压、近地面风（NCEP/NCAR 再分析，1991—2020 年各月平均） ----------
p = grid('slp', ('wind', 'slp.mon.ltm.1991-2020.nc'))
u, v = grid('uwnd', ('wind', 'uwnd.sig995.mon.ltm.1991-2020.nc')), grid('vwnd', ('wind', 'vwnd.sig995.mon.ltm.1991-2020.nc'))
assert p.shape == u.shape == v.shape == (12, 73, 144) and p.min() > 965 and p.max() < 1065
i1 = lambda x, k: np.clip(np.round(x / k), -127, 127).astype('i1').tobytes()
save('air.bin', i1(p - 1013, .4) + i1(u, .12) + i1(v, .12))            # 各 12×73×144，北极在前，经度从 0° 起

# ---------- 2. 降水（GPCP，1991—2020 年各月平均，毫米/日） ----------
r = grid('precip', ('rain', 'gpcp.nc'))[:, ::-1]                       # 原始数据南在前，翻成北在前
assert r.shape == (12, 72, 144) and r.min() >= 0
save('rain.bin', np.clip(np.round(np.sqrt(r / 30) * 255), 0, 255).astype('u1').tobytes())   # 格点中心 88.75°N、1.25°E 起

# ---------- 3. 大陆西岸沿线：从非洲中部向北到西欧、北欧（Beck 等 2023，1° 网格取自课件 05） ----------
b = np.fromfile(os.path.join(C05, 'climate_grid.bin'), 'u1'); N = 180 * 360
ok = np.unpackbits(b[:N // 8]).astype(bool); d = b[N // 8:].reshape(24, ok.sum())
T = np.full((12, N), np.nan); P = T.copy(); T[:, ok] = d[:12] * .5 - 70; P[:, ok] = (d[12:] / 255.) ** 2 * 1200
T, P = T.reshape(12, 180, 360), P.reshape(12, 180, 360)
PATH = np.array([(0, 20), (6, 18), (12, 10), (18, 3), (24, -1), (29, -6), (33, -5.5), (36, -6), (39, -8), (43.3, -7), (45.5, -.3), (48, -2), (51, -3), (54, -2.5), (58, -5), (60, 7), (65, 14), (68, 17)])
LO = [float(np.interp(la, PATH[:, 0], PATH[:, 1])) for la in range(0, 67)]; W = np.full((67, 24), np.nan)
for la, lo in enumerate(LO):
    i = int(90 - la - .001); j = int(np.floor(lo + 180)); box = (slice(None), slice(max(0, i - 1), i + 1), slice(j - 1, j + 2))
    if ok.reshape(180, 360)[box[1:]].any(): W[la] = np.r_[np.nanmean(T[box], (1, 2)), np.nanmean(P[box], (1, 2))]
sea = np.isnan(W[:, 0]); print('落在海上、用两侧插值的纬度', np.where(sea)[0])
for k in range(24): W[sea, k] = np.interp(np.where(sea)[0], np.where(~sea)[0], W[~sea, k])
west = [[round(lo, 1), [round(float(x), 1) for x in w[:12]], [round(float(x)) for x in w[12:]]] for lo, w in zip(LO, W)]
shutil.copyfile(os.path.join(C05, 'climate_types.bin'), os.path.join(OUT, 'climate_types.bin'))

# ---------- 4. 台站（WMO 1991—2020 年常年值，NOAA NCEI 发布） ----------
def wmo(name):
    o = {}
    for x in csv.reader(open(src('station', f'wmo_normals_9120_{name}.csv'), encoding='latin1')):
        try: o[x[2]] = ([float(q) for q in x[9:21]], float(x[4]), float(x[5]), float(x[6]))
        except (ValueError, IndexError): pass
    return o
WT, WP = wmo('TAVG'), wmo('PRCP'); st = {}
for key, sid in dict(singapore='00048698', bamako='00061291', insalah='00060630', algiers='00060390', london='00003772', perth='00094610', shanghai='00058362').items():
    t, q = WT[sid], WP[sid]; assert min(t[0] + q[0]) > -90 and len(t[0]) == len(q[0]) == 12, key
    st[key] = dict(id=sid, lat=t[1], lon=t[2], alt=t[3], temp=t[0], rain=q[0]); print(key, st[key])
with open(os.path.join(OUT, 'data.js'), 'w') as f:
    f.write('// 由 tools/build_data.py 生成，不要手改。来源见 SOURCES.md。\n')
    f.write('/** 大陆西岸沿线，下标是北纬度数：[经度, 12 个月气温, 12 个月降水量] */\n')
    for k, x in dict(WEST=west, STATION=st).items(): f.write(f'export const {k} = {json.dumps(x, ensure_ascii=False, separators=(",", ":"))};\n')
