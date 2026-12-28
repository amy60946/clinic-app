# Canlıya taşıma (kullanıcı isteği 14 Kasım 2026: "şifre girişli sistemi aktif tutarak live'a al"; 19 Kasım 2026: kurumsal sayfalar,
# Moyo Ebeveyn fiyat sayfası, site haritası). Önizleme sayfaları → parent-app/site/moyo/ (moyoapp.com.tr, Worker moyo-site):
#   /                ← c.html             (çatı sayfa)
#   /ebeveyn/        ← ebeveyn.html
#   (/ebeveyn/fiyat/ 8 Aralık 2026'da kalktı: ürün ücretsiz; yap_f.py depoda, yayına gitmez; eski adres parent-app build-cf.sh _redirects ile /ebeveyn/'e)
#   /hakkimizda/     ← hakkimizda.html
#   /guven/          ← guven.html
#   /cerez-politikasi/ ← cerez.html (11 Aralık 2026; metin cerez-metin.md = ortak hukuk/47)
#   /blog/, /blog/<slug>/ ← blog.html, blog-<slug>.html (10 Aralık 2026; yap_b.py)
#   /sitemap.xml, /robots.txt ← k-sitemap.xml (+ b-sitemap.xml satırları), k-robots.txt
#   /c/…             ← css, js, yazı tipleri, kullanılan görseller
# Önizleme seçicileri (oniz.js sözleşmesi) canlıya taşınmaz: seçilen alternatif kalır, öbürleri silinir, <html>'e seçim yazılır.
# Seçim: varsayılan her grubun önerisi; kullanıcı başka seçtiyse secim.json ({"c.html": {"dongu6": "b"}, ...}).
# parent-app site/build-cf.sh site, site/moyo'yu dist-site'ın üstüne kopyalar. Kilit (Cloudflare Access) alan adında; dokunulmaz.
# Kullanım: cd tools/cati-sayfa && python3 disa_aktar.py ../../../parent-app/site/moyo [secim.json]
import json, os, re, shutil, subprocess, sys
from html.parser import HTMLParser

OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '../../../parent-app/site/moyo')
SECIM = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else (json.load(open('secim.json')) if os.path.exists('secim.json') else {})
APP = 'https://ebeveyn.moyoapp.com.tr/'
MERCEK = 'https://mercek.moyoapp.com.tr/'
for g in ('yap_c.py', 'yap_m.py', 'yap_k.py', 'yap_b.py', 'yap_s.py'):     # yap_k çatı sayfanın üst/alt bilgisini c.html'den alır: en son
    if os.path.exists(g):
        subprocess.run([sys.executable, g], check=True, stdout=subprocess.DEVNULL)
import yap_c  # noqa: E402  (önizleme adresleri için)
import ai_sema  # noqa: E402  (JSON-LD: kurum ve uygulamalar)

SAYFA = {'c.html': 'index.html', 'ebeveyn.html': 'ebeveyn/index.html',
         'hakkimizda.html': 'hakkimizda/index.html', 'guven.html': 'guven/index.html',
         'cerez.html': 'cerez-politikasi/index.html',
         'sablonlar.html': 'sablonlar/index.html', 'sozluk.html': 'sozluk/index.html'}   # 24 Aralık 2026; yap_s.py
YOL = {'c.html': '/', 'ebeveyn.html': '/ebeveyn/', 'hakkimizda.html': '/hakkimizda/', 'guven.html': '/guven/', 'cerez.html': '/cerez-politikasi/',
       'sablonlar.html': '/sablonlar/', 'sozluk.html': '/sozluk/'}
# Blog (10 Aralık 2026): blog.html → /blog/, blog-<slug>.html → /blog/<slug>/
# Liste b-metin.json'dan: silinen ya da adı değişen yazının klasörde kalan eski HTML'i aktarılmaz (Codex incelemesi, 22 Aralık 2026)
_BLOG = ['blog.html'] + [f'blog-{_y["slug"]}.html' for _y in json.load(open('b-metin.json', encoding='utf-8'))['yazilar']]
for _b in _BLOG:
    _y = '/blog/' if _b == 'blog.html' else f'/blog/{_b[5:-5]}/'
    SAYFA[_b], YOL[_b] = _y.strip('/') + '/index.html', _y
