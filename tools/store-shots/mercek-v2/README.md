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

```bash
bash preview/build.sh                                  # preview/out/clinic.html
cp preview/out/clinic.html tools/store-shots/mercek-v2/out/clinic.html   # ya da SHOT_URL=file://…/clinic.html
node tools/store-shots/mercek-v2/run.js phone <klasör>/iphone [01 …]     # 390 × 844 ×3, telefon düzeni
node tools/store-shots/mercek-v2/run.js ipad  <klasör>/ipad  [01 …]      # 900 × 1000 ×1,5, sol menülü düzen
node tools/store-shots/mercek-v2/render.js             # başlıklı panorama → slice.py → kareler
```

- Betiklerdeki ekran numaraları ilk 8 karelik çekimin numaralarıdır (01 pano, 02 rutin, 03 davranış, 04 hedef davranış, 05 seans, 06 rapor,
  07 davet, 08 ekip); `render.js` yeni sıraya göre dizer. Yollar çalışma klasörüne göredir (`FONTS`, `SHOTS`, kit yolu): çalıştırmadan önce düzelt.
- `run.js` ekrandaki metni denetler (eğitim, modül, Kütüphane, Kaynak, Nazlı, macera, ClinicApp, hata metni yok) ve kenarda / yüzen alt menünün
  kenarında kesilen yazı olup olmadığına bakar (`fits.js`, `framefit.js`). Kaydırma değerleri deneme verisine ve ekran içeriğine bağlıdır.
- **30 Kasım 2026 yeniden çekimi (24 Kasım uygulama sürümü, clinic-app#98 = TestFlight 157):** altı kare iki cihazda bu sürümün ekranlarıyla.
  Pano karesi uygulamanın başlığından başlar (iPhone 14 pt, iPad 12 pt kaydırma; başlık görünür, yüzen menünün ve ekranın kenarında yarım yazı
  yok; katı kart / simge denetimi bu aralıkta değer geçirmediği için sabit değer). Çekimde klinik adı "Örnek Klinik" (deneme verisindeki
  "Örnek Danışmanlık Merkezi" telefonda 24 pt başlıkta üç satıra kırılıyor). Pano karesinde bildirimler okunmuş sayılmaz (`KEEPNOTIF`, zil
  işareti görünür). Metin denetiminde "Sorumlu", "Güne hazır sabah", "Sakin akşam" var.
- `render.js` yolları ortamdan: `FONTS` (poppins-{latin,latin-ext}-{700,800}-normal.woff2; `npm pack @fontsource/poppins` → `files/`),
  `SHOTS_DIR` (içinde `iphone/` ve `ipad/`, yeni sırayla `01–06.png`: çekim numaraları 07, 01, 02, 03, 04, 06), `OUT_DIR` (panorama);
  `python3 -I slice.py <OUT_DIR>` kareleri `<OUT_DIR>/iphone|ipad/` altına yazar.
- Alt menü gizlenmez; açılan pencereler uygulamanın çizdiği gibi çekilir. Görseller alt ajanda gözle kontrol edilir.
