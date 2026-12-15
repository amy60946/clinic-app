#!/usr/bin/env bash
# Geçici çekim işi: her adım kendi başına; biri düşerse ötekiler sürer. Çıktı günlüğü out/log.txt.
set -u
K="$(cd "$(dirname "$0")" && pwd)"; KOK="$(cd "$K/../.." && pwd)"; cd "$KOK"
export SHOT_URL="file://$K/clinic.html"
O="$K/out"; mkdir -p "$O"
adim() { echo; echo "=== $1"; shift; "$@"; echo "--- çıkış kodu $?"; }

# Poppins (mağaza kareleri)
( mkdir -p /tmp/poppins && cd /tmp/poppins && npm pack @fontsource/poppins@5.2.5 >/dev/null 2>&1 && tar xzf fontsource-poppins-5.2.5.tgz && ls package/files | grep -c woff2 )
export STORE_FONTS=/tmp/poppins/package/files

adim "mercek-onizleme (site/assets)" node tools/mercek-onizleme/cek.js
adim "cati cek mercek" node tools/cati-sayfa/cek/mercek.js
adim "cati cek mercek -m" env CEK_H=700 CEK_EK=-m node tools/cati-sayfa/cek/mercek.js mercek-rutin-tel

S="$O/magaza"; mkdir -p "$S"
adim "mağaza telefon" env A03='1 rutin · 12 adım' D03=749 R03=4 node tools/store-shots/mercek-v2/run.js phone "$S/iphone"
adim "mağaza ipad" node tools/store-shots/mercek-v2/run.js ipad "$S/ipad"
adim "mağaza render" env SHOTS_DIR="$S" OUT_DIR="$S/render" node tools/store-shots/mercek-v2/render.js iphone iphone69 ipad
adim "mağaza dilim" env OUT_DIR="$S/render" SLICE_DIR="$S/kare" SLICE_FMT=png python3 tools/store-shots/mercek-v2/slice.py
rm -f "$S"/render/*.html
ls -la "$S" "$S/kare" 2>/dev/null
git status --short | head -60
