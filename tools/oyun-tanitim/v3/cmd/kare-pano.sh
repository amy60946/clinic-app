# C (yeniden): pano durağanları 1–3, "Dişlerini fırçala" becerisi boş (Güç çipi yok)
S=$(bash setup3.sh)
K=v3/kare
T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;dbg region region_task_board;vt 1.5 10;shot $K/kare-01;find yap;press yap;vt 0.1 30;shot $K/kare-02;release;vt 0.8 10;shot $K/kare-02b"
T="$T;dbg approve;vt 1.5 10;shot $K/kare-03;idb dump"
echo "$S;$T"
