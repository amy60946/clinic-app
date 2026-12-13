import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Modal, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../../theme';
import { Card, Label, Empty, IconButton, Segmented, SmallButton } from '../../components/ui';
import TopicCard from '../../components/TopicCard';
import { routineTopics, type Topic } from '../../lib/topics';
import {
  CellState, Task, Completion, timeOfDay, TIME_OF_DAY_LABEL, instances, parseDate, addDays, DECLINE_LABELS, isoDow,
} from '../../lib/metrics';
import { skillName } from '../../skills';
import { repeatSummary } from './SuggestionEditor';
import type { ClientCtx } from './ClientScreen';
import RoutineInsights from './RoutineInsights';
import SampleDataWindow, { SampleDataButton } from './SampleDataWindow';
import { sampleClient } from '../../lib/sample';
import SuggestionsTab from './SuggestionsTab';
import { PickBar, PickBarState } from './StepPicker';
import { listSuggestions } from '../../lib/clinic';
import { CoachTarget, CoachSheetOverlay, useCoachEmit } from '../../lib/coach';
import { buildTrend, DEFAULT_WEEKS, type StepClass } from '../../lib/trendCore';
import { getTrendSource, loadSampleSource, peekTrendSource, type TrendSource } from '../../lib/trendData';
import { routineBoard, NO_ROUTINE, type RoutineCard, type StepLine } from '../../lib/routineCards';
import { errorText } from '../../lib/errors';
import { track } from '../../lib/track';

// Ev Rutinleri (uzman), kullanıcı seçimi 2 Aralık 2026 "R2 + dikkat satırı" (ortak rapor.md §3.3a): sekme yok, tek sayfa.
// Her rutin bir kart: son 7 günün onay oranı, 12 haftalık çizgi (ilk 4 hafta → son 4 hafta) ve adım satırları (adım sınıfı,
// son 7 gün kutuları, son 4 haftanın oranı). Başta tek satır: "Desteğe ihtiyaç duyan adımlar" (raporun adım sınıfı; puanla
// sıralama yok, yoksa satır da yok). Sayılar raporla aynı veriden (getTrendSource); adıma dokununca gün gün geçmişi açılır.
// Adım eklemek uzmanın önerisidir; ebeveyn Moyo'da onaylayınca çocuğa gider.
export type RoutineView = 'week' | 'suggest';

