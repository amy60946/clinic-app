# Moyo Ebeveyn "Nasıl çalışır" 3. adımının görseli (10 Aralık 2026, "Taş biriktirsin"): oyun ekranı + Moyo Ebeveyn telefonu tek görselde.
# Düzen açılış sahnesinin (yap_m.py SAHNE) aynısı: geniş (g) oyun solda, telefon sağda oyunun "Oyun görevleri" panelini örter;
# dar (d, ≤ 699 px'te <picture> ile) oyun üstte 4:3, telefon altta ortada. Cihaz biçimleri m/moyo.css .ma-oyun / .ma-tel / .ma-ekran ile aynı
# (oyun köşesi 14 / 10 px ve --shadow-float; telefon siyah çerçeve, köşe 13,5 % / 6,6 %, ekran 11 % / 5,1 %, gölge 0 18 44 .16 + 0 2 6 .08).
# Zemin saydam (gölgeler görselde); yap_m.py saydam görseli çerçevesiz gösterir (figure.shot.birlesik). Yazı eklenmez.
# Kaynaklar: img/c-oyun-odul.webp (1200×554) ve -m (1200×900), img/moyo-odul.webp (600×1298). Çıktı: img/e-odul.webp, img/e-odul-m.webp.
# Kullanım: cd tools/cati-sayfa && python3 e-odul.py
from PIL import Image, ImageDraw, ImageFilter

SS = 2   # çizimde iki kat örnekleme (yuvarlak köşeler yumuşak olsun)

SAHNE = {   # sahne biriminde kutular (yap_m.py SAHNE ile aynı) + gölge payı: (x0, y0, x1, y1) görselin kapsadığı alan
    'g': {'oyun': (0, 93, 600, 277), 'tel': (421, 8, 199, 416.5), 'pay': 6, 'koşe': 14, 'kutu': (-33, -7, 653, 475.5),
          'oyun_src': 'img/c-oyun-odul.webp', 'cikti': 'img/e-odul.webp'},
    'd': {'oyun': (0, 34, 350, 262.5), 'tel': (95, 185, 160, 334.5), 'pay': 5, 'koşe': 10, 'kutu': (-21, 18, 371, 570.5),
          'oyun_src': 'img/c-oyun-odul-m.webp', 'cikti': 'img/e-odul-m.webp'},
}
TEL_SRC, GEN = 'img/moyo-odul.webp', 1200


def maske(w, h, rx, ry):
    """Eliptik köşeli dikdörtgen maskesi (CSS border-radius: rx / ry)."""
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    rx, ry = min(rx, w / 2), min(ry, h / 2)
    d.rectangle((rx, 0, w - rx, h), fill=255)
    d.rectangle((0, ry, w, h - ry), fill=255)
    for x, y in ((0, 0), (w - 2 * rx, 0), (0, h - 2 * ry), (w - 2 * rx, h - 2 * ry)):
        d.ellipse((x, y, x + 2 * rx, y + 2 * ry), fill=255)
    return m


def golge(tuval, m, x, y, katmanlar):
    """Maskenin gölgeleri: (dy, bulanıklık (CSS, piksel), saydamlık)."""
    for dy, blur, op in katmanlar:
        pad = int(blur * 2) + 4
        a = Image.new('L', (m.width + 2 * pad, m.height + 2 * pad), 0)
        a.paste(m, (pad, pad))
        a = a.filter(ImageFilter.GaussianBlur(blur / 2)).point(lambda v: int(v * op))
        siyah = Image.new('RGBA', a.size, (0, 0, 0, 0))
        siyah.putalpha(a)
        tuval.alpha_composite(siyah, (int(x - pad), int(y + dy - pad)))


def yap(s):
    x0, y0, x1, y1 = s['kutu']
    f = GEN / (x1 - x0) * SS                      # sahne birimi → çizim pikseli
    W, H = round((x1 - x0) * f), round((y1 - y0) * f)
    t = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    P = lambda v, o: (v - o) * f
    # oyun
    ox, oy, ow, oh = s['oyun']
    gx, gy, gw, gh = P(ox, x0), P(oy, y0), round(ow * f), round(oh * f)
    m = maske(gw, gh, s['koşe'] * f, s['koşe'] * f)
    golge(t, m, gx, gy, ((8 * f, 28 * f, .08), (1 * f, 3 * f, .06)))
    oyun = Image.open(s['oyun_src']).convert('RGBA').resize((gw, gh), Image.LANCZOS)
    t.paste(oyun, (round(gx), round(gy)), m)
    # telefon: siyah çerçeve + ekran
    tx, ty, tw, th = s['tel']
    px, py, pw, ph = P(tx, x0), P(ty, y0), round(tw * f), round(th * f)
    m = maske(pw, ph, pw * .135, ph * .066)
    golge(t, m, px, py, ((18 * f, 44 * f, .16), (2 * f, 6 * f, .08)))
    cerceve = Image.new('RGBA', (pw, ph), (0, 0, 0, 255))
    t.paste(cerceve, (round(px), round(py)), m)
    pay = round(s['pay'] * f)
    ew, eh = pw - 2 * pay, ph - 2 * pay
    ekran = Image.open(TEL_SRC).convert('RGBA').resize((ew, eh), Image.LANCZOS)
    t.paste(ekran, (round(px) + pay, round(py) + pay), maske(ew, eh, ew * .11, eh * .051))
    t = t.resize((W // SS, H // SS), Image.LANCZOS)
    t.save(s['cikti'], 'WEBP', quality=85, method=6)
    print(s['cikti'], t.size)


for s in SAHNE.values():
    yap(s)
