// Hap sekmeler (kullanıcı isteği 3 Aralık 2026): sağ ve sol kenarı oval, birbirine bitişik olmayan düğmeler. Seçili sekme siyah
// (yeni görünüm 7 Aralık 2026); seçili olmayan beyaz + dar gölge (gri sayfa zemininde).
// Telefonda (`scroll`) şerit yana kayar ve ekranın iki kenarına kadar uzanır (kayınca sekmeler sayfa boşluğunda kesilmez); ikiden çok
// sekme varsa son sekme sağ kenardan yarım görünür
// ("kaydırılabileceği anlaşılsın"): öndeki sekmeler, sonuncudan PEEK kadar yer kalacak biçimde genişler. Seçilen sekme görünür alana
// kaydırılır. Geniş ekranda (web) sekmeler yan yana durur, kaydırma yok; `right` aynı satırın sağına konur (ör. ekleme düğmesi).
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, type LayoutChangeEvent } from 'react-native';
import { colors, radius, glass, shadow } from '../theme';
import { hScrollGuard } from '../lib/tabSwipe';
import { tick } from '../lib/haptics';

export type PillTab<T extends string> = { id: T; label: string; count?: number; dot?: boolean };

const GAP = 8;
const PEEK = 46;   // son sekmenin kenardan görünen kısmı

export default function PillTabs<T extends string>({ options, value, onChange, scroll, bleed = 20, right, label }: {
  options: PillTab<T>[]; value: T; onChange: (to: T) => void;
  scroll?: boolean;      // telefonda: yana kayan şerit
  bleed?: number;        // sayfanın kenar boşluğu: şerit iki yana bu kadar taşar (ekran kenarına kadar)
  right?: React.ReactNode;
  label?: string;        // ekran okuyucu için sekme takımının adı
}) {
  const ref = useRef<ScrollView>(null);
  const [w, setW] = useState(0);
  const spots = useRef(new Map<string, { x: number; w: number }>());
  const peek = !!scroll && options.length > 2 && w > 0 && w < 600;
  const lead = peek ? Math.max(0, w - bleed - PEEK - GAP) : 0;

  // seçilen sekme görünür alana gelir (son sekme: şeridin sonu)
  useEffect(() => {
    if (!scroll || !w) return;
    const i = options.findIndex((o) => o.id === value);
    if (i < 0) return;
    const t = setTimeout(() => {
      if (i === options.length - 1) { ref.current?.scrollToEnd({ animated: true }); return; }
      const s = spots.current.get(value);
      ref.current?.scrollTo({ x: i === 0 ? 0 : Math.max(0, (s?.x ?? 0) - 28), animated: true });
    }, 30);
    return () => clearTimeout(t);
  }, [value, scroll, w, options]);

  const pill = (o: PillTab<T>, grow: boolean) => {
    const on = o.id === value;
    return (
      <Pressable key={o.id} onPress={() => { if (o.id !== value) tick(); onChange(o.id); }} accessibilityRole="tab" aria-selected={on}
        accessibilityLabel={o.count != null ? `${o.label}, ${o.count}` : o.label} hitSlop={{ top: 4, bottom: 4 }}
        onLayout={(e: LayoutChangeEvent) => { spots.current.set(o.id, { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }); }}
        style={({ pressed }) => [styles.pill, on && styles.pillOn, grow && { flexGrow: 1 }, pressed && !on && { backgroundColor: colors.inset }]}>
        <Text numberOfLines={1} style={[styles.text, on && styles.textOn]}>{o.label}</Text>
        {o.count != null && <Text style={[styles.count, on && styles.countOn]}>{o.count}</Text>}
        {o.dot && <View style={styles.dot} />}
      </Pressable>
    );
  };

  if (!scroll) {
    return (
      <View style={styles.rowWide}>
        <View style={styles.wide} accessibilityRole="tablist" accessibilityLabel={label}>{options.map((o) => pill(o, false))}</View>
        {!!right && <View style={{ marginLeft: 'auto' }}>{right}</View>}
      </View>
    );
  }
  const head = peek ? options.slice(0, -1) : options;
  return (
    <View style={{ marginHorizontal: -bleed }} onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...hScrollGuard}
        accessibilityRole="tablist" accessibilityLabel={label} contentContainerStyle={{ gap: GAP, paddingHorizontal: bleed, paddingVertical: 2, alignItems: 'center' }}>
        {peek ? <View style={[styles.lead, { minWidth: lead }]}>{head.map((o) => pill(o, true))}</View> : head.map((o) => pill(o, false))}
        {peek && pill(options[options.length - 1], false)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // sığmayınca sağdaki düğme alta iner; sekmeler tek satırda kalır
  rowWide: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 10 },
  wide: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flexGrow: 1, flexShrink: 1 },
  lead: { flexDirection: 'row', gap: GAP },
  pill: {
    height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 16, flexShrink: 0,
    borderRadius: radius.pill, backgroundColor: colors.card, ...shadow.card,
  },
  pillOn: { ...glass.ink, backgroundColor: colors.ink },
  text: { fontSize: 14, fontWeight: '600', color: colors.text },
  textOn: { color: colors.onInk, fontWeight: '700' },
  // sayı küçük gri rozet; seçili hapta ink üstünde aynı ton (onInk), soluk dursun diye opaklık
  count: {
    fontSize: 12.5, fontWeight: '700', color: colors.muted, fontVariant: ['tabular-nums'],
    backgroundColor: colors.inset, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1, overflow: 'hidden', minWidth: 22, textAlign: 'center',
  },
  countOn: { color: colors.onInk, backgroundColor: 'transparent', opacity: 0.78 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.danger },
});
