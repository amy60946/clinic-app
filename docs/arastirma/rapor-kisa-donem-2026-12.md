# Rapor: kısa dönemde (2 hafta) ne gösterilmeli?

15 Aralık 2026 · Moyo Mercek · araştırma ve öneri (ürün kodu değişmedi). Önizleme: `tools/tasarim-alternatif/rapor-kisa-donem.html` (örnek veri, Deniz).

Kullanıcının soruları: rutin adımlarında %0 / %50 / %100 gösterimi 2 haftada günlük yapılabilir mi; 2 hafta seçilince bütün gösterimler 14 günlük günlük baza çekilse; 2, 3 ve 4. bölümlerde neden veri yok; 4b veri kiti test hesabında neden görünmüyor.

## Kısa cevap

- **Çizgiler zaten günlük.** Bölüm 1 (hedef davranış) ve bölüm 2'nin rutin çizgisi 14 Aralık kuralıyla (ortak `rapor.md` §2.5) 2 haftada gün ekseninde çiziliyor.
- **Boş kalan yerlerin nedeni eksen değil, en az kayıt eşikleri.** Adım dambılı, zaman dağılımı, strateji ve tepki, veri kiti: hepsi bir eşiğin altında tek satıra ya da "az veri"ye düşüyor (aşağıda bölüm bölüm).
- **Önerim: eşikleri düşürmeyelim, eşiğin altında ham kaydı gösterelim.** Gün gün kutu, olay olay kutu, "n / N" sayım. Bulgu ve Öneri cümlesi, sınıf etiketi, "genelin üzerinde / altında" ve koyu hücre eşik dolunca yazılır. Böylece uzman "veri gelmiş mi" sorusunun yanıtını görür, ürün de 6 olaydan yüzde üretmez.
- **Adımda günlük %0 / %50 / %100:** tek adım bir günde ya onaylanır ya onaylanmaz; günlük değer yalnız %0 ya da %100'dür. %50 ancak rutinin bütününde çıkar (4 adımın 2'si) ve rutin çizgisinde zaten var. Adım için dürüst günlük gösterim yüzde değil, gün gün ızgaradır.
- **Kodda bulunan iki yan bulgu:** (1) zaman dağılımı 4 haftalık pencerede de hiç dolmuyor (ilk ve son olay arası en az 28 gün isteniyor; 28 günlük pencerede bu fark en çok 27); (2) adım dambılı ve sınıfı 4 haftada da dolmuyor (birbirinden ayrı "ilk 4" ve "son 4" hafta ancak 8 haftada oluşur). Yani bu iki gösterim bugün yalnız 8 hafta ve üstünde çalışıyor.

## Bölüm bölüm

Eşikler `src/lib/trendCore.ts`'ten ve `rapor.md`'den okundu.

### 1 · Hedef davranışlar

**Bugün.** Haftalık çizgi; karşılaştırma için 6 hafta, müdahale öncesi 3 ve sonrası 5 hafta (R2), R4 için 8 hafta. 2 haftada `isShort` ile günlük çizgi çiziliyor; cümle "Erken sinyal (ön bulgu)" olarak haftalık değerden yazılıyor. Boş değil.

| Seçenek | Artı | Eksi |
|---|---|---|
| **A (önerim): bugünkü günlük nokta ve çizgi + altında tek satır ham sayım** ("8 olay · 12 kayıtlı gün · 2 gün kayıt yok") | Grafik aynı kalır; sayım yorum değildir; "kayıt yok" günleri sayıyla da görünür | Bir satır daha |
| B: günlük sütun | Eğilim çağrıştırmaz; 0 ile kayıt yok net ayrılır | Tek denekli çalışmalarda günlük veri nokta ve çizgiyle çizilir; haftalık görünümle iki grafik dili olur |

### 2 · Rutin çizgisi

**Bugün.** Haftalık onay oranı; karşılaştırma `N ≥ 8` ve en az 5 kayıtlı hafta ister; 2 haftada günlük onay % çizgisi ve "Erken sinyal" cümlesi var. Boş değil.

