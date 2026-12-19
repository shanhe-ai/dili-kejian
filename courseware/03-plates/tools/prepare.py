#!/usr/bin/env python3
"""把下载的原始数据处理成课件素材。只在制作时运行，不进成品。
用法：python3 -I tools/prepare.py <原始数据目录> <输出目录> <预览目录> [relief mask plates quakes volcano recon patches zone cells …]
需要 numpy、scipy、Pillow。原始数据的来源见 assets/SOURCES.md。"""
import sys, site, json, csv, glob, struct, math, os
sys.path.append(site.getusersitepackages())
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
RAW, OUT, PREVIEW = sys.argv[1:4]; TODO = sys.argv[4:]
W, H = 4096, 2048
D2R = math.pi / 180


# ---------- 读取 ----------
def etopo():
    return np.asarray(Image.open(f'{RAW}/etopo/etopo2022_60s_surface.tif'))


def shrink(a, w=W, h=H):
    return np.asarray(Image.fromarray(a).resize((w, h), Image.BOX), dtype=np.float32)


def dbf(p):
    b = open(p, 'rb').read(); n, h, r = struct.unpack('<IHH', b[4:12]); f = []; o = 32; out = []
    while b[o] != 13:
        f.append((b[o:o + 11].split(b'\0')[0].decode(), b[o + 16])); o += 32
    for i in range(n):
        q = h + i * r + 1; row = {}
        for k, l in f:
            row[k.upper()] = b[q:q + l].decode('utf8', 'replace').strip(); q += l
        out.append(row)
    return out


def shp(p):
    """多边形文件 → 每条记录的环 [[(lon, lat), …], …]"""
    b = open(p, 'rb').read(); o = 100; out = []
    while o < len(b):
        n = struct.unpack('>i', b[o + 4:o + 8])[0] * 2; r = b[o + 8:o + 8 + n]; o += 8 + n
        if struct.unpack('<i', r[:4])[0] == 0:
            out.append([]); continue
        a, c = struct.unpack('<ii', r[36:44]); parts = list(struct.unpack(f'<{a}i', r[44:44 + 4 * a])) + [c]
        xy = np.frombuffer(r, '<f8', c * 2, 44 + 4 * a).reshape(-1, 2)
        out.append([xy[parts[i]:parts[i + 1]] for i in range(a)])
    return out


def area(ring):
    x, y = ring[:, 0], ring[:, 1]
    return .5 * float(np.sum(x[:-1] * y[1:] - x[1:] * y[:-1]))


def draw(img, rings, value, hole=None):
    w, h = img.size; d = ImageDraw.Draw(img)
    for r in rings:
        r = np.asarray(r, float)
        is_hole = hole is not None and area(r) > 0
        for s in (-360, 0, 360):
            x = r[:, 0] + s
            if x.max() < -180 or x.min() > 180: continue
            d.polygon([((a + 180) / 360 * w - .5, (90 - c) / 180 * h - .5) for a, c in zip(x, r[:, 1])], fill=hole if is_hole else value)


def weights(h): return np.cos((90 - (np.arange(h) + .5) * 180 / h) * D2R)


def land_big(w=8192, h=4096, shelves=False):
    im = Image.new('L', (w, h), 0)
    for rings in shp(f'{RAW}/ne/x/ne_50m_land.shp'): draw(im, rings, 255, 0)
    if not shelves: return np.asarray(im)
    # 南极的冰架算作陆地（课本的南半球陆地约 19% 就是这样量的）；冰架和大陆之间一两个像素的缝补上
    sh = Image.new('L', (w, h), 0)
    for rings in shp(f'{RAW}/ne/x/ne_50m_antarctic_ice_shelves_polys.shp'): draw(sh, rings, 255)
    a = np.asarray(im) > 0; b = a | (np.asarray(sh) > 0); y = h * 5 // 6; b[y:] |= ndi.binary_closing(b[y:], np.ones((3, 3)), iterations=2)
    return (b * 255).astype(np.uint8)


