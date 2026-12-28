#!/usr/bin/env bash
# Moyo Mercek web uygulaması (uzman.moyoapp.com.tr, Worker "moyo-uzman", wrangler.uzman.jsonc). Çıktı: dist-uzman/ (taban yol /).
# Derleme değişkenleri (Cloudflare › Worker › Settings › Build › Variables): EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_KEY
# (yalnız publishable anahtar, sb_publishable_…). İsteğe bağlı: EXPO_PUBLIC_INVITE_BASE_URL, EXPO_PUBLIC_LEGAL_URL.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/dist-uzman"
# Yeni adresler açılmadan ana dalın Cloudflare yayını ilerlemez: derleme durur, yayındaki sürüm kalır (ad geçişi)
if [ "${WORKERS_CI:-}" = 1 ] && [ "${WORKERS_CI_BRANCH:-}" = main ]; then node "$ROOT/tools/ci/adres-kapisi.mjs" --alan; fi
: "${EXPO_PUBLIC_SUPABASE_URL:?EXPO_PUBLIC_SUPABASE_URL derleme değişkeni yok}"
: "${EXPO_PUBLIC_SUPABASE_KEY:?EXPO_PUBLIC_SUPABASE_KEY derleme değişkeni yok (publishable anahtar)}"
# gizli anahtar asla web paketine girmez
case "$EXPO_PUBLIC_SUPABASE_KEY" in sb_secret_*) echo "HATA: gizli anahtar (sb_secret_) verilmiş; publishable anahtar gerekir." >&2; exit 1 ;; esac
if [[ "$EXPO_PUBLIC_SUPABASE_KEY" == *.*.* ]] && node -e "const p=JSON.parse(Buffer.from(process.argv[1].split('.')[1],'base64url'));process.exit(p.role==='service_role'?0:1)" "$EXPO_PUBLIC_SUPABASE_KEY" 2>/dev/null; then
  echo "HATA: service_role anahtarı verilmiş; publishable anahtar gerekir." >&2; exit 1
fi
rm -rf "$OUT"
export EXPO_PUBLIC_BUILD_DAY="$(TZ=Europe/Istanbul date +%Y%m%d)"   # hata kaydında web'in derleme numarası
(cd "$ROOT" && CI=1 npx expo export --clear --platform web --output-dir "$OUT" >/dev/null)
# Güvenlik başlıkları (güvenlik denetimi 22 Kasım 2026, koordinatör; oturum tarayıcı deposunda olduğu için önce bu Worker):
# Cloudflare Workers statik dosyalarda _headers okur. Uygulama başka sayfaya gömülemez (frame-ancestors, tıklama tuzağı);
# betik yalnız kendi paketinden; bağlantı yalnız Supabase'e (REST, Realtime wss, Edge Function, Storage). React Native Web stilleri
# satır içi yazdığı için style-src 'unsafe-inline'. Rapor önizlemesi betiksiz srcdoc iframe, PDF blob: adresi.
# Arama motoru için: dil, açıklama ve tek adres (/?kayit, /?kod ve öteki adresler aynı sayfadır)
node - "$OUT/index.html" <<'SAYFA'
const fs = require('fs'), f = process.argv[2], s = fs.readFileSync(f, 'utf8');
const ek = '<meta name="description" content="Leikki Mercek uzman paneline giriş. Ev programını, ailenin davranış kayıtlarını ve seansları tek yerden takip edin." />'
  + '<link rel="canonical" href="https://uzman.moyoapp.com.tr/" />';
