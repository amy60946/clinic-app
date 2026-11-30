# A/B: uygulama önizleme çekimleri (OUT=v3/iphone ya da v3/ipad; PART=1: evim, pano, sahil · PART=2: tapinak, magara, kosu), her birinde ~1 sn giriş
S=$(MODE=routine bash setup3.sh)
O=$OUT
if [ "$PART" = 1 ]; then
T="dbg cam 1.35 0 4 0.4;dbg tp 0.5 -42 0;vt 1 10;at 30 dbg walk 0.3 -38.4;rec $O/evim 5 30"
T="$T;dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;vt 1 10;at 30 dbg walk 18.2 -28.4;at 100 dbg gather;at 150 dbg tap Yaptım;rec $O/pano 7 30;dbg open Map;vt 6 3"
T="$T;dbg cam 2.1 16 8 1.2;dbg tp 7 -53.8 95;vt 1 10;at 30 dbg walk 17 -54.7;rec $O/sahil 5.5 30"
else
T="dbg cam 1.9 16 4 1.2;dbg tp 31.5 21 326;vt 1 10;at 30 dbg walk 28.1 26.2;at 84 dbg walk 28 37;rec $O/tapinak 6 30"
T="$T;dbg tp -52.5 6 309;vt 1 10;at 30 dbg walk -56 9;at 92 dbg gather;rec $O/magara 7.5 30;vt 8 3"
T="$T;dbg cam 1.35 0 4 0.4;dbg minigame runner;vt 1 10;dbg run start;dbg run auto 1;vt 7 5;dbg run skip 186;lane1;rec $O/kosu 3.5 30;dbg run state"
fi
echo "$S;$T"
