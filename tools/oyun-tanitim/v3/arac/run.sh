#!/bin/bash
# run.sh <komut dosyası> <log> [W H DSF]: kendi http sunucusunu açar, çekimi yapar, sunucuyu kapatır
cd "${OYUN_CAP:?OYUN_CAP: çalışma klasörü (cap2.js, setup3.sh, v3/j/mk.sh burada)}"
SRV=""
if ! curl -s -o /dev/null http://localhost:8765/index.html; then
  (cd ../oyun-site && exec python3 -m http.server 8765 >> ../oyun-cap/http.log 2>&1) & SRV=$!
  sleep 2
fi
C=$(bash "$1"); echo "$C" > "${1%.sh}.txt"
W=${3:-1280} H=${4:-720} DSF=${5:-1} node cap2.js "$C" > "$2" 2>&1
[ -n "$SRV" ] && kill $SRV
echo bitti
