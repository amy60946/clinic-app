// "A · Döngü" panoraması: 7 kare yan yana, tek zemin (lekeler ve kesik çizgi kareler arasında kesintisiz), durağan (animasyon yok).
// Kaynak tasarım: Moyo-A-Dongu.dc.html (402x874 kare). iPhone: 7x402x874 CSS @3x → 8442x2622; iPad: 7x1032x1376 CSS @2x → 14448x2752.
// Girdi: out/dongu/real/<cihaz>/*.png + meta.json (capture.js), img/oyun-*.webp (Moyo Oyun ekranları), out/fonts/poppins-*.woff2 (build.sh).
// Çıktı: out/dongu/panorama-<cihaz>.png (+ .html). slice.py 7 kareye böler.
// Kullanım: node store/dongu/render.js [iphone ipad]
//
// 24 Kasım 2026 (kullanıcı): yeni sıra ve metinler: rutinler · oyun · onay · ödüller · uzman · davranış · gelişim. Ödüller karesi öteki karelerle
// aynı açık zeminde (koyu "gece" karesi kalktı; lekeler ve kesik çizgi yedi karede kesintisiz). Uzman karesinin altında tek satır dipnot (note).
// Başlıklar iki satır (uzun başlıklar için başlık yazısı küçüldü), alt başlıklar iki satır; satır sonları elle (h ve s birer satır listesi).

// 8 Aralık 2026 (Moyo Mercek penceresi, mağaza görsellerini yeni iOS görünümüne hizalama): yalnız çerçeve değişti, sıra ve metinler aynı.
// Zemin #F7F7F8 düz (renkli lekeler yok), başlık #171717, alt başlık ve dipnot #5C5C5C, cihaz çerçevesi nötr koyu (#1C1C1E), kesik çizgi
// nötr gri; büyütülmüş kartın yeşil kenarı ve yeşil nokta kalktı (siyah kıl çizgi, siyah nokta). Kartın içi uygulamanın kendi renkleriyle.
// Yollar ortam değişkeniyle: DONGU_OUT (çıktı + real/), STORE_FONTS (Poppins), STORE_RENDER (statusBar'ın alındığı store/render.js).
// Bu dosya parent-app store/dongu/render.js'in (2 Aralık) üstüne yazıldı; Moyo penceresi kendi aracına aynı farkı işler.

// 2 Aralık 2026 (Ebeveyn penceresi): 24 Kasım kopyası Moyo Mercek penceresinin aracından (clinic-app tools/store-shots/moyo-dongu) buraya alındı;
// 7. kare Gelişim A'ya göre (gün şeridi + pasta), çekim günü Pazar (haftanın yedi günü dolu), kesik çizginin iki düğümü uzayan kartlara göre.
//
// Büyütülmüş kart kuralları (her kare, iki cihaz; aşağıda otomatik denetlenir, biri bozulursa derleme durur):
//   1. Kart yalnız altındaki ekranda (2. karede oyun görselinde) gerçekten görünen metni gösterir: [data-t] parçaları meta.json metninde aranır,
//      değerler (%, saat, taş sayısı) meta.json'dan okunur.
//   2. Yeşil nokta kartın büyüttüğü öğeye değer; hiçbir yazının ya da simgenin üstüne binmez.
//   3. Kart hiçbir öğeyi yarım kapatmaz: altındaki her yazı, sayı, simge, düğme, çubuk ve satır ya tümüyle kartın altındadır ya da tümüyle görünür.
//      Tek istisna 1. kare iPhone: kart, büyüttüğü listenin satırlarının boş sağ yanına oturur (avatar ve düzenle düğmesi tümüyle altında).
// Metin ve zemin kuralları (24 Kasım 2026'da eklendi, aynı biçimde denetlenir):
//   4. Başlık en çok 2, alt başlık en çok 3 satır ve yedi karede aynı sayıda; elle bölünen her satır tek satır kalır, karenin kenarına en az 16z px uzak.
//   5. Dipnot (note) tek satır; cihazın altında, karenin içinde, kartın dışında; tek renk zeminde (hiçbir lekenin kenarı üstünden geçmez).
//   6. Kesik çizgi iki cihazın arasındaki boşlukta kartın yanından geçmez (kartın üstünde ya da altında, en az 10z px); dipnotun üstünden geçmez.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const OUT = process.env.DONGU_OUT || path.join(__dirname, '../out/dongu');
const REAL = path.join(OUT, 'real');
const FONTS = process.env.STORE_FONTS || path.join(__dirname, '../out/fonts');
const IMG = path.join(__dirname, 'img');
const url = (p) => 'file://' + p;

// Durum çubuğu: store/render.js'teki statusBar() (9:41, sinyal, Wi-Fi, dolu pil); renk ekranın üst renginden
const TOP = {};
const sbSrc = fs.readFileSync(process.env.STORE_RENDER || path.join(__dirname, '../render.js'), 'utf8').match(/const statusBar = [\s\S]*?\n};/);
if (!sbSrc) throw new Error('store/render.js içinde statusBar bulunamadı');
const statusBar = new Function('TOP', `${sbSrc[0]}\nreturn statusBar;`)(TOP);
// Ekranın üst rengi (gerçek çekimin sol üst pikseli); koyu zeminde beyaz yazı
const topColor = (file) => execFileSync('python3', ['-I', '-c',
  'import sys;from PIL import Image;r,g,b=Image.open(sys.argv[1]).convert("RGB").getpixel((10,4));print("#%02X%02X%02X %d"%(r,g,b,(0.299*r+0.587*g+0.114*b)<140))', file]).toString().trim().split(' ');

/* ---------- Çekim bilgisi (meta.json): metin ve öğe kutuları, nokta cinsinden ---------- */
const metaOf = (dev) => {
  const all = JSON.parse(fs.readFileSync(path.join(REAL, dev, 'meta.json'), 'utf8'));
  const out = {};
  for (const [shot, m] of Object.entries(all)) {
    const items = m.items.map((i) => ({ ...i, x: i.r[0], y: i.r[1], w: i.r[2], h: i.r[3], x2: i.r[0] + i.r[2], y2: i.r[1] + i.r[3] }));
    const flat = m.text.replace(/\s+/g, ' ');
    const t = (text, n = 0) => { const a = items.filter((i) => i.k === 't' && i.t === text); if (!a[n]) throw new Error(`${dev}/${shot}: ekranda yok: "${text}"`); return a[n]; };
    // Öğeyi içine alan en küçük zeminli kutu (satır, kart); minW: en az genişlik
    const box = (it, minW = 0) => {
      const a = items.filter((i) => i.k === 'b' && i.w >= minW && i.x <= it.x + 0.5 && i.y <= it.y + 0.5 && i.x2 >= it.x2 - 0.5 && i.y2 >= it.y2 - 0.5).sort((p, q) => p.w * p.h - q.w * q.h);
      if (!a[0]) throw new Error(`${dev}/${shot}: kutu yok: "${it.t}"`);
      return a[0];
    };
    const re = (rx) => { const r = rx.exec(flat); if (!r) throw new Error(`${dev}/${shot}: metinde yok: ${rx}`); return r; };
    const label = (start) => { const a = items.find((i) => i.k === 'b' && (i.l || '').startsWith(start)); if (!a) throw new Error(`${dev}/${shot}: etiket yok: "${start}"`); return a; };
    out[shot] = { items, flat, squeezed: m.text.replace(/\s+/g, ''), t, box, re, label };
  }
  return out;
};
// 2. karedeki oyun görsellerinde (img/oyun-*.webp) okunan yazılar; kart yalnız bunları kullanır.
// 24 Kasım 2026: görseller yeni çekimden (aşağıda GAME); liste kırpımlarda gerçekten görünen yazılara indirildi ("Görevler" ve "Oyun görevleri" kırpımın dışında).
const GAME_TEXT = ['Maceralar', 'Ailenden', 'Koydaki sis', 'Dişlerini fırçala', 'Kolay', 'Yaptım', 'Yapamam', 'Yatağını topla', 'Kahvaltını yap', 'Sonra', 'Ailen bakıyor', 'Geri al'];

