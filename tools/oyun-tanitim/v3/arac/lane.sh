#!/bin/bash
# lane.sh <beklenecek pid> <iş1> <iş2> ...; iş = "komutdosyası:log:W:H:DSF"
cd "${OYUN_CAP:?OYUN_CAP: çalışma klasörü (cap2.js, setup3.sh, v3/j/mk.sh burada)}"
while kill -0 "$1" 2>/dev/null; do sleep 10; done
shift
for j in "$@"; do IFS=: read -r f l w h d <<< "$j"; echo "$(date +%T) başla $f" >> lanes.log; ./run.sh "$f" "$l" "$w" "$h" "$d"; echo "$(date +%T) bitti $f" >> lanes.log; done
