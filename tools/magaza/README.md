# App Store setleri (19 Aralık 2026)

Kullanıcı onayı 19 Aralık 2026: "Son versiyon video ve ekran görüntüleri uygun." Seçilen yönler: Moyo "Marka rengi şablonu", Moyo Mercek "Klinik sakinlik", Moyo Oyun "Tam ekran oyun" + A başlıkları (macerayı anlatan). Önizleme sayfası: https://claude.ai/artifact/Do9jLJM6vA9u3wQW7oNuvD

| Yol | Ürün | Ne |
|---|---|---|
| `ekran/iphone69_01–06.png`, `ekran/iphone_01–06.png`, `ekran/ipad_01–06.png` | Moyo Mercek | 6,9" 1320×2868, 6,3" 1206×2622, iPad 13" 2064×2752 (hepsi yeni). |
| `moyo/iphone69_01–07.png`, `moyo/iphone_01–07.png`, `moyo/ipad_01–07.png` | Moyo (Ebeveyn) | 6,9", 6,3" ve iPad 13" 2064×2752, 7 kare (yeni). |
| `oyun/iphone69_01–10.png`, `oyun/iphone_01–10.png`, `oyun/ipad_01–08.png` | Moyo Oyun | iPhone yatay 2868×1320 ve 2622×1206, 10 kare; iPad 13" yatay 2752×2064, 8 kare (oyunun 1.0.0 iPad çekimlerinden: ada, görevler, dükkân, ev, bahçe, Gezegen Koşusu, posta kutusu, kar). Hepsi yeni. |
| `video/moyo-onizleme-iphone.mp4` | Moyo | App Preview, 27,5 sn |
| `video/mercek-onizleme-iphone.mp4` | Moyo Mercek | App Preview, 28,8 sn |
| `video/moyo-oyun-onizleme-*.mp4` | Moyo Oyun | 16 Aralık videoları, değişmedi |

iPad önizleme videosu yalnız Moyo Oyun'da var (16 Aralık); Moyo ve Mercek iPad'de videosuz.

Videolar: 886×1920 dikey, H.264 High 4.0, 30 kare/sn, ~10,4 Mbps, AAC stereo 48 kHz, 256 kbps, arka plan müziği (19 Aralık 2026 kullanıcı isteği: "Preply'nin Apple videosundaki gibi"), dokunuş işaretli; fiyat görünmez. Moyo ve Mercek'te video ilk sırada (App Preview), görseller ardından. Görseller saydamlıksız PNG.

Bilinenler: ekranlar ve videolar uygulamanın web önizlemesinden (aynı kod) kaydedildi, Apple 2.3.4 için küçük risk; Mercek 3. kare alt satırı "haftalık tabloda" ekrandaki rutin kartıyla birebir değil (8 Aralık metni). Yükleme Koordinatör'de, kullanıcı onayıyla.

## Müzik (19 Aralık 2026)

`muzik/muzik_uygulama.py` müziği tamamen kodla üretir (piyano akorları, telli arpej, bas, hafif davul; Moyo'da çan motifi). Örnek ses, döngü ya da başka bir eser kullanılmaz; telifsiz, ticari kullanıma açık. Ses yüksekliği -18 LUFS (ffmpeg loudnorm), video süresine göre biter.

```bash
python3 -I tools/magaza/muzik/muzik_uygulama.py <neseli|sakin|modern> moyo.wav 27.4667
ffmpeg -i moyo.wav -af loudnorm=I=-18:TP=-1.5:LRA=11 -ar 48000 moyo-n.wav
ffmpeg -i video.mp4 -i moyo-n.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -ac 2 -shortest -movflags +faststart cikti.mp4
```

Müzik seçenekleri (kullanıcı seçimi bekliyor): `video/muzik-secenek/` her uygulama için Neşeli, Sakin, Modern. Varsayılan (`video/*-onizleme-iphone.mp4`): Moyo Neşeli, Mercek Modern.
