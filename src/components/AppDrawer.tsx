import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadow } from '../theme';
import { tick } from '../lib/haptics';
import { useReduceMotion } from './LiquidTabBar';

/* Çekmece (yeni görünüm, 7 Aralık 2026; kullanıcı kararları 3. ve 4. tur): telefonda ve iPad görünümünde soldan açılır.
 * Kararma YOK: çekmece yüzeyi altta durur, sayfa köşeleri yuvarlak bir kart olarak sağa kayar; kayan sayfaya dokununca ya da
 * sola sürükleyince kapanır. Kenardan kaydırarak açılmaz (danışan sayfasının sekme kaydırmasıyla çakışır); yalnız MenuButton açar.
 * İçeriği (NavModel) HomeScreen kurar; web paneli (SidePanel) aynı modeli kullanır. */

export type NavKey = 'clients' | 'calendar' | 'library' | 'settings';
export type QuickItem = { id: string; name: string; initials: string; dot: boolean; current: boolean; onPress: () => void };
export type NavModel = {
  current: NavKey | null;              // çizilen üst düzey sayfa; danışan / örnek aile sayfasında null
  clientCount: number;
  todayNote: string;                   // "Bugün 2 seans" / "Bugün yok"
  training: boolean;                   // Kütüphane satırı (ebeveyn eğitimi bayrağı)
  quick: QuickItem[];                  // Hızlı erişim (son açılanlar önce, en çok 6)
  quickOpen: boolean;
  toggleQuick: () => void;
  sample: { current: boolean; onPress: () => void } | null;   // danışan yokken: örnek aile satırı
  inviteNote: string | null;           // "2 bekliyor" (biliniyorsa)
  name: string;
  initials: string;
  accountLine: string;                 // "Bireysel hesap · Pro"
  go: (to: NavKey) => void;
  search: () => void;
  invite: () => void;
  invites: () => void;
  help: () => void;
};

const NATIVE = Platform.OS !== 'web';
const DURATION = 220;
export const DRAWER_MAX = 360;

// "moyo Mercek" yazısı (kalın + ince)
export function Wordmark({ size = 20 }: { size?: number }) {
  return (
    <Text style={{ fontSize: size, color: colors.text, letterSpacing: -0.02 * size }} accessibilityRole="header" numberOfLines={1}>
      <Text style={{ fontWeight: '800' }}>moyo</Text>
      <Text style={{ fontWeight: '300' }}> Mercek</Text>
    </Text>
  );
}

const ariaHidden = (on: boolean) => (Platform.OS === 'web' ? ({ 'aria-hidden': on } as object) : null);

