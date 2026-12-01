#!/bin/bash
# İş komut dizgesi: bash v3/j/mk.sh <iş>  → kurulum 640×360'ta, sonra hedef boyuta büyütülüp çekilir
cd "${OYUN_CAP:?OYUN_CAP: çalışma klasörü (cap2.js, setup3.sh, v3/j/mk.sh burada)}"
j=$1
case $j in
  kare-c) S=$(MODE=routine bash setup3.sh) ;;
  ipk-b|ipk-c|ipk-e) S=$(bash setup3.sh) ;;
  kare-*) S=$(bash setup3.sh) ;;
  *) S=$(MODE=routine bash setup3.sh) ;;
esac
K=v3/kare
D="dbg dismiss;dbg tap Harika!;vt 0.4 10;dbg dismiss;dbg tap Harika!"
case $j in
  ipad-*) R="resize 1600 1200;vt 0.6 10"; O=v3/ipad ;;
  iphone-*) R="resize 1920 886;vt 0.6 10"; O=v3/iphone ;;
  kare-*|kn) R="resize 2622 1206;vt 0.6 10" ;;
  ipk-*) R="resize 2752 2064;vt 0.6 10" ;;
esac
case $j in
  *-evim) T="dbg cam 1.35 0 4 0.4;dbg tp 0.5 -42 0;$R;vt 1 10;at 30 dbg walk 0.3 -38.4;rec $O/evim 5 30" ;;
  iphone-pano2) T="dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;$R;vt 1 10;at 30 dbg walk 18.2 -28.4;at 100 dbg gather;at 150 dbg tap Yaptım;rec $O/pano2 7 30" ;;
  *-pano) T="dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;$R;vt 1 10;at 30 dbg walk 18.2 -28.4;at 100 dbg gather;at 150 dbg tap Yaptım;rec $O/pano 7 30" ;;
  *-sahil) T="dbg cam 2.1 16 8 1.2;dbg tp 7 -53.8 95;$R;vt 1 10;at 30 dbg walk 17 -54.7;rec $O/sahil 5.5 30" ;;
  *-tapinak) T="dbg cam 1.9 16 4 1.2;dbg tp 31.5 21 326;$R;vt 1 10;at 30 dbg walk 28.1 26.2;at 84 dbg walk 28 37;rec $O/tapinak 6 30" ;;
  *-magara) T="dbg cam 1.9 16 4 1.2;dbg tp -52.5 6 309;$R;vt 1 10;at 30 dbg walk -56 9;at 92 dbg gather;rec $O/magara 7.5 30" ;;
  *-kosu) T="dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;$R;dbg run skip 186;lane1;rec $O/kosu 3.5 30;dbg run state" ;;
  kare-c) # 2 (Ailen bakıyor) · 3 onay · 4 odun · 5 Kıskaç; hepsi 2622×1206 (küçükte açılan pencerede yazı kesiliyor)
    L="wait 10"; U="wait 10"
    T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;$R;dbg region region_task_board;vt 1.5 10;vshot $K/kare-02-once;dbg tap Yaptım;vt 1.2 10;vshot $K/kare-02;vt 0.6 10;vshot $K/kare-02c"
    T="$T;dbg approve;vt 0.6 10;vshot $K/kare-03a;vt 0.6 10;$D;vt 0.4 10;vshot $K/kare-03;vt 1 10;$D;vt 0.4 10;vshot $K/kare-03c;dbg open Map;vt 3 3;$D;vt 4 3;$D"
    T="$T;dbg tp 24.76 -33.6 330;vt 6 3;$D;dbg gather;vt 0.6 10;dbg gather;vt 0.6 10;$U;dbg gather;vt 0.2 30;vshot $K/kare-04;vt 0.3 30;vshot $K/kare-04b;$L"
    T="$T;vt 3 3;$D;dbg tp -28.83 -28.2 190;vt 1 10;at 2 dbg walk -28.0 -28.4;vt 1 30;$U;vshot $K/kare-05-once;click 1002 784;vt 0.4 10;vshot $K/kare-05;vt 0.6 10;vshot $K/kare-05b" ;;
  kare-d) # 4 odun (Odun çipi) · 7 mağara · 6 koşu; "hold on": sanal saat komutlar arasında da durur (geçici yazılar kaybolmaz)
    T="$R;hold on;dbg cam 1.35 0 4 0.4;dbg tp 27.5 -38.4 330;vt 1 5;$D;at 2 dbg walk 24.76 -33.6;vt 3 5;vshot $K/kare-04-once;dbg gather;vt 0.7 5;dbg gather;vt 0.7 5;dbg gather;vt 0.1 10;vshot $K/kare-04c;vt 0.2 10;vshot $K/kare-04d;vt 0.3 10;vshot $K/kare-04e;vt 1 5"
    T="$T;dbg cam 1.9 16 4 1.2;dbg tp -55.5 9.2 300;vt 1.5 5;$D;vt 0.5 5;vshot $K/kare-07;dbg gather;vt 0.3 10;vshot $K/kare-07b;vt 0.8 5;vshot $K/kare-07c;vt 1 5;vshot $K/kare-07d;vt 1.5 5;vshot $K/kare-07e;vt 1.5 5;vshot $K/kare-07f;vt 3 5"
    T="$T;dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;dbg run skip 186;lane1;vt 0.2 30;vshot $K/kare-06a;vt 0.4 10;vshot $K/kare-06b;vt 0.4 10;vshot $K/kare-06c;vt 0.4 10;vshot $K/kare-06d;vt 0.4 10;vshot $K/kare-06e;vt 0.4 10;vshot $K/kare-06f;vt 0.4 10;vshot $K/kare-06g;vt 0.4 10;vshot $K/kare-06h;dbg run state;hold off" ;;
  kare-e) # 4 odun yeniden: kütüğe yürü, Kes ×3, her vuruştan sonra kare (Odun çipi için)
    T="$R;dbg cam 1.35 0 4 0.4;dbg tp 27.5 -38.4 330;vt 1 10;$D;at 3 dbg walk 24.76 -33.6;vt 3 10;vshot $K/kare-04-once;dbg gather;vt 0.3 10;vshot $K/kare-04a;vt 0.4 10;dbg gather;vt 0.3 10;vshot $K/kare-04b;vt 0.4 10;dbg gather;vt 0.1 10;vshot $K/kare-04c;vt 0.2 10;vshot $K/kare-04d;vt 0.3 10;vshot $K/kare-04e;dbg gather state" ;;
  ipk-a) # iPad kareleri 2752x2064 (1376x1032 @2x): 01 liste, onay + rutin, 02 Yaptım öncesi, 03 Ailen bakıyor, 05 Kıskaç
    K=v3/kare-ipad/ham
    T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;$R;dbg region region_task_board;vt 1.5 10;vshot $K/kare-01"
    T="$T;dbg approve;vt 1 5;$D;vt 0.6 5;$D;dbg routine;vt 1 5;dbg open Map;vt 2 5;$D;vt 1 5;$D;dbg region region_task_board;vt 1.5 10;vshot $K/kare-02;dbg tap Yaptım;vt 1.2 10;vshot $K/kare-03;vt 0.6 10;vshot $K/kare-03b"
    T="$T;dbg open Map;vt 3 3;$D;vt 3 3;$D;dbg tp -28.83 -28.2 190;vt 1 10;at 2 dbg walk -28.0 -28.4;vt 1 10;vshot $K/kare-05;vt 0.5 10;vshot $K/kare-05b;hold on;dbg cam 1.35 0 4 0.4;dbg tp 0.5 -42 0;vt 1 10;at 10 dbg walk 0.3 -38.4;vt 2.1 10;vshot v3/kare-ipad/ham/kare-07-64;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-07-70;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-07-73;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-07-76;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-07-82;dbg cam 2.1 16 8 1.2;dbg tp 7 -53.8 95;vt 1 10;at 10 dbg walk 17 -54.7;vt 1.1 10;vshot v3/kare-ipad/ham/kare-08-34;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-38;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-42;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-46;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-50;dbg cam 1.9 16 4 1.2;dbg tp 31.5 21 326;vt 1 10;at 10 dbg walk 28.1 26.2;at 28 dbg walk 28 37;vt 3.4 10;vshot v3/kare-ipad/ham/kare-09-102;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-09-108;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-09-111;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-09-114;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-09-120;dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;vt 1 10;at 10 dbg walk 18.2 -28.4;vt 2.3 10;vshot v3/kare-ipad/ham/kare-10-70;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-74;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-78;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-82;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-10-88;hold off" ;;
  ipk-b) # iPad kareleri: 04 odun (+2 Odun), 07 mağara Taşı koy, 06 koşu
    K=v3/kare-ipad/ham
    T="$R;hold on;dbg cam 1.35 0 4 0.4;dbg tp 27.5 -38.4 330;vt 1 5;$D;at 2 dbg walk 24.76 -33.6;vt 3 5;dbg gather;vt 0.7 5;dbg gather;vt 0.7 5;dbg gather;vt 0.1 10;vshot $K/kare-04;vt 0.2 10;vshot $K/kare-04b;vt 1 5"
    T="$T;dbg cam 1.9 16 4 1.2;dbg tp -55.5 9.2 300;vt 1.5 5;$D;vt 0.5 5;vshot $K/kare-07;hold off"
    T="$T;resize 640 480;vt 0.6 10;dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;resize 2752 2064;hold on;vt 0.3 10;dbg run skip 186;lane1;vt 0.2 30;vshot $K/kare-06a;vt 0.4 10;vshot $K/kare-06b;vt 0.4 10;vshot $K/kare-06c;vt 0.4 10;vshot $K/kare-06d;vt 0.4 10;vshot $K/kare-06e;vt 0.4 10;vshot $K/kare-06f;vt 0.4 10;vshot $K/kare-06g;vt 0.4 10;vshot $K/kare-06h;dbg run state;hold off" ;;
  ipk-c) # iPad 01: varsayılan liste, beş "Ailenden" kartı (onaydan önce)
    K=v3/kare-ipad/ham
    T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;$R;dbg region region_task_board;vt 1.5 10;vshot $K/kare-01-liste;vt 0.5 10;vshot $K/kare-01-liste-b" ;;
  ipk-d) # iPad 02 (Yaptım öncesi) · 03 Ailen bakıyor · 05 Kıskaç; tek oturum, sayaçlar aynı
    K=v3/kare-ipad/ham
    T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;$R;dbg region region_task_board;vt 1.5 10;vshot $K/kare-02r;dbg tap Yaptım;vt 1.2 10;vshot $K/kare-03;vt 0.6 10;vshot $K/kare-03b"
    T="$T;dbg open Map;vt 3 3;$D;vt 3 3;$D;dbg tp -28.83 -28.2 190;vt 1 10;at 2 dbg walk -28.0 -28.4;vt 1 10;vshot $K/kare-05;vt 0.5 10;vshot $K/kare-05b;hold on;dbg cam 1.35 0 4 0.4;dbg tp 0.5 -42 0;vt 1 10;at 10 dbg walk 0.3 -38.4;vt 2.1 10;vshot v3/kare-ipad/ham/kare-07-64;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-07-70;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-07-73;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-07-76;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-07-82;dbg cam 2.1 16 8 1.2;dbg tp 7 -53.8 95;vt 1 10;at 10 dbg walk 17 -54.7;vt 1.1 10;vshot v3/kare-ipad/ham/kare-08-34;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-38;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-42;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-46;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-50;dbg cam 1.9 16 4 1.2;dbg tp 31.5 21 326;vt 1 10;at 10 dbg walk 28.1 26.2;at 28 dbg walk 28 37;vt 3.4 10;vshot v3/kare-ipad/ham/kare-09-102;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-09-108;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-09-111;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-09-114;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-09-120;dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;vt 1 10;at 10 dbg walk 18.2 -28.4;vt 2.3 10;vshot v3/kare-ipad/ham/kare-10-70;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-74;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-78;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-82;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-10-88;hold off" ;;
  ipk-e) # iPad 01 varsayılan liste · 06 koşu
    K=v3/kare-ipad/ham
    T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;$R;dbg region region_task_board;vt 1.5 10;vshot $K/kare-01-liste;dbg open Map;vt 2 5;$D"
    T="$T;resize 640 480;vt 0.6 10;dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;resize 2752 2064;hold on;vt 0.3 10;dbg run skip 186;lane1;vt 0.2 30;vshot $K/kare-06a;vt 0.4 10;vshot $K/kare-06b;vt 0.4 10;vshot $K/kare-06c;vt 0.4 10;vshot $K/kare-06d;vt 0.4 10;vshot $K/kare-06e;vt 0.4 10;vshot $K/kare-06f;vt 0.4 10;vshot $K/kare-06g;vt 0.4 10;vshot $K/kare-06h;dbg run state;hold off" ;;
  ipk-f) # iPad yeni kareler 07 evim · 08 sahil · 09 tapınak · 10 pano yürüyüş (video karelerine denk)
    T="$R;hold on;dbg cam 1.35 0 4 0.4;dbg tp 0.5 -42 0;vt 1 10;at 10 dbg walk 0.3 -38.4;vt 2.1 10;vshot v3/kare-ipad/ham/kare-07-64;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-07-70;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-07-73;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-07-76;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-07-82;dbg cam 2.1 16 8 1.2;dbg tp 7 -53.8 95;vt 1 10;at 10 dbg walk 17 -54.7;vt 1.1 10;vshot v3/kare-ipad/ham/kare-08-34;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-38;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-42;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-46;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-08-50;dbg cam 1.9 16 4 1.2;dbg tp 31.5 21 326;vt 1 10;at 10 dbg walk 28.1 26.2;at 28 dbg walk 28 37;vt 3.4 10;vshot v3/kare-ipad/ham/kare-09-102;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-09-108;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-09-111;vt 0.0667 30;vshot v3/kare-ipad/ham/kare-09-114;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-09-120;dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;vt 1 10;at 10 dbg walk 18.2 -28.4;vt 2.3 10;vshot v3/kare-ipad/ham/kare-10-70;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-74;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-78;vt 0.1000 30;vshot v3/kare-ipad/ham/kare-10-82;vt 0.1667 30;vshot v3/kare-ipad/ham/kare-10-88;hold off" ;;
  kn) # iPhone 2622x1206 yeni kareler 07-10
    T="$R;hold on;dbg cam 1.35 0 4 0.4;dbg tp 0.5 -42 0;vt 1 10;at 10 dbg walk 0.3 -38.4;vt 2.1 10;vshot v3/kare-yeni/ham/kare-07-64;vt 0.1667 30;vshot v3/kare-yeni/ham/kare-07-70;vt 0.0667 30;vshot v3/kare-yeni/ham/kare-07-73;vt 0.0667 30;vshot v3/kare-yeni/ham/kare-07-76;vt 0.1667 30;vshot v3/kare-yeni/ham/kare-07-82;dbg cam 2.1 16 8 1.2;dbg tp 7 -53.8 95;vt 1 10;at 10 dbg walk 17 -54.7;vt 1.1 10;vshot v3/kare-yeni/ham/kare-08-34;vt 0.1000 30;vshot v3/kare-yeni/ham/kare-08-38;vt 0.1000 30;vshot v3/kare-yeni/ham/kare-08-42;vt 0.1000 30;vshot v3/kare-yeni/ham/kare-08-46;vt 0.1000 30;vshot v3/kare-yeni/ham/kare-08-50;dbg cam 1.9 16 4 1.2;dbg tp 31.5 21 326;vt 1 10;at 10 dbg walk 28.1 26.2;at 28 dbg walk 28 37;vt 3.4 10;vshot v3/kare-yeni/ham/kare-09-102;vt 0.1667 30;vshot v3/kare-yeni/ham/kare-09-108;vt 0.0667 30;vshot v3/kare-yeni/ham/kare-09-111;vt 0.0667 30;vshot v3/kare-yeni/ham/kare-09-114;vt 0.1667 30;vshot v3/kare-yeni/ham/kare-09-120;dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;vt 1 10;at 10 dbg walk 18.2 -28.4;vt 2.3 10;vshot v3/kare-yeni/ham/kare-10-70;vt 0.1000 30;vshot v3/kare-yeni/ham/kare-10-74;vt 0.1000 30;vshot v3/kare-yeni/ham/kare-10-78;vt 0.1000 30;vshot v3/kare-yeni/ham/kare-10-82;vt 0.1667 30;vshot v3/kare-yeni/ham/kare-10-88;hold off" ;;
  kare-a) # 1-3 pano · 4 odun · 5 Kıskaç (2622×1206 ölçüsünde koordinat)
    T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;$R;dbg region region_task_board;vt 1.5 10;vshot $K/kare-01;find yap;press yap;vt 0.1 30;vshot $K/kare-01b;release;vt 1.2 10;vshot $K/kare-02-ust"
    T="$T;drag 840 1040 840 280 700;vt 1.5 10;drag 840 1040 840 280 700;vt 1.5 10;vshot $K/kare-02"
    T="$T;dbg approve;vt 1.5 10;$D;drag 840 300 840 1120 500;drag 840 300 840 1120 500;vt 1.5 10;$D;vt 0.5 10;vshot $K/kare-03;dbg open Map;vt 3 3;$D;vt 4 3;$D"
    T="$T;dbg tp 24.76 -33.6 330;vt 6 3;$D;dbg gather;vt 0.6 10;dbg gather;vt 0.6 10;dbg gather;vt 0.2 30;vshot $K/kare-04;vt 0.3 30;vshot $K/kare-04b"
    T="$T;vt 3 3;$D;dbg tp -28.83 -28.2 190;vt 1 10;at 2 dbg walk -28.0 -28.4;vt 1 30;vshot $K/kare-05-once;click 1002 784;vt 0.4 10;vshot $K/kare-05;vt 0.6 10;vshot $K/kare-05b" ;;
  kare-b) # 7 mağara · 6 koşu
    T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;$R;dbg region region_task_board;vt 1.5 10;dbg tap Yaptım;vt 1.2 10;vshot $K/kare-02b-ust;drag 840 1040 840 280 700;vt 1.5 10;drag 840 1040 840 280 700;vt 1.5 10;vshot $K/kare-02;dbg open Map;vt 4 3;$D"
    T="$T;dbg cam 1.9 16 4 1.2;dbg tp -55.5 9.2 300;vt 1.5 10;$D;vt 0.5 10;vshot $K/kare-07;dbg gather;vt 1 10;vshot $K/kare-07b;vt 1 10;vshot $K/kare-07c;vt 1 10;vshot $K/kare-07d;vt 8 3"
    T="$T;dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;dbg run skip 194;lane1;vt 0.5 30;vshot $K/kare-06a;vt 0.2 30;vshot $K/kare-06b;vt 0.2 30;vshot $K/kare-06c;vt 0.3 30;vshot $K/kare-06d;vt 0.3 30;vshot $K/kare-06e;vt 0.3 30;vshot $K/kare-06f;dbg run state" ;;
esac
echo "$S;$T"
