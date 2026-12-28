# Blog (10 Aralık 2026, kullanıcı isteği): blog.html (yazı listesi, kategori süzgeci) ve blog-<slug>.html (yazılar).
# Metinler b-metin.json, kaynaklar k-metin.json 'kaynaklar' (Hakkımızda ile aynı künyeler), stil k.css + blog.css.
# Üst bilgi, alt bilgi, sekme simgesi ve stil katmanları c.html'den alınır (yap_k.py ile aynı yol; yap_k.py içe aktarılmaz,
# çünkü içe aktarınca kendi sayfalarını yazar). Çatı sayfa değişince yalnız `python3 yap_b.py` yeniden çalıştırılır.
# Canlıya alma: henüz yok (disa_aktar.py bu sayfaları taşımaz); yollar /blog/ ve /blog/<slug>/ olarak düşünüldü.
# Kullanım: cd tools/cati-sayfa && python3 yap_c.py && python3 yap_b.py
import html, json, math, os, re
from email.utils import format_datetime
from datetime import datetime, timedelta, timezone

os.chdir(os.path.dirname(os.path.abspath(__file__)))
B = json.load(open('b-metin.json', encoding='utf-8'))
KAYNAK = dict(json.load(open('k-metin.json', encoding='utf-8'))['kaynaklar'])
KAYNAK.update(B.get('kaynaklar', {}))   # yalnız blogda anılan kaynaklar b-metin.json'da (k-metin.json'dakiler Hakkımızda'da anılmak zorunda)
C = open('c.html', encoding='utf-8').read()
S = B['sayfa']
KAT = B['kategoriler']
YAZILAR = B['yazilar']
KOK = 'https://moyoapp.com.tr'
TARIH = '2026-12-10'
GUN_BASI = 'T00:00:00+03:00'   # arama verisinde tarih saat dilimiyle yazılır (Google Rich Results uyarısı)


# ---------- c.html'den alınanlar (yap_k.py ile aynı) ----------
def bul(desen, s=C, bayrak=re.S):
    m = re.search(desen, s, bayrak)
    if not m:
        raise SystemExit(f'c.html içinde bulunamadı: {desen}')
    return m


def sadelestir(parca):
    parca = re.sub(r'<(\w+)\b[^>]*\bclass="[^"]*\b(?:alt-secici|nk-secici)\b[^"]*"[^>]*>.*?</\1>', '', parca, flags=re.S)
    parca = re.sub(r'<(\w+)\b[^>]*\bdata-var="[^"]*"[^>]*\bhidden\b[^>]*>.*?</\1>', '', parca, flags=re.S)
    return re.sub(r'\sdata-var="[^"]*"', '', parca)


def capa(parca):
    parca = parca.replace('<a class="logo" href="#"', '<a class="logo" href="c.html"')
    return re.sub(r'href="#([^"]+)"', r'href="c.html#\1"', parca)


UST = capa(sadelestir(bul(r'<header class="ust">.*?</header>').group(0)))
ALT = capa(sadelestir(bul(r'<footer class="altb">.*?</footer>').group(0)))
SIMGE = bul(r'<link rel="icon"[^>]*>').group(0)
STILLER = re.findall(r'<link rel="stylesheet" href="([^"]+)">', C)
assert 'menu.js' in C, 'c.html menu.js kullanmıyor'


def e(s):
    return html.escape(s, quote=True)


def bas(sinif, title, aciklama, kanonik, og_baslik, og_aciklama, og_tur='website', ek=''):
    css = ''.join(f'<link rel="stylesheet" href="{x}">' for x in STILLER + ['k.css', 'blog.css'])
    assert len(aciklama) <= 155, f'açıklama uzun ({len(aciklama)}): {aciklama}'
    return f'''<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(aciklama)}">
<link rel="canonical" href="{kanonik}">
<meta property="og:type" content="{og_tur}"><meta property="og:locale" content="tr_TR"><meta property="og:site_name" content="Leikki"><meta property="og:url" content="{kanonik}">
<meta property="og:title" content="{e(og_baslik)}"><meta property="og:description" content="{e(og_aciklama)}">
{SIMGE}{css}
{ek}</head><body class="sayfa-c beyaz sayfa-k sayfa-b {sinif}">
<a class="k-atla" href="#icerik">İçeriğe geç</a>
{UST}
'''


