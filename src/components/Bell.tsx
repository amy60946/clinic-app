import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, glass } from '../theme';

// Bildirim zili + okunmamış sayısı (üst köşe düğmesi ya da liste satırındaki küçük işaret).
// Yeni görünüm (7 Aralık 2026): üst köşede 44 pt beyaz yuvarlak düğme, yüzen gölge (MenuButton'la eş). Vurgu siyah (`ink`):
// okunmamış sayı siyah hap, satırdaki "yeni kayıt" işareti siyah nokta; sarı / altın yok. Satırda yeni bir şey yoksa soluk çizgi zil.
// Renk tek başına değil: sayı ve erişilebilirlik etiketi var.
export default function Bell({ count, onPress, small, dot }: { count: number; onPress?: () => void; small?: boolean; dot?: boolean }) {
  const on = count > 0 || (!!small && !!dot);
  const mark = small && on ? (count > 0 ? `${count} okunmamış bildirim` : 'Yeni kayıt var') : undefined;
  const icon = (
    <View style={small ? styles.small : styles.btn} {...(mark ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: mark } : {})}>
      <Ionicons name={on ? 'notifications' : 'notifications-outline'} size={small ? 18 : 20} color={on || !small ? colors.ink : colors.faint} />
      {count > 0 ? (
        <View style={[styles.badge, small && styles.badgeSmall]}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      ) : on ? <View style={styles.dot} /> : null}
    </View>
  );
  if (!onPress) return icon;
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button"
      accessibilityLabel={count ? `Bildirimler, ${count} okunmamış` : 'Bildirimler'}>
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...glass.controlFloat },
  small: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: 2, right: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.card,
  },
  badgeSmall: { top: -5, right: -8 },
  dot: { position: 'absolute', top: 0, right: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink, borderWidth: 2, borderColor: colors.card },
  badgeText: { fontSize: 10, fontWeight: '800', color: colors.onInk },
});
