#!/bin/bash
# queue.sh <iş> ...: biten işi atlar, yarım kalanı kenara alıp baştan çeker (kurulum 640×360)
cd "${OYUN_CAP:?OYUN_CAP: çalışma klasörü (cap2.js, setup3.sh, v3/j/mk.sh burada)}"
done_of() { case $1 in
  kare-a) [ -f v3/kare/kare-05b.png ] ;; kare-b) [ -f v3/kare/kare-06f.png ] ;; kare-c) [ -f v3/kare/kare-05b.png ] ;; kare-d) [ -f v3/kare/kare-06h.png ] ;; kare-e) [ -f v3/kare/kare-04e.png ] ;; ipk-a) [ -f v3/kare-ipad/ham/kare-05b.png ] ;; ipk-b) [ -f v3/kare-ipad/ham/kare-06h.png ] ;; ipk-c) [ -f v3/kare-ipad/ham/kare-01-liste-b.png ] ;; ipk-d) [ -f v3/kare-ipad/ham/kare-10-88.png ] ;; ipk-e) [ -f v3/kare-ipad/ham/kare-06h.png ] ;; ipk-f) [ -f v3/kare-ipad/ham/kare-10-88.png ] ;; kn) [ -f v3/kare-yeni/ham/kare-10-88.png ] ;;
  iphone-pano2) [ $(ls v3/iphone/pano2 2>/dev/null | wc -l) -ge 210 ] ;;
  ipad-*) n=${1#ipad-}; case $n in evim) N=150;; pano) N=210;; sahil) N=165;; tapinak) N=180;; magara) N=225;; kosu) N=105;; esac; [ $(ls v3/ipad/$n 2>/dev/null | wc -l) -ge $N ] ;;
esac; }
dir_of() { case $1 in iphone-pano2) echo v3/iphone/pano2;; ipad-*) echo v3/ipad/${1#ipad-};; *) echo;; esac; }
for j in "$@"; do
  if done_of $j; then echo "$(date +%T) atla $j" >> lanes.log; continue; fi
  d=$(dir_of $j); if [ -n "$d" ] && [ -d "$d" ]; then mkdir -p v2-probe/eski/yarim; mv "$d" "v2-probe/eski/yarim/$(basename $d)-$(date +%H%M%S)"; fi
  echo "$(date +%T) başla $j" >> lanes.log
  C=$(bash v3/j/mk.sh $j); echo "$C" > v3/j/$j.txt
  DSFJ=1; W=640 H=360 DSF=$DSFJ node cap2.js "$C" > v3/j/$j.log 2>&1
  echo "$(date +%T) bitti $j" >> lanes.log
done
