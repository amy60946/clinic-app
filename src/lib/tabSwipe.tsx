// Üstte sekmeleri olan ekranlarda parmakla sağa / sola kaydırınca sekme değişir (kullanıcı isteği 3 Aralık 2026: "sekmedeki
// menüler arası hızlı geçiş"). Takvim'deki gün / hafta kaydırmasıyla aynı kural: yatay hareket belirginse devralır, dikey
// kaydırma bozulmaz. Yana kayan tablo ve şeritler (hScrollGuard taşıyanlar) üstünde başlayan dokunuş sekme değiştirmez.
// Web'de yalnız dokunmatik ekranda; fareyle sürükleme metin seçimi olarak kalır.
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Keyboard, PanResponder, Platform, TextInput, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { track } from './track';
import { tick } from './haptics';
import { useInModal } from '../components/KeyboardSpace';

const NATIVE = Platform.OS !== 'web';
const TOUCH = NATIVE || (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0);
const LOCK_MS = 8000;   // bitiş olayı kaçarsa kilit kendiliğinden düşer

let lockedAt = 0;
// Yana kayan alanlara yayılır: `<ScrollView horizontal {...hScrollGuard}>`. Dokunuş bu alanda başladıysa sekme kaydırması devralmaz.
export const hScrollGuard = {
  onTouchStart: () => { lockedAt = Date.now(); },
  onTouchEnd: () => { lockedAt = 0; },
  onTouchCancel: () => { lockedAt = 0; },
};
/** Aynı kaydırma alanında içerik değişince (bölüm, konu) yenisi baştan görünür: önceki içeriğin kaydığı yer yenisinde anlamsızdır
 *  (raporun sonundan Rutin'e geçince sayfa en alttan açılıyor, "Aileye öner" görünmüyordu). */
export function useTopOnChange(ref: React.RefObject<{ scrollTo: (o: { y: number; animated: boolean }) => void } | null>, value: string) {
  const last = useRef(value);
  useLayoutEffect(() => {
    if (last.current === value) return;
    last.current = value;
    ref.current?.scrollTo({ y: 0, animated: false });
  }, [ref, value]);
}

const locked = () => lockedAt > 0 && Date.now() - lockedAt < LOCK_MS;

// Yazı yazılırken sekme değişmez: imleci sürüklemek sekme kaydırması sayılmasın. Telefonda klavyeye bakılır: React Native, odaktayken
// kapanan alanı (girişteki şifre kutusu) odakta sanmayı sürdürüyor, kaydırma girişten sonra hiç çalışmıyordu.
const typing = () => (NATIVE ? Keyboard.isVisible() : !!TextInput.State.currentlyFocusedInput?.());

// Web: dokunulan öğenin üstünde yana kayan bir kap var mı (işaretlenmemiş tablolar için de çalışsın)
function inHScroller(e: GestureResponderEvent): boolean {
  if (NATIVE || typeof window === 'undefined') return false;
  let el = e.target as unknown as HTMLElement | null;
  for (let i = 0; el && i < 12; i += 1, el = el.parentElement) {
    if (!el.scrollWidth || el.scrollWidth <= el.clientWidth + 4) continue;
    const ox = window.getComputedStyle(el).overflowX;
    if (ox === 'auto' || ox === 'scroll') return true;
  }
  return false;
}

// Sekme sırası `ids`; sola kaydırmak sonraki, sağa kaydırmak önceki sekme. Uçta (ilk sekmede sağa, son sekmede sola) devralmaz.
export function useTabSwipe<T extends string>(ids: readonly T[], value: T, onChange: (to: T) => void, enabled = true, name = '') {
  const live = useRef({ ids, value, onChange, enabled, name });
  live.current = { ids, value, onChange, enabled, name };
  const inModal = useInModal();
  return useMemo(() => {
    const target = (dx: number): T | undefined => {
      const s = live.current;
      return s.ids[s.ids.indexOf(s.value) + (dx < 0 ? 1 : -1)];
    };
    let on = false;   // hareket yana kaydırma sayıldı mı
    const sideways = (e: GestureResponderEvent, g: { dx: number; dy: number }) => {
      if (!live.current.enabled || !TOUCH || locked()) return false;
      if (typing()) return false;
      if (!(Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.8)) return false;
      if (target(g.dx) === undefined) return false;
      return !inHScroller(e);
    };
    return PanResponder.create({
      // Pencere içinde dokunuş baştan istenir (KeyboardSpace `useInModal`); yana kaydırma sayılana kadar kaydırma alanına bırakılır.
      onStartShouldSetPanResponder: () => { on = false; return inModal && NATIVE && live.current.enabled && !typing(); },
      onMoveShouldSetPanResponder: (e, g) => { on = sideways(e, g); return on; },
      onPanResponderMove: (e, g) => { if (!on) on = sideways(e, g); },
      onPanResponderTerminationRequest: () => !on,
      onPanResponderTerminate: () => { on = false; },
      onPanResponderRelease: (_, g) => {
        if (!on) return;
        on = false;
        if (!(Math.abs(g.dx) > 48 || Math.abs(g.vx) > 0.5)) return;
        const to = target(g.dx);
        if (to === undefined) return;
        if (live.current.name) track('tabs.swipe', { screen: live.current.name, to });
        tick();
        live.current.onChange(to);
      },
    }).panHandlers;
  }, [inModal]);
}

// Sekme içeriğini saran görünüm: kaydırmayı dinler, sekme değişince içerik geldiği yönden kısa bir kaymayla girer
// (hareket azaltma açıksa kayma yok). `minHeight`: kısa içerikte de kaydırılacak alan kalsın.
export function SwipeTabs<T extends string>({ ids, value, onChange, enabled = true, name, style, children }: {
  ids: readonly T[]; value: T; onChange: (to: T) => void; enabled?: boolean; name?: string; style?: StyleProp<ViewStyle>; children: React.ReactNode;
}) {
  const handlers = useTabSwipe(ids, value, onChange, enabled, name);
  const x = useRef(new Animated.Value(0)).current;
  const prev = useRef(value);
  const calm = useRef(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { calm.current = !!v; }).catch(() => {}); }, []);
  useEffect(() => {
    if (prev.current === value) return;
    const dir = ids.indexOf(value) > ids.indexOf(prev.current) ? 1 : -1;
    prev.current = value;
    if (calm.current || !ids.includes(value)) return;
    x.setValue(dir * 26);
    Animated.timing(x, { toValue: 0, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [value, ids, x]);
  const opacity = x.interpolate({ inputRange: [-26, 0, 26], outputRange: [0.35, 1, 0.35] });
  return (
    <Animated.View {...handlers} style={[style, { opacity, transform: [{ translateX: x }] }]}>
      {children}
    </Animated.View>
  );
}
