# Moyo Mercek ihtiyaç sayfaları: site/ev-programi.html ve site/ozel-egitim.html (24 Aralık 2026, Marketing "bulunabilirlik" paketi).
# Üst bilgi, alt bilgi ve <head> kalıbı site/guvenlik.html'den, kapanış bölümü site/index.html'den alınır; yalnız metin buradadır.
# Bu iki dosyayı elle düzenlemeyin. Kullanım: python3 tools/mercek-sayfa/yap.py
import html, json, os, re

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../site'))
KOK, BLOG = 'https://mercek.moyoapp.com.tr', 'https://moyoapp.com.tr/blog/'
G, I = open('guvenlik.html', encoding='utf-8').read(), open('index.html', encoding='utf-8').read()
e = lambda s: html.escape(s, quote=True)
YASAK = [r'\btedavi', r'iyileştir', r'kanıtlanmış', r'\bgaranti', r'\btanı\b(?! koymaz)', r'\bdanışan', r'\bDEHB\b', r'\botizm', r'\ben iyi\b', r'\bmüdahale']


def bolum(kimlik, baslik, alt, icerik):
    return (f'    <section class="kur-b" id="{kimlik}" aria-labelledby="h-{kimlik}">\n      <div class="wrap">\n'
            f'        <div class="kur-bas"><h2 id="h-{kimlik}">{e(baslik)}</h2><p>{e(alt)}</p></div>\n        {icerik}\n      </div>\n    </section>\n')


def adim(*x):
    return '<ol class="kur-adim">' + ''.join(f'<li{" class=\"son\"" if i == len(x) else ""}><b>{i}</b><h3>{e(b)}</h3><p>{e(p)}</p></li>' for i, (b, p) in enumerate(x, 1)) + '</ol>'


def karo(*x):
    return '<ul class="kur-karo">' + ''.join(f'<li><div><h3>{e(b)}</h3><p>{e(p)}</p></div></li>' for b, p in x) + '</ul>'


def tablo(bas, *satir):
    # Telefonda (site.css .kur-tablo) her satır alt alta bir kutu olur; data-bas sütunun adını taşır. role'ler: display değişince
    # ekran okuyucuda tablo yapısı kaybolmasın.
    hucre = lambda i, x: (f'<th scope="row" role="rowheader"' + (f' data-bas="{e(bas[0])}"' if bas[0] else '') + f'>{e(x)}</th>' if i == 0 else f'<td role="cell" data-bas="{e(bas[i])}">{e(x)}</td>')
    return ('<div class="kur-tablo"><table role="table"><thead role="rowgroup"><tr role="row">' + ''.join(f'<th scope="col" role="columnheader">{e(x)}</th>' for x in bas) + '</tr></thead><tbody role="rowgroup">'
            + ''.join('<tr role="row">' + ''.join(hucre(i, x) for i, x in enumerate(s)) + '</tr>' for s in satir) + '</tbody></table></div>')


def gorsel(dosya, alt):
    return f'<figure class="kur-gorsel"><img src="assets/{dosya}" alt="{e(alt)}" width="1280" height="500" loading="lazy" decoding="async"><figcaption>Leikki Mercek ekranı, örnek veriyle.</figcaption></figure>'


def metin(*p):
    return '<div class="kur-metin">' + ''.join(f'<p>{x}</p>' for x in p) + '</div>'


def sss(*x):   # yanıtlar HTML'dir (bağlantı içerebilir); yalnız buradaki sabit metin
    return '<div class="faq">' + ''.join(f'<details><summary>{e(s)}</summary><p>{c}</p></details>' for s, c in x) + '</div>'


def yazi(slug, ad):
    return f'<a href="{BLOG}{slug}/" target="_blank" rel="noopener">{e(ad)}</a>'


ORTAK_SSS = [('Ücretsiz mi?', '3 aileye kadar bütün özellikler ücretsizdir. Daha fazla aile için Pro ya da Klinik paketi vardır.'),
             ('Hangi cihazlarda çalışır?', 'Web. iPad ve iPhone uygulaması App Store\'da yakında. Hepsinde aynı hesabı kullanırsınız.')]

