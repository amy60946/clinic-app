// Dar ekranda (telefon ve iPad görünümü) olay kartı: olay tablosunun yerine, yatay kaydırma yok (kullanıcı geri bildirimi 7 Aralık 2026, C1–C2).
// 1. satır: gün + saat (davranış kaydında gün bölümü) · bildiren, sağda ölçüm ("3 kez", "12 dk"). Sonra yalnız değeri olan alanlar:
// davranış (diğer olaylarda), "Önce:", "Sonra:" (ebeveynin seçimi kalın, yazdığı metin ardından; 2 satır, karta dokununca tamamı).
// Son satır küçük çipler: uygulanan strateji ve çocuğun tepkisi (davranış kaydında şiddet). Ses ve davranış hedefi varsa kartın içinde.
import React, { forwardRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radius } from '../../theme';
import AbcVoice from '../../components/AbcVoice';
import { Incident, responseLabel, dayLabel, timeLabel } from '../../lib/behaviors';
import type { AbcEvent } from '../../lib/metrics';
import { abcWhen, measureText, choiceParts, ChoicePart } from '../../lib/behaviorRows';

type Props =
  | { kind: 'incident'; incident: Incident; showBehavior?: boolean; hl?: boolean }
  | { kind: 'abc'; abc: AbcEvent; reporter: string; goal: string | null; hl?: boolean };

const IncidentCard = forwardRef<View, Props>(function IncidentCard(p, ref) {
  const [open, setOpen] = useState(false);
  let head: string, reporter: string, measure = '', behavior = '', before: ChoicePart | null, after: ChoicePart | null;
  let chips: string[] = [];
  if (p.kind === 'incident') {
    const i = p.incident;
    head = `${dayLabel(i.occurred_at)} · ${timeLabel(i.occurred_at)}`;
    reporter = i.reporter_name?.trim() || 'Ebeveyn';
    measure = measureText(i);
    if (p.showBehavior) behavior = (i.other_behavior || i.behavior_title || '').trim();
    before = choiceParts(i.antecedent_choice, i.antecedent);
    after = choiceParts(i.consequence_choice, i.consequence);
    chips = [i.strategy?.trim() ? i.strategy.trim() : 'Strateji: hiçbiri'];
    if (i.response != null) chips.push(`Tepki: ${responseLabel(i.response)} ${i.response}/5`);
  } else {
    const e = p.abc;
    head = `${dayLabel(e.occurred_at)} · ${abcWhen(e)}`;
    reporter = p.reporter || 'Ebeveyn';
    behavior = e.behavior?.trim() ?? '';
    before = choiceParts(null, e.antecedent);
    after = choiceParts(null, e.consequence);
    chips = [`Şiddet ${e.intensity}/5 (ebeveyn)`];
  }
  const clamp = before || after ? (open ? undefined : 2) : undefined;
  const part = (label: string, v: ChoicePart | null) => v && (
    <Text style={st.line} numberOfLines={clamp}>
      <Text style={st.lineLabel}>{label} </Text>
      {!!v.choice && <Text style={st.choice}>{v.choice}</Text>}
      {!!v.choice && !!v.note && ' · '}
      {v.note}
    </Text>
  );
  const body = (
    <>
      <View style={st.top}>
        <Text style={st.head} numberOfLines={1}>
          <Text style={st.day}>{head}</Text> · {reporter}
        </Text>
        {!!measure && <Text style={st.measure}>{measure}</Text>}
      </View>
      {p.kind === 'abc' && (
        <View style={st.tagRow}>
          <View style={st.tag}><Text style={st.tagText}>Davranış kaydı</Text></View>
          {!!p.goal && <Text style={st.goal} numberOfLines={1}>Davranış hedefi: {p.goal}</Text>}
        </View>
      )}
      {!!behavior && <Text style={st.behavior}>{behavior}</Text>}
      {part('Önce:', before)}
      {part('Sonra:', after)}
      <View style={st.chips}>
        {chips.map((c) => <View key={c} style={st.chip}><Text style={st.chipText}>{c}</Text></View>)}
      </View>
    </>
  );
  const audio = p.kind === 'abc' && !!p.abc.audio_path ? <AbcVoice path={p.abc.audio_path} durationMs={p.abc.duration_ms} compact /> : null;
  return (
    <View ref={ref} style={[st.card, p.hl && st.hl]} testID="incident-card">
      {before || after ? (
        <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }}
          accessibilityLabel={`${head}, ${reporter}${measure ? `, ${measure}` : ''}`} accessibilityHint={open ? 'Kısalt' : 'Tamamını göster'}
          style={({ pressed }) => [st.inner, pressed && { opacity: 0.75 }]}>
          {body}
        </Pressable>
      ) : <View style={st.inner}>{body}</View>}
      {audio && <View style={st.audio}>{audio}</View>}
    </View>
  );
});
export default IncidentCard;

const st = StyleSheet.create({
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, borderRadius: 10 },
  hl: { backgroundColor: colors.medium.bg, borderColor: colors.navy },
  inner: { paddingHorizontal: 12, paddingVertical: 10, gap: 4, minHeight: 44 },
  audio: { paddingHorizontal: 12, paddingBottom: 10, marginTop: -4 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  head: { flex: 1, minWidth: 0, fontSize: 12.5, color: colors.muted },
  day: { fontWeight: '700', color: colors.navy },
  measure: { flexShrink: 0, fontSize: 14, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tag: { backgroundColor: colors.today, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 0 },
  tagText: { fontSize: 11.5, fontWeight: '700', color: '#2C4A9A' },
  goal: { fontSize: 12, fontWeight: '600', color: '#2C4A9A', flexShrink: 1 },
  behavior: { fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 19, flexShrink: 1 },
  line: { fontSize: 13.5, color: colors.text, lineHeight: 19, flexShrink: 1 },
  lineLabel: { color: colors.muted },
  choice: { fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  chip: { backgroundColor: '#F2F4F7', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, maxWidth: '100%' },
  chipText: { fontSize: 12, color: colors.text, fontWeight: '600', flexShrink: 1 },
});
