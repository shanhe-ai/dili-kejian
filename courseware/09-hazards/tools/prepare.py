# 把下载的原始数据处理成课件素材。用法：python3 prepare.py <原始数据目录>
# 依赖（只在处理数据时用，不进课件）：numpy pillow scipy numcodecs。原始数据的下载地址见 download.sh 和 assets/SOURCES.md。
import csv, heapq, json, math, os, sys
from collections import OrderedDict
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt, minimum_filter
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); raw = lambda p: os.path.join(RAW, p); out = lambda p: os.path.join(OUT, p)
only = sys.argv[2:]; want = lambda k: not only or k in only
meta = json.load(open(out('meta.json'))) if os.path.exists(out('meta.json')) else {}

# ---------- 1. 台风路径：2001—2025 年，日本气象厅（区域专业气象中心）最佳路径，达到热带风暴级（8 级风）以上的 ----------
if want('tracks'):
    S = OrderedDict()
    with open(raw('wp.csv')) as f:
        r = csv.DictReader(f); next(r)
        for d in r:
            if 2000 <= int(d['SEASON']) <= 2026 and d['TOKYO_LAT'].strip() and d['ISO_TIME'][11:] in ('00:00:00', '06:00:00', '12:00:00', '18:00:00'): S.setdefault(d['SID'], []).append(d)
    storms = []
    for L in S.values():
        k = [i for i, d in enumerate(L) if d['TOKYO_GRADE'].strip() in '345' and d['TOKYO_GRADE'].strip()]
        if not k: continue
        P = L[k[0]:k[-1] + 1]; t = P[0]['ISO_TIME']                 # 年份和月份都取第一次达到热带风暴强度的时刻，不用 SEASON（2019 年第 1 号台风的 SEASON 是 2018）
        if not 2001 <= int(t[:4]) <= 2025: continue
        q = [round(float(d[c]) * 10) for d in P for c in ('TOKYO_LAT', 'TOKYO_LON')]
        q = [v - 3600 if i % 2 and v > 1800 else v for i, v in enumerate(q)]
        storms.append([int(t[:4]), int(t[5:7]), max(int(d['TOKYO_WIND'].strip() or 0) for d in P), q])
    pick = lambda n: [d for L in S.values() for d in L if d['NAME'] == n and d['SEASON'] == '2019']
    named = {n: [[d['ISO_TIME'][5:13], float(d['TOKYO_LAT']), float(d['TOKYO_LON']), int(d['TOKYO_WIND'].strip() or 0)] for d in L] for n, L in (('lekima', pick('LEKIMA')), ('krosa', pick('KROSA')), ('francisco', pick('FRANCISCO')))}
    json.dump({'storms': storms, **named}, open(out('tracks.json'), 'w'), separators=(',', ':')); print('台风', len(storms))