def fill_nearest(ids, want, limit=None):
    """want 为真、ids 为 0 的像素取最近的非零编号（按经度相连处理，高纬度的误差可以接受）"""
    pad = 256; a = np.concatenate([ids[:, -pad:], ids, ids[:, :pad]], 1)
    d, (iy, ix) = ndi.distance_transform_edt(a == 0, return_indices=True)
    f = a[iy, ix]
    if limit: f = np.where(d <= limit, f, 0)
    return np.where((ids == 0) & want, f[:, pad:-pad], ids)


def save_json(name, o):
    s = json.dumps(o, ensure_ascii=False, separators=(',', ':')); open(f'{OUT}/{name}', 'w').write(s); print(name, len(s))


def ramp(v, stops):
    xs = [s[0] for s in stops]; c = np.array([[int(s[1][i:i + 2], 16) for i in (1, 3, 5)] for s in stops], float)
    return np.stack([np.interp(v, xs, c[:, k]) for k in range(3)], -1)


def hillshade(z, k):
    """z：米；k：垂直夸大。西北方向来光"""
    h, w = z.shape; py = 180 / h * 111320; la = (90 - (np.arange(h) + .5) * 180 / h) * D2R
    p = np.concatenate([z[:, -2:], z, z[:, :2]], 1)
    gx = ((p[:, 3:-1] - p[:, 1:-3]) / 2) / (360 / w * 111320 * np.maximum(np.cos(la), .15))[:, None] * k
    gy = -np.gradient(z, axis=0) / py * k
    n = np.sqrt(gx ** 2 + gy ** 2 + 1); L = np.array([-.5, .5, .72]); L /= np.linalg.norm(L)
    return (-gx * L[0] - gy * L[1] + L[2]) / n


# ---------- 海底：抽干以后的颜色 + 深度 ----------
def do_relief():
    z = shrink(etopo()); d = np.maximum(-z, 0)
    c = ramp(d, [(0, '#e9dcb8'), (200, '#e0cd9e'), (1000, '#c9a777'), (2500, '#b0875f'), (4000, '#8a6a58'), (5500, '#62546a'), (7000, '#473c6b'), (11000, '#2a1f57')])
    s = hillshade(z, 14); s = s + .35 * (z - ndi.gaussian_filter(z, 6, mode=('nearest', 'wrap'))) / 900
    c = c * np.clip(.42 + .80 * s, .25, 1.5)[..., None]
    land = z >= 0; c[land] = c[land] * 0 + np.array([150, 140, 110])
    im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)); im.save(f'{OUT}/seabed.jpg', quality=86, optimize=True)
    Image.fromarray(np.round(255 * np.sqrt(np.minimum(d, 11000) / 11000)).astype(np.uint8)).save(f'{OUT}/depth.jpg', quality=92, optimize=True)
    zz = np.maximum(shrink(np.maximum(z, 0), 1024, 512), 0)
    Image.fromarray(np.round(255 * np.sqrt(np.minimum(zz, 9000) / 9000)).astype(np.uint8)).save(f'{OUT}/height.jpg', quality=90)
    im.resize((2048, 1024)).save(f'{PREVIEW}/seabed.jpg')
    # 水面降到某一深度时，露出的海底占海洋的比例（按球面面积）
    w = weights(H)[:, None] * np.ones((1, W)); oc = d > 0; tot = w[oc].sum()


# ---------- 海陆：海岸线距离场、七大洲、六大板块、重建分块 ----------
CONT = ['', 'Asia', 'Europe', 'Africa', 'North America', 'South America', 'Oceania', 'Antarctica']
SIX = {  # 1 亚欧 2 非洲 3 美洲 4 太平洋 5 印度洋 6 南极洲
    1: 'EU AM YA ON SU BU OK AT AS BS MS TI', 2: 'AF SO', 3: 'NA SA CA ND AP PM', 4: 'PA PS MA CL JF NB SB SS MN',
    5: 'IN AU AR BH MO WL NH CR BR FT NI TO KE', 6: 'AN NZ CO RI SC SW SL EA JZ GP'}
SIXOF = {c: k for k, v in SIX.items() for c in v.split()}


