> **Yeni görünüm çizim brifi (7 Aralık 2026).** Tasarım tuvali: https://claude.ai/artifact/XePYpZc2Ra4QGaHuqEgG2g (Design türü). Aşağıda adı geçen `*.dc.html` dosyaları tuvaldeki çizimlerdir; depoda değil, tuvalde `project/<ad>` yolundadır (Artifact aracıyla `read` + `path`). Bu brif çizim içindir; ürün kodu için ölçü, renk ve karar kaynağıdır. Kararların özeti `CLAUDE.md` "Yeni görünüm" maddelerinde.

# Moyo Mercek · Yeni görünüm · 4. tur brifi ("önce içerik")

Bu brif tasarım tuvali için çizim brifidir. Ürün koduna dokunulmaz. Çizimler `.dc.html` dosyalarıdır
(klasör: `project/ (tuvalde) `).

## Neden (kullanıcının 7 Aralık isteği)

1. Çekmece açılınca **kararma olmasın**; 1. turdaki gibi sayfa sağa kaysın (`Main.dc.html` biçimi).
2. Çekmece odak olmasın. Örnek: Claude uygulaması açılınca ana kullanım yeri (sohbet) gelir; çekmece yalnız
   başka yere geçmek, ayar ve liste için. Mercek'te ana kullanım yeri **danışanın sayfasıdır**.
   Uygulama açılınca danışanın sayfası gelsin; çekmece yalnız danışan değiştirmek, Takvim ve Hesap için.
3. Henüz danışan yokken ne gösterilecek? İki seçenek çizilecek: **E1 örnek aile açılır**, **E2 davet ekranı açılır**.

## Değişmeyenler (3. tur tokenleri; aynen kullan)

- Sayfa zemini `#F7F7F8`; iç dolgu `#EFEFF0`; kart `background:#FFFFFF;border-radius:16px;box-shadow:0 1px 2px rgba(0,0,0,0.06)`;
  ince çizgi `1px solid #EBEBEC`; yazı `#171717` / ikincil `#5C5C5C`; arayüz siyahı `#171717` (lacivert `#0F1B3D` YOK);
  yüzen gölge `0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)`.
- Veri renkleri (yalnız veride): yeşil `#2F7D4A` / `#E6F4EA`, sarı `#9A6B00` / `#FFF3D6`, gri `#5C5C5C` / `#EFEFF0`.
- Yazı tipi Inter; gövde 17 px, ikincil 15 / 13 px; kök `font-size: 17px; line-height: 1.3`.
- Telefon çerçevesi 390 × 844; kök `<div style="position: relative; width: 390px; height: 844px; overflow: hidden; …">`.
- Kullanılmayacak renkler: `#F4F4F5`, `#FAFAFA`, `#0F1B3D`.
- Kişiler: uzman **Elif Demir** (ED), danışanlar **Nazlı Yılmaz** (NY, ebeveyn Ayşe), **Ege Kaya** (EK), **Defne Arslan** (DA),
  **Kerem Tunç** (KT). Örnek aile: **Deniz** (D). Bugün 7 Aralık 2026 Pazartesi; bugün 2 seans.

## Dosya biçimi kuralları (zorunlu)

- İskeleti var olan bir dosyadan birebir al (ör. `R3-Cekmece.dc.html`): `<!doctype html>`, `<script src="./support.js"></script>`,
  `<x-dc>`, `<helmet>` (Inter bağlantısı + aynı `<style>`), tek kök `<div>`, sonda
  `<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>` + `class Component extends DCLogic { renderVals() { return {}; } }`.