**Önerim: A, aynen + "26 / 36 adım-günü onaylandı · 9 planlı gün" satırı.** Günlük yüzde az adımlı rutinde kaba basamaklıdır (4 adımda %0, 25, 50, 75, 100; 2 adımda %0, 50, 100). Bunu gizlemek gerekmez; sayım satırı ve altındaki adım ızgarası açıklar. Tek adımlı rutinde (ve "Rutin dışı adımlar"da tek adım varsa) çizgi yalnız %0 ya da %100 olur: o durumda günlük çizgi çizilmesin, yalnız ızgara gösterilsin.

### 2 · Rutin adımları (dambıl, R8 sınıfı)

**Bugün.** Dambıl "○ ilk 4 hafta → ● son 4 hafta". Koşul: her uçta en az 10 planlı gün ve iki uç birbirinden ayrı (`fk[son] < lastK[0]`). 2 haftada (ve 4 haftada) iki uç aynı haftalar olduğu için bütün adımlar "az veri"; cümle: "Adım sınıfı için kayıt az: her uçta en az 10 planlı gün gerekir."

| Seçenek | Artı | Eksi |
|---|---|---|
| **A (önerim): gün gün ızgara.** Adım başına 14 kutu (onaylandı · onay bekliyor · yapamam ya da ret · işaretlenmedi · planlı değil · bugün) + "7 / 9 onay" | Hiçbir şey hesaplanmaz; neden onaylanmadığı görünür; hafta içi / hafta sonu örüntüsü gözle okunur; Ev Rutinleri kartındaki kutularla aynı dil | Sınıf ve Bulgu yok (bilerek); çok adımlı rutinde uzun |
| B: günlük dambıl (ilk 7 gün → son 7 gün) | Uzun dönemle aynı grafik | Her uç 3–7 planlı gün; tek gün 14–33 puan oynatır; "%0 → %50" aslında "0 / 3 → 3 / 6"; neden görünmez |
| C: adım başına "n / N" çubuğu | En kısa | Gün örüntüsü ve neden kaybolur; A'nın sağ sütunu zaten bunu verir |

Izgarada renk: raporda nötr (siyah dolu, çizgili, × , kesikli çerçeve, nokta, halka). Ev Rutinleri kartı yeşil / sarı kullanıyor; raporda "renk yalnız kayıt türünde" kuralı var. Kullanıcı kararı (aşağıda 3).

### 3 · Zaman dağılımı (R10)

**Bugün.** 7 gün × 4 gün bölümü ısı haritası. Koşul: hedef davranışlara bağlı en az 15 olay ve pencere içinde ilk ile son olay arası en az 28 gün. 2 haftada (ve 4 haftada) ikinci koşul sağlanamaz: "Zaman dağılımı için kayıt az (…)".

| Seçenek | Artı | Eksi |
|---|---|---|
| **A (önerim): 14 gün × 4 gün bölümü sayım ızgarası.** Sütun ardışık günler, satır sabah / öğle / akşam / gece; hücrede o günün olay sayısı; "kayıt yok" günü çizgili; sağda satır toplamı | Ham sayım; kayıt yok ile olay yok ayrılır; satır toplamı gözle okunur; Touchette'in dağılım ızgarasının (ardışık günler × gün içi dilim) biçimi | Koyu "öne çıkan" hücre ve Bulgu yok; telefonda hücre ~18 px |
| B: 7 × 4 ısı haritası, eşik düşürülmüş | Uzun dönemle aynı | Her hücre yalnız 2 günün toplamı; "Pazartesi akşamı 3" örüntü gibi görünür; kayıt yok günleri kaybolur |

Neden cümle yok: Kahng ve ark. (1998) 30 günlük, 30 dakika dilimli 15 veri setinde gözle güvenilir zaman örüntüsü bulamadı; 14 günde her hafta günü yalnız iki kez gözlenir. Ham ızgara "bak ve aileye sor" içindir.

### 4 · Strateji ve tepki (R11)

