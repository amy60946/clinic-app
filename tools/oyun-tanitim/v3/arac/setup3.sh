# v3 kurulum: SİSLİ ada (showall yok), giriş, rehber bitti, Sv15, hikâyeler ve ipuçları kapalı, hoş geldin incisi, kulübe yapıldı,
# pano bir kez açılıp kapandı; Güneş Taşı: koy (1) ve iskele (4) onarıldı, mağaraya 5 taş kondu (6. taş çekimde)
# MODE=routine: görevler onaylı + 3 adımlı rutin (pano çekimi için tek etkin "Yaptım")
S="dbg login B2B2B2;wait 4000;dbg pick pet_13;wait 6000;idbfix;dbg login B2B2B2;wait 4000;dbg guide zzz;dbg xp 20000;wait 2000;dbg dismiss;dbg pick pet_13;wait 5000;dbg tap Başlayalım!;wait 1500;clean 40;dbg guide state"
S="$S;wait 2000;hintsoff 6;clean 10;dbg open Album;wait 3000;dbg tap Nasıl oynanır;wait 2500;dbg tap Kapat;wait 2500;dbg open Map;wait 3000;clean 10"
S="$S;dbg guide welcome;dbg gather give;dbg tp 14 -16.5 0;wait 1500;dbg gather site;wait 6000;clean 10"
S="$S;dbg region region_task_board;wait 3000;dbg open Map;wait 3000;clean 20"
if [ "$MODE" = routine ]; then S="$S;dbg approve;wait 4000;clean 10;dbg routine;wait 3000;clean 5"; fi
S="$S;dbg stones 12;vt 2 3;clean 5"
S="$S;dbg tp 56 -34 120;vt 1 3;dbg gather;vt 7 3;clean 10"
S="$S;dbg tp 39 -56.5 180;vt 1 3;dbg gather;vt 0.7 3;dbg gather;vt 0.7 3;dbg gather;vt 0.7 3;dbg gather;vt 7 3;clean 10"
S="$S;dbg tp -55 9.5 300;vt 1 3;dbg gather;vt 0.7 3;dbg gather;vt 0.7 3;dbg gather;vt 0.7 3;dbg gather;vt 0.7 3;dbg gather;vt 2 3;clean 5"
S="$S;dbg tp 25.5 -32.5 0;vt 1.5 3;dbg tp 25.5 -27.5 0;vt 1.5 3;dbg tp 28.5 -34 0;vt 1.5 3;dbg tp 20 -37 0;vt 1.5 3;dbg tp 0 -45 0;vt 8 3"
echo "$S"