/* ---------- Kareler ----------
   h: başlık, s: alt başlık; ikisi de satır listesi (iki cihazda aynı satır sonu; bütün başlıklar ve alt başlıklar iki satır, ekranlar aynı hizada başlar)
   note: karenin altında, cihazın altındaki boşlukta tek satır dipnot (yalnız uzman karesi)
   card(m): kart içeriği; [data-t] parçaları ekran metniyle doğrulanır
   place.<cihaz>(m, g): kartın yeri. l, r: kare içinde px. top, bottom: ekran noktası (bottom yoksa içerik kadar; out: cihazın alt kenarından px taşma).
     u: yazı ölçeği (alt ve üst belliyse sığan en büyük değer, en çok u). dot: ['top' | 'bottom', ekran x] ya da ['left', ekran y].
     align: kartta nokta hizasına gelecek öğe. free: yarım kapatılabilecek kutular (yalnız gerekçeli istisna). */
const T = (s) => `<span data-t>${s}</span>`;
const TICK = '<svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
const SUN = '<svg class="sun" viewBox="0 0 24 24" fill="#E9B22B" stroke="#E9B22B" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="4.6" stroke="none"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M5.4 18.6l1.8-1.8M16.8 7.2l1.8-1.8" fill="none"/></svg>';
// Gelişim'deki gün pastası (ProgressScreen DayPie): gri zemin, tamamlanan oran lacivert dilim (saat 12'den saat yönünde).
// CSS conic-gradient ile çizilir: SVG dairesi kenara değince kenarı düz kırpılıyordu (2 Aralık 2026 görsel denetim).
const PIE = (ratio) => `<i class="pie" style="--p:${(Math.max(0, Math.min(1, ratio)) * 100).toFixed(1)}%"></i>`;
const STEPS = ['Sabah yatağını topla', 'Ellerini yıka', 'Okul çantanı kaldır', 'Dişlerini fırçala'];

