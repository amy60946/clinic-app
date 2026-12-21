# "Kurumlar için" sayfası TASLAĞI (22 Aralık 2026; ortak sozlesme/kurumsal.md): kurumlar.html.
# Yayında değil: disa_aktar.py bu dosyayı almaz, sayfa noindex, site haritasında yok. Yayın kararı kullanıcının.
# Metin kurum-metin.json. Üst/alt bilgi, simge ve stil yap_k.py'deki gibi c.html'den (yardımcılar yap_k.py'nin baş kısmından okunur).
# Sayfaya özgü stil satır içi (<style>): ortak k.css değişmez, dışa aktarılan sayfalar etkilenmez.
# İletişim yalnız e-posta bağlantısı (mailto); kişisel veri toplayan form yok.
# Kullanım: cd tools/cati-sayfa && python3 yap_c.py && python3 yap_kurum.py
#   Tek dosyalık önizleme (stiller ve simgeler gömülü): python3 yap_kurum.py --tek <çıktı.html>
import base64, json, os, re, sys
from urllib.parse import quote

os.chdir(os.path.dirname(os.path.abspath(__file__)))
SINIR = '# ======================================================================\n# 1) Hakkımızda'
_kaynak = open('yap_k.py', encoding='utf-8').read()
assert SINIR in _kaynak, 'yap_k.py yardımcı bölümünün sonu bulunamadı'
exec(compile(_kaynak.split(SINIR)[0], 'yap_k.py', 'exec'))   # bul, bas, son, e, svg, SIMGELER, ikon_img, yer, dis

M = json.load(open('kurum-metin.json', encoding='utf-8'))
SIMGELER['zarf'] = '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>'

STIL = '''<style>
.k-kurumlar .k-adim { list-style: none; margin: 18px 0 0; padding: 0; display: grid; gap: 12px; counter-reset: adim; }
.k-kurumlar .k-adim li { display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 12px; align-items: start; font-size: 16.5px; line-height: 1.55; color: var(--yazi-2); }
.k-kurumlar .k-adim li::before { counter-increment: adim; content: counter(adim); width: 30px; height: 30px; border-radius: 50%;
  display: grid; place-items: center; font-weight: 700; font-size: 14px; background: var(--ic-gri, #EFEFF0); color: var(--yazi, #171717); }
.k-kurumlar .k-adim b { color: var(--yazi, #171717); display: block; }
.k-kurumlar .k-iletisim { margin-top: 18px; padding: 22px; border-radius: 16px; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.06); border: 1px solid var(--cizgi, #EBEBEC); }
.k-kurumlar .k-iletisim p { margin: 0 0 14px; font-size: 16px; line-height: 1.55; color: var(--yazi-2); }
.k-kurumlar .k-dugme { display: inline-flex; align-items: center; gap: 12px; padding: 12px 20px; border-radius: 16px; background: #171717; color: #fff;
  font-weight: 700; text-decoration: none; text-align: left; }
.k-kurumlar .k-dugme small { display: block; }
.k-kurumlar h1 { text-wrap: balance; }
.k-kurumlar .k-degil { text-wrap: wrap; }
.k-kurumlar #degil { padding-block: clamp(24px, 3vw, 32px); }
.k-kurumlar #iletisim { padding-bottom: clamp(48px, 6vw, 72px); }
.k-kurumlar .k-dugme small { font-weight: 500; opacity: .8; }
.k-kurumlar .k-pilot { margin-top: 14px; font-size: 14.5px; color: var(--yazi-2); }
</style>'''


def maddeler(b):
    li = ''.join(f'<li><span class="k-tik">{svg(SIMGELER["tik"], 16)}</span><div><b>{e(t)}</b> {e(m)}</div></li>' for t, m in b['maddeler'])
    return f'<ul class="k-madde">{li}</ul>'


def bolum(b, ek=''):
    uyg = ''
    if b.get('ikon'):
        uyg = f'<p class="k-uyg">{ikon_img(b["ikon"], 22, "k-uyg-ikon")}<span>{e(b["uygulama"])}</span></p>'
    return (f'<section class="k-g" id="{b["id"]}" aria-labelledby="h-{b["id"]}">{uyg}<h2 id="h-{b["id"]}">{e(b["baslik"])}</h2>'
            f'{maddeler(b) if b.get("maddeler") else ""}{ek}</section>')