def son(liste=False):
    alt = ALT.replace('href="blog.html"', 'href="blog.html" aria-current="page"') if liste else ALT
    return f'{alt}\n<script src="menu.js"></script>\n</body></html>\n'


# ---------- atıflar (yap_k.py ile aynı biçim) ----------
def atiflar(govde, sira):
    def no(k):
        if k not in KAYNAK:
            raise SystemExit(f'bilinmeyen kaynak: {k}')
        if k not in sira:
            sira.append(k)
        return sira.index(k) + 1

    def degis(m):
        nolar = [no(k.strip()) for k in m.group(1).split(',')]
        icerik = ', '.join(f'<a href="#kaynak-{n}" aria-label="Kaynak {n}">{n}</a>' for n in nolar)
        return f'&nbsp;<span class="atif">[{icerik}]</span>'

    govde = re.sub(r'\{\{([a-z0-9-]+|/[a-z0-9/#-]+)\|([^{}]+)\}\}', ic_bag, govde)
    return re.sub(r'\s*\[\[([^\]]+)\]\]', degis, govde)


def ic_bag(m):   # {{slug|metin}}: blog içi bağlantı (22 Aralık 2026)
    if m.group(1).startswith('/'):   # blog dışı sayfa, ör. /rutin-kartlari/#okuldan-sonra
        return f'<a href="{m.group(1)}">{m.group(2)}</a>'
    assert m.group(1) in {y['slug'] for y in YAZILAR}, f'bilinmeyen yazı: {m.group(1)}'
    return f'<a href="blog-{m.group(1)}.html">{m.group(2)}</a>'


def kaynak_adresi(k):   # makale: doi; kurum sayfası (Apple, Google, MEB): url (24 Aralık 2026)
    return f'https://doi.org/{k["doi"]}' if k.get('doi') else k['url']


def kunye(k):
    s = re.sub(r'\*([^*]+)\*', r'<i>\1</i>', k['kunye'])
    adres = kaynak_adresi(k)
    s += f' <a href="{e(adres)}" target="_blank" rel="noopener">{e(adres)}</a>'
    if k.get('pmid'):
        s += f' · <a href="https://pubmed.ncbi.nlm.nih.gov/{k["pmid"]}/" target="_blank" rel="noopener">PubMed {k["pmid"]}</a>'
    return s


def kaynak_blogu(sira):
    liste = ''.join(f'<li id="kaynak-{i}">{kunye(KAYNAK[k])}</li>' for i, k in enumerate(sira, 1))
    return (f'<details class="k-kaynak-ac" id="kaynak-ac">\n      <summary><span>{e(S["kaynak_baslik"])} ({len(sira)})</span></summary>\n'
            f'      <p class="k-kaynak-not">{e(S["kaynak_metin"])}</p>\n      <ol class="k-kaynaklar">{liste}</ol>\n    </details>')


ATIF_JS = ('<script>/* atıf numarasına basınca kapalı kaynak listesi açılır */(function () {\n'
           "  var d = document.getElementById('kaynak-ac');\n"
           "  function ac() { if (d && /^#kaynak-\\d+$/.test(location.hash)) d.open = true; }\n"
           "  document.addEventListener('click', function (ev) { if (d && ev.target.closest && ev.target.closest('a[href^=\"#kaynak-\"]')) d.open = true; });\n"
           "  addEventListener('hashchange', ac); ac();\n"
           '})();</script>\n')

