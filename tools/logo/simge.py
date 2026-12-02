# İşaretli simgeler (kullanıcı kararı 18 Kasım 2026): işaret (1E) yalnız uygulama simgesinde ve profil resminde, karenin %60'ı;
# tarayıcı sekmesinde (köşesi yuvarlak, maskesiz) %68. Moyo: lacivert #16113A zemin + yeşil #0FD354 işaret.
# Moyo Mercek (kullanıcı seçimi 18 Kasım 2026, "B"): beyaz zemin + lacivert işaret, aynı oranlar. Tanıtım sayfalarının SVG'leri hâlâ bu.
# Moyo Mercek uygulama simgesi 1 Aralık 2026'dan beri "10.1" (kullanıcı kararı, 30112026 listesi Moyo Mercek: 10; seçenek sayfası
# tools/tasarim-alternatif/kaynak3.html `ico-v1`): koyu zemin (#1B1D22 → #0E1014), gri ışık kenarı, beyazdan gümüşe işaret + gölge.
# Kenar iOS'un simge maskesini (süperelips, n ≈ 5) izler; köşede maskeye kesilmesin diye biraz içeride.
# İşaretin çizimi Marketing setinden (kaynak/moyo-isaret.svg, kutu 200 × 180). Moyo'nun ana dosyaları ve PNG'leri Marketing setinde
# ve parent-app marka kitindedir; burada tanıtım sayfalarının kullandığı SVG'ler ve Moyo Mercek uygulamasının PNG'leri üretilir.
#   python3 tools/logo/simge.py <çıktı klasörü>      → ikon-moyo.svg, favicon-moyo.svg, ikon-mercek.svg, favicon-mercek.svg
#   python3 tools/logo/simge.py <çıktı klasörü> png  → + Moyo Mercek uygulaması: assets/icon.png (1024, saydamlıksız),
#       assets/favicon.png (48), assets/splash-icon.png (1024, saydam zemin, beyaz "moyo Mercek"; app.json imageWidth 300)
import os, re, sys
H = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(H, 'kaynak', 'moyo-isaret.svg')).read()
ISARET = ''.join(re.findall(r'<path[^>]*/>', src)); IW, IH = 200, 180
LAC, YES, BEY = '#16113A', '#0FD354', '#FFFFFF'
def kare(T, f, zemin, renk, rx=0, ad='Moyo simgesi'):
    w = f / 100 * T; s = w / IW; h = IH * s
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" role="img" aria-label="%s"><rect width="%d" height="%d" rx="%s" fill="%s"/>'
            '<g fill="%s" transform="translate(%.2f %.2f) scale(%.5f)">%s</g></svg>\n' % (T, T, ad, T, T, rx, zemin, renk, (T - w) / 2, (T - h) / 2, s, ISARET))
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'ikon-moyo.svg'), 'w').write(kare(1024, 60, LAC, YES))
open(os.path.join(OUT, 'favicon-moyo.svg'), 'w').write(kare(100, 68, LAC, YES, rx=22))
open(os.path.join(OUT, 'ikon-mercek.svg'), 'w').write(kare(1024, 60, BEY, LAC, ad='Moyo Mercek simgesi'))
open(os.path.join(OUT, 'favicon-mercek.svg'), 'w').write(kare(100, 68, BEY, LAC, rx=22, ad='Moyo Mercek simgesi'))
if len(sys.argv) > 2 and sys.argv[2] == 'png':
    import io, cairosvg
    from PIL import Image
    A = os.path.join(H, '..', '..', 'assets')
    def png(svg, boy): return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=boy, output_height=boy)))
    from PIL import ImageFilter, ImageChops
    import math
    def ust(alt, ustk): alt.alpha_composite(ustk); return alt
    def mercek101(T, f, ios):
        # 10.1: zemin + kenar, işaretin gölgesi (feDropShadow dx 0 dy 1.4 σ 1.8 %60 siyah, 100 birimlik kutuda), işaret
        u = T / 100.0; kal = 2.2 * u
        if ios:
            # kenar maskenin çizgisinde ortalanır (içe düşen yarısı 2,2 birim) ve dışı da kenar rengiyle dolar: gerçek maske
            # biraz farklı olsa da kenarla maske arasında koyu şerit kalmaz (alt ajan kontrolü 1 Aralık 2026)
            n = 5.0; a = T / 2; c = T / 2; nok = []
            for i in range(720):
                t = 2 * math.pi * i / 720; ct, sn = math.cos(t), math.sin(t)
                nok.append('%.2f %.2f' % (c + a * math.copysign(abs(ct) ** (2 / n), ct), c + a * math.copysign(abs(sn) ** (2 / n), sn)))
            sup = 'M%sZ' % ' L'.join(nok)
            kenar = ('<path d="M0 0H%d V%d H0Z %s" fill="url(#k)" fill-rule="evenodd"/><path d="%s" fill="none" stroke="url(#k)" stroke-width="%.2f"/>'
                     % (T, T, sup, sup, 2 * kal))
            zemin = '<rect width="%d" height="%d" fill="url(#z)"/>' % (T, T)
        else:
            rx = 22 * u
            kenar = '<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="%.2f" fill="none" stroke="url(#k)" stroke-width="%.2f"/>' % (kal / 2, kal / 2, T - kal, T - kal, rx - kal / 2, kal)
            zemin = '<rect width="%d" height="%d" rx="%.2f" fill="url(#z)"/>' % (T, T, rx)
        tan = ('<defs><linearGradient id="z" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B1D22"/><stop offset="1" stop-color="#0E1014"/></linearGradient>'
               '<linearGradient id="k" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8E9198"/><stop offset=".5" stop-color="#60636A"/><stop offset="1" stop-color="#3A3D43"/></linearGradient>'
               '<linearGradient id="i" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#E7E7EB"/><stop offset="1" stop-color="#C3C4C9"/></linearGradient></defs>')
        w = f / 100 * T; s = w / IW; h = IH * s
        yer = 'transform="translate(%.2f %.2f) scale(%.5f)"' % ((T - w) / 2, (T - h) / 2, s)
        def katman(ic): return png('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">%s%s</svg>' % (T, T, tan, ic), T).convert('RGBA')
        taban = katman(zemin + kenar)
        sil = katman('<g fill="#000" %s>%s</g>' % (yer, ISARET))
        al = sil.getchannel('A').filter(ImageFilter.GaussianBlur(1.8 * u)).point(lambda v: int(v * 0.6))
        golge = Image.new('RGBA', (T, T), (0, 0, 0, 0)); golge.putalpha(ImageChops.offset(al, 0, round(1.4 * u)))
        isaret = katman('<g fill="url(#i)" %s>%s</g>' % (yer, ISARET))
        return ust(ust(taban, golge), isaret)
    mercek101(1024, 60, True).convert('RGB').save(os.path.join(A, 'icon.png'), optimize=True)       # iOS: saydamlık yok
    mercek101(192, 68, False).reduce(4).save(os.path.join(A, 'favicon.png'), optimize=True)
    # Açılış: yazı kuralı (işaret yalnız simgede) → koyu zeminde beyaz "moyo Mercek" kilidi, tuvalin %86'sı (gen.py çıktısı)
    kilit = open(os.path.join(H, '..', '..', 'site', 'assets', 'logo', 'moyo-mercek-beyaz.svg')).read()
    vx, vy, vw, vh = [float(v) for v in re.search(r'viewBox="([^"]+)"', kilit).group(1).split()]
    T = 1024; w = 0.86 * T; k = w / vw; h = vh * k
    ic = kilit[kilit.index('<path'):kilit.rindex('</svg>')]
    tuval = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d"><g transform="translate(%.2f %.2f) scale(%.6f) translate(%s %s)">%s</g></svg>'
             % (T, T, (T - w) / 2, (T - h) / 2, k, -vx, -vy, ic))
    png(tuval, T).save(os.path.join(A, 'splash-icon.png'), optimize=True)
print('ok', sorted(f for f in os.listdir(OUT) if 'ikon' in f or 'favicon' in f))
