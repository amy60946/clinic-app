# "leikki" yazısı (Oguz, 28 Aralık 2026: "aynı harf biçimiyle, yuvarlağımsı"): "moyo" yazısının harf ailesi ve yuvarlak uçları
# (Poppins 800, uç yarıçapı 98). Tek kaynak kaynak/leikki-yazi.svg; eski yazı kaynak/moyo-yazi.svg'de durur. İşaret ve simgeler aynı.
# Kilit kuralı değişmedi: ince ek (Mercek / Ebeveyn / Oyun / Uzman) Poppins 300, harf aralığı −0,03 em, son harften 0,5 x yüksekliği
# uzakta, aynı taban çizgisinde. Renk kuralı: açık zeminde #171717 (8 Aralık 2026'ya dek lacivert), koyu zeminde beyaz; yazıda yeşil yok.
# İşaret (1E) yalnız uygulama simgesinde ve profil resminde kullanılır, yazıyla yan yana konmaz (simge.py).
# Yazı tipi okuyucusu Moyo kitinden (parent-app brand/geom.py, salt okunur).
import sys, json, os, re
H = os.path.dirname(os.path.abspath(__file__))
BRAND = os.environ.get('MOYO_BRAND', os.path.join(H, '../../../amy60946/parent-app/brand'))   # parent-app brand/ (salt okunur)
sys.path.insert(0, BRAND)
from geom import Face, move, bounds, num, path_d
B = os.path.join(BRAND, 'fonts') + '/'
HEAVY = Face(B + 'poppins-latin-800-normal.woff2'); LIGHT = Face(B + 'poppins-latin-300-normal.woff2')
X = -bounds(HEAVY.glyph(HEAVY.name('x')))[1]                     # mürekkep x yüksekliği (561)
MER = {"gap": 0.5, "track": -0.03}
src = open(os.path.join(H, 'kaynak', 'leikki-yazi.svg')).read()
VX, VY, VW, VH = [float(v) for v in re.search(r'viewBox="([^"]+)"', src).group(1).split()]
YAZI = ''.join(re.findall(r'<path d="([^"]+)"', src))             # taban çizgisi y = 0, sol kenar x = 0
WB = (VX, VY, VX + VW, VY + VH)                                   # yazının sıkı kutusu
word_right = VX + VW
def ince(ek):
    t, _ = LIGHT.text(ek, tracking=MER['track'] * LIGHT.upm)
    return move(t, word_right + MER['gap'] * X - bounds(t)[0])
def kutu(shapes):
    bs = [WB] + [bounds(s) for s in shapes]
    return min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)
# Yazının altı boş (y harfi yok): kutu, harfler eski yazıyla aynı boyda ve tam ortada kalsın diye sabit yükseklikte; sayfada kaydırma gerekmez
def esit(y0, y1, boy):
    m = (WB[1] + WB[3]) / 2; return m - boy / 2, boy
def govde(shapes): return YAZI + ''.join(path_d(s) for s in shapes)
def doc(shapes, fg, title, pad=0.14):
    x0, y0, x1, y1 = kutu(shapes); p = pad * X
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s %s %s %s" role="img" aria-label="%s"><title>%s</title><path fill="%s" d="%s"/></svg>\n'
            % (num(x0 - p), num(y0 - p), num(x1 - x0 + 2 * p), num(y1 - y0 + 2 * p), title, title, fg, govde(shapes)))
# temaya uyan satır içi sürüm: harf currentColor (rengi sayfanın CSS'i verir: açıkta #171717, koyuda beyaz)
def inline(shapes, title, cls='logo-svg'):
    x0, y0, x1, y1 = kutu(shapes); p = 0.06 * X
    y, boy = esit(y0, y1, 1285.5 if shapes else 1113.5)
    return ('<svg class="%s" xmlns="http://www.w3.org/2000/svg" viewBox="%s %s %s %s" role="img" aria-label="%s"><path fill="currentColor" d="%s"/></svg>'
            % (cls, num(x0 - p), num(y), num(x1 - x0 + 2 * p), num(boy), title, govde(shapes)))
INKS = {'siyah': '#171717', 'beyaz': '#FFFFFF'}   # 8 Aralık 2026: lacivert yerine uygulamanın yazı rengi (docs/tasarim/tanitim-sayfalari-dil.md)
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
mercek = ince('Mercek')
for k, fg in INKS.items():
    open(OUT + '/leikki-%s.svg' % k, 'w').write(doc([], fg, 'Leikki'))
    open(OUT + '/leikki-mercek-%s.svg' % k, 'w').write(doc([mercek], fg, 'Leikki Mercek'))
open(OUT + '/inline-leikki-mercek.svg', 'w').write(inline([mercek], 'Leikki Mercek'))
open(OUT + '/inline-leikki.svg', 'w').write(inline([], 'Leikki'))
# Ürün kilitleri (kullanıcı isteği 17 Kasım 2026): tanıtım sayfalarında "leikki Ebeveyn / Oyun / Uzman", Mercek kilidiyle aynı kural.
# Aileye dönük yerlerde uzman ürününün adı "Moyo Uzman"; "Mercek" adı yalnız uzman platformunda (ortak durumlar.md 5B).
for ek in ('Ebeveyn', 'Oyun', 'Uzman'):
    open(OUT + '/inline-leikki-%s.svg' % ek.lower(), 'w').write(inline([ince(ek)], 'Leikki ' + ek))
print(json.dumps({'X': X, 'word_w_xh': word_right / X, 'top': WB[1] / X, 'bottom': WB[3] / X}))