# Bir yazıda kullanılmaması gereken sözcükler (ortak hukuk/45, ekonomi.md §0). Yalnız gövde ve özetlerde aranır.
YASAK = [r'\btedavi', r'iyileştir', r'kanıtlanmış', r'\bgaranti', r'\bcoin', r'\bjeton', r'\bboncuk', r'\btanı\b(?! koymaz| ya da puan değil)',
         r'\bdanışan', r'\bDEHB\b', r'\botizm', r'\ben iyi\b', r'\bmüdahale']


def denetle(metin, yer):
    for d in YASAK:
        if re.search(d, metin, re.I):
            raise SystemExit(f'{yer}: yasak ifade ({d})')


# ---------- yazı gövdesi ----------
def sure(y):
    metin = ' '.join(p.get('p', '') + p.get('h2', '') + ' '.join(p.get('liste', []))
                     + ' '.join(' '.join(x) for x in p.get('tablo', {}).get('satir', [])) for p in y['govde']) + y.get('moyo', '')
    return max(2, math.ceil(len(metin.split()) / 180))


def sablon_img(dosya, ad, tembel=False):   # PDF'in ilk sayfasının küçük resmi (uret_og.py üretir)
    g, y_ = SABLON_BOYUT[dosya]
    return f'<img class="b-sablon-img" src="img/s-{dosya}.webp" alt="{e(ad)}: yazdırılabilir A4 sayfanın görünümü" width="{g}" height="{y_}"{" loading=lazy" if tembel else ""}>'


def govde_html(y, sira):
    parca = []
    for b in y['govde']:
        if 'p' in b:
            parca.append(f'<p>{atiflar(e(b["p"]), sira)}</p>')
        elif 'h2' in b:
            parca.append(f'<h2>{e(b["h2"])}</h2>')
        elif 'liste' in b:
            parca.append('<ul>' + ''.join(f'<li>{atiflar(e(x), sira)}</li>' for x in b['liste']) + '</ul>')
        elif 'tablo' in b:
            t = b['tablo']
            parca.append('<div class="b-tablo" tabindex="0" role="region" aria-label="Tablo"><table><thead><tr>' + ''.join(f'<th scope="col">{e(x)}</th>' for x in t['bas'])
                         + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<{"th scope=" + chr(34) + "row" + chr(34) if i == 0 else "td"}>{atiflar(e(x), sira)}</{"th" if i == 0 else "td"}>' for i, x in enumerate(st)) + '</tr>' for st in t['satir'])
                         + '</tbody></table></div>')
        elif 'indir' in b:
            d = b['indir']
            if not re.fullmatch(r'[a-z0-9-]+\.pdf', d['dosya']) or not os.path.isfile(os.path.join('indir', d['dosya'])):
                raise SystemExit(f'{y["slug"]}: indir/{d["dosya"]} geçersiz ad ya da dosya yok')
            parca.append(f'<div class="b-indir-kutu">{sablon_img(d["dosya"][:-4], d["ad"])}<p class="b-indir"><a href="indir/{e(d["dosya"])}" download>{e(d["ad"])} (PDF)</a><span>{e(d["not"])}</span></p></div>')
        elif 'sayfa' in b:   # sitedeki başka bir sayfaya düğme, ör. /rutin-kartlari/
            d = b['sayfa']
            assert re.fullmatch(r'/[a-z0-9/#-]+', d['yol']), d['yol']
            parca.append(f'<p class="b-indir"><a href="{d["yol"]}">{e(d["ad"])}</a><span>{e(d["not"])}</span></p>')
        else:
            raise SystemExit(f'{y["slug"]}: bilinmeyen blok {b}')
    return '\n      '.join(parca)


AYLAR = 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split()


def gun(t):
    a, b, c = t.split('-')
    return f'<time datetime="{t}">{int(c)} {AYLAR[int(b) - 1]} {a}</time>'


