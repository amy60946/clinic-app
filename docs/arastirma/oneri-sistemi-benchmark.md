# Hedef davranış formu: öneri sistemi benchmark notu (7 Aralık 2026)

İş: Moyo Mercek › Davranışlar ve Olaylar › hedef davranış formu, uzman adı yazarken cihazda kurallı öneri sunar
(ortak `sozlesme/akislar.md` 24.1, kod `src/lib/behaviorSuggest.ts`, `src/screens/behaviors/SuggestParts.tsx`).
Kural (ortak CLAUDE.md 7): önce aynı işi yapan başarılı ürünlere bakılır. Bu ortamın ağ izni çoğu siteyi kapattığı için
açılabilen kaynak az; açılmayanlar aşağıda bağlantısız, "genel bilgi" olarak duruyor.

## A. Formda alan altı, isteğe bağlı öneri

| Ürün / kaynak | Nasıl çalışıyor | Bize uyan |
|---|---|---|
| Arama önerileri (NN/g) | Öneri alanın hemen altında, yazdıkça güncellenir; öneri metni yazılandan görsel olarak ayrılır; öneri isteğe bağlıdır, kullanıcı yazmayı sürdürebilir; sonuç vermeyen öneri hiç olmamasından kötüdür | Öneri alanın altında, ayrı renkte; elle yazmak hep açık; eşleşme zayıfsa (puan < 3) hiç öneri yok |
| Gmail Smart Compose | Öneri gri yazıyla imlecin önünde; Tab ile kabul, yazmayı sürdürünce kaybolur | Tek dokunuşla kabul ("Kullan" / "Ekle"), görmezden gelmek = kapatmak |
| GitHub Copilot (satır içi öneri) | Soluk metin; Tab kabul, Esc ya da yazmaya devam reddeder; kendiliğinden uygulanmaz | Hiçbir öneri kendiliğinden uygulanmaz |
| Material "suggestion chip" | Bağlama göre üretilmiş kısa seçenekler; dokununca eklenir | Tetikleyici / sonuç önerileri çip, "+" ile tek tek ya da "Hepsini ekle" |
| Google Docs / Grammarly yazım önerileri | Önerinin yanında kısa gerekçe; uygulayınca kaybolur | Kayıt türü önerisinde tek satır gerekçe (`logWhy`); uygulanan öneri kaybolur |
| iOS QuickType | Klavyenin üstünde en çok 3 öneri | Az öneri: en çok bir ad, açıklama bir kez, stratejiler 3–5 |

Seçilen kalıp: alanın hemen altında tek tip "Öneri" kutusu (açık leylak, ince çerçeve), metin + tek düğme;
seçimli alanlarda (yön, kayıt türü) seçimi değiştirmeyen "önerilen" rozeti. Ekran kalabalığı için: boş açıklama varken
açıklama önerisi, listede olmayan stratejiler, emin olunmayan yönde rozet yok.

Eksiler / dikkat: yanlış eşleşme güveni zedeler (eşik ve testlerde "her kaydın adı kendini bulur" denetimi);
uzun öneri listesi formu uzatır (sınırlar: strateji ≤ 5, seçenek ≤ 6, rutin adımı ≤ 4).

## B. İyi kurulmuş hedef davranış adı ve işlemsel tanım

- Ad, bir kişinin **yaptığı** gözlenebilir bir eylemi söyler; "sessiz durmak" gibi edilgin durum ya da "alışkanlık
  kazandırmak" gibi amaç cümlesi değildir (Lindsley'in "ölü adam testi" diye bilinen kuralı; açılan makale bu testi
  şakayla sınayan bir yazı, kuralın kendisi genel bilgi).
- Tek davranış: "vurma ve bağırma" iki ayrı hedef olur.
- Ölçülebilir: sayılabilir (sıklık), süresi ölçülebilir (süre) ya da öncesi / sonrası yazılabilir (ABC).
- İşlemsel tanım neyin sayıldığını, ne zaman başlayıp bittiğini ve **neyin sayılmadığını** söyler (örnek / örnek olmayan);
  davranışı hiç bilmeyen biri tanımı okuyunca aynı şeyi kaydedebilmeli ("yabancı testi").
