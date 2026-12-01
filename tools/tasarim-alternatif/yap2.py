# Moyo Mercek seçenekleri 2. tur (30112026 listesi: 5, 9, 10). kaynak2.html + kaynak.html'in biçimi ve tanımları + işaret → index2.html
#   python3 tools/tasarim-alternatif/yap2.py
import os, re
H = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(H, '..', 'logo', 'kaynak', 'moyo-isaret.svg'), encoding='utf-8').read()
yollar = ''.join(re.sub(r'\s*fill="[^"]*"', '', p) for p in re.findall(r'<path[^>]*/>', src))
k1 = open(os.path.join(H, 'kaynak.html'), encoding='utf-8').read()
stil = re.search(r'<style>.*?</style>', k1, re.S).group(0)
tanim = re.search(r'<defs>(.*?)</defs>', k1, re.S).group(1)
tanim = tanim.replace('<!--ISARET-->', '<symbol id="isaret" viewBox="0 0 200 180">%s</symbol>' % yollar)
sayfa = open(os.path.join(H, 'kaynak2.html'), encoding='utf-8').read()
assert '<!--STIL-->' in sayfa and '<!--TANIMLAR-->' in sayfa
sayfa = sayfa.replace('<!--STIL-->', stil).replace('<!--TANIMLAR-->', tanim)
open(os.path.join(H, 'index2.html'), 'w', encoding='utf-8').write(sayfa)
print('ok', len(sayfa))
