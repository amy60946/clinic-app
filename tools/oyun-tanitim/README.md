# Moyo Oyun tanıtım videosu ve karşılama ekranı görüntüleri (22 Kasım 2026)

Kullanıcı isteği: "Moyo Oyun onboarding ekranları için oyunun içinden gerçek ekran videolarından/görüntülerinden tanıtım videosu ve
onboarding ekranları oluştur; haritada farklı yerler: sahil, tapınak, oyun kulübesi, uzay oyunu, kamp alanı, mağara (sis detayı olmadan)."
Önizleme: tanıtım videosu + çalışan karşılama ekranları (Artifact, bağlantı `ortak/DURUM.md` satırında). Oyun kodu değişmedi; ekranları
oyuna Oyun penceresi kurar, seslerini Marketing üretir.

## Kaynak

Oyunun WebGL derlemesi (`amy60946/game-app` `webgl-preview` dalı; 22 Kasım'da game-app 1d02656 = TestFlight 40). Oyun deposu yalnız okunur:

```bash
git clone --depth=1 https://github.com/amy60946/game-app <oyun>   # oyunun kendi notları: <oyun>/CLAUDE.md
git -C <oyun> fetch -q origin +webgl-preview:refs/remotes/origin/webgl-preview
mkdir -p <iş>/derleme && git -C <oyun> archive origin/webgl-preview | tar -x -C <iş>/derleme
```

`<iş>/site/Build/` içine `PofiAdasi.loader.js`, `framework.js.unityweb` → `PofiAdasi.framework.wasm`, parçaları birleşmiş
`data.unityweb` → `PofiAdasi.data.wasm`, `wasm.unityweb` → `PofiAdasi.code.wasm`; `index.html` ve `keyart.jpg` `<oyun>/tools/preview/`'dan.
`cd <iş>/site && python3 -m http.server 8765`.

## Çekim: `cap.js`

Oyunun kendi `tools/preview/shots.js`'inin genişletilmiş kopyası (SwiftShader ile başsız Chromium). Komutlar `;` ile:
`dbg <PofiDebug komutu>` · `wait ms` · `click x y` · `drag x1 y1 x2 y2 ms` · `shot ad` · `rec klasör saniye fps [x1 y1 x2 y2]`.
`rec` **sanal saatle** çeker: `performance.now`, `Date` ve `requestAnimationFrame` sayfaya eklenen betikle durdurulur, her kare tam 1/fps
ilerletilip ekran görüntüsü alınır. Bilgisayar yavaş olsa da (1280×720'de kare başına ~3 sn) video akıcı çıkar. İsteğe bağlı sürükleme
her kareye yumuşak eğriyle dağıtılır (kuşbakışı kaydırma). Ortam: `W`, `H`, `DSF`, `URL`, `LOG=1`.

Oyunun ayıklama komutları (`<oyun>/Assets/_Pofi/Scripts/Runtime/Core/DebugCommands.cs`): `showall 1` (ada kurulmadan önce: kilitli yerler
sissiz), `login B2B2B2` (sahte arka uç), `pick pet_13`, `story off`, `xp 3000` (Gezegen Koşusu açık), `hud 0` (arayüz gizli),
`cam <uzaklık> <en az eğim> <görüş eki> <bakış yükselmesi>` (varsayılan `1.35 0 4 0.4`; geniş `1.9 16 4 1.2`), `tp X Z YÖN`
(metre, derece; yön 0 = +z, 90 = +x), `walk X Z`, `maptoggle`, `minigame runner` + `run start` + `run auto 1`.

| Klip | Komut (geniş kamera G = `cam 1.9 16 4 1.2`, varsayılan D) | Kırpım (kare) |
|---|---|---|
| harita | `maptoggle`, `rec klip/harita 4 30 640 280 640 400` (kuzeye kayış) | 12–119 |
| sahil (Yüzme Koyu) | G, `tp 52 -32 120`, `walk 58 -34` | 0–95 |
| tapinak | G, `tp 36 20 345`, `walk 34.5 26` | 4–105 |
| kulube (Oyun Kulübesi, yıldız kapısı) | G, `tp 34 -10 340`, `walk 32 -4` | 16–117 |
| kosu (Gezegen Koşusu) | D, `minigame runner`, `run start`, `run auto 1` | 6–143 |
| kamp | D, `tp 46 -6 45`, `walk 51 -1` | 8–100 |
| magara | G, `tp -50 4 309`, `walk -56 9` | 8–119 |

Karşılama ekranı görüntüleri aynı noktalardan `W=1266 H=585 DSF=2` (2532 × 1170, iPhone yatay) `shot` ile; koşu için önce
`rec … 2.5 10` (oyun ilerlesin), sonra `shot`.

Bilinen: kamerayla Okti arasına giren kaya ve ağaç oyunun kendi davranışıyla yarı saydam görünür; sığ sudaki köpük kenarları köşeli;
mağara modeli açık ağızlı değil, kaya yığını gibi okunur (etiket "Mağara" der).

## Kurgu: `kurgu.py`, `etiket.py`, `kirpim.json`

```bash
python3 -I tools/oyun-tanitim/kurgu.py <klip kökü> <çıktı> <beyaz logo.png>   # tanitim.mp4, tanitim.webp, bolum.json
```

Her klip `kirpim.json` aralığıyla, oyunun krem kapsülüyle mekân etiketi (`etiket.py`; GoldKit krem `#FFF7E0 → #F2D79A`, yazı `#6B3F0E`,
Baloo 2 ExtraBold `<oyun>/Assets/_Pofi/Resources/Fonts/`), 0,4 sn geçişler, kapanış kartı (son karenin bulanığı + beyaz "moyo Oyun" kilidi
`tools/cati-sayfa/inline-moyo-oyun.svg` + "Okti ile Pofi Adası"), baştan siyahtan açılış ve sonda kararma, oyunun kendi müziği
(`<oyun>/Assets/_Pofi/Resources/Audio/music_island_pcm.bytes`: 22050 Hz, mono, 16 bit, kodla bestelendi). Video iki geçişli ~2,3 Mb/sn
(1280 × 720, 30 kare/sn, ~25 sn, ~8 MB). Betikteki oyun yolları `/workspace/amy60946/game-app`; başka yerde klonlandıysa değiştir.

## İkinci sürüm (23 Kasım 2026, kullanıcının geri bildirimi)

Oyunun arayüzü açık (sevgi ve güç göstergesi, çanta, maceralar, harita balonlarla), görevler panosu geniş açıdan + içeride "Ailenden" / "Yaptım" / "Ailen bakıyor" anlatımı, Kıskaç'la selamlaşma, odun, geniş sahil, tapınakta doğru yol, kapısız kulübe → kamp alanı, Gezegen Koşusu, mağara, yükleme ekranı kapanışı, oyunda olmayan tanıtım müziği. 52,9 sn.

- Çekim: `cap.js` (`rec` var olan klasöre ekler, `tap x y` dokunma halkası). Komutlar ve kareler çalışma klasöründe (`v2/<sahne>/`, `v2/cmd/<sahne>.sh`), depoya girmez.
- Kurgu: `python3 -I kurgu2.py senaryo2.json <çıktı>` (`senaryo2.json` yolları `v2/`'ye göre). Sahne başına `kirp`, `etiket`/`etiketler` (sırayla birkaç mekân etiketi), `balonlar` (metin, kutu, hedef, bas, son), `dondur` ([kare, saniye]: balon okunsun diye durur), `maske` ([x, y, g, y, ilk, son]: deneme sürümünün "Ebeveyn (deneme)" düğmesi çevresinden doldurulur), `gecis_tur`.
- Kapanış: `kapanis/kapanis.html` (oyunun yükleme ekranı: başlık, dolan çubuk, ipuçları, bulutlar, beyaz örtü altında anahtar görsel) → `NODE_PATH=… node kapanis/cek.js <kareler> 5.6 30`.
- Müzik: `python3 -I muzik_tanitim.py <wav> [saniye]` (118 BPM Sol majör, kodla, telifsiz; oyunun müziğinden ayrı).
- Oyunda kalan işler (Oyun penceresi): panodaki dünya yazısı "Ev Görevleri", Kıskaç'ın selam balonunun kuyruğu Okti'yi gösteriyor, kulübe kapısı tasarımı.

## Üçüncü sürüm ve App Store önizlemeleri (24 Kasım 2026, kullanıcının mağaza geri bildirimi)

`v3/`: `kurgu_v3.py` (kurgu), `muzik_v3.py` (tek parça müzik; girişte davul sıçraması yok, son akor seçilen ana denk gelir), `maske.py`
(deneme sürümündeki "Ebeveyn (deneme)" düğmesi çevresinden doldurulur), `denetim.py` (düğme, siyah kare, "güç" ve ses düzeyi denetimi),
senaryolar `onizleme-iphone.json` (1920 × 886), `onizleme-ipad.json` (1600 × 1200), `tanitim-v3.json` (1280 × 720). Senaryolardaki
`<calisma>` çekim karelerinin durduğu çalışma klasörüdür (depoda yok).

```bash
python3 -I tools/oyun-tanitim/v3/kurgu_v3.py <senaryo>.json <çıktı>.mp4      # YALNIZ_SES=1 yalnız sesi yeniler
```

- Önizlemeler ~24 sn, yalnız oyun görüntüsü, arayüz kırpılmaz: ada → görevler panosu (Ailenden · Yaptım · Ailen bakıyor) → sahil → tapınak →
  Gezegen Koşusu → mağara (Taşı koy, sis açılır). Pano açılışındaki kareler atlanır (düğme küçükken maskelenemiyor); mağara ara sahnesi
  ~1,5 sn'ye kısaltıldı (oyun burada kendi sinema bantlarına geçip arayüzü gizliyor).
- Tanıtım videosu 49,4 sn: gösterge "Sevgi ve sağlık göstergesi", hiçbir yerde "güç" yok, kapanış 3,8 sn, yeni iPhone çekimleri 16:9'a
  kırpılmadan (üstte ve altta siyah bant) yerleşir.
- Mağaza kareleri 2622 × 1206, yedi an: pano (Ailenden) · Yaptım'dan önce · Ailen bakıyor + Taş geldi! · odun · Kıskaç · Gezegen Koşusu · mağara.
- Oyunda kalan işler (Oyun penceresi): 4:3 ekranda panodaki Güneş Taşı sayacı "Maceralar" başlığının sonunu örtüyor; koşuda müzik düğmesi
  ilerleme çubuğunun üstünde; deneme düğmesi gizlenemiyor; Kıskaç'ın selam balonu her oturumda çıkmıyor.

**Mağaza kareleri, kullanıcının 24 Kasım seçimi:** mağara karesi çıktı; önizleme videosunun 1., 10., 16. ve 5. saniyelerindeki anlar eklendi
(kaynak kareler `evim` 73, `sahil` 42, `tapinak` 111, `pano2` 78; sayfada şimdilik 1920 × 886 kaynaktan büyütülmüş hâlleri). Set 10 kare:
pano (Ailenden) · Yaptım'dan önce · Ailen bakıyor + Taş geldi! · odun · Kıskaç · Gezegen Koşusu · evin önü · sahil · tapınak yolu · panoya yürüyüş;
cümleler `oyun/kareler.json`. Sahne komutları `v3/cmd/` (çekim `cap.js` ile, oyunun WebGL derlemesinden). **Bekleyen:** aynı on anın iPad
(2752 × 2064) ve dört yeni anın iPhone (2622 × 1206) tam çözünürlüklü çekimi; 7. karede kesik "Ev Göre…" yön işareti görünmeyen an seçilecek.

## Çekim aracı geri kuruldu (1 Aralık 2026)

`v3/cmd/` komutlarının kullandığı genişletilmiş araç 24 Kasım'da depoya girmemişti; önceki pencerenin dökümünden geri kuruldu: `v3/arac/`
(`cap2.js`: `vt`, `vshot`, `at`, `hold on|off`, `resize`, `clean`, `hintsoff`, `idb dump|patch`, `idbfix`, `freeze`, `reload`, `find` /
`press` / `release` / `clickv`, `lane1`, `gridscan`, `CONT=1`; `setup3.sh` kurulum dizisi, `MODE=routine`; `findgreen.py`; `mk.sh` iş
komutları; `queue.sh` iş kuyruğu; `run.sh` / `lane.sh` eski düzen). Kullanım:

```bash
mkdir -p <iş>/oyun-cap/v3/j && cp tools/oyun-tanitim/v3/arac/{cap2.js,setup3.sh,findgreen.py,queue.sh} <iş>/oyun-cap/ \
  && cp tools/oyun-tanitim/v3/arac/mk.sh <iş>/oyun-cap/v3/j/
# oyun sitesi <iş>/oyun-site (yukarıdaki "Kaynak"), sunucu: cd <iş>/oyun-site && python3 -m http.server 8765
OYUN_CAP=<iş>/oyun-cap bash <iş>/oyun-cap/queue.sh kn      # iş adları mk.sh'de; biten iş atlanır
```

Kurulum her işte 640 × 360'ta (DSF 1), sonra `resize` ile hedef boyut: iPhone kare 2622 × 1206, iPad kare 2752 × 2064, iPhone video
1920 × 886, iPad video 1600 × 1200. Mağaza karelerinin 7–10.ları (evin önü, sahil, tapınak yolu, panoya yürüyüş) için iş `kn` (iPhone) ve
`ipk-f` (iPad): her an için 5 aday kare (`v3/kare-yeni/ham/kare-NN-FFF`); 7. karede "Ev Göre…" yön işaretinin görünmediği ya da tam
göründüğü aday seçilir. iPad kareleri oyunun 4:3 yerleşimi düzelince yeni WebGL derlemesiyle çekilir.