**Bugün.** Strateji alanı dolu olayı en çok olan hedef davranışta en az 10 olay; satırda pay için en az 5 olay; etiket için ± 20 puan ve en az 3 olumlu. 2 haftada çoğunlukla: "Strateji ve tepki için kayıt az: strateji yazılan n olay; en az 10 gerekir."

| Seçenek | Artı | Eksi |
|---|---|---|
| **A (önerim): olay şeridi.** Strateji başına her olay bir kutu (iyi ya da çok iyi · orta · kötü · işaretlenmedi; nötr tonlar ve şekil) + "3 / 4 olumlu" | Yüzde yok; her olay ve işaretlenmeyen tepki görünür; etiket ve cümle yok | Karşılaştırma isteyen uzmana temkinli gelebilir |
| B: eşiği 5 olaya indirip pay göstermek | Uzun dönemle aynı | "%75" dört olaydan; bir olay değişse %50; öteki satırlar yine "—" |

Payda kuralı aynı kalır: "olumlu" tepkisi işaretli olaylar içinde sayılır ("0 / 1": iki olaydan biri işaretlenmemiş).

### 4b · Veri kiti (R12, R14, durum başına strateji)

**Bugün.** Bölüm yalnız bir hedef davranışta tetikleyici ya da sonuç listesi tanımlıysa ya da pencerede listeden seçim yapılmış olay varsa hesaplanır (`kitSection` → `has`); yoksa `null` döner ve ekranda hiçbir şey çizilmez. Liste varsa: tetikleyici çubukları için listeden seçimli en az 10 olay; sonuç önce / sonra için bir dönem (müdahale işareti) ve her dönemde en az 10 olay; durum başına strateji için yine 10 seçimli olay. 2 haftada bunlar "… için kayıt az" satırlarıdır.

**Önerim.**
1. Liste yokken gizlemek yerine **boş durum notu** (yalnız uzman; metin aşağıda).
2. Liste var, eşik altı: tetikleyici ve sonuç için **"n / N olay" sayımı** (kutu sayısı = olay sayısı; yüzde ve "en sık tetikleyici" cümlesi yok). Önce / sonra ve durum başına strateji eşik dolunca.

## 4b neden görünmüyor ve nasıl açılır

Neden: hedef davranış verisi olması yetmez. Veri kiti ebeveynin **listeden seçtiği** tetikleyici ve sonuçları sayar; serbest yazılan öncül ve sonuç metni sayılmaz. Test hesabındaki hedef davranışlarda liste tanımlı değilse bölüm sessizce gizlenir.

Uzman (Mercek):
1. Danışan › Davranış › hedef davranışa dokun › ayar çarkı › **Düzenle**.
2. "Ebeveyn davranış kaydı" açık olmalı.
3. **Kayıt türü**nde **ABC** seçili olmalı. "Tetikleyiciler" ve "Sonuçlar" alanları yalnız o zaman görünür.
4. Tetikleyiciler ve Sonuçlar listesini yaz (her biri en çok 10 seçenek), Kaydet.
5. Rapor › bölüm 4'ün altında "Veri kiti" hemen görünür; sayılar gelene kadar "kayıt az" yazar.
6. Sonuç önce / sonra için ayrıca hedef davranış kartından "+ Yeni dönem".

Ebeveyn (Moyo): olay bildirirken "Öncesinde ne oldu?" ve "Sonrasında ne oldu?" sorularında uzmanın seçeneklerini çip olarak görür; listede yoksa "Diğer"i seçip yazar. Yalnız bundan sonraki olaylar sayılır.

Dikkat edilecekler (emin olunmayanlar dahil):
- Çoklu kayıt türü bayrağı (`behavior_log_types`) kapalıysa kayıt türü tek seçimdir: ABC'yi seçmek Sıklık ya da Süre'yi bırakmak demektir. Sıklık türündeki bir hedef davranışa liste eklemek bugün mümkün değil.
- Ebeveynin Moyo sürümü çipli olay formunu taşımalı; eski sürümde seçim gelmez.
- Bölüm yalnız uzman görünümünde çizilir; aile sürümünde ve arşivlenmiş hedef davranışta yoktur.
- Veri kiti tek bir hedef davranışı gösterir: bölüm 4'te seçili olan, o uygun değilse listeden seçimi en çok olan.

