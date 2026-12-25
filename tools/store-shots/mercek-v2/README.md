# Moyo Mercek mağaza seti, eğitimsiz (24 Kasım 2026)

Ebeveyn eğitimi kapalıyken (bayrak `parent_training` tanımsız) çekilen App Store seti; iPhone 6,3" (1206 × 2622) ve iPad 13" (2064 × 2752).
Son hâli "App Store Görselleri" sayfasında: https://claude.ai/artifact/TZSKSduPVVHwYeSCMtfcMi (`mercek/iphone_01–06.jpg`, `mercek/ipad_01–06.jpg`;
setten çıkan seans hazırlığı ve ekip kareleri `mercek-kayit/`).

**Sıra ve metinler (kullanıcı, 24 Kasım 2026; başlıklar noktasız):**
1. Davet formu: "Ebeveyni davet edin" / "Onaylayınca çocuğun takibi için paylaşım başlar."
2. Pano: "Seans dışı zamanda süreci takip edin" / "Danışanlarınızı tek ekrandan takip edin: Ebeveynden gelenler ve sessiz kalanlar."
3. Ev Rutinleri › Haftalık: "Çocuğun rutinlerini kolayca görün" / "Rutinler ve sorumluluklar, haftalık tabloda takip edilebilir."
4. Davranışlar ve Olaylar: "Ebeveynden gelen kayıtları görün" / "Ebeveynin bildirdiği davranışları, tarih ve olay örgüsüyle takip edin."
5. Yeni hedef davranış formu: "Takip edilecek hedef davranış belirleyin" / "Ebeveyn önerilerinizi uygulasın, gözlemlesin, size bildirsin."
6. Rapor: "Süreç gözlem raporunu ebeveynle paylaşın" / "Kolay takip edilebilir bir rapor özeti paylaşın, sonuçları görünür kılın."

Örnek aile "Deniz" (deneme verisinde Nazlı'nın adı değiştirilir), veriler uydurma.

**8 Aralık 2026: yeni iOS görünümüyle yeniden çekildi** (kullanıcının 8 Aralık isteği: mağaza görselleri uygulamanın yeni görünümüyle hizalı).
Ekranlar güncel önizlemeden (itmeli çekmece, açık cam bölüm çubuğu, gri zemin + beyaz kart); çerçeve yeni dille: zemin `#F7F7F8` düz,
başlık `#171717`, alt başlık `#5C5C5C`, lacivert zemin / renkli leke / yeşil yok, cihaz çerçevesi nötr koyu (`#1C1C1E`) ve yumuşak gölge.
Metinler 24 Kasım'daki gibi (bir harf değişmedi). Not: 3. karenin alt başlığı "haftalık tabloda" diyor, Ev Rutinleri artık kartlı tek sayfa.

```bash
# preview/out/clinic.html hazır olmalı (bash preview/build.sh); başka dosya için SHOT_URL=file://…/clinic.html
node tools/store-shots/mercek-v2/run.js phone <klasör>/iphone [01 …]     # 390 × 844 ×3, telefon düzeni
node tools/store-shots/mercek-v2/run.js ipad  <klasör>/ipad  [01 …]      # 900 × 1000 ×1,5, "Web görünümü" (yan panel simge şeridi)
STORE_FONTS=<poppins woff2 klasörü> SHOTS_DIR=<klasör> OUT_DIR=<klasör>/render node tools/store-shots/mercek-v2/render.js
OUT_DIR=<klasör>/render SLICE_DIR=<çıktı> python3 tools/store-shots/mercek-v2/slice.py   # <çıktı>/iphone_01–06.jpg, ipad_01–06.jpg
```

- Ekran numaraları karelerin sırasıdır (01 davet, 02 pano, 03 Ev Rutinleri, 04 Davranışlar ve Olaylar, 05 yeni hedef davranış, 06 rapor).
  Telefonda gezinme çekmeceden (`menu-button` → `drawer-*`) ve alttaki bölüm çubuğundan (`[role=tab]`: Rutin, Davranış, Gelişim); 04 hedef
  davranışın alttan penceresi (`B04`), 06 Gelişim › Rapor. iPad'de bölüm menüsü kartından. Kaydırma tercihleri ortam değişkeniyle (`D0n`, `R0n`).
- Poppins (600/700/800, latin + latin-ext) `npm pack @fontsource/poppins` ile alınır, `STORE_FONTS` gösterir.
- `run.js` ekrandaki metni denetler (eğitim, modül, Kütüphane, Kaynak, Nazlı, macera, ClinicApp, Sorumlu, hata metni yok) ve kenarda kesilen
  yazıya bakar (`fits.js`, `framefit.js`). Telefon 03 ve 06'da yüzen cam çubuğun arkasındaki metin denetimi kapalı (çubuk altındaki içerik
  uygulamada da arkasından solarak görünür; uzun sayfada çubuğu boş bırakan kaydırma yok); 02'de son kart alt kenarda kesilir (metin değil).
- Alt çubuk gizlenmez; açılan pencereler uygulamanın çizdiği gibi çekilir. Görseller alt ajanda gözle kontrol edilir.

**14 Aralık 2026: 1.0.0 mağaza seti (Koordinatör iletisi: Apple'da 1.0 için görsel yok; iPad 13" zorunlu + iPhone 6,9").** Ekranlar güncel
önizlemeden yeniden çekildi; iPhone 6,9" için `render.js iphone69` (aynı yerleşim, 1320/402 ölçek → 1320 × 2868) eklendi, `slice.py` `SLICE_FMT=png`
ile saydamlıksız PNG yazar. 16 Aralık'ın kareleri depoda `tools/magaza/ekran/` (eski set, yüklenmez; `iphone69_01–06.png`, `ipad_01–06.png`); yüklemeyi Koordinatör yapar.

```bash
OUT_DIR=<klasör>/render node tools/store-shots/mercek-v2/render.js iphone69 ipad
OUT_DIR=<klasör>/render SLICE_DIR=<yeni klasör> SLICE_FMT=png python3 tools/store-shots/mercek-v2/slice.py
```

- iPad bölüm adları 12–13 Aralık'tan beri "Rutin", "Davranış" (`capture-ipad.js`). Telefon 03'te rutin analizi kartları önde: rutin kartını üste
  almak için `A03='1 rutin · 12 adım' D03=749 R03=4` (14 Aralık setinde böyle çekildi).
- Ödeme ekranı (abonelik inceleme görseli) `tools/magaza/odeme-ekrani.png` (Yıllık) ve `odeme-ekrani-aylik.png`: önizlemede `demo.store_ios`
  açık, iPad 1024 × 1366 ×2, Hesap › Üyelik, "Ekibin mi var?" ile Klinik kutusu açık, çerez bandı kapalı.
