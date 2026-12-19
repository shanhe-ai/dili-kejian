# 把下载的原始影像和高程处理成课件素材。用法：python3 images.py <原始数据目录>
# 依赖（只在处理数据时用，不进课件）：numpy pillow scipy。下载地址见 assets/SOURCES.md。
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); raw = lambda p: os.path.join(RAW, p); out = lambda p: os.path.join(OUT, p)
def tone(a, gain, gamma, sat=1.):
    a = np.clip(a * gain / 255, 0, 1) ** gamma; g = a.mean(axis=2, keepdims=True); return Image.fromarray((np.clip(g + (a - g) * sat, 0, 1) * 255).astype(np.uint8))
def jpg(f, o, size, q, *t):
    im = tone(np.array(Image.open(raw(f)).convert('RGB'), float), *t).resize((size, size), Image.LANCZOS); im.save(out(o), quality=q, optimize=True, progressive=True); print(o, os.path.getsize(out(o)))
# 死亡谷的冲积扇：6.4 千米见方
z = np.array(Image.open(raw('fan.tif')), float); S = 6400.; cell = S / z.shape[0]; z = gaussian_filter(z, 10 / cell); N = 512
g = np.arange(N) / (N - 1) * (z.shape[0] - 1); yy, xx = np.meshgrid(g, g, indexing='ij'); z = map_coordinates(z, [yy, xx], order=1); base = float(math.floor(z.min())); q = np.round((z - base) / .1).astype(np.uint32)
Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype(np.uint8)).save(out('fan.png'), optimize=True)
json.dump(dict(base=base, unit=.1, width=S, min=round(float(z.min()), 1), max=round(float(z.max()), 1)), open(out('fan.json'), 'w')); print('fan.png', os.path.getsize(out('fan.png')), z.min(), z.max())
jpg('fan.jpg', 'fan.jpg', 1792, 80, 1.08, .95, 1.12)
for d in ['19870608', '19950918', '20001017', '20051015', '20101013', '20151027', '20201024', '20251014']: jpg(f'yr_{d}.png', f'yellow{d[:4]}.jpg', 1100, 76, 1.12, .95, 1.05)
for d in ['19850714', '19890623', '19930805', '20010811', '20150818', '20250829']: jpg(f'uc_{d}.png', f'ucayali{d[:4]}.jpg', 900, 78, 1.1, .95, 1.)
