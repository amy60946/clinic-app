import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radius } from '../theme';
import { G1Strip, G1Numbers, G1Mark, CountToggle } from './G1';
import { useCountMode } from '../lib/countMode';
import { countLabel, countText, dayCells, markCells, routineHead, weekCells } from '../lib/g1';
import { shortDate } from '../lib/trendText';
import type { CellState } from '../lib/metrics';
import type { RoutineCard, StepLine } from '../lib/routineCards';
import type { StepClass } from '../lib/trendCore';
import { lowerTr } from '../lib/trCase';

// Rutin gösterimi (kullanıcı kararları 15 Aralık 2026; tools/tasarim-alternatif/rutin-gosterim.html B, C, D): tek bileşen takımı,
// Gelişim › Özet kartı, açılan pencere ve Rutin menüsü aynı parçaları kullanır; rapor bölüm 2 de bunlarla kurulur.
//   RoutineValue  kapalı kartın sayısı (V1): büyük yüzde ya da kesir + "15 / 27 adım · son 7 gün"; planlı gün yoksa metin
//   RoutineBar    ince yeşil tamamlanma çubuğu (planlı gün yoksa "İlk planlı gün: …")
//   RoutineBody   açık gövde: G1 şeridi (kısa dönem gün gün, uzun dönem hafta hafta + "bu hafta"), karşılaştırma satırı,
//                 `middle` (Bulgu / Öneri), hizalı adım satırları, "% | ½" tuşu ve açıklama satırı
// Sayılar lib/routineCards.ts'ten; burada hesap yok.
const todayOf = (card: RoutineCard) => card.strip[card.strip.length - 1]?.date ?? '';
export const routineLong = (card: RoutineCard) => !card.short && card.weekAP.length > 0;

export function RoutineValue({ card, align = 'right' }: { card: RoutineCard; align?: 'left' | 'right' }) {
  const h = routineHead(card, todayOf(card));
  return (
    <View style={{ alignItems: align === 'right' ? 'flex-end' : 'flex-start', flexShrink: 0 }}>
      {h.big ? <Text style={st.big}>{h.big}</Text> : <Text style={st.none}>{h.none ?? 'Planlı gün yok'}</Text>}
      <Text style={st.small}>{h.note}</Text>
    </View>
  );
}

export function RoutineBar({ card }: { card: RoutineCard }) {
  const h = routineHead(card, todayOf(card));
  if (h.rate === null) return h.next ? <Text style={st.small}>{h.next}</Text> : null;
  return (
    <View style={st.bar} accessible={false} importantForAccessibility="no">
      {h.rate > 0 && <View style={[st.barFill, { width: `${Math.max(2, Math.min(100, h.rate * 100))}%` }]} />}
    </View>
  );
}
// ekran okuyucu: "son 7 günde 27 adımdan 15'i onaylandı, yüzde 56"
export const routineHeadLabel = (card: RoutineCard) => routineHead(card, todayOf(card)).label;

// Adım sınıfı etiketi: yalnız anlam taşıyanlar ("Değişmedi" ve az veri yazılmaz; satırlar sade kalsın)
const CLS: Partial<Record<StepClass, { bg: string; fg: string }>> = {
  'Yerleşen': { bg: colors.okBg, fg: colors.ok },
  'Gelişen': { bg: colors.okBg, fg: colors.ok },
  'Desteğe ihtiyaç duyan': { bg: colors.amberBg, fg: colors.amber },
  'Gerileyen': { bg: colors.dangerBg, fg: colors.danger },
};
// Tek seferlik adım: işaret yerine tek durum hapı
const ONCE: Record<CellState, string> = {
  approved: 'onaylandı', waiting: 'onay bekliyor', declined: 'Yapamam', rejected: 'onaylanmadı', retry: 'tekrar dene',
  missed: 'onay yok', today: 'bugün', off: 'planlı değil',
};
const onceText = (o: { date: string; state: CellState }, today: string) =>
  `Tek seferlik · ${shortDate(o.date)} · ${o.state === 'today' && o.date > today ? 'planlı' : ONCE[o.state]}`;
