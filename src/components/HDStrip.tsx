import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../theme';
import { tick } from '../lib/haptics';
import { NO_VALUE_DK, stripDayText, stripValue, stripUnit, stripCaption, type BehaviorStrip } from '../lib/behaviorStrip';
import { currentProps } from '../lib/a11y';

// HD1 hedef davranış gösterimi (kullanıcı kararı 15 Aralık 2026; çizim tools/tasarim-alternatif/hd/gen.py): büyük sayı + gün şeridi.
// Her gün bir sütun: sayımda her olay bir kutu (alttan üste, en çok 4; fazlası "+"), süre türünde sütun boyu dakika (0–30 dk sabit
// ölçek; uzunu tavanda + "+"); 0 → tabanda nokta ("Bugün olmadı"), kayıt yok → kısa açık gri çizgi, bugün → kesikli çerçeve
// (sayılmaz). Sütunlar nötr gri, kartlar arası aynı ölçek; renk yalnız etiket hapında. Dokununca şeridin altında günün değeri
// (G1 şeridiyle aynı davranış). Sayılar lib/behaviorStrip.ts'ten; burada hesap yok.
const SLOT = 17, BAR = 11, UNIT = 6, UGAP = 2, MAXU = 4, DUR_H = 32, DUR_MAX = 30, TODAY_H = 11, H = 42;   // bugün alçak: boyu en yüksek değer sanılıyordu

type Day = BehaviorStrip['days'][number];
const isWeekend = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); return w === 0 || w === 6; };

// Tek sütunun işareti (açıklama satırında da kullanılır: `mini`)
export function HDMark({ kind, v, today, bar = BAR, mini }: { kind: BehaviorStrip['kind']; v: number | null; today?: boolean; bar?: number; mini?: boolean }) {
  if (today) return <View style={[st.today, { width: bar, height: TODAY_H }]} />;
  if (v === null) return <View style={[st.none, { width: Math.max(5, bar - 4) }]} />;
  if (v <= 0) return <View style={st.zero} />;
  if (kind === 'dk') {
    const over = v > DUR_MAX;
    return (
      <View style={{ alignItems: 'center' }}>
        {over && !mini && <Text style={st.plus}>+</Text>}
        <View style={[st.dur, { width: bar, height: mini ? 11 : Math.max(4, Math.round((Math.min(v, DUR_MAX) / DUR_MAX) * DUR_H)) }]} />
      </View>
    );
  }
  const n = Math.min(MAXU, Math.max(1, Math.round(v)));
  return (
    <View style={{ alignItems: 'center', marginBottom: 2 }}>
      {v > MAXU && !mini && <Text style={st.plus} numberOfLines={1}>{v > 99 ? '99+' : Math.round(v)}</Text>}
      <View style={{ flexDirection: 'column-reverse', gap: UGAP }}>
        {Array.from({ length: n }, (_, i) => <View key={i} style={[st.unit, { width: bar }]} />)}
      </View>
    </View>
  );
}

