# Hakkımızda kırpımları (8 Aralık 2026): moyo.js'in tam ekran PNG'lerinden (390 × 844 nokta ×2, cati-cek geçici klasörü) üst kısım.
#   k-ebeveyn.webp   600 × 730 = e-davranis'in üst 730 pikseli (600 genişlikte)
#   k-h-ebeveyn.webp 480 × 688 = moyo-bugun'un üstü ("Merhaba, Anne!" … "Moyo'yu tanı")
# Kullanım: node moyo.js e-davranis moyo-bugun && python3 kirp.py   (moyo-bugun.webp sayfalarda kullanılmıyor; PNG yeter)
import os, tempfile
from PIL import Image
TMP = os.path.join(tempfile.gettempdir(), 'cati-cek')
IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')
for kaynak, ad, w, h in (('e-davranis', 'k-ebeveyn', 600, 730), ('moyo-bugun', 'k-h-ebeveyn', 480, 688)):
    im = Image.open(os.path.join(TMP, kaynak + '.png')).convert('RGB')
    kh = round(im.width * h / w)
    im.crop((0, 0, im.width, kh)).resize((w, h), Image.LANCZOS).save(os.path.join(IMG, ad + '.webp'), 'WEBP', quality=86, method=6)
    print('ok', ad, f'{w}x{h}')