Önerilen boş durum notu (yeni arayüz metni; Koordinatör onayı):

> **Veri kiti henüz açılmadı.** Tetikleyici ve sonuç dağılımı için ebeveynin olay bildirirken hazır listeden seçmesi gerekir. Bu danışanın hedef davranışlarında liste yok. Davranış › hedef davranış › Düzenle › Kayıt türü ABC › Tetikleyiciler ve Sonuçlar. Bundan sonraki olaylar sayılır; ebeveynin serbest yazdığı eski kayıtlar sayılmaz. [Hedef davranışı düzenle]

## Yeni metinler (Koordinatör onayı ister)

Hiçbiri değerlendirme cümlesi değildir; yön, neden ya da karşılaştırma söylemez.
- Ham sayım satırları: "{n} olay · {k} kayıtlı gün · {m} gün kayıt yok"; "{a} / {p} adım-günü onaylandı · {g} planlı gün".
- Eşik notları: "Adım sınıfı 8 haftalık kayıtla yazılır." · "Yoğunlaşma değerlendirmesi 8 haftalık kayıtla yazılır." · "Pay ve 'genelin üzerinde / altında' etiketi en az 10 stratejili olayla yazılır." · "Pay, önce / sonra ve durum başına strateji en az 10 listeden seçimli olayla yazılır."
- Veri kiti boş durum notu (yukarıda).

## Ortak `rapor.md`'de değişmesi gerekenler (Koordinatör'e)

1. **§2.5 "Kısa dönem görünümü"ne ek:** eşiğin altındaki bölümlerde "ham kayıt görünümü" (adım ızgarası, gün × gün bölümü sayım ızgarası, olay şeridi, "n / N" sayım). Kural: ham görünümden cümle, etiket, yön rengi ve yüzde üretilmez; renk nötr; yalnız ekran (PDF ve aile sürümü değişmez).
2. **§3.2 ve §3.3:** günlük grafiğin altına ham sayım satırı. Tek adımlı rutinde günlük çizgi yerine ızgara.
3. **§3.3 (c):** dambıl koşulu açık yazılsın (iki ayrı uç: en az 8 hafta). Koşul sağlanmayınca dambıl yerine adım ızgarası (son 14 gün); hücre durumları = "günün son durumu" tanımı.
4. **§3.4:** R10 eşiği belgede üç ayrı yazılmış (§3.4 "en az 30 gün", §8 "< 30 gün", §11 "28 gün"; kod 28). Tek değere çekilsin. 4 haftalık pencerede koşul hiç sağlanmıyor (fark en çok 27 gün): ya "en az 21 gün" ya da "pencere en az 8 hafta" diye açık yazılsın. Eşik altında 14 gün × 4 bölüm sayım ızgarası.
5. **§3.5:** strateji yazılı < 10 olayda tek satır yerine olay şeridi ("n / N olumlu"; payda tepkisi işaretli olaylar).
6. **§3.6:** liste yokken boş durum notu (yalnız uzman); liste var ve < 10 seçimli olayda "n / N olay" sayımı. "Listeler yalnız ABC kayıt türünde" kısıtı belgede yazılsın; sıklık / süre türünde de liste tanımlanabilsin mi kararı.
7. **§8 tablo:** "Adımda < 10 planlı gün", "< 15 olay ya da < 30 gün", "Strateji alanı dolu < 10 olay" satırları yukarıdakilere göre güncellensin; "Veri kiti: liste yok" satırı eklensin.
8. **§2.5 erişilebilirlik:** ızgaraların `aria-label` metni (gün, durum; "kayıt yok").
9. **§9 kullanım kaydı (öneri):** `report.kit_empty_open` (boş durum notundaki düğme).

## Sonraya (hayati değil)

