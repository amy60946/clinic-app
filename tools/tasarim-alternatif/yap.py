# Moyo Mercek tasarım seçenekleri sayfası (30 Kasım 2026, "bug fixings" Moyo Mercek: 2.b, 5, 22, 23, 25).
# kaynak.html + işaretin çizimi (tools/logo/kaynak/moyo-isaret.svg) → index.html (Artifact olarak yayınlanan dosya).
#   python3 tools/tasarim-alternatif/yap.py
import os, re
H = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(H, '..', 'logo', 'kaynak', 'moyo-isaret.svg'), encoding='utf-8').read()
yollar = ''.join(re.sub(r'\s*fill="[^"]*"', '', p) for p in re.findall(r'<path[^>]*/>', src))
sayfa = open(os.path.join(H, 'kaynak.html'), encoding='utf-8').read()
assert '<!--ISARET-->' in sayfa
sayfa = sayfa.replace('<!--ISARET-->', '<symbol id="isaret" viewBox="0 0 200 180">%s</symbol>' % yollar)
open(os.path.join(H, 'index.html'), 'w', encoding='utf-8').write(sayfa)
print('ok', len(sayfa))