- Yalnız satır içi stil. Kendinden kapanan etiket yok (`<span></span>`, `<path …></path>`). Dosyada **tek `<h1>`**.
- Gerçek `<button>` / `<a>`; simge düğmelerinde `aria-label`. Kontrast en az 4,5:1 (gri yazı `#5C5C5C`, daha açığı yok).
- Sahte durum çubuğu (saat, pil), emoji, data URI, iframe yok.
- Bağlantılar yalnız var olan dosyalara: `R4-*.dc.html` ve `R3-Danisanlar.dc.html`, `R3-TakvimListe.dc.html`, `R3-Hesap.dc.html`.
- **Çizimi çalıştırma, ekran görüntüsü alma, yayınlama, git yok.** Yalnız Write / Edit ile dosya yaz. Yerleşimi hesapla
  (yükseklik toplamı 844'ü aşmasın; alttaki yüzen öğelerle üst üste binme olmasın).

## Bağlayıcı ortak parça 1: çekmece AÇIK biçimi (sayfa sağa kayar, kararma yok)

Başvuru dosyası: **`R3-Cekmece.dc.html`** (bugün düzeltildi; birebir bu biçim). Özeti:

- Kök zemin `#FFFFFF` (çekmece yüzeyi; düz, köşesiz, gölgesiz).
- `<nav aria-label="Ana menü">` sol 0, genişlik 336 px (ekranın %86'sı), `padding: 20px 16px 0 24px`.
  Sıra: "moyo Mercek" yazısı (`<h1>`) + sağda arama düğmesi → ana satırlar (Danışanlar, Takvim) → "Hızlı erişim"
  başlık düğmesi (`aria-expanded`) + danışan satırları → "Daha fazla" → altta beyaza solan şerit, hesap hapı (sol 16, alt 24),
  siyah "+" (sol 260, alt 24, 52 px, `aria-label="Aileyi davet et"`).
- **Kayan sayfa** `</nav>`'dan sonra: `<a href="…" aria-label="Çekmeceyi kapat" style="position: absolute; left: 336px; top: 0;
  width: 390px; height: 844px; display: block; background: #F7F7F8; border-radius: 36px 0 0 36px;
  box-shadow: -6px 0 24px rgba(0,0,0,.08), -1px 0 0 rgba(0,0,0,.04)">` içinde o sayfanın sadeleştirilmiş şekilleri
  (sol 16'da 44 px beyaz yuvarlak menü düğmesi + kart dikdörtgenleri; yazı yok). Görünen şerit 54 px.
- **Hiçbir yerde karartma / perde (`rgba(0,0,0,…)` dolgulu tam ekran katman) yok.**

## Bağlayıcı ortak parça 2: çekmece KAPALI iken sayfanın üst çubuğu

`<header style="display: flex; align-items: center; justify-content: space-between; height: 44px">` (sayfa `padding: 20px 16px 0`):

- Sol: **menü düğmesi** (geri oku YOK; danışan sayfasında da menü düğmesi):
  `<a href="R4-….dc.html" aria-label="Menüyü aç" style="position: relative; flex: 0 0 44px; height: 44px; border-radius: 22px; background: #FFFFFF; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)">`
  simge: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#171717" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16"></path><path d="M4 16h11"></path></svg>`.
  Başka danışanda yeni kayıt varsa düğmenin sağ üst köşesinde 10 px siyah nokta (2 px beyaz çerçeve):
  `<span style="position: absolute; right: 1px; top: 1px; width: 10px; height: 10px; border-radius: 5px; background: #171717; box-shadow: 0 0 0 2px #FFFFFF"></span>`
  ve `aria-label="Menüyü aç, başka danışanda yeni kayıt var"`.
- Orta: sayfanın adı (danışan sayfasında ad + küçük aşağı ok; `A-Rutin.dc.html` başlığındaki gibi).
- Sağ: zil düğmesi (44 px beyaz yuvarlak; `A-Rutin.dc.html`'deki gibi).

## Çizilecek dosyalar

### Ajan 1

**`R4-Danisan.dc.html`** · "Açılış: danışan sayfası, çekmece kapalı". Temel: `A-Rutin.dc.html` (danışan › Rutin). Değişiklikler:
- Zemin `#F7F7F8`. Sol üstte geri oku yerine ortak parça 2'deki **menü düğmesi + siyah nokta**, bağlantı `R4-Cekmece.dc.html`.
- Ortada "Nazlı Yılmaz" + ok (tek `<h1>` burada), sağda zil.
- "Sıradaki seans" şeridi, "Önerdiklerin (1)" / "Aileye öner" düğmeleri, rutin kartları ve alttaki yüzen bölüm çubuğu
  (Rutin · Davranış · Özet · Notlar; Rutin seçili) `A-Rutin.dc.html`'deki gibi kalır.
- `A-*.dc.html` dosyalarına bağlantı kalmasın (şerit `<a>` ise `<button>` yap ya da `href`'i kaldırma yerine düğmeye çevir).

**`R4-Cekmece.dc.html`** · "Çekmece açık: danışan sayfası sağa kayar". Temel: `R3-Cekmece.dc.html`. Değişiklikler:
- Kayan sayfa = danışan sayfasının şekilleri (menü düğmesi; 76 px'te 80 px yüksek şerit kartı; iki hap düğme; rutin kartları),
  bağlantı `R4-Danisan.dc.html`.
- "Danışanlar" satırı artık seçili DEĞİL (gri dolgu ve `aria-current` kalkar, yazı 400); bağlantısı `R3-Danisanlar.dc.html`. Sayı (4) kalır.
- "Hızlı erişim"de **Nazlı Yılmaz satırı seçili**: `aria-current="page"`, gri hap dolgu `#EFEFF0` (satır -12 / -8 px taşan,
  `border-radius: 14px`, ana satırlarla aynı hizada), ad 600. Bağlantı `R4-Danisan.dc.html`.
  Ege Kaya satırında "yeni kayıt" noktası (8 px siyah, `aria-label="Yeni kayıt var"`) kalır; Nazlı'da nokta yok (açık olan o).
- Takvim → `R3-TakvimListe.dc.html`; hesap hapı → `R3-Hesap.dc.html`. Başka `R3-` bağlantısı yok.

### Ajan 2

**`R4-BosOrnek.dc.html`** · "Danışan yok · E1: örnek aile açılır". Temel: `A-Rutin.dc.html` düzeni.
- Zemin `#F7F7F8`. Üst çubuk (ortak parça 2): menü düğmesi (nokta yok) → `R4-BosCekmece.dc.html`; ortada
  "Deniz" + yanında küçük gri etiket **"Örnek"** (12 px / 600, `#5C5C5C`, dolgu `#EFEFF0`, hap); sağda zil (rozetsiz).
- Üst çubuğun altında **davet kartı** (beyaz kart, iç boşluk 16): başlık "Bu bir örnek aile" (15 / 600), altında
  "Sayılar örnektir. İlk aileni davet edince burada onun sayfası açılır." (13 px, `#5C5C5C`); altında tam genişlik siyah
  düğme "İlk aileni davet et" (48 px, radius 24, beyaz yazı 15 / 600); onun altında ortalı yazı düğmesi "Kısa turu başlat"
  (15 / 600, siyah, zemin yok, 40 px yüksek).
- "Sıradaki seans" şeridi YOK (örnek ailede seans yok).
- Altında gerçek sayfayla aynı düzen: "Önerdiklerin (1)" / "Aileye öner" düğmeleri ve rutin kartları. Rutinler:
  "Sabah rutini" (4 adım, her gün) açık kart ve "Sakin bir akşam" (3 adım, her gün) kapalı kart; sayılar `A-Rutin`'deki
  düzenle, uydurma ama tutarlı (ör. son 7 gün %82; ilk 4 hafta %61 → son 4 hafta %84).
- Altta yüzen bölüm çubuğu (Rutin · Davranış · Özet · Notlar) aynen.
- Sığmayan kart çerçevenin altından kesilebilir; yüzen çubuğun üstüne yazı binmesin diye son kartın altı çubuğun arkasında kalabilir.

**`R4-BosDavet.dc.html`** · "Danışan yok · E2: davet ekranı açılır".
- Zemin `#F7F7F8`. Üst çubuk: yalnız solda menü düğmesi (nokta yok) → `R4-BosCekmece.dc.html`; sağda zil (rozetsiz); ortası boş.
- `<h1>` "İlk aileni davet et" (28 px / 700, `letter-spacing: -0.02em`, üstten 20 px boşluk); altında
  "Aile daveti kabul edince çocuğun sayfası burada açılır." (15 px, `#5C5C5C`).
- Beyaz kart, üç numaralı adım (28 px yuvarlak `#EFEFF0` içinde 13 / 600 sayı; adımlar arası ince çizgi):
  1 "Ebeveynin adını ve e-postasını yaz" / "Davet e-postası senin adına gider."
  2 "Aile Moyo'yu kurar, paylaşımı onaylar" / "Paylaşımı istediği an durdurabilir."
  3 "Çocuğun sayfası burada açılır" / "Rutinler, davranış kayıtları ve seanslar tek yerde."
  (başlık 15 / 600, açıklama 13 px `#5C5C5C`).
- Tam genişlik siyah düğme "Aileyi davet et" (52 px, radius 26, sol başında "kişi ekle" simgesi).
- Altında beyaz kart-satır (bağlantı → `R4-BosOrnek.dc.html`, yükseklik ~72): 40 px gri yuvarlak "D", "Önce nasıl göründüğüne bak" (15 / 600),
  altında "Deniz · örnek aile · 9 haftalık örnek veri" (13 px, `#5C5C5C`), sağda ok.
- Altta yüzen bölüm çubuğu YOK (danışan sayfası değil). Ekranın altı boş kalabilir.

**`R4-BosCekmece.dc.html`** · "Danışan yok · çekmece açık". Temel: `R3-Cekmece.dc.html` (ortak parça 1).
- Kayan sayfa = E1 sayfasının şekilleri (menü düğmesi; üstte ~170 px davet kartı; iki hap; rutin kartı), bağlantı `R4-BosOrnek.dc.html`.
- Ana satırlar: "Danışanlar" sayı **0** (seçili değil, bağlantısız `<a>` yerine `<button>` olabilir), "Takvim" sağında "Seans yok"
  (bağlantı `R3-TakvimListe.dc.html` VERME; `<button>` yap).
- "Hızlı erişim" açık: tek satır **Deniz** (gri yuvarlak "D") + sağında gri "Örnek" etiketi; satır seçili (`aria-current="page"`,
  `#EFEFF0` hap dolgu), bağlantı `R4-BosOrnek.dc.html`. Altında kesikli çerçeveli satır (yükseklik 48, `border: 1px dashed #C9C9CC`,
  radius 14, sol başında "+" simgesi): "Aileyi davet et" (`<button>`).
- "Daha fazla": yalnız "Nasıl kullanılır?".
- Hesap hapı: "Elif Demir" / "Bireysel hesap · Ücretsiz" (`<button>` ya da `<a href="R3-Hesap.dc.html">`); siyah "+" kalır.

## Teslim notu (kısa)

Her dosya için: yazıldı mı, dikey yerleşim hesabı (önemli öğelerin top / height değerleri), brifteki hangi noktadan saptın ve neden.
Statik denetimi çalıştır ve sonucunu yaz:
`python3 -I docs/tasarim/ check_r3.py project (tuvalde) 'R4-*.dc.html'`
(başka ajanın henüz yazmadığı dosyaya giden bağlantı "kırık" görünebilir; yalnız kendi dosyalarındaki öteki sorunları düzelt).
