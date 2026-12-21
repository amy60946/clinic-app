# Kullanım: python3 denetle_cikti.py <site/moyo>
# disa_aktar.py çıktısını denetler (21 Aralık 2026, yapay zekâ görünürlüğü):
#   her sayfada tek ve tam (https://moyoapp.com.tr/...) canonical, og:url tek ve canonical ile aynı,
#   JSON-LD blokları geçerli JSON, site haritasındaki her adresin sayfası var, her canonical site haritasında.
import json, os, re, sys

KOK = sys.argv[1]
SITE = 'https://moyoapp.com.tr'
hata = []
sayfa = {}
for d, _, ds in os.walk(KOK):
    for f in ds:
        if not f.endswith('.html'):
            continue
        yol = os.path.join(d, f)
        s = open(yol, encoding='utf-8').read()
        if re.search(r'<meta[^>]+name="robots"[^>]+noindex', s):
            continue                     # dizine girmeyen sayfa (ör. 404) denetlenmez
        rel = os.path.relpath(yol, KOK)
        can = re.findall(r'<link[^>]+rel="canonical"[^>]+href="([^"]+)"', s)
        if len(can) != 1:
            hata.append(f'{rel}: canonical sayısı {len(can)}')
            continue
        if not can[0].startswith(SITE + '/'):
            hata.append(f'{rel}: canonical tam adres değil: {can[0]}')
        og = re.findall(r'<meta[^>]+property="og:url"[^>]+content="([^"]+)"', s)
        if len(og) != 1:
            hata.append(f'{rel}: {len(og)} og:url (tam bir tane olmalı)')
        elif og[0] != can[0]:
            hata.append(f'{rel}: og:url ({og[0]}) canonical ile farklı')
        for i, b in enumerate(re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)):
            try:
                json.loads(b)
            except ValueError as e:
                hata.append(f'{rel}: JSON-LD {i + 1} geçersiz: {e}')
        sayfa[can[0]] = rel

harita = os.path.join(KOK, 'sitemap.xml')
adresler = re.findall(r'<loc>([^<]+)</loc>', open(harita, encoding='utf-8').read()) if os.path.exists(harita) else []
if not adresler:
    hata.append('sitemap.xml yok ya da boş')
for a in adresler:
    if a not in sayfa:
        hata.append(f'site haritasında sayfası olmayan adres: {a}')
for c, rel in sayfa.items():
    if adresler and c not in adresler:
        hata.append(f'{rel}: canonical site haritasında yok: {c}')

print(f'{len(sayfa)} sayfa, site haritasında {len(adresler)} adres')
for h in hata:
    print('HATA', h)
sys.exit(1 if hata else 0)