def tarih_satiri(y):   # görünen tarih, yapılandırılmış verideki tarihle aynı (24 Aralık 2026)
    t, g = y.get('tarih', TARIH), y.get('guncelleme')
    return f'<span>{gun(t)}</span>' + (f'<span aria-hidden="true">·</span><span>Güncelleme: {gun(g)}</span>' if g and g != t else '')


def ld_yaz(x):
    return f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False).replace('<', chr(92) + 'u003c')}</script>\n'


def kirinti(adimlar):   # arama sonucunda gezinti yolu; sayfadaki b-iz ile aynı sıra
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': ad, 'item': adres} for i, (ad, adres) in enumerate([('Leikki', f'{KOK}/')] + adimlar, 1)]}


SABLON_BOYUT = json.load(open('og/sablon-boyut.json'))
RSS = '<link rel="alternate" type="application/rss+xml" title="Leikki Blog" href="/blog/feed.xml">\n'


def meta(y):
    return f'<span>{e(KAT[y["kategori"]])}</span><span aria-hidden="true">·</span><span>{sure(y)} {e(S["dk"])}</span>'


def kart(y, h='h2'):
    return (f'<a class="b-kart" href="blog-{y["slug"]}.html" data-kat="{y["kategori"]}">'
            f'<span class="b-kat">{e(KAT[y["kategori"]])}</span>'
            f'<{h}>{e(y["baslik"])}</{h}><p>{e(y["ozet"])}</p>'
            f'<span class="b-meta">{sure(y)} {e(S["dk"])}<span class="b-ok" aria-hidden="true">→</span></span></a>')


