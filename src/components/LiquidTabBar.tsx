import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Keyboard, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { tick } from '../lib/haptics';
import { TAB_BAR_BOTTOM, TAB_BAR_HEIGHT, useTabBarShrunk, type TabId } from '../lib/tabBar';
import { colors } from '../theme';

// Alt ana menü: ortada yüzen hap. Ekran aşağı kaydırılırken bütün olarak biraz küçülür (0,84), yukarı kaydırınca, en üstte
// ya da kaydırma durunca geri büyür; dokununca hafifçe şişer, seçili sekmenin arkasındaki tek kapsül yeni sekmeye kayar.
// Hareket azaltma açıksa ölçek ve kayma yok, durumlar anında değişir. Ek paket yok: yalnız RN `Animated` (dönüşümler).
export type BarItem<T extends string = string> = { id: T; label: string; icon: keyof typeof Ionicons.glyphMap; iconOn: keyof typeof Ionicons.glyphMap; dot?: boolean };
const TABS: BarItem<TabId>[] = [
  { id: 'clients', label: 'Danışanlar', icon: 'people-outline', iconOn: 'people' },
  { id: 'calendar', label: 'Takvim', icon: 'calendar-outline', iconOn: 'calendar' },
  { id: 'library', label: 'Kütüphane', icon: 'library-outline', iconOn: 'library' },
  { id: 'settings', label: 'Hesap', icon: 'person-circle-outline', iconOn: 'person-circle' },
];
const SHRUNK = 0.84;
const PRESSED = 1.045;
const RIM = 1;
const INSET = 4;                         // kapsül hapın dış kenarından 5 puan içeride (1 puan çerçeve + 4)
const NATIVE = Platform.OS !== 'web';    // web'de yerel sürücü yok; aynı animasyon JS ile oynar
// Renk (30112026 listesi, Moyo Mercek: 4): açık cam. Beyaz %86 dolgu, lacivert %8 ince kenar ve gölge; seçili sekmede lacivert simge
// ve yazı, arkasında lacivert %8 kapsül. Önceki koyu grafit (20 Kasım 2026, Moyo Ebeveyn'le aynı) ve lacivert sürümler tarihçe.
// Web: arkası bulanık (16 px); yerelde (ek paket olmadan) yalnız yarı saydam beyaz + gölge.
const ON = '#0F1B3D';
const DIM = '#5D6680';
const WEB_GLASS = Platform.OS === 'web'
  ? ({ backdropFilter: 'blur(16px) saturate(180%)', WebkitBackdropFilter: 'blur(16px) saturate(180%)', boxShadow: '0 6px 24px rgba(15,27,61,0.14)' } as object)
  : null;

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (live) setReduce(!!v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setReduce(!!v));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  return reduce;
}

// Klavye açıkken çubuk çizilmez. Web'de (telefon tarayıcısı) görünür alanın belirgin kısalması klavye sayılır.
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (!vv) return;
      const check = () => setOpen(vv.height * vv.scale < window.innerHeight - 140);
      vv.addEventListener('resize', check);
      return () => vv.removeEventListener('resize', check);
    }
    const ios = Platform.OS === 'ios';
    // iPad'de harici klavyeyle gelen ince kısayol şeridi klavye sayılmaz
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setOpen((e?.endCoordinates?.height ?? 0) > 120));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}

// hide: gösterilmeyen sekmeler (ör. ebeveyn eğitimi bayrağı kapalıyken Kütüphane, 23 Kasım 2026).
// items: başka bir sekme takımı (danışan sayfasının bölümleri, Moyo Mercek: 4); active null ise kapsül görünmez.
export default function LiquidTabBar<T extends string = TabId>({ active, onSelect, hide = [], items }: {
  active: T | null; onSelect: (to: T) => void; hide?: T[]; items?: BarItem<T>[];
}) {
  const tabs = ((items ?? TABS) as BarItem<T>[]).filter((t) => !hide.includes(t.id));
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const keyboard = useKeyboardOpen();
  const { shrunk, expand } = useTabBarShrunk();
  const found = tabs.findIndex((t) => t.id === active);
  const index = Math.max(0, found);
  const barW = Math.round(Math.min(width * 0.88, 420));
  const slotW = (barW - 2 * RIM) / tabs.length;

  const shrink = useRef(new Animated.Value(1)).current;     // kaydırma: 1 ↔ 0,84
  const press = useRef(new Animated.Value(1)).current;      // dokunma: 1 ↔ 1,045
  const slide = useRef(new Animated.Value(index)).current;  // kapsülün yeri (sekme sırası)
  const scale = useRef(Animated.multiply(shrink, press)).current;

  useEffect(() => {
    if (reduce) { shrink.stopAnimation(); shrink.setValue(1); press.stopAnimation(); press.setValue(1); return; }
    // yay: ~250 ms, hafif taşma
    Animated.spring(shrink, { toValue: shrunk ? SHRUNK : 1, stiffness: 420, damping: 26, mass: 1, useNativeDriver: NATIVE }).start();
  }, [shrunk, reduce, shrink, press]);

  useEffect(() => {
    if (reduce) { slide.stopAnimation(); slide.setValue(index); return; }
    Animated.timing(slide, { toValue: index, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [index, reduce, slide]);

  const pressTo = (to: number) => {
    if (reduce) return;
    Animated.timing(press, { toValue: to, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  };

  if (keyboard) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_BOTTOM }]}>
      <Animated.View testID="liquid-tab-bar" accessibilityRole="tablist" style={[styles.pill, WEB_GLASS, { width: barW, transform: [{ scale }] }]}>
        <Animated.View pointerEvents="none" style={[styles.capsule, {
          opacity: found < 0 ? 0 : 1,
          width: slotW - 2 * INSET,
          transform: [{ translateX: slide.interpolate({ inputRange: [0, Math.max(1, tabs.length - 1)], outputRange: [0, slotW * Math.max(1, tabs.length - 1)] }) }],
        }]} />
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} accessibilityLabel={t.dot ? `${t.label}, yeni` : t.label}
              onPressIn={() => { expand(); pressTo(PRESSED); }} onPressOut={() => pressTo(1)} onPress={() => { tick(); onSelect(t.id); }}
              style={[styles.slot, { width: slotW }]}>
              <View>
                <Ionicons name={on ? t.iconOn : t.icon} size={22} color={on ? ON : DIM} />
                {t.dot && <View style={styles.dot} />}
              </View>
              <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{t.label}</Text>
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // yalnız hap dokunuş alır; sarmalayıcı altındaki ekrana dokunuşu geçirir
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    height: TAB_BAR_HEIGHT, borderRadius: TAB_BAR_HEIGHT / 2, flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: RIM, borderColor: 'rgba(15,27,61,0.08)',
    shadowColor: '#0F1B3D', shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  capsule: {
    position: 'absolute', left: INSET, top: INSET, bottom: INSET, borderRadius: (TAB_BAR_HEIGHT - 2 * RIM - 2 * INSET) / 2,
    backgroundColor: 'rgba(15,27,61,0.11)',
  },
  dot: { position: 'absolute', top: -1, right: -4, width: 8, height: 8, borderRadius: 4, backgroundColor: '#D9A21B', borderWidth: 1.5, borderColor: colors.card },
  slot: { height: TAB_BAR_HEIGHT - 2 * RIM, minWidth: 44, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 10.5, fontWeight: '600', color: DIM },
  labelOn: { color: ON, fontWeight: '700' },
});
