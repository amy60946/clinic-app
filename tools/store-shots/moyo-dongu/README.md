# Moyo Ebeveyn mağaza seti: 24 Kasım 2026 sıra ve metinleri (Moyo penceresine devredilecek kopya)

Bu klasör parent-app `store/dongu/render.js`'in çalışma kopyasıdır (Moyo Mercek + tanıtım sayfaları penceresi parent-app'te yalnız `site/`'ye
yazabildiği için burada duruyor). Moyo penceresi `render.js`, `slice.py` ve `img/oyun-*.webp` dosyalarını kendi `store/dongu/`'suna işler.
Çıkan set: https://claude.ai/artifact/TZSKSduPVVHwYeSCMtfcMi (`moyo/iphone_01–07.jpg`, `moyo/ipad_01–07.jpg`).

Kullanıcının sırası ve metinleri (24 Kasım 2026; başlıklar noktasız): 1 Rutinler "Çocuğunuzun sorumluluklarını planlayın" · 2 oyun
"Çocuğunuz oyunda işaretler" · 3 onay "Çocuğunuz oyunda işaretler, onayı size düşer" · 4 ödüller (eski 7; açık zemin) "Ödülleri siz
belirlersiniz" · 5 Uzmanım (eski 6) "Uzmanınızla paylaşın" + altta "Uzman takibini istediğiniz zaman sonlandırabilirsiniz." · 6 davranış kaydı
(eski 5) "Davranış kaydı yapın, uzmanınız da değerlendirsin" · 7 Gelişim (eski 4) "Haftayı bir bakışta görün".

Değişenler: gece karesi bayrağı kalktı; kesikli yol ve bir zemin lekesi yeni sıraya göre; başlık iki satır (iPhone 24 px, iPad 52 px), iPad'de
ekran %5,6 küçük; 2. karenin oyun görselleri güncel oyundan ("Güç" etiketi yok, yarısı örtülü "Orta" satırı kırpım dışında); ek denetimler
(başlık en çok 2 satır, alt not tek satır ve lekenin kenarında değil, yol kartlardan uzak). Açık: 5. karedeki uygulama ekranında "5 coin"
yazıyor (Moyo uygulamasının metni).

**8 Aralık 2026: çerçeve yeni dille** (Mercek setiyle aynı): zemin `#F7F7F8` düz (renkli lekeler kalktı), başlık `#171717`, alt başlık ve
dipnot `#5C5C5C`, cihaz çerçevesi nötr koyu + yumuşak gölge, kesik çizgi nötr gri, büyütülmüş kartın yeşil kenarı ve yeşil nokta yerine siyah;
kartın içi uygulamanın kendi renkleri. Sıra ve metinler aynı. `render.js` artık parent-app `store/dongu/render.js`'in 2 Aralık sürümünün
(Gelişim A, Pazar çekimi) üstüne yazılı; yollar ortam değişkeniyle: `DONGU_OUT` (girdi `real/` + panorama), `STORE_FONTS`, `STORE_RENDER`
(parent-app `store/render.js`, statusBar); `slice.py` `SLICE_DIR` verilince `<cihaz>_01–07.jpg` yazar. Ekranlar parent-app `store/dongu/capture.js`
ile güncel Moyo önizlemesinden (`PREVIEW_APP_HTML`) çekildi; o sürümdeki `prep.js` depo anahtarını `pofi-onizleme-v14` sanıyor, önizleme
artık `pofi-onizleme-v4` kullanıyor (geçici kopyada düzeltildi; Moyo penceresine not). Uygulama ekranları Moyo'nun bugünkü (yenilenmemiş)
renkleriyle: Moyo renkleri yenilenince yeniden çekilir.