VARLIK = ('ortak.css', 'c.css', 'beyaz.css', 'v4.css', 'c-18.css', 'k.css', 'blog.css', 'eko.js', 'menu.js', 'c-18.js')
# Sekme simgesi (kullanıcı kararı 18 Kasım 2026; dosyalar Marketing setinden parent-app site/public/img'de → /img/…)
FAV_ONIZLEME = '<link rel="icon" href="img/favicon-moyo.svg" type="image/svg+xml">'
FAV = ('<link rel="icon" href="/img/favicon.svg" type="image/svg+xml"><link rel="icon" href="/img/favicon.ico" sizes="any">'
       '<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">')
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}


class Kes(HTMLParser):
    """data-var="k:v" taşıyan öğelerden seçilmeyenlerin aralığını, seçilenlerin açılış etiketini bulur."""
    def __init__(self, src, secili):
        super().__init__(convert_charrefs=False)
        self.src, self.secili, self.yigin, self.sil, self.tut = src, secili, [], [], []
        self.satir = [0]
        for m in re.finditer('\n', src):
            self.satir.append(m.end())
        self.feed(src)

    def _off(self):
        s, c = self.getpos()
        return self.satir[s - 1] + c

    def _ac(self, tag, attrs, tek):
        bas = self._off()
        son = bas + len(self.get_starttag_text())
        dv = dict(attrs).get('data-var')
        is_ = None
        if dv:
            k, v = dv.split(':', 1)
            is_ = 'sil' if self.secili.get(k) != v else 'tut'
            if is_ == 'tut':
                self.tut.append((bas, son))
        if tek or tag in VOID:
            if is_ == 'sil':
                self.sil.append((bas, son))
        else:
            self.yigin.append((tag, bas, is_))

    def handle_starttag(self, tag, attrs): self._ac(tag, attrs, False)
    def handle_startendtag(self, tag, attrs): self._ac(tag, attrs, True)

    def handle_endtag(self, tag):
        son = self.src.index('>', self._off()) + 1
        while self.yigin:
            t, bas, is_ = self.yigin.pop()
            if t == tag:
                if is_ == 'sil':
                    self.sil.append((bas, son))
                break


def canli(ad, s):
    """Önizleme seçicilerini çıkarır: seçilen alternatif kalır, öbürleri silinir."""
    m = re.search(r'<script type="application/json" id="oniz-gruplar">(.*?)</script>\s*', s, re.S)
    if not m:
        return s
    gruplar = json.loads(m.group(1))
    # Fiyat sayfasının alt bilgisi ana sayfanın "h1" seçimini izler (19 Kasım 2026): o sayfada ayrı seçim yoksa ebeveyn.html'ninki geçer
    ust = SECIM.get({'ebeveyn-fiyat.html': 'ebeveyn.html'}.get(ad, ''), {})
    secili = {g['k']: SECIM.get(ad, {}).get(g['k'], ust.get(g['k'], g['oneri'])) for g in gruplar}
    for g in gruplar:
        assert secili[g['k']] in [o[0] for o in g['sec']], f'{ad}: {g["k"]} için geçersiz seçim {secili[g["k"]]}'
    k = Kes(s, secili)
    duzen = [(a, b, '') for a, b in sorted(k.sil)]
    for a, b in k.tut:
        if not any(x <= a < y for x, y, _ in duzen):
            t = re.sub(r'\s+data-var="[^"]*"', '', s[a:b])
            duzen.append((a, b, re.sub(r'\s+hidden(?=[\s/>])', '', t)))
    kalan = []
    for a, b, t in sorted(duzen, key=lambda x: (x[0], -x[1])):
        if kalan and a < kalan[-1][1]:
            continue                                  # iç içe: dıştaki zaten silindi
        kalan.append((a, b, t))
    for a, b, t in reversed(kalan):
        s = s[:a] + t + s[b:]
    s = s.replace(m.group(0), '') if m.group(0) in s else re.sub(r'<script type="application/json" id="oniz-gruplar">.*?</script>\s*', '', s, flags=re.S)
    s = s.replace('<script src="oniz.js"></script>', '')
    v = ''.join(f' data-v-{x}="{secili[x]}"' for x in secili)
    s = re.sub(r'<html lang="tr"[^>]*>', f'<html lang="tr"{v}>', s, count=1)
    assert 'data-var=' not in s and 'oniz' not in s.replace('onizleme', ''), f'{ad}: önizleme izi kaldı'
    return s


