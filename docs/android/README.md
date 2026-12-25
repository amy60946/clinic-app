# Moyo Mercek (ClinicApp) — Android

Plan belgesi: "Moyo ekosistemi: Android geçiş planı" (https://claude.ai/artifact/XWnAEzZGqA27AVp35LCQ8y).
Durum (11 Aralık 2026): başlangıç kodu hazır, ilk derleme yapılmadı, gerçek cihazda denenmedi. Sıra: Moyo, Moyo Oyun,
sonra Moyo Mercek. O zamana kadar Android'deki uzmanlar web panelini (uzman.moyoapp.com.tr) kullanır.

## Yol

Aynı kod; `expo prebuild --platform android` + Gradle, GitHub Actions'ta Linux makinede
(`.github/workflows/android.yml` → `tools/android/build.sh`, Moyo ile aynı dosyalar). `android/` depoya yazılmaz.

## Neler hazır

| Yer | Ne |
| --- | --- |
| `app.json` › `android` | paket `com.clinicapp.uzman` (kullanıcı kararı 11 Aralık 2026; Play'de ilk yayından sonra değişmez), bildirim izni, mikrofon ve kamera kapalı |
| `app.config.js` | derlemede `versionCode` ve varsa `google-services.json` |
| `src/lib/notifications.ts` | Android bildirim kanalı `default`; `pushData` FCM verisini iOS biçimine getirir |
| `src/components/Glass.tsx` | Android'de cam yüzey yarı saydam düz dolgu |
| `src/lib/storeRevenueCat.ts` | eski `store.ios.ts`'in gövdesi, iOS ve Android ortak; `store.ios.ts` ve `store.android.ts` bunu dışa aktarır. Android'de anahtar `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (`goog_…`), abonelik yönetimi Play sayfası, Play kimliğindeki `:temel plan` eki atılır |
| `tools/android/play_upload.py` | AAB'yi yalnız Play dahili test kanalına yükler, testçilere hemen açılır (uygulama Play'de henüz taslaksa taslak yükler); mağaza yayını elle. Actions › "Android (Play)" › "dahili teste yükle" kutusu. Moyo ile aynı dosya, eşit tutulur; testi `test_play_upload.py` |

`storeKind` Android'de `'play_store'`; üyelik ekranı satın alma arayüzünü yalnız `'app_store'`'da gösterdiği için Android'de
bugün satın alma görünmez. Aşama 3'te yapılacaklar aşağıda.

## Aşama 3'te yapılacaklar (kod)

Yapıldı (14 Aralık 2026): geri tuşu (6), satın alma açılana kadar yönlendirme metni yok ve düğme yerinde "Yakında" (1'in Play kuralı kısmı). 25 Aralık 2026: koyu görünüm (3), rapor yazdırma denemesi (4), uyarlanabilir simge (5). Kalan: 1–2 (Google Play satın alma ve metinler).

1. **Üyelik metinleri:** `MembershipScreen`, `membership/ManageSheet.tsx`, `StoreNotices.tsx`, `cancelFlow.ts` Apple'ı anıyor
   ("Apple hesabından iptal", "Satın alımları geri yükle" vb.). Android'de Google Play diliyle. **Play kuralı:** Android
   uygulamasında "iPhone'dan satın al" gibi başka ödeme yoluna yönlendiren metin olmamalı (web metni Android'e düşmemeli).
2. **Satın alma arayüzü:** `MembershipScreen` `ios` koşulu `storeKind !== 'web'` olur; fiyatlar mağazadan gelir (aynı).
3. **Koyu görünüm:** renkler `src/theme.ts` PALETTE'ten derlemede Android kaynağına yazılır (`plugins/android-renkler.js` →
   `values` ve `values-night` `colors.xml`), tema `PlatformColor` ile okur. PALETTE'e yeni renk eklenince yeni derleme gerekir.
   Hesap › Görünüm: Sistem / Açık / Koyu. Seçim değişince ekran yeniden kurulur (`src/lib/appearance.ts`); "Sistem"de telefonun
   yeni ayarı danışan listesine dönünce ya da uygulama listedeyken öne gelince alınır.
4. **Rapor yazdırma** (`expo-print`) ve CSV paylaşımı Android'de denenir.
5. **Uygulama simgesi:** `adaptiveIcon` katmanları (`assets/android-icon-*.png`, `tools/logo/simge.py … png` üretir).
6. **Gezinme:** geri tuşu açık pencereyi (BottomSheet, ActionMenu, çekmece) kapatmalı.

## Sunucu

- Bildirim: FCM gönderimi ortakta öneri (ortak `DURUM.md` 11 Aralık 2026). Jeton zaten `p_platform: 'android'` ile kaydedilir.
- Ödeme: `billing-webhook` planı `apple_product_id` ile bulur; Play kimlikleri aynı seçildiği için yalnız `:temel plan` ekinin
  atılması gerekir (ortak dalında hazır, yayın kullanıcı onayıyla).

## Senin yapacakların

Moyo'daki adımların aynısı (parent-app `docs/android/README.md` "Senin yapacakların"), bu depo için ayrı secret'larla:
`ANDROID_GOOGLE_SERVICES_JSON`, `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`,
isteğe bağlı `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`. Otomatik yüklemede anahtar dosyası yok: GitHub işi Google'a
anahtarsız girer (Workload Identity Federation); depo **Variables**: `PLAY_WIF_PROVIDER` ve `PLAY_SERVICE_ACCOUNT` (gizli değil; Moyo README 6). Ek olarak:

- **Play Console › Para kazanma › Abonelikler:** dört abonelik, kimlikleri Apple'daki gibi
  (`com.clinicapp.uzman.solo.monthly`, `…solo.yearly`, `…clinic.monthly`, `…clinic.yearly`), her birinde tek temel plan,
  fiyatlar ortak `ekonomi.md` 9 ile aynı.
- **RevenueCat:** Google Play uygulaması ekle → hizmet hesabı bağla → ürünleri `clinic` offering'ine ve `clinic` entitlement'ına ekle.
