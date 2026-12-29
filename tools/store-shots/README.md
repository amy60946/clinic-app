# Mağaza ekran görüntüleri (App Store)

Önizlemenin deneme verisinden iPad 13" (2752×2064, yatay) ve iPhone 6.9" (1320×2868, dikey) görüntüleri üretir. Uygulama kodu değişmez: deneme verisi tarayıcı deposunda betikle düzenlenir (`editdb.js`), iOS yazıları geçici bir kopyada açılır (`native-build.sh`). Son set ve sıra: "ClinicApp mağaza paketi" belgesi (https://claude.ai/artifact/QMAZxWZ4VwASBpu6PZAY3s).

Bu klasörde, sırayla (Playwright + Chromium kurulu olmalı; Python'da Pillow):

```bash
bash native-build.sh ipad && bash native-build.sh iphone
node capture.js ipad && node capture.js iphone
python3 finalize.py && python3 contact.py
```

Çıktı `final/` (PNG, saydamlık yok). Deneme verisi bugüne göre kurulur; davranış kayıtları ve "2,1 saat" gibi değerler çekim gününe göre kayabilir, son görüntüler gözle kontrol edilir (görsel inceleme alt ajanda).

## Telefonda örnek uygulama (mağaza videosu; 29 Aralık 2026)

App Store önizleme videosu uygulamanın kendisinden çekilir (Apple 2.3.4). Simülatörde örnek veriyle açılan derleme, deponun **kopyasında** yapılır; yayın kodu değişmez, mağaza derlemesine hiçbir parçası girmez:

1. Depoyu boş bir klasöre kopyala (`node_modules` ile), orada: `preview/demo-supabase.ts` → `src/lib/supabase.ts`; `preview/demo-sessions.ts`, `preview/demo-behaviors.ts` → `src/lib/`; `preview/demo-google.ts` → `src/lib/googleAuth.ts`; `preview/demo-yerel.ts` → kök; `tools/landing-motion/data.js`, `tools/store-shots/editdb.js` → `cekim/`.
2. `index.ts`'in **ilk satırına** `import './demo-yerel';` ekle.
3. `npx expo prebuild --platform ios`, sonra Release / `iphonesimulator` derlemesi (`CODE_SIGNING_ALLOWED=NO`).

Uygulama örnek uzman (Elif Örnek) giriş yapmış açılır; veri bellekte durur, her açılışta baştan kurulur. Ağa gitmez.
