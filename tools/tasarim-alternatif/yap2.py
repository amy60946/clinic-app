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
# 2. tur (kaynak2 → index2), 3. tur (kaynak3 → index3, 30112026 kararlarından sonra: gün başlıkları, üyelik 1+2, gri simge)
# 4. tur (kaynak4 → index4, 2 Aralık geri bildirimi: özetin sunumu ve adı, Ev Rutinleri, Hazırlık, addaki "i", menü adı)
# ve 5. tur (kaynak5 → index5, 3 Aralık isteği: Davranışlar ve Olaylar sayfasının gösterimi; içerik aynı)
# ve 6. tur (kaynak6 → index6, 3 Aralık isteği: TradingView'deki küçülen grafik örneğinin uyarlaması)
for kay, cik in (('kaynak2.html', 'index2.html'), ('kaynak3.html', 'index3.html'), ('kaynak4.html', 'index4.html'), ('kaynak5.html', 'index5.html'),
                 ('kaynak6.html', 'index6.html')):
    if not os.path.exists(os.path.join(H, kay)):
        continue
    sayfa = open(os.path.join(H, kay), encoding='utf-8').read()
    assert '<!--STIL-->' in sayfa and '<!--TANIMLAR-->' in sayfa
    sayfa = sayfa.replace('<!--STIL-->', stil).replace('<!--TANIMLAR-->', tanim)
    open(os.path.join(H, cik), 'w', encoding='utf-8').write(sayfa)
    print('ok', cik, len(sayfa))