const DAY_FULL = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// ekran okuyucu için tam gün adı ("Salı, 1 Aralık")
const dayName = (d: string) => `${DAY_FULL[isoDow(d) - 1]}, ${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

// Ekran okuyucu metni. Gün simgesi hem haftalık kutularda hem adım ayrıntısının gün gün listesinde aynı (Box, BOX).
const CELL: Record<CellState, { label: string }> = {
  approved: { label: 'Yaptı, ebeveyn onayladı' },
  waiting: { label: '"Yaptım" dedi, ebeveyn incelemedi' },
  declined: { label: '"Yapamam" dedi' },
  rejected: { label: 'Ebeveyn onaylamadı' },
  retry: { label: 'Ebeveyn "Tekrar dene" dedi' },
  missed: { label: 'Planlıydı, kayıt yok' },
  today: { label: 'Bugün, henüz kayıt yok' },
  off: { label: 'Planlı değil' },
};

// Son 7 gün kutusu (yeni görünüm 7 Aralık 2026, renk veride): yeşil dolu = onaylandı, sarı dolu = onay bekliyor, gri dolu =
// kayıt yok, kırmızı çerçeve = "Yapamam" / ret, küçük soluk nokta = planlı değil, ince düz halka = bugün (henüz sayılmaz).
// 12 Aralık 2026 (kullanıcı: "koyu kesikli yuvarlaklar neyi ifade ediyor?"): önce bugün ve planlı olmayan gün aynı kesikli
// çerçeveydi; kesikli çizgi büyük kutuda koyu görünüp "kayıt eksik" sanılıyordu. Planlı olmayan gün artık yalnız nokta.
type BoxKind = 'done' | 'wait' | 'none' | 'no' | 'today' | 'off';
const BOX: Record<CellState, BoxKind> = { approved: 'done', waiting: 'wait', declined: 'no', rejected: 'no', retry: 'no', missed: 'none', today: 'today', off: 'off' };
const LEGEND: { kind: BoxKind; label: string }[] = [
  { kind: 'done', label: 'Onaylandı' }, { kind: 'wait', label: 'Bekliyor' }, { kind: 'none', label: 'Yok' },
  { kind: 'no', label: 'Yapamam / ret' }, { kind: 'off', label: 'Plansız' }, { kind: 'today', label: 'Bugün (sayılmaz)' },
];
function Box({ kind, size }: { kind: BoxKind; size: number }) {
  const base = { width: size, height: size, borderRadius: 4 };
  if (kind === 'done') return <View style={[base, { backgroundColor: colors.ok }]} />;
  if (kind === 'wait') return <View style={[base, { backgroundColor: colors.amber }]} />;
  if (kind === 'none') return <View style={[base, { backgroundColor: colors.faint }]} />;   // beyaz kartta görünsün (12 Aralık 2026)
  if (kind === 'no') return <View style={[base, { borderWidth: 1.5, borderColor: colors.danger }]} />;
  if (kind === 'today') return <View style={[base, { borderWidth: 1.5, borderColor: colors.muted, borderRadius: size / 2 }]} />;
  const dot = Math.max(4, Math.round(size * 0.34));
  return (
    <View style={[base, { alignItems: 'center', justifyContent: 'center' }]}>
      <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: colors.muted, opacity: 0.45 }} />
    </View>
  );
}

// Her adımda bir etiket (satırlar eşit yükseklikte): sınıf renkli, "Değişmedi" ve "Az veri" nötr gri
const FEW = { bg: colors.inset, fg: colors.muted };
const CLS: Record<StepClass, { bg: string; fg: string }> = {
  'Yerleşen': { bg: colors.okBg, fg: colors.ok },
  'Gelişen': { bg: colors.okBg, fg: colors.ok },
  'Desteğe ihtiyaç duyan': { bg: colors.amberBg, fg: colors.amber },
  'Değişmedi': FEW,
};
const pc = (v: number | null) => (v === null ? '–' : `%${v}`);

// example: "Örnek veri" penceresinde örnek danışanın salt okunur hâli (öneri, adım ayrıntısı, tur hedefi yok)
export default function HomeRoutines(ctx: ClientCtx & { view: RoutineView; onView: (v: RoutineView) => void; example?: boolean }) {
  const { view, onView, data, client, today, example } = ctx;
  const [sampleOpen, setSampleOpen] = useState(false);
  const sampleBtn = !data.sample && <SampleDataButton where="routines" onPress={() => setSampleOpen(true)} testID="sample-data-routines" />;
  // Öneriler bir sekme değil, bir eylem (kullanıcı isteği 30 Ekim 2026): "+ Aileye öner" ve "Önerdiklerin" aynı pencereyi açar.
  // 'suggest' görünümü eski bildirim bağlantıları için pencereyi "Önerdiklerin"de açar; arkada rutin kartları kalır.
  const [sheet, setSheet] = useState<'suggest' | 'sent' | null>(view === 'suggest' ? 'sent' : null);
  const [sent, setSent] = useState<number | null>(null);
  const [pick, setPick] = useState<PickBarState | null>(null);   // öneri penceresinde seçili adım varken alt çubuk
  const sheetScroll = useRef<ScrollView>(null);                   // arama yazılınca öneri sayfası başa döner
  useEffect(() => { if (view === 'suggest') { setSheet('sent'); onView('week'); } }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Rapor ve Gelişim'le aynı veri (2 dakika önbellek); örnek ailede cihazda üretilir
  const [src, setSrc] = useState<TrendSource | null>(() => (data.sample ? null : peekTrendSource(client.link_id, today, data.abc) ?? null));   // bellekte varsa beklemeden (G2)
  const [err, setErr] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    setErr(null);
    (data.sample ? loadSampleSource(today) : getTrendSource(client.link_id, client.child_id, today, data.abc, turn > 0))
      .then((s) => { if (live) setSrc(s); })
      .catch((e) => { if (live) setErr(errorText(e)); });
    return () => { live = false; };
  }, [client.link_id, client.child_id, today, data, turn]);
  // Rutin kartının başlığı uygulamadaki ortak konu kartıdır (TopicCard; Gelişim › Özet'teki rutin kartıyla aynı)
  const built = useMemo(() => {
    if (!src) return null;
    const child = data.child?.name ?? client.child_name;
    const trend = buildTrend({ ...src, today, weeks: DEFAULT_WEEKS, child });
    const b = routineBoard(src.tasks, src.completions, trend, today);
    return { board: b, topics: new Map(routineTopics(trend, b).map((t) => [t.ref, t])) };
  }, [src, today, data.child, client.child_name]);
  const board = built?.board ?? null;
  // Adım ayrıntısı ve alttaki ayrıntılar da aynı adımlarla çalışır; ebeveynin "motive etmek" yanıtı danışan verisinden eklenir
  const inner: ClientCtx = useMemo(() => {
    if (!src) return { ...ctx, weeks: DEFAULT_WEEKS };
    const mot = new Map(data.completions.filter((c) => c.motivation).map((c) => [`${c.task_id}|${c.date}`, c.motivation]));
    const completions = src.completions.map((c) => (mot.has(`${c.task_id}|${c.date}`) ? { ...c, motivation: mot.get(`${c.task_id}|${c.date}`) } : c));
    return { ...ctx, weeks: DEFAULT_WEEKS, data: { ...data, tasks: src.tasks, completions } };
  }, [src, data, ctx.today, ctx.client]); // eslint-disable-line react-hooks/exhaustive-deps

  const [width, setWidth] = useState(0);
  const two = width >= 700 && (board?.cards.length ?? 0) > 1;   // tek kart satırı tek başına doldurur
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<Task | null>(null);
  const emit = useCoachEmit();
  const cards = board?.cards ?? [];
  const isOpen = (c: RoutineCard, i: number) => toggled[c.id] ?? i < (two ? 2 : 1);
  const toggle = (c: RoutineCard, i: number) => { const v = !isOpen(c, i); track('routine.card', { open: v }); setToggled((t) => ({ ...t, [c.id]: v })); };
  const steps = cards.reduce((n, c) => n + c.steps.length, 0);
  // "Rutin dışı adımlar" kartı rutin sayılmaz (yalnız o varsa satır "n adım")
  const realCards = cards.filter((c) => c.id !== NO_ROUTINE).length;
  const card = (c: RoutineCard, i: number) => (
    <RoutineCardView key={c.id} card={c} topic={built!.topics.get(c.id)!} open={isOpen(c, i)} onToggle={() => toggle(c, i)} first={i === 0}
      narrow={!two && width < 420} tight={!two && width > 0 && width < 352} onStep={example ? undefined : (s) => setOpen(s.task)} coach={!example} today={today} />
  );
  return (
    <View onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w && w !== width) setWidth(w); }}>
      {/* Eylem satırı yalnız düğmeler; "n rutin · n adım" listenin hemen üstünde kendi satırında (kullanıcı geri bildirimi 7 Aralık 2026) */}
      {!data.sample && (
        <View style={styles.head}>
          <Pressable onPress={() => setSheet('sent')} style={styles.ghost} accessibilityRole="button"
            accessibilityLabel={`Önerdiklerin${sent ? `, ${sent}` : ''}`}>
            <Ionicons name="paper-plane-outline" size={16} color={colors.text} />
            <Text style={styles.ghostText} numberOfLines={1}>Önerdiklerin{sent ? ` (${sent})` : ''}</Text>
          </Pressable>
          <Pressable onPress={() => setSheet('suggest')} style={styles.add} accessibilityRole="button">
            <Ionicons name="add" size={18} color={colors.onInk} />
            <Text style={styles.addText} numberOfLines={1}>Aileye öner</Text>
          </Pressable>
        </View>
      )}

      {err ? (
        <View style={{ gap: 10, marginTop: 16, alignItems: 'flex-start' }}>
          <Text style={styles.body}>{err}</Text>
          <SmallButton label="Yeniden dene" onPress={() => setTurn((n) => n + 1)} />
        </View>
      ) : !board ? <ActivityIndicator color={colors.ink} style={{ marginTop: 28 }} /> : !cards.length ? (
        <>
          <Empty text="Son 4 haftada planlı adım yok. Adımlar, ebeveynin Moyo'da eklediği ya da önerini onayladığı rutinlerden gelir." />
          {!!sampleBtn && <View style={{ alignItems: 'flex-start', marginTop: 10 }}>{sampleBtn}</View>}
        </>
      ) : (
        <>
          {/* Rutin analizi sayfanın ilk içeriği (kullanıcı isteği 12 Aralık 2026; beceri alanı, motive etme, "Yapamam",
              ebeveynin onaylamadıkları; rapor.md §3.3b) */}
          <RoutineInsights ctx={inner} wide={width >= 700} />
          {board.support.length > 0 && (
            <Text style={styles.support} accessibilityRole="text">
              <Text style={{ fontWeight: '700' }}>{`Desteğe ihtiyaç duyan ${board.support.length > 1 ? 'adımlar' : 'adım'}: `}</Text>
              {board.support.map((s, i) => (
                <Text key={s.task.id}>
                  {i > 0 ? ', ' : ''}
                  {example ? <Text style={{ fontWeight: '700' }}>{s.task.title}</Text>
                    : <Text onPress={() => { track('routine.support'); setOpen(s.task); }} accessibilityRole="link" style={styles.supportLink}>{s.task.title}</Text>}
                  {` (${s.routine})`}
                </Text>
              ))}
            </Text>
          )}
          <View style={styles.countRow}>
            <Text style={styles.count}>{realCards > 0 ? `${realCards} rutin · ${steps} adım` : `${steps} adım`}</Text>
            {sampleBtn}
          </View>
          {two ? (
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', marginTop: 8 }}>
              {[0, 1].map((col) => (
                <View key={col} style={{ flex: 1, minWidth: 0, gap: 16 }}>{cards.map((c, i) => (i % 2 === col ? card(c, i) : null))}</View>
              ))}
            </View>
          ) : <View style={{ gap: 14, marginTop: 8 }}>{cards.map(card)}</View>}

        </>
      )}

      {!example && <TaskDetail task={open} ctx={inner} onClose={() => { setOpen(null); emit('routine_row'); }} />}
      {!data.sample && <SentCount ctx={ctx} onCount={setSent} />}
      {!data.sample && (
        <SampleDataWindow visible={sampleOpen} onClose={() => setSampleOpen(false)} what="rutinler">
          <SampleRoutines ctx={ctx} />
        </SampleDataWindow>
      )}
      {!example && <Modal visible={!!sheet} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSheet(null)}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.column}>
            <View style={styles.sheetHead}>
              <IconButton name="close" label="Kapat" onPress={() => setSheet(null)} />
              <Text style={styles.sheetTitle}>{ctx.client.child_name ? `${ctx.client.child_name} · ` : ''}Aileye öneriler</Text>
            </View>
            <View style={{ paddingHorizontal: 16 }}>
              <Segmented options={[{ id: 'suggest' as const, label: 'Öner' }, { id: 'sent' as const, label: `Önerdiklerin${sent ? ` (${sent})` : ''}` }]}
                value={sheet ?? 'suggest'} onChange={setSheet} />
            </View>
            <ScrollView ref={sheetScroll} contentContainerStyle={{ padding: 20, paddingBottom: pick ? 120 : 60 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              {sheet && <SuggestionsTab {...ctx} section={sheet} onCount={setSent} onPick={setPick}
                onSearch={() => sheetScroll.current?.scrollTo({ y: 0, animated: false })} />}
            </ScrollView>
            {/* seçili adım varken yapışık alt çubuk ("n adım seçildi" + Devam) */}
            {pick && <PickBar {...pick} />}
          </View>
        </SafeAreaView>
      </Modal>}
    </View>
  );
}

// "Örnek veri" penceresinin içeriği: örnek danışan Deniz'in Ev Rutinleri'si (salt okunur)
function SampleRoutines({ ctx }: { ctx: ClientCtx }) {
  const s = useMemo(() => sampleClient(ctx.today), [ctx.today]);
  return <HomeRoutines {...ctx} client={s.client} data={s.data} view="week" onView={() => {}} example />;
}

// "Önerdiklerin (n)" sayısı pencere açılmadan da görünsün
function SentCount({ ctx, onCount }: { ctx: ClientCtx; onCount: (n: number) => void }) {
  useEffect(() => { listSuggestions(ctx.client.link_id).then((x) => onCount(x.length)).catch(() => {}); }, [ctx.client.link_id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/* ---------- Rutin kartı ---------- */

const ONCE: Record<CellState, string> = {
  approved: 'onaylandı', waiting: 'onay bekliyor', declined: 'Yapamam', rejected: 'onaylanmadı', retry: 'tekrar dene',
  missed: 'kayıt yok', today: 'bugün', off: 'planlı değil',
};
const onceText = (o: { date: string; state: CellState }, today: string) =>
  `${shortDay(o.date)} · ${o.state === 'today' && o.date > today ? 'planlı' : ONCE[o.state]}`;
const shortDay = (d: string) => parseDate(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

function RoutineCardView({ card, topic, open, onToggle, first, narrow, tight, onStep, coach, today }: {
  today: string;
  card: RoutineCard; topic: Topic; open: boolean; onToggle: () => void; first: boolean; narrow: boolean; tight: boolean;
  onStep?: (s: StepLine) => void;   // yoksa (örnek veri penceresi) adım satırı dokunulmaz
  coach: boolean;                   // yardım turunun hedefi (örnek veri penceresinde yok)
}) {
  // Küçük telefonda (≤ 390 px) kutular biraz küçülür: "Desteğe ihtiyaç duyan" etiketi ad sütununa tek satır sığsın
  const size = tight ? 11 : narrow ? 13 : 16, gap = tight ? 2 : 3;
  const cellsW = 7 * size + 6 * gap;
  return (
    <TopicCard topic={topic} onPress={onToggle} accessory={open ? 'up' : 'down'} expanded={open}>
      {open && (
        <View>
          <View style={[styles.stepRow, styles.stepHead]}>
            <Text style={[styles.th, { flex: 1 }]}>ADIM</Text>
            <Text style={[styles.th, { width: cellsW, textAlign: 'center' }]}>SON 7 GÜN</Text>
            <Text style={[styles.th, { width: 62, textAlign: 'right' }]} numberOfLines={1}>4 HAFTA</Text>
          </View>
          {card.steps.map((s, i) => {
            const cls = s.cls ? CLS[s.cls] : FEW;   // sınıf için kayıt yetmiyorsa rapordaki gibi "az veri"
            const clsName = s.cls ?? 'Az veri';
            const row = (
              <Pressable onPress={onStep && (() => onStep(s))} disabled={!onStep} accessibilityRole={onStep ? 'button' : undefined}
                accessibilityLabel={`${s.task.title}, ${clsName}, son 4 hafta ${s.rate4 === null ? 'kayıt yok' : `yüzde ${s.rate4}`}${onStep ? '. Ayrıntıyı aç' : ''}`}
                style={({ pressed }) => [styles.stepRow, styles.rowLine, pressed && !!onStep && { backgroundColor: colors.inset }]}>
                <View style={{ flex: 1, minWidth: 0, gap: 4, alignItems: 'flex-start' }}>
                  <Text style={styles.step} numberOfLines={2}>{s.task.emoji ? `${s.task.emoji} ` : ''}{s.task.title}</Text>
                  <Text style={[styles.pill, { backgroundColor: cls.bg, color: cls.fg }]} numberOfLines={1}>{clsName}</Text>
                </View>
                {s.once ? (
                  // tek seferlik adım: 7 kutu yerine tek durum hapı (12 Aralık 2026)
                  <View style={[styles.once, { width: cellsW }]} accessibilityLabel={`Tek seferlik, ${onceText(s.once, today)}`}>
                    <Box kind={BOX[s.once.state]} size={10} />
                    <Text style={styles.onceText} numberOfLines={1}>{onceText(s.once, today)}</Text>
                  </View>
                ) : (
                  <View style={{ width: cellsW, flexDirection: 'row', gap }}>
                    {s.cells.map((c) => (
                      <View key={c.date} accessibilityLabel={`${dayName(c.date)}: ${CELL[c.state].label}`}><Box kind={BOX[c.state]} size={size} /></View>
                    ))}
                  </View>
                )}
                <Text style={styles.rate}>{pc(s.rate4)}</Text>
              </Pressable>
            );
            return coach
              ? <CoachTarget key={s.task.id} id={first && i === 0 ? 'routine.row' : `routine.row.${card.id}.${i}`}>{row}</CoachTarget>
              : <React.Fragment key={s.task.id}>{row}</React.Fragment>;
          })}
          <View style={[styles.legend, styles.rowLine]} accessible accessibilityLabel="Gün simgeleri: yeşil dolu onaylandı, sarı dolu bekliyor, gri dolu kayıt yok, kırmızı çerçeve yapamam ya da ret, küçük nokta planlı değil, ince halka bugün; bugün sayılmaz">
            {LEGEND.map((l) => (
              <View key={l.kind} style={styles.legendItem}><Box kind={l.kind} size={10} /><Text style={styles.legendText}>{l.label}</Text></View>
            ))}
          </View>
        </View>
      )}
    </TopicCard>
  );
}

/* ---------- Görev ayrıntısı: bilgiler ve dönem içindeki gün gün geçmiş ---------- */

const STATE_TEXT: Record<CellState, string> = {
  approved: 'Yaptı · onaylandı', waiting: 'Yaptım dedi · inceleme bekliyor', declined: 'Yapamam', rejected: 'Onaylanmadı',
  retry: 'Tekrar dene', missed: 'Kayıt yok', today: 'Bugün', off: '',
};

function TaskDetail({ task, ctx, onClose }: { task: Task | null; ctx: ClientCtx; onClose: () => void }) {
  return (
    <Modal visible={!!task} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {task && <TaskDetailBody task={task} ctx={ctx} onClose={onClose} />}
    </Modal>
  );
}

function TaskDetailBody({ task, ctx, onClose }: { task: Task; ctx: ClientCtx; onClose: () => void }) {
  const { data, today, weeks } = ctx;
  const from = addDays(today, -weeks * 7);
  const history = useMemo(() => {
    const planned = instances([task], data.completions, from, today);
    const seen = new Set(planned.map((i) => i.date));
    // planlı olmayan günde de kayıt olabilir (ör. tek seferlik görev başka gün yapıldı)
    const extra = data.completions.filter((c) => c.task_id === task.id && c.date >= from && c.date <= today && !seen.has(c.date))
      .map((c) => ({ task, date: c.date, c }));
    return [...planned, ...extra].sort((a, b) => b.date.localeCompare(a.date));
  }, [task, data, from, today]);
  const byClinic = data.fromClinic.includes(task.id);
  const repeat = task.recurring ? repeatSummary(task.repeat_kind, task.repeat_days) : 'Tek seferlik';
  const stateOf = (c: Completion | undefined, d: string): CellState =>
    c ? (c.status === 'approved' ? 'approved' : c.status === 'pending' ? 'waiting' : c.status) : d >= today ? 'today' : 'missed';
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.column}>
        <View style={styles.sheetHead}>
          <CoachTarget id="sheet.task.close"><IconButton name="close" onPress={onClose} label="Kapat" /></CoachTarget>
          <Text style={styles.sheetTitle} numberOfLines={2}>{task.emoji} {task.title}</Text>
        </View>
        <CoachTarget id="sheet.task.body" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 4 }}>
          <Card style={{ gap: 6 }}>
            <Info k="Başlangıç" v={parseDate(task.start_date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} />
            <Info k="Tekrar" v={repeat} />
            <Info k="Günün bölümü" v={`${TIME_OF_DAY_LABEL[timeOfDay(task)]}${task.reminder ? ` · hatırlatma ${task.reminder}` : ''}`} />
            {!!skillName(task.skill) && <Info k="Beceri" v={skillName(task.skill)} />}
            <Info k="Ekleyen" v={byClinic ? 'Uzman önerisi (ebeveyn onayladı)' : 'Ebeveyn'} />
            <Info k="İnceleme" v={task.requires_review ? 'Ebeveyn onaylar' : 'Onay gerekmez'} />
          </Card>
          <Label>{`Son ${weeks} hafta, gün gün`}</Label>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {history.length === 0 ? <View style={{ padding: 16 }}><Empty text="Bu dönemde planlı gün yok." /></View> : history.map((h, i) => {
              const st = stateOf(h.c, h.date);
              return (
                <View key={h.date} style={[styles.histRow, i > 0 && styles.rowLine]}>
                  <Text style={[styles.small, { width: 92 }]}>{parseDate(h.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' })}</Text>
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
                      <View style={{ marginTop: 3 }}><Box kind={BOX[st]} size={14} /></View>
                      <Text style={[styles.body, { flexShrink: 1 }]}>{STATE_TEXT[st]}</Text>
                    </View>
                    {h.c?.status === 'declined' && h.c.decline_reason && <Text style={styles.small}>Neden: {DECLINE_LABELS[h.c.decline_reason]}</Text>}
                    {!!h.c?.parent_note && <Text style={styles.small}>Ebeveynin notu: {h.c.parent_note}</Text>}
                    {!!h.c?.motivation && <Text style={styles.small}>Motive etmek (ebeveyn): {h.c.motivation <= 2 ? 'kolay' : h.c.motivation === 3 ? 'orta' : 'zor'}</Text>}
                  </View>
                </View>
              );
            })}
          </Card>
        </ScrollView>
        </CoachTarget>
      </View>
      <CoachSheetOverlay sheet="taskDetail" />
    </SafeAreaView>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Text style={[styles.small, { width: 110 }]}>{k}</Text>
      <Text style={[styles.body, { flex: 1 }]}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  column: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  sheetTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14 },
  count: { flexShrink: 1, fontSize: 12.5, color: colors.muted },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  addText: { color: colors.onInk, fontSize: 13, fontWeight: '700' },
  ghost: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8, ...shadow.card },
  ghostText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  support: { marginTop: 14, backgroundColor: colors.amberBg, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 10, fontSize: 13.5, lineHeight: 20, color: colors.amber },
  supportLink: { fontWeight: '700', textDecorationLine: 'underline', color: colors.amber },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  stepHead: { paddingVertical: 7 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  th: { fontSize: 12, fontWeight: '600', color: colors.muted, letterSpacing: 0.4 },
  step: { fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 19 },
  pill: { fontSize: 11, fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  rate: { width: 62, textAlign: 'right', fontSize: 14, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4, paddingHorizontal: 16, paddingVertical: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendText: { fontSize: 11, color: colors.muted, lineHeight: 15 },
  once: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.inset, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  onceText: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: colors.text },
  histRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
});