- Alışkanlık (diş fırçalama, kitap okuma, hareket) tek seferlik olay olarak değil, günlük tekrarlanan adım olarak izlenir:
  bizde Ev Rutinleri (çocuk oyunda işaretler, ebeveyn onaylar).

Bu ilkeler kütüphanedeki her kaydın ad + tanım biçimine uygulandı; ürün metnine başka kaynaktan sayı, araştırma sonucu
ya da alıntı taşınmadı (ortak `hukuk/45`).

## Kaynaklar

Açılıp okunanlar:
- Nielsen Norman Group, "Site Search Suggestions": https://www.nngroup.com/articles/site-search-suggestions/
- Ölü adam testini sınayan makale (PMC): https://pmc.ncbi.nlm.nih.gov/articles/PMC6269387

Kaynak açılamadı, genel bilgi (bağlantı verilmedi; bu ortamda alan adı engelli ya da sayfa içeriği gelmedi):
- Gmail Smart Compose (blog.google), GitHub Copilot belgeleri (docs.github.com), Material 3 chip yönergesi (m3.material.io),
  Apple HIG Text fields (sayfa içeriği yüklenmedi), Grammarly / Google Docs öneri davranışı, iOS QuickType.
- İşlemsel tanım ve "yabancı testi": davranış analizi ders kitapları ve eğitim sayfalarındaki genel bilgi
  (ör. Vanderbilt IRIS "Defining the Behavior" sayfası aramada çıktı, açılamadı).

## Kalite denetimi (7 Aralık 2026)

Kullanıcı kararı: "Kalsın. Öneri sisteminin optimal şekilde doğru ve optimal öneri içerikleriyle çalıştığından emin olalım."

### Yöntem

- Türkiye'de bir çocuk psikoloğu, özel eğitim öğretmeni, ergoterapist ya da UDA uygulayıcısının forma yazabileceği
  ifadelerden üç küme yazıldı; her ifadenin beklenen sonucu (hangi kayıt ya da hiçbiri, alışkanlık mı, yön) önceden belirlendi:
  - **Ana küme** (192 ifade: 161 olumlu, 31 olumsuz): kısa ve uzun biçimler, ekler, Türkçe harfsiz yazım ("agliyor"),
    büyük harf, yazım hatası, "-me / -mek", "alışkanlığı kazandırmak", "azaltmak", olumsuz fiil, karışık hedefler.
  - **Ayrı tutulan küme** (84 ifade): ana kümeyle ayarlama bittikten sonra yazıldı.
  - **Kör küme** (66 ifade): kütüphane ve eşleyici neredeyse son hâlindeyken yazıldı; ilk ölçüm hiç ayar yapılmadan alındı.
- Olumsuzlar: tek genel sözcük ("okul", "ders", "yemek", "ekran"), bağlam ("kardeşi doğdu"), tanı ya da özellik
  ("otizm", "çok hareketli", "özgüven geliştirmek"), Türkçe harf çakışması ("dışarıda" ↔ "diş"), ilgisiz metin.
- Ölçü: **kesinlik** = önerilen kayıtların doğru olanı; **duyarlılık** = olumlu ifadelerde doğru kaydın önerilmesi;
  olumsuzlarda boş kalma; alışkanlık ve yön doğruluğu. Kümeler ve ölçüm betiği depoya konmadı (çalışma klasöründe);
  en bilgilendirici 66 durum `tests/behaviorSuggest.test.mjs` "değerlendirme kümesi" testinde.
- Kümeleri kütüphaneyi düzenleyen kişi yazdı; bu yüzden ana ve ayrı tutulan kümenin "sonra" sayıları iyimserdir.
  Genelleme için en dürüst sayı kör kümenin ayarsız ilk ölçümüdür.