# ======================================================================
# 1) Yazılar
# ======================================================================
slugs = [y['slug'] for y in YAZILAR]
assert len(slugs) == len(set(slugs)), 'aynı slug iki kez'
for y in YAZILAR:
    assert y['kategori'] in KAT, y['slug']
    denetle(json.dumps(y, ensure_ascii=False), y['slug'])
    sira = []
    govde = govde_html(y, sira)
    kanonik = f'{KOK}/blog/{y["slug"]}/'
    ld = {'@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': y['baslik'], 'description': y['ozet'],
          'inLanguage': 'tr-TR', 'datePublished': y.get('tarih', TARIH) + GUN_BASI, 'mainEntityOfPage': kanonik,
          'author': {'@type': 'Organization', '@id': f'{KOK}/#kurum', 'name': 'Leikki', 'url': f'{KOK}/hakkimizda/'},
          'publisher': {'@type': 'Organization', '@id': f'{KOK}/#kurum', 'name': 'Leikki', 'url': f'{KOK}/'}}
    ld['dateModified'] = (y.get('guncelleme') or y.get('tarih', TARIH)) + GUN_BASI
    ld['image'] = [f'{KOK}/c/og/blog-{y["slug"]}.jpg'] + [f'{KOK}/c/img/s-{b["indir"]["dosya"][:-4]}.webp' for b in y['govde'] if 'indir' in b]
    if sira:
        ld['citation'] = [kaynak_adresi(KAYNAK[k]) for k in sira]
    ek = ld_yaz(ld) + ld_yaz(kirinti([('Blog', f'{KOK}/blog/'), (y['baslik'], kanonik)])) + RSS
    # aynı kategoriden ötekiler, sonra öteki kategorilerden biri: üç kart
    ayni = [x for x in YAZILAR if x['kategori'] == y['kategori'] and x is not y]
    baska = [x for x in YAZILAR if x['kategori'] != y['kategori']]
    _ilgili = y.get('ilgili', [])
    _bilinen = {x['slug'] for x in YAZILAR}
    if any(s_ not in _bilinen or s_ == y['slug'] for s_ in _ilgili) or len(set(_ilgili)) != len(_ilgili):
        raise SystemExit(f'{y["slug"]}: ilgili listesinde bilinmeyen, tekrarlanan ya da kendisini gösteren yazı: {_ilgili}')
    ilgili = [x for s_ in _ilgili for x in YAZILAR if x['slug'] == s_]   # yazıya özel öneriler önce
    ayni, baska = [x for x in ayni if x not in ilgili], [x for x in baska if x not in ilgili]
    diger = (ilgili + ayni + baska[YAZILAR.index(y) % len(baska):] + baska)[:3]
    kaynak = f'\n    <div class="b-kaynak">{kaynak_blogu(sira)}</div>' if sira else ''
    moyo = (f'<aside class="b-moyo" aria-label="Leikki\'de"><p class="b-moyo-bas">Leikki\'de</p><p>{e(y["moyo"])}</p></aside>'
            if y.get('moyo') else '')   # Aile hayatı yazıları ürünle bağlanmaz (kullanıcı 11 Aralık 2026)
    sayfa = bas('b-yazi', f'{y["arama"]} | Leikki' if y.get('arama') else f'{y["baslik"]} | Leikki Blog', y['ozet'], kanonik, y['baslik'], y['ozet'], 'article', ek) + f'''<main id="icerik">
  <article>
  <header class="k-acilis k-sol b-yazi-bas"><div class="ic b-olcu">
    <nav class="b-iz" aria-label="Konum"><a href="blog.html">Blog</a><span aria-hidden="true">›</span><a href="blog.html#{y["kategori"]}">{e(KAT[y["kategori"]])}</a></nav>
    <h1>{e(y["baslik"])}</h1>
    <p class="k-alt">{e(y["ozet"])}</p>
    <p class="b-meta-satir">{meta(y)}<span aria-hidden="true">·</span>{tarih_satiri(y)}</p>
  </div></header>
  <div class="ic b-olcu b-govde">
      {govde}
    {moyo}{kaynak}
    <p class="b-not">{e(S["bilgi"])} {e(S["kapanis"])}</p>
  </div>
  </article>
  <section class="b-diger" aria-labelledby="b-diger-bas"><div class="ic">
    <div class="b-diger-ust"><h2 id="b-diger-bas">{e(S["diger"])}</h2><a class="b-hepsi" href="blog.html">{e(S["geri"])} <span aria-hidden="true">→</span></a></div>
    <div class="b-kartlar">{"".join(kart(x, "h3") for x in diger)}</div>
  </div></section>
</main>
''' + (ATIF_JS if sira else '') + son()
    sayfa = sayfa.replace('e-posta', 'e-&#8288;posta')
    open(f'blog-{y["slug"]}.html', 'w', encoding='utf-8').write(sayfa)


# ======================================================================
# 2) Liste sayfası
# ======================================================================
denetle(json.dumps(S, ensure_ascii=False), 'sayfa')
cipler = [('hepsi', S['hepsi'], len(YAZILAR))] + [(k, v, sum(1 for y in YAZILAR if y['kategori'] == k)) for k, v in KAT.items()]
cip_html = ''.join(f'<button type="button" class="b-cip" data-kat="{k}" aria-pressed="{"true" if k == "hepsi" else "false"}">{e(ad)} <span class="b-sayi">{n}</span></button>'
                   for k, ad, n in cipler)
SUZGEC_JS = '''<script>/* kategori süzgeci: #ebeveyn, #uzman, #oyun; betik yoksa bütün yazılar görünür */(function () {
  var cipler = [].slice.call(document.querySelectorAll('.b-cip'));
  var kartlar = [].slice.call(document.querySelectorAll('.b-liste .b-kart'));
  var bos = document.getElementById('b-bos');
  function sec(k, adres) {
    if (!cipler.some(function (c) { return c.dataset.kat === k; })) k = 'hepsi';
    cipler.forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.kat === k ? 'true' : 'false'); });
    var n = 0;
    kartlar.forEach(function (a) { var g = k === 'hepsi' || a.dataset.kat === k; a.hidden = !g; if (g) n++; });
    if (bos) bos.hidden = n > 0;
    if (adres) history.replaceState(null, '', k === 'hepsi' ? location.pathname : '#' + k);
  }
  cipler.forEach(function (c) { c.addEventListener('click', function () { sec(c.dataset.kat, true); }); });
  function hash() { sec(location.hash.slice(1) || 'hepsi', false); }
  addEventListener('hashchange', hash); hash();
})();</script>
'''
ld = {'@context': 'https://schema.org', '@type': 'Blog', 'name': S['og_baslik'], 'description': S['aciklama'], 'url': S['kanonik'],
      'inLanguage': 'tr-TR', 'publisher': {'@type': 'Organization', 'name': 'Leikki', 'url': KOK},
      'blogPost': [{'@type': 'BlogPosting', 'headline': y['baslik'], 'url': f'{KOK}/blog/{y["slug"]}/'} for y in YAZILAR]}
