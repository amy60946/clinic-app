// Ev Rutinleri › "Rutin analizi · son 12 hafta" (kullanıcı isteği 7 Aralık 2026, madde 16; ortak sozlesme/rapor.md §3.3b).
// Eski "Oranlar"ın ham listelerinin yerinde dört kapalı satır (Beceri alanı · Motive etme zorluğu · "Yapamam" nedenleri ·
// Ebeveynin onaylamadıkları): kapalıyken başlık, etiket ve tek sayı; açılınca Bulgu / Öneri, kısa satırlar ve (ret bölümünde)
// ebeveynin son notları. Aynı anda biri açık. Kayıt azken yerinde "Örnek gösterim". Hesap src/lib/routineInsights.ts.
import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import type { ClientCtx } from './ClientScreen';
import { EvalAdvice } from './report/TrendView';
import SampleFold from '../../components/SampleFold';
import { routineInsights, sampleInsights, type Section, type InsightKey } from '../../lib/routineInsights';
import { TAG_FG } from '../../lib/trendCharts';
import { shortDate } from '../../lib/trendText';
import { track } from '../../lib/track';

const tagColor = (good: boolean | null) => (good === null ? TAG_FG.same : good ? TAG_FG.good : TAG_FG.bad);

function Body({ s }: { s: Section }) {
  return (
    <View style={st.body}>
      <EvalAdvice evaluation={s.evaluation} advice={s.advice} />
      {s.rows.length > 0 && (
        <View style={st.rows}>
          {s.rows.map((r, i) => (
            <View key={`${r.label}-${i}`} style={st.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.rowLabel} numberOfLines={2}>{r.label}</Text>
                {!!r.note && <Text style={st.rowNote} numberOfLines={1}>{r.note}</Text>}
              </View>
              <Text style={st.rowValue}>{r.value}</Text>
            </View>
          ))}
        </View>
      )}
      {!!s.notes?.length && (
        <View style={{ gap: 4 }}>
          <Text style={st.kicker}>Ebeveynin notları</Text>
          {s.notes.map((n, i) => (
            <Text key={`${n.date}-${i}`} style={st.note}>
              <Text style={st.noteMeta}>{`${shortDate(n.date)} · ${n.step}: `}</Text>{n.text}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export default function RoutineInsights({ ctx }: { ctx: ClientCtx }) {
  const { data, today } = ctx;
  const res = useMemo(() => routineInsights(data.tasks, data.completions, today), [data.tasks, data.completions, today]);
  const sample = useMemo(() => sampleInsights(), []);
  const [open, setOpen] = useState<InsightKey | null>(null);
  const toggle = (k: InsightKey) => {
    const v = open !== k;
    track('routine.insight', { key: k, open: v });
    setOpen(v ? k : null);
  };
  return (
    <View style={st.wrap}>
      <Text style={st.heading}>{`Rutin analizi · son ${res.weeks} hafta`}</Text>
      <View style={st.card}>
        {res.sections.map((s, i) => {
          const isOpen = open === s.key;
          const tag = s.enough ? s.tag : null;
          return (
            <View key={s.key} style={i > 0 && st.divider}>
              <Pressable testID="insight-row" onPress={() => toggle(s.key)} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
                accessibilityLabel={`${s.title}${s.enough ? `, ${s.headline} ${s.headlineNote}` : ''}${tag ? `, ${tag.text}` : ''}`}
                style={st.head}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.title} numberOfLines={2}>{s.title}</Text>
                  {tag && <Text style={[st.tag, { color: tagColor(tag.good) }]} numberOfLines={1}>{tag.text}</Text>}
                </View>
                {s.enough && (
                  <View style={st.headline}>
                    <Text style={st.headlineText} numberOfLines={1}>{s.headline}</Text>
                    {!!s.headlineNote && <Text style={st.headlineNote} numberOfLines={1}>{s.headlineNote}</Text>}
                  </View>
                )}
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
              </Pressable>
              {isOpen && (s.enough ? <Body s={s} /> : (
                <View style={st.body}>
                  <SampleFold where="routine_insights" note={s.need} bare>
                    <Body s={sample.sections.find((x) => x.key === s.key)!} />
                  </SampleFold>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { marginTop: 22, gap: 8 },
  heading: { fontSize: 13, fontWeight: '700', color: colors.navy },
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingHorizontal: 16 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 10 },
  title: { fontSize: 14, fontWeight: '600', color: colors.text },
  tag: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  headline: { alignItems: 'flex-end', maxWidth: '45%' },
  headlineText: { fontSize: 15, fontWeight: '700', color: colors.text },
  headlineNote: { fontSize: 11.5, color: colors.muted, flexShrink: 1 },
  body: { gap: 12, paddingBottom: 14 },
  rows: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowLabel: { fontSize: 13, color: colors.text },
  rowNote: { fontSize: 11.5, color: colors.muted, marginTop: 1 },
  rowValue: { fontSize: 13, fontWeight: '700', color: colors.text },
  kicker: { fontSize: 12, fontWeight: '800', color: colors.navy, letterSpacing: 0.3 },
  note: { fontSize: 13, color: colors.text, lineHeight: 18 },
  noteMeta: { color: colors.muted },
});
