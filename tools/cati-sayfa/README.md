# moyoapp.com.tr çatı sayfa ve Moyo tanıtım sayfası: önizleme kaynağı

Kullanıcı istekleri 12–13 Kasım 2026. Önizleme: https://claude.ai/artifact/B9PZ8eV64Yg6AqaWnJFTFV (aynı adrese
`host.html` sayfa, öteki dosyalar `files` ile yayınlanır; başka pencereden yayınlarken önce `read`, sonra `url` ile).
Henüz hiçbir siteye girmedi; karar kullanıcıda. Leikki tanıtım sayfası ve çatı sayfa 13 Kasım'da bu pencereye geçti
(kullanıcı kararı; ortak `DURUM.md`).

| Dosya | Ne |
|---|---|
| `host.html` | Önizleme kabuğu: sekmeler Analiz ve öneri · A · B · C · Metinler · Logo ve ikon · Benchmark; A/B/C iframe'de, Masaüstü/Telefon düğmesi |
| `yap.py` | A (ebeveyn sayfası) ve B (tek sayfa, iki kitle) → `a.html`, `b.html` (`ortak.css`, `hikaye.js`) |
| `yap_c.py` + `c-metin.json` | **C (çatı sayfa, üçüncü sürüm)** → `c.html` (`ortak.css` + `c.css`, `hikaye.js` + `dongu.js`). Metinler yalnız `c-metin.json`'da |
| `yap_m.py` + `e-metin.json` + `m/` | **Leikki Ebeveyn sayfası (14 Kasım 2026)** → `ebeveyn.html`: Leikki Uzman sitesinin düzeni ve akışı (açılış, "Neden" Akış, sekmeli "Nasıl çalışır", güvenlik, ekosistem, fiyat, SSS); Leikki'nin gerçek ekranları (örnek veri). `m/site.css` ve `m/site.js` clinic-app `site/assets`'ın kopyası, `m/moyo.css` yalnız bu sayfaya özel. |
| `beyaz.css` | Çatı sayfanın beyaz zemin teması (14 Kasım 2026) ve okunurluk düzeltmeleri. |
| `disa_aktar.py` | Canlıya: `python3 disa_aktar.py <parent-app>/site/moyo` → `index.html` (çatı), `ebeveyn/index.html`, `c/…`. parent-app `site/build-cf.sh site` bunu `dist-site`'a kopyalar (Worker `moyo-site`). |
| `kompakt.js` | Telefon ve iPad (≤ 1024 px ya da dokunmatik) "Nasıl çalışır": Sekmeler · Kartlar · Liste; varsayılan telefonda Sekmeler, iPad'de Liste (önizlemede seçici, seçim tarayıcıda) |
| `ikon/oyun-*.webp` | Leikki Oyun ikonu, sağ altta küçük Leikki logosu: A rozet · B beyaz etiket · C koyu köşe · D yalın; üreteç `../logo/oyun_rozet.js` (oyunun 1024 ikonu game-app `Assets/_Pofi/Art/AppIcon.png`, salt okunur) |
| `hikaye.js` | Kaydırdıkça dönen anlatım (masaüstünde yapışkan sahne); `data-mobil="liste"` ise telefonda alt alta + bir kez dönerek giriş |
| `dongu.js` | "Hepsi birlikte": masaüstünde 6 adımlık dönen halka, telefonda yana kaydırılan kartlar + İleri/Geri; alt başlık seçici |
| `arastirma.md` | Ebeveyn metinleri için benchmark (12 ürün) ve nöropazarlama ilkeleri, kaynaklı; C'nin metinleri buradan |
| `img/c-*.webp` | Gerçek ekranlar, örnek veri: Leikki Ebeveyn (ilerleme, onay, uzmandan görevler), Leikki Oyun ("Ailen bakıyor" kartı, günün rutinleri), Leikki Uzman (haftalık rutin tablosu, ebeveyn eğitimi) |
| `img/ikon-*.svg` | Uygulama simgeleri (Leikki M1 mavi, Leikki Uzman koyu + gümüş; `favicon-moyo.svg` sekme simgesi); üreteç `python3 ../logo/simge.py <çıktı>`, çıktıdan kopyalanır, elle çizilmez |
| `cekim/` | Ekran çekim betikleri (yollar ilk oturumun geçici klasörüne göre; uyarlayarak kullan) |

