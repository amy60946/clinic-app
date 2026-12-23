#!/usr/bin/env bash
# Android derlemesi (Linux): expo prebuild + Gradle. iOS düzeninin (tools/ci/ios-testflight.sh) Android karşılığı. Moyo (parent-app) ile aynı dosya, eşit tutulur.
# Çıktı:
#   - ANDROID_KEYSTORE_B64 varsa: Play'e yüklenecek imzalı AAB (bundleRelease, yükleme anahtarıyla) ve aynı anahtarla
#     imzalı, emülatöre kurulacak APK
#   - yoksa: telefona kurulup denenecek APK (assembleRelease, Expo şablonunun deneme anahtarıyla imzalı; Play kabul etmez)
# Ortam: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_KEY (publishable), BUILD_NUMBER,
#        GOOGLE_SERVICES_JSON (imzalı derlemede zorunlu), ANDROID_KEYSTORE_B64, ANDROID_KEYSTORE_PASSWORD,
#        ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD. Gizli değerler komut satırına yazılmaz (ps'te görünmesin).
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT="$PWD"
OUT_DIR="${OUT_DIR:-$ROOT/build-android}"
mkdir -p "$OUT_DIR"

: "${EXPO_PUBLIC_SUPABASE_URL:?EXPO_PUBLIC_SUPABASE_URL gerekli}"
: "${EXPO_PUBLIC_SUPABASE_KEY:?EXPO_PUBLIC_SUPABASE_KEY gerekli (yalnız publishable)}"
export ANDROID_VERSION_CODE="${BUILD_NUMBER:-1}"   # app.config.js okur

if [ -n "${GOOGLE_SERVICES_JSON:-}" ]; then
  printf '%s' "$GOOGLE_SERVICES_JSON" > google-services.json
  node -e "try { const j=require('./google-services.json'); if (!j.project_info || !j.client?.length) process.exit(1); } catch { process.exit(1); }" || {
    echo "::error::google-services.json biçimi geçersiz." >&2
    exit 1
  }
  echo "Firebase ayarı var: bildirimler açık."
else
  if [ -n "${ANDROID_KEYSTORE_B64:-}" ]; then
    echo "::error::Play derlemesi için GOOGLE_SERVICES_JSON zorunlu." >&2
    exit 1
  fi
  rm -f google-services.json
  echo "::notice::GOOGLE_SERVICES_JSON yok: bu derlemede bildirim jetonu alınamaz (uygulama çalışır)."
fi

CI=1 npx expo prebuild --platform android --clean --no-install
cd android
chmod +x gradlew
# Gradle belleği: şablonun 2 GB / 512 MB'ı yayın denetiminde (lintVital) "Metaspace" ile düştü (11 Aralık 2026 ilk derleme).
# GitHub Linux makinesinde 16 GB var.
sed -i -E 's/^org\.gradle\.jvmargs=.*/org.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=2g -Dfile.encoding=UTF-8/' gradle.properties
grep -q '^org.gradle.jvmargs=-Xmx6g' gradle.properties || echo 'org.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=2g -Dfile.encoding=UTF-8' >> gradle.properties

if [ -n "${ANDROID_KEYSTORE_B64:-}" ]; then
  : "${ANDROID_KEYSTORE_PASSWORD:?ANDROID_KEYSTORE_PASSWORD gerekli}" "${ANDROID_KEY_ALIAS:?ANDROID_KEY_ALIAS gerekli}"
  ks="${RUNNER_TEMP:-/tmp}/upload.jks"
  printf '%s' "$ANDROID_KEYSTORE_B64" | base64 -d > "$ks"
  trap 'rm -f "$ks"' EXIT
  # Android Gradle eklentisinin kendi imza özellikleri; ortam değişkeniyle verilir (ORG_GRADLE_PROJECT_<ad>).
  # gradlew bash ile çağrılır: Ubuntu'da sh = dash, adında nokta olan değişkenleri alt sürece geçirmez ve paket
  # sessizce deneme anahtarıyla imzalanır (23 Aralık 2026).
  env \
    "ORG_GRADLE_PROJECT_android.injected.signing.store.file=$ks" \
    "ORG_GRADLE_PROJECT_android.injected.signing.store.password=$ANDROID_KEYSTORE_PASSWORD" \
    "ORG_GRADLE_PROJECT_android.injected.signing.key.alias=$ANDROID_KEY_ALIAS" \
    "ORG_GRADLE_PROJECT_android.injected.signing.key.password=${ANDROID_KEY_PASSWORD:-$ANDROID_KEYSTORE_PASSWORD}" \
    bash ./gradlew --no-daemon bundleRelease assembleRelease
  art=app/build/outputs/bundle/release/app-release.aab
  bundle_path=base/assets/index.android.bundle
  # İmza parmak izi (gizli değil; App Links için sitedeki .well-known/assetlinks.json'a yazılır, ortak android/README.md)
  fp=$(keytool -list -v -keystore "$ks" -alias "$ANDROID_KEY_ALIAS" -storepass "$ANDROID_KEYSTORE_PASSWORD" 2>/dev/null \
    | sed -n 's/^[[:space:]]*SHA256:[[:space:]]*//p' | head -1) || true
  # Paket gerçekten bu anahtarla mı imzalı: değilse Play kabul etmez, burada dur
  signed=$(keytool -printcert -jarfile "$art" 2>/dev/null | sed -n 's/^[[:space:]]*SHA256:[[:space:]]*//p' | head -1) || true
  if [ -z "$fp" ] || [ "$signed" != "$fp" ]; then
    echo "::error::AAB yükleme anahtarıyla imzalı değil (beklenen ${fp:-okunamadı}, pakette ${signed:-okunamadı})." >&2
    exit 1
  fi
  echo "$fp" > "$OUT_DIR/yukleme-anahtari-sha256.txt"
  echo "::notice::AAB yükleme anahtarıyla imzalı. SHA-256: $fp"
  # Aynı anahtarla imzalı APK da: telefona ya da emülatöre doğrudan kurulup denensin (Play'e AAB gider)
  cp app/build/outputs/apk/release/app-release.apk "$OUT_DIR/"
else
  echo "::notice::ANDROID_KEYSTORE_B64 yok: Play'e yüklenemeyen deneme APK'sı üretiliyor."
  ./gradlew --no-daemon assembleRelease
  art=app/build/outputs/apk/release/app-release.apk
  bundle_path=assets/index.android.bundle
fi

# JS paketinde sunucu adresi var mı (iOS'taki denetimin aynısı)
tmp="$(mktemp -d)"
unzip -q -o "$art" "$bundle_path" -d "$tmp"
host="$(echo "$EXPO_PUBLIC_SUPABASE_URL" | sed 's#https://##')"
grep -aq "$host" "$tmp/$bundle_path" || { echo "::error::Supabase adresi JS paketinde yok (.env okunmadı)"; exit 1; }
echo "JS paketi: Supabase adresi var"
if [ -n "${EXPO_PUBLIC_REVENUECAT_ANDROID_KEY:-}" ]; then
  grep -aq "$EXPO_PUBLIC_REVENUECAT_ANDROID_KEY" "$tmp/$bundle_path" && echo "JS paketi: RevenueCat Android anahtarı var" \
    || { echo "::error::RevenueCat Android anahtarı JS paketinde yok"; exit 1; }
fi
rm -rf "$tmp"

cp "$art" "$OUT_DIR/"
echo "✓ $(basename "$art") → $OUT_DIR (versionCode $ANDROID_VERSION_CODE)"