def cut(s, start, end_tag):
    i = s.find(start)
    if i < 0:
        return s
    j = s.index(end_tag, i) + len(end_tag)
    return s[:i] + s[j:]


def baglantilar(s):
    for dosya, yol in YOL.items():                    # sayfalar arası bağlantılar gerçek yollara
        s = s.replace(f'href="{dosya}#', f'href="{yol}#').replace(f'href="{dosya}"', f'href="{yol}"')
    korunan = []                                      # bütün sayfalar: kanonik, og:url ve yapılandırılmış veri tam adresle kalır

    def sakla(m):
        korunan.append(m.group(0)); return f'\x00{len(korunan) - 1}\x00'
    s = re.sub(r'<link rel="canonical"[^>]*>|<meta property="og:url"[^>]*>|<script type="application/ld\+json">.*?</script>', sakla, s, flags=re.S)
    s = s.replace(yap_c.MERCEK, MERCEK).replace(yap_c.SITE, '/')
    s = re.sub(r'\x00(\d+)\x00', lambda m: korunan[int(m.group(1))], s)
    s = s.replace('href="#">Giriş yap</a>', f'href="{APP}#giris">Giriş yap</a>')
    s = s.replace('href="#">Hemen başlayın</a>', f'href="{APP}#kayit">Hemen başlayın</a>')   # 10 Aralık 2026'ya dek "Ücretsiz başlayın"
    s = s.replace('<a class="logo" href="#"', '<a class="logo" href="/"')
    for a in VARLIK:
        s = s.replace(f'"{a}"', f'"/c/{a}"')
    s = s.replace(FAV_ONIZLEME, FAV)
    s = s.replace('href="indir/', 'href="/c/indir/')   # blog şablonları (PDF)
    s = s.replace('"m/', '"/c/m/').replace('src="img/', 'src="/c/img/').replace('srcset="img/', 'srcset="/c/img/').replace('href="img/', 'href="/c/img/').replace("url(img/", "url(/c/img/")
    return s


def paylasim(ad, s):
    """Paylaşım görseli (WhatsApp, X, LinkedIn; 1200×630). Görseller og/ klasöründe, uret_og.py üretir."""
    g = f'og/{ad[:-5]}.jpg'
    assert os.path.isfile(g), f'{ad}: paylaşım görseli yok, `python3 uret_og.py` çalıştırın'
    assert 'property="og:image"' not in s and s.count('</head>') == 1, f'{ad}: og:image zaten var'
    adres = f'https://moyoapp.com.tr/c/{g}'
    return s.replace('</head>', f'<meta property="og:image" content="{adres}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
                                f'<meta name="twitter:card" content="summary_large_image">\n</head>')


cikti = {}
for ad in SAYFA:
    if not os.path.exists(ad):
        print('yok, atlandı:', ad)
        continue
    s = open(ad, encoding='utf-8').read()
    if ad == 'c.html':
        s = cut(s, '<div class="alt-secici"', '</div>')          # eski önizleme seçicileri (artık üretilmiyorsa etkisiz)
        s = cut(s, '<div class="nk-secici"', '</div>')
        s = s.replace('<title>Leikki · Çatı sayfa</title>', '<title>Leikki · Çocuk, ebeveyn ve uzman için rutin ve davranış takibi</title>')
        if 'rel="canonical"' not in s:
            s = s.replace('</title>', '</title><link rel="canonical" href="https://moyoapp.com.tr/">', 1)
        if 'property="og:url"' not in s:                     # ana sayfada og:url yoktu (Codex incelemesi, parent-app PR 88)
            s = s.replace('<meta property="og:site_name" content="Leikki">', '<meta property="og:site_name" content="Leikki"><meta property="og:url" content="https://moyoapp.com.tr/">', 1)
            assert 'property="og:url"' in s, 'c.html: og:url eklenemedi'
        if 'name="description"' not in s:
            s = s.replace('</title>', '</title><meta name="description" content="Rutini kurun, davranışları kaydedin, ilerlemeyi görün; dilerseniz uzmanınızla paylaşın. Leikki Ebeveyn, Leikki Oyun ve Leikki Uzman.">', 1)
    s = re.sub(r'<!-- ONIZ:BAS -->.*?<!-- ONIZ:SON -->\s*', '', s, flags=re.S)   # yalnız önizleme (ör. ekip yer tutucusu)
    s = paylasim(ad, ai_sema.ekle(ad, baglantilar(canli(ad, s))))
    assert re.search(r'<link rel="canonical" href="https://moyoapp\.com\.tr/', s), f'{ad}: canonical tam adres değil'
    assert 'claude.ai' not in s and 'Önizleme' not in s, f'{ad}: önizleme izi kaldı'
    assert os.environ.get('TASLAK') or not re.search(r'\[(AD SOYAD|ADRES|YAYIN GÜNÜ|SÜRE)\]', s), f'{ad}: doldurulmamış yer tutucu kaldı'
    assert 'href="#"' not in s, f'{ad}: boş bağlantı kaldı'
    assert 'fiyat.html' not in s and '/ebeveyn/fiyat' not in s, f'{ad}: kaldırılan fiyat sayfasına bağlantı kaldı'
    assert not re.search(r'href="(?!https?:|/|#|mailto:)[^"]*\.html', s), f'{ad}: göreli .html bağlantısı kaldı'
    assert FAV in s, f'{ad}: sekme simgesi bağlantısı yok'
    cikti[ad] = s