const onceDot = (s: CellState) => (s === 'approved' ? colors.ok : s === 'waiting' ? colors.amber : s === 'declined' || s === 'rejected' || s === 'retry' ? colors.danger : colors.faint);

export function RoutineBody({ card, middle, onStep, wrapRow, inset, testID }: {
  card: RoutineCard;
  middle?: React.ReactNode;                                                     // şerit ile adımlar arasında (Bulgu / Öneri)
  onStep?: (s: StepLine) => void;                                               // adım adına dokununca (adım ayrıntısı)
  wrapRow?: (row: React.ReactNode, s: StepLine, i: number) => React.ReactNode;  // yardım turu hedefi
  inset?: boolean;                                                              // kartın içinde açılan gövde: kendi iç boşluğu ve üst çizgisi
  testID?: string;
}) {
  const mode = useCountMode();
  const today = todayOf(card);
  const long = routineLong(card);
  const dates = card.strip.map((x) => x.date);
  const top = long ? weekCells(card.weekAP, card.thisWeek) : dayCells(card.strip, today);
  const span = long ? `${card.weekAP.length} hafta` : `Son ${card.strip.length} gün`;
  const pair = long
    ? (card.first !== null && card.last !== null ? { l: 'ilk 4 hafta', a: `%${card.first}`, r: 'son 4 hafta', b: `%${card.last}` } : null)
    : (card.prevAP.p > 0 && card.lastAP.p > 0 ? { l: 'önceki 7 gün', a: `${card.prevAP.a} / ${card.prevAP.p}`, r: 'son 7 gün', b: `${card.lastAP.a} / ${card.lastAP.p}` } : null);
  const repeating = card.steps.some((s) => !s.once);
  return (
    <View style={inset && st.inset} testID={testID}>
      <Text style={st.sub}>{span}</Text>
      <G1Strip cells={top} numbers={!long} endCaption={long && card.thisWeek ? 'bu hafta' : undefined} style={{ marginTop: 6 }} testID="routine-strip" />
      {!!pair && (
        <Text style={st.raw} accessibilityLabel={`${pair.l} ${pair.a}, ${pair.r} ${pair.b}`}>
          {`${pair.l} `}<Text style={st.rawB}>{pair.a}</Text>{` → ${pair.r} `}<Text style={st.rawB}>{pair.b}</Text>
        </Text>
      )}
      {!!middle && <View style={{ marginTop: 12 }}>{middle}</View>}
      <View style={st.rule} />
      <View style={st.head}>
        <Text style={[st.sub, { flex: 1 }]} numberOfLines={1}>{`Adımlar · ${long ? span : lowerTr(span)}`}</Text>
        {repeating && long && <Text style={st.headNote}>son 4 hafta</Text>}
        {repeating && <CountToggle />}
      </View>
      {repeating && !long && <G1Numbers cells={top} style={st.nums} />}
      {card.steps.map((s, i) => {
        const cls = s.cls ? CLS[s.cls] : undefined;
        const a = long ? s.a4 : s.count14.a, p = long ? s.p4 : s.count14.p;
        const name = `${s.task.emoji ? `${s.task.emoji} ` : ''}${s.task.title}`;
        const label = s.once ? `${s.task.title}, ${onceText(s.once, today)}`
          : `${s.task.title}${s.cls && cls ? `, ${s.cls}` : ''}, ${long ? 'son 4 hafta' : lowerTr(span)} ${countLabel(a, p)}${onStep ? '. Ayrıntıyı aç' : ''}`;
        const row = (
          <View style={[st.row, i % 2 === 0 && st.rowAlt]}>
            <Pressable onPress={onStep && (() => onStep(s))} disabled={!onStep} accessibilityRole={onStep ? 'button' : undefined} accessibilityLabel={label}
              style={({ pressed }) => [st.nameRow, pressed && !!onStep && { opacity: 0.6 }]} testID="routine-step">
              <View style={st.nameCol}>
                <Text style={st.step} numberOfLines={2}>{name}</Text>
                {!!cls && <Text style={[st.pill, { backgroundColor: cls.bg, color: cls.fg }]} numberOfLines={1}>{s.cls}</Text>}
              </View>
              {!s.once && <Text style={st.count}>{countText(a, p, mode)}</Text>}
            </Pressable>
            {s.once ? (
              <View style={st.once}>
                <View style={[st.onceDot, { backgroundColor: onceDot(s.once.state) }]} />
                <Text style={st.onceText} numberOfLines={1}>{onceText(s.once, today)}</Text>
              </View>
            ) : (
              <G1Strip cells={long ? weekCells(s.weeks.map((w, k) => ({ ...w, start: card.weekAP[k]?.start ?? String(k) })), null, 'gün') : markCells(s.marks, dates, today)} />
            )}
          </View>
        );
        return <React.Fragment key={s.task.id}>{wrapRow ? wrapRow(row, s, i) : row}</React.Fragment>;
      })}
      <Legend long={long} thisWeek={!!card.thisWeek} />
    </View>
  );
}

