import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, Modal, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { colors, radius } from '../../theme';
import { Card, Label, Empty, IconButton, Segmented, SmallButton } from '../../components/ui';
import { Sized } from '../../components/charts';
import {
  CellState, Task, Completion, timeOfDay, TIME_OF_DAY_LABEL, instances, parseDate, addDays, DECLINE_LABELS, isoDow,
} from '../../lib/metrics';
import { skillName } from '../../skills';
import { repeatSummary } from './SuggestionEditor';
import type { ClientCtx } from './ClientScreen';
import { RoutineTab } from './ObservationTabs';
import SuggestionsTab from './SuggestionsTab';
import ExportButton from '../../components/ExportButton';
import { routineRows, csvName, ROUTINE_HEADER } from '../../lib/csv';
import { listSuggestions } from '../../lib/clinic';
import { CoachTarget, CoachSheetOverlay, useCoachEmit } from '../../lib/coach';
import { buildTrend, DEFAULT_WEEKS, type StepClass } from '../../lib/trendCore';
import { getTrendSource, loadSampleSource, type TrendSource } from '../../lib/trendData';
import { routineBoard, sparkPath, type RoutineCard, type StepLine } from '../../lib/routineCards';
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
const shortDay = (d: string) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)}`;

const CELL: Record<CellState, { icon: keyof typeof Ionicons.glyphMap | null; color: string; label: string }> = {
  approved: { icon: 'checkmark-circle', color: colors.ok, label: 'Yaptı, ebeveyn onayladı' },
  waiting: { icon: 'checkmark-circle-outline', color: colors.medium.fg, label: '"Yaptım" dedi, ebeveyn incelemedi' },
  declined: { icon: 'hand-left-outline', color: colors.medium.fg, label: '"Yapamam" dedi' },
  rejected: { icon: 'close-circle', color: colors.danger, label: 'Ebeveyn onaylamadı' },
  retry: { icon: 'refresh-circle-outline', color: '#2C4A9A', label: 'Ebeveyn "Tekrar dene" dedi' },
  missed: { icon: 'close', color: colors.faint, label: 'Planlıydı, kayıt yok' },
  today: { icon: 'ellipse-outline', color: colors.faint, label: 'Bugün, henüz kayıt yok' },
  off: { icon: null, color: colors.faint, label: 'Planlı değil' },
};

// Son 7 gün kutusu: dolu = onaylandı, açık dolu = onay bekliyor, kesikli = işaretlenmedi, kırmızı çerçeve = "Yapamam" / ret,
// alt çizgi = planlı değil. Ayrım yalnız renkle değil, biçimle de (dolu / kesikli / çerçeve / çizgi).
const INK = '#4A4670';
type BoxKind = 'done' | 'wait' | 'none' | 'no' | 'off';
const BOX: Record<CellState, BoxKind> = { approved: 'done', waiting: 'wait', declined: 'no', rejected: 'no', retry: 'no', missed: 'none', today: 'off', off: 'off' };
const LEGEND: { kind: BoxKind; label: string }[] = [
  { kind: 'done', label: 'onaylandı' }, { kind: 'wait', label: 'onay bekliyor' }, { kind: 'none', label: 'işaretlenmedi' },
  { kind: 'no', label: '"Yapamam" / ret' }, { kind: 'off', label: 'planlı değil' },
];
function Box({ kind, size }: { kind: BoxKind; size: number }) {
  const base = { width: size, height: size, borderRadius: 4 };
  if (kind === 'done') return <View style={[base, { backgroundColor: INK }]} />;
  if (kind === 'wait') return <View style={[base, { backgroundColor: '#C9C7DB' }]} />;
  if (kind === 'none') return <View style={[base, { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#A9AEBB', borderStyle: 'dashed' }]} />;
  if (kind === 'no') return <View style={[base, { backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.danger }]} />;
  return <View style={[base, { justifyContent: 'flex-end' }]}><View style={{ height: 1.5, backgroundColor: '#D5D9E2' }} /></View>;
}

// Her adımda bir etiket (satırlar eşit yükseklikte): sınıf renkli, "Değişmedi" ve "Az veri" nötr gri
const FEW = { bg: '#EEF0F4', fg: '#565D70' };   // gri zeminde okunur koyulukta (colors.muted burada soluk kalıyor)
const CLS: Record<StepClass, { bg: string; fg: string }> = {
  'Yerleşen': { bg: colors.easy.bg, fg: colors.easy.fg },
  'Gelişen': { bg: '#DCE7FB', fg: '#1F3F8F' },
  'Desteğe ihtiyaç duyan': { bg: '#FFF3D6', fg: '#7A5600' },
  'Değişmedi': FEW,
};
const pc = (v: number | null) => (v === null ? '–' : `%${v}`);

export default function HomeRoutines(ctx: ClientCtx & { view: RoutineView; onView: (v: RoutineView) => void }) {
  const { view, onView, data, client, today } = ctx;
  // Öneriler bir sekme değil, bir eylem (kullanıcı isteği 30 Ekim 2026): "+ Aileye öner" ve "Gönderilenler" aynı pencereyi açar.
  // 'suggest' görünümü eski bildirim bağlantıları için pencereyi "Gönderilenler"de açar; arkada rutin kartları kalır.
  const [sheet, setSheet] = useState<'suggest' | 'sent' | null>(view === 'suggest' ? 'sent' : null);
  const [sent, setSent] = useState<number | null>(null);
  useEffect(() => { if (view === 'suggest') { setSheet('sent'); onView('week'); } }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Rapor ve Gelişim'le aynı veri (2 dakika önbellek); örnek ailede cihazda üretilir
  const [src, setSrc] = useState<TrendSource | null>(null);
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
  const board = useMemo(() => {
    if (!src) return null;
    const child = data.child?.name ?? client.child_name;
    return routineBoard(src.tasks, src.completions, buildTrend({ ...src, today, weeks: DEFAULT_WEEKS, child }), today);
  }, [src, today, data.child, client.child_name]);
  // Adım ayrıntısı, CSV ve alttaki ayrıntılar da aynı adımlarla çalışır; ebeveynin "motive etmek" yanıtı danışan verisinden eklenir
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
  const [more, setMore] = useState(false);
  const emit = useCoachEmit();
  const cards = board?.cards ?? [];
  const isOpen = (c: RoutineCard, i: number) => toggled[c.id] ?? i < (two ? 2 : 1);
  const toggle = (c: RoutineCard, i: number) => { const v = !isOpen(c, i); track('routine.card', { open: v }); setToggled((t) => ({ ...t, [c.id]: v })); };
  const steps = cards.reduce((n, c) => n + c.steps.length, 0);
  const from = addDays(today, -DEFAULT_WEEKS * 7);
  const card = (c: RoutineCard, i: number) => (
    <RoutineCardView key={c.id} card={c} weeks={board!.weeks} open={isOpen(c, i)} onToggle={() => toggle(c, i)} first={i === 0}
      narrow={!two && width < 420} tight={!two && width > 0 && width < 352} onStep={(s) => setOpen(s.task)} />
  );
  return (
    <View onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w && w !== width) setWidth(w); }}>
      <View style={styles.head}>
        <Text style={styles.count}>{board ? (cards.length ? `${cards.length} rutin · ${steps} adım` : '') : ''}</Text>
        <ExportButton name={csvName('ev-rutini', client.child_name, from, today)} header={ROUTINE_HEADER} event="export.routine"
          rows={() => routineRows(inner.data.tasks, inner.data.completions, from, today)} />
        {!data.sample && (
          <>
            <Pressable onPress={() => setSheet('sent')} style={styles.ghost} accessibilityRole="button">
              <Ionicons name="paper-plane-outline" size={16} color={colors.navy} />
              <Text style={styles.ghostText}>Gönderilenler{sent ? ` (${sent})` : ''}</Text>
            </Pressable>
            <Pressable onPress={() => setSheet('suggest')} style={styles.add} accessibilityRole="button">
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.addText}>Aileye öner</Text>
            </Pressable>
          </>
        )}
      </View>

      {err ? (
        <View style={{ gap: 10, marginTop: 16, alignItems: 'flex-start' }}>
          <Text style={styles.body}>{err}</Text>
          <SmallButton label="Yeniden dene" onPress={() => setTurn((n) => n + 1)} />
        </View>
      ) : !board ? <ActivityIndicator color={colors.navy} style={{ marginTop: 28 }} /> : !cards.length ? (
        <Empty text="Son 4 haftada planlı adım yok. Adımlar, ebeveynin Moyo'da eklediği ya da önerini onayladığı rutinlerden gelir." />
      ) : (
        <>
          {board.support.length > 0 && (
            <Text style={styles.support} accessibilityRole="text">
              <Text style={{ fontWeight: '700' }}>{`Desteğe ihtiyaç duyan ${board.support.length > 1 ? 'adımlar' : 'adım'}: `}</Text>
              {board.support.map((s, i) => (
                <Text key={s.task.id}>
                  {i > 0 ? ', ' : ''}
                  <Text onPress={() => { track('routine.support'); setOpen(s.task); }} accessibilityRole="link" style={styles.supportLink}>{s.task.title}</Text>
                  {` (${s.routine})`}
                </Text>
              ))}
            </Text>
          )}
          {two ? (
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', marginTop: 12 }}>
              {[0, 1].map((col) => (
                <View key={col} style={{ flex: 1, minWidth: 0, gap: 16 }}>{cards.map((c, i) => (i % 2 === col ? card(c, i) : null))}</View>
              ))}
            </View>
          ) : <View style={{ gap: 14, marginTop: 12 }}>{cards.map(card)}</View>}

          <View style={styles.legend}>
            {LEGEND.map((l) => (
              <View key={l.kind} style={styles.legendItem}><Box kind={l.kind} size={12} /><Text style={styles.small}>{l.label}</Text></View>
            ))}
          </View>
          <Text style={styles.note}>
            {`Kutular ${shortDay(board.dates[0])} – ${shortDay(board.dates[6])} (bugün sayılmaz). ${board.weeks} hafta: ilk 4 haftanın onay oranı → son 4 haftanın onay oranı; rapordaki dönemle aynı. Adıma dokununca gün gün geçmişi açılır.`}
          </Text>
          {!!ctx.openReport && (
            <Pressable onPress={ctx.openReport} accessibilityRole="link" hitSlop={8} style={{ alignSelf: 'flex-start', marginTop: 12 }}>
              <Text style={styles.link}>Raporda aç ›</Text>
            </Pressable>
          )}

          {/* Eski "Oranlar" sekmesinin kalanları (beceri alanı, "Yapamam" nedenleri, ebeveynin notları) kapalı gelir */}
          <View style={styles.fold}>
            <Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityState={{ expanded: more }} style={styles.foldHead}>
              <Text style={styles.foldTitle}>{`Beceri alanı, "Yapamam" nedenleri, ebeveyn notları · son ${DEFAULT_WEEKS} hafta`}</Text>
              <Ionicons name={more ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
            </Pressable>
            {more && <RoutineTab {...inner} noSteps />}
          </View>
        </>
      )}

      <TaskDetail task={open} ctx={inner} onClose={() => { setOpen(null); emit('routine_row'); }} />
      {!data.sample && <SentCount ctx={ctx} onCount={setSent} />}
      <Modal visible={!!sheet} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSheet(null)}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.column}>
            <View style={styles.sheetHead}>
              <IconButton name="close" label="Kapat" onPress={() => setSheet(null)} />
              <Text style={styles.sheetTitle}>{ctx.client.child_name ? `${ctx.client.child_name} · ` : ''}Aileye öneriler</Text>
            </View>
            <View style={{ paddingHorizontal: 16 }}>
              <Segmented options={[{ id: 'suggest' as const, label: 'Öner' }, { id: 'sent' as const, label: `Gönderilenler${sent ? ` (${sent})` : ''}` }]}
                value={sheet ?? 'suggest'} onChange={setSheet} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
              {sheet && <SuggestionsTab {...ctx} section={sheet} onCount={setSent} />}
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

// "Gönderilenler (n)" sayısı pencere açılmadan da görünsün
function SentCount({ ctx, onCount }: { ctx: ClientCtx; onCount: (n: number) => void }) {
  useEffect(() => { listSuggestions(ctx.client.link_id).then((x) => onCount(x.length)).catch(() => {}); }, [ctx.client.link_id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/* ---------- Rutin kartı ---------- */

function RoutineCardView({ card, weeks, open, onToggle, first, narrow, tight, onStep }: {
  card: RoutineCard; weeks: number; open: boolean; onToggle: () => void; first: boolean; narrow: boolean; tight: boolean; onStep: (s: StepLine) => void;
}) {
  // Küçük telefonda (≤ 390 px) kutular biraz küçülür: "Desteğe ihtiyaç duyan" etiketi ad sütununa tek satır sığsın
  const size = tight ? 11 : narrow ? 13 : 16, gap = tight ? 2 : 3;
  const cellsW = 7 * size + 6 * gap;
  const has = card.rates.some((x) => x !== null);
  const compare = card.first !== null && card.last !== null;
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={`${card.title}, ${card.sub}, son 7 gün ${card.week === null ? 'planlı gün yok' : `yüzde ${card.week}`}`}
        style={({ pressed }) => [styles.cardHead, pressed && { backgroundColor: '#F7F8FA' }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.cardTitle} numberOfLines={2}>{card.title}</Text>
          <Text style={styles.small}>{card.sub}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.big}>{pc(card.week)}</Text>
          <Text style={styles.small}>son 7 gün</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {has && (
        <View style={styles.sparkRow} accessible
          accessibilityLabel={compare ? `${weeks} haftalık onay oranı: ilk 4 hafta yüzde ${card.first}, son 4 hafta yüzde ${card.last}` : `${weeks} haftalık onay oranı çizgisi`}>
          <View style={{ flex: 1, minWidth: 0 }}><View style={{ maxWidth: 420 }}><Sized height={32}>{(w) => <Spark rates={card.rates} width={w} height={32} />}</Sized></View></View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.small}>{`${weeks} hafta`}</Text>
            <Text style={styles.sparkVal}>{compare ? `%${card.first} → %${card.last}` : 'kayıt az'}</Text>
          </View>
        </View>
      )}
      {open && (
        <View>
          <View style={[styles.stepRow, styles.stepHead]}>
            <Text style={[styles.th, { flex: 1 }]}>ADIM</Text>
            <Text style={[styles.th, { width: cellsW, textAlign: 'center' }]}>SON 7 GÜN</Text>
            <Text style={[styles.th, { width: 54, textAlign: 'right' }]} numberOfLines={1}>4 HAFTA</Text>
          </View>
          {card.steps.map((s, i) => {
            const cls = s.cls ? CLS[s.cls] : FEW;   // sınıf için kayıt yetmiyorsa rapordaki gibi "az veri"
            const clsName = s.cls ?? 'Az veri';
            return (
              <CoachTarget key={s.task.id} id={first && i === 0 ? 'routine.row' : `routine.row.${card.id}.${i}`}>
                <Pressable onPress={() => onStep(s)} accessibilityRole="button"
                  accessibilityLabel={`${s.task.title}, ${clsName}, son 4 hafta ${s.rate4 === null ? 'kayıt yok' : `yüzde ${s.rate4}`}. Ayrıntıyı aç`}
                  style={({ pressed }) => [styles.stepRow, styles.rowLine, pressed && { backgroundColor: '#F7F8FA' }]}>
                  <View style={{ flex: 1, minWidth: 0, gap: 4, alignItems: 'flex-start' }}>
                    <Text style={styles.step} numberOfLines={2}>{s.task.emoji ? `${s.task.emoji} ` : ''}{s.task.title}</Text>
                    <Text style={[styles.pill, { backgroundColor: cls.bg, color: cls.fg }]} numberOfLines={1}>{clsName}</Text>
                  </View>
                  <View style={{ width: cellsW, flexDirection: 'row', gap }}>
                    {s.cells.map((c) => (
                      <View key={c.date} accessibilityLabel={`${dayName(c.date)}: ${CELL[c.state].label}`}><Box kind={BOX[c.state]} size={size} /></View>
                    ))}
                  </View>
                  <Text style={styles.rate}>{pc(s.rate4)}</Text>
                </Pressable>
              </CoachTarget>
            );
          })}
        </View>
      )}
    </Card>
  );
}

// 12 haftalık onay oranı: ölçeksiz küçük çizgi (yanında ilk ve son 4 haftanın değeri yazılı), ortada %50 çizgisi
function Spark({ rates, width, height }: { rates: (number | null)[]; width: number; height: number }) {
  const s = sparkPath(rates, width, height, 4);
  return (
    <Svg width={width} height={height}>
      <Line x1={4} x2={width - 4} y1={s.mid} y2={s.mid} stroke="#E1E0EB" strokeWidth={1} strokeDasharray="1 3" />
      {!!s.d && <Path d={s.d} fill="none" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />}
      {s.dots.map((p) => <Circle key={p.x} cx={p.x} cy={p.y} r={1.6} fill={INK} />)}
      {s.last && <Circle cx={s.last.x} cy={s.last.y} r={3} fill={colors.navy} />}
    </Svg>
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
                      {CELL[st].icon && <Ionicons name={CELL[st].icon!} size={15} color={CELL[st].color} style={{ marginTop: 2 }} />}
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
  sheetTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.navy },
  head: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  count: { flexGrow: 1, flexShrink: 1, flexBasis: 120, fontSize: 13, fontWeight: '600', color: colors.muted },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.navy, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  addText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  ghost: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  ghostText: { color: colors.navy, fontSize: 13, fontWeight: '600' },
  support: { marginTop: 14, backgroundColor: '#FFF3D6', borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 10, fontSize: 13.5, lineHeight: 20, color: '#5C4200' },
  supportLink: { fontWeight: '700', textDecorationLine: 'underline', color: '#5C4200' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.navy, lineHeight: 21 },
  big: { fontSize: 22, fontWeight: '800', color: colors.navy, lineHeight: 26, fontVariant: ['tabular-nums'] },
  sparkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  sparkVal: { fontSize: 13, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  stepHead: { backgroundColor: '#F7F8FA', paddingVertical: 7 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  th: { fontSize: 10.5, fontWeight: '700', color: colors.muted, letterSpacing: 0.4 },
  step: { fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 19 },
  pill: { fontSize: 11, fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  rate: { width: 54, textAlign: 'right', fontSize: 14, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  note: { fontSize: 11.5, color: colors.muted, marginTop: 8, lineHeight: 17 },
  link: { fontSize: 13.5, fontWeight: '700', color: colors.navy },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  fold: { marginTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 4 },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  foldTitle: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.navy },
  histRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
});