- "Kayıt az" satırında, daha uzun dönemde eşik doluyorsa kısa yol: "12 haftada göster ›".
- Aynı ham görünümlerin 4 haftalık dönemde kullanımı (28 günlük ızgara telefonda dar; haftalık "n / N" hücreleri denenebilir).
- Sıklık ve süre türündeki hedef davranışlarda da tetikleyici / sonuç listesi.
- Zaman ızgarasında hücreye dokununca o günün olayları.
- Uzun dönemde ısı haritası yerine istatistiksel denetim (Kahng 1998'in kontrol çizelgesi yaklaşımı); araştırma ister.
- Olay şeridinin aile sürümü.

## Kaynaklar

Açılan ve okunan:
- Kahng, Iwata, Fischer, Page, Treadwell, Williams, Smith (1998). Temporal distributions of problem behavior based on scatter plot analysis. JABA. https://pmc.ncbi.nlm.nih.gov/articles/PMC1284150/ (30 gün, 30 dakikalık dilim, 15 veri seti: gözle güvenilir zaman örüntüsü yok; istatistiksel süreç denetimiyle 12'sinde var.)
- McComas, Moore, Dahl, Hartman, Hoch, Symons (2009). Calculating contingencies in natural environments. JABA 42(2). https://pmc.ncbi.nlm.nih.gov/articles/PMC2695351 (Betimsel veriden olasılık bağımlılık göstermez; taban oranı katılmadan karşılaştırma yanıltır; "en iyi ölçü henüz bilinmiyor".)
- Smith (2012). Single-case experimental designs: a systematic review of published research and current standards. Psychological Methods 17(4). https://pmc.ncbi.nlm.nih.gov/articles/PMC3652808/ (Sayfanın ilk bölümü okundu: evre başına en az 3, en yüksek derece için 5 veri noktası; düzey, eğilim, değişkenlik, örtüşme.)
- Touchette, MacDonald, Langer (1985). A scatter plot for identifying stimulus control of problem behavior. JABA 18(4). https://pmc.ncbi.nlm.nih.gov/articles/PMC1308031 (Yalnız özet okunabildi: uzun dönem ortalaması alan çizgi grafik hız değişimlerini gizler. Izgaranın "ardışık günler × gün içi dilim" biçimi genel bilgi ve arama özeti; makale gövdesi açılmadı.)

Yalnız arama özetinden (sayfa açılmadı, doğrulanmadı):
- UNL ASD Network "ABC data": işlev varsayımından önce aynı sonuçla en az üç olay ve iki ayrı gün.
- Apple Fitness "Trends": eğilim için 180 gün etkinlik; son 90 gün ile son 365 gün karşılaştırılır (kısa veride eğilim göstermeme örneği).
- CentralReach ve Rethink ürün sayfaları: ABC grafiği, dağılım ızgarası, evre değişim çizgisi (satıcı tanıtım metni).
- WWC tek denekli tasarım ölçütleri (4.0): evre başına 5 veri noktası.

Açılamayan (ağ izni yok): ies.ed.gov (WWC ölçütleri), www.ncbi.nlm.nih.gov, en.wikipedia.org, asdnetwork.unl.edu, support.apple.com, files.eric.ed.gov.

Genel bilgi, kaynak açılmadı: küçük sayıda yüzde yerine "n / N" yazma alışkanlığı; günlük veri noktası ve evre çizgisi gelenekleri (Cooper, Heron ve Heward); alışkanlık uygulamalarının (Joon, Streaks, Loop) kısa dönemde gün gün ızgara kullanması. ABA veri uygulamalarının (Catalyst, Motivity) ekranları incelenemedi.

## İkinci tur (kullanıcı kararları 15 Aralık 2026)

Önizleme: `tools/tasarim-alternatif/rapor-kisa-donem-2.html` (telefon ekranı biçiminde 9 ekran; ilk turun A / B / C bölümleri yok). Ürün kodu değişmedi.

### Kararlar

| Konu | Karar |
|---|---|
| Nerede | 2 haftalık gösterimler Gelişim › Özet'teki açılan kartların içinde de aynı |
| Bulgu ve Öneri | Kalır. Kısa veride bugünkü "İlk izlenim: …" / "Erken sinyal (ön bulgu): …" cümleleri; yeni yazılanlar "taslak metin" etiketli |
| Rutin adımları | İki seçenek çizildi: R1 "Dolu çubuk", R2 "Moyo K1 tarzı". Seçim kullanıcıda |
| Zaman dağılımı | Öneri B: 7 gün × 4 gün bölümü, hücrede sayı; kısa görünümde eşik ve koyu "öne çıkan" hücre yok |
| Strateji ve tepki | B'nin satır düzeni, değer "3 / 4 olumlu" (sayım çubuğu, yüzde yok) |
| 4b Veri kiti | Liste yokken yalnız bilgi notu, düğme ve yönlendirme yok; liste varken "n / N" sayımı |
| Sade | Kısa görünümde "ilk 4 hafta · son 4 hafta" açıklaması, dambıl ve boş Ayrıntı tablosu yok |

### R1 ve R2

- **R1 "Dolu çubuk" (önerim):** adım başına 14 hücrelik tek çubuk. Dolu = onaylandı, açık gri = planlı ama onay yok, boşluk = planlı değil; sonda "7 / 9". Satır tek bakışta "ne kadar dolu" diye okunur; hafta sonu boşluğu haftaları kendiliğinden ayırır.
- **R2 "Moyo K1 tarzı":** dolu daire, boş halka, kısa çizgi + "7 / 9". Moyo'daki kartla aynı dil; dört satırda 56 küçük işaret R1'e göre daha dağınık okunuyor, 390 px'te işaretler 10 pt'nin altına iniyor.
- İkisinde de bugünün hücresi ayrı (ince çerçeveli, sayılmaz); bu dördüncü bir görünüm, istenirse kaldırılıp bugün hiç çizilmeyebilir.

### Değerlendirme: seçiciye göre değil, veriye göre

1. Rapor seçici 4 · 8 · 12 · 16 · 26 (2 kalkar; varsayılan 12).
2. Danışanın verisi en çok 2 haftaysa rapor kendiliğinden kısa görünümle açılır; seçicinin üstünde "Veri 2 hafta: kısa görünüm".
3. Uzun izlenen danışanda "son 2 hafta" Gelişim › Özet kartlarında; kartın altında "Raporda 12 hafta ›".

| Seçenek | Artı | Eksi |
|---|---|---|
| Veriye göre (önerim) | Aynı dönem için iki yerde iki farklı cevap olmaz; raporda boş bölüm kalmaz; ekran ile PDF aynı ölçekte | Uzun izlenen danışanda raporda "son 2 hafta" seçilemez, Özet'e gitmek gerekir |
| İkisinde de 2 hafta | Seçici bugünkü gibi kalır | Rapor 2 haftada Özet'in kopyası olur; PDF ve aile sürümü haftalık kaldığı için ekran ile baskı farklı |

### Taslak metinler (Koordinatör onayı ister)

1. Öneri (hedef davranış): Kayıt olmayan iki günü aileye sorun: olay olmadıysa "Bugün olmadı" işaretlenebilir.
2. Bulgu (strateji): İlk izlenim: strateji yazılan 6 olayın 4'ünde tepki "iyi" ya da "çok iyi" işaretlendi. Karşılaştırma için en az 10 stratejili olay gerekir.
3. Öneri (strateji): Hangi stratejinin hangi durumda seçildiğini seansta sorun.
4. Bulgu (zaman): İlk izlenim: 11 olayın 8'i akşam saatlerinde kaydedildi. Saat örüntüsü için en az 15 olay ve 4 haftadan uzun kayıt gerekir.
5. Öneri (zaman): Akşam olaylarının öncesinde ne olduğunu seansta sorun.
6. Bulgu (veri kiti): İlk izlenim: listeden seçim yapılan 6 olayın 4'ünde tetikleyici "Ekran süresi bitince". Pay için en az 10 seçimli olay gerekir.

Cümle olmayan yeni arayüz metinleri: "Veri 2 hafta: kısa görünüm"; sayım satırları ("8 olay · 12 kayıtlı gün · 2 gün kayıt yok", "26 / 36 adım-günü onaylandı · 9 planlı gün"); strateji dipnotu (Olumlu: tepkisi "iyi" ya da "çok iyi" işaretlenen olay. Tepkisi işaretlenmeyen sayılmaz.); ısı haritası notu ("Her hafta günü bu dönemde 2 kez var; 2 gün kayıt yok."); veri kiti bilgi notu (Bu hedef davranış için hesaplanmıyor: tetikleyici ve sonuç listesi tanımlı değil. Listeler kayıt türünde ABC seçiliyken tanımlanır.); "Raporda 12 hafta ›".

### rapor.md için güncel maddeler (Koordinatör)

1. §3 dönem seçici 4 · 8 · 12 · 16 · 26; 2 hafta seçenekten çıkar.
2. Yeni kural: danışanın verisi en çok 2 haftaysa rapor kısa görünümle açılır, üstte "Veri 2 hafta: kısa görünüm". (Eşik 2 mi, "3 haftadan az" mı: bugünkü kodda günlük çizgi 3 haftadan az haftalık değerde; tek eşik seçilmeli.)
3. Kısa görünümde gösterimler: bölüm 1 günlük çizgi + sayım satırı; bölüm 2 günlük onay yüzdesi + sayım satırı + adımlar (R1 ya da R2); bölüm 3 sayılı 7 × 4 ısı haritası, eşiksiz, yoğunlaşma cümlesi yok; bölüm 4 "n / N olumlu" sayım çubuğu, etiket ve genel çizgisi yok; 4b liste yokken bilgi notu, liste varken "n / N".
4. Kısa görünümde yok: dambıl, "ilk 4 · son 4" açıklaması, boş Ayrıntı.
5. Gelişim › Özet'teki açılan kart aynı gösterimleri kullanır; uzun izlenen danışanda son 14 gün + "Raporda 12 hafta ›".
6. PDF ve aile sürümü haftalık kalır (içerik v2 değişmez); kısa görünümde aileye gönderim ayrı karar.
7. İlk turdaki not sürüyor: R10 eşiği §3.4 "30 gün", §8 "< 30", §11 "28"; kod 28.

### Emin olunmayanlar

- Hap adı: kod 2 haftada "Erken sinyal · 2 hafta" verir ("İlk izlenim" 2 haftadan az veride); çizimler koda uydu.
- Isı haritasında kayıt olmayan gün ile olaysız gün aynı görünür; altındaki not satırıyla telafi edildi.
- Sayılar elle kurulmuş örnektir; telefon kabuğu yaklaşık çizimdir.

## Üçüncü tur (kullanıcı kararı 15 Aralık 2026)

Önizleme aynı dosya: `tools/tasarim-alternatif/rapor-kisa-donem-2.html` (11 ekran; R1 ekranı ve R1 / R2 karşılaştırması çıktı).

### Adımlar: R2

- Kullanıcı R2'yi seçti ("Moyo K1 tarzı" işaretler). Kullanıldığı yerler: Gelişim › Özet'te açılan rutin kartı (ekran 3) ve yeni danışanın kısa raporu bölüm 2 (ekran 5). Ev Rutinleri sayfası değişmez.
- **Renk:** tek vurgu yeşil. Dolu daire (onaylandı) `PALETTE.ok` açık değeri `#2F7D4A`; boş halka (planlı, onay yok) gri `#8E8E94` 1,5 px; kısa çizgi (planlı değil) `#C9C9CC`; bugün ince çerçeveli köşeli kutu, sayılmaz; "7 / 9" nötr.
- **Satır:** adım adı + sayım üstte, 14 işaret altta; satır en az 44 px (çizimde ~60 px), iç boşluk 9–10 px, köşe 8 px; satırlar bir atlayarak `#F6F6F7` zeminli. İşaret 11 px, hücre 17 px (aralık 6 px); pazartesiden önce 9 px ek boşluk. 14 işaret 256 px tutar, 390 px'lik ekranda sığar.

### Uzun dönem (4 hafta ve üstü), bölüm 2: dambıl yerine?

- **L1 (önerim):** adım başına 12 daire, her daire bir hafta; onay oranına göre çeyrek çeyrek dolar (hiç · ¼ · yarı · ¾ · tamamı; yeşil dolgu, gri çerçeve). Üstte sınıf hapı (koddaki adlar: Yerleşen · Gelişen · Değişmedi · Desteğe ihtiyaç duyan), altta tek satır "ilk 4 hafta %a → son 4 hafta %b". 4 haftada bir ek boşluk.
- **L2:** kısa görünümün son 14 günlük işaretleri + sınıf hapı + aynı yazı; 12 haftanın seyri yalnız rutin çizgisinde.

| Seçenek | Artı | Eksi |
|---|---|---|
| L1 | 12 haftanın izi adım adım görünür; seçilen dönemle aynı ölçek, kısa görünümle aynı dil | Çeyrek dolgu yeni bir işaret, açıklama satırı ister; oran çeyreğe yuvarlanır (haftada 5 planlı günde %40 ile %60 aynı "yarı" görünür) |
| L2 | Kısa görünümle bire bir aynı, yeni işaret yok; gün gün kayıt görünür | 12 haftalık raporda adımın 10 haftası görünmez; hap ve yüzde 12 haftayı, işaretler 2 haftayı anlatır |

26 haftalık seçimde L1 son 12 haftayı gösterir, altında "26 haftanın hepsi Ayrıntı'da"; "ilk 4 → son 4" yazısı seçilen dönemin tamamından gelir.

### rapor.md güncellemesi (Koordinatör)

- §3.3 (c) adım dambılı yerine L1 ya da L2: **kullanıcı kararını bekliyor.** Seçilirse baskı ve aile içerik v2'deki `dumbbell` bölümü için ayrı karar gerekir (bu önizleme yalnız ekranı çizer).
- Kısa görünümde adımlar R2 (ikinci tur madde 3'teki "R1 ya da R2" → R2), renk ve satır kuralları yukarıdaki gibi.

## İleride (kullanıcı notu, 15 Aralık 2026; bugün yapılmıyor)

Kullanıcı uzmana bir anda çok işlev sunmak istemiyor; özellikler adım adım eklenecek.

1. **Konuyu gün gün inceleme:** haftalık verisi olan bir rutin ya da hedef davranışta (ör. 9 hafta) eğilim değişince uzman o konuyu gün gün açabilsin. Bugün "Gün" görünümünde yalnız verisi 4 haftadan az olan konular listelenir; haftalık verisi olanlar listelenmez.
2. **Trend tuşu:** rutinler için 4 haftalık kayan birleşik onay oranı (onaylanan adım-günü ÷ planlı adım-günü), %90 ustalık çizgisi kesikli, yön etiketi Bulgu ile aynı eşiklerden; Gelişim › Özet listesinin başında "Şimdi | Trend". En az 5 haftalık veri ister; adı "onay oranı seyri", puan değildir.
3. **Özet'te rutinleri plan türüne göre gruplama:** her gün · hafta içi · hafta sonu · haftada bir gün · tek seferlik · yeni rutin; sekme ya da açılır menü olarak (kullanıcı notu 15 Aralık 2026).
4. **Gösterim seçimi:** G1 (gri zeminli mini sütun) her yerde uygulanıyor (kullanıcı kararı 15 Aralık 2026). Öteki gösterimler (çeyrek dolgulu daire G0, halka yayı G3 vb.) ileride uzmanın seçebileceği ek gösterim olarak sunulabilir.
5. **Dönem çizgisinde veri çizgisinin kopması (ABA grafik kuralı):** davranış analizinde veri çizgisi müdahale (dönem) çizgisinin üstünden birleştirilmez; önceki dönemin son noktası ile yeni dönemin ilk noktası ayrı kalır (Cooper, Heron ve Heward, *Applied Behavior Analysis*, grafik kuralları). Bugünkü haftalık hedef davranış grafiği (`trendCharts.ts` `behaviorChart`) bu iki noktayı birleştiriyor. Kullanıcı kararı 15 Aralık 2026: not alındı, şimdilik değişmiyor; değişince ortak `rapor.md`'ye de yazılır.