const FRAMES = [
  { shot: 'rutinler', h: ['Çocuğunuzun', 'sorumluluklarını planlayın'], s: ['Hazır şablonlardan rutin seçin', 'veya kendiniz oluşturun.'], alt: 'Rutinler ekranı',
    card: (m, dev) => {
      // Sıra ve durum ekrandan: adımlar yukarıdan aşağı, "Tamamlandı" olan işaretli
      const rows = STEPS.map((s) => m.t(s)).sort((a, b) => a.y - b.y);
      const done = m.items.filter((i) => i.k === 't' && i.t === 'Tamamlandı');
      const isDone = (r) => done.some((d) => d.y > r.y && d.y < r.y + 80);
      const row = (r) => `<div class="row${r.t === 'Dişlerini fırçala' ? ' on' : ''}"><span class="ck${isDone(r) ? ' y' : ''}">${isDone(r) ? TICK : ''}</span>${T(r.t)}</div>`;
      return `<p class="zt">${T('Rutinler')} · ${T('Sabah')}</p><div class="rows${dev === 'ipad' ? ' two' : ''}">${rows.map(row).join('')}</div>`;
    },
    cls: 'compact',
    place: {
      iphone: (m) => { const d = m.t('Dişlerini fırçala'); return { l: 196, r: 394, u: 1, dot: ['left', d.y + d.h / 2], align: '.row.on', free: (i) => i.w > 300 && i.h < 110 }; },
      ipad: (m, g) => { const row = m.box(m.t('Dişlerini fırçala'), 400); const fab = m.label('Rutin ekle'); return { l: g.X(12), r: 990, top: row.y2 + 8, bottom: fab.y - 14, u: 2.2, dot: ['top', 440] }; },
    } },
  { game: true, h: ['Çocuğunuz', 'oyunda işaretler'], s: ['Rutinleri gerçek hayatta yapar,', 'Moyo Oyun’da “Yaptım” der.'],
    card: () => `<p class="zt" style="color:#FFFFFF">${T('Dişlerini fırçala')}</p>
<p class="zs" style="color:#D9D6EC">${T('Yaptım')} ${TICK}</p>
<p class="zs" style="color:#0FD354;font-weight:600;margin-top:.48em">${T('Ailen bakıyor')}</p>`, dark: true },
  { shot: 'onay', h: ['Çocuğunuz oyunda işaretler,', 'onayı size düşer'], s: ['Onaylayın ya da eksik yaptığını gördüyseniz', 'tekrar denemesini söyleyin.'], alt: 'Onay ekranı',
    card: (m) => `<p class="zt">${T('Dişlerini fırçala')}</p>
<p class="zs">${T('Deniz')} · ${T(m.re(/Yaptım dedi: \d\d:\d\d/)[0])}</p>
<div class="btns"><span class="btn">${T('Tekrar dene')}</span><span class="btn p">${T('Onayla')}</span></div>`,
    // Kart karartılmış arka plandaki listeyi tümüyle örter, pencerenin hemen üstünde durur; pencerenin kendisi eksiksiz görünür
    place: {
      iphone: (m) => { const top = m.t('Adımı incele').y - 28; return { l: 47, r: 394, top: 2, bottom: top - 1.5, u: 1.3, dot: ['bottom', 195] }; },
      ipad: (m, g) => { const top = m.t('Adımı incele').y - 28; return { l: g.X(12), r: 990, top: m.label('Geri').y2 + 4, bottom: top - 6, u: 2.7, dot: ['bottom', 384] }; },
    } },
  { shot: 'oduller', h: ['Ödülleri siz', 'belirlersiniz'], s: ['Onayladığınız adımlar çocuğunuza', '‘Güneş Taşı’ kazandırır.'], alt: 'Ödüller ekranı',
    card: (m) => {
      const cost = m.re(/Hafta sonu parka gitmek (\d+ Güneş Taşı)/)[1];
      const bal = m.re(/D Deniz \S* ?(\d+)/)[1];
      return `<p class="zt">${T('Hafta sonu parka gitmek')}</p>
<div class="kv" style="margin-top:.5em"><p class="zs" style="margin:0">${T(cost)}</p><span class="chip"><span class="av">${T('D')}</span>${T('Deniz')}${SUN}${T(bal)}</span></div>`;
    },
    // Kart listenin son satırının ("Hafta sonu parka gitmek") hemen altındaki boşlukta; hiçbir şeyi örtmez
    place: {
      iphone: (m) => { const row = m.box(m.t('Hafta sonu parka gitmek'), 300); return { l: 47, r: 394, top: row.y2 + 8, u: 1.3, dot: ['top', 226] }; },
      ipad: (m, g) => { const row = m.box(m.t('Hafta sonu parka gitmek'), 400); return { l: g.X(12), r: 990, top: row.y2 + 8, u: 2.7, dot: ['top', 440] }; },
    } },
  { shot: 'uzman', h: ['Uzmanınızla', 'paylaşın'], s: ['Dilerseniz uzmanınızı sürece dahil edersiniz,', 'takip etmesini kolaylaştırırsınız.'], alt: 'Uzmanım ekranı',
    note: 'Uzman takibini istediğiniz zaman sonlandırabilirsiniz.',
    card: () => `<p class="ze">${T('Rutin ve adım önerileri')}</p>
<p class="zt">${T('Yatmadan önce kitap oku')}</p>
<p class="zs">${T('Yatmadan önce 10 dakika birlikte kitap okuyun.')}</p>
<div class="btns eq"><span class="btn">${T('Şimdilik değil')}</span><span class="btn p">${T('Rutinlere ekle')}</span></div>`,
    // Kart önerinin hemen üstünde: "Randevular" ve "Bugün yapılacaklar" bölümlerini tümüyle örter; öneri ve paylaşım bölümü eksiksiz görünür
    place: {
      iphone: (m) => { const hd = m.box(m.t('Elif Örnek'), 300); return { l: 47, r: 394, top: hd.y2 + 8, bottom: m.t('Rutin ve adım önerileri').y - 8, u: 1.3, dot: ['bottom', 300] }; },
      ipad: (m, g) => { const hd = m.box(m.t('Elif Örnek'), 400); return { l: g.X(12), r: 990, top: hd.y2 + 8, bottom: m.t('Rutin ve adım önerileri').y - 8, u: 2.7, dot: ['bottom', 520] }; },
    } },
  { shot: 'davranis', h: ['Davranış kaydı yapın,', 'uzmanınız da değerlendirsin'], s: ['Öncesinde ve sonrasında ne oldu?', 'Kısa bir not yeter.'], alt: 'Davranış kayıtları ekranı',
    card: (m) => {
      const r = m.re(/(\d+ \S+ \d{4}) · (\S+) Şiddet \d \/5 \S+ Öncesinde : (.+?) Ne oldu : (.+?) Sonrasında : (.+?) 🩺/);
      return `<p class="zt">${T(r[1])} · ${T(r[2])}</p>
<p class="zl"><b>${T('Öncesinde')}:</b> ${T(r[3])}</p>
<p class="zl"><b>${T('Ne oldu')}:</b> ${T(r[4])}</p>
<p class="zl"><b>${T('Sonrasında')}:</b> ${T(r[5])}</p>`;
    },
    // Kart en üstteki kaydın (alıntıladığı kayıt) hemen altında; altındaki kaydı (iPad'de iki kaydı) tümüyle örter
    place: {
      iphone: (m) => { const a = m.box(m.t('21 Kasım 2026'), 300), c = m.box(m.t('10 Kasım 2026'), 300); return { l: 47, r: 394, top: a.y2 + 5, bottom: c.y - 5, u: 1.3, dot: ['top', 300] }; },
      ipad: (m, g) => { const a = m.box(m.t('21 Kasım 2026'), 400), c = m.box(m.t('5 Kasım 2026'), 400); return { l: g.X(12), r: 990, top: a.y2 + 5, bottom: c.y - 5, u: 2.7, dot: ['top', 560] }; },
    } },
  { shot: 'gelisim', h: ['Haftayı bir', 'bakışta görün'], s: ['Hangi rutin ne kadar düzenli?', 'Bütün süreci tek ekranda görün.'], alt: 'Gelişim ekranı',
    // Gelişim A (1 Aralık 2026): kart hafta kartının gün şeridini büyütür. Gün adları, "tamamlanan/planlı" ve kıyas satırı ekrandan okunur;
    // pasta bu orandan çizilir (uygulamadaki DayPie: gri zemin, tamamlanan oran lacivert dilim). Bugün (Paz) koyu yazılır, uygulamadaki gibi.
    card: (m) => {
      const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
      const r = m.re(new RegExp(DAYS.map((d) => `${d} (\\d+)/(\\d+)`).join(' ')));
      const days = DAYS.map((n, i) => ({ n, done: +r[1 + 2 * i], total: +r[2 + 2 * i] }));
      const up = m.re(/▲ Geçen haftanın aynı günlerinden \d+ adım fazla/)[0];
      return `<p class="zt">${T("Deniz'in")} ${T('haftası')}</p>
<div class="days">${days.map((x, i) => `<div class="day"><span class="dn${i === 6 ? ' today' : ''}">${T(x.n)}</span>${PIE(x.done / x.total)}<span class="dc">${T(`${x.done}/${x.total}`)}</span></div>`).join('')}</div>
<p class="up">${T(up)}</p>`;
    },
    // Kart hafta kartının hemen altından cihazın altına kadar: "İyi gidenler", "Sıradaki adım" ve sekme çubuğunu tümüyle örter;
    // başlık, kıyas ve gün şeridi eksiksiz görünür. Nokta "Per" ile "Cum" sütunlarının arasında, sayıların 8 nokta altında (halesi yazıya değmez).
    place: {
      iphone: (m) => { const b = m.box(m.t('Pzt'), 300), per = m.t('2/4'), cum = m.t('Cum'); return { l: 47, r: 394, top: b.y2 + 8, out: 26, u: 1.3, dot: ['top', (per.x2 + cum.x) / 2] }; },
      ipad: (m, g) => { const b = m.box(m.t('Pzt'), 400), per = m.t('2/4'), cum = m.t('Cum'); return { l: g.X(12), r: 990, top: b.y2 + 8, out: 16, u: 2.7, dot: ['top', (per.x2 + cum.x) / 2] }; },
    } },
];

