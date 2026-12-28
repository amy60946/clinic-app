# İşaretli simgeler (kullanıcı kararı 18 Kasım 2026): işaret (1E) yalnız uygulama simgesinde ve profil resminde, karenin %60'ı;
# tarayıcı sekmesinde (köşesi yuvarlak, maskesiz) %68. Tanıtım sayfalarının SVG'leri 8 Aralık 2026'dan beri uygulama simgeleriyle aynı:
# Moyo M1 (mavi zemin, leylak işaret), Moyo Mercek 10.1 (koyu zemin, gümüş işaret); eski düz kareler (lacivert / yeşil, beyaz / lacivert) kalktı.
# Moyo Mercek uygulama simgesi 1 Aralık 2026'dan beri "10.1" (kullanıcı kararı, 30112026 listesi Moyo Mercek: 10; seçenek sayfası
# tools/tasarim-alternatif/kaynak3.html `ico-v1`): koyu zemin (#1B1D22 → #0E1014), gri ışık kenarı, beyazdan gümüşe işaret + gölge.
# Kenar iOS'un simge maskesini (süperelips, n ≈ 5) izler; köşede maskeye kesilmesin diye biraz içeride.
# İşaretin çizimi Marketing setinden (kaynak/moyo-isaret.svg, kutu 200 × 180). Moyo'nun ana dosyaları ve PNG'leri Marketing setinde
# ve parent-app marka kitindedir; burada tanıtım sayfalarının kullandığı SVG'ler ve Moyo Mercek uygulamasının PNG'leri üretilir.
#   python3 tools/logo/simge.py <çıktı klasörü>      → ikon-moyo.svg, favicon-moyo.svg, ikon-mercek.svg, favicon-mercek.svg
#   python3 tools/logo/simge.py <çıktı klasörü> png  → + Moyo Mercek uygulaması: assets/icon.png (1024, saydamlıksız),
#       assets/favicon.png (48), assets/splash-icon.png (1024, saydam zemin, beyaz "moyo Mercek"; app.json imageWidth 300)
#       Android'in uyarlanabilir simgesi (app.json android.adaptiveIcon; ölçüler Moyo'nunkiyle aynı, parent-app brand/app_assets.py):
#       assets/android-icon-background.png (1024, koyu zemin), assets/android-icon-foreground.png (1024, saydam, gümüş işaret %46),
#       assets/android-icon-monochrome.png (1024, saydam, beyaz işaret %46). Işık kenarı Android'de yok: maskeyi (daire, kare,
#       damla) telefon seçer, sabit bir kenar maskeye uymaz.
import os, re, sys
H = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(H, 'kaynak', 'moyo-isaret.svg')).read()
ISARET = ''.join(re.findall(r'<path[^>]*/>', src)); IW, IH = 200, 180
LAC, YES, BEY = '#16113A', '#0FD354', '#FFFFFF'   # yalnız eski düz kare (kare) için; tanıtım sayfaları artık simge_svg kullanır
def kare(T, f, zemin, renk, rx=0, ad='Moyo simgesi'):
    w = f / 100 * T; s = w / IW; h = IH * s
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" role="img" aria-label="%s"><rect width="%d" height="%d" rx="%s" fill="%s"/>'
            '<g fill="%s" transform="translate(%.2f %.2f) scale(%.5f)">%s</g></svg>\n' % (T, T, ad, T, T, rx, zemin, renk, (T - w) / 2, (T - h) / 2, s, ISARET))
# Tanıtım sayfası simgeleri uygulama simgeleriyle aynı dilde (kullanıcı kararı 8 Aralık 2026; docs/tasarim/tanitim-sayfalari-dil.md):
# zemin gradyanı + ışık kenarı + işaretin gölgesi + beyazdan açığa işaret. Köşesi yuvarlak (%22) kare; iOS maskesi yok.
#   MERCEK = 10.1 (koyu zemin, gümüş işaret; aşağıdaki mercek101 ile aynı değerler)
#   MOYO   = M1 (mavi zemin, leylak işaret; değerler parent-app brand/app_assets.py m1() / M1_DEFS, salt okunur)
MERCEK = dict(z=('#1B1D22', '#0E1014'), k=(('0', '#8E9198'), ('.5', '#60636A'), ('1', '#3A3D43')),
              i=(('0', '#FFFFFF'), ('.55', '#E7E7EB'), ('1', '#C3C4C9')), golge=(1.4, 1.8, '#000000', .6), ad='Moyo Mercek simgesi')
MOYO = dict(z=('#6670EE', '#4C57D9'), k=(('0', '#B8BDFF'), ('1', '#6A74E4')),
            i=(('0', '#FFFFFF'), ('.55', '#ECEBFC'), ('1', '#CFCCF5')), golge=(1.6, 1.3, '#0B0830', .35), ad='Moyo simgesi')
