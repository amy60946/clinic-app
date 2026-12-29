import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, View, Text, Pressable, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { reportExport } from '../../lib/access';
import { colors, radius, glass } from '../../theme';
import { ReadError, SmallButton } from '../../components/ui';
import { buildTrend, type TSession, type Detail, type Tag } from '../../lib/trendCore';
import { routineBoard } from '../../lib/routineCards';
import { trendTopics, hasLine, type Topic } from '../../lib/topics';
import TopicCard from '../../components/TopicCard';
import { buildPrep, type PrepReport } from '../../lib/prepCore';
import { getTrendSource, loadPrepExtra, loadSampleSource, SAMPLE_PREP } from '../../lib/trendData';
import { buildPrepDocument } from '../../lib/trendHtml';
import { Details } from '../client/report/TrendView';
import { printReport } from '../../lib/printHtml';
import { track } from '../../lib/track';
import { errorText } from '../../lib/errors';
import { useCached } from '../../lib/cached';

const NO_TOPICS = new Map<string, Topic>();
import type { AbcEvent } from '../../lib/metrics';

// Rapor 2 · Seans öncesi hazırlık (ortak sozlesme/rapor.md §4): seans ayrıntısı › Hazırlık'ın yerine geçer (karar 6).
// Yalnız uzman okur, aileye gitmez. Bir dakikada okunsun diye üç sabit blok, her seansta aynı sırada (kullanıcı seçimi
// 2 Aralık 2026 "H1"): BAK (konu, son dönemin değeri, yön), SOR (en çok üç soru; "+ Gündem" soruyu seans gündemine ekler),
// HATIRLA (son seans notu, bekleyen öneri, ailenin isteği). Tam durum tablosu ve "seanstan sonra" satırları Ayrıntı'da kapalı.
export default function PrepView({ linkId, childId, child, session, sessions, abc, today, sample, onOpenReport, agenda, onAddAgenda, onTopic }: {
  linkId: string; childId: string; child: string; session: { id?: string; starts_at: string } | null; sessions: TSession[];
  abc: AbcEvent[]; today: string; sample?: boolean; onOpenReport?: () => void;
  agenda?: string[]; onAddAgenda?: (text: string) => void;   // seans gündemi (yoksa "+ Gündem" görünmez)
  onTopic?: (id: string) => void;                            // Bak satırına dokununca konunun 12 haftalık bölümü (seans penceresinin içinde)
}) {
  // Rapor kaynağı ve hatırlatıcılar birlikte okunur (seanslar elimizdeyse), sonuç bellekte ("Moyo Mercek: G2"): Hazırlık'a yeniden
  // dönünce beklemeden görünür, yenisi arkada hesaplanır
  const key = `${sample ? 'prep:sample' : `client:${linkId}`}|prep|${session?.id ?? ''}|${session?.starts_at ?? ''}|${today}|${sessions.length}`;
  const built = useCached<{ p: PrepReport; topics: Map<string, Topic>; lost: boolean }>(key, async () => {
    const srcP = sample ? loadSampleSource(today) : getTrendSource(linkId, childId, today, abc);
    const extraP = sample ? null : sessions.length ? loadPrepExtra(linkId, sessions, session) : srcP.then((src) => loadPrepExtra(linkId, src.sessions, session));
    extraP?.catch(() => {});   // hata aşağıda await ile gelir
    const src = await srcP;
    const all = sessions.length ? sessions : src.sessions;
    const extra = extraP ? await extraP : { ...SAMPLE_PREP, now: new Date().toISOString(), session };
    const input = { ...src, sessions: all, today, weeks: 12, child };
    const trend = buildTrend(input);
    const prep = buildPrep(input, extra, trend);
    return { p: prep, lost: 'lost' in extra && !!extra.lost, topics: new Map(trendTopics(trend, routineBoard(src.tasks, src.completions, trend, today)).all.map((x) => [x.id, x])) };
  });
  const p = built.data?.p ?? null;
  const topics = built.data?.topics ?? NO_TOPICS;
  const err = !built.data && built.error ? errorText(built.error) : null;
  const opened = useRef(false);
  useEffect(() => {
    if (!p || opened.current) return;
    opened.current = true;
    track('prep.open', { cards: p.cards.length });
  }, [p]);

  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const print = async () => {
    if (!p) return;
    setBusy(true);
    try { if (!sample) await reportExport(linkId, 'print'); track('report.print', { report: 'prep', view: 'u' }); await printReport(buildPrepDocument(p, `Seans öncesi hazırlık · ${child}`)); } catch (e) { Alert.alert('Yazdırılamadı', errorText(e)); } finally { setBusy(false); }
  };

  if (err) return <Text style={st.small}>{err}</Text>;
  if (!p) return <ActivityIndicator color={colors.ink} style={{ marginTop: 20 }} />;
  const shown = p.look.filter((l) => l.open || more);
  const hidden = p.look.length - p.look.filter((l) => l.open).length;
  // Ayrıntı: tam tablo, yön eşikleri, "seanstan sonra" satırları ve sayım cümleleri
  const table = [...p.rows, ...p.others];
  const details: Detail[] = [
    ...(table.length ? [{ title: 'Durum tablosu', lines: [p.note], table: { columns: ['Ölçüm', `Son ${p.days} gün`, `Önceki ${p.days} gün`, 'Yön'], rows: table.map((r) => [r.label, r.now, r.prev, r.tag.text]) } }] : []),
    ...(p.ask.length ? [{ title: 'Seanstan sonra', lines: p.ask.map((q) => `${q.title}: ${q.after}`) }] : []),
    ...(p.details.length ? [{ title: 'Sayımlar', lines: p.details }] : []),
  ];
  return (
    <View style={{ gap: 12 }}>
      {/* BAK */}
      <View style={st.kRow}>
        <Text style={st.k}>{`BAK · son ${p.days} gün`}</Text>
        <Text style={st.kSub}>{`önceki ${p.days} güne göre`}</Text>
      </View>
      {/* Bak satırları uygulamadaki ortak konu kartıyla (TopicCard): ad, son dönemin değeri, yön; hedef davranışın ya da rutinin
          bütünü olan satırda 12 haftalık küçük çizgi de var ve dokununca o konunun bölümü açılır (kullanıcı kararı 7 Aralık 2026) */}
      <View style={[st.card, { padding: 0, overflow: 'hidden' }]}>
        {p.look.length === 0 && <Text style={[st.body, { padding: 14 }]}>{p.empty ? 'Son seanstan bu yana kayıt yok.' : 'Bu dönemde öne çıkan konu yok.'}</Text>}
        {shown.map((l, i) => {
          const base = l.ref ? topics.get(l.ref) : undefined;
          const tag: Tag = { dir: l.good === null ? 'same' : 'up', good: l.good, text: l.change };
          const topic: Topic = base
            ? { ...base, routine: undefined, title: l.name, value: l.value, valueNote: `son ${p.days} gün`, change: '', tag, good: l.good, label: `${l.name}, son ${p.days} gün ${l.value}, ${l.change}` }
            : { id: `look:${i}`, kind: 'behavior', ref: '', title: l.name, sub: '', value: l.value, valueNote: `son ${p.days} gün`, series: [], scale: 'max', change: null, weeks: 12, tag, good: l.good,
                label: `${l.name}, son ${p.days} gün ${l.value}, ${l.change}` };
          return (
            <View key={`${l.name}-${i}`} style={i > 0 && st.lookLine}>
              {/* hedef davranışın bütünü: HD1 kartı (sayı ve şerit son 14 gün, kartla aynı kaynak); Bak'ın kendi değişim satırı altında */}
              {base?.kind === 'behavior' && base.strip ? (
                <TopicCard flat topic={{ ...base, title: l.name, stage: undefined }} note={{ text: `Son ${p.days} gün: ${l.value} · ${l.change}`, good: l.good }}
                  accessory={onTopic ? 'forward' : 'none'} onPress={onTopic ? () => onTopic(base.id) : undefined} testID="prep-look" />
              ) : (
              <TopicCard flat topic={topic} line={!!base && hasLine(base)} sample={false} accessory={base && onTopic ? 'forward' : 'none'}
                onPress={base && onTopic ? () => onTopic(base.id) : undefined} testID="prep-look" />
              )}
            </View>
          );
        })}
        {hidden > 0 && (
          <Pressable onPress={() => setMore(!more)} accessibilityRole="button" aria-expanded={more} hitSlop={6} style={[st.more, { paddingBottom: 10, minHeight: 44 }]}>
            <Text style={st.moreText}>{more ? 'Daha az göster' : `+ ${hidden} konu: değişmedi ya da az veri`}</Text>
            <Ionicons name={more ? 'chevron-up' : 'chevron-down'} size={14} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* SOR: üç blok her seansta aynı sırada; soru yoksa bunu söyler (rapor.md §4.3) */}
      <Text style={st.k}>SOR · bu seansta</Text>
      <View style={[st.card, { gap: 10 }]}>
        {p.ask.length === 0 && <Text style={[st.body, { color: colors.muted }]}>{p.empty ? 'Kayıt olmadığı için soru yok.' : 'Bu dönemde öne çıkan konu yok.'}</Text>}
        {p.ask.map((q, i) => {
              const added = !!agenda?.includes(q.text);
              return (
                <View key={q.text} style={st.ask}>
                  <View style={st.num}><Text style={st.numText}>{i + 1}</Text></View>
                  <Text style={[st.body, { flex: 1 }]}>{q.text}</Text>
                  {onAddAgenda && (added ? (
                    <View style={st.added} accessibilityLabel="Gündemde"><Ionicons name="checkmark" size={13} color={colors.ok} /><Text style={st.addedText}>Gündemde</Text></View>
                  ) : (
                    <Pressable onPress={() => { track('prep.agenda_add', { n: i + 1 }); onAddAgenda(q.text); }} accessibilityRole="button"
                      accessibilityLabel={`Gündeme ekle: ${q.text}`} hitSlop={8} style={st.add}>
                      <Text style={st.addText}>+ Gündem</Text>
                    </Pressable>
                  ))}
                </View>
              );
            })}
      </View>

      {/* HATIRLA */}
      <Text style={st.k}>HATIRLA</Text>
      <View style={st.note}>
        {built.data?.lost && <ReadError text="Hatırlatıcıların bir kısmı okunamadı." onRetry={() => { built.reload(); }} />}
        {p.reminders.length === 0 && !built.data?.lost && <Text style={[st.body, { color: colors.muted }]}>Hatırlatıcı yok.</Text>}
        {p.reminders.map((r) => (
          <Text key={r.text} style={st.body}>{r.text}{r.private ? <Text style={st.privTag}>  · yalnız sen</Text> : null}</Text>
        ))}
      </View>

      <Details details={details} />
      <View style={st.foot}>
        <Text style={[st.small, { flexGrow: 1, flexShrink: 1, flexBasis: 160 }]}>Aileye gitmez.</Text>
        {onOpenReport && (
          <Pressable onPress={onOpenReport} accessibilityRole="link" hitSlop={8}><Text style={st.link}>{`12 haftalık seyir: Raporda aç ›`}</Text></Pressable>
        )}
        {Platform.OS === 'web' && <SmallButton label="Yazdır" onPress={print} busy={busy} />}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  kRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  k: { fontSize: 12.5, fontWeight: '800', color: colors.ink, letterSpacing: 0.4 },
  kSub: { fontSize: 12.5, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, ...glass.card },
  lookLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  moreText: { fontSize: 12.5, color: colors.muted, fontWeight: '600' },
  ask: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center', marginTop: -1 },
  numText: { color: colors.ink, fontWeight: '800', fontSize: 12 },
  add: { borderWidth: 1, borderColor: colors.line, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5, ...glass.control, backgroundColor: colors.card, minWidth: 96, alignItems: 'center' },
  addText: { fontSize: 12.5, fontWeight: '700', color: colors.ink },
  added: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 5, borderWidth: 1, borderColor: 'transparent', minWidth: 96 },
  addedText: { fontSize: 12.5, fontWeight: '700', color: colors.ok },
  note: { backgroundColor: colors.privateBg, borderColor: colors.privateEdge, borderWidth: 1, borderRadius: radius.md, padding: 14, gap: 8 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 18 },
  link: { fontSize: 13, color: colors.ink, fontWeight: '700' },
  privTag: { fontSize: 12, color: colors.privateFg, fontWeight: '700' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
});