for d in ('c', 'ebeveyn', 'hakkimizda', 'guven', 'blog', 'cerez-politikasi', 'sablonlar', 'sozluk'):
    shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
os.makedirs(os.path.join(OUT, 'c', 'img'))
for ad, s in cikti.items():
    yol = os.path.join(OUT, SAYFA[ad])
    os.makedirs(os.path.dirname(yol), exist_ok=True)
    open(yol, 'w', encoding='utf-8').write(s)
for a in VARLIK:
    if os.path.exists(a):
        shutil.copy(a, os.path.join(OUT, 'c', a))
shutil.copytree('fonts', os.path.join(OUT, 'c', 'fonts'))
shutil.copytree('m', os.path.join(OUT, 'c', 'm'))
os.makedirs(os.path.join(OUT, 'c', 'og'))
for ad in [*cikti, 'rutin-kartlari.html']:         # rutin-kartlari sayfası parent-app'te, görseli buradan
    shutil.copy(f'og/{ad[:-5]}.jpg', os.path.join(OUT, 'c', 'og'))
shutil.copy('b-feed.xml', os.path.join(OUT, 'blog', 'feed.xml'))
if os.path.isdir('indir'):
    shutil.copytree('indir', os.path.join(OUT, 'c', 'indir'))
for kaynak, hedef in (('k-sitemap.xml', 'sitemap.xml'), ('k-robots.txt', 'robots.txt')):
    if os.path.exists(kaynak):
        shutil.copy(kaynak, os.path.join(OUT, hedef))
if os.path.exists('b-sitemap.xml'):                  # blog adresleri site haritasına
    yol = os.path.join(OUT, 'sitemap.xml')
    ek = ''.join(re.findall(r'  <url>.*?</url>\n', open('b-sitemap.xml', encoding='utf-8').read()))
    harita = open(yol, encoding='utf-8').read()
    assert '/blog/' not in harita and '</urlset>' in harita
    open(yol, 'w', encoding='utf-8').write(harita.replace('</urlset>', ek + '</urlset>'))
css = ''.join(open(a, encoding='utf-8').read() for a in VARLIK if os.path.exists(a) and a.endswith('.css'))
used = set(re.findall(r'/c/img/([\w.-]+)', ''.join(cikti.values()))) | set(re.findall(r'url\(["\']?(?:\.\./)?img/([\w.-]+)', css))
for f in sorted(used):
    shutil.copy(os.path.join('img', f), os.path.join(OUT, 'c', 'img', f))
# Adresler: src/lib/adresler.ts neyse o (ad geçişi, 28 Aralık 2026); yalnız bu betiğin yazdığı klasör ve dosyalar
URETILEN = [os.path.join(OUT, d) for d in ('c', 'ebeveyn', 'hakkimizda', 'guven', 'blog', 'cerez-politikasi', 'sablonlar', 'sozluk')]
subprocess.run(['node', '../web/adres.mjs', *URETILEN, *[os.path.join(OUT, f) for f in ('index.html', 'sitemap.xml', 'robots.txt')]], check=True)
print('ok', OUT, '·', len(cikti), 'sayfa ·', len(used), 'görsel')
