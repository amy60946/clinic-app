# Rapor çıktıları ve literatür standardı (22 Aralık 2026)

Soru (kullanıcı, 21 Aralık 2026): Mercek raporu (Özet, Rapor, basılı biçim, kısa ve uzun dönem) alandaki uzmanların ve rapor
standartlarının istediği gibi mi sunuyor? Çocuğu tanımayan bir uzman raporu eline alınca ne yapacağını görebiliyor mu?
Kararlar kullanıcının isteğiyle ("optimal kararları sen al") bu pencerede verildi. Sözleşmesi `ortak/sozlesme/rapor.md` §14.

## 1. Kaynaklar

**Açılıp okunanlar**

| Kaynak | Bizi ilgilendiren |
|---|---|
| Kratochwill ve ark. 2010, WWC Single-Case Designs Technical Documentation, https://files.eric.ed.gov/fulltext/ED510743.pdf | Evrede en az 3 ölçüm (çekinceli), tam karşılamak için 5; AB deseni nedensel sonuç vermez; gözlemciler arası uyum ölçümlerin en az %20'sinde; görsel çözümlemede altı özellik (düzey, eğilim, değişkenlik, ilk değişim, örtüşme, tutarlılık) |
| Kubina ve ark. 2021, 1.433 grafik, https://centralreach.com/wp-content//uploads/2023/01/Kubina-Kostewicz-King-Brennan-Wertalik-Rizzo-Markelz.pdf | Veri çizgisinin evre çizgisini geçmemesi (%91), evre adları (%96), eksen başlıkları; gerçek zaman biriminin çoğu grafikte eksik olması |
| Snyder ve ark. 2019, hasta bildirimli sonuçların gösterimi, https://eprints.whiterose.ac.uk/138777 | Tek kişi için zaman çizgisi; yönün açık yazılması; kâğıtta ve gri tonda okunması; sadelik |
| Iovannone ve ark. 2024, 135 değerlendirme ve 129 plan, https://pmc.ncbi.nlm.nih.gov/articles/PMC11200863/ | Planların en sık eksikleri: uygulama sadakati planı (%93,1 sıfır puan), ortam olayları, davranışa verilecek karşılık. İzleme bölümü yalnız %10'da yeterli, hedef davranış tanımı %49,3'te yeterli |
| SingleCaseES belgesi, https://cran.r-project.org/web/packages/SingleCaseES/vignettes/Effect-size-definitions.html | NAP güven aralığının denklemi (Newcombe yöntem 5) |

**Kısmen görülen:** SCRIBE 2016 (PMC5214372). Madde listesi makine özetinden alındı, bir bölümü kelimesi kelimesine doğrulandı.

**Açılamayan, yalnız arama özetinden bilinen (dayanak sayılmadı):** NICE NG11, CASP ABA Practice Guidelines 3.0, Watts ve Stenhoff 2021,
Dart ve Radley, PENT "Essential 10". CDC (Fisher ve ark. 2003) ve NAP (Parker ve Vannest 2009) raporda zaten kullanılan
yöntemlerin özgün yayınlarıdır; tam metinleri bu işte açılmadı.

## 2. Zaten karşılananlar

Tek çocuk için zaman çizgisi, dönem ortancaları, başlangıç aralığı, seans ve müdahale işaretleri, renge ek olarak biçim ve çizgi türü,
az veride yön yazmama, NAP ve CDC, "birlikte görüldü" dili, ham haftalık değerlerin ekte verilmesi, eksik kayıt haftalarının ayrı gösterilmesi.

## 3. Eksikler ve yapılanlar