S = {
 'ev-programi': {
  'title': 'Ev programı takibi: seanslar arasında evde ne yapıldı? | Leikki Mercek',
  'ad': 'Ev programı takibi',
  'aciklama': 'Ailenin evde uyguladığı ev programını gün gün takip edin: rutin önerisi, davranış kaydı, seans hazırlığı ve aile raporu. 3 aileye kadar ücretsiz.',
  'h1': 'Seanslar arasında evde ne yapıldığını görün',
  'alt': 'Ev programı takibi, önerdiğiniz çalışmanın evde hangi günlerde yapıldığını ve nerede takıldığını takip etmektir. Leikki Mercek\'te öneriyi siz yaparsınız, ebeveyn uygular ve kaydeder.',
  'nav': [('nasil', 'Nasıl yürür'), ('gorurum', 'Ne görürsünüz'), ('fark', 'Kâğıt, mesaj, Mercek'), ('sinir', 'Ne yapmaz'), ('sorular', 'Sorular')],
  'govde': [
   bolum('nasil', 'Nasıl yürür?', 'Davetten seansa dört adım.',
         adim(('Aileyi davet edin', 'Ebeveynin e-postasını yazın. Ebeveyn paylaşacağı çocuğu seçer ve onaylar.'),
              ('Bir rutin önerin', 'Yaşa uygun hazır bir rutin seçin ya da kendi adımlarınızı yazın. Eklemek ebeveynin kararıdır.'),
              ('Ebeveyn kaydeder', 'Yapılan adımı onaylar, zor anı kaydeder. Hatırlatmayı uygulama yapar.'),
              ('Seansa hazırlanın', 'Son seanstan bu yana gelen kayıtları tek ekranda okuyun.'))),
   bolum('gorurum', 'Ne görürsünüz?', '"Bu hafta nasıldı?" sorusunun yanıtı görüşmeden önce hazır olur.',
         '<div>' + karo(('Adım adım uygulama', 'Ebeveynin onayladığı, çocuğun "Yapamam" dediği ve kaydı olmayan adımlar rutin kartında ayrı görünür.'),
                        ('"Yapamam" nedenleri', 'Çocuğun oyunda belirttiği neden, adımı küçültmeyi mi yoksa saatini değiştirmeyi mi konuşacağınızı gösterir.'),
                        ('Davranış kayıtları', 'Öncesi, davranış ve sonrası; uygulanan strateji ve çocuğun tepkisiyle birlikte.'),
                        ('Dönem raporu', 'Ebeveynin kayıtlarından oluşur. Siz gözden geçirip gönderirsiniz, ebeveyn Leikki Ebeveyn\'de açar.'))
         + gorsel('neden-kayit.webp', 'Leikki Mercek, bir rutin adımının gün gün geçmişi: çocuğun "Yaptım" dediği, ebeveynin onayladığı ve onaylamadığı günler.') + '</div>'),
   bolum('fark', 'Kâğıt, mesaj ya da Leikki Mercek', 'Her yolun iyi olduğu bir yer var.',
         tablo(['', 'Kâğıt çizelge', 'Mesajlaşma', 'Leikki Mercek'],
               ('Başlamak', 'Hemen, kurulum yok', 'Hemen, kurulum yok', 'Davet ve ebeveyn onayı gerekir'),
               ('Kayıt ne zaman gelir?', 'Çizelge seansa getirilince', 'Aile yazdıkça', 'Ebeveyn kaydettikçe'),
               ('Haftaya toplu bakış', 'Elle sayılır', 'Mesajlar arasında aranır', 'Rutin kartında ve raporda'),
               ('Çocuğun payı', 'Kutuyu boyar', 'Genellikle yok', 'İsterse Leikki Oyun\'da adımını işaretler'),
               ('Şunun için uygun', 'Tek beceri, birkaç hafta', 'Kısa ve acil bilgi', 'Birden çok aile, süren takip'))),
   bolum('sinir', 'Ne yapmaz?', 'Baştan bilinmesi iyi olanlar.',
         metin('Leikki Mercek bir takip aracıdır; tanı koymaz, puan vermez. Göstergeler evdeki kayıtların özetidir, değerlendirme uzmana aittir.',
               'Kayıtları ebeveyn girer. Boş gün, çalışmanın yapılmadığını değil, kaydın olmadığını gösterir. Bunu seansta sorun.',
               'Bir çocuğun verisini yalnız ebeveyni paylaşırsa görürsünüz. Paylaşım durunca erişiminiz o an biter. <a href="guvenlik.html">Kim neyi görür?</a>',
               f'Ev programı kurarken yararlanabileceğiniz yazılar: {yazi("ev-programini-sade-tutmak", "Ev programını sade tutmak")}, {yazi("seanslar-arasindaki-hafta", "Seanslar arasındaki hafta")}, {yazi("ev-programi-takip-araci-secmek", "Ev programı takip aracı seçmek")}.')),
   bolum('sorular', 'Sorular', 'Kısa yanıtlar.',
         sss(('Hangi uzmanlar kullanır?', 'Evde uygulanacak çalışma öneren uzmanlar: psikolog, psikolojik danışman, özel eğitim öğretmeni, dil ve konuşma terapisti, ergoterapist, çocuk gelişimci ve çocukla çalışan öteki uzmanlar.'),
             ('Ailenin Leikki hesabı yoksa?', 'Davet e-postası kurulumu adım adım anlatır. Leikki Ebeveyn aileler için ücretsizdir.'), *ORTAK_SSS))]},
 'ozel-egitim': {
  'title': 'Özel eğitimde evde takip: beceri, davranış, aile raporu | Leikki Mercek',
  'ad': 'Özel eğitimde evde takip',
  'aciklama': 'Özel eğitim öğretmenleri ve kurumlar için: çalışılan beceriyi ev adımına çevirin, davranış kaydını aileden alın, dönem raporunu gönderin.',
  'h1': 'Kurumda çalışılan beceri evde de sürsün',
  'alt': 'Leikki Mercek, özel eğitimde evdeki çalışmanın takibi içindir. Beceriyi küçük adımlarla aileye önerirsiniz, ebeveyn evde uygular ve kaydeder, siz sonraki dersi bu kayıtlarla planlarsınız.',
  'nav': [('adim', 'Beceriden ev adımına'), ('kayit', 'Davranış kaydı'), ('kurum', 'Kurumda ekip'), ('sinir', 'BEP ve resmî kayıt'), ('sorular', 'Sorular')],
  'govde': [
   bolum('adim', 'Beceriyi ev adımına çevirin', 'Beceri analizinin tamamını değil, o hafta çalışılan bir iki basamağı verin.',
         '<div>' + tablo(['Kurumda çalışılan', 'Eve önerilen adım', 'Ne zaman?'],
                         ('El yıkama: durulama ve kurulama', 'Sofradan önce ellerini durula, havluyla kurula', 'Akşam yemeğinden önce'),
                         ('Giyinme: fermuar çekme', 'Fermuarın ucu takılınca yukarı çek', 'Evden çıkarken'),
                         ('İki basamaklı yönerge', '"Bardağını al, lavaboya koy"', 'Yemekten sonra'),
                         ('Sıra bekleme', 'Kutu oyununda sıranı bekle', 'Akşam, on dakika'))
         + gorsel('neden-oneri.webp', 'Leikki Mercek, aileye rutin önerisi: Okul dönüşü, Haftalık ev işleri gibi hazır rutin kartları.')
         + f'<div class="kur-metin"><p>Hazır basamaklar ve boş form: {yazi("beceri-analizi-ornekleri", "Beceri analizi örnekleri")}. Yardımı azaltma sırası: {yazi("ipucu-turleri", "İpucu türleri")}.</p></div></div>'),
   bolum('kayit', 'Evdeki davranışı aileden kayıtla alın', 'Hatırlanan değil, o gün yazılan.',
         karo(('Hedef davranışı siz yazın', 'Görülebilir ve sayılabilir bir tanım, aileyle aynı şeyi kaydetmenizi sağlar.'),
              ('ABC düzeninde gelir', 'Öncesi, davranış ve sonrası. Uygulanan strateji ve çocuğun tepkisi de yazılır.'),
              ('Hedefe göre toplanır', 'Her hedef davranışın kayıtları ayrı tabloda durur.'),
              ('Rapora girer', 'Dönem raporunu gözden geçirip aileye gönderirsiniz.'))),
   bolum('kurum', 'Kurumda ekip olarak', 'Özel eğitim merkezleri ve klinikler için.',
         metin('Uzman, davet ettiği ve kendisine atanan aileleri görür. Klinik sahibi kliniğe bağlı bütün aileleri görür ve listeyi uzmana göre süzer. Yeni kaydı olan ve bir süredir kayıt girmeyen aileler ayrı listelenir.',
               'Bireysel çalışıyorsanız uzman hesabı yeterlidir, klinik açmanız gerekmez. <a href="fiyat.html">Paketler ve fiyat</a>')),
   bolum('sinir', 'BEP ve resmî kayıtlar', 'Leikki Mercek\'in yeri neresi?',
         metin('Leikki Mercek bir BEP hazırlama programı değildir ve resmî kayıt sistemlerinin yerini tutmaz. BEP\'teki amaçlardan evde çalışılacak olanı seçip ailenin uygulamasını takip etmeye yarar.',
               'Bir takip aracıdır; tanı koymaz, puan vermez. Çocuğun verisini yalnız ebeveyni paylaşırsa görürsünüz, ebeveyn paylaşımı dilediği an durdurur. <a href="guvenlik.html">Gizlilik ve güvenlik</a>')),
   bolum('sorular', 'Sorular', 'Kısa yanıtlar.',
         sss(('Aile teknolojiyle rahat değilse?', 'Kâğıtla başlayın. Beceri analizi, ABC ve pekiştireç formlarını <a href="https://moyoapp.com.tr/sablonlar/#uzman" target="_blank" rel="noopener">şablonlar sayfasından</a> ücretsiz yazdırabilirsiniz.'),
             ('Çocuğun uygulama kullanması gerekir mi?', 'Hayır. Rutini ebeveyn Leikki Ebeveyn\'de yürütebilir. Leikki Oyun isteğe bağlıdır ve aile yönetir.'),
             ('Kaynaştırma öğrencisinde kullanılır mı?', 'Evde uygulanacak bir çalışma varsa kullanılabilir. Ebeveynin daveti onaylaması gerekir.'), *ORTAK_SSS))]},
}

