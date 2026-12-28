#!/usr/bin/env bash
# Leikki Uzman tanıtım sitesi (leikki.com.tr/uzman, Worker "moyo-mercek", wrangler.mercek.jsonc). Çıktı: dist-mercek/uzman/.
# Site ana sitenin altında durduğu için bütün dosyalar uzman/ klasöründe; önceki adres (mercek.moyoapp.com.tr) aynı dosyaları
# öneksiz de sunar (tools/web/mercek-worker.js).
# Uygulama ayrı adreste ve ayrı derlemede (uzman.moyoapp.com.tr, tools/web/build-uzman.sh); sitedeki bağlantılar mutlak.
# Sayfalar: /uzman/ (index.html), /uzman/fiyat (fiyat.html), /uzman/guvenlik (guvenlik.html); Worker .html'siz adresle sunar (html_handling varsayılanı).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist-mercek"; OUT="$DIST/uzman"
# Yeni adresler açılmadan ana dalın Cloudflare yayını ilerlemez: derleme durur, yayındaki sürüm kalır (ad geçişi)
if [ "${WORKERS_CI:-}" = 1 ] && [ "${WORKERS_CI_BRANCH:-}" = main ]; then node "$ROOT/tools/ci/adres-kapisi.mjs" --alan; fi
rm -rf "$DIST" && mkdir -p "$OUT"
for f in index.html fiyat.html guvenlik.html ev-programi.html ozel-egitim.html sitemap.xml robots.txt; do cp "$ROOT/site/$f" "$OUT/$f"; done
cp "$ROOT/site/c467b6a82ca4867214e53398dc39bd31.txt" "$OUT/"   # IndexNow anahtarı (herkese açık); bildirim: tools/web/indexnow.mjs
cp -r "$ROOT/site/assets" "$OUT/assets"
cp "$ROOT/assets/icon.png" "$OUT/assets/icon.png"   # Leikki Uzman simgesi: koyu zemin, gümüş işaret (kullanıcı seçimi 1 Aralık 2026, "10.1")

# Önizlemeye özel parçalar canlıya gitmez: "ONIZ:BAS" … "ONIZ:SON" satır aralıkları (alternatif seçici, önerilmeyen
# alternatifler ve stilleri) silinir, seçici betiği (assets/oniz.js) kopyalanmaz. İşaretler kendi satırlarında durur.
rm -f "$OUT/assets/oniz.js"
for f in "$OUT"/index.html "$OUT"/fiyat.html "$OUT"/guvenlik.html "$OUT"/assets/site.css "$OUT"/assets/site.js; do
  sed -i.eski '/ONIZ:BAS/,/ONIZ:SON/d' "$f"
done
sed -i.eski 's/ data-var="[^"]*"//g' "$OUT"/*.html   # önerilen (varsayılan) alternatiflerin işareti; canlıda gereksiz
# Kaynakta bağlantılar dosya adıyla (önizleme de açabilsin); canlıda uzantılı adres 307 ile uzantısıza gider, bağlantı doğrudan oraya
sed -E -i.eski 's#href="index\.html(\#[^"]*)?"#href="/uzman/\1"#g; s#href="([a-z-]+)\.html(\#[^"]*)?"#href="/uzman/\1\2"#g' "$OUT"/*.html
if grep -nE '(href|content)="[^"]*\.html[#"]' "$OUT"/*.html; then echo "Uzantılı bağlantı kaldı (yukarıda)." >&2; exit 1; fi
if grep -nE 'ONIZ:|oniz\.js|oniz-gruplar|data-var=' "$OUT"/*.html "$OUT"/assets/site.css; then
  echo "Önizleme parçası kaldı (yukarıda)." >&2; exit 1
fi
# Çerezsiz ziyaret sayımı (11 Aralık 2026; ortak sozlesme/admin.md "Tanıtım siteleri"): yalnız canlı derlemeye eklenir,
# önizleme sayılmaz. Betik Supabase'deki site-beacon işlevine gönderir; CSP connect-src bu adrese izin verir.
# Çerez bandı (hukuk/47): Google Analytics ve Meta kimlikleri Cloudflare derleme değişkenlerinden (gizli değil):
# MOYO_GA_ID (G-…), MOYO_META_PIXEL_ID (rakam). Kimlikler boşken de bant gösterilir, yalnız çerezsiz sayım çalışır.
cp "$ROOT/site/assets/olcum.js" "$OUT/assets/olcum.js"
GA_ID="${MOYO_GA_ID:-}"; META_ID="${MOYO_META_PIXEL_ID:-}"
[[ -z "$GA_ID" || "$GA_ID" =~ ^G-[A-Z0-9]{4,}$ ]] || { echo "MOYO_GA_ID biçimi hatalı (G-XXXXXXX)" >&2; exit 1; }
[[ -z "$META_ID" || "$META_ID" =~ ^[0-9]{6,20}$ ]] || { echo "MOYO_META_PIXEL_ID biçimi hatalı (yalnız rakam)" >&2; exit 1; }
sed "s/__GA_ID__/$GA_ID/; s/__META_ID__/$META_ID/" "$ROOT/site/assets/cerez.js" > "$OUT/assets/cerez.js"
sed -i.eski 's#</body>#<script src="assets/olcum.js" defer></script><script src="assets/cerez.js" defer></script></body>#' "$OUT"/*.html
for f in "$OUT"/*.html; do grep -q 'assets/olcum.js' "$f" || { echo "Sayım betiği eklenemedi: $f" >&2; exit 1; }; done
rm -f "$OUT"/*.eski "$OUT"/assets/*.eski   # sed yedekleri: `-i.eski` Mac'te de Linux'ta da aynı çalışır
# Güvenlik başlıkları (güvenlik denetimi 22 Kasım 2026, koordinatör): Cloudflare Workers statik dosyalarda _headers okur.
# Site başka sayfaya gömülemez (frame-ancestors), betik yalnız kendi dosyalarından; satır içi stil (style="--x:…") için 'unsafe-inline'.
# Sayfaların başındaki satır içi betik (<html class="js">) özetiyle izinli; betik değişirse özet kendiliğinden yenilenir.
HASHES="$(node -e "const fs=require('fs'),c=require('crypto');const h=new Set();for(const f of process.argv.slice(1)){for(const m of fs.readFileSync(f,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))h.add(\"'sha256-\"+c.createHash('sha256').update(m[1]).digest('base64')+\"'\")}process.stdout.write([...h].join(' '))" "$OUT"/*.html)"
cat > "$DIST/_headers" <<BASLIK
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' $HASHES https://www.googletagmanager.com https://connect.facebook.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.google-analytics.com https://www.googletagmanager.com https://www.facebook.com; media-src 'self'; font-src 'self'; connect-src 'self' https://uhelhxqgpcjemadhsifx.supabase.co https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://www.facebook.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Strict-Transport-Security: max-age=31536000
  Permissions-Policy: camera=(), microphone=(), geolocation=()
BASLIK
echo "Hazır: $DIST"
# Adresler: kaynak sayfalarda eski hâliyle durur, src/lib/adresler.ts neyse o yazılır (ad geçişi, 28 Aralık 2026)
node "$ROOT/tools/web/adres.mjs" "$OUT"