/* ---------- Cihaz düzenleri ----------
   z: nokta, etiket ve gölgenin ölçeği (iPhone = tasarım = 1). scrY: ekranın üst kenarı, yedi karede aynı (başlık 2 satır + alt başlık 2 satır).
   24 Kasım 2026: en uzun başlık satırı ("Çocuğunuz oyunda işaretler," 14,66 em) iki satıra sığsın diye başlık yazısı iPhone'da 31 → 24 px;
   iPad'de başlık ve alt başlık ikişer satıra çıktı (60 → 52 px, 27 → 26 px), ekran 780 → 736 px (cihazın altında dipnota yer kalsın diye).
   iPad: 768x1024 nokta ekran 736 px genişlikte (uygulama yazısı eski 1024 noktalık çekime göre %33 büyük), ekranın tamamı görünür.
   note: dipnot yazısının boyu (px); cihazın alt kenarı ile karenin alt kenarı arasındaki boşluğun ortasında durur. */
const DEV = {
  iphone: {
    FW: 402, FH: 874, dpr: 3, pt: 390, ptH: 844, sbPt: 54, z: 1,
    pad: '52px 24px 0', gap: 10, h: 24, s: 15, sMax: 330, note: 13,
    scrW: 270, bw: 6, rad: 32, scrX: 36, scrY: 176, sb: (k, shot) => statusBar(k, shot),
    // gap 132: üst oyun görseli kısaldı (tek satır); etiket iki görselin ortasında, kesik çizgi etiket ile alt görselin arasından geçer
    land: { w: 350, bw: 6, rad: 22, gap: 132, u: 1.45 },
  },
  ipad: {
    FW: 1032, FH: 1376, dpr: 2, pt: 768, ptH: 1024, sbPt: 28, z: 1.85,
    pad: '50px 64px 0', gap: 14, h: 52, s: 26, sMax: 880, note: 22,
    scrW: 736, bw: 12, rad: 42, scrX: 86, scrY: 276,
    // iPad durum çubuğu daha alçak: aynı çizim, yükseklik 28 nokta, yanlarda 20 nokta boşluk
    sb: (k, shot) => statusBar(k * 0.62, shot).replace(/height:[\d.]+px/, `height:${28 * k}px`).replace(/padding:0 [\d.]+px 0 [\d.]+px/, `padding:0 ${20 * k}px 0 ${22 * k}px`),
    // w 710, gap 84: ikinci oyun görselinin üst kenarı y 672; kesik çizgi (bu karede y 688–700) görselin arkasında kalır ve görsele
    // yuvarlak köşeden değil, sol kenarın düz kısmından girer
    land: { w: 710, bw: 10, rad: 40, gap: 84, u: 3.05 },
  },
};

// Zemin lekeleri ve kesik çizgi: tasarımın 2814x874 panoramasındaki yerleri, cihazın panoramasına ölçeklenir
// 24 Kasım 2026: üçüncü leke 200 birim sola (1300 → 1100): 5. karenin (uzman) dipnotu lekenin kenarına denk gelmesin, tek renk zeminde dursun (aşağıda denetlenir)
// 8 Aralık 2026: yeni görünümde zemin düz, leke yok (dipnot denetimi lekesiz de çalışır)
const BLOBS = [];
// 24 Kasım 2026: kesik çizgi yeni sıraya göre yeniden çizildi. Çizgi yalnız iki cihazın arasındaki boşlukta görünür (kare sınırının iki yanı);
// eski yol yeni sırada 4., 5. ve 6. karelerin kartlarının tam yanından geçiyor, kartın sağ kenarı ile karenin kenarı arasında yarım bir
// çizgi parçası kalıyordu. Yeni yol her sınırdan kartın üstünden ya da altından açık geçer (aşağıda denetlenir), 2. karede iki oyun
// görselinin arasından (etiketin altından) geçer; tepe ve dip noktaları cihazların arkasında. Düğümler (x, y, eğim), aradaki eğriler kübik:
// 2 Aralık 2026: 1206 düğümü 470 → 480 (iPad 3. karenin uzayan kartının altından), 2010 düğümü 522 → 546 (iPhone 5. karenin uzayan kartının altından).
// (300,456,-.12) (560,437,0) (880,595,0) (1206,480,-.3) (1400,430,0) (1608,520,.4) (1790,565,0) (2010,546,-.3) (2400,422,0) (2720,480,.25)
const PATH = 'M 300 456 C 387 446, 473 437, 560 437 C 667 437, 773 595, 880 595 C 989 595, 1097 513, 1206 480 C 1271 461, 1335 430, 1400 430 C 1469 430, 1539 492, 1608 520 C 1669 544, 1729 565, 1790 565 C 1863 565, 1937 568, 2010 546 C 2140 507, 2270 422, 2400 422 C 2507 422, 2613 453, 2720 480';
// Oyun görselleri iPad çekimi (2048×1536), liste panelinin 1240 px genişliğindeki kırpımı (x 100–1340), ölçek 1:1, WebP kalite 90 (method 6).
// 24 Kasım 2026: yeni çekim (beceri etiketi "Güç" artık oyunda yok; görselde de yok). Üst görsel: başlık + "Dişlerini fırçala" satırı (y 207–717, 1240×510);
//   ikinci satır ("Odanı topla") kırpımın dışında: oyunun kendi ekranında o satırın "Orta" etiketi taş simgesinin altında kalıyor. Üstteki
//   geliştirici düğmesi ("Ebeveyn (deneme)") de kırpımın dışında. Alt görsel: bekleyen adımlar + "Ailen bakıyor" satırı (y 572–1148, 1240×576),
//   satırın alt kenarı (gölgesiyle) y 555; kart o kenarın hemen altında, x 44–1000, nokta x 700.
const GAME = { w: 1240, h: 510, h2: 576, rowBottom: 555, cardL: 44, cardR: 1000, dotX: 700 };