Derleme ve yerel kontrol:

```bash
cd tools/cati-sayfa && python3 yap.py && python3 yap_c.py && python3 yap_m.py
```

Ekran kaynakları:
- **Leikki Ebeveyn:** parent-app `preview/build.sh` (çalışma klasörü `PARENTAPP_PREVIEW_WORK`) → `preview/out/app.html`; mağaza çekim düzeni `store/capture/` (`prep.js`). `cekim/odak.js` onay ve ilerleme ekranlarını öğe konumlarına göre kırpar, `cekim/ben.js` "Görevlerin" bölümünü çeker.
- **Leikki Oyun:** game-app `webgl-preview` dalındaki WebGL derlemesi, yerel sunucu + Playwright (`--use-angle=swiftshader --enable-unsafe-swiftshader`). Deneme kodu A1A1A1, pet Okti. `tools/preview/pack.sh` güncel değil: dal veri dosyasını `.part00/.part01` diye bölüyor, parçalar elle birleştirildi. Oyun yalnız yatay açılıyor; "Yaptım"dan sonra ayrı onay penceresi yok, kart "Ailen bakıyor" olur. Deneme arka ucunda çıkan "Ebeveyn (deneme)" düğmesi görüntüden silindi.
- **Leikki Uzman:** `bash preview/build.sh` → `preview/out/clinic.html`; `tools/landing-motion/kit.js` `open()` ile veri hazır açılır; 640 px genişlikte, imleç gizli (`#__lm-cursor`) çekim (`cekim/cek.js`, `cekim/egitim.js`).

Kurallar: `ortak/hukuk/45` (sağlık ve sonuç iddiası yok, belgesiz rakam yok, "ücretsiz"in yanında fiyat + dönem + yenilenme),
kopyalama yasağı 12 Kasım'da kalktı ama rakip rakamları, yorumları ve bizde olmayan hizmetler kullanılmaz (ortak CLAUDE.md kural 7).
Görsel inceleme alt ajanda (kural 8).

## 17 Kasım 2026 sürümü (kullanıcı isteği; önizlemede, canlıya alınmadı)

