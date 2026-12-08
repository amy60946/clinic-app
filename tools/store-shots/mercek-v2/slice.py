# Panoramayı (render.js) 6 kareye böler: OUT_DIR/pano-<cihaz>.png → SLICE_DIR/<cihaz>_01–06.jpg (RGB, tam boyut denetimi).
# Varsayılan: OUT_DIR = bu klasör, SLICE_DIR = OUT_DIR/<cihaz>/. Kullanım: OUT_DIR=… SLICE_DIR=… python3 slice.py
import os
from PIL import Image
K = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get('OUT_DIR', K)
for dev, (w, h) in {'iphone': (1206, 2622), 'ipad': (2064, 2752)}.items():
    p = os.path.join(OUT, f'pano-{dev}.png')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGB')
    dst = os.environ.get('SLICE_DIR') or os.path.join(OUT, dev)
    os.makedirs(dst, exist_ok=True)
    n = im.size[0] // w
    assert im.size == (w * n, h) and n == 6, im.size
    for i in range(n):
        f = os.path.join(dst, f'{dev}_{i + 1:02d}.jpg')
        im.crop((i * w, 0, (i + 1) * w, h)).save(f, quality=90)
        assert Image.open(f).size == (w, h)
    print(dev, 'ok', dst)
