# Arayüz ve şema denetimi (QA)

Önizleme web'de çalıştığı için iPhone'un yerleşim motorundaki (Yoga) farkları ve sahte deneme veritabanının gerçek
Supabase'den farklarını göstermez (5 Kasım 2026'da iki hata böyle kaçtı: telefonda çöken Takip Planı başlığı, PostgREST
"more than one relationship" hatası). Bu araçlar ikisini de yakalar.

## 1. Telefon/iPad arayüz taraması

```
bash preview/build.sh                      # preview/out/clinic.html
W=393 node tools/qa/crawl.js               # iPhone 15/16 (375: SE/mini, 820: iPad dikey; iPad için H=1180)
W=1440 H=900 THEME=dark node tools/qa/crawl.js   # web, koyu tema (THEME=light|dark; varsayılan light)
```

**Gezinme (7 Aralık 2026 yeni görünüm):** alt ana menü yok. Dar düzende (< 900 px) sayfalar arası geçiş soldan açılan
çekmeceyle (`menu-button` → `drawer-clients|calendar|library|account`, Hızlı erişim `drawer-quick` / `drawer-client`),
geniş düzende yan panelle (`panel-clients|calendar|settings`, daraltma `panel-toggle`; daralmış şeritte simgeler
`aria-label` ile) yapılır; betikteki `go(p, hedef)` ikisini de saklar. Açılış: telefonda son açılan danışan (yoksa tek
danışan, birden çoksa liste; danışanı olmayan hesapta örnek aile Deniz), web'de hep Danışanlar. Adımlar ayrıca çekmece
ve paneli, Hesap › Görünüm'de Koyu ↔ Açık geçişini, takvimin dört görünümünü (telefonda `cal-view` menüsü: Liste · Gün ·
Çoklu gün · Ay; web'de `cal-web-day|week|month|list`), ada@'nın örnek aile kartını ve kilitli aile satırını
(`demo.family_limit` = 1) gezer. `THEME` Playwright'ın `colorScheme`'ini verir (Görünüm "Sistem" ona uyar); ekran
görüntüleri `deviceScaleFactor` 1 ile.

**Erişilebilirlik (11 Aralık 2026):** `A11Y=1` her adımda axe-core ile WCAG 2.1 A/AA denetimi yapar (kurulum
`npm i -g axe-core`); bulgular adım satırına ve sonda kural başına özete yazılır. Bu ortamda tarayıcı indirilemediği için
GitHub'da çalışır: Actions › Erişilebilirlik › Run workflow (haftada bir de kendiliğinden), özet iş sayfasında.

Dört deneme hesabıyla (uzman@, ekip@, ada@, bitti@) ana ekran, pencereler, Kaynak kütüphanesi, danışanın bütün
bölümleri (Ebeveyn Eğitimi ve Davranışlar ve Olaylar dahil, iki "Ebeveyn deneyimini önizle" akışı uçtan uca), takvim ve
ayarlar gezilir. Varsayılan geçiş Takip Planı kapalıyken (uzaktan ayar `care_plan` yok; lansman düzeni: menü aç/kapat, örnekli anlatım
kartları, örnek aile eğitim turu); Takip Planı açıkken eski düzeni gezmek için `PLAN=1`, ebeveyn eğitimi açıkken (kütüphane, eğitim, eğitim turu) `TRAINING=1` (23 Kasım 2026: ikisi de varsayılan kapalı). Yalnız kütüphane + eğitim + davranış adımları için `TRAINING=1 ONLY=training` (masaüstü: `W=1440 H=900`). Yalnız "Nasıl kullanılır?" turunun yedi adımı için `ONLY=help` (`help`, `help-2`, `help-routine`, `help-behavior`, `help-5`, `help-report`, `help-7`). Her adımda `yoga-emu.js` iOS'u taklit eder:
- çok satırlı flex kapsayıcıda satırlar gerilmez (Yoga `alignContent: flex-start`),
- `flex: 1` (temel 0) öğe, satır yönündeki kapsayıcının içerik genişliğine katkı vermez,
- metin (Text) kendiliğinden daralmaz (Yoga `flexShrink: 0`),
sonra ezilen (sözcük ortasından kırılan), ekrandan taşan, kartın kenarında kesilen ve üst üste binen yazılar
listelenir. Çıktı: adım başına `temiz` ya da bulgu; ekran görüntüleri ve `api.json` işletim sisteminin geçici
klasöründe `clinicapp-qa/out-<genişlik>-<tema>/` altında (`OUT=` ile değişir). Görüntüleri bir alt ajana baktır (ana pencereye değil).

Üyelik adımından sonra iptal öncesi akış da gezilir ("Aboneliği yönet" → soru → seçenek → çıkış; uzaktan ayar `cancel_flow`,
önizlemede açık, `PLAN=1` geçişinde kapalı) ve sonda taklit App Store durumları (ödeme alınamadı, yenileme kapatıldı).

## 2. Veritabanı istekleri ↔ gerçek şema

```
bash tools/qa/db.sh <ortak yolu>                      # qa_canli (uygulanmış göçler) + qa_onerili (+ proposed)
python3 tools/qa/api-check.py <out>/api.json          # gezintide yapılan her istek: tablo, sütun, gömme, işlev, parametre
python3 tools/qa/rpc-static.py                        # koddaki bütün supabase.rpc('…', {…}) çağrıları
```

"Canlı şemada sorun, önerilerle de sorun" altında bir satır varsa gerçek hatadır. "Yalnız canlıda yok" satırları
bekleyen öneri SQL'ine bağlıdır; uygulama orada eski sunucu davranışına düşmelidir. Önizleme istek kaydı
`preview/demo-supabase.ts` içindeki `window.__apiLog` kancasıyla (yalnız betik verince) tutulur.
