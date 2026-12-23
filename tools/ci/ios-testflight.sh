#!/usr/bin/env bash
# (ParentApp'teki tools/ci/ios-testflight.sh'tan türedi; fark: arşiv de doğrudan dağıtım imzasıyla, geliştirme sertifikası oluşmaz.)
# CI (macOS): Expo projesinden yerel iOS projesi üretir (expo prebuild), geçici App Store dağıtım imzasıyla
# arşivler ve TestFlight'a yükler. EAS hesabı/sertifika kurulumu gerekmez; sertifika ve profil API anahtarıyla oluşturulup silinir.
# Gerekli: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (p8 metni), APPLE_TEAM_ID, BUILD_NUMBER. Gizli bilgiler loga yazılmaz.
set -euo pipefail
BUNDLE_ID="${BUNDLE_ID:-com.clinicapp.uzman}"
here="$(cd "$(dirname "$0")" && pwd)"
# App Store yüklemesi iOS 26 SDK (Xcode 26+) ister; Nisan 2027'den itibaren iOS 27 SDK (Xcode 27+; Apple uyarısı ITMS-90725, 7 Aralık 2026).
# Kurulu en yeni kararlı Xcode seçilir: çalıştırıcı xcode-27 ise Xcode 27.x, macos-15 ise Xcode 26.x.
ls -d /Applications/Xcode*.app
xc=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -v -i beta | sort -V | tail -1 || true)
[ -n "$xc" ] && sudo xcode-select -s "$xc/Contents/Developer"
v=$(xcodebuild -version | awk 'NR==1{split($2,a,"."); print a[1]}')
[ "${v:-0}" -ge 26 ] || { echo "::error::Xcode $v kurulu; App Store Xcode 26+ istiyor (çalıştırıcı imajında Xcode 26 yok)"; exit 1; }
[ "${v:-0}" -ge 27 ] || echo "::warning::Xcode $v ile derleniyor (iOS 26 SDK). Nisan 2027'den sonra App Store iOS 27 SDK ister: çalıştırıcı olarak xcode-27 seç."
xcodebuild -version