SUEZ = [(31.6, 32.36), (31.27, 32.31), (30.60, 32.28), (30.25, 32.45), (29.93, 32.56), (29.3, 32.75), (28.5, 33.25), (27.6, 33.95), (26.5, 34.6)]   # 苏伊士运河—苏伊士湾
PANAMA = [(10.6, -79.98), (9.36, -79.92), (9.12, -79.75), (8.92, -79.55), (8.3, -79.40), (6.5, -79.30)]                     # 巴拿马运河
TO_ASIA = ('MOLUCCAS', 'BURU', 'CERAM', 'HALMAHERA', 'MOROTAI', 'ARU ISLANDS', 'TANIMBAR ISLANDS')   # 马来群岛整体归亚洲


def inside(poly, w=W, h=H):
    """[(纬度, 经度)] 围成的范围"""
    im = Image.new('L', (w, h), 0); draw(im, [np.array([(o, a) for a, o in poly])], 1); return np.asarray(im) > 0


def do_mask():
    big = land_big(shelves=True); w8 = weights(4096)[:, None]; f = (big > 0)
    print('陆地占地球表面（Natural Earth 1:5000 万）', round(float((f * w8).sum() / (w8.sum() * 8192)), 4))
    n = f[:2048]; s = f[2048:]; print('北半球陆地', round(float((n * w8[:2048]).sum() / (w8[:2048].sum() * 8192)), 4), '南半球陆地', round(float((s * w8[2048:]).sum() / (w8[2048:].sum() * 8192)), 4))
    pad = 64; p = np.concatenate([f[:, -pad:], f, f[:, :pad]], 1)
    sd = (ndi.distance_transform_edt(p) - ndi.distance_transform_edt(~p))[:, pad:-pad] / 2
    sd = np.asarray(Image.fromarray(sd.astype(np.float32)).resize((W, H), Image.BOX))
    Image.fromarray(np.clip(128 + sd * 16, 0, 255).astype(np.uint8)).save(f'{OUT}/coast.png', optimize=True)
    land = sd > 0; near = sd > -4
    # 七大洲
    rec = dbf(f'{RAW}/ne/x/ne_10m_geography_regions_polys.dbf'); g = shp(f'{RAW}/ne/x/ne_10m_geography_regions_polys.shp')
    im = Image.new('L', (W, H), 0)
    # 群岛的多边形很粗，先画；再画大陆；最后画单个岛
    for kind in ('Island group', 'Continent', 'Island'):
        for r, rings in zip(rec, g):
            if r['FEATURECLA'] == kind and r['REGION'] in CONT[1:]: draw(im, rings, 1 if r['NAME'].upper() in TO_ASIA else CONT.index(r['REGION']), None)
    cont = np.asarray(im).copy() * land; cont = fill_nearest(cont, land)
    cont[land & (inside([(31.6, 25), (21.5, 25), (21.5, 37)] + SUEZ[::-1]) == 0) & inside(SUEZ + [(26.5, 36), (31.6, 36)]) & (cont == 3)] = 1     # 西奈半岛归亚洲
    cont[inside(PANAMA + [(6.5, -76), (10.6, -76)]) & (cont == 4)] = 5                                     # 运河以东归南美洲
    la, lo = np.mgrid[0:H, 0:W]; la = 90 - (la + .5) * 180 / H; lo = (lo + .5) * 360 / W - 180
    cont[(cont == 6) & ((la < 3) & (la > -9) & (lo > 124) & (lo < 129.9) & ~((la > -2.5) & (la < -1.4) & (lo > 129.5)) | (la < -5.2) & (la > -8.6) & (lo > 129.5) & (lo < 135.2))] = 1   # 马鲁古群岛剩下的零星像素
    cont[(cont == 4) & (la < 12.3) & (la > 7) & (lo > -72) & (lo < -62) & (ndi.label(land)[0] == ndi.label(land)[0][int((90 + 10) / 180 * H), int((180 - 55) / 360 * W)])] = 5   # 委内瑞拉北岸与大陆相连的陆地
    cont = fill_nearest(cont, near)
    # 六大板块
    pl = Image.new('L', (W, H), 0)
    for q in json.load(open(f'{RAW}/plates/PB2002_plates.json'))['features']:
        geo = q['geometry']; polys = geo['coordinates'] if geo['type'] == 'MultiPolygon' else [geo['coordinates']]
        for poly in polys: draw(pl, [np.array(poly[0])[:, :2]], SIXOF[q['properties']['Code']])
    six = np.asarray(pl).copy(); print('未归属板块的像素', int((six == 0).sum()));
    six[inside([tuple(q) for q in EAST] + [(14.70, 117), (25.6, 117), (25.6, 123.0)]) & (six == 4)] = 1   # 台湾岛、吕宋岛归亚欧板块
    six = fill_nearest(six, np.ones_like(land))
    recon = np.asarray(Image.open(f'{PREVIEW}/recon_id.png'))
    ids = np.stack([cont * near, six, recon * (recon > 0)], -1).astype(np.uint8)
    Image.fromarray(ids).save(f'{OUT}/ids.png', optimize=True)
    w = weights(H)[:, None] * np.ones((1, W)); tot = w[land].sum()
    print('各洲占陆地', {CONT[i]: round(float(w[land & (cont == i)].sum() / tot * 1.49), 3) for i in range(1, 8)}, '（亿平方千米）')
    pal = np.array([[20, 40, 70], [230, 180, 60], [120, 190, 240], [240, 130, 80], [130, 200, 120], [200, 120, 200], [250, 110, 120], [240, 240, 250]])
    a = pal[cont * land]; b = pal[six] * (.6 + .4 * land[..., None]); rc = np.random.RandomState(3).randint(60, 255, (256, 3)); rc[0] = 20; c = rc[recon] * (.6 + .4 * land[..., None])
    Image.fromarray(np.concatenate([a, b, c]).astype(np.uint8)).resize((1400, 2100)).save(f'{PREVIEW}/ids.jpg')


