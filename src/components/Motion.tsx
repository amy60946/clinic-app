import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { MOTION, NATIVE, useReduceMotionState } from '../lib/motion';

// Yeni beliren küçük işaret yayla yerine oturur (ör. "Kaydedildi" ✓). Moyo Ebeveyn'deki PopIn ile aynı.
export function PopIn({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotionState();
  const v = useRef(new Animated.Value(reduce === false ? 0 : 1)).current;
  const started = useRef(false);
  useEffect(() => {
    if (reduce === null || started.current) return;
    started.current = true;
    if (reduce) { v.setValue(1); return; }
    v.setValue(0);
    Animated.spring(v, { toValue: 1, friction: 6, tension: 160, useNativeDriver: NATIVE }).start();
  }, [reduce, v]);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// Bir kez çizilen grafikler (metin karşılığıyla); aynı grafik yeniden açılınca hazır gelir. Yalnız bellekte.
const drawn = new Set<string>();
const POLL = 150, GIVE_UP = 60_000;

// Çizgi soldan sağa bir kez çizilir: `still` (eksen, yazı) hep görünür, `moving` (veri) açılır; bitince `full` gösterilir.
// Ekranın altında kalan grafik görünene kadar bekler. id değişirse (başka dönem) yeniden çizilir: çağıran key={id} verir.
export function DrawOnce({ id, width, height, full, still, moving }: {
  id: string; width: number; height: number; full: () => React.ReactNode; still: () => React.ReactNode; moving: () => React.ReactNode;
}) {
  const reduce = useReduceMotionState();
  const [done, setDone] = useState(() => reduce === true || drawn.has(id));
  const v = useRef(new Animated.Value(0)).current;
  const box = useRef<View>(null);
  const win = useWindowDimensions().height;
  const winRef = useRef(win); winRef.current = win;
  useEffect(() => {
    if (done || reduce === null) return;
    const finish = () => { drawn.add(id); setDone(true); };
    if (reduce) { finish(); return; }
    let live = true, running = false;
    const begun = Date.now();
    const look = () => {
      if (Date.now() - begun > GIVE_UP) { clearInterval(timer); if (live) finish(); return; }
      box.current?.measureInWindow((_x, y, _w, h) => {
        if (!live || running || !h || y + h * 0.5 > winRef.current || y + h < 0) return;
        running = true; clearInterval(timer);
        Animated.timing(v, { toValue: 1, duration: MOTION.draw, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVE })
          .start(({ finished }) => { if (live && finished) finish(); });
      });
    };
    const timer = setInterval(look, POLL);
    look();
    return () => { live = false; clearInterval(timer); v.stopAnimation(); };
  }, [done, reduce, id, v]);
  if (done) return <>{full()}</>;
  // Kırpma kutusu ile içindeki çizim ters yönde kayar: çizim yerinde durur, görünen kısım büyür
  const clip = v.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
  const hold = v.interpolate({ inputRange: [0, 1], outputRange: [width, 0] });
  return (
    <View ref={box} collapsable={false} style={{ width, height }}>
      {still()}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
        <Animated.View style={{ width, height, overflow: 'hidden', transform: [{ translateX: clip }] }}>
          <Animated.View style={{ width, height, transform: [{ translateX: hold }] }}>{moving()}</Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}
