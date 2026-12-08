# Yeni görünüm · uygulama kılavuzu (ürün kodu)

Kullanıcı kararları 7 Aralık 2026. Çizim brifleri bu klasörde (`yeni-gorunum-3-tur.md`, `yeni-gorunum-3-tur-takvim.md`,
`yeni-gorunum-4-tur.md`); bu dosya çizimlerin **ürün koduna** nasıl işleneceğini anlatır. Çizimlerdeki `#F7F7F8` zemin yerine
kullanıcı 2. turun grisini seçti: sayfa zemini `#F4F4F5` (`colors.bg`); 8 Aralık 2026'da bir ton açıldı: `#F7F7F8` (kullanıcı: "gri fonu biraz daha aç").

## 1. Kesin kararlar

- Zemin çok açık gri, kart beyaz + dar gölge (çerçeve yok). Arayüzde lacivert ve mavi YOK; ana düğme, seçili öğe, vurgu **siyah**
  (`colors.ink`). Renk yalnız veride: seans durumu, etiket, grafik.
- Telefon ve iPad görünümü: soldan açılan **çekmece**; açılınca kararma yok, sayfa köşeleri yuvarlak bir kart olarak sağa kayar.
  Alt ana menü (Danışanlar · Takvim · Hesap) kalktı. Danışan sayfasının alt bölüm çubuğu (Rutin · Davranış · Gelişim · Notlar) durur.
- Açılış (K1 → A): son açılan danışanın sayfası. Danışan yokken (K2 → E1): örnek aile (Deniz) gerçek sayfa düzeninde açılır;
  örnek aileye ait her şey **mor tonla** işaretlenir (`colors.sample*`), kolay ayırt edilsin.
- Web (geniş düzen): sol panel açık gelir (240), bir düğmeyle 64'lük simge şeridine daralır; seçim cihazda.
- Hesap seçici ("Bireysel hesap ⌄") Hesap › profil kartında adın altında; çekmece ve panel yalnız gösterir.
- Takvim: telefonda Liste · Gün · Çoklu gün (2 gün) · Ay tek görünüm menüsünden, **Liste ile açılır**; web'de Gün · Hafta · Ay · Liste.
- Görünüm: Hesap › Görünüm'de **Sistem · Açık · Koyu** (`src/lib/appearance.ts`). Yalnız renk değişir.
- Ücretsiz plan **3 aile** (önce 5); deneme süresi sayacı ve deneme ekranları kalktı.

## 2. Renkler: `src/theme.ts`

`colors.*` çalışma anında açık / koyu değer alan **dinamik renktir** (web: `var(--mm-…)`, iOS: `DynamicColorIOS`).

**Kurallar (hata buradan çıkar):**

1. `colors.x` bir metin değildir: birleştirme (`colors.ink + '20'`), `rgba()` içine gömme, `===` ile sabit metne karşılaştırma,
   HTML / baskı / paylaşılan içerik metnine yazma YOK. Baskı ve aileye giden içerik hep açık görünümdür; orada sabit değer ya da
   `PALETTE.ad[0]`.
2. `shadowColor`'a `colors.*` verme; gölge için `shadow.card` / `shadow.float` / `shadow.sheet` (stile `...shadow.card` ile yayılır).
3. `Animated` renk geçişinde (`interpolate` → renk) `colors.*` kullanma; saydamlık / dönüşüm canlandır.
4. Yeni renk gerekirse `PALETTE`'e (açık, koyu) çifti olarak eklenir; dosyaya `'#…'` yazılmaz. `PALETTE`'i yalnız ana oturum
   değiştirir: eksik bir ton gerekiyorsa en yakın jetonu kullan ve teslim notunda yaz.
5. Yarı saydam dolgu gerekiyorsa `opacity` ile ya da `colors.scrim` (pencere perdesi) ile.

