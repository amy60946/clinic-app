import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors, glass } from '../theme';
import { Wordmark, type NavKey, type NavModel } from './AppDrawer';
import { currentProps } from '../lib/a11y';

/* Web ve iPad "Web görünümü" sol paneli (yeni görünüm, 7 Aralık 2026; çizim brifi yeni-gorunum-3-tur.md "Web side panel spec").
 * Açık 240 px, düğmeyle 64 px simge şeridine daralır (seçim cihazda, HomeScreen tutar). Zemin sayfa zemini; seçili satır beyaz kart.
 * Hesap seçici yok (Hesap › profil kartında). Klavyeyle gezilir: her öğe gerçek düğme, odakta görünür çerçeve. */

export const PANEL_OPEN = 240;
export const PANEL_RAIL = 64;
// Ad içeriği kadar yer tutsun, yanındaki "Örnek" etiketi hemen ardından gelsin. `flex: 0` web'de genişliği sıfırlıyordu (taban 0%);
// uzun adlar ayrı ayrı yazılır (web kısa adı ezmez, iOS / Yoga `flex: undefined` ile kısa adı kaldırır).
export const NAME_FIT = { flex: undefined, flexGrow: 0, flexShrink: 1, flexBasis: 'auto' } as const;

type St = PressableStateCallbackType & { hovered?: boolean; focused?: boolean };
// Odak çerçevesi yalnız klavyeyle gezilirken (tarayıcının :focus-visible kuralı gibi): fareyle tıklanan satırda çerçeve kalmasın
let keyboardNav = false;
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab') keyboardNav = true; }, true);
  document.addEventListener('pointerdown', () => { keyboardNav = false; }, true);
}
// web'de üstüne gelme ve klavye odağı (RN-web Pressable bu iki durumu da verir)
const st = (base: StyleProp<ViewStyle>, on: boolean) => (s: PressableStateCallbackType) => {
  const { pressed, hovered, focused } = s as St;
  return [base, on ? styles.on : hovered ? styles.hover : null, pressed && { opacity: 0.75 }, focused && keyboardNav && styles.focus] as StyleProp<ViewStyle>;
};
const title = (t: string) => (Platform.OS === 'web' ? ({ title: t } as object) : null);

function PanelIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Rect x={3.5} y={4.5} width={17} height={15} rx={3} stroke={colors.muted} strokeWidth={1.75} />
      <Path d="M9.5 4.5v15" stroke={colors.muted} strokeWidth={1.75} strokeLinecap="round" />
    </Svg>
  );
}

