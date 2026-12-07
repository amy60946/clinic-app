// Rapor Aşama 2 (ortak akislar.md 24 "Rapor Aşama 2" 4–5, rapor.md §7): hedef davranış kartındaki müdahale işaretleri
// (kullanıcıya "Dönemler", 7 Aralık 2026) ve "Yeni dönem" penceresi; hedef davranış formundaki tetikleyici / sonuç listesi düzenleyicisi.
// İşaret uzmanın kaydıdır, aile görmez; adı aileye yalnız gönderilen raporda görünür. Tablo yoksa (SQL uygulanmadı) bu parçalar hiç çizilmez.
import React, { useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import { Cta, Input, IconButton } from '../../components/ui';
import DateField from '../../components/DateField';
import { SheetFrame, GhostButton } from '../training/parts';
import { toISO, fromISO, addDays } from '../../dates';
import { longDate } from '../../lib/trendText';
import type { Task } from '../../lib/metrics';
import { BehaviorPhase, PhaseKind, MAX_OPTIONS, OPTION_MAX, OTHER_CHOICE } from '../../lib/behaviors';
import type { SuggestionInput } from '../../lib/clinic';
import { errorText } from '../../lib/errors';
import SuggestWindow from '../client/SuggestWindow';
import type { Picked } from '../client/SuggestionsTab';
import type { ClientCtx } from '../client/ClientScreen';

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
  const taskOf = (id: string | null) => (id ? tasks.find((t) => t.id === id) : undefined);
  return (
    <View style={bare ? st.bare : st.box}>
      {!bare && (
        <View style={st.head}>
          <Ionicons name="flag-outline" size={15} color={colors.navy} />
          <Text style={st.label}>Dönemler</Text>
        </View>
      )}
      {phases.map((p, i) => {
        const t = taskOf(p.task_id);
        return (
          <View key={p.id} style={[st.row, bare && i === 0 && st.rowFirst]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={st.title}>{p.label}</Text>
              <Text style={st.small}>
                {longDate(p.starts_on)}{p.kind === 'change' ? ' · Strateji değişikliği' : ''}{t ? ` · Adım: ${t.title}` : ''}
              </Text>
            </View>
            {!readOnly && <IconButton name="create-outline" label={`${p.label}: düzelt`} onPress={() => onEdit(p)} />}
            {!readOnly && <IconButton name="trash-outline" label={`${p.label}: sil`} onPress={(e) => onDelete(p, e)} />}
          </View>
        );
      })}
      {!readOnly && (
        <Pressable onPress={onAdd} style={st.linkRow} accessibilityRole="button" hitSlop={6}>
          <Text style={st.link}>+ Yeni dönem</Text>
        </Pressable>
      )}
      <Text style={st.small}>Rapor bu günün öncesini ve sonrasını karşılaştırır.</Text>
    </View>
  );
}

// suggest: dönem kaydedilince standart yoldan (addSuggestions) aileye önerilecek yeni rutin / adım paketleri.
// Sunucu bir dönemi yalnız ailede olan TEK adıma bağlar (task_id); henüz kabul edilmemiş öneriye bağ için sunucuda sütun gerekir.
export type PhaseDraft = { starts_on: string; label: string; task_id: string | null; suggest: SuggestionInput[][] };

export const DEFAULT_PHASE_LABEL = 'Yeni dönem';   // ad boş bırakılırsa (sunucu 1–60 karakter ister)
type DayPick = 'today' | 'yesterday' | 'other';
const MAX_PACKAGES = 5;
type Pkg = { key: number; title: string; list: SuggestionInput[] };

// Yeni dönem (kind: intervention; strateji değişikliğinden gelince change) ya da düzeltme (7 Aralık 2026, C3: kısa ve az adımlı).
// Varsayılan pencere: gün (Bugün · Dün · Başka gün; tarih alanı yalnız "Başka gün"de) + isteğe bağlı ad + Kaydet.
// "Rutin adımına bağla" standart öneri sayfasını alttan açar (SuggestWindow, seçme kipi; kullanıcı isteği 7 Aralık 2026):
// seçilenler bu pencerede listelenir, Kaydet'te yeni paketler aileye önerilir, ailede olan adım (en çok bir) döneme bağlanır.
export function PhaseSheet({ behaviorTitle, edit, kind, defaultLabel, tasks, today, taken, ctx, onClose, onSave }: {
  behaviorTitle: string; edit: BehaviorPhase | null; kind: PhaseKind; defaultLabel?: string; tasks: Task[]; today: string;
  taken: string[];   // bu davranışta dönemi olan öteki günler (bir günde tek dönem)
  ctx: Pick<ClientCtx, 'client' | 'me' | 'data'>;
  onClose: () => void; onSave: (d: PhaseDraft) => Promise<void>;
}) {
  const yesterday = toISO(addDays(fromISO(today), -1));
  const [day, setDay] = useState(edit?.starts_on ?? today);
  const [pick, setPick] = useState<DayPick>(day === today ? 'today' : day === yesterday ? 'yesterday' : 'other');
  const [label, setLabel] = useState(edit?.label ?? defaultLabel ?? '');
  const [task, setTask] = useState<string | null>(edit?.task_id ?? null);
  const [pkgs, setPkgs] = useState<Pkg[]>([]);
  const [linkOpen, setLinkOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextKey = useRef(1);
  const { min, max } = phaseRange(today);
  // Bitmiş adımlar listede yok (döneme bağlı olan kalır); adına göre sıralı
  const steps = useMemo(() => tasks.filter((t) => t.id === task || !t.end_date || t.end_date >= today)
    .sort((a, b) => a.title.localeCompare(b.title, 'tr')), [tasks, task, today]);
  const linkedTask = task ? tasks.find((t) => t.id === task) ?? null : null;
  const linked = !!task || pkgs.length > 0;
  const clash = taken.includes(day);
  const ok = day >= min && day <= max && !clash;
  const choose = (k: DayPick) => { setPick(k); if (k === 'today') setDay(today); if (k === 'yesterday') setDay(yesterday); };
  const onPick = (p: Picked) => {
    setLinkOpen(false);
    setError(null);
    if (p.kind === 'existing') { setTask(p.taskId); return; }
    if (pkgs.length >= MAX_PACKAGES) { setError(`En çok ${MAX_PACKAGES} rutin bağlanır.`); return; }
    setPkgs((x) => [...x, { key: nextKey.current++, title: p.title, list: p.list }]);
  };
  const save = async () => {
    if (!ok || busy) return;
    const first = task ? (linkedTask?.title ?? '') : pkgs[0]?.title ?? '';
    const name = label.trim() || first.trim() || DEFAULT_PHASE_LABEL;
    setBusy(true); setError(null);
    try {
      await onSave({ starts_on: day, label: name.slice(0, LABEL_MAX), task_id: task, suggest: pkgs.map((p) => p.list) });
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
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

      {!linked ? (
        <Pressable onPress={() => setLinkOpen(true)} style={st.linkRow} accessibilityRole="button" hitSlop={6}>
          <Text style={st.link}>+ Rutin ya da adım bağla</Text>
        </Pressable>
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={st.formLabel}>Bağlı rutin ve adımlar</Text>
          {task && (
            <View style={st.opt}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={st.optTitle}>{linkedTask?.emoji ? `${linkedTask.emoji} ` : ''}{linkedTask?.title ?? 'Adım'}</Text>
                <Text style={st.small}>ailede var</Text>
              </View>
              <IconButton name="close" label={`${linkedTask?.title ?? 'Adım'}: bağı kaldır`} onPress={() => setTask(null)} />
            </View>
          )}
          {pkgs.map((p) => (
            <View key={p.key} style={st.opt}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={st.optTitle}>{p.title}</Text>
                <Text style={st.small}>{p.list.length} adım · kaydedince aileye önerilir</Text>
              </View>
              <IconButton name="close" label={`${p.title}: kaldır`} onPress={() => setPkgs((x) => x.filter((y) => y.key !== p.key))} />
            </View>
          ))}
          <Pressable onPress={() => setLinkOpen(true)} style={st.linkRow} accessibilityRole="button" hitSlop={6}>
            <Text style={st.link}>+ Rutin ya da adım bağla</Text>
          </Pressable>
        </View>
      )}
      {error && <Text style={st.error}>{error}</Text>}

      <SuggestWindow visible={linkOpen} client={ctx.client} me={ctx.me} data={ctx.data} title="Rutin ya da adım bağla"
        onClose={() => setLinkOpen(false)}
        pick={{ onPick, existingId: task, existing: steps.map((t) => ({ id: t.id, title: t.title, emoji: t.emoji })) }} />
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
  dayChip: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff' },
  dayChipOn: { borderColor: colors.navy, backgroundColor: colors.navy },
  dayText: { fontSize: 14, fontWeight: '600', color: colors.navy },
  dayTextOn: { color: '#fff' },
  link: { color: colors.navy, fontWeight: '700', textDecorationLine: 'underline', fontSize: 13.5 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12, backgroundColor: '#fff' },
  optOn: { borderColor: colors.navy, backgroundColor: '#EEF1F8' },
  optTitle: { fontSize: 14, fontWeight: '600', color: colors.navy, flexShrink: 1 },
});