son = re.search(r'  <section class="sec sec-soft" aria-labelledby="h-son">.*?</section>\n', I, re.S).group(0)
for yol, s in S.items():
    adres, ek = f'{KOK}/{yol}', ''
    assert len(s['aciklama']) <= 160, (yol, len(s['aciklama']))
    b = G[:G.index('<main')]
    eski_t, eski_a = re.search(r'<title>(.*?)</title>', b).group(1), re.search(r'<meta name="description" content="(.*?)">', b).group(1)
    b = b.replace(eski_t, e(s['title'])).replace(eski_a, e(s['aciklama'])).replace(f'{KOK}/guvenlik', adres)
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Organization', '@id': 'https://moyoapp.com.tr/#kurum', 'name': 'Leikki', 'url': 'https://moyoapp.com.tr/', 'logo': f'{KOK}/assets/icon.png'},
        {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Leikki Mercek', 'item': f'{KOK}/'}, {'@type': 'ListItem', 'position': 2, 'name': s['ad'], 'item': adres}]},
        {'@type': 'WebPage', '@id': adres, 'url': adres, 'name': s['ad'], 'inLanguage': 'tr', 'description': s['aciklama'], 'isPartOf': {'@id': f'{KOK}/#site'}, 'publisher': {'@id': 'https://moyoapp.com.tr/#kurum'}}]}
    b, n = re.subn(r'(<script type="application/ld\+json">).*?(</script>)', lambda m: m[1] + json.dumps(ld, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c') + m[2], b, flags=re.S)
    assert n == 1
    b = re.sub(r' aria-current="page"', '', b)
    ana = (f'<main id="main">\n  <section class="ph ph-kur" aria-labelledby="h-ust">\n    <div class="wrap">\n      <p class="eyebrow">{e(s["ad"])}</p>\n      <h1 id="h-ust">{e(s["h1"])}</h1>\n'
           f'      <p class="sub">{e(s["alt"])}</p>\n      <nav class="kur-nav" aria-label="Bu sayfada">' + ''.join(f'<a href="#{k}">{e(t)}</a>' for k, t in s['nav'])
           + '</nav>\n    </div>\n  </section>\n\n  <div class="kur">\n' + '\n'.join(s['govde']) + f'  </div>\n\n{son}</main>')
    for d in YASAK:
        assert not re.search(d, re.sub('<[^>]+>', ' ', ana), re.I), (yol, d)
    alt = re.sub(r' aria-current="page"', '', G[G.index('</main>') + 7:])
    open(f'{yol}.html', 'w', encoding='utf-8').write('\n'.join(x for x in (b + ana + alt).split('\n')))
print('ok ·', ', '.join(S))
