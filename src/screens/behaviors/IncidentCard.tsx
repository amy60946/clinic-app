// Dar ekranda (telefon ve iPad görünümü) olay kartı: olay tablosunun yerine, yatay kaydırma yok (kullanıcı geri bildirimi 7 Aralık 2026, C1–C2).
// 1. satır: gün + saat (davranış kaydında gün bölümü) · bildiren, sağda ölçüm ("3 kez", "Süre: 12 dk"). Sonra yalnız değeri olan alanlar:
// davranış (diğer olaylarda), "Önce:", "Sonra:" (ebeveynin uzmanın listesinden seçtiği, ince çerçeveli küçük çip; ebeveynin kendi
// yazdığı metin ardından, ikisi de varsa alt satırda; metin 2 satır, karta dokununca tamamı).
// Son satır küçük çipler: uygulanan strateji ve çocuğun tepkisi (davranış kaydında şiddet). Ses ve davranış hedefi varsa kartın içinde.
import React, { forwardRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radius, glass } from '../../theme';
import AbcVoice from '../../components/AbcVoice';
import { Incident, responseLabel, dayLabel, timeLabel } from '../../lib/behaviors';
import type { AbcEvent } from '../../lib/metrics';
import { abcWhen, cardMeasureText, choiceParts, ChoicePart } from '../../lib/behaviorRows';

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
    measure = cardMeasureText(i);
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
    v.choice ? (
      <View style={st.part}>
        <View style={st.partHead}>
          <Text style={st.lineLabel}>{label}</Text>
          <ChoiceChip text={v.choice} />
        </View>
        {!!v.note && <Text style={st.line} numberOfLines={clamp}>{v.note}</Text>}
      </View>
    ) : (
      <Text style={st.line} numberOfLines={clamp}>
        <Text style={st.lineLabel}>{label} </Text>
        {v.note}
      </Text>
    )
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

// Ebeveynin uzmanın listesinden (Tetikleyiciler / Sonuçlar) seçtiği seçenek: ince gri çerçeveli küçük çip. Olay kartında ve geniş tablodaki
// Öncül / Sonuç hücresinde aynı; ebeveynin kendi yazdığı metin bunun ardından düz yazı.
export function ChoiceChip({ text }: { text: string }) {
  return (
    <View style={st.choiceChip} accessible accessibilityLabel={`Listeden seçilen: ${text}`}>
      <Text style={st.choiceText}>{text}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1.5, borderColor: 'transparent', ...glass.card },
  hl: { backgroundColor: colors.amberBg, borderColor: colors.amber },
  inner: { paddingHorizontal: 12, paddingVertical: 10, gap: 4, minHeight: 44 },
  audio: { paddingHorizontal: 12, paddingBottom: 10, marginTop: -4 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  head: { flex: 1, minWidth: 0, fontSize: 12.5, color: colors.muted },
  day: { fontWeight: '700', color: colors.text },
  measure: { flexShrink: 0, fontSize: 14, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tag: { backgroundColor: colors.inset, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 0 },
  tagText: { fontSize: 11.5, fontWeight: '700', color: colors.ink },
  goal: { fontSize: 12, fontWeight: '600', color: colors.ink, flexShrink: 1 },
  behavior: { fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 19, flexShrink: 1 },
  line: { fontSize: 13.5, color: colors.text, lineHeight: 19, flexShrink: 1 },
  lineLabel: { color: colors.muted },
  part: { gap: 3 },
  partHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  choiceChip: { alignSelf: 'flex-start', flexShrink: 1, maxWidth: '100%', ...glass.control, backgroundColor: colors.inset, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  choiceText: { fontSize: 12.5, color: colors.text, lineHeight: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  chip: { ...glass.control, backgroundColor: colors.inset, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, maxWidth: '100%' },
  chipText: { fontSize: 12, color: colors.text, fontWeight: '600', flexShrink: 1 },
});