# ---------- 板块边界 ----------
KIND = {'OSR': 'd', 'CRB': 'd', 'SUB': 'c', 'OCB': 'c', 'CCB': 'c', 'OTF': 't', 'CTF': 't'}


# 亚欧板块与太平洋板块在台湾岛、菲律宾群岛一段：按课本的六大板块图画在群岛以东，两端接在 PB2002 原来的线上
EAST = [[23.47, 123.01], [23.2, 122.6], [22.6, 122.35], [21.6, 122.45], [20.5, 122.75], [19.3, 123.15], [18.0, 123.35], [16.8, 123.6], [15.7, 124.15], [14.70, 124.89]]


def do_plates():
    out = {}; cur = None; lines = []; cut = []
    for f in json.load(open(f'{RAW}/plates/PB2002_steps.json'))['features']:
        q = f['properties']; a, b = q['PLATEBOUND'][:2], q['PLATEBOUND'][3:5]; main = int(SIXOF[a] != SIXOF[b]); k = KIND[q['STEPCLASS'].strip(':* ')]
        p, e = [q['STARTLAT'], q['STARTLONG']], [q['FINALLAT'], q['FINALLONG']]
        if 'PS' in (a, b) and ({a, b} & {'YA', 'SU'} and min(p[0], e[0]) > 14.69 or 'ON' in (a, b) and min(p[1], e[1]) < 122.9): cut.append((p, e)); continue
        if not main: continue   # 小板块的边界课本不讲，不用
        if cur and cur['k'] == k and cur['m'] == main and cur['p'][-1] == p: cur['p'].append(e)
        else: cur = {'k': k, 'm': main, 'p': [p, e]}; lines.append(cur)
    ends = [x for s in cut for x in s]; print('去掉的原线', len(cut), '段；两端', min(ends, key=lambda q: abs(q[1] - EAST[0][1]) + abs(q[0] - EAST[0][0])), min(ends, key=lambda q: abs(q[1] - EAST[-1][1]) + abs(q[0] - EAST[-1][0])))
    lines.append({'k': 'c', 'm': 1, 'p': EAST})
    for l in lines: out.setdefault(l['k'], []).append([[round(x, 2) for x in q] for q in l['p']])
    save_json('boundaries.json', out); print({k: len(v) for k, v in out.items()})


