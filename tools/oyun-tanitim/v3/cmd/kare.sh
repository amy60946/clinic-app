# C: App Store durağanları (1311×603, DSF 2 → 2622×1206), dokunma halkası yok
S=$(bash setup3.sh)
K=v3/kare
# 1-3 pano: liste → Yaptım'a basılı an → aile onayı sonrası
T="dbg cam 1.35 0 4 0.4;dbg tp 18.2 -28.4 344;vt 1 5;dbg region region_task_board;vt 1.5 10;shot $K/kare-01;find yap;press yap;vt 0.1 30;shot $K/kare-02;release;vt 0.8 10;shot $K/kare-02b"
T="$T;dbg approve;vt 1.5 10;shot $K/kare-03;dbg open Map;vt 6 3"
# 4 odun: Kes ×3, "+2 Odun"
T="$T;dbg tp 24.76 -33.6 330;vt 6 3;dbg gather;vt 0.6 10;dbg gather;vt 0.6 10;dbg gather;vt 0.25 30;shot $K/kare-04;vt 0.25 30;shot $K/kare-04b"
# 5 Kıskaç selamı (ekran oranına göre Kıskaç ≈ 501,392)
T="$T;vt 3 3;dbg tp -28.83 -28.2 190;vt 1 10;at 2 dbg walk -28.0 -28.4;vt 1 30;click 501 392;vt 0.5 10;shot $K/kare-05;vt 0.6 10;shot $K/kare-05b"
# 7 mağara: sisli mağara + Taşı koy, sonra 6. taş ve sis kalkışı
T="$T;vt 5 3;dbg cam 1.9 16 4 1.2;dbg tp -55.5 9.2 300;vt 1.5 10;shot $K/kare-07;dbg gather;vt 1.2 10;shot $K/kare-07b;vt 1 10;shot $K/kare-07c;vt 8 3"
# 6 Gezegen Koşusu: nefes bölümünde orta şeritte kristal topla
T="$T;dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;dbg run skip 194;lane1;vt 0.9 30;shot $K/kare-06a;vt 0.15 30;shot $K/kare-06b;vt 0.15 30;shot $K/kare-06c;vt 0.3 30;shot $K/kare-06d;vt 0.3 30;shot $K/kare-06e;vt 0.3 30;shot $K/kare-06f;dbg run state"
echo "$S;$T"
