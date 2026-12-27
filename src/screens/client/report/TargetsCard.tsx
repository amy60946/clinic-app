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
import { SheetFrame, GhostButton } from '../../../components/SheetFrame';
import { fromISO, toISO, addDays } from '../../../dates';
import { errorText } from '../../../lib/errors';
import { longDate } from '../../../lib/trendText';
import { saveTarget, deleteTarget } from '../../../lib/targetStore';
import type { TrendReport, TTarget } from '../../../lib/trendCore';
import { baseline, measureUnit, parseTarget, reviewText, statusText, targetOf, targetRow, targetRows, targetText, targetTopics, TARGET_NOTE, type TargetTopic } from '../../../lib/reportTargets';
import { lowerTr } from '../../../lib/trCase';

const WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);
const FOOT = { height: 48, marginTop: 0, paddingHorizontal: 18 };

type Link = { clinic_id: string; link_id: string };
const KIND_TEXT = (x: TargetTopic) => (x.kind === 'routine' ? 'Rutin · haftalık onay oranı' : x.kind === 'task' ? 'Adım · haftalık onay oranı'
  : x.measure === 'duration' ? 'Hedef davranış · olay başına süre' : 'Hedef davranış · haftalık olay sayısı');
const toneOf = (good: boolean | null) => (good === true ? { bg: colors.okBg, fg: colors.ok } : good === false ? { bg: colors.dangerBg, fg: colors.danger } : { bg: colors.inset, fg: colors.muted });

// Konunun kendi yerinde (hedef davranış ayrıntısı, rutin kartı, adım ayrıntısı) sayısal hedefi: varsa hedef ve durumu (dokununca
// düzeltilir), yoksa başlangıcın hazır olup olmadığı ve "Hedef koy". Tablo sunucuda yoksa ya da örnekte çizilmez.
export function TargetLine({ t, topic, link, onChanged, readOnly, inCard }: { t: TrendReport | null | undefined; topic: TargetTopic; link: Link; onChanged: () => void; readOnly?: boolean; inCard?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!t?.targets || readOnly) return null;
  const g = targetOf(t, topic);
  const r = g ? targetRow(t, topic, g) : null;
  const base = baseline(t, topic);
  const tone = toneOf(r?.good ?? null);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[st.line, inCard && { marginHorizontal: 16, marginTop: 0, marginBottom: 16 }]} accessibilityRole="button" testID="target-line"
        accessibilityLabel={r ? `Sayısal hedef: ${r.goal}. ${statusText(r)}. Düzelt` : `${base.ready ? 'Başlangıç hazır. ' : ''}${base.text}. Sayısal hedef koy`}>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={st.formLabel0}>{r || !base.ready ? 'Sayısal hedef' : 'Başlangıç hazır'}</Text>
          <Text style={r || base.ready ? st.goal : st.small}>{r ? r.goal : `${base.text}.`}</Text>
          {r && (
            <View style={st.head}>
              <View style={[st.tag, { backgroundColor: tone.bg }]}><Text style={[st.tagText, { color: tone.fg }]}>{statusText(r)}</Text></View>
              <Text style={st.small}>{reviewText(r)}</Text>
            </View>
          )}
        </View>
        {r ? <Ionicons name="create-outline" size={18} color={colors.muted} /> : <Text style={st.put}>Hedef koy</Text>}
      </Pressable>
      {open && <TargetSheet topic={topic} edit={g} topics={[topic]} today={t.today} link={link} t={t} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); onChanged(); }} />}
    </>
  );
}
// Kapalı kartta tek satır: yalnız hedef varsa ya da başlangıç hazırsa
export function TargetHint({ t, topic, bare }: { t: TrendReport | null | undefined; topic: TargetTopic; bare?: boolean }) {
  if (!t?.targets) return null;
  const g = targetOf(t, topic);
  const r = g ? targetRow(t, topic, g) : null;
  if (!r && !baseline(t, topic).ready) return null;
  return <Text style={[st.hint, bare && { paddingHorizontal: 0, paddingBottom: 0 }]} testID="target-hint">{r ? `Hedef: ${lowerTr(r.goal.charAt(0))}${r.goal.slice(1)} · ${statusText(r)}` : 'Başlangıç hazır · sayısal hedef koyabilirsin'}</Text>;
}