ek = ld_yaz(ld) + ld_yaz(kirinti([('Blog', S['kanonik'])])) + RSS
liste = bas('b-liste-sayfa', S['title'], S['aciklama'], S['kanonik'], S['og_baslik'], S['og_aciklama'], ek=ek) + f'''<main id="icerik">
  <section class="k-acilis k-sol b-liste-bas"><div class="ic">
    <p class="k-etiket">{e(S["etiket"])}</p>
    <h1>{e(S["h1"])}</h1>
    <p class="k-alt">{e(S["giris"])}</p>
  </div></section>
  <section class="b-bant" aria-label="Yazılar"><div class="ic">
    <div class="b-cipler" role="group" aria-label="Kategori">{cip_html}</div>
    <div class="b-kartlar b-liste">{"".join(kart(y) for y in YAZILAR)}</div>
    <p class="b-bos" id="b-bos" hidden>Bu kategoride henüz yazı yok.</p>
    <p class="b-not">{e(S["bilgi"])} {e(S["kapanis"])}</p>
  </div></section>
</main>
''' + SUZGEC_JS + son(liste=True)
open('blog.html', 'w', encoding='utf-8').write(liste)

# ---------- yalnız blog için site haritası parçası (dışa aktarırken canlı sitemap.xml'e eklenir) ----------
open('b-sitemap.xml', 'w', encoding='utf-8').write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(f'  <url><loc>{u}</loc><lastmod>{t}</lastmod></url>\n'
              for u, t in [(S['kanonik'], max(y.get('guncelleme') or y.get('tarih', TARIH) for y in YAZILAR))]
              + [(f'{KOK}/blog/{y["slug"]}/', y.get('guncelleme') or y.get('tarih', TARIH)) for y in YAZILAR])
    + '</urlset>\n')


# ---------- RSS: en yeni 20 yazı (dışa aktarırken /blog/feed.xml) ----------
def rss_tarih(t):
    return format_datetime(datetime.strptime(t, '%Y-%m-%d').replace(hour=9, tzinfo=timezone(timedelta(hours=3))))


_yeni = sorted(YAZILAR, key=lambda y: y.get('tarih', TARIH), reverse=True)[:20]
open('b-feed.xml', 'w', encoding='utf-8').write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n'
    f'<title>{e(S["og_baslik"])}</title><link>{S["kanonik"]}</link><description>{e(S["aciklama"])}</description><language>tr</language>\n'
    f'<atom:link href="{KOK}/blog/feed.xml" rel="self" type="application/rss+xml"/>\n'
    + ''.join(f'<item><title>{e(y["baslik"])}</title><link>{KOK}/blog/{y["slug"]}/</link><guid>{KOK}/blog/{y["slug"]}/</guid>'
              f'<pubDate>{rss_tarih(y.get("tarih", TARIH))}</pubDate><category>{e(KAT[y["kategori"]])}</category><description>{e(y["ozet"])}</description></item>\n' for y in _yeni)
    + '</channel></rss>\n')
print(f'ok · blog.html · {len(YAZILAR)} yazı · b-sitemap.xml')