# ---------- 地震、火山 ----------
def do_quakes():
    R = []
    for f in sorted(glob.glob(f'{RAW}/quake/q*.csv')):
        rows = list(csv.DictReader(open(f))); assert len(rows) < 20000, f
        R += [(r['time'], float(r['latitude']), float(r['longitude']), float(r['mag'])) for r in rows]
    R.sort(); n = len(R); a = np.zeros(n, dtype=[('la', '<i2'), ('lo', '<i2'), ('m', 'u1'), ('y', 'u1')])
    a['la'] = [round(r[1] * 360) for r in R]; a['lo'] = [round(((r[2] + 180) % 360 - 180) * 180) for r in R]; a['m'] = [round(r[3] * 10) for r in R]; a['y'] = [int(r[0][:4]) - 1976 for r in R]
    # 按列存放：纬度、经度、震级、年份
    open(f'{OUT}/quakes.bin', 'wb').write(a['la'].tobytes() + a['lo'].tobytes() + a['m'].tobytes() + a['y'].tobytes())
    print('地震', n, R[0][0], R[-1][0], 'M6+', int((a['m'] >= 60).sum()), 'M7+', int((a['m'] >= 70).sum()))


def do_volcano():
    V = {}
    for i in range(1, 6):
        for x in json.load(open(f'{RAW}/volc/v{i}.json'))['items']:
            if x.get('significant') and 'latitude' in x: V[x['volcanoLocationId']] = [round(x['latitude'], 2), round(x['longitude'], 2)]
    save_json('volcanoes.json', sorted(V.values())); print('火山', len(V))


# ---------- 大陆漂移：各块大陆的旋转 ----------
def quat(lat, lon, ang):
    a = ang * D2R / 2; c = math.cos(lat * D2R); s = math.sin(a)   # 轴用本课件的坐标：X 指向 0°，Y 指向北极，90°E 在 -Z
    return np.array([s * c * math.cos(lon * D2R), s * math.sin(lat * D2R), -s * c * math.sin(lon * D2R), math.cos(a)])


def qmul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])


def slerp(a, b, t):
    d = float(np.dot(a, b))
    if d < 0: b, d = -b, -d
    if d > .999999: r = a + (b - a) * t; return r / np.linalg.norm(r)
    o = math.acos(d); return (math.sin((1 - t) * o) * a + math.sin(t * o) * b) / math.sin(o)


def rotations():
    seq = {}
    for l in open(glob.glob(f'{RAW}/recon/x/**/Global_EB_250-0Ma_GK07_2019_v1.rot', recursive=True)[0], encoding='latin1'):
        p = l.split('!')[0].split()
        if len(p) < 6 or p[0] == '999': continue
        seq.setdefault(int(p[0]), []).append((float(p[1]), quat(*map(float, p[2:5])), int(p[5])))
    memo = {}

    def total(pid, t):
        if pid == 0: return np.array([0, 0, 0, 1.])
        if (pid, t) in memo: return memo[pid, t]
        r = None; s = seq.get(pid, [])
        for a, b in zip(s, s[1:]):
            if a[2] == b[2] and a[0] <= t <= b[0] and b[0] > a[0]:
                rel = slerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])); f = total(a[2], t)
                if f is not None: r = qmul(f, rel); break
        memo[pid, t] = r; return r
    return total


TIMES = list(range(0, 201, 5))