export default function TargetsCard({ t, link, readOnly, onChanged }: {
  t: TrendReport; link: Link; readOnly?: boolean; onChanged: () => void;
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
              const tone = toneOf(r.good);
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
        <TargetSheet {...sheet} topics={free} today={t.today} link={link} t={t} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); onChanged(); }} />
      )}
    </>
  );
}

// Üç alan: hedef pencerede ve yeni hedef davranış formunda aynı (Moyo değer önermez, alanlar boş açılır)
export type TargetDraft = { value: string; weeks: number | null; day: string | undefined };
export const NO_TARGET: TargetDraft = { value: '', weeks: null, day: undefined };
export const targetStarted = (d: TargetDraft) => !!d.value.trim() || d.weeks !== null || !!d.day;
// Günü geçmiş hedefin öteki alanları düzeltilebilir (keepDay); yeni yazılan gün bugün ya da sonrası olmalı
export function readTarget(d: TargetDraft, topic: Pick<TargetTopic, 'measure'>, today: string, keepDay?: string): Pick<TTarget, 'value' | 'streak_weeks' | 'review_on'> | null {
  const v = parseTarget(d.value, topic.measure);
  return v !== null && d.weeks && d.day && (d.day >= today || d.day === keepDay) ? { value: v, streak_weeks: d.weeks, review_on: d.day } : null;
}
// Rakamın neyi saydığı ("i" içinde; Oguz'un isteği 22 Aralık 2026): dördü de yazar, konunun kendi ölçümü üstte ve koyu
const COUNTS: { m: TargetTopic['measure']; name: string; text: string }[] = [
  { m: 'frequency', name: 'Sıklık', text: 'haftada kaç kez olduğu.' },
  { m: 'duration', name: 'Süre', text: 'olay başına kaç dakika sürdüğü.' },
  { m: 'abc', name: 'Yalnız ABC', text: 'haftada kaç olay bildirildiği. Öncül ve sonuç bilgisine rakam konmaz.' },
  { m: 'rate', name: 'Rutin ve adım', text: 'haftada planlananların yüzde kaçının onaylandığı.' },
];
export function TargetFields({ topic, today, d, onChange, keepDay }: { topic: Pick<TargetTopic, 'measure' | 'bound'>; today: string; d: TargetDraft; onChange: (d: TargetDraft) => void; keepDay?: string }) {
  const got = readTarget(d, topic, today, keepDay);
  const [help, setHelp] = useState(false);
  const counts = [...COUNTS.filter((x) => x.m === topic.measure), ...COUNTS.filter((x) => x.m !== topic.measure)];
  return (
    <>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={[st.formLabel, { flexShrink: 1 }]}>{`Hedef değer · ${topic.bound === 'max' ? 'en çok' : 'en az'} kaç ${measureUnit(topic.measure)}${topic.measure === 'duration' ? ' (olay başına)' : topic.measure === 'rate' ? ' onay (haftada)' : ' (haftada)'}`}</Text>
          <Pressable onPress={() => setHelp((x) => !x)} hitSlop={10} accessibilityRole="button" accessibilityState={{ expanded: help }} style={{ padding: 4 }}
            accessibilityLabel={help ? 'Açıklamayı kapat' : 'Rakam neyi sayar?'} testID="target-count-info">
            <Ionicons name={help ? 'information-circle' : 'information-circle-outline'} size={19} color={colors.ink} />
          </Pressable>
        </View>
        {help && (
          <View style={st.help} accessibilityLiveRegion="polite" testID="target-count-text">
            <Text style={st.formLabel0}>Hangi kayıt türünde rakam neyi sayar</Text>
            {counts.map((x) => (
              <Text key={x.m} style={[st.small, x.m === topic.measure && { color: colors.text, fontWeight: '600' }]}>
                {`${x.name}${x.m === topic.measure ? ' (bu hedef)' : ''}: ${x.text}`}
              </Text>
            ))}
          </View>
        )}
        <Input value={d.value} onChangeText={(value: string) => onChange({ ...d, value })} keyboardType="decimal-pad" maxLength={5} accessibilityLabel="Hedef değer" testID="target-value" />
        {d.value.trim() !== '' && parseTarget(d.value, topic.measure) === null && <Text style={st.error}>{topic.measure === 'rate' ? '0 ile 100 arasında bir sayı yaz.' : '0 ile 999 arasında bir sayı yaz.'}</Text>}
      </View>
      <View style={{ gap: 8 }}>
        <Text style={st.formLabel}>Art arda kaç hafta</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
          {WEEKS.map((n) => (
            <Pressable key={n} onPress={() => onChange({ ...d, weeks: n })} style={[st.chip, d.weeks === n && st.chipOn]} accessibilityRole="radio" accessibilityState={{ checked: d.weeks === n, selected: d.weeks === n }}
              accessibilityLabel={`${n} hafta`} testID={`target-weeks-${n}`}>
              <Text style={[st.chipText, d.weeks === n && { color: colors.onInk }]}>{n}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={st.formLabel}>Hedefe bakılacak gün</Text>
        <DateField mode="date" value={d.day} onChange={(x) => onChange({ ...d, day: x?.slice(0, 10) })} placeholder="Gün seç" format={longDate}
          minimumDate={fromISO(today)} maximumDate={fromISO(toISO(addDays(fromISO(today), 730)))} />
        {!!d.day && d.day < today && d.day !== keepDay && <Text style={st.error}>Bugünü ya da sonraki bir günü seç.</Text>}
      </View>
      {got && <Text style={st.goal} testID="target-preview">{`${targetText({ ...topic, ...got })}.`}</Text>}
    </>
  );
}

function TargetSheet({ topic: first, edit, topics, today, link, t, onClose, onSaved }: {
  topic: TargetTopic | null; edit: TTarget | null; topics: TargetTopic[]; today: string; link: Link; t: TrendReport;
  onClose: () => void; onSaved: () => void;
}) {
  const [topic, setTopic] = useState<TargetTopic | null>(first);
  // Ölçüm ya da yön sonradan değiştiyse eski sayı yeni ölçüme taşınmaz
  const same = !!edit && !!topic && edit.measure === topic.measure && edit.bound === topic.bound;
  const [d, setD] = useState<TargetDraft>({ value: edit && same ? String(edit.value).replace('.', ',') : '', weeks: edit?.streak_weeks ?? null, day: edit?.review_on });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, openMenu] = useActionMenu();
  const got = topic ? readTarget(d, topic, today, edit?.review_on) : null;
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
          <Cta label="Kaydet" busy={busy} disabled={!got} testID="target-save" style={FOOT}
            onPress={() => { if (got) run(() => saveTarget(link, topic!, got, edit?.id)); }} />
        </>
      )}>
      <View style={{ gap: 8 }}>
        <Text style={st.formLabel}>Konu</Text>
        {(edit || topics.length <= 1) ? <Text style={st.goal}>{topic?.title}</Text> : (
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {topics.map((x) => {
              const on = topic?.id === x.id;
              return (
                <Pressable key={`${x.kind}:${x.id}`} onPress={() => { if (!on) { setTopic(x); setD((y) => ({ ...y, value: '' })); } }} style={[st.opt, on && st.optOn]} accessibilityRole="radio"
                  accessibilityState={{ checked: on, selected: on }} accessibilityLabel={x.title} testID="target-topic">
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={st.optTitle}>{x.title}</Text>
                    <Text style={st.small}>{KIND_TEXT(x)}</Text>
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
          <Text style={st.small} testID="target-base">{`${baseline(t, topic).text}.`}</Text>
          <TargetFields topic={topic} today={today} d={d} onChange={setD} keepDay={edit?.review_on} />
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
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.inset, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56, marginTop: 10 },
  formLabel0: { fontSize: 12.5, fontWeight: '600', color: colors.muted },
  help: { gap: 6, backgroundColor: colors.inset, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12 },
  put: { fontSize: 14, fontWeight: '700', color: colors.ink, textDecorationLine: 'underline', flexShrink: 0 },
  hint: { fontSize: 12.5, lineHeight: 18, fontWeight: '600', color: colors.text, paddingHorizontal: 16, paddingBottom: 14 },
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
