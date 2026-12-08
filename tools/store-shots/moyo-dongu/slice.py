# "A · Döngü" panoramasını 7 kareye böler: saydamlık yok (RGB), tam boyut denetimi.
# Girdi: <DONGU_OUT>/panorama-<iphone|ipad>.png (render.js). Çıktı: <DONGU_OUT>/<cihaz>/01–07.png ve,
# SLICE_DIR verilirse, oraya mağaza JPEG'leri <cihaz>_01–07.jpg (kalite 90).
# Kullanım: DONGU_OUT=... SLICE_DIR=... python3 slice.py [iphone ipad]
import os, sys
from PIL import Image
OUT = os.environ.get('DONGU_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out', 'dongu')
SLICE = os.environ.get('SLICE_DIR')
SIZE = {'iphone': (1206, 2622), 'ipad': (2064, 2752)}  # Apple: iPhone 6.3", iPad 13"
N = 7
for dev in (sys.argv[1:] or ['iphone', 'ipad']):
    w, h = SIZE[dev]
    pano = Image.open(os.path.join(OUT, f'panorama-{dev}.png')).convert('RGB')
    assert pano.size == (w * N, h), (dev, pano.size)
    os.makedirs(os.path.join(OUT, dev), exist_ok=True)
    if SLICE: os.makedirs(SLICE, exist_ok=True)
    for i in range(N):
        im = pano.crop((i * w, 0, (i + 1) * w, h))
        f = os.path.join(OUT, dev, f'{i + 1:02d}.png')
        im.save(f, optimize=True)
        chk = Image.open(f)
        assert chk.size == (w, h) and chk.mode == 'RGB', (f, chk.size, chk.mode)
        if SLICE:
            j = os.path.join(SLICE, f'{dev}_{i + 1:02d}.jpg')
            im.save(j, quality=90)
            assert Image.open(j).size == (w, h)
    print('✓', dev, f'{N} kare {w}x{h} RGB')
