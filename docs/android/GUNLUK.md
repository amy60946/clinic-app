# Moyo Mercek Android günlüğü

Yalnız Android; iOS kayıtları CLAUDE.md ve ortak `DURUM.md`. Ortak Android günlüğü: ortak `android/DURUM.md`. En yeni üstte.

- 2026-12-14 · Yeni derleme (iş 49175643059, `mercek-android-11`): geri tuşu, üyelik metni, koyu görünüm kapalı, pushData. İlk deneme geçici Gradle eklentisi indirme hatasıyla düştü, yeniden çalıştırınca geçti.
- 2026-12-14 · Ana dalla eşitlendi. Android geri tuşu (`HomeScreen` BackHandler: çekmece, Hesap alt sayfası, Hesap, takvim, kütüphane, örnek aile, danışan sırasıyla kapanır). Üyelik ekranında Android'de "iPhone'dan al" notu yok, düğme yerinde "Yakında" (Play kuralı). Koyu görünüm Android'de kapalı (renkler yalnız açık; Hesap › Görünüm gizli). Bildirime dokununca FCM verisi iOS biçimine getirilir (`pushData`).
- 2026-12-12 · **İlk Android deneme APK'sı hazır** (iş 48953590805, artifact `mercek-android-6`, 44 MB; imza secret'ları bu depoda yok). Emülatörde denenecek.
- 2026-12-12 · İlk Android deneme derlemesi başlatıldı (emülatör için APK; imza secret'ları bu depoda yok).
- 2026-12-11 · Paket adları kullanıcı kararıyla: `com.parentapp.ebeveyn` (Moyo), `com.clinicapp.uzman` (Moyo Mercek, iOS ile aynı), `com.gameapp.oyun` (Moyo Oyun; Java paketi de `com.gameapp.pofi`). Play'de ilk yüklemeden sonra değişmez.
- 2026-12-11 · build.sh Gradle belleği 6 GB / 2 GB (Moyo'nun ilk derlemesi yayın denetiminde Metaspace ile düşmüştü; aynı betik).
- 2026-12-11 · Android dosyaları ayrı klasörlerde (`docs/android/`, `tools/android/`); Moyo'dan sonra derlenecek.
- 2026-12-11 · Başlangıç kodu: paket `com.clinicapp.uzman`, bildirim kanalı, cam yüzey yedeği, ortak mağaza katmanı (`storeRevenueCat.ts`), Gradle derleme işi.
