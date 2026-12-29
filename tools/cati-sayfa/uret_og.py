# Paylaşım görselleri (og/<sayfa>.jpg, 1200×630) ve şablon küçük resimleri (img/s-<dosya>.webp, 480 px) (24 Aralık 2026).
# Yazı eklenince ya da başlık değişince bir kez çalıştırılır; çıktılar depoda durur, disa_aktar.py yalnız kopyalar.
# Gerekenler: macOS (sips), Google Chrome ve Pillow. Kullanım: cd tools/cati-sayfa && python3 yap_c.py && python3 uret_og.py (yalnız uzman sitesi: `python3 uret_og.py uzman`)
import html, io, json, os, re, subprocess, sys, tempfile
from PIL import Image

os.chdir(os.path.dirname(os.path.abspath(__file__)))
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
B = json.load(open('b-metin.json', encoding='utf-8'))
LOGO = re.search(r'<svg class="logo-svg".*?</svg>', open('c.html', encoding='utf-8').read(), re.S).group(0)
e = html.escape
ALAN = re.search(r"site: '([^']+)'", open('../../src/lib/adresler.ts', encoding='utf-8').read()).group(1)
KART = [('c', '', 'Çocuğunuzun davranış, beceri ve alışkanlık gelişimine destek'),
        ('ebeveyn', 'Leikki Ebeveyn', 'Rutini kurun, zor anları kaydedin, ilerlemeyi görün'),
        ('hakkimizda', 'Hakkımızda', 'Leikki nasıl çalışır, neye dayanır?'),
        ('guven', 'Güvenlik ve gizlilik', 'Çocuğunuzun verisi nasıl korunur?'),
        ('cerez', 'Yasal', 'Çerez Politikası'),
        ('blog', B['sayfa']['etiket'], B['sayfa']['h1']),
        ('sablonlar', 'Ücretsiz PDF şablonlar', B['sablonlar']['h1']),
        ('rutin-kartlari', B['sablonlar']['kart_bas'], 'Rutini evde resimlerle gösterin'),   # sayfa parent-app site/moyo/rutin-kartlari'nda
        ('sozluk', 'Terimler sözlüğü', B['sozluk']['h1'])]
KART += [(f'blog-{y["slug"]}', B['kategoriler'][y['kategori']], y['baslik']) for y in B['yazilar']]
# Leikki Uzman sitesi: site/assets/og/<sayfa>.jpg, kendi yazısı ve adresiyle
UZMAN = [('index', '', 'Seanslar arasında evde olanı görün'),
         ('fiyat', 'Fiyatlar', '3 aileye kadar ücretsiz'),
         ('guvenlik', 'Gizlilik ve güvenlik', 'Kim neyi görür, veri nasıl korunur?'),
         ('ev-programi', 'Ev programı takibi', 'Seanslar arasında evde ne yapıldığını görün'),
         ('ozel-egitim', 'Özel eğitimde evde takip', 'Kurumda çalışılan beceri evde de sürsün')]
UZMAN_LOGO = re.search(r'<svg.*</svg>', open('../../site/assets/logo/leikki-uzman-siyah.svg', encoding='utf-8').read(), re.S).group(0)
F = os.path.abspath('m/fonts')
CSS = ''.join(f'@font-face{{font-family:J;font-weight:200 800;src:url("file://{F}/{d}") format("woff2");unicode-range:{u}}}' for d, u in (
    ('plus-jakarta-sans-latin-ext.woff2', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C0'),
    ('plus-jakarta-sans-latin.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F'))) + '''
*{box-sizing:border-box;margin:0}body{font-family:J;color:#171717;width:1200px}
.o{width:1200px;height:630px;background:#F7F7F8;padding:64px 72px;display:flex;flex-direction:column;overflow:hidden}
.o svg{height:46px;width:auto;align-self:flex-start}.o b{margin-top:auto;font-size:28px;font-weight:700;color:#6D4AFF;letter-spacing:.01em}
.o h1{margin-top:18px;font-weight:800;line-height:1.14;letter-spacing:-.02em;text-wrap:balance;max-width:1040px}
.o p{margin-top:auto;padding-top:28px;font-size:26px;font-weight:600;color:#5C5C5C}'''
MOR = re.search(r'--mor:\s*(#[0-9A-Fa-f]{6})', ''.join(open(f, encoding='utf-8').read() for f in ('ortak.css', 'c.css', 'beyaz.css', 'v4.css', 'c-18.css', 'k.css', 'blog.css')))
CSS = CSS.replace('#6D4AFF', MOR.group(1)) if MOR else CSS


def ekran(kartlar, logo=LOGO, alan=ALAN, kls='og'):
    govde = ''.join(f'<div class="o">{logo}<b>{e(k)}</b><h1 style="font-size:{74 if len(h) < 46 else 64 if len(h) < 70 else 56}px">{e(h)}</h1><p>{alan}</p></div>' for _, k, h in kartlar)
    with tempfile.TemporaryDirectory() as t:
        open(f'{t}/x.html', 'w', encoding='utf-8').write(f'<!doctype html><html lang="tr"><meta charset="utf-8"><style>{CSS}</style><body>{govde}')
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--user-data-dir={t}/p', '--virtual-time-budget=2000',
                        f'--window-size=1200,{630 * len(kartlar)}', f'--screenshot={t}/x.png', f'file://{t}/x.html'], check=True, stderr=subprocess.DEVNULL, timeout=90)
        im = Image.open(io.BytesIO(open(f'{t}/x.png', 'rb').read())).convert('RGB')
    assert im.size == (1200, 630 * len(kartlar)), im.size
    for i, (ad, _, _) in enumerate(kartlar):
        im.crop((0, 630 * i, 1200, 630 * (i + 1))).save(f'{kls}/{ad}.jpg', quality=84, optimize=True, progressive=True)


os.makedirs('../../site/assets/og', exist_ok=True)
ekran(UZMAN, UZMAN_LOGO, f'{ALAN}/uzman', '../../site/assets/og')
if sys.argv[1:] == ['uzman']:
    raise SystemExit
os.makedirs('og', exist_ok=True)
for i in range(0, len(KART), 12):
    ekran(KART[i:i + 12])
beklenen = {f'{ad}.jpg' for ad, _, _ in KART}
fazla = [f for f in os.listdir('og') if f.endswith('.jpg') and f not in beklenen]
if fazla:
    print('uyarı: sayfası olmayan görsel:', fazla)
boyut = {}
for f in sorted(os.listdir('indir')):
    if not f.endswith('.pdf'):
        continue
    ad = f[:-4]
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(['sips', '-s', 'format', 'png', '--resampleWidth', '960', f'indir/{f}', '--out', f'{t}/x.png'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        im = Image.open(f'{t}/x.png').convert('RGBA')
        zemin = Image.new('RGBA', im.size, 'white'); zemin.alpha_composite(im)
        im = zemin.convert('RGB').resize((480, round(480 * im.height / im.width)), Image.LANCZOS)
        im.save(f'img/s-{ad}.webp', quality=80, method=6)
        boyut[ad] = im.size
json.dump(boyut, open('og/sablon-boyut.json', 'w'), indent=1)
print('ok ·', len(KART), 'paylaşım görseli ·', len(boyut), 'şablon küçük resmi')
