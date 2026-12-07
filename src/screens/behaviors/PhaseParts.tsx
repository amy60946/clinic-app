// Rapor Aşama 2 (ortak akislar.md 24 "Rapor Aşama 2" 4–5, rapor.md §7): hedef davranış kartındaki müdahale işaretleri
// (kullanıcıya "Dönemler", 7 Aralık 2026) ve "Yeni dönem" penceresi; hedef davranış formundaki tetikleyici / sonuç listesi düzenleyicisi.
// İşaret uzmanın kaydıdır, aile görmez; adı aileye yalnız gönderilen raporda görünür. Tablo yoksa (SQL uygulanmadı) bu parçalar hiç çizilmez.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, GestureResponderEvent, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import { Cta, Input, IconButton } from '../../components/ui';
import DateField from '../../components/DateField';
import { SheetFrame, GhostButton } from '../training/parts';
import { toISO, fromISO, addDays } from '../../dates';
import { longDate } from '../../lib/trendText';
import type { Task } from '../../lib/metrics';
import type { TTask, TrendInput } from '../../lib/trendCore';
import { getTrendSource } from '../../lib/trendData';
import { BehaviorPhase, PhaseKind, MAX_OPTIONS, OPTION_MAX, OTHER_CHOICE, PHASE_TASK_MAX, phaseMultiSupported } from '../../lib/behaviors';
import { NO_ROUTINE } from '../../lib/routineCards';
import { errorText } from '../../lib/errors';

const FOOT = { height: 48, marginTop: 0, paddingHorizontal: 18 };
const LABEL_MAX = 60;

// Sunucudaki aralık (clinic_behavior_phases_guard): bugün − 730 … bugün + 30
export const phaseRange = (today: string) => ({ min: toISO(addDays(fromISO(today), -730)), max: toISO(addDays(fromISO(today), 30)) });

