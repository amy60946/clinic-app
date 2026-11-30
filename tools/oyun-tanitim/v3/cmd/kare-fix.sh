# C (son): 01 liste · 02 Yaptım'dan sonra "Ailen bakıyor" (liste aşağı kaydırılmış) · 03 aile onayı sonrası · 04 odun · 05 Kıskaç · 07 mağara · 06 koşu
# Onaydan sonra çıkan seviye kutlaması (Seviye 2!) her durağandan önce kapatılır (dismiss + Harika!)
S=$(bash setup3.sh)
K=v3/kare
D="dbg dismiss;dbg tap Harika!;vt 0.4 10;dbg dismiss;dbg tap Harika!"
T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;dbg region region_task_board;vt 1.5 10;vshot $K/kare-01;find yap;press yap;vt 0.1 30;vshot $K/kare-01b;release;vt 1.2 10;vshot $K/kare-02-ust"
T="$T;drag 420 520 420 140 700;vt 1.5 10;drag 420 520 420 140 700;vt 1.5 10;vshot $K/kare-02"
T="$T;dbg approve;vt 1.5 10;$D;drag 420 150 420 560 500;drag 420 150 420 560 500;vt 1.5 10;$D;vt 0.5 10;vshot $K/kare-03;dbg open Map;vt 3 3;$D;vt 4 3;$D"
T="$T;dbg tp 24.76 -33.6 330;vt 6 3;$D;dbg gather;vt 0.6 10;dbg gather;vt 0.6 10;dbg gather;vt 0.2 30;vshot $K/kare-04;vt 0.3 30;vshot $K/kare-04b"
T="$T;vt 3 3;$D;dbg tp -28.83 -28.2 190;vt 1 10;at 2 dbg walk -28.0 -28.4;vt 1 30;vshot $K/kare-05-once;click 501 392;vt 0.4 10;vshot $K/kare-05;vt 0.6 10;vshot $K/kare-05b"
T="$T;vt 5 3;$D;dbg cam 1.9 16 4 1.2;dbg tp -55.5 9.2 300;vt 1.5 10;$D;vt 0.5 10;vshot $K/kare-07;dbg gather;vt 1 10;vshot $K/kare-07b;vt 1 10;vshot $K/kare-07c;vt 1 10;vshot $K/kare-07d;vt 8 3"
T="$T;dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;dbg run skip 194;lane1;vt 0.5 30;vshot $K/kare-06a;vt 0.2 30;vshot $K/kare-06b;vt 0.2 30;vshot $K/kare-06c;vt 0.3 30;vshot $K/kare-06d;vt 0.3 30;vshot $K/kare-06e;vt 0.3 30;vshot $K/kare-06f;dbg run state"
echo "$S;$T"