def do_recon():
    total = rotations(); base = f'{RAW}/recon/x/StaticGeometries/ContinentalPolygons/Global_PresentDay_ContinentalPolygons_2019_v1'
    rec = dbf(base + '.dbf'); g = shp(base + '.shp'); z = shrink(etopo()); im = Image.new('I', (W, H), 0)
    for r, rings in zip(rec, g): draw(im, rings, int(r['PLATEID1']), None)
    pid = np.asarray(im).astype(np.int32)
    land = np.asarray(Image.fromarray(land_big()).resize((W, H), Image.BOX)) > 127
    want = land | (z > -1500)
    pid = np.where(want, pid, 0)
    ok = {p: [total(p, float(t)) for t in TIMES] for p in np.unique(pid) if p}
    bad = [p for p, q in ok.items() if any(x is None for x in q)]; print('没有完整旋转记录的板块号', len(bad), bad[:20])
    # 缺古老年代旋转记录的小块，沿用最近的有记录的块
    w = weights(H)[:, None] * np.ones((1, W)); print('占陆地面积', round(float(w[land & np.isin(pid, bad)].sum() / w[land].sum()), 4))
    pid[np.isin(pid, bad)] = 0; pid = fill_nearest(pid, want, 40)
    cen = {}
    for p in np.unique(pid):
        if p: cen[p] = float(w[pid == p].sum())
    # 运动几乎一样的块合并（每个时刻相差不到 0.5°）
    groups = []; owner = {}
    for p in sorted(cen, key=lambda k: -cen[k]):
        q = np.array(ok[p])
        for i, (gq, _) in enumerate(groups):
            if np.degrees(2 * np.arccos(np.clip(np.abs((gq * q).sum(1)), 0, 1))).max() < .5: owner[p] = i + 1; groups[i][1].append(int(p)); break
        else: groups.append((q, [int(p)])); owner[p] = len(groups)
    print('板块号', len(cen), '→ 分块', len(groups)); assert len(groups) < 255
    gid = np.zeros((H, W), np.uint8)
    for p, i in owner.items(): gid[pid == p] = i
    Image.fromarray(gid).save(f'{PREVIEW}/recon_id.png')
    q = np.array([gq for gq, _ in groups], np.float32)
    for i in range(len(q)):                                     # 相邻时刻取同一半球，方便插值
        for k in range(1, q.shape[1]):
            if (q[i, k] * q[i, k - 1]).sum() < 0: q[i, k] *= -1
    open(f'{OUT}/drift.bin', 'wb').write(q.astype('<f4').tobytes())
    save_json('drift.json', {'times': TIMES, 'groups': len(groups), 'ids': [m[:4] for _, m in groups]})
    ll = lambda la, lo: gid[int((90 - la) / 180 * H), int((lo + 180) / 360 * W)]
    for n, la, lo in [('非洲', 5, 20), ('南美洲', -10, -55), ('北美洲', 50, -100), ('欧洲', 55, 35), ('西伯利亚', 62, 100), ('华北', 37, 112), ('印度', 20, 78), ('大洋洲', -25, 134), ('南极洲', -80, 60), ('阿拉伯', 23, 45), ('马达加斯加', -20, 46)]:
        i = ll(la, lo); v = np.array([math.cos(la * D2R) * math.cos(lo * D2R), math.sin(la * D2R), -math.cos(la * D2R) * math.sin(lo * D2R)])
        res = []
        for t in (200, 100, 65):
            x, y, zz, ww = q[i - 1, TIMES.index(t)]; u = np.array([x, y, zz]); r = v + 2 * np.cross(u, np.cross(u, v) + ww * v); res.append((t, round(math.asin(r[1]) / D2R), round(math.atan2(-r[2], r[0]) / D2R)))
        print(n, '分块', i, res)


# ---------- 立体地形对照用的局部高程 ----------
PATCH = {'himalaya': (22, 40, 72, 98), 'andes': (-34, -10, -84, -58), 'rift': (-16, 16, 22, 50), 'redsea': (10, 32, 30, 52), 'atlantic': (-38, 6, -50, 18)}


def do_patches():
    z = etopo(); N = 256; b = b''; meta = {}
    for k, (s, n, w, e) in PATCH.items():
        c = z[int((90 - n) * 60):int((90 - s) * 60), int((w + 180) * 60):int((e + 180) * 60)]
        a = np.asarray(Image.fromarray(c).resize((N, N), Image.BOX)); meta[k] = {'box': [s, n, w, e], 'min': int(c.min()), 'max': int(c.max())}; b += np.round(a).astype('<i2').tobytes()
    open(f'{OUT}/patches.bin', 'wb').write(b); save_json('patches.json', {'n': N, 'list': meta}); print(meta)