// bare: başlığı ve kutusu olmadan (ayrıntıdaki "Dönemler" açılır satırının içinde; başlık satırın kendisinde)
export function PhaseList({ phases, tasks, readOnly, bare, onAdd, onEdit, onDelete }: {
  phases: BehaviorPhase[]; tasks: Task[]; readOnly?: boolean; bare?: boolean;
  onAdd: () => void; onEdit: (p: BehaviorPhase) => void; onDelete: (p: BehaviorPhase, e?: GestureResponderEvent) => void;
}) {
  if (readOnly && !phases.length) return null;
  // "· Adım: X" / "· Adımlar: X, Y +n" (bulunamayan adım atlanır)
  const stepsText = (p: BehaviorPhase) => {
    const names = p.task_ids.map((id) => tasks.find((t) => t.id === id)?.title).filter((x): x is string => !!x);
    if (!names.length) return '';
    if (names.length === 1) return ` · Adım: ${names[0]}`;
    return ` · Adımlar: ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`;
  };
  return (
    <View style={bare ? st.bare : st.box}>
      {!bare && (
        <View style={st.head}>
          <Ionicons name="flag-outline" size={15} color={colors.navy} />
          <Text style={st.label}>Dönemler</Text>
        </View>
      )}
      {phases.map((p, i) => (
          <View key={p.id} style={[st.row, bare && i === 0 && st.rowFirst]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={st.title}>{p.label}</Text>
              <Text style={st.small}>
                {longDate(p.starts_on)}{p.kind === 'change' ? ' · Strateji değişikliği' : ''}{stepsText(p)}
              </Text>
            </View>
            {!readOnly && <IconButton name="create-outline" label={`${p.label}: düzelt`} onPress={() => onEdit(p)} />}
            {!readOnly && <IconButton name="trash-outline" label={`${p.label}: sil`} onPress={(e) => onDelete(p, e)} />}
          </View>
      ))}
      {!readOnly && (
        <Pressable onPress={onAdd} style={st.linkRow} accessibilityRole="button" hitSlop={6}>
          <Text style={st.link}>+ Yeni dönem</Text>
        </Pressable>
      )}
      <Text style={st.small}>Rapor bu günün öncesini ve sonrasını karşılaştırır.</Text>
    </View>
  );
}

export type PhaseDraft = { starts_on: string; label: string; task_ids: string[] };

export const DEFAULT_PHASE_LABEL = 'Yeni dönem';   // ad boş bırakılırsa (sunucu 1–60 karakter ister)
type DayPick = 'today' | 'yesterday' | 'other';
type StepGroup = { id: string; title: string; steps: Task[] };

// Adımlar rutinlerine göre (rutin adına göre sıralı, "Rutin dışı adımlar" en sonda; rutin içinde saatine göre). Rutin bilgisi
// raporla aynı kaynaktan (getTrendSource); gelmediyse hepsi "Rutin dışı adımlar".
function groupSteps(steps: Task[], info: Map<string, TTask>): StepGroup[] {
  const groups = new Map<string, StepGroup>();
  for (const t of steps) {
    const r = info.get(t.id);
    const id = r?.routine_id ?? NO_ROUTINE;
    if (!groups.has(id)) groups.set(id, { id, title: r?.routine_id ? (r.routine_title || 'Rutin') : 'Rutin dışı adımlar', steps: [] });
    groups.get(id)!.steps.push(t);
  }
  const list = [...groups.values()].sort((a, b) => Number(a.id === NO_ROUTINE) - Number(b.id === NO_ROUTINE) || a.title.localeCompare(b.title, 'tr'));
  for (const g of list) g.steps.sort((a, b) => (a.reminder ?? '99').localeCompare(b.reminder ?? '99') || a.title.localeCompare(b.title, 'tr'));
  return list;
}

// Yeni dönem (kind: intervention; strateji değişikliğinden gelince change) ya da düzeltme (7 Aralık 2026, C3: kısa ve az adımlı).
// Varsayılan pencere: gün (Bugün · Dün · Başka gün; tarih alanı yalnız "Başka gün"de) + isteğe bağlı ad + bağlı adımlar + Kaydet.
// "Adım bağla" (kullanıcı kararı 7 Aralık 2026, üçüncü tur): ailede olan adımlardan bir ya da birkaçı seçilir; seçim aynı
// pencerenin içinde ikinci görünümde (iOS'ta ikinci pencere açılmaz). Buradan yeni rutin önerilmez (Ev Rutinleri › Aileye öner).
// Sunucu listeyi tutmuyorsa (phaseMultiSupported false) tek seçim.
export function PhaseSheet({ behaviorTitle, edit, kind, defaultLabel, tasks, today, taken, source, onClose, onSave }: {
  behaviorTitle: string; edit: BehaviorPhase | null; kind: PhaseKind; defaultLabel?: string; tasks: Task[]; today: string;
  taken: string[];   // bu davranışta dönemi olan öteki günler (bir günde tek dönem)
  source: { linkId: string; childId: string; abc: TrendInput['abc'] };   // rutin adları için (raporla aynı veri)
  onClose: () => void; onSave: (d: PhaseDraft) => Promise<void>;
}) {
  const yesterday = toISO(addDays(fromISO(today), -1));
  const [day, setDay] = useState(edit?.starts_on ?? today);
  const [pick, setPick] = useState<DayPick>(day === today ? 'today' : day === yesterday ? 'yesterday' : 'other');
  const [label, setLabel] = useState(edit?.label ?? defaultLabel ?? '');
  const [ids, setIds] = useState<string[]>(edit?.task_ids ?? []);
  const [picking, setPicking] = useState<string[] | null>(null);   // seçim görünümü açıkken taslak seçim
  const [multi, setMulti] = useState<boolean | null>(null);        // null: henüz bilinmiyor (tek seçim)
  const [info, setInfo] = useState<Map<string, TTask> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { min, max } = phaseRange(today);
  useEffect(() => {
    let live = true;
    phaseMultiSupported().then((v) => live && setMulti(v)).catch(() => live && setMulti(false));
    getTrendSource(source.linkId, source.childId, today, source.abc)
      .then((r) => live && setInfo(new Map(r.tasks.map((t) => [t.id, t]))))
      .catch(() => live && setInfo(new Map()));
    return () => { live = false; };
  }, [source.linkId, source.childId, today]); // eslint-disable-line react-hooks/exhaustive-deps
  // Bitmiş adımlar listede yok (döneme bağlı olan kalır)
  const steps = useMemo(() => tasks.filter((t) => ids.includes(t.id) || !t.end_date || t.end_date >= today), [tasks, ids, today]);
  const groups = useMemo(() => groupSteps(steps, info ?? new Map()), [steps, info]);
  const routineOf = (id: string) => { const r = info?.get(id); return r?.routine_id ? (r.routine_title || 'Rutin') : null; };
  const linked = ids.map((id) => tasks.find((t) => t.id === id)).filter((t): t is Task => !!t);
  const clash = taken.includes(day);
  const ok = day >= min && day <= max && !clash;
  const choose = (k: DayPick) => { setPick(k); if (k === 'today') setDay(today); if (k === 'yesterday') setDay(yesterday); };
  const save = async () => {
    if (!ok || busy) return;
    const routines = [...new Set(linked.map((t) => routineOf(t.id)))];
    const auto = linked.length > 1
      ? (routines.length === 1 && routines[0] ? routines[0] : `${linked[0].title} +${linked.length - 1}`)
      : (linked[0]?.title ?? '');
    const name = label.trim() || auto.trim() || DEFAULT_PHASE_LABEL;
    setBusy(true); setError(null);
    try {
      await onSave({ starts_on: day, label: name.slice(0, LABEL_MAX), task_ids: linked.map((t) => t.id) });
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (picking) {
    const many = multi === true;
    const full = many && picking.length >= PHASE_TASK_MAX;
    const toggle = (id: string) => setPicking((cur) => {
      const c = cur ?? [];
      if (c.includes(id)) return c.filter((x) => x !== id);
      if (!many) return [id];
      return c.length >= PHASE_TASK_MAX ? c : [...c, id];
    });
    const toggleAll = (g: StepGroup) => setPicking((cur) => {
      const c = cur ?? [];
      const all = g.steps.every((t) => c.includes(t.id));
      if (all) return c.filter((x) => !g.steps.some((t) => t.id === x));
      const add = g.steps.map((t) => t.id).filter((x) => !c.includes(x));
      return [...c, ...add.slice(0, Math.max(0, PHASE_TASK_MAX - c.length))];
    });
    const back = () => setPicking(null);
    return (
      <SheetFrame title="Adım bağla" onClose={back}
        footer={<><GhostButton label="Vazgeç" onPress={back} />
          <Cta label={picking.length ? `Bağla (${picking.length})` : ids.length ? 'Bağı kaldır' : 'Bağla'} disabled={!picking.length && !ids.length}
            onPress={() => { if (!picking.length && !ids.length) return; setIds(picking); setPicking(null); setError(null); }} style={FOOT} testID="phase-steps-done" /></>}>
        <Text style={st.small}>{behaviorTitle}</Text>
        {multi === false && <Text style={st.small}>Birden çok adım için veritabanı güncellemesi bekleniyor; şimdilik tek adım.</Text>}
        {full && <Text style={st.small}>En çok {PHASE_TASK_MAX} adım bağlanabilir.</Text>}
        {!info ? <ActivityIndicator color={colors.navy} style={{ marginTop: 20 }} /> : !groups.length ? (
          <Text style={st.body}>Ailede henüz adım yok. Ev Rutinleri › Aileye öner ile rutin önerebilirsin; aile ekleyince buradan bağlarsın.</Text>
        ) : groups.map((g) => {
          const all = g.steps.every((t) => picking.includes(t.id));
          return (
            <View key={g.id} style={st.group}>
              {many ? (
                <Pressable onPress={() => toggleAll(g)} style={st.groupHead} accessibilityRole="checkbox" accessibilityState={{ checked: all }}
                  aria-checked={all} accessibilityLabel={`${g.title}: bütün adımlar`} testID="phase-step-all">
                  <Ionicons name={all ? 'checkbox' : 'square-outline'} size={22} color={all ? colors.navy : colors.muted} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={st.optTitle}>{g.title}</Text>
                    <Text style={st.small}>{g.steps.length} adım · {all ? 'hepsi seçili' : 'hepsini seç'}</Text>
                  </View>
                </Pressable>
              ) : (
                <View style={st.groupHead}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={st.optTitle}>{g.title}</Text>
                    <Text style={st.small}>{g.steps.length} adım</Text>
                  </View>
                </View>
              )}
              {g.steps.map((t) => {
                const on = picking.includes(t.id);
                const off = full && !on;
                return (
                  <Pressable key={t.id} onPress={() => toggle(t.id)} disabled={off} style={[st.stepRow, off && { opacity: 0.45 }]}
                    accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={many ? { checked: on, disabled: off } : { selected: on }}
                    aria-checked={on} accessibilityLabel={t.title} testID="phase-step">
                    <Ionicons name={many ? (on ? 'checkbox' : 'square-outline') : (on ? 'radio-button-on' : 'radio-button-off')} size={22}
                      color={on ? colors.navy : colors.muted} />
                    {!!t.emoji && <Text style={{ fontSize: 18 }}>{t.emoji}</Text>}
                    <Text style={[st.body, { flex: 1 }]}>{t.title}</Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </SheetFrame>
    );
  }

  const days: { k: DayPick; label: string }[] = [{ k: 'today', label: 'Bugün' }, { k: 'yesterday', label: 'Dün' }, { k: 'other', label: 'Başka gün' }];
  return (
    <SheetFrame title={edit ? 'Dönemi düzelt' : 'Yeni dönem'} onClose={onClose}
      footer={<><GhostButton label="Vazgeç" onPress={onClose} /><Cta label="Kaydet" onPress={save} busy={busy} disabled={!ok} style={FOOT} /></>}>
      <Text style={st.small}>{behaviorTitle}</Text>

      <View>
        <Text style={st.formLabel}>Başladığı gün</Text>
        <View style={st.dayRow} accessibilityRole="radiogroup">
          {days.map((d) => {
            const on = pick === d.k;
            return (
              <Pressable key={d.k} onPress={() => choose(d.k)} style={[st.dayChip, on && st.dayChipOn]} accessibilityRole="radio"
                accessibilityState={{ selected: on }} accessibilityLabel={d.label}>
                <Text style={[st.dayText, on && st.dayTextOn]}>{d.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {pick === 'other' && (
        <DateField mode="date" value={day} onChange={(v) => v && setDay(v.slice(0, 10))} placeholder="Gün seç" format={longDate}
          minimumDate={fromISO(min)} maximumDate={fromISO(max)} />
      )}
      {clash && <Text style={st.error}>Bu günde zaten bir dönem var.</Text>}

      <View style={{ gap: 6 }}>
        <Text style={st.formLabel}>Ad (isteğe bağlı)</Text>
        <Input value={label} onChangeText={setLabel} maxLength={LABEL_MAX} placeholder={DEFAULT_PHASE_LABEL} accessibilityLabel="Dönemin adı" />
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ gap: 2 }}>
          <Text style={st.formLabel}>Bağlı adımlar</Text>
          <Text style={st.small}>Rapor, bu adımların yapıldığı günlerle olayları yan yana gösterir.</Text>
        </View>
        {linked.map((t) => {
          const r = routineOf(t.id);
          return (
            <View key={t.id} style={st.opt}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={st.optTitle}>{t.emoji ? `${t.emoji} ` : ''}{t.title}</Text>
                {!!r && <Text style={st.small}>{r}</Text>}
              </View>
              <Pressable onPress={() => setIds((x) => x.filter((y) => y !== t.id))} hitSlop={6} style={st.remove} accessibilityRole="button"
                accessibilityLabel={`${t.title}: bağı kaldır`} testID="phase-step-remove">
                <Ionicons name="close" size={20} color={colors.navy} />
              </Pressable>
            </View>
          );
        })}
        <Pressable onPress={() => setPicking(ids)} style={st.linkRow} accessibilityRole="button" hitSlop={6} testID="phase-steps-open">
          <Text style={st.link}>{linked.length ? 'Adımları değiştir' : '+ Adım bağla'}</Text>
        </Pressable>
      </View>
      {error && <Text style={st.error}>{error}</Text>}
    </SheetFrame>
  );
}

// Tetikleyici / sonuç listesi: en çok 10, her biri en çok 80 karakter; "Diğer" yazılmaz (ebeveyne kendiliğinden sunulur)
export function OptionList({ label, hint, add, item, values, onChange }: {
  label: string; hint: string; add: string; item: string; values: string[]; onChange: (v: string[]) => void;
}) {
  const other = values.some((v) => v.trim().toLocaleLowerCase('tr') === OTHER_CHOICE.toLocaleLowerCase('tr'));
  return (
    <>
      <Text style={st.formLabel}>{label}</Text>
      <Text style={st.small}>{hint}</Text>
      {values.map((v, i) => (
        <View key={i} style={st.optRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Input value={v} onChangeText={(t) => onChange(values.map((y, j) => (j === i ? t : y)))} maxLength={OPTION_MAX}
              placeholder={`${item} ${i + 1}`} accessibilityLabel={`${item} ${i + 1}`} />
          </View>
          <IconButton name="close" label={`${item} ${i + 1}: kaldır`} onPress={() => onChange(values.filter((_, j) => j !== i))} />
        </View>
      ))}
      {other && <Text style={st.error}>"{OTHER_CHOICE}" ebeveyne kendiliğinden sunulur; listeye yazmana gerek yok (kaydederken çıkarılır).</Text>}
      {values.length < MAX_OPTIONS && (
        <Pressable onPress={() => onChange([...values, ''])} style={st.linkRow} accessibilityRole="button" hitSlop={6}>
          <Text style={st.link}>+ {add}</Text>
        </Pressable>
      )}
    </>
  );
}

const st = StyleSheet.create({
  bare: { gap: 8 },
  rowFirst: { borderTopWidth: 0, paddingTop: 0 },
  box: { gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, backgroundColor: '#FAFBFC' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: colors.navy },
  formLabel: { fontSize: 13, fontWeight: '700', color: colors.navy, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  title: { fontSize: 14, fontWeight: '700', color: colors.navy, flexShrink: 1 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20, flexShrink: 1 },
  small: { fontSize: 12.5, color: colors.muted, flexShrink: 1 },
  error: { fontSize: 13, color: colors.danger, fontWeight: '600', flexShrink: 1 },
  linkRow: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  dayRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  dayChip: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  dayChipOn: { borderColor: colors.navy, backgroundColor: colors.navy },
  dayText: { fontSize: 14, fontWeight: '600', color: colors.navy },
  dayTextOn: { color: colors.onInk },
  link: { color: colors.navy, fontWeight: '700', textDecorationLine: 'underline', fontSize: 13.5 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12, backgroundColor: colors.card },
  optTitle: { fontSize: 14, fontWeight: '600', color: colors.navy, flexShrink: 1 },
  remove: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  group: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.card, overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, minHeight: 52, backgroundColor: '#FAFBFC' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