export default function AppDrawer({ open, onClose, menu, panel, children }: {
  open: boolean; onClose: () => void; menu: NavModel; panel?: React.ReactElement | null; children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const dw = Math.min(Math.round(width * 0.86), DRAWER_MAX);
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false);     // açık ya da kapanıyor: köşe yuvarlağı ve gölge
  const dwRef = useRef(dw);
  dwRef.current = dw;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (open) setShown(true);
    const to = open ? dw : 0;
    if (reduce) { x.stopAnimation(); x.setValue(to); if (!open) setShown(false); return; }
    Animated.timing(x, { toValue: to, duration: DURATION, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE })
      .start(({ finished }) => { if (finished && !open) setShown(false); });
  }, [open, dw, reduce, x]);

  // web: Esc kapatır
  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // kayan sayfayı sola sürükleyince kapanır (yarıdan azsa geri yerine oturur)
  const pan = useMemo(() => {
    const settle = () => Animated.timing(x, { toValue: dwRef.current, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_e, g) => x.setValue(Math.min(dwRef.current, Math.max(0, dwRef.current + g.dx))),
      onPanResponderRelease: (_e, g) => { if (g.dx < -dwRef.current / 4 || g.vx < -0.4) closeRef.current(); else settle(); },
      onPanResponderTerminate: settle,
    });
  }, [x]);

  const card: ViewStyle | null = !panel && shown ? { borderTopLeftRadius: 36, borderBottomLeftRadius: 36 } : null;
  return (
    <View style={[styles.root, panel && { flexDirection: 'row', backgroundColor: colors.bg }]}>
      {panel ?? (
        <View style={[styles.drawer, { width: dw }, !shown && { display: 'none' }]}
          accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} {...ariaHidden(!open)}>
          <DrawerMenu menu={menu} />
        </View>
      )}
      <Animated.View style={[styles.page, panel ? { minWidth: 0 } : [
        card, shown && (styles.shadow as ViewStyle), { transform: [{ translateX: x }] },
      ]]}>
        <View style={[styles.clip, card]} pointerEvents={open ? 'none' : 'auto'}
          accessibilityElementsHidden={open} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'} {...ariaHidden(open)}>
          {children}
        </View>
        {open && (
          <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Menüyü kapat" testID="drawer-close" />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

function DrawerMenu({ menu: m }: { menu: NavModel }) {
  const insets = useSafeAreaInsets();
  const nav: { key: NavKey; label: string; icon: keyof typeof Ionicons.glyphMap; note?: string }[] = [
    { key: 'clients', label: 'Danışanlar', icon: 'people-outline', note: String(m.clientCount) },
    { key: 'calendar', label: 'Takvim', icon: 'calendar-outline', note: m.todayNote },
    ...(m.training ? [{ key: 'library' as const, label: 'Kütüphane', icon: 'library-outline' as const }] : []),
  ];
  return (
    <View style={[styles.menu, { paddingTop: insets.top + 20 }]}>
      <View style={styles.top}>
        <Wordmark size={20} />
        <Pressable onPress={() => { tick(); m.search(); }} accessibilityRole="button" accessibilityLabel="Danışan ara" hitSlop={4}
          style={({ pressed }) => [styles.search, pressed && styles.pressed]}>
          <Ionicons name="search" size={20} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={styles.navList}>
          {nav.map((n) => {
            const on = m.current === n.key;
            return (
              <Pressable key={n.key} onPress={() => { tick(); m.go(n.key); }} accessibilityRole="button" accessibilityLabel={n.note ? `${n.label}, ${n.note}` : n.label}
                accessibilityState={{ selected: on }} testID={`drawer-${n.key}`}
                style={({ pressed }) => [styles.navRow, on && styles.rowOn, pressed && styles.pressed]}>
                <Ionicons name={n.icon} size={20} color={colors.ink} />
                <Text style={[styles.navLabel, on && styles.bold]} numberOfLines={1}>{n.label}</Text>
                {!!n.note && <Text style={styles.note} numberOfLines={1}>{n.note}</Text>}
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={m.toggleQuick} accessibilityRole="button" accessibilityState={{ expanded: m.quickOpen }}
          accessibilityLabel="Hızlı erişim" testID="drawer-quick" style={styles.groupHead}>
          <Text style={styles.groupText}>Hızlı erişim</Text>
          <Ionicons name={m.quickOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
        </Pressable>
        {m.quickOpen && (
          <View style={styles.quick}>
            {m.quick.map((q) => (
              <Pressable key={q.id} onPress={() => { tick(); q.onPress(); }} accessibilityRole="button" testID="drawer-client"
                accessibilityLabel={q.dot ? `${q.name}, yeni kayıt var` : q.name} accessibilityState={{ selected: q.current }}
                style={({ pressed }) => [styles.quickRow, q.current && styles.rowOn, pressed && styles.pressed]}>
                <View style={[styles.avatar, q.current && { backgroundColor: colors.card }]}>
                  <Text style={styles.avatarText}>{q.initials}</Text>
                </View>
                <Text style={[styles.quickName, q.current && styles.bold]} numberOfLines={1}>{q.name}</Text>
                {q.dot && !q.current && <View style={styles.dot} />}
              </Pressable>
            ))}
            {m.sample && (
              <>
                <Pressable onPress={() => { tick(); m.sample!.onPress(); }} accessibilityRole="button" accessibilityLabel="Deniz, örnek aile"
                  accessibilityState={{ selected: m.sample.current }} testID="drawer-sample"
                  style={({ pressed }) => [styles.quickRow, m.sample!.current && styles.rowOn, pressed && styles.pressed]}>
                  <View style={[styles.avatar, { backgroundColor: colors.sampleBg }]}>
                    <Text style={[styles.avatarText, { color: colors.sampleFg }]}>D</Text>
                  </View>
                  <Text style={[styles.quickName, { flex: undefined, flexGrow: 0, flexShrink: 1, flexBasis: 'auto' }, m.sample.current && styles.bold]} numberOfLines={1}>Deniz</Text>
                  <Text style={styles.sampleTag}>Örnek</Text>
                </Pressable>
                <Pressable onPress={() => { tick(); m.invite(); }} accessibilityRole="button" accessibilityLabel="Aileyi davet et"
                  style={({ pressed }) => [styles.dashed, pressed && styles.pressed]}>
                  <Ionicons name="add" size={20} color={colors.ink} />
                  <Text style={styles.quickName}>Aileyi davet et</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        <Text style={[styles.groupText, { marginTop: 24, marginBottom: 4 }]}>Daha fazla</Text>
        <Pressable onPress={() => { tick(); m.invites(); }} accessibilityRole="button"
          accessibilityLabel={m.inviteNote ? `Davetlerim, ${m.inviteNote}` : 'Davetlerim'} style={({ pressed }) => [styles.moreRow, pressed && styles.pressed]}>
          <Ionicons name="mail-outline" size={20} color={colors.ink} />
          <Text style={styles.navLabel}>Davetlerim</Text>
          {!!m.inviteNote && <Text style={styles.note}>{m.inviteNote}</Text>}
        </Pressable>
        <Pressable onPress={() => { tick(); m.help(); }} accessibilityRole="button" style={({ pressed }) => [styles.moreRow, pressed && styles.pressed]}>
          <Ionicons name="help-circle-outline" size={20} color={colors.ink} />
          <Text style={styles.navLabel}>Nasıl kullanılır?</Text>
        </Pressable>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <Pressable onPress={() => { tick(); m.go('settings'); }} accessibilityRole="button" testID="drawer-account"
          accessibilityLabel={`Hesap: ${m.name}, ${m.accountLine}`} style={({ pressed }) => [styles.account, pressed && styles.pressed]}>
          <View style={styles.accountAvatar}><Text style={styles.accountInitials}>{m.initials}</Text></View>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.accountName} numberOfLines={1}>{m.name}</Text>
            <Text style={styles.accountLine} numberOfLines={1}>{m.accountLine}</Text>
          </View>
        </Pressable>
        <Pressable onPress={() => { tick(); m.invite(); }} accessibilityRole="button" accessibilityLabel="Aileyi davet et" testID="drawer-invite"
          style={({ pressed }) => [styles.plus, pressed && styles.pressed]}>
          <Ionicons name="add" size={26} color={colors.onInk} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.card },
  drawer: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.card },
  page: { flex: 1, backgroundColor: colors.bg },
  shadow: { boxShadow: '-6px 0 24px rgba(0,0,0,0.08)' } as ViewStyle,
  clip: { flex: 1, overflow: 'hidden', backgroundColor: colors.bg },
  menu: { flex: 1, paddingLeft: 24, paddingRight: 16 },
  top: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  search: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  navList: { marginTop: 16, marginLeft: -12, marginRight: -8, gap: 2 },
  navRow: { height: 48, paddingHorizontal: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowOn: { backgroundColor: colors.inset },
  navLabel: { flex: 1, fontSize: 16, color: colors.text },
  bold: { fontWeight: '600' },
  note: { fontSize: 13, color: colors.muted, flexShrink: 1 },
  groupHead: { marginTop: 18, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  groupText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  quick: { marginTop: 4 },
  quickRow: { height: 44, marginLeft: -12, marginRight: -8, paddingHorizontal: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 11, fontWeight: '600', color: colors.muted },
  quickName: { flex: 1, fontSize: 16, color: colors.text },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ink },
  sampleTag: { fontSize: 12, fontWeight: '600', color: colors.sampleFg, backgroundColor: colors.sampleBg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  dashed: { marginTop: 8, height: 48, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, marginLeft: -12, marginRight: -8 },
  moreRow: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 14 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, marginLeft: -8 },
  account: { flexShrink: 1, height: 52, borderRadius: 26, backgroundColor: colors.card, ...shadow.float, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 16 },
  accountAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  accountInitials: { fontSize: 13, fontWeight: '600', color: colors.text },
  accountName: { fontSize: 14, fontWeight: '600', color: colors.text },
  accountLine: { fontSize: 13, color: colors.muted },
  plus: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', ...shadow.float },
});