# ---------- 2. 2016 年 1 月寒潮：ERA5 的 2 米气温（0.25°），每 6 小时一张，前后 24 小时平均（去掉白天黑夜的起伏） ----------
if want('cold'):
    from numcodecs import Blosc
    from scipy.ndimage import uniform_filter
    H0 = 1017228 + 12                                                            # 1900 年起的小时数：2016 年 1 月 18 日 0 时（世界时）；前后各多取 12 小时
    rd = lambda h: np.frombuffer(Blosc().decode(open(raw(f'era5/{h}.blosc'), 'rb').read()), '<f4').reshape(721, 1440).astype(float) - 273.15
    z = np.array([rd(H0 + 6 * k) for k in range(-2, 43)]); m = (z[:-4] * .5 + z[1:-3] + z[2:-2] + z[3:-1] + z[4:] * .5) / 4
    q = lambda a: np.round((a + 56) / .4).clip(0, 255).astype(np.uint8)          # 一个字节一个数：0.4 ℃ 一级，从 −56 ℃ 起
    A = [q(uniform_filter(f, 8, mode=('nearest', 'wrap'))[::8, ::8]) for f in m]  # 全球 2°（周围 2° 的平均），第一列 0°E
    B = [q(f[80:341:2, 240:601:2]) for f in m]                                   # 东亚一带 0.5°：70°N—5°N，60°E—150°E
    np.concatenate([np.array(A).ravel(), np.array(B).ravel()]).tofile(out('cold.bin'))
    # 五个地名旁边的数直接从 0.25° 的原始网格取（双线性插值），位置是 cold-core.js 里 SPOTS 的气象站
    def pt(f, la, lo): y = (90 - la) * 4; x = lo * 4; return map_coordinates(f, [[y], [x]], order=1)[0]
    SP = {'蒙古高原': (43.65, 112.), '华北平原': (37.333, 116.567), '长江中下游平原': (30.784, 114.208), '南岭': (25.733, 112.967), '海南岛': (19.233, 110.467)}
    json.dump({k: [round(float(pt(f, *p)), 1) for f in m] for k, p in SP.items()}, open(out('cold-spots.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    meta['cold'] = dict(n=len(A), w=180, h=91, start='2016-01-18T00Z', step=6, fine=dict(w=181, h=131, north=70, west=60, step=.5)); print('寒潮', A[0].shape, B[0].shape)

# ---------- 3. 利奇马云图 ----------
if want('sat'):
    for i in range(5, 11): Image.open(raw(f'sat_{i:02d}.jpg')).resize((2048, 1365), Image.LANCZOS).save(out(f'sat{i}.jpg'), quality=74, optimize=True, progressive=True)
    # 台风中心的云太亮，眼看不清：只把亮部的反差拉开，不改形状
    a = np.asarray(Image.open(raw('sat_zoom.jpg')).convert('RGB').resize((2048, 2048), Image.LANCZOS), float); l = a.mean(2, keepdims=True); t = l / 255; k = np.where(t < .6, t * .75, .45 + np.clip((t - .6) / .4, 0, 1) ** 4.5 * .53)
    Image.fromarray(np.clip(a * k * 255 / np.maximum(l, 1), 0, 255).astype('uint8')).save(out('eye.jpg'), quality=80, optimize=True, progressive=True)

def pack(name, z, unit, **extra):
    base = float(math.floor(z.min())); q = np.round((z - base) / unit).astype(np.uint32); assert q.max() < 65536
    Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype(np.uint8)).save(out(name + '.png'), optimize=True)
    meta[name] = dict(w=z.shape[1], h=z.shape[0], base=base, unit=unit, min=round(float(z.min()), 1), max=round(float(z.max()), 1), **extra)
def grid(z, n): g = np.linspace(0, z.shape[0] - 1, n); return map_coordinates(z, np.meshgrid(g, g, indexing='ij'), order=1)

# ---------- 4. 地震场景的地形：240 千米见方 ----------
if want('quake'):
    z = np.array(Image.open(raw('quake.tif')), dtype=float); pack('quake', grid(gaussian_filter(np.maximum(z, 0), 1.), 480), 1, size=240000)
    Image.open(raw('quake.jpg')).resize((1536, 1536), Image.LANCZOS).save(out('quake.jpg'), quality=78, optimize=True, progressive=True)

# ---------- 5. 泥石流的山沟：3 千米见方，算出水往哪里汇 ----------
if want('gully'):
    N, SIZE = 480, 3000.; z = np.array(Image.open(raw('gully.tif')), dtype=float); z = grid(gaussian_filter(z, 2.4), N); pack('gully', z, .05, size=SIZE, lat=34.4625, lon=-119.6215); c = SIZE / (N - 1)
    Image.open(raw('gully.jpg')).resize((1792, 1792), Image.LANCZOS).save(out('gully.jpg'), quality=80, optimize=True, progressive=True)
    # 填洼并得到流向：从四边向内按高度扩展（优先队列），每格流向把它“接进来”的那一格
    to = np.full(N * N, -1, dtype=np.int64); seen = np.zeros((N, N), bool); H = []; order = []
    for i in range(N):
        for p in ((0, i), (N - 1, i), (i, 0), (i, N - 1)):
            if not seen[p]: seen[p] = True; heapq.heappush(H, (z[p], p[0], p[1]))
    while H:
        h, y, x = heapq.heappop(H); order.append(y * N + x)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                a, b = y + dy, x + dx
                if 0 <= a < N and 0 <= b < N and not seen[a, b]: seen[a, b] = True; to[a * N + b] = y * N + x; heapq.heappush(H, (max(h, z[a, b]), a, b))
    acc = np.ones(N * N); run = np.zeros(N * N)
    for k in reversed(order):
        if to[k] >= 0: acc[to[k]] += acc[k]
    dist = np.zeros(N * N)                                                       # 沿水流到图边的距离
    for k in order:
        if to[k] >= 0: dist[k] = dist[to[k]] + c * math.hypot(k // N - to[k] // N, k % N - to[k] % N)
    km2 = acc * c * c / 1e6; ch = km2 > .018; zz = z.ravel()
    near = np.arange(N * N)                                                      # 每格最后流进哪一格河道
    for k in order:
        if not ch[k] and to[k] >= 0: near[k] = near[to[k]]
    ok = ch[near]; hand = np.where(ok, zz - zz[near], 999.); side = np.hypot(np.arange(N * N) // N - near // N, np.arange(N * N) % N - near % N) * c
    size = np.sqrt(np.clip(km2[near] / 3.0, 0, 1)); deep = 2.2 + 15 * size; wide = 14 + 95 * size    # 泥石流的厚度和最大半宽（米），沟越大越厚
    q = np.maximum(hand / deep, (side / wide) ** 2).clip(0, 4).reshape(N, N); q = gaussian_filter(q, 1.1)
    T = dist[near].reshape(N, N); w = (q < 3.5).astype(float)                    # 用河道的距离；平滑时只在沟里平滑
    T = np.where(w > 0, gaussian_filter(T * w, 1.) / np.maximum(gaussian_filter(w, 1.), 1e-6), 0); top = float(T.max()); t = np.round(T / top * 65535).astype(np.uint32)
    Image.fromarray(np.dstack([t >> 8, t & 255, np.round(q / 4 * 255).astype(np.uint32)]).astype(np.uint8)).save(out('flow.png'), optimize=True)
    Image.fromarray(np.dstack([np.round(gaussian_filter(deep.reshape(N, N), 1.2) * 10).clip(0, 255), np.round(np.sqrt(np.clip(km2, 0, 4) / 4).reshape(N, N) * 255), q * 0]).astype(np.uint8)).save(out('depth.png'), optimize=True)
    # 主沟：从汇水最大的出口逆流而上，每次走向汇水最多的上游
    ups = {}
    for k in range(N * N):
        if to[k] >= 0 and ch[k]: ups.setdefault(int(to[k]), []).append(k)
    def stem(k): r = [k]; \
        [r.append(k) for k in iter(lambda: max(ups.get(r[-1], [-1]), key=lambda j: acc[j] if j >= 0 else -1), -1)]; return r
    ex = [k for k in np.where(ch & (to < 0))[0]]; ex.sort(key=lambda k: -acc[k]); meta['flow'] = dict(top=round(top), exits=[[int(k % N), int(k // N), round(km2[k], 2)] for k in ex[:8]])
    S_ = [k for k in ex if k // N > N - 4][0]; P = stem(S_); meta['stem'] = [[round((k % N) * c), round((k // N) * c), round(dist[k])] for k in P[::6]]
    print('山沟', meta['flow'], len(P), dist[P[-1]])
json.dump(meta, open(out('meta.json'), 'w'), separators=(',', ':'))
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(out(f)))
