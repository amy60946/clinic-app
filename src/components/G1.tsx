import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, glass } from '../theme';
import { tick } from '../lib/haptics';
import { useCountMode, setCountMode } from '../lib/countMode';
import type { G1Cell } from '../lib/g1';

// G1 mini sütun şeridi (kullanıcı kararı 15 Aralık 2026; her yerde aynı işaret: Gelişim › Özet penceresi, Rutin menüsü, rapor).
// Hücre listesi lib/g1.ts'ten (dayCells, markCells, weekCells). Gri zemin = planlı, yeşil dolgu = onay payı, boş zemin = %0,
// tabanda kısa çizgi = plansız, kesikli çerçeve = bugün (sayılmaz) ya da "bu hafta" (sürüyor). Hücreye dokununca şeridin altında
// tek satır kesin değer; ekran okuyucu tam cümleyi okur. Şerit dar yere sığmazsa hücre aralığı kendiliğinden daralır.
const SLOT = 17, BAR = 7, H = 13, GAP = 9, PADV = 5;

const gapsOf = (cells: G1Cell[]) => cells.reduce((n, c) => n + (c.gap ? GAP : 0), 0);
function useFit(cells: G1Cell[]) {
  const [w, setW] = useState(0);
  const gaps = gapsOf(cells);
  const slot = w > 0 && cells.length ? Math.max(8, Math.min(SLOT, Math.floor((w - gaps) / cells.length))) : SLOT;
  const onLayout = (e: { nativeEvent: { layout: { width: number } } }) => { const v = Math.floor(e.nativeEvent.layout.width); if (v && v !== w) setW(v); };
  return { slot, bar: slot >= 13 ? BAR : Math.max(4, slot - 4), onLayout, natural: cells.length * slot + gaps };
}

// Tek işaret (açıklama satırında da kullanılır)
export function G1Mark({ v, today, thisWeek, bar = BAR }: { v: number | null; today?: boolean; thisWeek?: boolean; bar?: number }) {
  if (today) return <View style={[st.track, st.dashed, { width: bar, borderColor: colors.g1Dash }]} />;
  if (v === null && !thisWeek) return <View style={[st.off, { width: bar }]} />;
  const fill = v === null ? 0 : v >= 1 ? H : v <= 0 ? 0 : Math.max(2, Math.round(v * H * 10) / 10);
  return (
    <View style={[st.track, { width: bar, backgroundColor: colors.g1Track }, thisWeek && st.dashed, thisWeek && { borderColor: colors.g1Dash }]}>
      {fill > 0 && <View style={{ height: fill, backgroundColor: colors.ok, borderRadius: fill >= H ? 2 : 1 }} />}
    </View>
  );
}

// Gün numaraları satırı (kısa dönem): şeritle aynı aralıklar; hafta sonu soluk, bugün kalın
export function G1Numbers({ cells, style }: { cells: G1Cell[]; style?: StyleProp<ViewStyle> }) {
  const f = useFit(cells);
  return (
    <View onLayout={f.onLayout} style={[st.row, style]} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      {cells.map((c) => (
        <Text key={c.key} style={[st.num, { width: f.slot, marginLeft: c.gap ? GAP : 0 }, c.weekend && { opacity: 0.55 }, c.today && st.numToday]} numberOfLines={1}>{c.num ?? ''}</Text>
      ))}
    </View>
  );
}

