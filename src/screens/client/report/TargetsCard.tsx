// Sayısal hedefler (ortak sozlesme/rapor.md §15): raporun sonundaki ek ve "Sayısal hedef" penceresi. Yalnız uzman görür.
// Hedef yoksa yalnız "+ Sayısal hedef ekle" düğmesi durur (ek görünmez); tablo sunucuda yoksa hiçbiri çizilmez.
// Moyo değer önermez: alanlar boş açılır.
import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass } from '../../../theme';
import { Card, Cta, Input, Label, SmallButton } from '../../../components/ui';
import DateField from '../../../components/DateField';
import { confirmSpec, useActionMenu } from '../../../components/ActionMenu';
import { SheetFrame, GhostButton } from '../../training/parts';
import { fromISO, toISO, addDays } from '../../../dates';
import { errorText } from '../../../lib/errors';
import { longDate } from '../../../lib/trendText';
import { saveTarget, deleteTarget } from '../../../lib/targetStore';
import type { TrendReport, TTarget } from '../../../lib/trendCore';
import { measureUnit, parseTarget, reviewText, statusText, targetOf, targetRows, targetText, targetTopics, TARGET_NOTE, type TargetTopic } from '../../../lib/reportTargets';

const WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);
const FOOT = { height: 48, marginTop: 0, paddingHorizontal: 18 };

export default function TargetsCard({ t, link, readOnly, onChanged }: {
  t: TrendReport; link: { clinic_id: string; link_id: string }; readOnly?: boolean; onChanged: () => void;
}) {
  const rows = useMemo(() => targetRows(t), [t]);
  const free = useMemo(() => targetTopics(t).filter((x) => !targetOf(t, x)), [t]);
  const [info, setInfo] = useState(false);
  const [sheet, setSheet] = useState<null | { topic: TargetTopic | null; edit: TTarget | null }>(null);
  if (!t.targets || (!rows.length && (readOnly || !free.length))) return null;
  return (
    <>
      {rows.length > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Label>Sayısal hedefler</Label>
          <Pressable onPress={() => setInfo((x) => !x)} hitSlop={12} accessibilityRole="button" accessibilityState={{ expanded: info }}
            accessibilityLabel={info ? 'Açıklamayı kapat' : 'Sayısal hedefler nasıl hesaplanır?'} testID="target-info" style={{ padding: 4, marginTop: 16 }}>
            <Ionicons name={info ? 'information-circle' : 'information-circle-outline'} size={19} color={colors.ink} />
          </Pressable>
        </View>
      )}
      {rows.length > 0 && info && <Text style={[st.small, { marginBottom: 8 }]} accessibilityLiveRegion="polite" testID="target-info-text">{TARGET_NOTE}</Text>}
      {rows.length > 0 && (
        <Card style={{ gap: 0 }}>
          <View testID="report-targets">
            {rows.map((r, i) => {
              const tone = r.good === true ? { bg: colors.okBg, fg: colors.ok } : r.good === false ? { bg: colors.dangerBg, fg: colors.danger } : { bg: colors.inset, fg: colors.muted };
              const body = (
                <>
                  <View style={st.head}>
                    <Text style={st.topic}>{r.topic.title}</Text>
                    <View style={[st.tag, { backgroundColor: tone.bg }]}><Text style={[st.tagText, { color: tone.fg }]}>{statusText(r)}</Text></View>
                  </View>
                  <Text style={st.goal}>{r.goal}</Text>
                  <Text style={st.small}>{r.status === 'few' ? 'Karşılaştırmaya yetecek kayıt yok.' : `Başlangıç ${r.start} · Son dönem ${r.now}`}</Text>
                  <Text style={st.small}>{`Bakılacak gün: ${reviewText(r)}`}</Text>
                </>
              );
              const style = [st.row, i > 0 && st.sep];
              return readOnly ? <View key={r.target.id} style={style}>{body}</View> : (
                <Pressable key={r.target.id} style={style} onPress={() => setSheet({ topic: r.topic, edit: r.target })} accessibilityRole="button"
                  accessibilityLabel={`${r.topic.title}. ${r.goal}. ${statusText(r)}. Düzelt`} testID="target-row">{body}</Pressable>
              );
            })}
          </View>
        </Card>
      )}
      {!readOnly && free.length > 0 && (
        <View style={{ alignSelf: 'flex-start' }} testID="target-add">
          <SmallButton label="+ Sayısal hedef ekle" onPress={() => setSheet({ topic: free.length === 1 ? free[0] : null, edit: null })} />
        </View>
      )}
      {sheet && (
        <TargetSheet {...sheet} topics={free} today={t.today} link={link} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); onChanged(); }} />
      )}
    </>
  );
}

