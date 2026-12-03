// Rapor Aşama 2 (ortak akislar.md 24 "Rapor Aşama 2" 4–5, rapor.md §7): hedef davranış kartındaki müdahale işaretleri ve
// "Müdahale başlat" penceresi; hedef davranış formundaki tetikleyici / sonuç listesi düzenleyicisi.
// İşaret uzmanın kaydıdır, aile görmez; adı aileye yalnız gönderilen raporda görünür. Tablo yoksa (SQL uygulanmadı) bu parçalar hiç çizilmez.
import React, { useMemo, useState } from 'react';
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

const FOOT = { height: 48, marginTop: 0, paddingHorizontal: 18 };
const LABEL_MAX = 60;

// Sunucudaki aralık (clinic_behavior_phases_guard): bugün − 730 … bugün + 30
export const phaseRange = (today: string) => ({ min: toISO(addDays(fromISO(today), -730)), max: toISO(addDays(fromISO(today), 30)) });

// bare: başlığı ve kutusu olmadan (ayrıntıdaki "Müdahale işaretleri" açılır satırının içinde; başlık satırın kendisinde)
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
          <Text style={st.label}>Müdahale işaretleri</Text>
        </View>
      )}
      {!phases.length && (
        <Text style={st.small}>Ailenin evde yeni bir yaklaşıma başladığı günü işaretle: raporda kesikli çizgi olur, önce / sonra bu günden karşılaştırılır.</Text>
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
          <Text style={st.link}>+ Müdahale başlat</Text>
        </Pressable>
      )}
      <Text style={st.small}>Aile görmez; adı yalnız aileye gönderdiğin raporda görünür.</Text>
    </View>
  );
}

export type PhaseDraft = { starts_on: string; label: string; task_id: string | null };

// Yeni işaret (kind: intervention; strateji değişikliğinden gelince change) ya da düzeltme. Gün varsayılanı bugün.
export function PhaseSheet({ behaviorTitle, edit, kind, defaultLabel, tasks, today, taken, onClose, onSave }: {
  behaviorTitle: string; edit: BehaviorPhase | null; kind: PhaseKind; defaultLabel?: string; tasks: Task[]; today: string;
  taken: string[];   // bu davranışta işareti olan öteki günler (bir günde tek işaret)
  onClose: () => void; onSave: (d: PhaseDraft) => void;
}) {
  const [day, setDay] = useState(edit?.starts_on ?? today);
  const [label, setLabel] = useState(edit?.label ?? defaultLabel ?? '');
  const [task, setTask] = useState<string | null>(edit?.task_id ?? null);
  const { min, max } = phaseRange(today);
  // Bitmiş adımlar listede yok (işarete bağlı olan kalır); adına göre sıralı
  const steps = useMemo(() => tasks.filter((t) => t.id === task || !t.end_date || t.end_date >= today)
    .sort((a, b) => a.title.localeCompare(b.title, 'tr')), [tasks, task, today]);
  const clash = taken.includes(day);
  const ok = !!label.trim() && day >= min && day <= max && !clash;
  const change = (edit?.kind ?? kind) === 'change';
  const save = () => { if (!ok) return; onSave({ starts_on: day, label: label.trim().slice(0, LABEL_MAX), task_id: task }); onClose(); };
  return (
    <SheetFrame title={edit ? 'Müdahale işaretini düzelt' : change ? 'Yeni dönem' : 'Müdahale başlat'} onClose={onClose}
      footer={<><GhostButton label="Vazgeç" onPress={onClose} /><Cta label="Kaydet" onPress={save} disabled={!ok} style={FOOT} /></>}>
      <Text style={st.small}>{behaviorTitle}</Text>
      <Text style={st.body}>Raporda bu günden önceki ve sonraki haftalar karşılaştırılır (önce en az 3, sonra en az 5 haftalık kayıt gerekir). Aile görmez.</Text>

      <Text style={st.formLabel}>Başladığı gün</Text>
      <DateField mode="date" value={day} onChange={(v) => v && setDay(v.slice(0, 10))} placeholder="Gün seç" format={longDate}
        minimumDate={fromISO(min)} maximumDate={fromISO(max)} />
      {clash && <Text style={st.error}>Bu davranışta o gün zaten bir işaret var; başka bir gün seç ya da var olanın adını düzelt.</Text>}

      <Text style={st.formLabel}>Kısa ad</Text>
      <Text style={st.small}>Raporda çizginin üstünde yazar.</Text>
      <Input value={label} onChangeText={setLabel} maxLength={LABEL_MAX} placeholder="ör. Önceden uyarı ve zamanlayıcı" accessibilityLabel="Kısa ad" />

      <Text style={st.formLabel}>Bağlı rutin adımı (isteğe bağlı)</Text>
      <Text style={st.small}>Müdahale bir rutin adımıysa seç: raporda adımın onaylandığı günlerle olaylar yan yana konur.</Text>
      {[{ id: null as string | null, title: 'Yok', emoji: '' }, ...steps].map((t) => {
        const on = task === t.id;
        return (
          <Pressable key={t.id ?? '-'} onPress={() => setTask(t.id)} style={[st.opt, on && st.optOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
            <Text style={[st.optTitle, { flex: 1 }]}>{t.emoji ? `${t.emoji} ` : ''}{t.title}</Text>
            <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? colors.navy : colors.faint} />
          </Pressable>
        );
      })}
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
  linkRow: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  link: { color: colors.navy, fontWeight: '700', textDecorationLine: 'underline', fontSize: 13.5 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12, backgroundColor: '#fff' },
  optOn: { borderColor: colors.navy, backgroundColor: '#EEF1F8' },
  optTitle: { fontSize: 14, fontWeight: '600', color: colors.navy, flexShrink: 1 },
});