export default function SidePanel({ menu: m, open, onToggle }: { menu: NavModel; open: boolean; onToggle: () => void }) {
  const insets = useSafeAreaInsets();
  const nav: { key: NavKey; label: string; icon: keyof typeof Ionicons.glyphMap; note?: string }[] = [
    { key: 'clients', label: 'Danışanlar', icon: 'people-outline', note: String(m.clientCount) },
    { key: 'calendar', label: 'Takvim', icon: 'calendar-outline', note: m.todayNote },
    { key: 'settings', label: 'Hesap', icon: 'person-circle-outline' },
  ];
  const pad = { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 };

  if (!open) {
    return (
      <View style={[styles.rail, pad]} accessibilityRole="none" {...(Platform.OS === 'web' ? { role: 'navigation', 'aria-label': 'Ana menü' } : {})}>
        <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel="Paneli genişlet" aria-expanded={false}
          testID="panel-toggle" {...title('Paneli genişlet')} style={st(styles.railBtn, false)}>
          <PanelIcon />
        </Pressable>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, alignSelf: 'stretch' }} contentContainerStyle={{ alignItems: 'center', gap: 12 }} showsVerticalScrollIndicator={false}>
          {nav.map((n) => (
            <Pressable key={n.key} onPress={() => m.go(n.key)} accessibilityRole="button" accessibilityLabel={n.note ? `${n.label}, ${n.note}` : n.label}
              {...currentProps(m.current === n.key)} {...title(n.label)} style={st(styles.railBtn, m.current === n.key)}>
              <Ionicons name={n.icon} size={20} color={colors.ink} />
            </Pressable>
          ))}
          <View style={styles.hair} />
          {m.quick.map((q) => (
            <Pressable key={q.id} onPress={q.onPress} accessibilityRole="button" accessibilityLabel={q.dot ? `${q.name}, yeni kayıt var` : q.name}
              {...currentProps(q.current)} {...title(q.name)} style={st(styles.railAvatar, q.current)}>
              <Text style={styles.railInitials}>{q.initials}</Text>
              {q.dot && !q.current && <View style={styles.railDot} />}
            </Pressable>
          ))}
          {m.sample && (
            <Pressable onPress={m.sample.onPress} accessibilityRole="button" accessibilityLabel="Deniz, örnek aile" {...title('Deniz · Örnek')}
              style={st([styles.railAvatar, { backgroundColor: colors.sampleBg }], m.sample.current)}>
              <Text style={[styles.railInitials, { color: colors.sampleFg }]}>D</Text>
            </Pressable>
          )}
        </ScrollView>
        <Pressable onPress={() => m.go('settings')} accessibilityRole="button" accessibilityLabel={`Hesap: ${m.name}, ${m.accountLine}`}
          {...title(m.name)} style={st(styles.railAvatar, false)}>
          <Text style={[styles.railInitials, { color: colors.text }]}>{m.initials}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.panel, pad]} {...(Platform.OS === 'web' ? { role: 'navigation', 'aria-label': 'Ana menü' } : {})}>
      <View style={styles.head}>
        <View style={{ paddingLeft: 8, flexShrink: 1 }}><Wordmark size={20} /></View>
        <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel="Paneli daralt" aria-expanded={true}
          testID="panel-toggle" {...title('Paneli daralt')} style={st(styles.toggle, false)}>
          <PanelIcon />
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ gap: 12 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 2 }}>
          {nav.map((n) => {
            const on = m.current === n.key;
            return (
              <Pressable key={n.key} onPress={() => m.go(n.key)} accessibilityRole="button" accessibilityLabel={n.note ? `${n.label}, ${n.note}` : n.label}
                {...currentProps(on)} testID={`panel-${n.key}`} style={st(styles.row, on)}>
                <Ionicons name={n.icon} size={18} color={colors.ink} />
                <Text style={[styles.label, { flex: undefined, flexGrow: 1, flexShrink: 0, flexBasis: 'auto' }, on && styles.bold]} numberOfLines={1}>{n.label}</Text>
                {!!n.note && <Text style={styles.note} numberOfLines={1}>{n.note}</Text>}
              </Pressable>
            );
          })}
        </View>
        <View>
          <Pressable onPress={m.toggleQuick} accessibilityRole="button" accessibilityLabel="Hızlı erişim" aria-expanded={m.quickOpen}
            style={st(styles.groupHead, false)}>
            <Text style={styles.groupText}>Hızlı erişim</Text>
            <Ionicons name={m.quickOpen ? 'chevron-up' : 'chevron-down'} size={14} color={colors.muted} />
          </Pressable>
          {m.quickOpen && m.quick.map((q) => (
            <Pressable key={q.id} onPress={q.onPress} accessibilityRole="button" accessibilityLabel={q.dot ? `${q.name}, yeni kayıt var` : q.name}
              {...currentProps(q.current)} style={st(styles.quickRow, q.current)}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{q.initials}</Text></View>
              <Text style={[styles.label, q.current && styles.bold]} numberOfLines={1}>{q.name}</Text>
              {q.dot && !q.current && <View style={styles.dot} />}
            </Pressable>
          ))}
          {m.quickOpen && m.sample && (
            <Pressable onPress={m.sample.onPress} accessibilityRole="button" accessibilityLabel="Deniz, örnek aile" style={st(styles.quickRow, m.sample.current)}>
              <View style={[styles.avatar, { backgroundColor: colors.sampleBg }]}><Text style={[styles.avatarText, { color: colors.sampleFg }]}>D</Text></View>
              <Text style={[styles.label, NAME_FIT, m.sample.current && styles.bold]} numberOfLines={1}>Deniz</Text>
              <Text style={styles.sampleTag}>Örnek</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      <Pressable onPress={() => m.go('settings')} accessibilityRole="button" accessibilityLabel={`Hesap: ${m.name}, ${m.accountLine}`}
        testID="panel-account" style={st(styles.profile, false)}>
        <View style={styles.profileAvatar}><Text style={styles.profileInitials}>{m.initials}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.profileName} numberOfLines={1}>{m.name}</Text>
          <Text style={styles.accountLine} numberOfLines={2}>{m.accountLine}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { width: PANEL_OPEN, backgroundColor: colors.bg, paddingHorizontal: 16, gap: 12 },
  rail: { width: PANEL_RAIL, backgroundColor: colors.bg, paddingHorizontal: 12, alignItems: 'center', gap: 12 },
  head: { height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggle: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.card, ...glass.card },
  hover: { backgroundColor: colors.inset },
  focus: { outlineStyle: 'solid', outlineWidth: 2, outlineColor: colors.ink, outlineOffset: 1 } as ViewStyle,
  row: { height: 36, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { flex: 1, fontSize: 14, color: colors.text },
  bold: { fontWeight: '600' },
  note: { fontSize: 13, color: colors.muted, flexShrink: 1, marginLeft: -4 }, // koyu yazılan ad 4 pt daha geniş; not kesilmesin
  groupHead: { height: 24, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  groupText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  quickRow: { height: 34, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 10, fontWeight: '600', color: colors.muted },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink },
  sampleTag: { fontSize: 12, fontWeight: '600', color: colors.sampleFg, backgroundColor: colors.sampleBg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1, overflow: 'hidden' },
  profile: { minHeight: 52, paddingVertical: 6, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  profileAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  profileInitials: { fontSize: 12, fontWeight: '600', color: colors.text },
  profileName: { fontSize: 14, fontWeight: '600', color: colors.text },
  accountLine: { fontSize: 12, lineHeight: 16, color: colors.muted },
  railBtn: { width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  hair: { width: 24, height: 1, backgroundColor: colors.line },
  railAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  railInitials: { fontSize: 11, fontWeight: '600', color: colors.muted },
  railDot: { position: 'absolute', top: 0, right: 0, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink },
});