| Jeton | Açık | Koyu | Ne için |
|---|---|---|---|
| `bg` | `#F7F7F8` | `#0E0E10` | sayfa zemini, üst çubuk zemini |
| `soft` | `#F7F7F8` | `#202024` | beyaz kartın içinde seçilmemiş seçenek dolgusu (`inset`'ten açık) |
| `glass`, `glassTint`, `glassEdge`, `glassShine`, `glassCapsule` | saydam değerler | saydam değerler | yüzen alt çubuğun açık cam malzemesi (`src/components/Glass.tsx`) |
| `card` | `#FFFFFF` | `#1B1B1E` | kart, pencere, giriş alanı, beyaz yuvarlak düğme |
| `inset` | `#EFEFF0` | `#27272B` | kartın içindeki gri dolgu, seçili satır, parça seçici izi, gri etiket zemini |
| `line` | `#EBEBEC` | `#2E2E33` | ince çizgi, ayırıcı |
| `ink` | `#171717` | `#F2F2F3` | ana düğme, seçili öğe, vurgulu yazı ve simge |
| `onInk` | `#FFFFFF` | `#171717` | `ink` dolgunun üstündeki yazı / simge |
| `text` | `#171717` | `#F2F2F3` | gövde yazısı |
| `muted` | `#5C5C5C` | `#A6A6AC` | ikincil yazı (daha açığı yok) |
| `faint` | `#C9C9CC` | `#4C4C52` | pasif simge, kesikli çerçeve, kapalı anahtar |
| `ok` / `okBg` | yeşil | | Yapıldı, olumlu |
| `amber` / `amberBg` | sarı | | bekliyor, "aile yeni saat öneriyor", dikkat |
| `danger` / `dangerBg` | kırmızı | | Yapılmadı, olumsuz, silme |
| `blue` / `blueBg`, `orange` / `orangeBg`, `purple` / `purpleBg` | | | YALNIZ grafik ve kayıt türü (sıklık · ABC · süre) |
| `privateFg` / `privateBg` / `privateEdge` | bej | | "yalnız sen görürsün" (aileye gitmeyen) |
| `sampleFg` / `sampleBg` / `sampleEdge` | mor | | örnek aile (etiket, kart, avatar) |
| `gold` | | | tur halkası, bildirim sayısı (azalt; yeni kayıt noktası `ink`) |
| `white`, `black` | sabit | sabit | renkli dolgunun (kırmızı, yeşil, perde, fotoğraf) üstündeki yazı |
| `scrim` | | | pencere arkasındaki perde |

Eski adlar çalışır ve aynı jetonlara bağlıdır: `navy` = `ink`, `today` = `inset`, `easy` / `medium` / `hard` = `{ bg, fg }`.
Dokunduğun dosyada `colors.navy` → `colors.ink` (dolgu / vurgu) ya da `colors.text` (gövde yazısı) yap.

### Dosyalarda kalan sabit renkler (`'#…'`, `rgba(…)`) → jeton

Ana oturum `'#fff'`leri şöyle çevirdi: `backgroundColor` / `border…Color` → `colors.card`; `color` → `colors.onInk`.
**Kendi dosyalarında her `colors.onInk`'i denetle:** altındaki dolgu `ink` ise doğru; kırmızı / yeşil / altın dolgu, perde ya da
fotoğraf üstündeyse `colors.white` yap. Koyu görünümde `ink` açık renktir; `ink` dolgu üstünde `colors.white` / `colors.card`
yazı görünmez olur.

Kalan sabitleri anlamına göre çevir:

| Sabit (örnekler) | Jeton |
|---|---|
| `#0F1B3D`, `#1B2A55`, `rgba(15,27,61,…)` koyu dolgu / yazı | `ink` (yarı saydamsa `opacity` ya da `inset` / `line`) |
| `#2C4A9A`, `#5D6680`, `#6B7387`, `#4A4670` bağlantı / bilgi yazısı | `ink` (bağlantı: 600 ağırlık) ya da `muted` |
| `#ECEEF3`, `#F7F8FA`, `#FAFBFC`, `#EEF1F8`, `#F3F5FA`, `#EEF1FA`, `#E6EAF5`, `#EEF0F5`, `#F1F3F7`, `#F4F6FB`, `#F1F2F6`, `#E3EBFA`, `#DCE2F0` açık gri / mavimsi dolgu | kartın içindeyse `inset`, sayfa düzeyindeyse `bg` |
| `#D5D9E2`, `#C5C9D3`, `#C9CFE0`, `#A9AEBB`, `#D7DAE2` çerçeve / pasif | `faint` (ince ayırıcıysa `line`) |
| `#8A91A3`, `#9A98AE` ikincil yazı | `muted` |
| `#E6F4EA`, `#E1F1E6`, `#EEF6F0` / `#2F7D4A` | `okBg` / `ok` |
| `#FFF3D6`, `#FFF8E6`, `#FFF1D6`, `#FFF1C9`, `#FFF6DD`, `#F1DFAE` / `#9A6B00`, `#7A5600`, `#7A5A00` | `amberBg` / `amber` |
| `#FDE7EA`, `#FDECEC`, `#FDE7EF` / `#B3263E` | `dangerBg` / `danger` |
| `#FBF7EF`, `#F7F1E6`, `#F3E9D6` / `#7A5A1E` / `#EADFC9`, `#E7D9BD` (bej, "yalnız sen") | `privateBg` / `privateFg` / `privateEdge` |
| `#ECE8FF`, `#EEE8F7`, `#E1E0EB`, `#C9C7DA` (örnek aile / mor) | örnek aileyse `sample*`, değilse `inset` / `faint` |
| `#E3F0FF`, `#E0F5F3` vb. kayıt türü / grafik tonları | `blueBg` / `orangeBg` / `purpleBg` (türüne göre) |
| `rgba(10,14,28,0.5)` vb. perde | `scrim` |
| `#000` gölge rengi | `shadow.*` |

Kart: `backgroundColor: colors.card, borderRadius: 16, ...shadow.card`; **çerçeve yok** (eski 1 px `line` çerçeveli kartlarda çerçeveyi
kaldır, gölge ekle). Kartın içindeki alt kutu: `inset` dolgu, gölgesiz. Giriş alanı beyaz kartın içindeyse `inset` dolgu ya da
1 px `line` çerçeve. Ana düğme hap biçiminde (yükseklik 48–52, yarıçap yarısı), `ink` dolgu + `onInk` yazı. Seçili çip / sekme `ink`
dolgu + `onInk` yazı; seçili olmayan `card` dolgu + `text`. Yüzen yuvarlak düğme: ekranın ana işlemiyse (danışan sayfasındaki "+", takvimdeki "+ Seans", çekmecedeki "+") `ink` dolgu + `onInk` simge + `shadow.float`; ikincilse (takvimdeki "Bugün", menü düğmesi) `card` dolgu + `shadow.float`.
Yazı boyutları ve akışlar değişmez; bu iş görünüm işidir.

### Dokunulmayacak renkler

- Baskı / HTML / aileye giden içerik: `src/lib/trendHtml.ts`, `report.ts`, `printHtml.ts`, `trendCharts.ts` içindeki baskı çıktısı,
  `trendShare.ts`, `progressNote.ts`, `csv.ts`. Hep açık görünüm; sabit kalır.
- **Moyo Ebeveyn'in ekranını çizen önizlemeler** (`components/ParentPhone.tsx`, `screens/training/ParentPreview.tsx`,
  `screens/behaviors/IncidentPreview.tsx`): başka uygulamanın görünümüdür, Mercek'in görünüm seçimine uymaz. Bu dosyalarda
  `colors.*` yerine dosyanın başında sabit bir palet (`const MOYO = { navy: '#0F1B3D', bg: '#F5F6F8', card: '#FFFFFF',
  line: '#E8EAEF', muted: '#8A91A3', … }`) kullan.
