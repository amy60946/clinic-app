# Kullanım: python3 denetle_cikti.py <site/moyo>
# disa_aktar.py çıktısını denetler (21 Aralık 2026, yapay zekâ görünürlüğü):
#   her sayfada tek ve tam (https://<site adresi>/...) canonical, og:url tek ve canonical ile aynı,
#   JSON-LD blokları geçerli JSON, site haritasındaki her adresin sayfası var, her canonical site haritasında.
import json, os, re, sys

KOK = sys.argv[1]
ADRES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/lib/adresler.ts')
SITE = 'https://' + re.search(r"site: '([^']+)'", open(ADRES, encoding='utf-8').read()).group(1)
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
        bekl = SITE + '/' + (os.path.dirname(rel).replace(os.sep, '/') + '/' if os.path.dirname(rel) else '')
        if f == 'index.html' and can[0] != bekl:
            hata.append(f'{rel}: canonical dosya yoluyla uyuşmuyor ({can[0]} ≠ {bekl})')
        if can[0] in sayfa:
            hata.append(f'{rel}: canonical {sayfa[can[0]]} ile aynı ({can[0]})')
        for i, b in enumerate(re.findall(r'"mainEntityOfPage"\s*:\s*"([^"]+)"', s)):
            if b != can[0]:
                hata.append(f'{rel}: mainEntityOfPage ({b}) canonical ile farklı')
        sayfa[can[0]] = rel

harita = os.path.join(KOK, 'sitemap.xml')
adresler = re.findall(r'<loc>([^<]+)</loc>', open(harita, encoding='utf-8').read()) if os.path.exists(harita) else []
if not adresler:
    hata.append('sitemap.xml yok ya da boş')
if len(set(adresler)) != len(adresler):
    hata.append('site haritasında tekrarlanan adres var')
for a in adresler:
    if a not in sayfa and not a.endswith('/oyun/'):   # /oyun/ parent-app site/oyun'da, site/moyo dışında
        hata.append(f'site haritasında sayfası olmayan adres: {a}')
for c, rel in sayfa.items():
    if adresler and c not in adresler:
        hata.append(f'{rel}: canonical site haritasında yok: {c}')

print(f'{len(sayfa)} sayfa, site haritasında {len(adresler)} adres')
for h in hata:
    print('HATA', h)
sys.exit(1 if hata else 0)