| Eksik | Dayanak | Yapılan |
|---|---|---|
| Ne yapılacağı bölümlere dağılmış, kim ve ne zaman yok | Iovannone 2024 (izleme %10) | İlk sayfada **Eylem planı**: konu, dayanak sayı, iş, kim ve nerede, yeniden bakma günü, ölçüt (en çok 6 satır) |
| Davranışın gözlenebilir tanımı raporda yok | SCRIBE 14; Iovannone 2024 | Uzmanın açıklaması "Tanım" olarak her davranışın üstünde; boşsa bu açıkça yazılır ve plana iş olarak girer |
| Düzey, aralık, etki büyüklüğü ve belirsizlik tek yerde değil | SCRIBE 18; WWC | **Sayısal özet**: ortanca (aralık), hafta sayısı, fark, NAP ve %95 güven aralığı, CDC, strateji yazılan olay |
| Veri çizgisi müdahale çizgisini geçiyor | Kubina 2021 | Çizgi müdahalede kesilir (`rapor.md` §13.8'deki açık madde kapandı) |
| İlk evrenin adı yok, eksen başlığı "olay", yatay eksende yalnız ilk ve son hafta | Kubina 2021 | "Müdahale öncesi" adı, tam eksen başlığı, hafta numarası ve takvim günü |
| Kaydı kimin, nerede tuttuğu; tek gözlemci; şiddetin ölçülmediği yazmıyor | SCRIBE 11–14, 21, 23; WWC | Başlıkta "Veri kaynağı" ve "Karşılaştırma"; sonda **Ölçüm, yöntem ve kaynaklar** (yalnız uzman baskısı) |
| Yüzdelerin paydası strateji tablosunda yok | Snyder 2019 | Olumlu tepki payının altında "15 / 20" |
| Güçlü yanlar eksik | Raporun dengeli olması (karar) | Yerleşen adımlar (en çok 2) özetin "Olumlu" satırında |
| Sayfa tek başına kalınca kimin raporu belli değil | Uygulama kararı | Her sayfanın altında ad, dönem, sayfa / toplam |
| Uzmanın görüşü yalnız elle yazılabiliyor | Uygulama kararı | Rapor ekranında "Uzman yorumu"; yalnız basılır, kaydedilmez |
| Ebeveynin hiç işlem yapmadığı hafta 0 olay sayılıyordu; kayıt kesilince davranış azalmış görünüyordu | Codex incelemesi; WWC (ölçüm yoksa veri noktası yok) | O hafta boş bırakılır, hesaba girmez |

**Codex incelemesi (22 Aralık 2026):** geliştirme Claude, kontrol Codex. Üç turda 10, 7 ve 2 bulgu çıktı; hepsi ele alındı; testleri `tests/reportPlan.test.mjs` sonunda.

## 4. Kararlar ve gerekçeleri

- **Eylem planı kuralla kurulur, yapay zekâ yok.** Her satır rapordaki bir sayıya dayanır; sıra: olumsuz değişim, desteğe ihtiyaç duyan adım
  ve durum, az kayıt, izlenecek değişim, kayıt kalitesi, sürdürülecekler. Ölçütler (4 hafta, %60) Moyo'nun kuralıdır, norm değildir; uzman değiştirebilir.
- **Kısa dönemde karşılaştırma yok, yalnız sayım.** WWC'nin 3 ve 5 ölçüm sınırıyla uyumlu; plan ilk karşılaştırma gününü verir.
- **Güven aralığı çekinceyle verilir.** Haftalar bağımsız değildir; bu, raporun sonunda yazar.
- **Bölüm başına "Yöntem / Dayanak" satırları geri gelmedi** (2 Aralık kararı). Aynı bilgi yalnız sonda, tek yerde.
- **Aile sürümü değişmedi:** plan, sayısal özet, tanım ve yöntem yok; yalnız grafik düzeltmeleri ortak.
- **Eksen kesilmez, sıfırdan başlar;** adım aralıkları değere daha yakın seçilir (6, 8, 30 gibi), yoksa çizgi grafiğin altına sıkışıyordu.

## 5. Bugün yapılamayanlar (yeni veri ister)

1. Hedef davranış başına sayısal hedef ve hedef çizgisi ("haftada en çok 2, 4 hafta üst üste"): yeni sütun, formda alan.
2. Olayın şiddeti ve zarar bilgisi: yeni sütun ve Moyo (ebeveyn) tarafında soru.
3. İkinci gözlemci (öğretmen, öteki ebeveyn) ile uyum: Moyo tarafında aynı günün iki kez kaydı.
4. Stratejinin plana uygun uygulanıp uygulanmadığı: kısa bir uygulama kontrol listesi.

Bu dördü olmadan rapor bir **ev kaydı ilerleme raporudur**; tam bir işlevsel değerlendirme ya da araştırma raporu değildir ve öyle sunulmaz.

## 6. Değişimin anlatımı (24 Aralık 2026)

Oguz'un sorusu: raporun özetindeki "(40 yüzde puan arttı)" ne demek; literatür ve rapor diliyle güncellensin. Kurallar ortak `sozlesme/rapor.md` §17; burada dayanaklar.

| Kaynak | Ne diyor | Bizdeki karşılığı |
|---|---|---|
| [ONS Service Manual, yüzdeler ve yüzde puanlar](https://service-manual.ons.gov.uk/content/numbers/percentages) (açıldı) | Yüzde puan iki yüzdenin farkıdır; yüzde değişimle karıştırılmamalı | "Yüzde puan" yalnız eşik tanımında ve tablo sütununda, örneğiyle; cümlede iki değer |
| [Cochrane CD006776, Akl ve ark. 2011](https://doi.org/10.1002/14651858.CD006776.pub2) (özet sayfası açıldı) | Göreli değişim mutlak değişimden daha büyük algılanıyor | "%40 azalma" tek başına yazılmaz, iki değerin yanında durur |
| [CDC Clear Communication Index](https://www.cdc.gov/ccindex/tool/page-16.html) (açıldı) | Sayının ne anlama geldiği bağlamında açıklanmalı; nitel sözcük kullanılınca sayısı da verilmeli | "çıktı / düştü" hep değeriyle; yön "(olumlu)" ya da "(olumsuz)" olarak yazılı |
| [TÜİK verisini aktaran TRT Haber metni](https://www.trthaber.com/haber/ekonomi/issizlik-rakamlari-aciklandi-939757.html) (açıldı; bültenin kendisi değil) | "0,3 puan artarak yüzde 8,5 oldu": Türkçe kullanımda fark yeni değerle birlikte | İki uç birlikte yazılır |
| Carelon ABA tedavi raporu kılavuzu (yalnız arama özetinden; sayfa açılmadı) | Her hedef için başlangıç ölçümü ve bugünkü düzey | "ilk 4 haftada %56 iken son 4 haftada %75'e çıktı" |

**Doğrulanamayanlar:** SCRIBE 2016 metni ve Dergipark'taki iki makale bu taramada açılamadı; Türkçe tek denekli çalışmalarda "ortanca" mı "medyan" mı yaygın, doğrulanmadı. "Ortanca" (TDK) kaldı ve yöntem notunda tanımlandı.

**Moyo ile fark:** Moyo kendi ekranlarında yüzde yazmaz ("40 adımın 32'si"). Uzman raporunda yüzde kalır, çünkü dönemlerin plan sayısı farklıdır ve sınıf eşikleri (%60, %80, %90) orandır; adım sayısı eylem planında yanında yazar ("12 / 28 gün"). Aileye giden metinde Moyo'nun terimleri kullanılır.