### Sayılar (bu ölçüm)

| Küme | Önce (eşleyici + kütüphane sürüm 1, 40 kayıt) | Sonra (sürüm 2, 62 kayıt) |
|---|---|---|
| Ana küme | kesinlik %73,8 · duyarlılık %59,6 · olumsuzda boş %71,0 · alışkanlık %86,2 · yön %69,0 | kesinlik %100 · duyarlılık %99,4 · olumsuzda boş %100 · alışkanlık %100 · yön %100 |
| Ana küme, yalnız eski 40 kaydın karşıladığı 111 ifade | doğru %86,5, yanlış kayıt 3 | doğru %99,1, yanlış kayıt 0 |
| Ayrı tutulan küme (ilk bakış → düzeltmeden sonra) | kesinlik %83,9 · duyarlılık %63,5 · olumsuzda boş %80 | ilk bakış: %94,2 · %87,8 · %90 → düzeltmeden sonra %100 · %100 · %100 |
| Kör küme (ilk ölçüm ayarsız → düzeltmeden sonra) | kesinlik %69,6 · duyarlılık %56,1 · olumsuzda boş %66,7 | ayarsız: kesinlik %91,8 · duyarlılık %78,9 · olumsuzda boş %100 → düzeltmeden sonra %100 · %98,2 · %100 |

Yalnız eşleyici değişikliği (eski kütüphaneyle) ana kümede kesinliği %73,8'den %76,5'e, duyarlılığı %59,6'dan %64,6'ya
taşıdı; kazancın çoğu kütüphanenin kökleri ve yeni kayıtlardan geldi.

### Ne değişti

**Eşleyici** (`src/lib/behaviorSuggest.ts`; dışa açık adlar, imzalar, `LibraryEntry` ve `Suggestion` aynı; yeni dışa açık:
`fold`, `scoreEntry`, `FUZZY_STRONG`, `FUZZY_WEAK`, `FUZZY_MIN`):
- Türkçe harfsiz yazım tek yönde eşleşir: "agliyor" → "ağl", "kufur" → "küfür"; Türkçe harfle yazılmış "dışarı" ise
  "diş" kökünü bulmaz. Türkçe harf hiç yoksa "I" → "i" (İngilizce klavye); kesme işareti sözcüğü bölmez.
- 4+ harfli kökte ünsüz yumuşaması: "tırnak" → "tırnağını", "kitap" → "kitabı".
- Boşluklu kök bir öbektir ("ev iş", "ders çalış", "kardeş vur"): her parça ayrı sözcükte geçmeli; ek parça başına +1.
  Yakın kayıtlar (vurma / kardeşine vurma / kendine vurma, ekranı kapatma / ekran süresi, ağlama / okulda vedalaşma) böyle ayrılır.
- 6+ harfli kökte tek harf yazım hatası (eksik, fazla, değişik, yer değiştirmiş) düşük puanla sayılır (güçlü +2, zayıf +0,5);
  tek başına öneri çıkarmaz, öbekte en çok bir parça hatalı olabilir.
- En iyi iki aday aynı puan ve öncelikteyse ve puan "emin" eşiğin altındaysa öneri verilmez (yanlış öneri, öneri
  olmamasından kötü). "vurma ve bağırma" gibi iki davranışlı ad da bu yüzden öneri almaz (tek davranış ilkesi).
- Yön sözcüklerinden "başla" ve "öğren" çıktı ("ağlamaya başlıyor" artırılacak sanılıyordu); "öğret", "güçlendir",
  "destekle", "vazgeç" gibi biçimler eklendi; olumsuz fiil ekleri genişledi ("dinlemeyen", "beklememesini").
- Rutin önerisi yalnız artırılacak hedefte: "tırnak yeme alışkanlığını bırakmak" artık rutin değil, azaltılacak davranış;
  kütüphanede olmayan ve azaltılacak "… alışkanlığını azaltmak" öneri almaz.