export function G1Strip({ cells, numbers, interactive = true, endCaption, style, testID }: {
  cells: G1Cell[];
  numbers?: boolean;         // üstte gün numaraları
  interactive?: boolean;     // false: dokunma yok (yalnız çizim; ekran okuyucu metni dışarıdan verilir)
  endCaption?: string;       // son hücrenin altında ("bu hafta")
  style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const f = useFit(cells);
  const [sel, setSel] = useState<string | null>(null);
  const picked = sel ? cells.find((c) => c.key === sel) : undefined;
  return (
    <View onLayout={f.onLayout} style={style} testID={testID}>
      {numbers && (
        <View style={st.row} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
          {cells.map((c) => (
            <Text key={c.key} style={[st.num, { width: f.slot, marginLeft: c.gap ? GAP : 0 }, c.weekend && { opacity: 0.55 }, c.today && st.numToday]} numberOfLines={1}>{c.num ?? ''}</Text>
          ))}
        </View>
      )}
      <View style={st.row}>
        {cells.map((c) => {
          const mark = <G1Mark v={c.v} today={c.today} thisWeek={c.thisWeek} bar={f.bar} />;
          const box = [st.slot, { width: f.slot, marginLeft: c.gap ? GAP : 0 }];
          if (!interactive) return <View key={c.key} style={box}>{mark}</View>;
          const on = sel === c.key;
          return (
            <Pressable key={c.key} onPress={() => { tick(); setSel(on ? null : c.key); }} accessibilityRole="button" accessibilityLabel={c.label}
              accessibilityState={{ selected: on }} hitSlop={{ top: 6, bottom: 6 }} style={box} testID="g1-cell">
              {mark}
              {on && <View style={[st.pick, { width: f.bar + 4 }]} />}
            </Pressable>
          );
        })}
      </View>
      {!!endCaption && <Text style={[st.end, { width: Math.max(f.natural, 60) }]} numberOfLines={1}>{endCaption}</Text>}
      {!!picked && <Text style={st.tip} accessibilityLiveRegion="polite" testID="g1-tip">{picked.tip}</Text>}
    </View>
  );
}

// "% | ½" tuşu: adım satırlarının sayı sütununun üstünde durur; seçim geneldir (lib/countMode)
export function CountToggle({ style }: { style?: StyleProp<ViewStyle> }) {
  const mode = useCountMode();
  const item = (m: 'pct' | 'frac', text: string, label: string) => (
    <Pressable onPress={() => { if (mode !== m) { tick(); setCountMode(m); } }} accessibilityRole="radio" accessibilityLabel={label}
      accessibilityState={{ checked: mode === m, selected: mode === m }} hitSlop={{ top: 8, bottom: 8 }} style={[st.togItem, mode === m && st.togOn]} testID={`count-${m}`}>
      <Text style={[st.togText, mode === m && { color: colors.onInk }]}>{text}</Text>
    </Pressable>
  );
  return (
    <View style={[st.tog, style]} accessibilityRole="radiogroup" accessibilityLabel="Sayı biçimi" testID="count-toggle">
      {item('pct', '%', 'Yüzde')}
      {item('frac', '½', 'Sayı')}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  slot: { alignItems: 'center', justifyContent: 'flex-end', paddingVertical: PADV, height: H + 2 * PADV },
  track: { height: H, borderRadius: 2, overflow: 'hidden', justifyContent: 'flex-end' },
  dashed: { borderWidth: 1, borderStyle: 'dashed' },
  off: { height: 2, borderRadius: 1, backgroundColor: colors.faint },
  pick: { position: 'absolute', bottom: 0, height: 2, borderRadius: 1, backgroundColor: colors.ink },
  num: { fontSize: 9, lineHeight: 12, textAlign: 'center', color: colors.muted, fontVariant: ['tabular-nums'] },
  numToday: { color: colors.text, fontWeight: '800', opacity: 1 },
  end: { fontSize: 10, lineHeight: 13, color: colors.text, fontWeight: '700', textAlign: 'right' },
  tip: { marginTop: 4, fontSize: 12, lineHeight: 16, color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
  tog: { flexDirection: 'row', ...glass.control, backgroundColor: colors.inset, borderRadius: 999, padding: 2 },
  togItem: { minWidth: 30, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  togOn: { ...glass.ink, backgroundColor: colors.ink },
  togText: { fontSize: 12.5, fontWeight: '700', color: colors.muted, fontVariant: ['tabular-nums'] },
});
