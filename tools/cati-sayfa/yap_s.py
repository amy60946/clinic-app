# Şablonlar (/sablonlar/) ve terimler sözlüğü (/sozluk/) (24 Aralık 2026, Marketing "bulunabilirlik" paketi).
# Metinler b-metin.json 'sablonlar' ve 'sozluk'; üst/alt bilgi, biçim ve denetimler yap_b.py'den.
# Kullanım: cd tools/cati-sayfa && python3 yap_c.py && python3 yap_s.py   (yap_b.py'yi de çalıştırır)
import json, os

from yap_b import B, KOK, YAZILAR, bas, denetle, e, kirinti, ld_yaz, sablon_img, son

A, Z = B['sablonlar'], B['sozluk']
SLUG = {y['slug'] for y in YAZILAR}
KURUM = {'@id': f'{KOK}/#kurum'}
for ad, x in (('sablonlar', A), ('sozluk', Z)):
    denetle(json.dumps(x, ensure_ascii=False), ad)


def acilis(x):
    return f'''<section class="k-acilis k-sol b-liste-bas"><div class="ic">
    <p class="k-etiket">{e(x["etiket"])}</p>
    <h1>{e(x["h1"])}</h1>
    <p class="k-alt">{e(x["giris"])}</p>
  </div></section>'''


# ---------- şablonlar ----------
def sablon(ad, metin, slug, dosya):
    assert slug in SLUG and os.path.isfile(f'indir/{dosya}.pdf'), (slug, dosya)
    return (f'<article class="b-sablon" id="{dosya}"><div class="b-sablon-on">{sablon_img(dosya, ad, True)}</div><h3>{e(ad)}</h3><p>{e(metin)}</p>'
            f'<div class="b-sablon-bag"><a href="indir/{dosya}.pdf" download aria-label="{e(ad)}: PDF indir">PDF indir</a><a href="blog-{slug}.html" aria-label="{e(ad)}: nasıl kullanılır?">Nasıl kullanılır?</a></div></article>')


hepsi = [s for _, _, l in A['gruplar'] for s in l]
assert {f'{s[3]}.pdf' for s in hepsi} == {f for f in os.listdir('indir') if f.endswith('.pdf')}, 'şablon listesi ile indir/ klasörü farklı'
assert f'{len(hepsi)} şablon' in A['aciklama'] and f'{len(hepsi)} ücretsiz' in A['og_aciklama'], 'şablon sayısı metinde eski'
kan = f'{KOK}/sablonlar/'
ld = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': A['og_baslik'], 'description': A['aciklama'], 'url': kan, 'inLanguage': 'tr-TR', 'publisher': KURUM,
      'mainEntity': {'@type': 'ItemList', 'numberOfItems': len(hepsi), 'itemListElement': [
          {'@type': 'ListItem', 'position': i, 'item': {'@type': 'DigitalDocument', 'name': ad, 'description': m, 'url': f'{KOK}/c/indir/{d}.pdf', 'encodingFormat': 'application/pdf',
                                                        'inLanguage': 'tr-TR', 'isAccessibleForFree': True, 'thumbnailUrl': f'{KOK}/c/img/s-{d}.webp'}}
          for i, (ad, m, _, d) in enumerate(hepsi, 1)]}}
bolumler = ''.join(f'<section class="b-bolum" id="{k}"><h2>{e(b)}</h2><div class="b-kartlar">' + ''.join(sablon(*s) for s in l)
                   + (f'<article class="b-sablon" id="rutin-kartlari"><div class="b-sablon-on"><img class="b-sablon-img" src="img/rutin-kartlari-onizleme.webp" alt="{e(A["kart_bas"])}: okul sabahı için beş resimli adım" width="480" height="685" loading="lazy"></div>'
                      f'<h3>{e(A["kart_bas"])}</h3><p>{e(A["kart"])}</p><div class="b-sablon-bag"><a href="/rutin-kartlari/">Düzenle ve yazdır</a></div></article>' if k == 'ev' else '')
                   + '</div></section>' for b, k, l in A['gruplar'])
open('sablonlar.html', 'w', encoding='utf-8').write(
    bas('b-liste-sayfa', A['title'], A['aciklama'], kan, A['og_baslik'], A['og_aciklama'], ek=ld_yaz(ld) + ld_yaz(kirinti([(A['etiket'], kan)]))) + f'''<main id="icerik">
  {acilis(A)}
  <div class="b-bant"><div class="ic">{bolumler}</div></div>
  <section class="ic b-olcu b-govde" style="padding-top:clamp(36px,5vw,56px)" aria-labelledby="secim"><h2 id="secim">{e(A["secim_bas"])}</h2>
    <div class="b-tablo" tabindex="0" role="region" aria-label="Tablo"><table><thead><tr><th scope="col">Evde ne oluyor?</th><th scope="col">Başlangıç için</th></tr></thead><tbody>{"".join(f'<tr><th scope="row">{e(a)}</th><td>{e(b)}</td></tr>' for a, b in A["secim"])}</tbody></table></div>
    <p>{e(A["secim_not"])}</p>
    <p class="b-not">{e(B["sayfa"]["kapanis"])}</p>
  </section>
</main>
'''.replace('e-posta', 'e-&#8288;posta') + son())

# ---------- sözlük ----------
T = Z['terimler']
assert len({t[0] for t in T}) == len(T) and f'{len(T)} terim' in Z['aciklama'] and f'{len(T)} terim' in Z['og_aciklama'], 'terim sayısı ya da kimlikler tutmuyor'
assert all(t[4] in SLUG for t in T), [t[4] for t in T if t[4] not in SLUG]
BASLIK = {y['slug']: y['baslik'] for y in YAZILAR}
kan = f'{KOK}/sozluk/'
ld = {'@context': 'https://schema.org', '@type': 'DefinedTermSet', '@id': f'{kan}#set', 'name': Z['og_baslik'], 'description': Z['aciklama'], 'url': kan, 'inLanguage': 'tr-TR', 'publisher': KURUM,
      'hasDefinedTerm': [{'@type': 'DefinedTerm', '@id': f'{kan}#{k}', 'name': ad, 'description': tanim, 'url': f'{kan}#{k}', 'inDefinedTermSet': f'{kan}#set'} for k, ad, tanim, _, _ in T]}
open('sozluk.html', 'w', encoding='utf-8').write(
    bas('b-yazi', Z['title'], Z['aciklama'], kan, Z['og_baslik'], Z['og_aciklama'], ek=ld_yaz(ld) + ld_yaz(kirinti([(Z['etiket'], kan)]))) + f'''<main id="icerik">
  {acilis(Z)}
  <div class="ic b-olcu b-govde">
    <h2>Terimler</h2>
    <nav class="b-harfler" aria-label="Terimler">{"".join(f'<a href="#{k}">{e(ad)}</a>' for k, ad, _, _, _ in T)}</nav>
    <dl>{"".join(f'<div class="b-terim" id="{k}"><dt>{e(ad)}</dt><dd>{e(tanim)}</dd><dd class="b-ornek">Örnek: {e(o)}</dd><dd><a href="blog-{s}.html">{e(BASLIK[s])}</a></dd></div>' for k, ad, tanim, o, s in T)}</dl>
    <p class="b-not">{e(B["sayfa"]["bilgi"])} {e(B["sayfa"]["kapanis"])}</p>
  </div>
</main>
'''.replace('e-posta', 'e-&#8288;posta') + son())
print(f'ok · sablonlar.html · {len(hepsi)} şablon · sozluk.html · {len(T)} terim')