- Kütüphanesiz alışkanlıkta katalog aramasından genel sözcükler çıktı ("çalışma", "yapma", "her gün").

**Kütüphane** (sürüm 2; ortak `veri/hedef_davranis_kutuphanesi.json`):
- 22 yeni kayıt (40 → 62; alışkanlık 11 → 14): kardeşiyle tartışma, eşyalara zarar verme, kendine vurma ya da başını çarpma,
  yalan söyleme, ters cevap, ekran süresi, etkinlik geçişi, okulda vedalaşma, yemekte oyalanma, derste yerinden kalkma,
  parmak emme; sakinleşme yolu kullanma, işi sürdürme, isteğini sözle söyleme, selamlama, tek başına oynama, akranla oyuna
  katılma, tuvalet ihtiyacını söyleme, kendi kendine yeme; alışkanlık olarak kendi yatağında uyuma, ev işine yardım, öz bakım.
- Kökler gözden geçirildi: tek başına anlamı geniş kökler ("okul", "ders", "sabah", "topla", "ses", "kaç", "uyu", "diş",
  "kardeş", "yemek") zayıf köke ya da öbeğe indi.
- Güvenlikle ilgili yedi kayıtta (vurma, kardeşine vurma, ısırma, eşya fırlatma, eşyaya zarar, kendine zarar, elinden kaçma)
  ilk strateji güvenliği sağlamak; kendine zarar kaydında "görmezden gel" yok, yaralanma ya da sıklaşmada uzmanla konuşma notu var.
- Stratejiler: öfke nöbeti ve ağlamada "kararını sakince koru, ağlayınca değiştirme", kardeşlerle ayrı zaman, seçim sunma, görsel
  çizelge ve zamanlayıcı, yerine geçen davranış; ceza, kısıtlama, utandırma, yemekten yoksun bırakma yok.
- Seçenekler 4–6, en çok 60 karakter, birbirinden farklı, "Diğer" yok; strateji 3–6, en çok 70 karakter.
- Alışkanlıkların adım kökleri her yaş grubunda denetlendi; "Endişelendiğinde" gibi ilgisiz eşleşmeler ve yalnız
  "kitap" geçen paylaşım adımları çıktı.

**Testler:** değerlendirme kümesinden 66 durum (Türkçe harfsiz, yazım hatası, yakın kayıtlar, yön, alışkanlık, 16 olumsuz),
bütün kütüphane için şema ve sınır denetimi (uzunluk, sayı, yineleme, "Diğer", yüzde iddiası, yasak sözcükler, güvenlik
stratejisi, `cleanOptions` ile uyum), her alışkanlığın her yaş grubunda adım çözümü.

### Bilinen sınırlar

- Kural tabanlı eşleme yalnız kütüphanedeki kökleri tanır; eş anlamlı yeni bir söyleyiş ("eline geçeni atıyor") öneri almayabilir.
- Tanı adı ve özellik ifadeleri için özel kural yok; çoğu kök eşleşmediği için boş kalır, ama "dikkat" gibi ortak bir sözcük
  davranış kaydına gidebilir (öneri hiçbir zaman kendiliğinden uygulanmaz).
- Ölçüm kümeleri tek kişinin yazdığı ifadeler; gerçek kullanımdaki ifadeler (`behavior.suggest` olayının anahtar ve puanı)
  birikince küme bunlarla genişletilmeli.
- Okul öncesi (K) için ödev adımı katalogda yok (bilerek); sabah kalkışta K grubunda tek adım, el yıkama ve su içmede
  her grupta bir ya da iki adım var.
- İçerik bir uzmanın gözden geçirmesini bekliyor (CLAUDE.md "İleride": öneri kütüphanesinin bir uzmanla gözden geçirilmesi).
- Ortak `sozlesme/akislar.md` 24.1'deki "sürüm 1, 40 kayıt; 4–6 tetikleyici" satırı sürüm 2'ye göre güncellenmeli
  (Koordinatör).