- `src/data/*.json`.

## 3. Kabuk: `src/lib/shell.tsx`

Üst düzey sayfalar (Danışanlar, Takvim, Hesap, danışan sayfası) sol üstte `<MenuButton />` çizer (44 pt beyaz yuvarlak, yüzen gölge;
geniş düzende ve sağlayıcı yokken kendiliğinden `null`). Bu sayfalarda geri oku yoktur; alt sayfalar (Hesap › Üyelik gibi) kendi
geri düğmesini korur. Üst çubuk: yükseklik 44, sayfa kenar boşluğu 16, zemin `bg`. Sayfa başlığı 28 / 700, `letterSpacing: -0.5`.

## 4. Çalışma kuralları (alt ajan)

- Yalnız brifte **sahibi olduğun** dosyalara yaz. Başka dosyada değişiklik gerekiyorsa yapma, teslim notuna yaz.
- Aynı anda başka ajanlar başka dosyalarda çalışıyor: `npx tsc --noEmit` çıktısında kendi dosyaların dışındaki hataları düzeltme;
  yalnız kendi dosyalarını süz (`npx tsc --noEmit 2>&1 | grep -E "<kendi yolların>"`).
- git durumunu değiştirme (commit, stash, checkout, reset yok). Önizleme derleme, yayınlama, ekran görüntüsü alma yok.
- Depoya model adı yazma. Yorumlar Türkçe ve kısa: neden öyle olduğunu söyler.
- iOS pencere kuralı: bir RN `Modal` açıkken ikinci `Modal` açılmaz; yeni pencere gerekiyorsa `BottomSheet` / `ActionMenu` kalıbını
  kullan, açık pencerenin içinden açılacaksa çocuğu olarak ver.
- Yoga kuralları: sütun kapsayıcıda `flexWrap` bırakma; satırdaki uzun `Text`'e `flexShrink: 1`; yana kayan `ScrollView`'a
  `{...hScrollGuard}`; dokunma alanı en az 44 pt.
- Erişilebilirlik: düğmelerde `accessibilityRole` + `accessibilityLabel`; hareket azaltmada canlandırma yok.
- `testID`'leri ve olay adlarını (`track(...)`) koru; yeni etkileşimde kısa bir olay adı ekle ve teslim notunda yaz.
- Doğrulama: `npx tsc --noEmit` (kendi dosyaların temiz), `npm test`.
- Teslim notu (kısa): değişen / eklenen dosyalar; ne yaptın; çizimden saptığın yerler ve neden; emin olamadıkların; başka dosyada
  gereken değişiklikler; eklediğin olay adları.
