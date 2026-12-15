import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../../theme';
import BottomSheet from '../../components/BottomSheet';
import { Spark } from '../../components/TopicCard';
import { Sized } from '../../components/charts';
import { SwipeTabs } from '../../lib/tabSwipe';
import { tick } from '../../lib/haptics';
import { buildTrend, DEFAULT_WEEKS, type TrendReport, type TrendInput } from '../../lib/trendCore';
import { getTrendSource, loadSampleSource, peekTrendSource } from '../../lib/trendData';
import { routineBoard, type RoutineBoard } from '../../lib/routineCards';
import { trendTopics, hasLine, type Topic } from '../../lib/topics';
import { routineChart, dailyRoutineChart, dailyBehaviorChart } from '../../lib/trendCharts';
import { BehaviorView, EvalAdvice, ScaleNote, Steps, StepMarks, RoutineCounts, CountLine, CountBars } from './report/TrendView';
import ChartView from './report/ChartView';
import { track } from '../../lib/track';
import StagePill from '../../components/StagePill';
import { behaviorPill } from '../../lib/behaviorPill';

// Konular (kullanıcı kararı 7 Aralık 2026; 6. tur "T1 → C, T2 → Evet"): hedef davranışlar ve rutinler tek listede (Gelişim › Özet),
// satıra dokununca o konunun rapordaki bölümü alttan pencerede açılır (yana kaydırınca sıradaki konu), "İğnele" denirse konu
// danışanın bütün bölümlerinde alt çubuğun üstünde ve seans penceresinde küçük bir hap olarak durur. Pencerenin içeriği rapordaki
// kartın aynısıdır (grafik, Bulgu, Öneri, Ayrıntı); yeni hesap yok. İğne cihazda saklanır (lib/pins.ts).
// incidents / today: az veride hedef davranışın son 14 günlük ön bulgusu için (Davranış sayfasındaki hapla aynı hesap; 13 Aralık 2026)
// recent: aynı kaynaktan son 2 hafta (uzun izlenen danışanda açılan kartın günlük grafiği, sayımı ve adım işaretleri; 15 Aralık 2026)
export type TopicData = { trend: TrendReport; recent?: TrendReport; board: RoutineBoard; behaviors: Topic[]; routines: Topic[]; all: Topic[]; incidents?: TrendInput['incidents']; today?: string };
export type TopicArgs = { linkId: string; childId: string; child: string; today: string; abc: TrendInput['abc']; sample?: boolean };