# ---------- 点选用的分区：陆地是哪个大洲（1–7），海洋是哪个大洋（8 太平洋 9 大西洋 10 印度洋 11 北冰洋），12 里海 ----------
OCEAN = {8: [(0, -140), (10, 112), (40, 135), (58, -178), (8.0, -79.6), (27, -111), (-40, 160), (-5, 116), (-39.8, 145.5), (38, 120)],
         9: [(30, -45), (-30, -15), (24, -90), (15, -72), (35, 18), (43, 34), (46, 37), (57, 19), (61, 19), (40.7, 28.2), (56, 3), (9.9, -79.8), (57, -55), (48, -62), (58.5, 11)],
         10: [(-20, 80), (12, 90), (20, 38), (27, 51), (25.5, 57), (-12, 138), (-35, 130), (-10, 122), (4, 99.5), (28.3, 33.3)],
         11: [(85, 0), (60, -85), (72, -66), (74, 40), (65.8, 38), (66, 2), (70, 170), (72, -130), (68, -78), (62, -72), (76, -120), (68, -100)],
         12: [(42, 51), (38.5, 52)]}
# 大洋之间在水面上的分界线
CUTS = [[(-54.9, -67.27), (-80, -67.27)], [(-53.2, -70.9), (-54.6, -70.9)], [(-34.6, 20.0), (-71, 20.0)], [(-43.4, 146.92), (-70, 146.92)],     # 合恩角、麦哲伦海峡、厄加勒斯角、塔斯马尼亚岛
        [(-38.7, 143.5), (-39.9, 143.95), (-40.75, 144.75)], [(-10.9, 142.5), (-9.0, 142.5)],                                             # 巴斯海峡西口、托雷斯海峡
        [(1.5, 103.5), (1.0, 103.4), (.4, 103.6)], [(-5.6, 105.7), (-6.1, 106.0)],                                                    # 马六甲海峡南口、巽他海峡
        [(-8.1, 114.3), (-8.3, 115.1), (-8.4, 116.4), (-8.4, 117.6), (-8.5, 119.2), (-8.5, 121), (-8.4, 122.8), (-8.3, 124), (-8.2, 125), (-7.8, 126.2), (-8.1, 127.6), (-7.9, 129.8), (-7.5, 131.3), (-5.7, 132.9), (-4.0, 133.4)],  # 小巽他群岛—塔宁巴尔群岛—新几内亚岛
        [(66.1, -170.5), (65.6, -167.5)],                                                                                              # 白令海峡
        [(66.5, -64.0), (66.5, -52.0)], [(62.3, -66.5), (61.6, -65.0), (60.3, -64.6), (59.8, -64.4)], [(69.3, -27.5), (65.9, -22.8)], [(65.0, -14.8), (62.1, -7.0), (60.4, -1.2), (61.0, 6.2)]]  # 戴维斯海峡、哈得孙海峡东口、丹麦海峡、冰岛—法罗群岛—设得兰群岛—挪威


def do_zone():
    coast = np.asarray(Image.open(f'{OUT}/coast.png')); land = coast > 128; cont = np.asarray(Image.open(f'{OUT}/ids.png'))[..., 0]
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im); P = lambda la, lo: ((lo + 180) / 360 * W, (90 - la) / 180 * H)
    for l in CUTS: d.line([P(*q) for q in l], fill=1, width=3)
    free = ~land & (np.asarray(im) == 0); lab, n = ndi.label(free)
    for j in np.flatnonzero(free[:, 0] & free[:, -1]):                                       # 180° 两侧相连
        a, b = lab[j, 0], lab[j, -1]
        if a != b: lab[lab == b] = a
    z = np.zeros((H, W), np.uint8); owner = {}; used = []
    for k, pts in OCEAN.items():
        for la, lo in pts:
            i = lab[int((90 - la) / 180 * H), int((lo + 180) / 360 * W)]
            if not i: print('！种子落在陆地或分界线上', k, la, lo); continue
            assert owner.get(i, k) == k, f'{k} 和 {owner[i]} 连通了：{la}, {lo}'
            owner[i] = k; z[lab == i] = k
    w = weights(H)[:, None] * np.ones((1, W)); rest = free & (z == 0); l2, m = ndi.label(rest)
    big = sorted(((float(w[l2 == i].sum()), i) for i in range(1, m + 1)), reverse=True)[:12] if m else []
    for a, i in big: y, x = np.argwhere(l2 == i)[0]; print('  没有种子的水域', round(a, 1), round(90 - (y + .5) * 180 / H, 1), round((x + .5) * 360 / W - 180, 1))
    z = fill_nearest(z, ~land); z = np.where(land, cont, z).astype(np.uint8); assert (z > 0).all()
    Image.fromarray(z).save(f'{OUT}/zone.png', optimize=True)
    sea = w[z > 7].sum() ; print('各大洋占海洋', {n_: round(float(w[z == k].sum() / sea), 4) for k, n_ in ((8, '太平洋'), (9, '大西洋'), (10, '印度洋'), (11, '北冰洋'), (12, '里海'))})
    pal = np.random.RandomState(1).randint(70, 255, (13, 3)); pal[8:] = [[40, 90, 200], [30, 160, 190], [150, 80, 190], [200, 230, 250], [255, 0, 0]]
    Image.fromarray(pal[z].astype(np.uint8)).resize((2048, 1024), Image.NEAREST).save(f'{PREVIEW}/zone.png')