A, I = M['adimlar'], M['iletisim']
adimlar = ''.join(f'<li><div><b>{e(t)}</b>{e(m)}</div></li>' for t, m in A['liste'])
mailto = f'mailto:{I["eposta"]}?subject={quote(I["konu"])}'
nav = ''.join(f'<a href="#{b["id"]}">{e(b.get("kisa") or b["baslik"])}</a>'
              for b in (M['okul'], M['merkez'], M['isveren'], A, M['veri'], {'id': I['id'], 'kisa': I['baslik']}))
gad, ghref = M['guven_baglanti']

govde = f'''<main id="icerik">
<section class="k-acilis k-sol" aria-labelledby="h1">
  <div class="ic k-dar">
    <p class="k-etiket">{e(M["etiket"])}</p>
    <h1 id="h1">{e(M["h1"])}</h1>
    <p class="k-alt">{e(M["giris"])}</p>
    <nav class="k-bu" aria-label="{e(M["bu_sayfada"])}"><span>{e(M["bu_sayfada"])}</span>{nav}</nav>
  </div>
</section>

<div class="ic k-dar k-guven-govde">
  {bolum(M["okul"])}
  {bolum(M["merkez"])}
  {bolum(M["isveren"], f'<p class="k-pilot">{e(M["isveren"]["not"])}</p>')}
  {bolum(A, f'<ol class="k-adim">{adimlar}</ol>')}
  {bolum(M["veri"])}
  <section class="k-g" id="degil"><p class="k-degil">{e(M["degil"])}</p></section>
  <section class="k-g" id="{I["id"]}" aria-labelledby="h-{I["id"]}"><h2 id="h-{I["id"]}">{e(I["baslik"])}</h2>
    <div class="k-iletisim"><p>{e(I["metin"])}</p>
      <a class="k-dugme" href="{mailto}">{svg(SIMGELER["zarf"], 20)}<span>{e(I["dugme"])} <small>{e(I["eposta"])}</small></span></a>
    </div>
    <p class="k-son"><a href="{ghref}">{e(gad)}</a></p>
  </section>
</div>
</main>
'''

sayfa = bas('kurumlar', M, html_ek='')
sayfa = sayfa.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex, nofollow">', 1)
sayfa = sayfa.replace('</head>', STIL + '</head>', 1).replace('class="sayfa-c beyaz sayfa-k k-kurumlar"', 'class="sayfa-c beyaz sayfa-k k-kurumlar"')
cikti = sayfa + govde + son('kurumlar')
assert '<form' not in cikti, 'sayfada form olmamalı'
open('kurumlar.html', 'w', encoding='utf-8').write(cikti)
print('kurumlar.html yazıldı')

# Tek dosyalık önizleme: stiller satır içi, yerel görseller data: adresi, menu.js gömülü (Artifact önizlemesi için)
if len(sys.argv) == 3 and sys.argv[1] == '--tek':
    tek = cikti
    for href in re.findall(r'<link rel="stylesheet" href="([^"]+)">', tek):
        if not href.startswith('http') and os.path.exists(href):
            tek = tek.replace(f'<link rel="stylesheet" href="{href}">', '<style>' + open(href, encoding='utf-8').read() + '</style>')
    tek = tek.replace('<script src="menu.js"></script>', '<script>' + open('menu.js', encoding='utf-8').read() + '</script>')

    def gom(m):
        yol = m.group(2)
        if yol.startswith(('http', 'data:', '#', 'mailto:')) or not os.path.exists(yol):
            return m.group(0)
        tur = {'svg': 'image/svg+xml', 'png': 'image/png', 'webp': 'image/webp', 'ico': 'image/x-icon'}.get(yol.rsplit('.', 1)[-1])
        if not tur:
            return m.group(0)
        return f'{m.group(1)}"data:{tur};base64,{base64.b64encode(open(yol, "rb").read()).decode()}"'
    tek = re.sub(r'((?:src|href)=)"([^"]+)"', gom, tek)
    open(sys.argv[2], 'w', encoding='utf-8').write(tek)
    print('tek dosya:', sys.argv[2])
