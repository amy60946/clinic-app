# iPad durağanları yeniden (v2 ipad2 ile aynı durum ve çerçeve; "Dişlerini fırçala" görevinin becerisi boş → "Güç" çipi yok)
S="dbg showall 1;dbg login B2B2B2;wait 4000;dbg guide zzz;dbg xp 20000;wait 2000;dbg dismiss;dbg pick pet_13;wait 5000;idbfix;dbg showall 1;dbg login B2B2B2;wait 5000;dbg tap Başlayalım!;wait 2000;clean 40"
S="$S;wait 2000;hintsoff 6;clean 10;dbg guide welcome;dbg region region_task_board;wait 3000;dbg open Map;wait 3000;clean 20"
S="$S;dbg routine;vt 10 3;clean 5"
T="dbg region region_task_board;vt 1.5 10;shot v3/ipad-still/ipad-liste;tap 558 252;vt 1.2 10"
T="$T;drag 340 640 340 140 700;vt 1.5 10;drag 340 640 340 140 700;vt 1.5 10;shot v3/ipad-still/ipad-onay;idb dump"
echo "$S;$T"
