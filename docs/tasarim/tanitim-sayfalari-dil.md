# Tanıtım sayfaları ve mağaza görselleri: tasarım dili (8 Aralık 2026)

Kullanıcı kararı (8 Aralık 2026): "logo ve landing'in renk ve tasarım dilini iOS'ta güncellediğimiz versiyonla match ettir, aynı
tasarım dili kullanılsın. Apple Store onboarding'leri de hizalı şekilde güncelle." Bu belge Moyo Mercek tanıtım sitesi (`site/`),
çatı + Moyo Ebeveyn + kurumsal sayfalar (`tools/cati-sayfa`) ve mağaza görselleri (`tools/store-shots`) için tek kaynaktır.
Uygulamadaki karşılığı: `src/theme.ts` `PALETTE` (açık görünüm) ve `docs/tasarim/yeni-gorunum-uygulama.md`.

## Değişen ve değişmeyen

- **Değişir:** renk, yüzey (zemin, kart, gölge), düğmeler, logo rengi, simgeler, ekran görselleri ve kayıtlar.
- **Değişmez:** metinler (tek harf bile; `ortak/hukuk/45`: yeni iddia, sayı, yorum eklenmez), bölüm sırası, sayfa yapısı, bağlantılar,
  yazı tipi (Plus Jakarta Sans), yazı boyutları, hareketler. Sayfalar açık temadır; koyu tema eklenmez.

## Renkler

| Ne | Değer | Not |
|---|---|---|
| Sayfa zemini | `#F7F7F8` | uygulamanın `bg`'si; açılış ve gri bölümler |
| Beyaz yüzey | `#FFFFFF` | kart, menü çubuğu, beyaz bölümler |
| İç dolgu | `#EFEFF0` | kart içindeki gri alan, seçili satır, iz |
| İnce çizgi | `#EBEBEC` | ayırıcı; kartta 1 px çerçeve yerine gölge yeğlenir |
| Yazı ve vurgu | `#171717` | başlık, gövde, seçili öğe, adım numarası |
| İkincil yazı | `#5C5C5C` | açıklama (zeminle en az 4,5:1) |
| Soluk | `#C9C9CC` | yalnız süs: pasif simge, kesikli çerçeve |
| Koyu bant | `#171717` (gerekirse `#0E0E10`) | alt bilgi ve eski lacivert bantlar; üstünde beyaz yazı |

- **Lacivert yok** (`#16113A`, `#0F1B3D` ve türevleri kalkar). **Yeşil çağrı düğmesi yok** (`#51E56A` kalkar).
- **Ana düğme:** `#171717` dolgu + beyaz yazı (üstüne gelince `#000000`). **İkincil düğme:** beyaz dolgu + `#EBEBEC` çizgi + `#171717` yazı.
- **Renk yalnız veride** (uygulamadaki anlamıyla; süs olarak kullanılmaz): yeşil `#2F7D4A` / `#E6F4EA`, sarı `#9A6B00` / `#FFF3D6`,
  kırmızı `#B3263E` / `#FDE7EA`, mavi (sıklık, "aile görür") `#2C4A9A` / `#E8EEFB`, turuncu (ABC) `#C26A12` / `#FDEEDD`,
  mor (süre) `#6B4FC0` / `#EEE9FB`, bej ("yalnız uzman görür") `#7A5A1E` / `#FBF7EF` / `#EADFC9`. Süs amaçlı camgöbeği, sarı, kırmızı,
  mavi vurgular nötr griye çevrilir.
- **Odak halkası:** `#171717`, 2 px (klavye ile gezinme görünür kalır).

## Yüzeyler

- Kart: beyaz, yarıçap 16 (büyük medya çerçevelerinde 18–24 kalabilir), gölge `0 1px 2px rgba(0,0,0,.06)`; yüzen öğe
  `0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)`. Renkli gölge yok.
- Bölümler tonla ayrışır: gri zemin (`#F7F7F8`) üstünde beyaz kart, ya da beyaz bölüm ile gri bölüm sırayla.
- Yüzen / yapışkan çubuklar (üst menü, telefonda alttaki çubuk): **açık cam**, uygulamadaki alt çubukla aynı malzeme:
  dolgu `rgba(255,255,255,.72)`, `backdrop-filter: blur(22px) saturate(180%)` (+ `-webkit-`), kenar `1px solid rgba(0,0,0,.05)`,
  gölge `0 12px 32px rgba(0,0,0,.10), 0 2px 6px rgba(0,0,0,.05)`.

## Logo ve simgeler

- "moyo" yazısı ve kilitleri ("moyo Mercek", "moyo Ebeveyn", "moyo Oyun", "moyo Uzman"): açık zeminde `#171717`, koyu zeminde beyaz.
  Lacivert ve yeşil sürümler sayfalarda kullanılmaz. Harf biçimleri ve ölçüler aynı (`tools/logo`).
- Moyo Mercek simgesi uygulama simgesiyle aynı: koyu zemin (`#1B1D22` → `#0E1014`), beyazdan gümüşe işaret (`tools/logo/simge.py`,
  CLAUDE.md "3. tur kararları", 10.1). Moyo (ebeveyn) simgesi **M1**: mavi zemin `#6670EE` → `#4C57D9`, beyazdan leylaka işaret.
  Mor / mavi ton yalnız Moyo simgesinde; sayfada vurgu rengi olarak yayılmaz.

## Görseller

- Ekran görselleri ve kayıtlar uygulamanın güncel önizlemesinden çekilir (yeni görünüm: açık gri zemin, beyaz kart, siyah vurgu,
  itmeli çekmece / yan panel, alttaki açık cam çubuk). Veri uydurmadır; gerçek kişi adı, e-posta, telefon görünmez.
- Görsel çerçeveleri (tarayıcı / telefon kabuğu) nötr: beyaz ya da `#F7F7F8`, ince gölge; lacivert çerçeve yok.

## Mağaza görselleri

- Zemin `#F7F7F8` (ya da beyaz), başlık `#171717`, alt satır `#5C5C5C`; lacivert zemin ve renkli şerit yok. Metinler ve sıra aynı
  (kullanıcının 24 Kasım 2026 listesi; `tools/store-shots/*/README.md`).
- Apple kuralları aynı: cihaz çerçevesi yalnız olduğu gibi, fiyat / sıralama / ödül iddiası yok, ekranlar uygulamanın gerçek ekranı.
