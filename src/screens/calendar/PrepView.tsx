import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import { SmallButton } from '../../components/ui';
import { buildTrend, type TSession } from '../../lib/trendCore';
import { buildPrep, type PrepReport, type PrepRow } from '../../lib/prepCore';
import { getTrendSource, loadPrepExtra, loadSampleSource, SAMPLE_PREP } from '../../lib/trendData';
import { buildPrepDocument } from '../../lib/trendHtml';
import { TagChip, Details } from '../client/report/TrendView';
import { printReport } from '../../lib/printHtml';
import { track } from '../../lib/track';
import { errorText } from '../../lib/errors';
import type { AbcEvent } from '../../lib/metrics';

// Rapor 2 · Seans öncesi hazırlık (ortak sozlesme/rapor.md §4): seans ayrıntısı › Hazırlık'ın yerine geçer (karar 6).
// Yalnız uzman okur, aileye gitmez. Bir dakikada okunsun: özet, en çok 3 kart (sayı yok), durum tablosu, hatırlatıcılar.
export default function PrepView({ linkId, childId, child, session, sessions, abc, today, sample, onOpenReport }: {
  linkId: string; childId: string; child: string; session: { id?: string; starts_at: string } | null; sessions: TSession[];
  abc: AbcEvent[]; today: string; sample?: boolean; onOpenReport?: () => void;
}) {
  const [p, setP] = useState<PrepReport | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const src = sample ? await loadSampleSource(today) : await getTrendSource(linkId, childId, today, abc);
        const all = sessions.length ? sessions : src.sessions;
        const extra = sample ? { ...SAMPLE_PREP, now: new Date().toISOString(), session } : await loadPrepExtra(linkId, all, session);
        const input = { ...src, sessions: all, today, weeks: 12, child };
        const prep = buildPrep(input, extra, buildTrend(input));
        if (!live) return;
        setP(prep);
        track('prep.open', { cards: prep.cards.length });
      } catch (e) {
        if (live) setErr(errorText(e));
      }
    })();
    return () => { live = false; };
  }, [linkId, childId, today, session?.starts_at, sessions.length, sample]); // eslint-disable-line react-hooks/exhaustive-deps

  const { width } = useWindowDimensions();
  const narrow = width <= 560;
  const [busy, setBusy] = useState(false);
  const print = async () => {
    if (!p) return;
    setBusy(true);
    try { track('report.print', { report: 'prep', view: 'u' }); await printReport(buildPrepDocument(p, `Seans öncesi hazırlık · ${child}`)); } finally { setBusy(false); }
  };

  if (err) return <Text style={st.small}>{err}</Text>;
  if (!p) return <ActivityIndicator color={colors.navy} style={{ marginTop: 20 }} />;
  return (
    <View style={{ gap: 14 }}>
      <View style={st.summary}>
        {p.summary.map((x) => <Text key={x} style={st.summaryText}>{x}</Text>)}
      </View>

      {p.cards.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={st.h}>Bakılacak konular</Text>
          {p.cards.map((c, i) => (
            <View key={`${c.kind}-${c.title}`} style={st.card}>
              <View style={st.cardHead}>
                <View style={st.num}><Text style={st.numText}>{i + 1}</Text></View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={st.cardTitle}>{c.title}</Text>
                  <Text style={st.small}>{c.sub}</Text>
                </View>
                <TagChip tag={c.tag} />
              </View>
              <Text style={st.small}>
                {`Sayılar: durum tablosu, satır ${c.rows.length > 1 ? `${c.rows[0]}–${c.rows[c.rows.length - 1]}` : c.rows[0]}`}
                {c.link ? ' · ' : ''}
                {c.link && (onOpenReport ? <Text style={st.link} onPress={onOpenReport} accessibilityRole="link">{c.link}</Text> : c.link)}
              </Text>
              <Text style={st.body}><Text style={st.kicker}>Soru · </Text>{c.question}</Text>
              <Text style={st.body}><Text style={st.kicker}>Seanstan sonra · </Text>{c.after}</Text>
            </View>
          ))}
        </View>
      )}

      {(p.rows.length > 0 || p.others.length > 0) && (
        <View style={{ gap: 8 }}>
          <Text style={st.h}>Durum tablosu</Text>
          <View style={st.table}>
            <View style={[st.tr, st.trHead]}>
              <Text style={[st.th, { flex: 1, textAlign: 'left' }]}>Ölçüm</Text>
              <Text style={[st.th, st.col]} numberOfLines={1}>{`Son ${p.days} gün`}</Text>
              <Text style={[st.th, st.col]} numberOfLines={1}>{`Önceki ${p.days}\u00a0gün`}</Text>
              {!narrow && <Text style={[st.th, st.colTag, { textAlign: 'left' }]}>Yön</Text>}
            </View>
            {p.rows.length > 0 && <Text style={st.group}>Bakılacak konular</Text>}
            {p.rows.map((r) => <Row key={`r${r.n}`} r={r} narrow={narrow} />)}
            {p.others.length > 0 && <Text style={st.group}>{p.rows.length ? 'Öteki hedef davranışlar ve rutinler' : 'Hedef davranışlar ve rutinler'}</Text>}
            {p.others.map((r) => <Row key={`o${r.label}`} r={r} narrow={narrow} />)}
          </View>
          <Text style={st.small}>{p.note}</Text>
        </View>
      )}

      {p.reminders.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={st.h}>Hatırlatıcılar</Text>
          {p.reminders.map((r) => (
            <View key={r.text} style={[st.reminder, r.private && st.private]}>
              <Ionicons name={r.private ? 'lock-closed-outline' : 'notifications-outline'} size={15} color={r.private ? '#7A5600' : colors.navy} style={{ marginTop: 2 }} />
              <Text style={[st.body, { flex: 1 }]}>{r.text}{r.private ? <Text style={st.privTag}>  · yalnız sen</Text> : null}</Text>
            </View>
          ))}
        </View>
      )}

      <Details details={[{ lines: p.details }]} />
      <View style={st.foot}>
        <Text style={[st.small, { flex: 1 }]}>{p.footer}</Text>
        {Platform.OS === 'web' && <SmallButton label="Yazdır" onPress={print} busy={busy} />}
      </View>
    </View>
  );
}