- **Çatı sayfa (`yap_c.py` → `c.html`, stil katmanı `v4.css`):** yeni açılış metni (`c-metin.json` `h1`, `alt_etiket`, `alt`, `ince`), hemen altında Leikki Ekosistemi
  (`eko.js`: ortadaki ekran net; yandakiler bulanık, küçülmüş, geride; aralık görsellerin gerçek genişliğinden), hap biçiminde adım sayaçları
  (`.sayac`: etkin adım yeşil dolu, geçilen adımın numarası yeşil; Atlassian'ın sekme çubuğu örnek), üst menüde yalnız üç başlık
  (Güvenlik ve Sorular alt bilgide), açık zeminli kutuda sütunlu alt bilgi (`.altb`), dar ekranda menü düğmesi (`menu.js`).
- **Ürün adı kilitleri:** `inline-moyo-ebeveyn.svg`, `-oyun.svg`, `-uzman.svg` (`tools/logo/gen.py` üretir; Mercek logosuyla aynı kural: kalın "moyo" + ince ad).
  Uzman ürününün adı her yerde **Leikki Uzman** (Oguz, 28 Aralık 2026; önce uzman platformunda "Mercek" yazıyordu).
- **Gerçek ekranlar:** `img/moyo-*.webp` (Leikki Ebeveyn, 600×1298), `img/mercek-*.webp` (Mercek paneli 1440×900, `-tel` telefon); çekim betikleri `cek/` (README orada).
- **Leikki Ebeveyn sayfası (`yap_m.py`):** üstte kilit logo "moyo Ebeveyn", açılış iki sütun (solda başlık, sağda oyun + onay telefonu; telefon oyun
  ekranının sağ panelini örter), açılıştan sonra Nasıl çalışır, ardından Neden Leikki.
- **Düzen ayarı (`duzen/`):** çatı sayfanın yazı ve görsellerini sürükleyerek aralarını açma aracı. `python3 yap_c.py && (cd duzen && python3 yap_duzen.py)`;
  Artifact'in ana sayfası `duzen/duzen.html`, dosya eşlemesi `duzen/dosyalar.json`, yetenek `db` + `user`. Kullanıcının ayarı Artifact veritabanında
  `duzen/cati-masa`, `cati-tablet`, `cati-tel` belgelerinde (öğe başına `ust_bosluk`, `yatay`, `dikey` piksel); buradan okunup `v4.css`'e işlenir.
  Önizleme: https://claude.ai/artifact/2MWBbCkhaTyY7RaGDdJx3N
- **Önizleme kabuğu `host.html`** sadeleşti: iki sekme (Leikki Ekosistem · Leikki Ebeveyn) + Masaüstü / Tablet / Telefon. Eski sekmeler (analiz, A, B, benchmark) depoda duruyor (`a.html`, `b.html`, `arastirma.md`).
- **Canlıya:** `disa_aktar.py` yeni dosyaları (`v4.css`, `eko.js`, `menu.js`) ve yeni alt bilgiyi taşır; çalıştırmak ve parent-app'e göndermek kullanıcı onayıyla.

**Düzen aracı kaydı işlendi (18 Kasım 2026):** kullanıcının geniş ekran ayarı (`duzen/cati-masa`, 17 Kasım 21:31 UTC: giriş bandı başlık +16, metin +16, basamaklar +8; "Nasıl çalışır" +4 px) `v4.css` sonundaki `@media (min-width: 1025px)` bloğuna yazıldı; veritabanı kaydı boşaltıldı (işlenen değerler `islenen` alanında), araç yeni düzenden sıfırdan başlar. Tablet ve telefon için kayıt yoktu. Yeni kayıt gelince aynı yol: taban değer + fark → `v4.css`, iki önizlemeye `v4.css` yayınlanır, kayıt boşaltılır.

## 18–19 Kasım 2026 turu (kullanıcı geri bildirimi, üç sayfa; önizlemede, canlıya alınmadı)

Seçenekler ve önerilerin gerekçesi: belge https://claude.ai/artifact/U6z9HW9Zv8qfGnJBwG91SX.

- **Önizleme seçici sözleşmesi `oniz.js`:** sayfa `<head>`'de `#oniz-gruplar` JSON'u (grup anahtarı, ad, hedef, öneri, seçenekler) taşır;
  alternatif parçalar `data-var="<grup>:<değer>"`, seçili değer `<html data-v-<grup>>`. Kabuk `host.html` "Alternatifler" panelinden seçtirir,
  "Seçimlerimi kopyala" özet verir (seçim tarayıcıda `moyo.oniz.v1`). Canlıya bu parçalar gitmez: `disa_aktar.py` seçileni bırakır
  (varsayılan öneri; başka seçim `secim.json`: `{"c.html": {"dongu6": "b"}}`), öbürlerini siler.
- **Çatı sayfa:** yeni katman `c-18.css` + `c-18.js` (1-2-3 tasarımları, kaydırma), `c-sema.py` (6. adımın döngü çizimleri), 11 grup
  (`alt`, `sahne`, `dongu6`, `kapanis`, `gbas`, `gmet`, `uc`, `b1`, `b2`, `nk`, `urun`). 1–6 sahnesi ve telefon/tablet "Nasıl çalışır"
  parmakla kaydırılır. Güven bölümü kalktı, alt bilgide Kurumsal sütunu.
- **Leikki Ebeveyn:** `m/moyo.js` (oyun ↔ uygulama animasyonu, adımların kaydırılması), fiyat sayfası `yap_f.py` + `f-metin.json` → `ebeveyn-fiyat.html`.
- **Kurumsal sayfalar:** `yap_k.py` + `k-metin.json` + `k.css` → `hakkimizda.html` (doğrulanmış literatür: kaynak özeti tur klasöründe,
  yalnız "Doğrulandı" kaynaklar), `guven.html`. Üst ve alt bilgiyi `c.html`'den alır: çatı sayfa değişince `python3 yap_k.py`.
  `k-sitemap.xml` / `k-robots.txt` canlıda `/sitemap.xml` / `/robots.txt`.
- **Canlı yollar:** `/`, `/ebeveyn/`, `/ebeveyn/fiyat/`, `/hakkimizda/`, `/guven/` (`disa_aktar.py` `SAYFA`, `YOL`). Site Cloudflare Access
  kilidinin arkasında olduğu için arama motorları kilit kalkana kadar okuyamaz.

**İkinci bağımsız QA düzeltmeleri (19 Kasım 2026, önizlemede):** çatı sayfa 2. kart ekranı `img/c-baglan.webp` (Moyo Ebeveyn "Uzman bağla"
onay ekranı: uzman, paylaşılacak çocuk, Uzmanla bağlan; `cek/moyo.json` `c-baglan`, `invite` seçeneği), 3. kart `img/c-davranis.webp`
(`mercek-davranis.webp`'ten temiz sınırda kırpım, kartta bütünüyle görünür); 1. kartın cümlesi de "fiil" grubunu izler (`c-metin.json`
`parca.fiil1`, `_grup`); 1–6 kartları tablette ve geniş ekranda büyük (`c-18.css` 8, ≥ 1025 px'te Leikki Uzman'ın masaüstü ekranı ve 6. adımın
geniş çizimi `.d-gen`); yörüngedeki nokta `transform` ile döner (harf kırıntısı kalmaz), dar çizimlerde yazılar 390 px'te ≥ 12 px, üç ok görünür.
Leikki Ebeveyn: sekme çubuğu tam / kısa düzen (`m/moyo.js` ölçer), 2. adımın yatay görseli, yeni `h1` grubu (a özel başlık, b çatıyla aynı;
alt bilgideki slogan seçilen başlık, fiyat sayfasında da; `disa_aktar.py` fiyat sayfasına ebeveyn.html'nin seçimini geçirir).

**Tur 3–6 (19 Kasım 2026, kullanıcının seçimleri; önizlemede):** seçilen her seçenek kalıcı oldu, gruplar silindi; **hiçbir sayfada seçenek
kalmadı** (`#oniz-gruplar` / `oniz.js` yalnız gerektiğinde geri eklenir; sözleşme aynı, kabuktaki seçim anahtarı `moyo.oniz.v2`, geçersiz eski
seçimleri yok sayar). Çatı: 6. adım yörünge (`c-sema.py` yalnız bu çizim), ayrı ürün bölümü yok, ekranlar 1-2-3 kartlarının içinde.
Leikki Ebeveyn: "Neden Leikki" üç tam ekran telefon + telefondan taşan büyütülmüş satır kartı (ince lacivert çizgi, yeşil yok; görseller
`img/e-nz-plan|not|uzman.webp`, 780 × 1688), beş adımda "Zorlandığı anı kaydedin" (`img/e-davranis.webp`); fiyat sayfası yer tutucu
349 TL / ay (20 Kasım 2026'dan beri kesin fiyat: 349,99 TL / ay, altında "ya da 3.499,99 TL / yıl · 12 ay, 10 ay fiyatına"; `yap_f.py` fiyatları denetler). Hakkımızda (Atlassian 'Company' kaydı örneğiyle beş bölüm): misyon + gerçek ekranlar, lacivert bantta üç kartlı döngü (çizgiler
görününce çizilir) + yöntem uyarısı + kaynaklar, Neden varız (hafıza / kayıt hafta çizgisi), ekip ve hikâye yer tutucusu (ONIZ, canlıya
gitmez), iletişim kartları.

## 22 Kasım 2026: döngü aileyle başlar, Moyo Ebeveyn tutarlılığı (kullanıcı kararları)

- **Döngü "Aileyle başlasın":** 1 Siz planlarsınız (`img/moyo-ekle.webp`) → 2 Çocuğunuz yapar → 3 Siz onaylarsınız → 4–5 Uzmanınız
  (etiketi "isteğe bağlı") görür ve önerir → 6 Sürer. `c-metin.json` `dongu`, aria metni (`dongu[5].alt`), başlık "Bugünün kaydı, yarının rutini".
  6. adımın yörüngesi (`c-sema.py`): Leikki Ebeveyn üstte, saat yönünde Leikki Oyun ve Leikki Uzman; uzman kartı ve ona giden / ondan dönen
  yay kesikli, kartın altında "isteğe bağlı" (`sema.kart.uzman[2]`).
- **Telefona özel kırpım denendi, kalktı** (kullanıcı 22 Kasım 2026: "açık değil"; yerine mevcut görseller): telefonda kartlar yine canlıdaki
  gibi Leikki Ebeveyn ve Leikki Uzman'ın telefon ekranlarını gösterir.
- **Leikki Ebeveyn sayfaları:** "Giriş" → "Giriş yap" (`yap_m.py`, `yap_f.py`); SSS işareti "+" / "–" ve dar ekranda açılır menü paneli
  (tam ekran değil; dışına dokununca ya da kaydırınca kapanır) çatı / Hakkımızda / Güven ile aynı (`m/moyo.css`, `m/moyo.js`;
  `m/site.css` Mercek'in kopyası olduğu için dokunulmadı).

## 24 Kasım 2026: eğitimsiz görseller (ortak `akislar.md` 27.4, kullanıcı kararı 23 Kasım 2026)

Metinler 26c208f'de eğitimsiz yazıldı; görseller bu turda: çatı 5. kart ve Leikki Ebeveyn 5. adım `img/moyo-uzman-oneri(-m).webp` (IMG anahtarı
`ebeveyn-oneri`: Uzmanım, randevu + seans ücreti + rutin önerisi), çatı "mercek-veri" kartı `img/mercek-rutin*.webp` (menü Planla / Takip),
`img/c-davranis.webp`, Hakkımızda `img/k-ebeveyn.webp` (davranış kaydı ekranı) ve `img/k-uzman(-dar).webp`, Leikki Ebeveyn "Neden Leikki"
`img/e-nz-uzman.webp`, `img/moyo-gelisim(-m).webp` (Gelişim'de "Ben" yok). Hakkımızda'da artık anılmayan iki kaynak (Furlong2012,
Thongseiratch2020) `k-metin.json`'dan çıktı (`yap_k.py` anılmayan kaynağı reddeder). Ayrıntı `cek/README.md` sonu. Canlıya alma kullanıcı onayıyla.

**Telefon görselleri yalnız telefonda (24 Kasım 2026, kullanıcı: "büyük ekrandaki görseller okunuyordu, değiştirmeyelim"):** çatı sayfanın
1–6 kartlarında `img/*-m.webp` (390 × 700 boylu telefon çekimi) tablette (700–1024 px) ve hareket azaltmalı geniş ekranda da yükleniyordu.
`yap_c.py` `resim()` artık iki `<img>` yazar (`.m-gen` özgün, `.m-tel` telefon sürümü), `c-18.css` yalnız ≤ 699 px'te `.m-tel`'i gösterir;
gizli olan tembel yüklendiği için indirilmez. Tablet kartında Leikki Uzman için 23 Kasım öncesindeki gibi `mercek-rutin-tel.webp`.
Leikki Ebeveyn sayfası (`<picture><source media="(max-width: 699px)">`, `m/moyo.css` `.tel.m` yalnız ≤ 699 px) ve Hakkımızda zaten doğruydu.

## 8 Aralık 2026 turu: yeni görünümün renk dili

Kaynak tek belge: `docs/tasarim/tanitim-sayfalari-dil.md` (Mercek örneği `site/assets/site.css`). Metin, bölüm sırası, yapı, bağlantı,
yazı tipi ve hareketler aynı; yalnız renk, yüzey, düğme ve logo değişti. **Önizlemede; canlıya aktarılmadı** (`disa_aktar.py` çalıştırılmadı,
aktarma kullanıcı onayıyla).

- Renkler: yazı ve ana düğme `#171717` (üzerinde beyaz, üstüne gelince `#000`), sayfa `#F7F7F8`, beyaz kart + dar gölge, iç dolgu `#EFEFF0`,
  çizgi `#EBEBEC`, ikincil yazı `#5C5C5C`, süs `#C9C9CC`; ikincil düğme beyaz + `#EBEBEC` kenar. Lacivert ve yeşil çağrı rengi yok;
  yeşil, mavi, sarı, bej yalnız veri işaretinde (ör. Güven sayfasındaki "Görür" işaretleri, Hakkımızda "önizleme notu").
- `ortak.css` eski değişken adlarını korur, değerleri yeni (`--lacivert`, `--yesil`, `--camgobegi` = `#171717`); koyu zemindeki vurgu
  `--koyu-vurgu` (koyuda beyaz, `beyaz.css`'te `#171717`) böylece `a.html` / `b.html` okunur kalır.
- Üst çubuk cam (beyaz %72 + bulanıklık); Leikki Ebeveyn'de menü açıkken çubuk düz beyaza döner (cam, sabit menü panelini sıkıştırıyordu).
- Kartlar ve bantlar: çatı 1-2-3 kartları renkli değil `#F7F7F8`; ekosistem sahnesi düz `#F7F7F8`; alt bilgi kutusu koyu `#171717`;
  Leikki Ebeveyn açılışı, fiyat açılışı ve kapanış açık, "Leikki Ekosistemi" bandı ve alt bilgi koyu; Hakkımızda "Üç uygulama" bandı koyu kaldı
  (beyaz kartlar). Fiyat sayfasındaki yeşil vurgular yazı rengine döndü, Premium rozeti siyah.
- `c-sema.py` 6. adım çizimi yeni renklerle yeniden üretildi. `host.html` önizleme kabuğu yeni renklerde.
- Logolar: `inline-moyo*.svg` zaten `currentColor` (`../logo/gen.py` çıktısı aynıydı); simgeler `../logo/simge.py` çıktısından
  (`img/ikon-moyo.svg`, `img/favicon-moyo.svg`, `img/ikon-mercek.svg`); Leikki Oyun simgesi değişmedi.
- Kalkan: kullanılmayan `ikon.py` ve `ikon/ikon-*.svg` (eski koyu/yeşil, açık/lacivert simgeler).
- Ekran görselleri (`img/*.webp`) eski arayüzü gösteriyor; yeniden çekim ayrı iş.


## 8 Aralık 2026 (Moyo penceresi): Moyo ekranları yeni görünümle, fiyat sayfası yayında değil

- **Fiyat sayfası kalktı** (kullanıcı isteği 8 Aralık 2026: "Ürün ücretsiz olacağı için ücret sayfasını web sitesinden kaldır"): Leikki Ebeveyn üst menüsünde ve
  alt bilgisinde "Fiyat" yok (`yap_m.py` `ust` / `alt`), SSS'lerdeki fiyat sayfası bağlantısı çıktı (`e-metin.json`, `c-metin.json`), `disa_aktar.py`
  `SAYFA` / `YOL` ve `k-sitemap.xml`'de (`yap_k.py`) `/ebeveyn/fiyat/` yok, önizleme kabuğunda Fiyat sekmesi yok. `yap_f.py`, `f-metin.json` ve
  `ebeveyn-fiyat.html` depoda kalır, yayına gitmez (`disa_aktar.py` artık `yap_f.py` çalıştırmaz ve fiyat bağlantısı kalırsa durur). Eski adres
  parent-app `site/build-cf.sh` `_redirects` ile `/ebeveyn/`'e 301.
- **Leikki ekranları yeniden çekildi** (`cek/moyo.js`, parent-app ana dalının yeni görünümü: beyaz / siyah, mor yalnız bağlantı ve ilerlemede, cam alt menü).
  `moyo-bugun` artık uzman bağlı çekilir (`clinic`, `noSessions`): Bugün'de "Hedef davranışlar" kartı (K1) görünür; kartın "Olay bildir" bağlantısı
  gizlenir (`hideBlock`), `k-h-ebeveyn` ekranın üst kısmı ve kartla "Bugünün ilerlemesi" arasındaki boşlukta biter (`cek/kirp.py` alt sınır 1085;
  yazı kesilmesin). `moyo-gelisim-m` `mScroll` 48 → 80: üstte yarım kalan "Davranış kayıtları" satırı artık görünmez. SAHNE ve NZ ölçüleri
  (`olc`) yeni çekimde aynı çıktı, `yap_m.py` değişmedi.

## Blog (10 Aralık 2026; önizlemede, canlıda değil)

Kullanıcı isteği: üç ürünün kitlesine (ebeveyn, uzman, oyunla ilgilenen aile) günlük dille, gerektiğinde araştırmaya dayanan bilgilendirici yazılar ve örnek bir blog sayfası.

- Kaynak `b-metin.json` (15 yazı: `ebeveyn`, `uzman`, `oyun` üçer; `aile` "Aile hayatı" altı yazı, ürüne bağlanmaz, kullanıcı isteği 11 Aralık 2026; blogda yeni anılan kaynaklar `b-metin.json` `kaynaklar`), derleme `python3 yap_b.py` → `blog.html` (liste, kategori çipleri `#ebeveyn` / `#uzman` / `#oyun`), `blog-<slug>.html` (yazı), `b-sitemap.xml`. Stil `k.css` + `blog.css`; üst ve alt bilgi `c.html`'den (yap_k.py ile aynı yol).
- Atıflar `[[Anahtar]]`, künyeler `k-metin.json` `kaynaklar` (Hakkımızda ile aynı beş kaynak; yeni kaynak eklenecekse künye ve DOI elle doğrulanır). Yazının sonunda açılır kaynak listesi.
- `yap_b.py` derlerken yazılarda hukuk/45 ve ekonomi.md §0'a aykırı sözcükleri arar (tedavi, iyileştir, kanıtlanmış, garanti, coin, tanı (yalnız "tanı koymaz" / "tanı ya da puan değil" geçer), danışan, en iyi, müdahale …) ve varsa durur. Açıklamalar 155 karakteri geçemez.
- Her yazının sonunda "Leikki'de" kutusu (ürünün o konuda ne yaptığı, olgu cümlesi) ve "Yazılar genel bilgilendirmedir … tanı koymaz." satırı.
- Önizleme https://claude.ai/artifact/Pfuy4AAaKCkWZaQFXjafEQ (yalnız blog sayfaları; üst menü bağlantıları önizlemede açılmaz).
- **Canlıya hazırlık (11 Aralık 2026, kullanıcı "Hazırla"):** alt bilgilerde "Blog" bağlantısı (çatı ve kurumsal sayfalar `blog.html`, Leikki Ebeveyn `blog.html#ebeveyn`, Mercek sitesi `https://moyoapp.com.tr/blog/#uzman`); `disa_aktar.py` blog sayfalarını `/blog/`, `/blog/<slug>/` olarak yazar, `blog.css`'i taşır, `b-sitemap.xml` satırlarını `sitemap.xml`'e ekler, blog sayfalarında kanonik, og:url ve yapılandırılmış veriyi tam adresle bırakır. Yayın kullanıcı onayıyla (Marketing §7.1 kontrolü ayrıca).

## 23 Aralık 2026: telefon düzeltmeleri (Oguz onayıyla canlıda)

- **Nasıl çalışır:** ≤ 900 px'te panel yükseklikleri eşitlenmez (`m/moyo.css`); adım değişince ‹ › satırı ekrandaki yerinde kalır (`m/moyo.js` `git`). Mercek'te aynı kural `site/assets/site.js` `olc` ve `yerinde`.
- **Alt çubuk (`#dock`):** `yap_m.py` `alt()`; ≤ 700 px, Mercek'teki buzlu cam. Çerez bandı (`.mc-bant`) açıkken gizli.
- **Neden Leikki, ≤ 760 px:** telefon çerçevesi yok, ekranın `NZ[...]['dar']` = (y, yükseklik; 390 genişlikte nokta) penceresi görünür. Görsel değişince `dar` yeni ekrana göre yazılır; silinirse vurgu şeridini (`cikma`) ortalayan 260 nokta kullanılır.
- **Açılış başlığı:** Oguz seçti (23 Aralık 2026): "Eklediğiniz her rutin, oyunda çocuğunuz için bir macera olur." Alt bilgideki cümle `slogan`.
- **SSS:** "Dahası" açıkken "Daha az göster" (`.d-ac` / `.d-kapa`); çatıda sorunun bütün satırı dokunulur.

**Metinler (23 Aralık 2026, Oguz onayıyla canlıda):** ana sayfa ve Moyo Ebeveyn gündelik, Moyo Mercek kurumsal dille kısaldı. Aileye dönük sayfalarda "dilediğiniz" kullanılır, paylaşım çocuk bazında anlatılır.

## Mağazaya çıkınca silinecek cümleler (24 Aralık 2026)

"App Store'a yakında geliyor" cümleleri `<span data-magaza-oncesi>` içindedir. Uygulamalar App Store'da yayına girince hepsi silinir. Bulmak için iki depoda:
`grep -rn "data-magaza-oncesi\|App Store'a yakında geliyor" site tools/cati-sayfa/*.json` (clinic-app) ve `grep -rn "data-magaza-oncesi" site/oyun` (parent-app).
Arama verisinde (JSON-LD) işaret yoktur, cümlenin kendisi aranır: `site/index.html`, `site/fiyat.html`. `site/moyo` buradan üretilir.

## Google Analytics günü (25 Aralık 2026'da hazırlandı; yayın yeni yasal metinlerle aynı gün, Oguz onayıyla)

- Metin `cerez-metin.md` (ortak `hukuk/47` v2), bant `site/assets/cerez.js`; parent-app `site/cerez.js` birebir kopyadır.
- Sıra: `yap_k.py` `CEREZ_TARIH`'e yayın günü yazılır → `yap_k.py` → `disa_aktar.py` (yer tutucu kalırsa durur; denemede `TASLAK=1`) (metindeki `[SÜRE]` de doldurulur) → iki Worker'da (moyo-site, moyo-mercek) derleme değişkeni `MOYO_GA_ID`. Web uygulamalarına konmaz.
- Tarayıcıda denenen (28 Aralık 2026, leikki.com.tr ve leikki.com.tr/uzman): onay yokken ve reddedince Google'a istek yok; geri alınca `_ga` çerezleri silinir, açık öteki sekme de durur.
