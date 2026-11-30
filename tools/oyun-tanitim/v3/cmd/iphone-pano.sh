# A (yeniden): iPhone pano çekimi, Güç çipi yok → v3/iphone/pano2
S=$(MODE=routine bash setup3.sh)
O=v3/iphone
T="dbg cam 1.9 16 4 1.2;dbg tp 19.8 -33.6 344;vt 1 10;at 30 dbg walk 18.2 -28.4;at 100 dbg gather;at 150 dbg tap Yaptım;rec $O/pano2 7 30;idb dump"
echo "$S;$T"
