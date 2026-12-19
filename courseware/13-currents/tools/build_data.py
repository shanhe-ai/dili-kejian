#!/usr/bin/env python3
"""把下载的原始数据处理成课件用的小文件。只在制作时运行，不进课件成品。
用法：python build_data.py <原始数据目录> <输出目录 assets/>
需要 numpy scipy netCDF4（装在临时的虚拟环境里即可）。原始数据的网址见 assets/SOURCES.md。
所有网格：北在前；经度从 180°W 起（风从 0° 起）。
"""
import sys, os, csv, gzip, json, warnings
import numpy as np, netCDF4
from scipy import ndimage as ndi
warnings.simplefilter('ignore')
SRC, OUT = sys.argv[1], sys.argv[2]
src = lambda *p: os.path.join(SRC, *p)
nan = lambda v: np.ma.filled(v[:].astype('f4'), np.nan)
def save(name, data):
    with open(os.path.join(OUT, name), 'wb') as f: f.write(data)
    print(name, len(data))
def half(a): # 0.25° → 0.5°，四格里至少两格有数据才算海
    h, w = a.shape[-2:]; b = a.reshape(*a.shape[:-2], h // 2, 2, w // 2, 2); n = np.isfinite(b).sum((-3, -1)); return np.where(n >= 2, np.nanmean(b, (-3, -1)), np.nan)
def enc(a, top): # 开平方编码，弱流也有精度；-128 表示没有数据（陆地、冰区）
    q = np.round(np.sign(a) * np.sqrt(np.abs(a) / top) * 127); return np.where(np.isfinite(a), np.clip(np.nan_to_num(q), -127, 127), -128).astype('i1').tobytes()

# ---------- 1. 表层洋流：全球漂流浮标计划的逐月气候平均 ----------
U, V = [], []
for m in range(12):
    d = netCDF4.Dataset(src('drifter', f'm{m}.nc')); U.append(nan(d['U'])[0].T[::-1]); V.append(nan(d['V'])[0].T[::-1]); la, lo = d['latitude'][::-1], d['longitude'][:]
assert la[0] == 84.875 and lo[0] == -179.875 and len(la) == 632
U, V = half(np.stack(U)), half(np.stack(V))                                                  # 12×316×720，第一行中心 84.75°N
def year(a): n = np.isfinite(a).sum(0); return np.where(n >= 6, np.nanmean(a, 0), np.nan)
Y = [year(U), year(V)]; print('洋流', Y[0].shape, '有数据的格子', np.isfinite(Y[0]).mean().round(3), '最大流速', np.nanmax(np.hypot(*Y)).round(2))
save('flow_year.bin', enc(Y[0], 2.) + enc(Y[1], 2.))
R = slice(int((84.75 - 29.75) / .5), int((84.75 + 14.75) / .5) + 1); C = slice(int((35.25 + 179.75) / .5), int((109.75 + 179.75) / .5) + 1)
save('flow_indian.bin', enc(U[:, R, C], 2.5) + enc(V[:, R, C], 2.5)); print('北印度洋', U[:, R, C].shape)

# ---------- 2. 海面水温和海冰：OISST v2.1 1991—2020 年平均 ----------
roll = lambda a: np.concatenate([a[..., a.shape[-1] // 2:], a[..., :a.shape[-1] // 2]], -1)
d = netCDF4.Dataset(src('sst', 'sst.mon.ltm.1991-2020.nc')); assert d['lat'][0] < 0 and d['lon'][0] < 1
T = half(roll(nan(d['sst'])[:, ::-1])); encT = lambda a: np.where(np.isfinite(a), np.clip(np.round((np.nan_to_num(a) + 2.2) / .15) + 1, 1, 255), 0).astype('u1').tobytes()
save('sst.bin', encT(T.mean(0)) + encT(T[0]) + encT(T[6])); print('水温', np.nanmin(T).round(1), np.nanmax(T).round(1))   # 年平均、1 月、7 月
I = half(roll(nan(netCDF4.Dataset(src('sst', 'icec.mon.ltm.1991-2020.nc'))['icec'])[:, ::-1])); I = np.nan_to_num(I); I = I / (100 if I.max() > 2 else 1)
save('ice_jan.bin', np.round(I[0, :100] * 200).astype('u1').tobytes())                       # 90°N—40°N

# ---------- 3. 叶绿素：MODIS Aqua 2003—2007 年 ----------
s = n = 0
for y in range(5):
    d = netCDF4.Dataset(src('chl', f'y{y}.nc')); c = nan(d['chlor_a']); ok = np.isfinite(c) & (c > 0); s = s + np.where(ok, np.log10(np.where(ok, c, 1)), 0).sum(0); n = n + ok.sum(0); la, lo = d['latitude'][:], d['longitude'][:]
g = np.where(n >= 3, s / np.maximum(n, 1), np.nan)
if la[0] < la[-1]: g = g[::-1]
if lo[0] >= 0: g = roll(g)
g = half(g); print('叶绿素', g.shape, 10 ** np.nanpercentile(g, [1, 50, 99]))
save('chl.bin', np.where(np.isfinite(g), np.clip(np.round((np.nan_to_num(g) + 2) / 3.6 * 254) + 1, 1, 255), 0).astype('u1').tobytes())   # 0.01—40 毫克/立方米，对数

# ---------- 4. 风：NCEP/NCAR 再分析 1991—2020 年各月平均 ----------
i1 = lambda x, k: np.clip(np.round(x / k), -127, 127).astype('i1').tobytes()
save('wind.bin', i1(nan(netCDF4.Dataset(src('wind', 'uwnd.nc'))['uwnd']), .12) + i1(nan(netCDF4.Dataset(src('wind', 'vwnd.nc'))['vwnd']), .12))

# ---------- 5. 1997—1998 年海面水温距平（OISST v2，1°，相对 1991—2020 年） ----------
d = netCDF4.Dataset(src('sst', 'sst.mnmean.nc')); S = nan(d['sst']); la, lo = d['lat'][:], d['lon'][:]; ym = lambda q: np.array([t.year * 100 + t.month for t in netCDF4.num2date(q[:], q.units)])
t = ym(d['time']); sst1 = lambda q: S[t == q][0]; clim = [S[(t % 100 == m) & (t // 100 >= 1991) & (t // 100 <= 2020)].mean(0) for m in range(1, 13)]
lsm = np.isnan(T.mean(0)).reshape(180, 2, 360, 2).mean((1, 3)) > .5                           # 陆地
A = np.stack([roll(S[t == y * 100 + m][0] - clim[m - 1]) for y in (1997, 1998) for m in range(1, 13)]); assert la[0] > 0
A = np.where(lsm, np.nan, A)[:, 30:150]; save('anomaly.bin', np.where(np.isfinite(A), np.clip(np.round(np.nan_to_num(A) / .05), -127, 127), -128).astype('i1').tobytes())   # 60°N—60°S
def box(a, g, la0, la1, lo0, lo1):
    la, lo = g; i = (la >= la0) & (la <= la1); j = (lo >= lo0) & (lo <= lo1); x = a[i][:, j]; w = np.cos(np.radians(la[i]))[:, None] * np.isfinite(x); return float((np.nan_to_num(x) * w).sum() / w.sum())
G1 = (la, lo); nino = [[int(y), round(box(sst1(y) - clim[y % 100 - 1], G1, -5, 5, 190, 240), 2)] for y in t if 199607 <= y <= 199906]

# ---------- 6. 降水：GPCP ----------
d = netCDF4.Dataset(src('precip', 'precip.mon.mean.nc')); P = nan(d['precip']); pla, plo, pt = d['lat'][:], d['lon'][:], ym(d['time']); G2 = (pla, plo)
D = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; pclim = [P[(pt % 100 == m) & (pt // 100 >= 1991) & (pt // 100 <= 2020)].mean(0) for m in range(1, 13)]
djf = lambda y: sum(P[pt == q][0] * D[q % 100 - 1] for q in (y * 100 + 12, y * 100 + 101, y * 100 + 102)) / 3; nor = sum(pclim[m] * D[m] for m in (11, 0, 1)) / 3
up = (lambda a: a) if pla[0] > 0 else (lambda a: a[::-1]); print('降水网格', pla[0], plo[0])
save('rain.bin', b''.join(enc(roll(up(djf(y) - nor)), 500.) for y in (1997, 2010)))           # 12 月至次年 2 月，毫米/月
AREA = {'indo': (-7.5, 2.5, 115, 135), 'peru': (-7.5, 0, 277.5, 282.5)}
W = netCDF4.Dataset(src('wind', 'uwnd.mean.nc')); wu, wt = nan(W['uwnd']), ym(W['time']); G3 = (W['lat'][:], W['lon'][:]); uclim = wu[(wt % 100 == 12) & (wt // 100 >= 1991) & (wt // 100 <= 2020)].mean(0)
state = {}
for k, q in (('nino', 199712), ('normal', None), ('nina', 201012)):
    s = clim[11] if q is None else sst1(q); u = uclim if q is None else wu[wt == q][0]; r = nor if q is None else djf(q // 100)
    state[k] = dict(trade=round(-box(u, G3, -5, 5, 160, 210), 1), west=round(box(s, G1, -5, 5, 140, 165), 1), east=round(box(s, G1, -5, 5, 265, 275), 1), indo=round(box(r, G2, *AREA['indo'])), peru=round(box(r, G2, *AREA['peru'])))
print(state)

# ---------- 7. 赤道太平洋水温剖面：GODAS，12 月，2°S—2°N 平均 ----------
z = np.load(src('godas', 'eq.npz')); sec = [np.nanmean(z[k][11], 1) - 273.15 for k in ('y1997', 'ltm', 'y2010')]; print('剖面', sec[0].shape, z['lev'])
save('section.bin', b''.join(np.where(np.isfinite(s), np.clip(np.round(np.nan_to_num(s) / .125), 1, 255), 0).astype('u1').tobytes() for s in sec))
def d20(s, x): # 20 ℃ 等温线的深度
    j = int(np.argmin(abs(z['lon'] - x))); c = s[:, j]; i = int(np.where(c < 20)[0][0]); return round(float(z['lev'][i - 1] + (c[i - 1] - 20) / (c[i - 1] - c[i]) * (z['lev'][i] - z['lev'][i - 1])))
print('20 ℃ 深度 160°E / 100°W', [(d20(s, 160), d20(s, 260)) for s in sec])

# ---------- 8. 台站（WMO 1991—2020 年常年值） ----------
def wmo(v):
    o = {}
    for x in csv.reader(open(src('stations', f'wmo_{v}.csv'), encoding='latin1')):
        try: o[x[2]] = (float(x[4]), float(x[5]), float(x[6]), [float(q) for q in x[9:21]])
        except (ValueError, IndexError): pass
    return o
WT, WP = wmo('TAVG'), wmo('PRCP'); st = {}
for k, sid in dict(cartwright='00071818', belmullet='00003976', iquique='00085418', vitoria='00083648', murmansk='00022113').items():
    a, b = WT[sid], WP[sid]; assert min(a[3] + b[3]) > -90, k; st[k] = dict(id=sid, lat=a[0], lon=a[1], alt=a[2], temp=a[3], rain=b[3])
# 非洲南部两岸：上面的文件里没有纬度相近的海边台站，改用 NOAA 归档的 WMO 1961—1990 年标准值（68406 亚历山大贝，68588 德班）
def clino(n):
    t = open(src('africa', f'ZA_{n}.TXT'), encoding='latin1').read(); el = lambda a: t[t.index(f'Element {a}:'):].split('Ann-NCDC')[0]; num = lambda b, c: [float(l.split()[c]) for l in b.splitlines() if l.split()[:1] and l.split()[0] in 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec Annual'.split() and len(l.split()) > 2]
    return num(el('01'), 3)[:12], num(el('06'), 1)
T1, _ = clino(68406); T2, R2 = clino(68588)
# 原表 10、11 月的降水少了末位数字（德班 98、108 写成 9.0、10.0，比同一行的历年最小值还小）。补上以后逐月相加正好等于表上的年总量，也和 WMO 世界天气信息服务网公布的一致
assert R2[9:11] == [9.0, 10.0]; R2[9:11] = [98.0, 108.0]; assert sum(R2[:12]) == R2[12] == 1015
# 亚历山大贝缺的两个月还原不出来，降水改用 NOAA GHCN 月降水逐年实测，自己求 1961—1990 年平均（每月 26—28 年有资料）
R1 = [[] for _ in range(12)]
for l in gzip.open(src('africa', 'v2.prcp.gz'), 'rt', encoding='latin1'):
    if l.startswith('14168406000') and 1961 <= int(l[12:16]) <= 1990:
        for m in range(12):
            q = int(l[16 + 5 * m:21 + 5 * m])
            if q != -9999: R1[m].append(0 if q == -8888 else q / 10)
R1 = [round(sum(a) / len(a), 1) for a in R1]; print('亚历山大贝降水', R1, round(sum(R1), 1))
st['alexander'] = dict(id='68406', lat=-28.567, lon=16.533, alt=21.0, temp=T1, rain=R1); st['durban'] = dict(id='68588', lat=-29.967, lon=30.95, alt=8.0, temp=T2, rain=R2[:12])
with open(os.path.join(OUT, 'data.js'), 'w') as f:
    f.write('// 由 tools/build_data.py 生成，不要手改。来源见 SOURCES.md。\n')
    for k, v in dict(STATION=st, NINO34=nino, STATE=state, SEC_LON=[float(v) for v in z['lon']], SEC_LEV=[float(v) for v in z['lev']]).items(): f.write(f'export const {k} = {json.dumps(v, ensure_ascii=False, separators=(",", ":"))};\n')
print('data.js', os.path.getsize(os.path.join(OUT, 'data.js')))