jq --arg b "$BUILD_NUMBER" '.expo.ios.buildNumber = $b' app.json > app.tmp && mv app.tmp app.json
CI=1 npx expo prebuild --platform ios --clean
ws=$(ls -d ios/*.xcworkspace | head -1); scheme=$(basename "$ws" .xcworkspace)
echo "Çalışma alanı: $ws, şema: $scheme"

keydir="$RUNNER_TEMP/asc"; mkdir -p "$keydir"; chmod 700 "$keydir"
key="$keydir/AuthKey_${ASC_KEY_ID}.p8"
# İş nasıl biterse bitsin: bu işin açtığı sertifika ve profil iptal edilir, anahtar dosyası ve geçici anahtar zinciri silinir.
# Moyo'daki geliştirme sertifikası temizliği burada yok: arşiv elle imzalanır, Xcode geliştirme sertifikası açmaz.
sign="$RUNNER_TEMP/sign"; kc="$RUNNER_TEMP/ci.keychain-db"
trap 'python3 "$here/asc_sign.py" cleanup "$key" "$sign/info.json" || true; security delete-keychain "$kc" 2>/dev/null || true; rm -rf "$keydir" "$sign"' EXIT
# p8 metni nasıl yapıştırılmış olursa olsun (BEGIN/END'li ya da yalnız gövde, \r, boşluk, tek satır, "\n" yazıları) geçerli PEM'e çevrilir
body=$(printf '%s' "$ASC_KEY_P8" | sed 's/\\n/\n/g' | tr -d '\r' | sed -E 's/-----(BEGIN|END) [A-Z ]*KEY-----//g' | tr -d ' \t\n')
[ -n "$body" ] || { echo "::error::ASC_KEY_P8 boş"; exit 1; }
{ echo "-----BEGIN PRIVATE KEY-----"; printf '%s' "$body" | fold -w 64; echo; echo "-----END PRIVATE KEY-----"; } > "$key"
chmod 600 "$key"
openssl pkey -in "$key" -noout 2>/dev/null || echo "::warning::ASC_KEY_P8 geçerli bir özel anahtar gibi görünmüyor (.p8 dosyasının tüm metnini yapıştır)."

# İmza: baştan sona elle App Store dağıtım imzası (asc_sign.py → geçici "Apple Distribution" sertifikası + App Store
# profili, geçici yerel anahtar zinciri; iş bitince sertifika/profil iptal edilir, anahtar zinciri silinir).
# Neden: Xcode'un otomatik imzası her CI çalıştırmasında yeni bir geliştirme sertifikası oluşturuyordu; hesap sınırı
# dolunca "maximum number of certificates" hatası verdi (19 Ekim 2026). Bu yolda hiç geliştirme sertifikası oluşmaz.
# Apple ara sertifikaları (WWDR G3/G6): imza zincirinin tamamı gömülsün, yoksa App Store "Invalid Signature" der
for c in AppleWWDRCAG3 AppleWWDRCAG6; do
  curl -fsSL -o "$RUNNER_TEMP/$c.cer" "https://www.apple.com/certificateauthority/$c.cer" || true
done
python3 -m pip install -q --disable-pip-version-check "pyjwt[crypto]" 2>/dev/null || python3 -m pip install -q --break-system-packages "pyjwt[crypto]"
kcpw=$(openssl rand -hex 16)
python3 "$here/asc_sign.py" create "$key" "$BUNDLE_ID" "$sign"
openssl x509 -inform DER -in "$sign/cert.der" -out "$sign/cert.pem"
p12pw=$(openssl rand -hex 12)
# Anahtarlık eski (legacy) p12 biçimini ister. Xcode 27 imajında varsayılan OpenSSL 4'tür; -legacy orada yoksa yandaki OpenSSL 3 denenir.
ossl3=/opt/homebrew/opt/openssl@3/bin/openssl
openssl pkcs12 -export -legacy -inkey "$sign/key.pem" -in "$sign/cert.pem" -out "$sign/dist.p12" -passout "pass:$p12pw" 2>/dev/null \
  || { [ -x "$ossl3" ] && "$ossl3" pkcs12 -export -legacy -inkey "$sign/key.pem" -in "$sign/cert.pem" -out "$sign/dist.p12" -passout "pass:$p12pw" 2>/dev/null; } \
  || openssl pkcs12 -export -inkey "$sign/key.pem" -in "$sign/cert.pem" -out "$sign/dist.p12" -passout "pass:$p12pw"
security create-keychain -p "$kcpw" "$kc"
security set-keychain-settings -lut 21600 "$kc"
security unlock-keychain -p "$kcpw" "$kc"
security import "$sign/dist.p12" -k "$kc" -P "$p12pw" -T /usr/bin/codesign -T /usr/bin/security -T /usr/bin/xcodebuild
for c in AppleWWDRCAG3 AppleWWDRCAG6; do [ -f "$RUNNER_TEMP/$c.cer" ] && security import "$RUNNER_TEMP/$c.cer" -k "$kc" >/dev/null 2>&1 || true; done
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$kcpw" "$kc" >/dev/null
security list-keychains -d user -s "$kc" $(security list-keychains -d user | tr -d '"')
echo "Dağıtım kimliği sayısı: $(security find-identity -v -p codesigning "$kc" | grep -c 'Apple Distribution' || true)"
puuid=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["profile_uuid"])' "$sign/info.json")
pname=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["profile_name"])' "$sign/info.json")
for d in "$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"; do
  mkdir -p "$d"; cp "$sign/profile.mobileprovision" "$d/$puuid.mobileprovision"
done

# Elle imza ayarı yalnız uygulama hedefine yazılır (Pods hedefleri imzasız kalır). Uygulama hedefinin yapı ayarları,
# expo prebuild'in ürettiği projede CODE_SIGN_ENTITLEMENTS satırını içeren tek bloktur (Debug + Release).
pbx="ios/$scheme.xcodeproj/project.pbxproj"
n=$(grep -c 'CODE_SIGN_ENTITLEMENTS = ' "$pbx" || true)
[ "$n" = 2 ] || { echo "::error::Uygulama hedefi ayarları beklenen yerde değil ($n blok)"; exit 1; }
TEAM="$APPLE_TEAM_ID" PNAME="$pname" perl -pi -e '
  s{^(\s*)CODE_SIGN_ENTITLEMENTS = (.*)$}{$1CODE_SIGN_ENTITLEMENTS = $2\n$1CODE_SIGN_STYLE = Manual;\n$1DEVELOPMENT_TEAM = $ENV{TEAM};\n$1CODE_SIGN_IDENTITY = "Apple Distribution";\n$1"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";\n$1PROVISIONING_PROFILE_SPECIFIER = "$ENV{PNAME}";}
' "$pbx"
grep -c 'PROVISIONING_PROFILE_SPECIFIER' "$pbx"

archive="$RUNNER_TEMP/ClinicApp.xcarchive"
xcodebuild -workspace "$ws" -scheme "$scheme" -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$archive" -quiet archive
[ -d "$archive" ] || { echo "::error::Arşiv oluşmadı"; exit 1; }
# Ana ekrandaki ad (Moyo Mercek 7): arşivdeki uygulamanın Info.plist'i ve varsa yerelleştirilmiş InfoPlist.strings
app=$(find "$archive/Products/Applications" -maxdepth 1 -name '*.app' | head -1)
dn=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleDisplayName' "$app/Info.plist" 2>/dev/null || true)
bn=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleName' "$app/Info.plist" 2>/dev/null || true)
want=$(jq -r '.expo.name' app.json)
echo "Ana ekran adı: CFBundleDisplayName=\"${dn:-yok}\", CFBundleName=\"${bn:-yok}\" ($(basename "$app"))"
find "$app" -name 'InfoPlist.strings' -print 2>/dev/null | sed 's/^/Yerelleştirilmiş ad dosyası: /'
[ "$dn" = "$want" ] || echo "::warning::Ana ekran adı \"$want\" değil: \"${dn:-yok}\""
# Ödeme anahtarı verildiyse JS paketinde olmalı; gizli RevenueCat anahtarı (sk_) asla pakette olmamalı (ParentApp'teki denetim)
jsb=$(find "$archive/Products/Applications" -name 'main.jsbundle' | head -1)
if [ -n "${EXPO_PUBLIC_REVENUECAT_IOS_KEY:-}" ]; then
  grep -aqF "$EXPO_PUBLIC_REVENUECAT_IOS_KEY" "$jsb" && echo "JS paketi: RevenueCat anahtarı var" || { echo "::error::RevenueCat anahtarı JS paketinde yok"; exit 1; }
fi
if grep -aqE '"sk_[A-Za-z0-9]{20,}"' "$jsb"; then echo "::error::JS paketinde gizli anahtar (sk_) var"; exit 1; fi
codesign -dvv "$(ls -d "$archive"/Products/Applications/*.app | head -1)" 2>&1 | grep -E "Authority|TeamIdentifier" || true

cat > "$RUNNER_TEMP/ExportOptions.plist" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>${APPLE_TEAM_ID}</string>
  <key>signingStyle</key><string>manual</string>
  <key>signingCertificate</key><string>Apple Distribution</string>
  <key>provisioningProfiles</key><dict><key>${BUNDLE_ID}</key><string>${pname}</string></dict>
  <key>uploadSymbols</key><false/>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PL
xcodebuild -exportArchive -archivePath "$archive" -exportOptionsPlist "$RUNNER_TEMP/ExportOptions.plist" \
  -exportPath "$RUNNER_TEMP/export" -authenticationKeyPath "$key" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID"
echo "TestFlight'a yüklendi. App Store Connect işledikten sonra (genelde 10-30 dk) TestFlight sekmesinde görünür."
