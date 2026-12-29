# Yapılandırılmış veri (22 Aralık 2026, Marketing "yapay zekâ asistanlarında görünürlük" paketi).
# disa_aktar.py çağırır: çatı sayfa, Moyo Ebeveyn ve Hakkımızda'ya JSON-LD ekler. Blog kendi JSON-LD'sini yap_b.py'de yazar,
# Moyo Mercek sitesi kendi sayfasında; üçü aynı kurum kimliğini (#kurum) kullanır.
# Yalnız sayfada görünen, doğru bilgi yazılır (ortak hukuk/45 1.1). Mağaza yayını olunca MAGAZA, sosyal hesaplar açılınca HESAPLAR doldurulur.
import json

KOK = 'https://moyoapp.com.tr'
KURUM = f'{KOK}/#kurum'
HESAPLAR = []                                 # ör. 'https://www.instagram.com/<hesap>'; boşken yazılmaz
MAGAZA = {'ebeveyn': [], 'oyun': []}          # App Store / Google Play adresleri; boşken yazılmaz
TANIM = ('Leikki, çocuğun günlük rutinini oyuna bağlayan üç uygulamadır: Leikki Ebeveyn, Leikki Oyun ve uzmanlar için Leikki Uzman. '
         'Bir yazılım aracıdır; tanı koymaz, tedavi yerine geçmez.')
AYIRT = 'moyoapp.com.tr adresindeki çocuk rutini ve davranış takibi uygulamaları; aynı adı taşıyan başka şirket ve uygulamalarla ilgisi yoktur.'


def _kurum():
    k = {'@type': 'Organization', '@id': KURUM, 'name': 'Leikki', 'url': f'{KOK}/', 'logo': f'{KOK}/img/apple-touch-icon.png',
         'description': TANIM, 'disambiguatingDescription': AYIRT,
         'contactPoint': {'@type': 'ContactPoint', 'contactType': 'customer support', 'url': f'{KOK}/destek', 'availableLanguage': 'tr'}}
    if HESAPLAR:
        k['sameAs'] = HESAPLAR
    return k


def _uygulama(kod, ad, url, sistem, kategori, aciklama):
    u = {'@type': 'SoftwareApplication', '@id': f'{KOK}/#{kod}', 'name': ad, 'url': url, 'applicationCategory': kategori,
         'inLanguage': 'tr', 'description': aciklama, 'publisher': {'@id': KURUM},
         'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'TRY'}}
    if sistem:
        u['operatingSystem'] = sistem
    if MAGAZA[kod]:
        u['installUrl'] = MAGAZA[kod]
    return u


EBEVEYN = _uygulama('ebeveyn', 'Leikki Ebeveyn', f'{KOK}/ebeveyn/', 'Web', 'LifestyleApplication',
                    'Ebeveynin çocuğunun günlük rutinini planladığı, yapılan adımları onayladığı, zorlandığı anları kaydettiği ve ilerlemeyi gördüğü ücretsiz uygulama.')
OYUN = _uygulama('oyun', 'Leikki Oyun', f'{KOK}/oyun/', None, 'GameApplication',
                 'Rutinin her adımını küçük bir macera olarak hatırlatan, tek oyunculu, reklamsız ve satın almasız çocuk oyunu.')
OYUN['audience'] = {'@type': 'PeopleAudience', 'suggestedMinAge': 6, 'suggestedMaxAge': 12}   # ortak hukuk/00-olgular.md: hedef yaş 6–12
SITE = {'@type': 'WebSite', '@id': f'{KOK}/#site', 'url': f'{KOK}/', 'name': 'Leikki', 'inLanguage': 'tr', 'publisher': {'@id': KURUM}}

GRAF = {'c.html': [_kurum(), SITE, EBEVEYN, OYUN],
        'ebeveyn.html': [_kurum(), EBEVEYN],
        'hakkimizda.html': [_kurum(), {'@type': 'AboutPage', 'url': f'{KOK}/hakkimizda/', 'name': 'Leikki hakkında: üç uygulama ve yaklaşımımız', 'inLanguage': 'tr',
                                       'about': {'@id': KURUM}, 'isPartOf': {'@id': f'{KOK}/#site'}}]}


def ekle(ad, s):
    if ad not in GRAF:
        return s
    assert 'application/ld+json' not in s and s.count('</head>') == 1, f'{ad}: JSON-LD zaten var ya da </head> tek değil'
    ld = json.dumps({'@context': 'https://schema.org', '@graph': GRAF[ad]}, ensure_ascii=False).replace('<', '\\u003c')   # </script> içerikte etiketi kapatamasın
    return s.replace('</head>', f'<script type="application/ld+json">{ld}</script>\n</head>')