// Rapor, Ev Rutinleri ve Hazırlık'la aynı veri (getTrendSource 2 dakika bellekte); args null ise yüklemez.
// Kaynak bellekte varsa ilk çizimde hesaplanır (danışan yeniden açılınca konular ve hap beklemeden görünür; "Moyo Mercek: G2").
const topicsOf = (src: Omit<TrendInput, 'today' | 'weeks' | 'child' | 'strategyBehavior'>, args: TopicArgs): TopicData => {
  const trend = buildTrend({ ...src, today: args.today, weeks: DEFAULT_WEEKS, child: args.child });
  const board = routineBoard(src.tasks, src.completions, trend, args.today);
  const recent = trend.short ? undefined : buildTrend({ ...src, today: args.today, weeks: 2, child: args.child });
  return { trend, recent, board, ...trendTopics(trend, board), incidents: src.incidents, today: args.today };
};
export function useTopics(args: TopicArgs | null, key?: unknown): TopicData | null {
  const [v, setV] = useState<TopicData | null>(() => {
    const src = args && !args.sample ? peekTrendSource(args.linkId, args.today, args.abc) : undefined;
    return src && args ? topicsOf(src, args) : null;
  });
  const { linkId, childId, child, today, sample } = args ?? ({} as Partial<TopicArgs>);
  useEffect(() => {
    if (!args) { setV(null); return undefined; }
    let live = true;
    (args.sample ? loadSampleSource(args.today) : getTrendSource(args.linkId, args.childId, args.today, args.abc))
      .then((src) => { if (live) setV(topicsOf(src, args)); })
      .catch(() => { if (live) setV(null); });
    return () => { live = false; };
  }, [linkId, childId, child, today, sample, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

// yön etiketi veri rengi: olumlu yeşil, olumsuz kırmızı, değişmedi gri (TopicCard ile aynı)
const toneOf = (good: boolean | null) => (good === true ? colors.ok : good === false ? colors.danger : colors.muted);
const arrow = (t: Topic) => (t.tag && t.tag.dir !== 'few' ? t.tag.text.charAt(0) : '');

/* ---------- Pencerenin içeriği: konunun rapordaki bölümü ---------- */

// Üstte değer şeridi (son dönemin değeri, küçük çizgi, ilk → son, etiket), altında rapordaki kart
function Strip({ topic }: { topic: Topic }) {
  const tag = topic.tag && topic.tag.dir !== 'few' ? topic.tag.text : null;
  return (
    <View style={st.strip} accessible accessibilityLabel={topic.label}>
      <View>
        <Text style={st.big}>{topic.value === '–' ? (topic.stage?.weeks === 0 && topic.stage.early ? 'Hafta dolmadı' : 'Kayıt yok') : topic.value}</Text>
        <Text style={st.small}>{topic.valueNote}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {hasLine(topic) && <Sized height={36}>{(w) => <Spark topic={topic} width={w} height={36} />}</Sized>}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {(!!topic.change || !topic.stage) && <Text style={st.small}>{topic.span ? `${topic.span}  ` : topic.stage ? '' : `${topic.weeks} hafta  `}<Text style={st.change}>{topic.change ?? 'kayıt az'}</Text></Text>}
        {topic.stage && <View style={{ marginTop: 3 }}><StagePill stage={topic.stage} /></View>}
        {!!tag && <Text style={[st.tag, { color: toneOf(topic.good) }]}>{tag}</Text>}
      </View>
    </View>
  );
}

// Az veride ön bulgu (kullanıcı isteği 13 Aralık 2026: "2 haftada 4 olayla ön öneri yapılamaz mı; uzman ilk haftada anlamlı
// içerik görsün"). Son 14 gün ile önceki 14 gün, olumlu tepki payı ve strateji; içinde bulunulan hafta da sayılır. Yön rengi
// yalnız iki dönemde de en az 3 olay ve %30 farkla. Haftalık rapor kartı altında aynen durur.
function EarlyBehavior({ c, d }: { c: TrendReport['behaviors'][number]; d: TopicData }) {
  const p = behaviorPill((d.incidents ?? []).filter((i) => i.behavior_id === c.id).map((i) => ({ occurred_at: i.occurred_at, response: i.response, strategy: i.strategy ?? '' })),
    d.today!, c.downGood);
  return (
    <View style={st.card}>
      <Text style={st.earlyHead}>{`Ön bulgu · son 2 hafta`}</Text>
      <EvalAdvice good={p.tone === 'good' ? true : p.tone === 'bad' ? false : null} evaluation={p.evaluation} advice={p.advice} />
    </View>
  );
}

function ReportLink({ n, onPress }: { n: number; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" style={st.reportLink} testID="topic-report">
      <Text style={st.reportText}>{`Raporda ${n} hafta ›`}</Text>
    </Pressable>
  );
}

// Açılan kart (kullanıcı kararı 15 Aralık 2026): yeni konuda kısa görünüm (günlük grafik, sayım, adım işaretleri). Uzun izlenen
// konuda son 14 gün (recent) + rapor dönemin Bulgu / Önerisi + "Raporda n hafta ›"; haftalık grafik ve Ayrıntı raporda.
export function TopicBody({ topic, d, onReport }: { topic: Topic; d: TopicData; onReport?: () => void }) {
  if (topic.kind === 'behavior') {
    const c = d.trend.behaviors.find((x) => x.id === topic.ref);
    const c2 = c && !c.daily ? d.recent?.behaviors.find((x) => x.id === topic.ref) : undefined;
    const dl = c2?.daily;
    const S = d.trend.strategy;
    if (c && c2 && dl && dl.values.filter((v) => v !== null).length >= 2) {
      return (
        <View style={{ gap: 12 }}>
          <Strip topic={topic} />
          <View style={st.card}>
            <ScaleNote daily t={d.recent!} days={dl.days.length} />
            <ChartView make={(w) => dailyBehaviorChart(c2, dl, d.recent!.today, w)} />
            <CountLine strong={`${dl.count.events} ${c.main === 'duration' ? 'kayıt' : 'olay'}`} rest={` · ${dl.count.recorded} kayıtlı gün${dl.count.empty ? ` · ${dl.count.empty} gün kayıt yok` : ''}`} />
            <EvalAdvice good={c.tag.dir === 'few' ? null : c.tag.good} evaluation={c.evaluation} advice={c.advice} />
            {!!onReport && <ReportLink n={d.trend.n} onPress={onReport} />}
          </View>
        </View>
      );
    }
    return (
      <View style={{ gap: 12 }}>
        <Strip topic={topic} />
        {!!c && !c.daily && topic.stage?.early && !!d.incidents && !!d.today && <EarlyBehavior c={c} d={d} />}
        {c ? <BehaviorView c={c} t={d.trend} view="u" head={false} /> : null}
        {!!c?.daily && S?.early && S.behaviorId === c.id && (
          <View style={st.card}>
            <Text style={st.earlyHead}>{`Stratejiler · son ${c.daily.days.length} gün`}</Text>
            <CountBars rows={S.early.rows.map((r) => ({ label: r.label, k: r.positive, n: r.responded, unit: 'olumlu', extra: `${r.events} olay` }))} />
            <Text style={st.small}>Olumlu: tepkisi "iyi" ya da "çok iyi" işaretlenen olay. Tepkisi işaretlenmeyen sayılmaz.</Text>
          </View>
        )}
        {!!c && !c.daily && !!onReport && <ReportLink n={d.trend.n} onPress={onReport} />}
      </View>
    );
  }
  const R = d.trend.routines;
  const line = R ? [...R.lines, ...R.hidden].find((l) => l.id === topic.ref) : undefined;
  const cmp = R?.compare.find((x) => x.id === topic.ref);
  const ids = new Set(d.board.cards.find((c) => c.id === topic.ref)?.steps.map((s) => s.task.id) ?? []);
  const steps = R?.steps.filter((s) => ids.has(s.id)) ?? [];
  const R2 = line && !line.daily ? d.recent?.routines : undefined;
  const line2 = R2 ? [...R2.lines, ...R2.hidden].find((l) => l.id === topic.ref) : undefined;
  if (line && line2?.daily && line2.daily.filter((v) => v !== null).length >= 2) {
    const steps2 = R2!.steps.filter((s) => ids.has(s.id) && s.marks);
    return (
      <View style={{ gap: 12 }}>
        <Strip topic={topic} />
        <View style={st.card}>
          <ScaleNote daily t={d.recent!} />
          <ChartView make={(w) => dailyRoutineChart([{ ...line2, style: 'solid' }], d.recent!.dailyDays, d.recent!.today, w)} />
          <RoutineCounts lines={[line2]} />
          {!!cmp && <EvalAdvice good={cmp.tag.dir === 'few' ? null : cmp.tag.good} evaluation={cmp.evaluation} advice={cmp.advice} />}
          {steps2.length > 0 && <StepMarks steps={steps2} days={d.recent!.dailyDays} today={d.recent!.today} />}
          {!!onReport && <ReportLink n={d.trend.n} onPress={onReport} />}
        </View>
      </View>
    );
  }
  const chart = !!line && hasLine(topic);
  const any = chart || !!cmp?.evaluation.length || !!cmp?.advice.length || steps.length > 0;
  return (
    <View style={{ gap: 12 }}>
      <Strip topic={topic} />
      <View style={st.card}>
        {!any && <Text style={st.body}>Bu rutin için henüz yeterli kayıt yok.</Text>}
        {/* kısa dönem (§2.5): rutin en çok 2 haftalıksa gün gün */}
        {chart && <ScaleNote daily={!!line!.daily} t={d.trend} />}
        {chart && <ChartView make={(w) => (line!.daily ? dailyRoutineChart([{ ...line!, style: 'solid' }], d.trend.dailyDays, d.trend.today, w) : routineChart([{ ...line!, style: 'solid' }], d.trend.weeks, w))} />}
        {chart && !!line!.daily && <RoutineCounts lines={[line!]} />}
        {!!cmp && <EvalAdvice good={cmp.tag.dir === 'few' ? null : cmp.tag.good} evaluation={cmp.evaluation} advice={cmp.advice} />}
        {steps.length > 0 && <Steps steps={steps} t={d.trend} />}
        {!line?.daily && !!onReport && <ReportLink n={d.trend.n} onPress={onReport} />}
      </View>
    </View>
  );
}

// Önceki / sonraki konu: yana kaydırmanın görünen karşılığı (kaydırma keşfedilemeyebilir; web'de de çalışır)
function Pager({ d, id, onChange }: { d: TopicData; id: string; onChange: (id: string) => void }) {
  const i = d.all.findIndex((x) => x.id === id);
  const prev = d.all[i - 1], next = d.all[i + 1];
  if (d.all.length < 2) return null;
  const btn = (t: Topic | undefined, dir: -1 | 1) => (
    <Pressable onPress={t ? () => { tick(); onChange(t.id); } : undefined} disabled={!t} accessibilityRole="button"
      accessibilityLabel={t ? `${dir < 0 ? 'Önceki' : 'Sonraki'} konu: ${t.title}` : undefined}
      style={[st.pagerBtn, dir > 0 && { justifyContent: 'flex-end' }, !t && { opacity: 0 }]}>
      {dir < 0 && <Ionicons name="chevron-back" size={16} color={colors.ink} />}
      <Text style={st.pagerText} numberOfLines={1}>{t?.title ?? ''}</Text>
      {dir > 0 && <Ionicons name="chevron-forward" size={16} color={colors.ink} />}
    </Pressable>
  );
  return (
    <View style={st.pager}>
      {btn(prev, -1)}
      <Text style={st.small}>{`${i + 1} / ${d.all.length}`}</Text>
      {btn(next, 1)}
    </View>
  );
}

function PinButton({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" accessibilityState={{ selected: on }}
      accessibilityLabel={on ? 'İğneyi kaldır' : 'İğnele: bu konu her bölümde altta durur'} hitSlop={6} style={[st.pinBtn, on && st.pinOn]} testID="topic-pin">
      <Ionicons name={on ? 'pin' : 'pin-outline'} size={15} color={on ? colors.onInk : colors.ink} />
      <Text style={[st.pinText, on && { color: colors.onInk }]}>{on ? 'İğneli' : 'İğnele'}</Text>
    </Pressable>
  );
}

/* ---------- Alttan pencere (danışan sayfası) ---------- */

export function TopicSheet({ d, id, onChange, onClose, pin, onPin, onReport }: {
  d: TopicData; id: string; onChange: (id: string) => void; onClose: () => void;
  pin?: string | null; onPin?: (id: string | null) => void; onReport?: () => void;
}) {
  const topic = d.all.find((x) => x.id === id);
  useEffect(() => { if (topic) track('topic.open', { kind: topic.kind }); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!topic) return null;
  const pinned = pin === id;
  return (
    <BottomSheet title={topic.title} sub={topic.sub} onClose={onClose} testID="topic-sheet"
      right={onPin ? <PinButton on={pinned} onPress={() => { onPin(pinned ? null : id); track('topic.pin', { on: !pinned, kind: topic.kind }); }} /> : undefined}>
      <SwipeTabs ids={d.all.map((x) => x.id)} value={id} onChange={onChange} name="topic" style={{ gap: 12, minHeight: 220 }}>
        <TopicBody topic={topic} d={d} onReport={onReport} />
      </SwipeTabs>
      <Pager d={d} id={id} onChange={onChange} />
    </BottomSheet>
  );
}

/* ---------- Yerinde tam alan (seans penceresinin içinde; ikinci pencere açılmaz) ---------- */

export function TopicInline({ d, id, onChange, onClose, pin, onPin, back = 'Seansa dön' }: {
  d: TopicData; id: string; onChange: (id: string) => void; onClose: () => void;
  pin?: string | null; onPin?: (id: string | null) => void; back?: string;
}) {
  const insets = useSafeAreaInsets();
  const topic = d.all.find((x) => x.id === id);
  useEffect(() => { if (topic) track('topic.open', { kind: topic.kind, session: true }); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!topic) return null;
  const pinned = pin === id;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} accessibilityViewIsModal testID="topic-inline">
      <View style={[st.inlineHead, { paddingTop: 10 }]}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={back} hitSlop={8} style={st.back}>
          <Ionicons name="chevron-back" size={18} color={colors.ink} />
          <Text style={st.backText}>{back}</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        {onPin && <PinButton on={pinned} onPress={() => { onPin(pinned ? null : id); track('topic.pin', { on: !pinned, kind: topic.kind, session: true }); }} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 28 + insets.bottom, gap: 12 }}>
        <View style={{ gap: 2 }}>
          <Text style={st.inlineTitle} accessibilityRole="header">{topic.title}</Text>
          <Text style={st.small}>{topic.sub}</Text>
        </View>
        <SwipeTabs ids={d.all.map((x) => x.id)} value={id} onChange={onChange} name="topic" style={{ gap: 12, minHeight: 220 }}>
          <TopicBody topic={topic} d={d} />
        </SwipeTabs>
        <Pager d={d} id={id} onChange={onChange} />
      </ScrollView>
    </View>
  );
}

/* ---------- İğnelenen konu hapı ---------- */

export function TopicPill({ topic, onPress }: { topic: Topic; onPress: () => void }) {
  const a = arrow(topic);
  return (
    <Pressable onPress={() => { tick(); onPress(); }} accessibilityRole="button" accessibilityLabel={`İğnelenen konu: ${topic.label}. Aç`} testID="topic-pill"
      style={({ pressed }) => [st.pill, pressed && { transform: [{ scale: 0.98 }] }]}>
      <Ionicons name="pin" size={13} color={colors.ink} />
      <Text style={st.pillTitle} numberOfLines={1}>{topic.title}</Text>
      <Text style={st.pillVal}>{topic.value === '–' ? 'kayıt yok' : topic.value}</Text>
      {!!a && <Text style={[st.pillVal, { color: toneOf(topic.good) }]}>{a}</Text>}
      {hasLine(topic) && <Spark topic={topic} width={44} height={20} />}
      <Ionicons name="chevron-up" size={15} color={colors.muted} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  earlyHead: { fontSize: 12, fontWeight: '700', color: colors.blue },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, ...shadow.card },
  big: { fontSize: 22, fontWeight: '700', color: colors.text, lineHeight: 26, fontVariant: ['tabular-nums'] },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  change: { fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  tag: { fontSize: 12, fontWeight: '700', lineHeight: 17 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, gap: 12, ...shadow.card },
  reportLink: { minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  reportText: { fontSize: 14, fontWeight: '700', color: colors.text },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pagerBtn: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
  pagerText: { flexShrink: 1, fontSize: 13, fontWeight: '600', color: colors.text },
  pinBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.inset },
  pinOn: { backgroundColor: colors.ink },
  pinText: { fontSize: 13, fontWeight: '700', color: colors.text },
  inlineHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 10, backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.line },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingRight: 8 },
  backText: { fontSize: 14, fontWeight: '700', color: colors.text },
  inlineTitle: { fontSize: 18, fontWeight: '700', color: colors.text, lineHeight: 23 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 7, height: 44, paddingHorizontal: 14, borderRadius: 22, maxWidth: '100%',
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, ...shadow.float,   // yüzen hap: beyaz + yüzen gölge; ince kenar koyu görünümde kartlardan ayırır (alt çubuktaki gibi)
  },
  pillTitle: { flexShrink: 1, fontSize: 13.5, fontWeight: '700', color: colors.text },
  pillVal: { fontSize: 13.5, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
});