function page(dev, meta) {
  const d = DEV[dev], z = d.z, n = FRAMES.length, PW = d.FW * n;
  const sx = PW / 2814, sy = d.FH / 874, sr = Math.sqrt(sx * sy);
  const k = d.scrW / d.pt; // CSS px / uygulama noktası
  const sbH = d.sbPt * k;
  const g = { k, X: (x) => d.scrX + d.bw + x * k, Y: (y) => d.scrY + d.bw + sbH + y * k, bottom: d.scrY + 2 * d.bw + sbH + d.ptH * k };
  let xy = 0;
  const scaled = PATH.replace(/-?\d+(\.\d+)?/g, (v) => (xy++ % 2 ? +v * sy : +v * sx).toFixed(1));
  const font = (w) => ['latin', 'latin-ext'].map((sub) => `@font-face{font-family:Poppins;font-style:normal;font-weight:${w};src:url('${url(path.join(FONTS, `poppins-${sub}-${w}-normal.woff2`))}') format('woff2');unicode-range:${sub === 'latin'
    ? 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
    : 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'}}`).join('\n');
  const px = (v) => `${+(v * z).toFixed(2)}px`;
  const U = (v) => `calc(${v} * var(--u))`; // kartın kendi ölçeği
  const css = `${[600, 700, 800].map(font).join('\n')}
*{box-sizing:border-box}
html,body{margin:0;background:#F7F7F8}
body{width:${PW}px;height:${d.FH}px;overflow:hidden;font-family:Inter,system-ui,sans-serif;color:#16113A;-webkit-font-smoothing:antialiased}
.pano{display:flex;position:relative;overflow:hidden;background:#F7F7F8;width:${PW}px;height:${d.FH}px}
.blob{position:absolute;border-radius:50%;z-index:0}
.line{position:absolute;left:0;top:0;z-index:1;pointer-events:none}
.fr{width:${d.FW}px;height:${d.FH}px;padding:${d.pad};display:flex;flex-direction:column;align-items:center;gap:${d.gap}px;position:relative;flex:none}
.h{margin:0;font-family:Poppins,sans-serif;font-weight:800;font-size:${d.h}px;line-height:1.1;letter-spacing:-0.015em;text-align:center;color:#171717;position:relative;z-index:2}
.s{margin:0;font-size:${d.s}px;line-height:1.42;text-align:center;max-width:${d.sMax}px;color:#5C5C5C;position:relative;z-index:2}
.h span,.s span{display:block}
.note{position:absolute;left:0;right:0;top:${g.bottom}px;bottom:0;margin:0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:${d.note}px;line-height:1.4;font-weight:500;color:#5C5C5C;z-index:2;white-space:nowrap}
.scr{position:absolute;left:${d.scrX}px;top:${d.scrY}px;width:${d.scrW + 2 * d.bw}px;border-radius:${d.rad}px;overflow:hidden;border:${d.bw}px solid #1C1C1E;background:#FFFFFF;z-index:2;box-shadow:0 ${px(18)} ${px(40)} rgba(0,0,0,.10),0 ${px(2)} ${px(6)} rgba(0,0,0,.05)}
.scr img{display:block;width:100%;height:auto}
.sb{display:flex;align-items:center;justify-content:space-between;font-weight:600;letter-spacing:-.2px;font-family:Inter,system-ui,sans-serif}
.land{position:absolute;width:${d.land.w + 2 * d.land.bw}px;border-radius:${d.land.rad}px;overflow:hidden;border:${d.land.bw}px solid #1C1C1E;z-index:2;box-shadow:0 ${px(18)} ${px(40)} rgba(0,0,0,.10),0 ${px(2)} ${px(6)} rgba(0,0,0,.05)}
.land img{display:block;width:100%;height:auto}
.tag{position:absolute;z-index:2;transform:translate(-50%,-50%);white-space:nowrap;font-size:${px(12)};font-weight:600;letter-spacing:.04em;padding:${px(5)} ${px(10)};border-radius:999px;background:#171717;color:#FFFFFF}
.dot{position:absolute;z-index:5;width:${px(18)};height:${px(18)};border-radius:50%;background:#171717;border:${px(3)} solid #FFFFFF;box-shadow:0 0 0 ${px(5)} rgba(23,23,23,.14)}
.zoom{position:absolute;z-index:4;display:flex;flex-direction:column;justify-content:center;background:#FFFFFF;border-radius:${U(20)};border:${U(1.5)} solid #171717;padding:${U(14)} ${U(16)};box-shadow:0 ${px(20)} ${px(44)} rgba(0,0,0,.18)}
.zoom.dark{background:#16113A}
.zoom p{margin:0}
.zt{font-family:Poppins,sans-serif;font-weight:700;font-size:${U(17)};line-height:1.3;color:#16113A;white-space:nowrap}
.zs{font-size:${U(12.5)};line-height:1.4;color:#5B5677;margin-top:${U(2)} !important;white-space:nowrap}
.ze{font-size:${U(11.5)};line-height:1.4;font-weight:600;color:#5B5677;margin-bottom:${U(2)} !important;white-space:nowrap}
.zl{font-size:${U(12.5)};line-height:1.45;color:#3D3858;margin-top:${U(3)} !important;text-wrap:balance}
.zl b{font-weight:600;color:#16113A}
.kv{display:flex;align-items:center;justify-content:space-between;gap:${U(10)}}
.bar{height:${U(7)};border-radius:999px;background:#E3E0F0;margin-top:${U(8)};overflow:hidden}
.bar i{display:block;height:100%;border-radius:999px;background:#16113A}
.zoom.compact{padding:${U(14)} ${U(14)}}.compact .zt{font-size:${U(16)}}
.row{display:flex;align-items:center;gap:${U(10)};padding:${U(7)} 0;border-bottom:${U(1)} solid #EEF0FB;font-size:${U(13.5)};line-height:1.35;color:#3D3858;white-space:nowrap}
.row.on{color:#16113A;font-weight:600;background:#E7F8EE;margin:0 ${U(-8)};padding:${U(7)} ${U(8)};border-radius:${U(10)};border-bottom:none}
.row:last-child{border-bottom:none}
.rows.two{display:grid;grid-template-columns:1fr 1fr;column-gap:${U(26)};margin-top:${U(4)}}
.rows.two .row:nth-last-child(-n+2){border-bottom:none}
.rows.two .row.on{margin:0 ${U(-8)}}
.ck{width:${U(18)};height:${U(18)};border-radius:${U(6)};border:${U(2)} solid #B9B5D6;flex:none;display:flex;align-items:center;justify-content:center;color:#FFFFFF}
.ck.y{background:#0FD354;border-color:#0FD354}
.ck .tick{width:${U(12)};height:${U(12)};margin:0}
.tick{display:inline-block;width:.95em;height:.95em;vertical-align:-.12em;margin-left:.1em}
.btns{display:flex;gap:${U(8)};margin-top:${U(10)}}
.btn{font-size:${U(13)};line-height:1.3;font-weight:600;padding:${U(8)} ${U(12)};border-radius:999px;border:${U(2)} solid #16113A;color:#16113A;background:#FFFFFF;white-space:nowrap;text-align:center}
.btn.p{background:#16113A;color:#FFFFFF}
.btns.eq .btn{flex:1}
.chip{display:inline-flex;align-items:center;gap:${U(5)};padding:${U(3)} ${U(10)} ${U(3)} ${U(3)};border-radius:999px;background:#F1F2F6;font-size:${U(12.5)};line-height:1.4;font-weight:700;color:#16113A;white-space:nowrap}
.chip .av{width:${U(20)};height:${U(20)};border-radius:50%;background:#FDE7EA;color:#C4283B;display:flex;align-items:center;justify-content:center;font-size:${U(11)}}
.chip .sun{width:${U(13)};height:${U(13)};margin-left:${U(3)}}
.days{display:flex;margin-top:${U(12)}}
.day{flex:1;display:flex;flex-direction:column;align-items:center;gap:${U(7)};min-width:0}
.dn{font-size:${U(13)};line-height:1.4;font-weight:600;color:#5B5677;white-space:nowrap}
.dn.today{color:#16113A;font-weight:800}
.pie{width:${U(25)};height:${U(25)};display:block;flex:none;border-radius:50%;background:conic-gradient(#16113A 0 var(--p),#DDE1EC var(--p) 100%)}
.dc{font-size:${U(14)};line-height:1.4;font-weight:300;color:#16113A;letter-spacing:.01em;font-variant-numeric:tabular-nums;white-space:nowrap}
.up{margin-top:${U(14)} !important;align-self:flex-start;font-size:${U(12.5)};line-height:1.4;font-weight:700;color:#2F7D4A;background:#E6F4EA;border-radius:${U(10)};padding:${U(5)} ${U(10)};text-wrap:balance}`;

  const blobs = BLOBS.map(([s, l, t, c]) => `<span class="blob" style="width:${s * sr}px;height:${s * sr}px;left:${l * sx}px;top:${t * sy}px;background:${c}"></span>`).join('');
  const line = `<svg class="line" width="${PW}" height="${d.FH}" viewBox="0 0 ${PW} ${d.FH}"><path d="${scaled}" fill="none" stroke="#8E8E93" stroke-width="${3 * z}" stroke-dasharray="${12 * z} ${14 * z}" opacity="0.45"/></svg>`;
  const places = [];
  const frames = FRAMES.map((f, i) => {
    let mid, pl;
    if (f.game) {
      // İki oyun görseli; ilki öteki karelerdeki ekranlarla aynı hizada başlar. Kart ikinci görselde büyüttüğü satırın hemen altında:
      // liste panelinin boş alt kenarını örter, sağdaki "Oyun görevleri" paneline ve hiçbir satıra değmez.
      const L = d.land, lx = (d.FW - L.w - 2 * L.bw) / 2, lh = L.w * GAME.h / GAME.w + 2 * L.bw, y2 = d.scrY + lh + L.gap, s = L.w / GAME.w;
      mid = `<div class="land" style="left:${lx}px;top:${d.scrY}px"><img src="${url(path.join(IMG, 'oyun-maceralar.webp'))}" alt="Moyo Oyun adım listesi"></div>
<span class="tag" style="left:${d.FW / 2}px;top:${d.scrY + lh + L.gap / 2}px">Moyo Oyun ekranı</span>
<div class="land" style="left:${lx}px;top:${y2}px"><img src="${url(path.join(IMG, 'oyun-onay-bekliyor.webp'))}" alt="Moyo Oyun onay bekleyen adım"></div>`;
      pl = { l: lx + L.bw + GAME.cardL * s, r: lx + L.bw + GAME.cardR * s, topPx: y2 + L.bw + GAME.rowBottom * s, u: L.u, dotPx: ['top', lx + L.bw + GAME.dotX * s] };
    } else {
      const file = path.join(REAL, dev, `${f.shot}.png`);
      const [bg, dark] = topColor(file);
      TOP[f.shot] = [bg, dark === '1' ? '#FFFFFF' : '#0F1B3D'];
      mid = `<div class="scr">${d.sb(k, f.shot)}<img src="${url(file)}" alt="${f.alt}"></div>`;
      const p = f.place[dev](meta[f.shot], g);
      pl = { ...p, topPx: p.top == null ? null : g.Y(p.top), bottomPx: p.out != null ? g.bottom + p.out : p.bottom != null ? g.Y(p.bottom) : null,
        dotPx: p.dot[0] === 'left' ? ['left', g.Y(p.dot[1])] : [p.dot[0], g.X(p.dot[1])] };
    }
    places.push(pl);
    const card = `<div class="zoom${f.dark ? ' dark' : ''}${f.cls ? ' ' + f.cls : ''}" style="left:${pl.l}px;width:${pl.r - pl.l}px;--u:${pl.u}px" data-u="${pl.u}" data-top="${pl.topPx ?? ''}" data-bottom="${pl.bottomPx ?? ''}" data-align="${pl.align || ''}" data-dot="${pl.dotPx.join(',')}">${f.card(f.game ? null : meta[f.shot], dev)}</div>`;
    const lines = (a) => a.map((t) => `<span>${t}</span>`).join('');
    const note = f.note ? `<p class="note"><span>${f.note}</span></p>` : '';
    return `<div class="fr"><p class="h">${lines(f.h)}</p><p class="s">${lines(f.s)}</p>${mid}<span class="dot"></span>${card}${note}</div>`;
  }).join('\n');

  // Kart ölçeği: üstü ve altı belli kartta, içerik taşmadan sığan en büyük ölçek. Sonra nokta kartın kenarına oturur.
  const script = `document.fonts.ready.then(() => {
  document.querySelectorAll('.fr').forEach((fr) => {
    const card = fr.querySelector('.zoom'), dot = fr.querySelector('.dot'), q = card.dataset;
    const [edge, pos] = q.dot.split(',');
    const over = () => [...card.querySelectorAll('.zt,.zs,.ze,.row,.btns,.kv,.chip,.day,.up')].some((e) => e.scrollWidth > e.clientWidth + 0.5);
    let top = q.top === '' ? null : +q.top;
    if (q.bottom !== '') {
      const H = +q.bottom - top;
      let u = +q.u;
      for (; u > 0.5; u -= 0.01) { card.style.setProperty('--u', u + 'px'); if (card.offsetHeight <= H && !over()) break; }
      card.dataset.fit = u.toFixed(2);
      card.style.height = H + 'px';
    }
    if (q.align) { const a = card.querySelector(q.align); top = +pos - (a.offsetTop + a.offsetHeight / 2) - card.clientTop; }
    card.style.top = top + 'px';
    const r = dot.offsetWidth / 2;
    const cx = edge === 'left' ? card.offsetLeft : +pos, cy = edge === 'left' ? +pos : edge === 'top' ? top : top + card.offsetHeight;
    dot.style.left = (cx - r) + 'px'; dot.style.top = (cy - r) + 'px';
  });
  document.body.dataset.ready = '1';
});`;
  const circles = BLOBS.map(([s, l, t]) => ({ cx: l * sx + s * sr / 2, cy: t * sy + s * sr / 2, r: s * sr / 2 }));
  return { g, places, circles, html: `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Moyo A Döngü ${dev}</title><style>${css}</style></head>
<body><div class="pano">${blobs}${line}${frames}</div><script>${script}</script></body></html>` };
}