function TargetSheet({ topic: first, edit, topics, today, link, onClose, onSaved }: {
  topic: TargetTopic | null; edit: TTarget | null; topics: TargetTopic[]; today: string; link: { clinic_id: string; link_id: string };
  onClose: () => void; onSaved: () => void;
}) {
  const [topic, setTopic] = useState<TargetTopic | null>(first);
  // Ölçüm ya da yön sonradan değiştiyse eski sayı yeni ölçüme taşınmaz
  const same = !!edit && !!topic && edit.measure === topic.measure && edit.bound === topic.bound;
  const [value, setValue] = useState(edit && same ? String(edit.value).replace('.', ',') : '');
  const [weeks, setWeeks] = useState<number | null>(edit?.streak_weeks ?? null);
  const [day, setDay] = useState<string | undefined>(edit?.review_on);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, openMenu] = useActionMenu();
  const v = topic ? parseTarget(value, topic.measure) : null;
  // Günü geçmiş hedefin öteki alanları düzeltilebilir; yeni yazılan gün bugün ya da sonrası olmalı
  const dayOk = !!day && (day >= today || day === edit?.review_on);
  const ok = !!topic && v !== null && !!weeks && dayOk;
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await fn(); onSaved(); } catch (e) { setError(errorText(e)); setBusy(false); }
  };
  return (
    <SheetFrame title="Sayısal hedef" onClose={onClose}
      footer={(
        <>
          {edit && <GhostButton danger label="Hedefi sil" onPress={() => openMenu(confirmSpec('Sayısal hedef silinsin mi?', 'Rapordaki satırı ve grafikteki çizgisi kalkar. Kayıtlar durur.', 'Sil', () => run(() => deleteTarget(edit.id))))} />}
          <Cta label="Kaydet" busy={busy} disabled={!ok} testID="target-save" style={FOOT}
            onPress={() => { if (ok) run(() => saveTarget(link, topic!, { value: v!, streak_weeks: weeks!, review_on: day! }, edit?.id)); }} />
        </>
      )}>
      <View style={{ gap: 8 }}>
        <Text style={st.formLabel}>Konu</Text>
        {(edit || topics.length <= 1) ? <Text style={st.goal}>{topic?.title}</Text> : (
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {topics.map((x) => {
              const on = topic?.id === x.id;
              return (
                <Pressable key={`${x.kind}:${x.id}`} onPress={() => { if (!on) { setTopic(x); setValue(''); } }} style={[st.opt, on && st.optOn]} accessibilityRole="radio"
                  accessibilityState={{ checked: on, selected: on }} accessibilityLabel={x.title} testID="target-topic">
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={st.optTitle}>{x.title}</Text>
                    <Text style={st.small}>{x.kind === 'routine' ? 'Rutin · haftalık onay oranı' : x.measure === 'duration' ? 'Hedef davranış · olay başına süre' : 'Hedef davranış · haftalık olay sayısı'}</Text>
                  </View>
                  {on && <Ionicons name="checkmark" size={18} color={colors.ink} />}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
      {topic && (
        <>
          <View style={{ gap: 6 }}>
            <Text style={st.formLabel}>{`Hedef değer · ${topic.bound === 'max' ? 'en çok' : 'en az'} kaç ${measureUnit(topic.measure)}${topic.measure === 'duration' ? ' (olay başına)' : topic.measure === 'rate' ? ' onay' : ' (haftada)'}`}</Text>
            <Input value={value} onChangeText={setValue} keyboardType="decimal-pad" maxLength={5} accessibilityLabel="Hedef değer" testID="target-value" />
            {value.trim() !== '' && v === null && <Text style={st.error}>{topic.measure === 'rate' ? '0 ile 100 arasında bir sayı yaz.' : '0 ile 999 arasında bir sayı yaz.'}</Text>}
          </View>
          <View style={{ gap: 8 }}>
            <Text style={st.formLabel}>Art arda kaç hafta</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
              {WEEKS.map((n) => (
                <Pressable key={n} onPress={() => setWeeks(n)} style={[st.chip, weeks === n && st.chipOn]} accessibilityRole="radio" accessibilityState={{ checked: weeks === n, selected: weeks === n }}
                  accessibilityLabel={`${n} hafta`} testID={`target-weeks-${n}`}>
                  <Text style={[st.chipText, weeks === n && { color: colors.onInk }]}>{n}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={st.formLabel}>Hedefe bakılacak gün</Text>
            <DateField mode="date" value={day} onChange={(x) => setDay(x?.slice(0, 10))} placeholder="Gün seç" format={longDate}
              minimumDate={fromISO(today)} maximumDate={fromISO(toISO(addDays(fromISO(today), 730)))} />
            {!!day && !dayOk && <Text style={st.error}>Bugünü ya da sonraki bir günü seç.</Text>}
          </View>
          {ok && <Text style={st.goal} testID="target-preview">{`${targetText({ measure: topic.measure, bound: topic.bound, value: v!, streak_weeks: weeks! })}.`}</Text>}
          <Text style={st.small}>Yalnız sen ve yetkili ekibin görür. Aileye giden rapora girmez.</Text>
        </>
      )}
      {error && <Text style={st.error}>{error}</Text>}
      {menu}
    </SheetFrame>
  );
}

const st = StyleSheet.create({
  row: { gap: 3, paddingVertical: 12 },
  sep: { borderTopWidth: 1, borderTopColor: colors.line },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  topic: { fontSize: 15, fontWeight: '700', color: colors.text, flexGrow: 1, flexShrink: 1, minWidth: 120 },
  goal: { fontSize: 15, color: colors.text, fontWeight: '600', flexShrink: 1 },
  tag: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, maxWidth: '100%' },
  tagText: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  small: { fontSize: 12.5, lineHeight: 18, color: colors.muted, flexShrink: 1 },
  formLabel: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 6 },
  error: { fontSize: 13, color: colors.danger, fontWeight: '600', flexShrink: 1 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, padding: 12, backgroundColor: colors.inset, borderWidth: 1.5, borderColor: colors.inset },
  optOn: { borderColor: colors.ink, backgroundColor: colors.card },
  optTitle: { fontSize: 14, fontWeight: '600', color: colors.text, flexShrink: 1 },
  chip: { minHeight: 44, minWidth: 48, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.inset, ...glass.control, backgroundColor: colors.inset },
  chipOn: { borderColor: colors.ink, ...glass.ink, backgroundColor: colors.ink },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
});
