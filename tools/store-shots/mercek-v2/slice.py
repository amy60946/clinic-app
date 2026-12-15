# Panoramayı (render.js) 6 kareye böler: OUT_DIR/pano-<cihaz>.png → SLICE_DIR/<cihaz>_01–06.jpg (RGB, tam boyut denetimi).
# Varsayılan: OUT_DIR = bu klasör, SLICE_DIR = OUT_DIR/<cihaz>/. Kullanım: OUT_DIR=… SLICE_DIR=… python3 slice.py
# SLICE_FMT=png: saydamlıksız PNG (App Store yüklemesi, 14 Aralık 2026). iphone69 panoraması 2870 px; üstten 2868 px kırpılır (alt 2 px zemin).
import os
from PIL import Image
K = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get('OUT_DIR', K)
FMT = os.environ.get('SLICE_FMT', 'jpg')
for dev, (w, h) in {'iphone': (1206, 2622), 'iphone69': (1320, 2868), 'ipad': (2064, 2752)}.items():
    p = os.path.join(OUT, f'pano-{dev}.png')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGB')
    dst = os.environ.get('SLICE_DIR') or os.path.join(OUT, dev)
    os.makedirs(dst, exist_ok=True)
    n = im.size[0] // w
    assert im.size[0] == w * n and h <= im.size[1] <= h + 3 and n == 6, im.size
    for i in range(n):
        f = os.path.join(dst, f'{dev}_{i + 1:02d}.{FMT}')
        part = im.crop((i * w, 0, (i + 1) * w, h))
        part.save(f, optimize=True) if FMT == 'png' else part.save(f, quality=90)
        t = Image.open(f)
        assert t.size == (w, h) and t.mode == 'RGB', (t.size, t.mode)
    print(dev, 'ok', dst)