# ---------- 漂移网格 ----------
def do_cells():
    ids = np.asarray(Image.open(f'{OUT}/ids.png')); coast = np.asarray(Image.open(f'{OUT}/coast.png'))
    # 漂移网格：每个分块占了哪些 1.5° 的格子
    rid = ids[..., 2]; n = 1.5; nx, ny = int(360 / n), int(180 / n); cells = []
    for j in range(ny):
        for i in range(nx):
            c = rid[max(0, int(j * n / 180 * H) - 1):int((j + 1) * n / 180 * H) + 2, max(0, int(i * n / 360 * W) - 1):int((i + 1) * n / 360 * W) + 2]
            cells += [(k, i, j) for k in np.unique(c) if k]
    open(f'{OUT}/cells.bin', 'wb').write(np.array(cells, np.uint8).T.tobytes()); print('漂移网格', len(cells))
    w = weights(H)[:, None] * np.ones((1, W)); d = json.load(open(f'{OUT}/drift.json')); land = coast > 128
    d.pop('ids', None); d['cont'] = [int(np.argmax([w[(rid == k + 1) & land & (ids[..., 0] == c)].sum() for c in range(8)])) for k in range(d['groups'])]; save_json('drift.json', d)


# ---------- 横穿大洋的剖面 ----------
# 在经纬度上取直线（平面图上是一条直线），跨过 180° 时经度写成大于 180
SECTION = {'atlantic': [(-40.5, -66.5), (-33, 21)], 'pacific': [(-26, 150), (-23.5, 294)]}


def path(a, b, n):
    t = np.linspace(0, 1, n); la = a[0] + (b[0] - a[0]) * t; lo = a[1] + (b[1] - a[1]) * t
    dx = np.diff(lo) * np.cos((la[1:] + la[:-1]) / 2 * D2R); km = float(np.sum(np.hypot(dx, np.diff(la))) * D2R * 6371)
    return la, (lo + 180) % 360 - 180, km


def do_profiles():
    z = etopo(); out = {}
    for k, (a, b) in SECTION.items():
        n = 900; la, lo, km = path(a, b, n); y = ((90 - la) * 60).astype(int).clip(2, 10797); x = ((lo + 180) * 60).astype(int) % 21600
        v = [float(np.median(z[j - 2:j + 3][:, np.arange(i - 2, i + 3) % 21600])) for j, i in zip(y, x)]
        out[k] = {'a': a, 'b': b, 'km': round(km), 'z': [int(round(q / 10)) for q in v]}
    save_json('profiles.json', out)
    from PIL import ImageDraw as ID
    im = Image.new('RGB', (1500, 1200), 'white'); d = ID.Draw(im)
    for r, (k, o) in enumerate(out.items()):
        Y = lambda q: r * 400 + 120 - q * 10 / 11000 * 250
        d.line([(0, Y(0)), (1500, Y(0))], fill='#4af'); d.line([(i * 1500 / 899, Y(q)) for i, q in enumerate(o['z'])], fill='black', width=2)
        la, lo, _ = path(o['a'], o['b'], 900)
        for i in range(0, 900, 75): d.text((i * 1500 / 899, r * 400 + 375), f"{i}:{la[i]:.0f},{lo[i]:.0f}", fill='red')
        d.text((5, r * 400 + 5), k, fill='blue')
    im.save(f'{PREVIEW}/profiles.png')


for t in TODO: globals()['do_' + t]()
