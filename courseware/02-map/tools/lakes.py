"""世界地形图上哪些格子是大湖 → assets/lakes.json（只记格子，不画湖岸线，也不改高程和颜色）。
用法：python3 lakes.py <解压后的 ne_10m_lakes 路径，不带扩展名>    需要 numpy、pillow、pyshp
来源：Natural Earth 1:1000 万湖泊 5.0.0（公有领域，只有自然水体，没有国界）
"""
import json, math, os, sys
import numpy as np, shapefile
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
W, H, K, MIN = 1800, 900, 10, 2000  # 格子 0.2°；每格细分 10 × 10 来算湖面占多少；只收 2 000 平方千米以上的天然湖
# 高程数据在这些湖里给的是湖底，湖面占到一成就会把读数拉低，所以标准放宽，小湾也收
BED = {'Lake Superior', 'Lake Huron', 'Lake Michigan', 'Lake Erie', 'Lake Ontario', 'Lake Baikal', 'Georgian Bay', 'North Channel', 'Saginaw Bay', 'Whitefish Bay', 'Green Bay'}
# 平时基本干涸的盐湖、已经大部分干涸的南咸海、和海相通的锡瓦什湖：不算湖泊，照常显示海拔
DRY = {'Lake Eyre North', 'Lake Torrens', 'Lake Gairdner', 'Lake Mackay', 'Lake Frome', 'Lake Barlee', 'South Aral Sea', 'Syvash'}
mask = np.zeros((H, W), bool); names = []
for s in shapefile.Reader(sys.argv[1]).iterShapeRecords():
    d = s.record.as_dict(); p = s.shape.points; pa = list(s.shape.parts) + [len(p)]; rings = [np.array(p[a:b]) for a, b in zip(pa, pa[1:])]
    cross = [float(np.sum(g[:-1, 0] * g[1:, 1] - g[1:, 0] * g[:-1, 1])) for g in rings]  # 负的是湖岸，正的是湖里的岛
    area = sum(-.5 * c * 111.3 * 111.2 * math.cos(math.radians(g[:, 1].mean())) for c, g in zip(cross, rings)); bed = d['name'] in BED
    if d['featurecla'] == 'Reservoir' or d['name'] in DRY or (area < MIN and not bed): continue
    al = np.vstack(rings)
    x0, x1 = math.floor((al[:, 0].min() + 180) / .2), math.ceil((al[:, 0].max() + 180) / .2); y0, y1 = math.floor((90 - al[:, 1].max()) / .2), math.ceil((90 - al[:, 1].min()) / .2)
    im = Image.new('L', ((x1 - x0) * K, (y1 - y0) * K)); dr = ImageDraw.Draw(im)
    for c, g in sorted(zip(cross, rings), key=lambda q: -abs(q[0])): dr.polygon([(((x + 180) / .2 - x0) * K, ((90 - y) / .2 - y0) * K) for x, y in g], fill=1 if c < 0 else 0)
    mask[y0:y1, x0:x1] |= np.asarray(im, float).reshape(y1 - y0, K, x1 - x0, K).mean((1, 3)) >= (.1 if bed else .5); names.append((round(area), d['name_zh'] or d['name'], bed))
runs = []
for j in range(H):
    e = np.flatnonzero(np.diff(np.concatenate([[0], mask[j].astype(int), [0]])))
    for a, b in zip(e[::2], e[1::2]): runs += [j, int(a), int(b - a)]
json.dump({'runs': runs}, open(os.path.join(OUT, 'lakes.json'), 'w'), separators=(',', ':'))
print(int(mask.sum()), '格', len(names), '个湖'); print('、'.join(n + ('*' if b else '') for _, n, b in sorted(names, reverse=True)))
