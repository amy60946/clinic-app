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