function Row({ r, narrow }: { r: PrepRow; narrow: boolean }) {
  return (
    <View style={st.rowWrap}>
      <View style={st.tr}>
        <Text style={[st.td, { flex: 1 }]} numberOfLines={2}>{r.n !== null ? <Text style={st.rowNum}>{`${r.n}  `}</Text> : null}{r.label}</Text>
        <Text style={[st.td, st.col, st.numCell]}>{r.now}</Text>
        <Text style={[st.td, st.col, st.numCell]}>{r.prev}</Text>
        {!narrow && <View style={st.colTag}><TagChip tag={r.tag} /></View>}
      </View>
      {narrow && <View style={{ alignItems: 'flex-start', paddingBottom: 6 }}><TagChip tag={r.tag} /></View>}
    </View>
  );
}

const st = StyleSheet.create({
  summary: { backgroundColor: '#EEF1FA', borderRadius: radius.md, padding: 14, gap: 6 },
  summaryText: { fontSize: 14.5, color: colors.navy, lineHeight: 21, fontWeight: '600' },
  h: { fontSize: 13, fontWeight: '800', color: colors.navy, letterSpacing: 0.3 },
  card: { backgroundColor: '#fff', borderRadius: radius.md, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.line },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#fff', fontWeight: '800', fontSize: 12.5 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.navy },
  kicker: { fontWeight: '800', color: colors.navy },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 18 },
  link: { color: colors.navy, textDecorationLine: 'underline', fontWeight: '600' },
  table: { backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingBottom: 4 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  trHead: { borderBottomWidth: 1, borderBottomColor: colors.line, minHeight: 36 },
  rowWrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  th: { fontSize: 11.5, fontWeight: '700', color: colors.muted, textAlign: 'right' },
  td: { fontSize: 13.5, color: colors.text },
  col: { width: 88, textAlign: 'right' },
  numCell: { fontVariant: ['tabular-nums'] } as object,
  colTag: { width: 170, alignItems: 'flex-start', paddingLeft: 10 },
  rowNum: { fontWeight: '800', color: colors.navy },
  group: { fontSize: 12, fontWeight: '700', color: colors.navy, paddingTop: 10, paddingBottom: 2 },
  reminder: { flexDirection: 'row', gap: 8, backgroundColor: '#fff', borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.line },
  private: { backgroundColor: '#FBF7EF', borderColor: '#EADFC9' },
  privTag: { fontSize: 12, color: '#7A5600', fontWeight: '700' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
