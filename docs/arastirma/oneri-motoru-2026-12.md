# Öneri motoru ve Bulgu / Öneri mekanizması: araştırma ve karar notu (13 Aralık 2026)

İş: kullanıcı isteği (Moyo Mercek): hedef davranış ve rutin / adım önerilerini geçmiş veri ve hedeflerle optimize etmek; aynı
ilkelerle raporlardaki Bulgu ve Öneri mekanizmasını iyileştirmek. Kod `src/lib/recEngine.ts`, `src/components/RecCard.tsx`,
`src/lib/trendCore.ts` (`cdc`, `countShift`), `src/lib/behaviorPill.ts`, `src/lib/prepCore.ts`; sözleşme ortak `sozlesme/akislar.md` 24.2.
Kural (ortak CLAUDE.md 7): önce kendini kanıtlamış çalışma ve araçlar; tanıtım sayfası değil makale, standart ya da kaynak kod.

## 1. Kullanıcının ön çalışmasının doğrulanması

| İddia | Doğrulama | Bizim için anlamı |
|---|---|---|
| Anthropic Contextual Retrieval (BM25 + vektör) | Doğru. Parçaya bağlam ekleyip hem gömmeye hem BM25'e koymak, ilk 20'de bulunamayan parça oranını %35 (gömme), %49 (+ BM25), %67 (+ yeniden sıralama) azaltmış. Aynı yazı: bilgi tabanı 200 bin token'dan küçükse RAG kurmadan hepsini isteme koymayı önerir. | Bizim bilgi tabanımız (62 davranış, 16 rutin, 298 adım) çok küçük. Uyguladığımız kısım "bağlam zenginleştirme": kütüphane kayıtlarına elle `themes` (ilişkili rutin konusu) ve `pair` (yerine geçecek davranış) eklendi. Vektör veritabanı gerekmiyor. |
| Stanford CS324 / Hugging Face: DPO | DPO doğru ve kanıtlanmış (Rafailov ve ark., NeurIPS 2023): ödül modeli kurmadan, tercih çiftleriyle bir dil modelinin ağırlıklarını eğitir. | DPO bir dil modeli üretimini eğitir. Bizde öneriyi dil modeli üretmiyor; ayrıca lansman öncesi tercih verisi yok ve sağlık verisiyle model eğitmek KVKK açısından ayrı karar ister. Şimdi gerekmez. Bunun yerine kabul / gizleme olayları kaydediliyor (`rec.*`); veri birikince önce basit ağırlık ayarı. |
| Eugene Yan ve ark., "What We Learned from a Year of Building with LLMs" | Doğru (O'Reilly, 2024; Yan, Bischof, Frye, Husain, Liu, Shankar). Öneriler: anahtar sözcük (BM25) güçlü bir taban; hibrit arama; önbellek; yapılandırılmış çıktı; ince ayarı geciktir ("istemle %90'a geliyorsan ince ayar değmeyebilir"). | Uygulandı: kurallı, açıklanabilir taban; önbellek (`useCached`); çıktı yapılandırılmış (`Rec` türü: anahtar, puan, kaynak, nedenler). İnce ayar yok. |
| modelcontextprotocol/servers (Memory) ~92,8 bin yıldız | Yakın: sayfada 91,9 bin. Depo kendini "üretim için hazır çözüm değil, eğitici örnek" diye tanımlıyor. | MCP, bir dil modeli istemcisini veriye bağlamak içindir (geliştirici aracı). Uygulama içi öneri için gerekmez. |
| crystaldba/postgres-mcp ~3,5 bin | Doğru (3,5 bin). Kısıtlı (salt okur) kip "hâlâ geliştiriliyor"; güvensiz saklı yordam dilleri açıksa salt okuma aşılabilir diye uyarıyor. | Üretim veritabanına (çocuk sağlık verisi) bir dil modeli üzerinden bağlanmak güvenlik ve KVKK riski. Önerilmez. |
| qdrant/mcp-server-qdrant ~1,6 bin | Resmî Qdrant MCP sunucusu; varsayılan gömme modeli `all-MiniLM-L6-v2` (model kartı dili İngilizce olarak etiketliyor). | Türkçe metinde varsayılan model zayıf kalır; vektör deposu da yeni bir dış servis demek. Gerekmez. |

**Sonuç:** önerilen mimari (Memory + Qdrant + postgres-mcp + DPO) büyük ölçekli, dil modeli üreten sistemler içindir. Bizim
ölçeğimizde (bir uzmanın bir ailesi, küçük kütüphane) ve hassas sağlık verisinde orantılı olan: cihazda, kurallı, açıklanabilir
sıralama + kabul kaydı. Hiçbir danışan verisi yeni bir servise gitmez. Google'ın "Rules of Machine Learning" kuralları da bunu
söyler: makine öğrenmesiz başlamaktan çekinme (1), ilk model basit olsun ve altyapı doğru kurulsun (4), sunarken kullanılan
özellikleri kaydet (29).

## 2. Kendini kanıtlamış örnekler (ne aldık)

- **Gmail Smart Reply** (Kannan ve ark., KDD 2016): yanıtlar serbest üretilmez, önceden seçilmiş bir yanıt kümesinden gelir;
  anlam kümeleriyle çeşitlilik sağlanır; ayrı bir "tetikleme" modeli öneri gösterilip gösterilmeyeceğine karar verir; örnekte üç öneri.
  → Kürasyonlu kütüphane, en çok 3 öneri, aynı kaynaktan en çok 2 (çeşitlilik), eşik altında hiç gösterme.
- **HL7 CDS Hooks kartı** (klinik karar destek standardı): kısa özet, kaynak, öneri ve kullanıcının neden uygulamadığı.
  → Her öneri satırında tek satır "neden", ana işlem ve "Gösterme"; gösterilen / açılan / gizlenen / kabul edilen kayda düşer.
- **Uyarı yükünü azaltma** (McGreevey ve ark., Applied Clinical Informatics 2020, dört sağlık sistemi): az ve isabetli uyarı;
  yönlendirme gücü isabetle orantılı olsun; uyarıyı tetikleyen hasta verisini göster; sürekli geçilen uyarıyı gözden geçir.
  → Kesintisiz kart (hiçbir şeyi engellemez), neden satırı, gizlenen öneri 90 gün gelmez, ailenin eklemediği öneri 60 gün gelmez.
- **Öneri açıklamaları** (Nunes ve Jannach, sistematik derleme): açıklamalar en çok şeffaflık ve güven içindir; çoğu çalışmada
  olumlu ya da yansız etki. → Neden metni sayıyla ve kaynakla ("Aile son 8 haftada 3 ayrı gün bildirdi, en son 10 Ara").

## 3. Öneri motoru (uygulanan)

Hepsi cihazda, sunucudan zaten okunan satırlarla; yapay zekâ ve ağ yok; hiçbiri kendiliğinden uygulanmaz.

1. **Hedef davranış** (Davranışlar ve Olaylar › Hedef davranışlar'ın başında "Önerilen"):
   - Ailenin hedefe bağlamadan bildirdiği olaylar ("Hiçbiri" ile) ve eski davranış kayıtları kütüphaneyle eşleşir; son 8 haftada
     en az 2 ayrı gün (kütüphanede olmayan, ailenin kendi yazdığı ad için 3 gün) → "Aile son 8 haftada n ayrı gün bildirdi".
   - Azaltılacak etkin hedefin yerine öğretilecek karşı davranışı (kütüphane `pair`; uygulamalı davranış analizinde yerine
     geçen davranışı öğretme ilkesi): "Sırasını beklememe" → "Sırasını bekleme".
   - Var olan (arşivdeki dahil) hedef tekrar önerilmez. "Ekle" formu ad ve yönle açar; formdaki öneri kutuları gerisini önerir.
2. **Rutin** (Aileye öner sayfasının başında): etkin hedeflerin ilişkili olduğu hazır rutin konusu (`themes`), çocuğun yaşına uyan
   sürümü; ailede olmayan en az 2 adımı olmalı; bekleyen ya da 60 gün içinde eklenmeyen rutin gelmez. Hiç adımı olmayan ve
   rutine bağlanacak hedefi olmayan aileye başlangıç için sabah / akşam rutini.
3. **Adım**: hedef alışkanlığın adımları (`routine.find`) ve ailenin zorlandığı adım (son 14 günde en az 5 kez planlı, onay
   %40'ın altında) için aynı becerinin daha kolay adımı (davranış biçimlendirme: tepki eforunu düşürme).

Kayıt (birinci taraf, kişisel veri yok): `rec.show {surface, keys, sources, n}`, `rec.open {surface, key, source, rank}`,
`rec.hide {…}`, `rec.accept {surface, key, n | same}`. Ölçü: gösterilen öneri başına kabul oranı, kaynak ve sıra başına.

## 4. Bulgu ve Öneri mekanizması (iyileştirilen)

Önceki durum: değişim ortancalar arası %20 ve 1 birim farkla, iki haftalık özetler %30 farkla "olumlu / olumsuz" oluyordu.
İki zayıflık: (a) başlangıçta zaten süren eğilim değişim sayılıyordu; (b) küçük sayılarda rastlantı farkları renkleniyordu.

1. **Muhafazakâr çift ölçüt (CDC)** — Fisher, Kelley ve Lomas (JABA 2003): önceki dönemin ortalama ve en küçük kareler eğilim
   çizgileri sonraki döneme uzatılır, beklenen yöne 0,25 standart sapma kaydırılır; iki çizginin de ötesindeki hafta sayısı tek
   yönlü binom testinde p < ,05 olmalı. Benzetim çalışmalarında yanlış pozitifi bölme-orta yönteminden iyi denetlemiş; klinik
   besleme verisinde uzman görsel analizcilerle uyumu, analizcilerin kendi aralarındaki uyumla aynı düzeyde (Taylor ve Lanovaz,
   JABA 2022). Uygulama: R2 (müdahale önce / sonra) ve R2a (ilk / son yarı), sonraki dönem en az 5 hafta. Olumlu yön ölçütü
   karşılamazsa Bulgu "Bu azalma henüz kesin değil: …" diye çekinceli, Öneri "sürdürün; 2–3 hafta daha izleyin", özette
   "(henüz kesin değil)". Olumsuz bulgu çekincesiz kalır (kötüleşmeyi geç fark etmek, iyileşmeyi geç onaylamaktan pahalıdır);
   ölçüt her durumda Ayrıntı'da. Rutin onay oranında kullanılmadı: oran %100'le sınırlı ve rutinin ilk haftaları öğrenme dönemi;
   eğilimin uzatılması anlamsız sonuç veriyordu.
2. **İki eşit dönemin sayı farkı** (hedef davranış kartının hapı ve seans hazırlığının Bak satırı): iki Poisson oranının koşullu
   kesin testi (toplam sabitken az olan dönem Bin(n, 0,5)); p ≥ ,05 ise yön yazılmaz, hapta "Fark rastlantıyla açıklanabilecek
   kadar küçük". Örnek: 8'e 13 olay (p ≈ ,19) artık yeşil değil; 3'e 15 (p ≈ ,004) yeşil. Seans hazırlığında gürültüden soru düşmez.
3. Korunanlar: WWC evre ölçüsü (en az 3, çekincesiz 5 ölçüm; Kratochwill ve ark. 2010), NAP (Parker ve Vannest 2009),
   Theil–Sen seyir, başlangıç aralığı (R4), kısa veride "İlk izlenim / Erken sinyal".

## 5. Karar bekleyenler ve sonraki adımlar

- Kütüphanedeki `themes` ve `pair` eşlemeleri klinik içeriktir; bir uzmanın gözden geçirmesi gerekir (kütüphanenin geri kalanıyla birlikte).
- Önerilerin cihazlar arası eşitlenmesi (gizleme şimdi yalnız bu cihazda) ve uzmanın kendi geçmişinden (öteki danışanlarında
  sık kullandığı hedefler) öneri: sunucu okuması ister, ikinci aşama.
- `rec.*` verisi birikince (ör. birkaç yüz gösterim) kaynak ve sıra başına kabul oranına bakılıp ağırlıklar ayarlanır; dil modeli
  ve DPO ancak öneri metni üretmek gerekirse ve KVKK kararından sonra.

## Kaynaklar

Açılıp okunanlar:
- Anthropic, "Introducing Contextual Retrieval": https://anthropic.com/news/contextual-retrieval
- Rafailov ve ark., "Direct Preference Optimization" (NeurIPS 2023): https://arxiv.org/abs/2305.18290
- Yan ve ark., "What We Learned from a Year of Building with LLMs (Part I)": https://oreilly.com/radar/what-we-learned-from-a-year-of-building-with-llms-part-i/
- Google, "Rules of Machine Learning": https://developers.google.com/machine-learning/guides/rules-of-ml/
- modelcontextprotocol/servers: https://github.com/modelcontextprotocol/servers
- crystaldba/postgres-mcp: https://github.com/crystaldba/postgres-mcp
- Qdrant MCP: https://qdrant.tech/documentation/qdrant-mcp/oss/ · README: https://raw.githubusercontent.com/qdrant/mcp-server-qdrant/master/README.md
- all-MiniLM-L6-v2 model kartı: https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2
- Kannan ve ark., "Smart Reply" (KDD 2016): https://ar5iv.labs.arxiv.org/html/1606.04870
- HL7 CDS Hooks yanıt yapısı: https://hl7.org/fhir/tools/en/StructureDefinition-CDSHooksResponse.html
- McGreevey ve ark., "Reducing Alert Burden in Electronic Health Records" (2020): https://pmc.ncbi.nlm.nih.gov/articles/PMC6938713
- Nunes ve Jannach, "A Systematic Review and Taxonomy of Explanations in Decision Support and Recommender Systems": https://arxiv.org/pdf/2006.08672
- Fisher, Kelley ve Lomas (2003), JABA 36(3): https://pmc.ncbi.nlm.nih.gov/articles/PMC1284456 (yalnız özet açıldı; yöntem ayrıntısı scan R paketi belgesinden)
- scan R paketi `cdc()`: https://search.r-project.org/CRAN/refmans/scan/html/cdc.html
- Taylor ve Lanovaz (2022), JABA 55(3): https://pmc.ncbi.nlm.nih.gov/articles/PMC9323513/
- KVKK 7499 sayılı değişiklik özeti (madde 6 ve 9): https://www.erdem-erdem.av.tr/bilgi-bankasi/kisisel-verilerin-korunmasi-kanununda-neler-degisti
