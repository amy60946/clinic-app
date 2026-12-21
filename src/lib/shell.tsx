import React, { createContext, useContext } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, glass } from '../theme';
import { tick } from './haptics';

/* Uygulama kabuğu (yeni görünüm, 7 Aralık 2026): telefonda ve iPad görünümünde soldan açılan çekmece, geniş düzende sol panel.
 * Kabuğu HomeScreen kurar (ShellProvider); üst düzey sayfalar (Danışanlar, Takvim, Hesap, danışan sayfası) sol üstte yalnız
 * <MenuButton /> çizer. Geniş düzende panel hep göründüğü için düğme çizilmez. Sağlayıcı yoksa (ödeme duvarı, anket) düğme yoktur. */
export type ShellValue = {
  phone: boolean;            // çekmeceli düzen (telefon, iPad görünümü)
  openMenu: () => void;      // çekmeceyi açar
  dot: boolean;              // başka danışanda yeni kayıt var: düğmede siyah nokta
};

const Ctx = createContext<ShellValue | null>(null);
export const ShellProvider = Ctx.Provider;
export const useShell = () => useContext(Ctx);

// 44 pt beyaz yuvarlak düğme, yüzen gölge; simge iki çizgi (alttaki kısa)
export function MenuButton({ style, dot }: { style?: ViewStyle; dot?: boolean }) {
  const shell = useShell();
  if (!shell || !shell.phone) return null;
  const showDot = dot ?? shell.dot;
  return (
    <Pressable onPress={() => { tick(); shell.openMenu(); }} hitSlop={6} accessibilityRole="button" testID="menu-button"
      accessibilityLabel={showDot ? 'Menüyü aç, başka danışanda yeni kayıt var' : 'Menüyü aç'} style={[styles.btn, style]}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path d="M4 8h16" stroke={colors.ink} strokeWidth={1.75} strokeLinecap="round" />
        <Path d="M4 16h11" stroke={colors.ink} strokeWidth={1.75} strokeLinecap="round" />
      </Svg>
      {showDot && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...glass.controlFloat },
  dot: { position: 'absolute', right: 1, top: 1, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink, borderWidth: 2, borderColor: colors.card },
});
