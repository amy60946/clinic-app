import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

// Küçük hareketler (22 Aralık 2026; Moyo Ebeveyn'in src/lib/motion.ts'iyle aynı kural): yerleşik Animated, yalnız opacity /
// transform; yeni yerel paket yok. "Hareketi azalt" açıksa hareket yok. Kutlama ve sürekli dönen hareket yok.
// Ayar ilk okunana kadar null (bu sırada hareket başlatılmaz). Tek abonelik paylaşılır: web'de aynı anda birden çok
// AccessibilityInfo dinleyicisi birbirinin kaydını ezebiliyor.
let known: boolean | null = null;
let started = false;
const listeners = new Set<(v: boolean) => void>();
const put = (v: boolean) => { known = v; listeners.forEach((f) => f(v)); };
function start() {
  if (started) return;
  started = true;
  AccessibilityInfo.isReduceMotionEnabled().then((v) => put(!!v)).catch(() => put(known ?? false));
  AccessibilityInfo.addEventListener('reduceMotionChanged', (v: boolean) => put(!!v));
}
export function useReduceMotionState(): boolean | null {
  const [on, setOn] = useState<boolean | null>(known);
  useEffect(() => {
    listeners.add(setOn);
    start();
    if (known !== null) setOn(known);
    return () => { listeners.delete(setOn); };
  }, []);
  return on;
}

export const NATIVE = Platform.OS !== 'web';
export const MOTION = {
  draw: 700,     // rapor çizgisinin soldan sağa çizilmesi
  settle: 180,   // takvimde yeni aralığın yerine oturması
};
