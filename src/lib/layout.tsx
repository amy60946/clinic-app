import React, { createContext, useContext, useEffect, useState } from 'react';
import { Dimensions, Platform, Pressable, Text, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { androidTablet, desktopLayout } from './platformRules';
import { colors, radius, glass, shadow } from '../theme';

// iPad'de iki görünüm (kullanıcı kararları 2 Kasım 2026): "ipad" = dokunmaya göre (üstte bölüm seçici) VARSAYILAN,
// "web" = web panelinin düzeni (sol menü, geniş takip planı). Uzman sağ üstteki iki seçenekli düğmeyle seçer; seçim cihazda saklanır.
// Web tarayıcısında ve iPhone'da düğme yok: web her zaman web düzeni, telefon her zaman dar düzen.
// Anahtar v2: ilk sürümde varsayılan "web" idi; herkes iPad görünümüyle yeniden başlar.
export type LayoutMode = 'web' | 'ipad';
const KEY = 'clinic.layout.v2';
const screen = Dimensions.get('screen');
export const tabletLabel = Platform.OS === 'android' ? 'Tablet' : 'iPad';
export const isPad = Platform.OS === 'android' ? androidTablet(screen.width, screen.height) : Platform.OS === 'ios' && (Platform as unknown as { isPad?: boolean }).isPad === true;

const Ctx = createContext<{ mode: LayoutMode; setMode: (m: LayoutMode) => void }>({ mode: isPad ? 'ipad' : 'web', setMode: () => {} });
// Geniş düzende sol panelin kapladığı genişlik (yeni görünüm, 7 Aralık 2026). Kabuk (HomeScreen) verir; sayfaların içindeki
// yerleşim kararları pencereye değil içerik alanına göre olsun diye useLayout().width bunu düşer.
const InsetCtx = createContext(0);
export const PanelInsetProvider = InsetCtx.Provider;

export function LayoutProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<LayoutMode>(isPad ? 'ipad' : 'web');
  useEffect(() => {
    if (!isPad) return;
    AsyncStorage.getItem(KEY).then((v) => { if (v === 'web' || v === 'ipad') setModeState(v); }).catch(() => {});
  }, []);
  const setMode = (m: LayoutMode) => { setModeState(m); AsyncStorage.setItem(KEY, m).catch(() => {}); };
  return <Ctx.Provider value={{ mode, setMode }}>{children}</Ctx.Provider>;
}

// desktop: sol menülü web düzeni. Web'de 900 pikselden itibaren; iPad'de "web görünümü" seçiliyse 700'den itibaren (dikey iPad dahil),
// "iPad görünümü" seçiliyse hiç. Karar pencere genişliğine göre; `width` ise içerik alanının genişliği (pencere − sol panel).
export function useLayout() {
  const { mode, setMode } = useContext(Ctx);
  const inset = useContext(InsetCtx);
  const { width: windowWidth } = useWindowDimensions();
  const desktop = desktopLayout(isPad, mode, windowWidth);
  return { mode, setMode, desktop, width: Math.max(0, windowWidth - inset), windowWidth };
}

// Sağ üstte: iPad'de görünüm seçimi (iki seçenek yan yana; seçili olan beyaz)
export function LayoutToggle() {
  const { mode, setMode, desktop } = useLayout();
  const narrow = isPad && mode === 'web' && !desktop;
  const [showNote, setShowNote] = useState(false);
  useEffect(() => {
    setShowNote(narrow);
    if (!narrow) return;
    const timer = setTimeout(() => setShowNote(false), 6000);
    return () => clearTimeout(timer);
  }, [narrow]);
  if (!isPad) return null;
  const opts: { id: LayoutMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'ipad', label: tabletLabel, icon: 'tablet-portrait-outline' }, { id: 'web', label: 'Web', icon: 'desktop-outline' },
  ];
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Görünüm">
        {opts.map((o) => {
          const on = mode === o.id;
          return (
            <Pressable key={o.id} onPress={() => !on && setMode(o.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              accessibilityLabel={`${o.label} görünümü`} hitSlop={4} style={[styles.opt, on && styles.optOn]}>
              <Ionicons name={o.icon} size={14} color={on ? colors.ink : colors.muted} />
              <Text style={[styles.text, !on && { color: colors.muted, fontWeight: '500' }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {narrow && showNote && (
        <Text style={{ maxWidth: 164, fontSize: 11, color: colors.muted, textAlign: 'center' }}>
          Pencere dar olduğu için telefon düzeni gösteriliyor.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', ...glass.control, backgroundColor: colors.inset, borderRadius: radius.pill, padding: 3, gap: 2 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 10, height: 28 },
  optOn: { backgroundColor: colors.card, ...shadow.card },
  text: { fontSize: 12, fontWeight: '700', color: colors.ink },
});