def simge_svg(c, f):
    """100 × 100 birimlik SVG; işaret karenin %f'i. Kenar 2,2 birim, köşe 22."""
    T = 100; w = f / 100 * T; s = w / IW; h = IH * s; dy, sd, gr, op = c['golge']
    stop = lambda ls: ''.join('<stop offset="%s" stop-color="%s"/>' % x for x in ls)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="%s"><defs>'
            '<linearGradient id="z" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            '<linearGradient id="k" x1="0" y1="0" x2="1" y2="1">%s</linearGradient>'
            '<linearGradient id="i" x1=".1" y1="0" x2=".9" y2="1">%s</linearGradient>'
            '<filter id="g" x="-20%%" y="-20%%" width="140%%" height="150%%"><feDropShadow dx="0" dy="%s" stdDeviation="%s" flood-color="%s" flood-opacity="%s"/></filter></defs>'
            '<rect width="100" height="100" rx="22" fill="url(#z)"/><rect x="1.1" y="1.1" width="97.8" height="97.8" rx="20.9" fill="none" stroke="url(#k)" stroke-width="2.2"/>'
            '<g fill="url(#i)" filter="url(#g)" transform="translate(%.2f %.2f) scale(%.5f)">%s</g></svg>\n'
            % (c['ad'], c['z'][0], c['z'][1], stop(c['k']), stop(c['i']), dy, sd, gr, op, (T - w) / 2, (T - h) / 2, s, ISARET))
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'ikon-moyo.svg'), 'w').write(simge_svg(MOYO, 60))
open(os.path.join(OUT, 'favicon-moyo.svg'), 'w').write(simge_svg(MOYO, 68))
open(os.path.join(OUT, 'ikon-mercek.svg'), 'w').write(simge_svg(MERCEK, 60))
open(os.path.join(OUT, 'favicon-mercek.svg'), 'w').write(simge_svg(MERCEK, 68))
if len(sys.argv) > 2 and sys.argv[2] == 'png':
    import io, cairosvg
    from PIL import Image
    A = os.path.join(H, '..', '..', 'assets')
    def png(svg, boy): return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=boy, output_height=boy)))
    from PIL import ImageFilter, ImageChops
    import math
    def ust(alt, ustk): alt.alpha_composite(ustk); return alt
    def mercek101(T, f, ios, taban_var=True):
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
        taban = katman(zemin + kenar) if taban_var else Image.new('RGBA', (T, T), (0, 0, 0, 0))
        sil = katman('<g fill="#000" %s>%s</g>' % (yer, ISARET))
        al = sil.getchannel('A').filter(ImageFilter.GaussianBlur(1.8 * u)).point(lambda v: int(v * 0.6))
        golge = Image.new('RGBA', (T, T), (0, 0, 0, 0)); golge.putalpha(ImageChops.offset(al, 0, round(1.4 * u)))
        isaret = katman('<g fill="url(#i)" %s>%s</g>' % (yer, ISARET))
        return ust(ust(taban, golge), isaret)
    mercek101(1024, 60, True).convert('RGB').save(os.path.join(A, 'icon.png'), optimize=True)       # iOS: saydamlık yok
    mercek101(192, 68, False).reduce(4).save(os.path.join(A, 'favicon.png'), optimize=True)
    # Android: 108 birimlik tuvalin ortadaki 72'si görünür; zemin gradyanı görünen parçaya sığdırılır
    png('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><defs><linearGradient id="z" gradientUnits="userSpaceOnUse" x1="0" y1="18" x2="0" y2="90">'
        '<stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient></defs><rect width="108" height="108" fill="url(#z)"/></svg>'
        % MERCEK['z'], 1024).convert('RGB').save(os.path.join(A, 'android-icon-background.png'), optimize=True)
    mercek101(1024, 46, True, taban_var=False).save(os.path.join(A, 'android-icon-foreground.png'), optimize=True)
    png(kare(1024, 46, 'none', BEY), 1024).save(os.path.join(A, 'android-icon-monochrome.png'), optimize=True)
    # Açılış: yazı kuralı (işaret yalnız simgede) → koyu zeminde beyaz "leikki Mercek" kilidi, tuvalin %86'sı (gen.py çıktısı)
    kilit = open(os.path.join(H, '..', '..', 'site', 'assets', 'logo', 'leikki-mercek-beyaz.svg')).read()
    vx, vy, vw, vh = [float(v) for v in re.search(r'viewBox="([^"]+)"', kilit).group(1).split()]
    T = 1024; w = 0.86 * T; k = w / vw; h = vh * k
    ic = kilit[kilit.index('<path'):kilit.rindex('</svg>')]
    tuval = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d"><g transform="translate(%.2f %.2f) scale(%.6f) translate(%s %s)">%s</g></svg>'
             % (T, T, (T - w) / 2, (T - h) / 2, k, -vx, -vy, ic))
    png(tuval, T).save(os.path.join(A, 'splash-icon.png'), optimize=True)
print('ok', sorted(f for f in os.listdir(OUT) if 'ikon' in f or 'favicon' in f))
