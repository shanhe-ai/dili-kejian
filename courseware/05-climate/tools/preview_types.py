"""画一张归并结果的小图，人工检查用：python preview_types.py assets/climate_types.bin 输出.png"""
import sys, numpy as np
from PIL import Image
C = ['#0b2545', '#1f7a3f', '#c9c23a', '#57b04a', '#f2c879', '#f29a4a', '#b05fc0', '#4aa8c0', '#e8d9a0', '#6fa8e0', '#b8c4d8', '#8c7a6b']
b = np.frombuffer(open(sys.argv[1], 'rb').read(), 'u1').reshape(-1, 2); a = np.repeat(b[:, 0], b[:, 1]).reshape(900, 1800)
Image.fromarray(np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in C], 'u1')[a]).save(sys.argv[2])
