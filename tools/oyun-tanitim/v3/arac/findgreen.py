# findgreen.py <png> <dsf> [xmax_frac]: sol bölümdeki en üstteki yeşil düğmenin (Yaptım) merkezi, CSS piksel → "x y w h"
import sys
import numpy as np
from PIL import Image

im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
dsf = float(sys.argv[2])
xmax = float(sys.argv[3]) if len(sys.argv) > 3 else 0.62
H, W, _ = im.shape
r, g, b = im[..., 0], im[..., 1], im[..., 2]
m = (g > 110) & (g > r + 35) & (g > b + 60)
m[:, int(W * xmax):] = False
m[: int(H * 0.12), :] = False
rows = m.sum(axis=1)
minw = 40 * dsf
y = 0
while y < H:
    if rows[y] >= minw:
        y0 = y
        while y < H and rows[y] >= minw * 0.5:
            y += 1
        y1 = y
        if y1 - y0 >= 18 * dsf:
            band = m[y0:y1].sum(axis=0)
            xs = np.where(band >= (y1 - y0) * 0.3)[0]
            # en uzun ardışık sütun dizisi
            best = (0, 0); s = xs[0]; p = xs[0]
            for x in list(xs[1:]) + [10 ** 9]:
                if x > p + 20 * dsf:
                    if p - s > best[1] - best[0]: best = (s, p)
                    s = x
                p = x
            x0, x1 = best
            print(f"{(x0 + x1) / 2 / dsf:.0f} {(y0 + y1) / 2 / dsf:.0f} {(x1 - x0) / dsf:.0f} {(y1 - y0) / dsf:.0f}")
            sys.exit(0)
    y += 1
print("yok")
