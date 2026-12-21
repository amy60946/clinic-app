// Takvim ekranlarının ortak küçük parçaları: pencere başlığı, durum çipi, seçim çipleri, alan etiketi.
import React from 'react';
import { View, Text, Pressable, StyleSheet, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass, pageBg } from '../../theme';
import { IconButton } from '../../components/ui';
import { statusMetaOf, type Session, type SessionStatus } from '../../lib/sessionCore';

export function SheetHeader({ title, sub, onClose, right }: { title: string; sub?: string; onClose: () => void; right?: React.ReactNode }) {
  return (
    <View style={s.header}>
      <IconButton name="close" onPress={onClose} label="Kapat" />
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={s.small} numberOfLines={2}>{sub}</Text>}
      </View>
      {right}
    </View>
  );
}

// Durum renkleri (yeni görünüm, 7 Aralık 2026): renk yalnız veride; saf dosya (sessionCore) renksiz kalsın diye seçim burada.
// Planlandı siyah / gri, Yapıldı yeşil, Yapılmadı kırmızı, "aile yeni saat öneriyor" sarı, danışansız blok ve dış etkinlik gri kesikli.
export type Tone = { label: string; fg: string; bg: string; bar: string; dashed?: boolean; ask?: boolean };
export const ASK_TONE: Tone = { label: 'Aile yeni saat öneriyor', fg: colors.amber, bg: colors.amberBg, bar: colors.amber, ask: true };
export const BLOCK_TONE: Tone = { label: 'Danışansız blok', fg: colors.muted, bg: colors.inset, bar: colors.muted, dashed: true };
export const EXTERNAL_TONE: Tone = { label: 'Dış takvim', fg: colors.muted, bg: colors.inset, bar: colors.muted, dashed: true };
export function statusTone(x: Pick<Session, 'status' | 'cancelled_by'>): Tone {
  const label = statusMetaOf(x).label;
  switch (x.status) {
    case 'done': return { label, fg: colors.ok, bg: colors.okBg, bar: colors.ok };
    case 'no_show': case 'late_cancel': case 'cancelled': return { label, fg: colors.danger, bg: colors.dangerBg, bar: colors.danger };
    case 'planned': return { label, fg: colors.ink, bg: colors.inset, bar: colors.ink };
    default: return { label, fg: colors.muted, bg: colors.inset, bar: colors.muted };
  }
}
// Takvim satırı / bloğu için: önce ailenin açık saat önerisi (planlı seansta), sonra danışansız blok, sonra durum
export function sessionTone(x: Pick<Session, 'status' | 'cancelled_by' | 'link_id'>, ask?: boolean): Tone {
  if (ask && x.status === 'planned') return ASK_TONE;
  if (!x.link_id && x.status === 'planned') return BLOCK_TONE;
  return statusTone(x);
}

// by: iptal eden (aile iptal ettiyse "Aile iptal etti"; ortak akislar 20.1)
export function StatusChip({ status, small, by }: { status: SessionStatus; small?: boolean; by?: 'clinic' | 'family' | null }) {
  const m = statusTone({ status, cancelled_by: by ?? null });
  return <ToneChip tone={m} small={small} />;
}
export function ToneChip({ tone, small, icon }: { tone: Tone; small?: boolean; icon?: boolean }) {
  return (
    <View style={[s.chip, { backgroundColor: tone.bg }, small && { height: 20, paddingHorizontal: 7 }]}>
      {icon && <Ionicons name="time-outline" size={12} color={tone.fg} />}
      <Text style={{ fontSize: 12, fontWeight: '600', color: tone.fg }} numberOfLines={1}>{tone.label}</Text>
    </View>
  );
}
// 3 pt durum çubuğu; danışansız blokta kesikli
export function ToneBar({ tone, style }: { tone: Tone; style?: object }) {
  if (!tone.dashed) return <View style={[{ width: 3, backgroundColor: tone.bar }, style]} />;
  return (
    <View style={[{ width: 3, overflow: 'hidden' }, style]}>
      {/* çizgiler satırın boyunu büyütmesin (liste satırı 165 px oluyordu): yalnız satırın yüksekliği kadar görünür */}
      <View style={{ position: 'absolute', top: 0, left: 0, width: 3, gap: 3 }}>
        {Array.from({ length: 24 }, (_, i) => <View key={i} style={{ width: 3, height: 4, backgroundColor: tone.bar }} />)}
      </View>
    </View>
  );
}

export function Chips<T extends string | number>({ options, value, onChange, multi }: {
  options: { id: T; label: string }[]; value: T | T[]; onChange: (v: T) => void; multi?: boolean;
}) {
  const on = (id: T) => (multi ? (value as T[]).includes(id) : value === id);
  return (
    <View style={s.chips}>
      {options.map((o) => (
        <Pressable key={String(o.id)} onPress={() => onChange(o.id)} accessibilityRole={multi ? 'checkbox' : 'radio'}
          accessibilityState={multi ? { checked: on(o.id) } : { selected: on(o.id) }}
          style={[s.opt, on(o.id) && s.optOn]}>
          <Text style={[s.optText, on(o.id) && { color: colors.onInk }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// 24 saatlik saat alanı (tarayıcı biçimine bağlı 12 saatlik görünüm yerine): "0930" yazınca "09:30" olur
export function TimeInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const fix = (raw: string) => {
    const d = raw.replace(/[^0-9]/g, '').slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
  };
  const ok = /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  return (
    <TextInput value={value} onChangeText={(v) => onChange(fix(v))} placeholder="09:00" accessibilityLabel={label} keyboardType="number-pad" maxLength={5}
      style={[s.input, { width: 92, minHeight: 48, textAlign: 'center', fontVariant: ['tabular-nums'], fontSize: 16, fontWeight: '600' }, !ok && value.length >= 4 && { borderColor: colors.danger }]} />
  );
}

export const FieldLabel = ({ children, hint }: { children: string; hint?: string }) => (
  <View style={{ marginTop: 10, marginBottom: 6 }}>
    <Text style={s.label}>{children}</Text>
    {!!hint && <Text style={s.small}>{hint}</Text>}
  </View>
);

export const Private = ({ text = 'Yalnız sen görürsün' }: { text?: string }) => (
  <View style={s.private}>
    <Ionicons name="eye-off-outline" size={12} color={colors.privateFg} />
    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.privateFg }}>{text}</Text>
  </View>
);

export const s = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, height: 22, paddingHorizontal: 8, alignSelf: 'flex-start', maxWidth: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  opt: { borderWidth: 1, borderColor: colors.line, ...glass.control, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  optOn: { ...glass.ink, backgroundColor: colors.ink, borderColor: colors.ink },
  optText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 18, gap: 12, ...glass.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // kutu içinde kutu olmasın (30112026, Moyo Mercek: 7): bej alanın üstünde yalnız simge + yazı
  private: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: colors.text },
  tile: { flex: 1, minWidth: 120, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...glass.card },
  tileNum: { fontSize: 22, fontWeight: '700', color: colors.ink },
  link: { fontSize: 13, fontWeight: '700', color: colors.ink, textDecorationLine: 'underline' },
});