function Legend({ long, thisWeek }: { long: boolean; thisWeek: boolean }) {
  const items: { el: React.ReactNode; text: string }[] = long ? [
    { el: <G1Mark v={1} />, text: 'Hepsi' }, { el: <G1Mark v={0.5} />, text: 'Yarısı' }, { el: <G1Mark v={0} />, text: 'Onay yok' },
    { el: <G1Mark v={null} />, text: 'Planlı gün ya da kayıt yok' }, ...(thisWeek ? [{ el: <G1Mark v={0.5} thisWeek />, text: 'Bu hafta (sürüyor)' }] : []),
  ] : [
    { el: <G1Mark v={1} />, text: 'Hepsi onaylandı' }, { el: <G1Mark v={0.5} />, text: 'Bir kısmı' }, { el: <G1Mark v={0} />, text: 'Planlı, onay yok' },
    { el: <G1Mark v={null} />, text: 'Planlı değil' }, { el: <G1Mark v={null} today />, text: 'Bugün (sayılmaz)' },
  ];
  return (
    <View style={st.legend} accessible accessibilityLabel={`İşaretler: ${long ? 'her sütun bir hafta' : 'her sütun bir gün'}; gri zemin planlı, yeşil dolgu onaylanan pay, boş zemin onay yok, tabanda kısa çizgi planlı değil, kesikli çerçeve ${long ? 'süren hafta' : 'bugün, sayılmaz'}`}>
      {items.map((x) => (
        <View key={x.text} style={st.legendItem}><View style={st.legendMark}>{x.el}</View><Text style={st.legendText}>{x.text}</Text></View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  big: { fontSize: 22, fontWeight: '700', color: colors.text, lineHeight: 26, fontVariant: ['tabular-nums'] },
  none: { fontSize: 13, fontWeight: '600', color: colors.muted, lineHeight: 26 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17, fontVariant: ['tabular-nums'] },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.inset, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.ok },
  inset: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  sub: { fontSize: 12, fontWeight: '700', color: colors.muted, lineHeight: 16 },
  raw: { marginTop: 8, fontSize: 13, lineHeight: 18, color: colors.muted, fontVariant: ['tabular-nums'] },
  rawB: { fontWeight: '700', color: colors.text },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginTop: 14, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 10, marginBottom: 6 },
  headNote: { fontSize: 11, color: colors.muted },
  nums: { paddingHorizontal: 10, marginBottom: 2 },
  row: { paddingHorizontal: 10, paddingTop: 6, paddingBottom: 6, borderRadius: 8 },
  rowAlt: { backgroundColor: colors.soft },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 },
  nameCol: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  step: { flexShrink: 1, fontSize: 13.5, fontWeight: '600', color: colors.text, lineHeight: 18 },
  pill: { fontSize: 10.5, fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1, overflow: 'hidden' },
  count: { minWidth: 52, textAlign: 'right', fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  once: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.inset, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4, marginTop: 2, marginBottom: 2, maxWidth: '100%' },
  onceDot: { width: 8, height: 8, borderRadius: 4 },
  onceText: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: colors.text },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendMark: { height: 13, justifyContent: 'flex-end' },
  legendText: { fontSize: 11, color: colors.muted, lineHeight: 15 },
});