export function HDStrip({ strip: s, interactive = true, style, testID }: { strip: Pick<BehaviorStrip, 'kind' | 'days' | 'today'>; interactive?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const n = s.days.length;
  const slot = w > 0 && n ? Math.max(9, Math.min(SLOT, Math.floor(w / n))) : SLOT;
  const bar = slot >= 15 ? BAR : Math.max(5, slot - 5);
  const picked = sel ? s.days.find((d) => d.date === sel) : undefined;
  const cell = (d: Day) => {
    const today = d.date === s.today;
    const mark = <HDMark kind={s.kind} v={d.v} today={today} bar={bar} />;
    if (!interactive) return <View key={d.date} style={[st.slot, { width: slot }]}>{mark}</View>;
    const on = sel === d.date;
    return (
      <Pressable key={d.date} onPress={() => { tick(); setSel(on ? null : d.date); }} accessibilityRole="button" accessibilityLabel={stripDayText(s, d)}
        {...currentProps(on)} hitSlop={{ top: 6, bottom: 14 }} style={[st.slot, { width: slot }]} testID="hd-cell">
        {mark}
        {on && <View style={[st.pick, { width: bar + 4 }]} />}
      </Pressable>
    );
  };
  return (
    <View onLayout={(e) => { const v = Math.floor(e.nativeEvent.layout.width); if (v && v !== w) setW(v); }} style={style} testID={testID}>
      <View style={[st.cols, { width: n * slot }]}>{s.days.map(cell)}</View>
      <View style={st.row} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
        {s.days.map((d) => (
          <Text key={d.date} style={[st.num, { width: slot }, isWeekend(d.date) && { opacity: 0.55 }, d.date === s.today && st.numToday]} numberOfLines={1}>{Number(d.date.slice(8, 10))}</Text>
        ))}
      </View>
      {!!picked && <Text style={st.tip} accessibilityLiveRegion="polite" testID="hd-tip">{stripDayText(s, picked)}</Text>}
    </View>
  );
}

// Sağdaki büyük sayı + birim ("5" / "olay · 14 gün"; süre türünde "7,3 dk" / "ort. · 14 gün")
export function HDValue({ strip: s, align = 'right', big }: { strip: BehaviorStrip; align?: 'left' | 'right'; big?: boolean }) {
  return (
    <View style={{ alignItems: align === 'right' ? 'flex-end' : 'flex-start' }}>
      <Text style={[st.big, big && st.bigger]}>{stripValue(s)}</Text>
      <Text style={st.small}>{stripUnit(s)}</Text>
    </View>
  );
}

const TAG_FG = { good: colors.ok, bad: colors.danger, neutral: colors.muted };
const TAG_BG = { good: colors.okBg, bad: colors.dangerBg, neutral: colors.inset };
// "önceki 14 gün 9 → son 14 gün 5 · 2 gün kayıt yok" + ayrı satırda etiket hapı (etiket yoksa hap yok)
export function HDCaption({ strip: s }: { strip: BehaviorStrip }) {
  return (
    <View style={{ gap: 6, alignItems: 'flex-start' }}>
      <Text style={st.cap}>{stripCaption(s)}</Text>
      {!!s.tag && !!s.tone && (
        <View style={[st.tag, { backgroundColor: TAG_BG[s.tone] }]} testID="hd-tag"><Text style={[st.tagText, { color: TAG_FG[s.tone] }]} numberOfLines={1}>{s.tag}</Text></View>
      )}
    </View>
  );
}

// Açılan penceredeki kısa açıklama satırı
// times: sıklık türü; kutu kayıt değil, ebeveynin yazdığı "kaç kez"
export function HDLegend({ kind, today, times }: { kind: BehaviorStrip['kind']; today?: boolean; times?: boolean }) {
  const unit = times ? 'her kutu 1 kez (ebeveynin yazdığı sayı)' : 'bir olay';
  const item = (mark: React.ReactNode, text: string) => (
    <View key={text} style={st.legItem}>
      <View style={st.legMark}>{mark}</View>
      <Text style={st.legText}>{text}</Text>
    </View>
  );
  return (
    <View style={st.legend} accessible accessibilityLabel={`Açıklama: ${kind === 'dk' ? 'sütun boyu dakika, en çok 30' : times ? unit : 'her kutu bir olay'}${kind === 'n' ? '; 4\'ten çoksa üstünde toplam sayı' : ''}; nokta "Bugün olmadı", 0 olay; kısa çizgi ${kind === 'dk' ? NO_VALUE_DK : 'kayıt yok'}${today === false ? '' : '; kesikli çerçeve bugün, sayılmaz'}.`}>
      {kind === 'dk' ? item(<HDMark kind="dk" v={10} mini />, 'süre: boy = dakika') : item(<HDMark kind="n" v={1} />, unit)}
      {item(<HDMark kind={kind} v={0} />, '"Bugün olmadı" · 0 olay')}
      {item(<HDMark kind={kind} v={null} />, kind === 'dk' ? NO_VALUE_DK : 'kayıt yok')}
      {today !== false && item(<HDMark kind={kind} v={null} today mini />, 'bugün, sayılmaz')}
    </View>
  );
}

const st = StyleSheet.create({
  cols: { flexDirection: 'row', alignItems: 'flex-end', height: H, borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', marginTop: 3 },
  slot: { height: H, alignItems: 'center', justifyContent: 'flex-end' },
  unit: { height: UNIT, borderRadius: 2, backgroundColor: colors.hdBar },
  dur: { borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: colors.hdBar },
  zero: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.hdBar, marginBottom: 1 },
  none: { height: 2, borderRadius: 1, backgroundColor: colors.g1Track, marginBottom: 4 },
  today: { borderWidth: 1.2, borderStyle: 'dashed', borderColor: colors.g1Dash, borderRadius: 3, marginBottom: 1 },
  plus: { fontSize: 9, lineHeight: 9, fontWeight: '800', color: colors.muted, marginBottom: 1 },
  pick: { position: 'absolute', bottom: -1, height: 2, borderRadius: 1, backgroundColor: colors.ink },
  num: { fontSize: 9, lineHeight: 12, textAlign: 'center', color: colors.muted, fontVariant: ['tabular-nums'] },
  numToday: { color: colors.text, fontWeight: '800', opacity: 1 },
  tip: { marginTop: 4, fontSize: 12, lineHeight: 16, color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
  big: { fontSize: 24, fontWeight: '700', color: colors.text, lineHeight: 28, fontVariant: ['tabular-nums'] },
  bigger: { fontSize: 30, lineHeight: 34, fontWeight: '800' },
  small: { fontSize: 11.5, color: colors.muted, lineHeight: 16 },
  cap: { fontSize: 12.5, color: colors.muted, lineHeight: 17, fontVariant: ['tabular-nums'] },
  tag: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  tagText: { fontSize: 11.5, fontWeight: '700', lineHeight: 16 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  legItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legMark: { width: 14, height: 14, alignItems: 'center', justifyContent: 'center' },
  legText: { fontSize: 11.5, color: colors.muted, lineHeight: 16 },
});
