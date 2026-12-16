#!/usr/bin/env bash
# Geçici çekim işi. Hangi bölümlerin çalışacağı istek.txt'nin ilk satırında (boşlukla ayrılmış): mercek-site cati-mercek mercek-magaza
# mercek-kayit mercek-kayit-d cati-moyo moyo-kayit moyo-magaza. Her adım kendi başına; biri düşerse ötekiler sürer.
set -u
K="$(cd "$(dirname "$0")" && pwd)"; KOK="$(cd "$K/../.." && pwd)"; cd "$KOK"
O="$K/out"; mkdir -p "$O"
BOLUM=" $(head -1 "$K/istek.txt") "
var() { case "$BOLUM" in *" $1 "*) return 0;; *) return 1;; esac; }
SURE=2400
adim() { echo; echo "=== $1 ($(date -u +%H:%M:%S))"; shift; timeout $SURE "$@"; echo "--- çıkış kodu $? ($(date -u +%H:%M:%S))"; }
echo "SHOT_URL=$SHOT_URL PARENT_APP=${PARENT_APP:-} bölümler:$BOLUM"

( mkdir -p /tmp/poppins && cd /tmp/poppins && npm pack @fontsource/poppins@5.2.5 >/dev/null 2>&1 && tar xzf fontsource-poppins-5.2.5.tgz && ls package/files | grep -c woff2 )
export STORE_FONTS=/tmp/poppins/package/files

if var kesif; then adim "keşif" node tools/gecici-cekim/kesif.js; fi
if var kesif2; then adim "keşif 2" node tools/gecici-cekim/kesif2.js; fi
if var kesif3; then adim "keşif 3" node tools/gecici-cekim/kesif3.js; fi
if var kesif4; then adim "keşif 4" node tools/gecici-cekim/kesif4.js; fi
if var mercek-site; then adim "mercek-onizleme (site/assets)" node tools/mercek-onizleme/cek.js; fi
if var cati-mercek; then
  adim "cati cek mercek" node tools/cati-sayfa/cek/mercek.js
  adim "cati cek mercek -m" env CEK_H=700 CEK_EK=-m node tools/cati-sayfa/cek/mercek.js mercek-rutin-tel
fi
if var mercek-magaza; then
  S="$O/mercek-magaza"; mkdir -p "$S/render"
  adim "mağaza telefon" env A03='2 rutin · 13 adım' D03=749 R03=40 node tools/store-shots/mercek-v2/run.js phone "$S/iphone"
  adim "mağaza ipad" node tools/store-shots/mercek-v2/run.js ipad "$S/ipad"
  adim "mağaza render" env SHOTS_DIR="$S" OUT_DIR="$S/render" node tools/store-shots/mercek-v2/render.js iphone iphone69 ipad
  adim "mağaza dilim" env OUT_DIR="$S/render" SLICE_DIR="$S/kare" SLICE_FMT=png python3 tools/store-shots/mercek-v2/slice.py
  rm -f "$S"/render/*.html "$S"/render/pano-*.png
fi
if var mercek-kayit; then
  SURE=5400
  mkdir -p "$O/kayit"
  for sahne in ${SAHNELER:-akis rutin}; do
    adim "kayıt masaüstü $sahne" env MOTION_IMLEC=sonra MOTION_TRIES=1 MOTION_WEBM=0 node tools/landing-motion/record.js $sahne
    cp tools/landing-motion/out/$sahne.mp4 tools/landing-motion/out/$sahne.webp "$O/kayit/" 2>/dev/null; cp tools/landing-motion/out/manifest.json "$O/kayit/manifest-$sahne.json" 2>/dev/null
  done
fi
if var mercek-kayit-d; then
  SURE=5400
  mkdir -p "$O/kayit-d"
  for sahne in ${SAHNELER:-akis rutin}; do
    adim "kayıt dikey $sahne" env MOTION_DEVICE=dikey MOTION_FORMAT=jpeg MOTION_IMLEC=sonra MOTION_TRIES=1 MOTION_WEBM=0 node tools/landing-motion/record.js $sahne
    cp tools/landing-motion/out/$sahne-d.mp4 tools/landing-motion/out/$sahne-d.webp "$O/kayit-d/" 2>/dev/null; cp tools/landing-motion/out/manifest.json "$O/kayit-d/manifest-$sahne.json" 2>/dev/null
  done
fi
SURE=2400
if var cati-moyo; then
  adim "cati cek moyo" node tools/cati-sayfa/cek/moyo.js
  adim "cati cek moyo -m" env CEK_H=700 CEK_EK=-m CEK_GEN=820 node tools/cati-sayfa/cek/moyo.js moyo-ekle moyo-onay moyo-gelisim moyo-uzman-oneri
  adim "kirp" python3 tools/cati-sayfa/cek/kirp.py
  ( cd tools/cati-sayfa && adim "e-odul" python3 e-odul.py )
fi
if var moyo-kayit; then
  adim "moyo kayıt" node tools/landing-motion/ebeveyn.js
  mkdir -p "$O/kayit"; cp tools/landing-motion/out/aile* "$O/kayit/" 2>/dev/null
fi
if var moyo-magaza; then
  # yalnız bu çekim kopyasında: iPhone başlığı 24 → ${MOYO_H:-23.2} px (Chromium sürümüyle uzun başlık satırı taşıyordu; depoya yazılmaz)
  sed -i "s/pad: '52px 24px 0', gap: 10, h: 24,/pad: '52px 24px 0', gap: 10, h: ${MOYO_H:-23.2},/" "$PARENT_APP/store/dongu/render.js"; grep -c "h: ${MOYO_H:-23.2}," "$PARENT_APP/store/dongu/render.js"
  adim "moyo mağaza" bash "$PARENT_APP/store/dongu/build.sh"
  mkdir -p "$O/moyo-magaza"; ls -la "$PARENT_APP/store/out/dongu" 2>/dev/null
  for f in "$PARENT_APP"/store/out/dongu/*.png; do [ -f "$f" ] && python3 -c "import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');im.thumbnail((4200,1400));im.save(sys.argv[2],quality=80)" "$f" "$O/moyo-magaza/$(basename "$f" .png).jpg"; done
  cp -r "$PARENT_APP"/store/out/dongu/iphone "$PARENT_APP"/store/out/dongu/iphone69 "$PARENT_APP"/store/out/dongu/ipad "$O/moyo-magaza/" 2>/dev/null
fi
echo; echo "=== değişen dosyalar"; git status --short | head -80
