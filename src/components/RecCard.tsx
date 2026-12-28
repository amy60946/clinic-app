// Öneri motorunun ortak kartı (13 Aralık 2026; src/lib/recEngine.ts). Davranışlar ve Olaylar › Hedef davranışlar ve Aileye öner
// sayfasının en üstünde aynı görünüm: başlık "Önerilen", en çok 3 satır; her satırda ad, tek satır neden, bir ana işlem ve
// "Gösterme" (×). Kesintisiz: hiçbir şeyi engellemez, kendiliğinden uygulanmaz; öneri yoksa kart hiç çizilmez.
// Örnek: klinik karar destek kartları (CDS Hooks: özet + kaynak + öneri + "neden uygulanmadı"), Gmail Smart Reply (en çok 3).
import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass } from '../theme';
import { track } from '../lib/track';
import { tap } from '../lib/haptics';
import { useLayout } from '../lib/layout';

export type RecRow = {
  key: string; title: string; reasons: string[]; source: string;
  icon?: keyof typeof Ionicons.glyphMap; emoji?: string; kind?: string;   // kind: satırın üstündeki küçük tür etiketi ("Rutin · 5 adım")
  action: { label: string; a11y?: string; onPress: () => void; on?: boolean };   // on: seçim satırında işaretli
};

export default function RecCard({ surface, rows, onHide, info, testID }: {
  surface: 'behavior' | 'plan'; rows: RecRow[]; onHide: (key: string) => void; info: string; testID?: string;
}) {
  // gösterilen öneriler kayda düşer (her satır bir kez): sıralamanın isabetini sonradan ölçmek için
  const shown = useRef(new Set<string>());
  useEffect(() => {
    const fresh = rows.filter((r) => !shown.current.has(r.key));
    if (!fresh.length) return;
    fresh.forEach((r) => shown.current.add(r.key));
    track('rec.show', { surface, keys: fresh.map((r) => r.key).join(','), sources: fresh.map((r) => r.source).join(','), n: rows.length });
  }, [rows, surface]);
  const narrow = useLayout().width < 600;
  if (!rows.length) return null;
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.head}>
        <Ionicons name="sparkles-outline" size={16} color={colors.ink} />
        <Text style={styles.kicker} accessibilityRole="header">Önerilen</Text>
      </View>
      {rows.map((r, i) => (
        <View key={r.key} style={[styles.row, narrow && { alignItems: 'flex-start', flexWrap: 'wrap', rowGap: 4 }, i > 0 && styles.sep]} testID="rec-row">
          {/* telefonda simge yok: metin dar sütuna sıkışıyordu; nedenler satırın altında tam genişlikte */}
          {!narrow && (
            <View style={styles.icon}>
              {r.emoji ? <Text style={{ fontSize: 18 }}>{r.emoji}</Text> : <Ionicons name={r.icon ?? 'bulb-outline'} size={18} color={colors.ink} />}
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            {!!r.kind && <Text style={styles.kind}>{r.kind}</Text>}
            <Text style={styles.title}>{r.title}</Text>
            {!narrow && r.reasons.map((x) => <Text key={x} style={styles.reason}>{x}</Text>)}
          </View>
          <View style={styles.actions}>
            <Pressable onPress={() => { tap(); track('rec.open', { surface, key: r.key, source: r.source, rank: i + 1 }); r.action.onPress(); }}
              accessibilityRole={r.action.on === undefined ? 'button' : 'checkbox'} aria-checked={r.action.on}
              accessibilityLabel={r.action.a11y ?? `${r.action.label}: ${r.title}`} hitSlop={4} testID="rec-action"
              style={({ pressed }) => [styles.btn, r.action.on && styles.btnOn, pressed && { opacity: 0.8 }]}>
              {r.action.on && <Ionicons name="checkmark" size={14} color={colors.onInk} />}
              <Text style={[styles.btnText, r.action.on && { color: colors.onInk }]}>{r.action.label}</Text>
            </Pressable>
            <Pressable onPress={() => { track('rec.hide', { surface, key: r.key, source: r.source, rank: i + 1 }); onHide(r.key); }}
              hitSlop={10} accessibilityRole="button" accessibilityLabel={`Bu öneriyi gösterme: ${r.title}`} testID="rec-hide" style={styles.hide}>
              <Ionicons name="close" size={18} color={colors.muted} />
            </Pressable>
          </View>
          {narrow && r.reasons.length > 0 && <View style={{ width: '100%', gap: 2 }}>{r.reasons.map((x) => <Text key={x} style={styles.reason}>{x}</Text>)}</View>}
        </View>
      ))}
      <Text style={styles.info}>{info}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, ...glass.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  kicker: { fontSize: 13, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  kind: { fontSize: 11.5, fontWeight: '600', color: colors.muted },
  title: { fontSize: 15, fontWeight: '600', color: colors.text, flexShrink: 1 },
  reason: { fontSize: 12.5, color: colors.muted, lineHeight: 17, flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  btn: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, borderRadius: radius.pill, ...glass.control, backgroundColor: colors.inset },
  btnOn: { ...glass.ink, backgroundColor: colors.ink },
  btnText: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
  hide: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  info: { fontSize: 11.5, color: colors.muted, marginTop: 2 },
});