(async () => {
  const which = process.argv.slice(2).length ? process.argv.slice(2) : ['iphone', 'ipad'];
  const b = await chromium.launch();
  for (const dev of which) {
    const d = DEV[dev], meta = metaOf(dev);
    const { g, places, circles, html } = page(dev, meta);
    const file = path.join(OUT, `panorama-${dev}.html`);
    fs.writeFileSync(file, html);
    const p = await b.newPage({ viewport: { width: d.FW * FRAMES.length, height: d.FH }, deviceScaleFactor: d.dpr });
    await p.goto(url(file));
    await p.waitForFunction(() => document.body.dataset.ready === '1');
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await p.waitForTimeout(500);
    const bad = [], N0 = (v) => v;
    // Denetim 1: Poppins (latin-ext dahil) yüklendi mi, kart metni taşmıyor mu, kartlar karenin içinde mi, başlıklar ve ekranlar hizalı mı
    const lay = await p.evaluate(() => {
      const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, x2: r.right, y2: r.bottom }; };
      const tr = document.fonts.check('800 31px Poppins', 'ığşİçöü');
      const over = [...document.querySelectorAll('.zoom .zt,.zoom .zs,.zoom .ze,.zoom .row,.zoom .btns,.zoom .kv,.zoom .chip,.zoom .day,.zoom .up,.zoom')].filter((e) => e.scrollWidth > e.clientWidth + 1 || (e.classList.contains('zoom') && e.scrollHeight > e.clientHeight + 1))
        .map((e) => `${e.className} ${e.scrollWidth}>${e.clientWidth} ${e.scrollHeight}>${e.clientHeight} ${e.textContent.trim().slice(0, 30)}`);
      const frames = [...document.querySelectorAll('.fr')].map((fr) => {
        const card = fr.querySelector('.zoom'), dot = fr.querySelector('.dot'), dev = fr.querySelector('.scr') || fr.querySelector('.land');
        const texts = [...card.querySelectorAll('[data-t]')].map((e) => e.textContent);
        const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT); let loose = '';
        for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('[data-t]')) loose += n.textContent;
        const lines = (e) => Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight));
        // Başlık ve alt başlık satırları elle bölünür: her parça tek satır kalmalı (wrap: kendiliğinden bölünen parça), kareden taşmamalı
        const parts = (sel) => [...fr.querySelectorAll(sel + ' > span')].map((e) => { const rg = document.createRange(); rg.selectNodeContents(e); const b = rg.getBoundingClientRect(); return { n: lines(e), x: b.left, x2: b.right }; });
        const note = fr.querySelector('.note > span');
        return { fr: R(fr), card: R(card), dot: R(dot), dev: R(dev), h: R(fr.querySelector('.h')), s: R(fr.querySelector('.s')), hl: lines(fr.querySelector('.h')), sl: lines(fr.querySelector('.s')),
          hp: parts('.h'), sp: parts('.s'), note: note ? { ...R(note), n: lines(note), text: note.textContent } : null,
          fit: card.dataset.fit || card.dataset.u, texts, loose: loose.replace(/[\s·:]/g, '') };
      });
      // Kesik çizginin noktaları (2 px arayla), panorama px
      const pth = document.querySelector('.line path'), len = pth.getTotalLength(), path = [];
      for (let q = 0; q <= len; q += 2) { const pt = pth.getPointAtLength(q); path.push([pt.x, pt.y]); }
      return { tr, over, frames, path };
    });
    if (!lay.tr) bad.push('Poppins Türkçe harfler yüklenmedi');
    if (lay.over.length) bad.push(`kart metni taşıyor: ${JSON.stringify(lay.over)}`);
    const k = g.k;
    lay.frames.forEach((F, i) => {
      const f = FRAMES[i], name = `${dev} kare ${i + 1}`, ox = i * d.FW;
      if (F.card.x < F.fr.x + 2 || F.card.x2 > F.fr.x2 - 2 || F.card.y2 > F.fr.y2 - 2 || F.dev.y2 > F.fr.y2 - 2) bad.push(`${name}: kart ya da ekran karenin dışında`);
      if (Math.abs(F.dev.y - d.scrY) > 0.5) bad.push(`${name}: ekran üst kenarı ${F.dev.y} (beklenen ${d.scrY})`);
      if (F.hl !== lay.frames[0].hl || Math.abs(F.h.y - lay.frames[0].h.y) > 0.5 || Math.abs(F.s.y - lay.frames[0].s.y) > 0.5) bad.push(`${name}: başlık hizası farklı (${F.hl} satır)`);
      if (F.s.y2 > d.scrY - 12 * d.z) bad.push(`${name}: alt başlık ekrana çok yakın`);
      // Başlık en çok 2, alt başlık en çok 3 satır; elle bölünen her parça tek satır; yazı karenin kenarına en az 16z px uzak
      if (F.hl > 2 || F.hp.some((q) => q.n !== 1)) bad.push(`${name}: başlık ${F.hl} satır (en çok 2; parçalar ${F.hp.map((q) => q.n).join('+')})`);
      if (F.sl > 3 || F.sp.some((q) => q.n !== 1)) bad.push(`${name}: alt başlık ${F.sl} satır (en çok 3; parçalar ${F.sp.map((q) => q.n).join('+')})`);
      if (F.sl !== lay.frames[0].sl) bad.push(`${name}: alt başlık satır sayısı farklı (${F.sl})`);
      if ([...F.hp, ...F.sp].some((q) => q.x < F.fr.x + 16 * d.z || q.x2 > F.fr.x2 - 16 * d.z)) bad.push(`${name}: başlık ya da alt başlık karenin kenarına çok yakın`);
      // Dipnot: tek satır, cihazın altında (en az 8z px boşluk), karenin içinde (alttan ve yanlardan en az 8z px), kartın dışında
      if (!!f.note !== !!F.note) bad.push(`${name}: dipnot ${f.note ? 'çizilmedi' : 'beklenmiyordu'}`);
      if (F.note) {
        const N = F.note, m = 8 * d.z;
        if (N.text !== f.note) bad.push(`${name}: dipnot metni farklı: "${N.text}"`);
        if (N.n !== 1) bad.push(`${name}: dipnot ${N.n} satır`);
        if (N.y < F.dev.y2 + m) bad.push(`${name}: dipnot cihaza çok yakın (${(N.y - F.dev.y2).toFixed(1)} px)`);
        if (N.y2 > F.fr.y2 - m || N.x < F.fr.x + m || N.x2 > F.fr.x2 - m) bad.push(`${name}: dipnot karenin dışında ya da kenarına çok yakın`);
        if (!(N.x2 <= F.card.x - m || N.x >= F.card.x2 + m || N.y2 <= F.card.y - m || N.y >= F.card.y2 + m)) bad.push(`${name}: dipnot karta değiyor`);
        // Dipnot tek renk zeminde: hiçbir lekenin kenarı dipnotun (m px paylı) kutusundan geçmez (kutu ya tümüyle lekenin içinde ya tümüyle dışında)
        circles.forEach((c, j) => {
          const near = Math.hypot(Math.max(N.x - m - c.cx, 0, c.cx - N.x2 - m), Math.max(N.y - m - c.cy, 0, c.cy - N.y2 - m));
          const far = Math.hypot(Math.max(c.cx - N.x + m, N.x2 + m - c.cx), Math.max(c.cy - N.y + m, N.y2 + m - c.cy));
          if (near < c.r && far > c.r) bad.push(`${name}: dipnot ${j + 1}. zemin lekesinin kenarına denk geliyor`);
        });
      }
      if (F.loose) bad.push(`${name}: kartta doğrulanmamış metin "${F.loose}"`);
      // Kesik çizgi: iki cihazın arasındaki boşlukta (bu karenin cihazının sağ kenarından sonraki karenin cihazına kadar) kartın yanından geçmez:
      // kart boşluğa taşıyorsa çizgi kartın tümüyle üstünde ya da altında kalır (en az 10z px); kartın kenarında yarım çizgi parçası olmaz. Dipnotun üstünden de geçmez.
      const next = lay.frames[i + 1], pm = 10 * d.z;
      if (next && F.card.x2 > F.dev.x2 + 1) {
        const hit = lay.path.filter(([x, y]) => x >= F.dev.x2 && x <= next.dev.x && y > F.card.y - pm && y < F.card.y2 + pm);
        if (hit.length) bad.push(`${name}: kesik çizgi kartın yanından geçiyor (y ${Math.round(hit[0][1])}, kart ${Math.round(F.card.y)}–${Math.round(F.card.y2)})`);
      }
      if (F.note && lay.path.some(([x, y]) => x > F.note.x - pm && x < F.note.x2 + pm && y > F.note.y - pm && y < F.note.y2 + pm)) bad.push(`${name}: kesik çizgi dipnotun üstünden geçiyor`);
      const sq = f.game ? null : meta[f.shot].squeezed;
      F.texts.forEach((t) => { if (f.game ? !GAME_TEXT.includes(t) : !sq.includes(t.replace(/\s+/g, ''))) bad.push(`${name}: kart metni ekranda yok: "${t}"`); });
      const info = [`u=${F.fit}`, `kart ${Math.round(F.card.x2 - F.card.x)}x${Math.round(F.card.y2 - F.card.y)}`, JSON.stringify(F.texts)];
      info.unshift(`başlık ${F.hl} satır en geniş ${Math.round(Math.max(...F.hp.map((q) => q.x2 - q.x)))} px`, `alt başlık ${F.sl} satır ${Math.round(Math.max(...F.sp.map((q) => q.x2 - q.x)))} px, ekrana ${(d.scrY - F.s.y2).toFixed(1)} px`);
      if (F.note) info.push(`dipnot ${Math.round(N0(F.note.x2 - F.note.x))} px geniş, cihazın ${(F.note.y - F.dev.y2).toFixed(1)} px altında, kare altına ${(F.fr.y2 - F.note.y2).toFixed(1)} px`);
      if (!f.game) {
        // Denetim 2: kartın altındaki her öğe ya tümüyle örtülü ya tümüyle görünür; nokta yazıya ya da simgeye binmiyor
        const pl = places[i];
        const c = { x: (F.card.x - ox - g.X(0)) / k, x2: (F.card.x2 - ox - g.X(0)) / k, y: (F.card.y - g.Y(0)) / k, y2: (F.card.y2 - g.Y(0)) / k };
        if (c.y < 0) bad.push(`${name}: kart durum çubuğuna taşıyor`);
        const dc = { x: ((F.dot.x + F.dot.x2) / 2 - ox - g.X(0)) / k, y: ((F.dot.y + F.dot.y2) / 2 - g.Y(0)) / k, r: (F.dot.x2 - F.dot.x) / 2 / k + 1 };
        let covered = 0;
        for (const it0 of meta[f.shot].items) {
          if (it0.x2 <= 0 || it0.x >= d.pt || it0.y2 <= 0 || it0.y >= d.ptH) continue;
          // Çekim ekranın kenarında kırpılır: ekranın dışına taşan kutunun yalnız görünen parçası sayılır (2 Aralık 2026)
          const it = { ...it0, x: Math.max(it0.x, 0), x2: Math.min(it0.x2, d.pt), y: Math.max(it0.y, 0), y2: Math.min(it0.y2, d.ptH) };
          it.w = it.x2 - it.x; it.h = it.y2 - it.y;
          const lab = `${it.k} "${it.t || it.l || it.c || ''}" [${Math.round(it.x)}–${Math.round(it.x2)}, ${Math.round(it.y)}–${Math.round(it.y2)}]`;
          if (it.k !== 'b') { // nokta
            const nx = Math.max(it.x, Math.min(dc.x, it.x2)), ny = Math.max(it.y, Math.min(dc.y, it.y2));
            const inCard = it.x >= c.x - 0.5 && it.x2 <= c.x2 + 0.5 && it.y >= c.y - 0.5 && it.y2 <= c.y2 + 0.5;
            if (!inCard && (nx - dc.x) ** 2 + (ny - dc.y) ** 2 < dc.r ** 2) bad.push(`${name}: nokta öğenin üstünde: ${lab}`);
          }
          if (it.k === 'b' && (it.h >= 240 || it.w >= d.pt * 0.97)) continue; // ekran zemini, büyük kap
          const inside = it.x >= c.x - 0.5 && it.x2 <= c.x2 + 0.5 && it.y >= c.y - 0.5 && it.y2 <= c.y2 + 0.5;
          if (inside) {
            // Kartın köşeleri yuvarlak: köşeye denk gelen öğe köşeden görünmesin. Öğenin kendi köşe yarıçapı hesaba katılır
            // (br: zeminli kutu; kare simge ve avatarlar daire; yazıda satır boşluğu kadar pay).
            const R = 20 * +F.fit / k, br = it.k === 'b' ? it.br || 0 : it.k === 'g' && Math.abs(it.w - it.h) < 2 ? it.w / 2 : 0, pad = it.k === 't' ? Math.min(2, it.h / 4) : 0;
            const out = [[it.x + br + pad, it.y + br + pad], [it.x2 - br - pad, it.y + br + pad], [it.x + br + pad, it.y2 - br - pad], [it.x2 - br - pad, it.y2 - br - pad]].some(([ax, ay]) => {
              const cx = ax < c.x + R ? c.x + R : ax > c.x2 - R ? c.x2 - R : null, cy = ay < c.y + R ? c.y + R : ay > c.y2 - R ? c.y2 - R : null;
              return cx != null && cy != null && Math.hypot(ax - cx, ay - cy) + br > R + 0.5;
            });
            if (out) bad.push(`${name}: öğe kartın yuvarlak köşesinden görünüyor: ${lab}`);
            covered++; continue;
          }
          // Tümüyle görünen öğe karta yapışık olmasın (en az 2 nokta boşluk); kartın büyüttüğü listenin satır zeminleri hariç
          if (!(it.k === 'b' && pl.free && pl.free(it)) && !(it.x2 <= c.x - 2 || it.x >= c.x2 + 2 || it.y2 <= c.y - 2 || it.y >= c.y2 + 2)) { bad.push(`${name}: kart öğeye değiyor ya da yarım kapatıyor: ${lab}`); continue; }
        }
        info.push(`örtülen öğe ${covered}`, `kart nokta [${Math.round(c.x)}–${Math.round(c.x2)}, ${Math.round(c.y)}–${Math.round(c.y2)}]`);
      }
      console.log(' ', name, info.join(' · '));
    });
    if (bad.length) { console.log(bad.map((x) => '✗ ' + x).join('\n')); process.exitCode = 1; }
    await p.screenshot({ path: path.join(OUT, `panorama-${dev}.png`), fullPage: false });
    await p.close();
    console.log(bad.length ? '✗' : '✓', dev);
  }
  await b.close();
})();