const y = s.replace('<html lang="en">', '<html lang="tr">').replace('</head>', ek + '</head>');
if (!y.includes('<html lang="tr">') || !y.includes(ek)) { console.error('index.html beklenen biçimde değil: dil ya da açıklama eklenemedi'); process.exit(1); }
fs.writeFileSync(f, y);
SAYFA
node "$(dirname "$0")/adres.mjs" "$OUT/index.html"   # src/lib/adresler.ts
SB="${EXPO_PUBLIC_SUPABASE_URL%/}"; SBW="wss://${SB#https://}"
cat > "$OUT/_headers" <<BASLIK
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: $SB; media-src 'self' blob: $SB; font-src 'self' data:; connect-src 'self' $SB $SBW; frame-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
BASLIK
# iPhone / iPad Universal Link (ortak akislar.md 30): e-postadaki https://uzman.moyoapp.com.tr/auth bağlantısı uygulama yüklüyse
# uygulamayı açar. APPLE_TEAM_ID (10 karakter; gizli değil, dosya herkese açık) Cloudflare › moyo-uzman › Settings › Build ›
# Variables'a girilir; yoksa dosya yazılmaz, bağlantı tarayıcıda web sayfasını açar. Dosya Cloudflare Access kilidinin dışında olmalı.
TEAM="${APPLE_TEAM_ID:-GZQ35LWMF4}"   # Team ID gizli değil (kök AASA'da herkese açık); Koordinatör iletisi 14 Aralık 2026
if [[ "$TEAM" =~ ^[A-Z0-9]{10}$ ]]; then
  mkdir -p "$OUT/.well-known"
  printf '{\n  "applinks": {\n    "details": [\n      { "appIDs": ["%s.com.clinicapp.uzman"], "components": [{ "/": "/auth", "comment": "E-posta bağlantıları" }] }\n    ]\n  }\n}\n' "$TEAM" > "$OUT/.well-known/apple-app-site-association"
  printf '\n/.well-known/apple-app-site-association\n  Content-Type: application/json\n  Cache-Control: max-age=3600\n' >> "$OUT/_headers"
  echo "AASA: $TEAM.com.clinicapp.uzman"
else
  echo "UYARI: APPLE_TEAM_ID yok; Universal Link dosyası yazılmadı (e-posta bağlantısı iPhone / iPad'de tarayıcıda açılır)." >&2
fi
# Android App Links (ortak android/README.md): aynı /auth bağlantısı Android'de de uygulamayı açsın. Parmak izleri gizli değil
# (dosya herkese açık); virgülle ayrılır: yükleme anahtarı (CI günlüğü "Yükleme anahtarı SHA-256") + Play Console › Test et ve yayınla ›
# Uygulama bütünlüğü › Uygulama imzalama anahtarı. Cloudflare değişkeni ANDROID_CERT_SHA256 (virgülle) varsayılana eklenir.
# Varsayılan: Moyo Mercek'in yükleme anahtarı (Android derlemesi 67, 20 Aralık 2026) ve Play imza anahtarı; ANDROID_CERT_SHA256 verilirse onlara eklenir.
UPLOAD_FP="D0:BB:C3:EF:6F:FB:88:24:98:C6:34:32:F2:EE:E8:FF:F9:EF:D7:92:75:1A:5D:84:A2:4F:85:BD:4C:95:61:3A"
# Play'in telefonlara dağıttığı uygulamanın imzası (Android derlemesi 240, 25 Aralık 2026; yükleme işi her seferinde notuna yazar)
PLAY_FP="2B:72:48:83:08:89:35:4B:06:A4:A2:9D:47:19:BC:F9:C4:9C:BD:F2:E0:C4:F5:07:92:25:08:67:07:47:96:EB"
ANDROID_FPS="${ANDROID_CERT_SHA256:+$ANDROID_CERT_SHA256,}$PLAY_FP,$UPLOAD_FP"
if [ -n "$ANDROID_FPS" ]; then
  mkdir -p "$OUT/.well-known"
  fps=$(printf '%s' "$ANDROID_FPS" | tr -d ' ' | tr ',' '\n' | grep -E '^([0-9A-F]{2}:){31}[0-9A-F]{2}$' | sed 's/.*/"&"/' | paste -sd, -)
  [ -n "$fps" ] || { echo "ANDROID_CERT_SHA256 biçimi hatalı (AA:BB:… 32 bayt, büyük harf)"; exit 1; }
  printf '[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"com.clinicapp.uzman","sha256_cert_fingerprints":[%s]}}]\n' "$fps" > "$OUT/.well-known/assetlinks.json"
  printf '\n/.well-known/assetlinks.json\n  Content-Type: application/json\n  Cache-Control: max-age=3600\n' >> "$OUT/_headers"
  echo "assetlinks: com.clinicapp.uzman"
fi
echo "Hazır: $OUT"
