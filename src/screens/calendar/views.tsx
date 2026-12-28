// Takvim görünümlerinin parçaları (yeni görünüm, 7 Aralık 2026; çizimler R3-Takvim*): hafta şeridi, gün kartı (Liste), saat
// ızgarası (Gün, Çoklu gün, web Hafta), ay ızgarası. Renk yalnız seans durumunu taşır; her seansta saat ve ad yazılı, yer varsa durum.
import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { iconLabel } from '../../lib/iconA11y';
import { colors, radius, glass } from '../../theme';
import { hScrollGuard } from '../../lib/tabSwipe';
import {
  KIND_LABEL, WEEKDAY_SHORT, WEEKDAY_TWO, layoutDay, trDay, trMinutes, trTime, endIso, timeRange, minToHhmm, dayHead, dayTitle, firstName, countable,
  type Session, type OtherBlock, type MonthCell,
} from '../../lib/sessionCore';
import { sessionTone, BLOCK_TONE, ToneBar, ToneChip, type Tone } from './parts';
import { byText } from '../../lib/trCase';
import { currentProps } from '../../lib/a11y';

export type ViewCommon = {
  today: string; sessions: Session[]; external: OtherBlock[]; nameOf: (x: Session) => string; asks: Set<string>;
  onOpen: (x: Session) => void; onExt: (e: OtherBlock) => void;
};
const extMinutes = (e: OtherBlock) => Math.max(15, (Date.parse(e.ends_at) - Date.parse(e.starts_at)) / 60e3);
const ofDay = <T extends { starts_at: string }>(list: T[], d: string) => list.filter((x) => trDay(x.starts_at) === d).sort((a, b) => byText(a.starts_at, b.starts_at));
const nowParts = () => { const iso = new Date().toISOString(); return { day: trDay(iso), min: trMinutes(iso), text: trTime(iso) }; };

/* ---------- Hafta şeridi (Liste, Gün, Çoklu gün) ---------- */
export function WeekStrip({ week, today, selected, sessions, onPick }: {
  week: string[]; today: string; selected: string[]; sessions: Session[]; onPick: (d: string) => void;
}) {
  const [w, setW] = useState(0);
  const idx = selected.map((d) => week.indexOf(d)).filter((i) => i >= 0);
  const joined = idx.length > 1 && w > 0;
  const col = w / 7;
  return (
    <View style={[st.card, { padding: 12 }]}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist">
        {joined && (
          <View pointerEvents="none" style={{ position: 'absolute', top: 20, height: 36, borderRadius: 18, backgroundColor: colors.inset,
            left: idx[0] * col + col / 2 - 18, width: (idx[idx.length - 1] - idx[0]) * col + 36 }} />
        )}
        {week.map((d, i) => {
          const n = sessions.filter((x) => trDay(x.starts_at) === d && x.status !== 'postponed').length;
          const isToday = d === today, sel = selected.includes(d);
          return (
            <Pressable key={d} onPress={() => onPick(d)} accessibilityRole="button" {...currentProps(sel)}
              accessibilityLabel={`${dayTitle(d)}${isToday ? ', bugün' : ''}${n ? `, ${n} seans` : ''}`}
              style={({ pressed }) => [{ flex: 1, alignItems: 'center', gap: 4, minHeight: 44 }, pressed && { opacity: 0.7 }]}>
              <Text style={{ fontSize: 13, lineHeight: 16, color: isToday ? colors.ink : colors.muted, fontWeight: isToday ? '600' : '400' }}>{WEEKDAY_SHORT[i]}</Text>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                backgroundColor: isToday ? colors.ink : sel && !joined ? colors.inset : undefined }}>
                <Text style={{ fontSize: 17, fontWeight: isToday ? '600' : '500', color: isToday ? colors.onInk : colors.text }}>{Number(d.slice(8))}</Text>
              </View>
              <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: n ? colors.ink : 'transparent' }} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ---------- Liste satırı ve gün kartı ---------- */
export function SessionRow({ x, name, ask, onPress, first }: { x: Session; name: string; ask?: boolean; onPress: () => void; first?: boolean }) {
  const tone = sessionTone(x, ask);
  const block = !x.link_id;
  const type = block ? 'Danışansız blok' : KIND_LABEL[x.kind];
  const extra = !ask && x.family_response === 'unavailable' ? ' · aile: uygun değil' : '';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}, ${type}, ${timeRange(x)}${block ? '' : `, ${tone.label}`}`}
      style={({ pressed }) => [st.row, !first && st.rowLine, pressed && { backgroundColor: colors.inset }]}>
      <ToneBar tone={tone} style={{ marginVertical: 12, borderTopRightRadius: 2, borderBottomRightRadius: 2 }} />
      <View style={st.timeCol}>
        <Text style={st.timeStart}>{trTime(x.starts_at)}</Text>
        <Text style={st.timeEnd}>{trTime(endIso(x))}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, paddingRight: 16 }}>
        <Text style={[st.name, x.status === 'postponed' && { textDecorationLine: 'line-through', color: colors.muted }]} numberOfLines={1}>{name}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <Text style={[st.sub, { flexShrink: 1 }]} numberOfLines={1}>{type}{extra}</Text>
          {!block && <ToneChip tone={tone} small icon={ask && x.status === 'planned'} />}
        </View>
      </View>
    </Pressable>
  );
}

function ExtRow({ e, onPress, first }: { e: OtherBlock; onPress: () => void; first?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${e.name}, ${trTime(e.starts_at)}–${trTime(e.ends_at)}, başka hesabın`}
      style={({ pressed }) => [st.row, !first && st.rowLine, pressed && { backgroundColor: colors.inset }]}>
      <ToneBar tone={BLOCK_TONE} style={{ marginVertical: 12 }} />
      <View style={st.timeCol}>
        <Text style={st.timeStart}>{trTime(e.starts_at)}</Text>
        <Text style={st.timeEnd}>{trTime(e.ends_at)}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, paddingRight: 16 }}>
        <Text style={[st.name, { color: colors.muted }]} numberOfLines={1}>{e.name}</Text>
        <Text style={st.sub} numberOfLines={1}>Başka hesabın</Text>
      </View>
    </Pressable>
  );
}

export function DayCard({ day, title, today, sessions, external, nameOf, asks, onOpen, onExt, onNew, onLayout }: ViewCommon & {
  day: string; title?: string; onNew?: (day: string) => void; onLayout?: (y: number) => void;
}) {
  const list = ofDay(sessions, day), ext = ofDay(external, day);
  const empty = !list.length && !ext.length;
  const isToday = day === today, past = day < today;
  return (
    <View style={st.card} onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.y) : undefined}>
      <View style={st.dayHead}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          <Text style={[st.dayTitle, past && empty && { color: colors.muted }]} numberOfLines={1}>{title ?? dayHead(day)}</Text>
          {isToday && <View style={st.todayTag}><Text style={st.todayTagText}>Bugün</Text></View>}
        </View>
        {!!onNew && !past && (
          <Pressable onPress={() => onNew(day)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${dayTitle(day)} için seans ekle`}
            style={({ pressed }) => [{ height: 44, paddingHorizontal: 8, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}>+ ekle</Text>
          </Pressable>
        )}
      </View>
      {empty && <View style={[st.rowLine, { height: 44, paddingHorizontal: 16, justifyContent: 'center' }]}><Text style={[{ fontSize: 15, color: colors.muted }, past && { opacity: 0.7 }]}>Seans yok</Text></View>}
      {list.map((x) => <SessionRow key={x.id} x={x} name={nameOf(x)} ask={asks.has(x.id)} onPress={() => onOpen(x)} />)}
      {ext.map((e) => <ExtRow key={e.id} e={e} onPress={() => onExt(e)} />)}
    </View>
  );
}

/* ---------- Saat ızgarası: Gün (1 sütun), Çoklu gün (2), web Hafta (7) ---------- */
export function TimeGrid({ days, today, sessions, external, nameOf, asks, onOpen, onExt, onNew, hourH, compact, header, minWidth }: ViewCommon & {
  days: string[]; onNew: (day: string, hhmm: string) => void; hourH: number; compact?: boolean;
  header?: 'multi' | 'week' | null; minWidth?: number;
}) {
  const inDays = sessions.filter((x) => days.includes(trDay(x.starts_at)));
  const extIn = external.filter((e) => days.includes(trDay(e.starts_at)));
  const mins = [...inDays.map((x) => trMinutes(x.starts_at)), ...extIn.map((e) => trMinutes(e.starts_at))];
  const ends = [...inDays.map((x) => trMinutes(x.starts_at) + x.duration_min), ...extIn.map((e) => trMinutes(e.starts_at) + extMinutes(e))];
  const h0 = Math.min(8, ...mins.map((m) => Math.floor(m / 60)));
  const h1 = Math.min(24, Math.max(20, ...ends.map((m) => Math.ceil(m / 60))));
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const px = hourH / 60;
  const height = (h1 - h0) * hourH;
  const now = nowParts();
  const nowY = (now.min - h0 * 60) * px;
  const showNow = days.includes(now.day) && now.min >= h0 * 60 && now.min <= h1 * 60;
  const TC = 48;
  const grid = (
    <View style={[st.card, { overflow: 'hidden', minWidth }, !!minWidth && { flexGrow: 1 }]}>
      {!!header && (
        <View style={{ flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line }}>
          <View style={{ width: TC }} />
          {days.map((d, i) => {
            const isToday = d === today;
            return (
              <View key={d} style={[{ flex: 1, alignItems: header === 'week' ? 'center' : 'flex-start', paddingVertical: 10, paddingHorizontal: 8 },
                i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line }]}>
                {header === 'week' ? (
                  <>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted }}>{WEEKDAY_SHORT[(new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7]}</Text>
                    <View style={{ marginTop: 2, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? colors.ink : undefined }}>
                      <Text style={{ fontSize: 15, fontWeight: '600', color: isToday ? colors.onInk : colors.text }}>{Number(d.slice(8))}</Text>
                    </View>
                  </>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: isToday ? '700' : '600', color: isToday ? colors.text : colors.muted }} numberOfLines={1}>{dayHead(d)}</Text>
                    {isToday && <View style={[st.todayTag, { height: 20 }]}><Text style={[st.todayTagText, { fontSize: 11 }]}>Bugün</Text></View>}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
      <View style={{ flexDirection: 'row', paddingTop: 12, paddingBottom: 8 }}>
        <View style={{ width: TC, height }}>
          {/* şimdiki saat etiketine yakın saat yazısı gizlenir (üst üste binmesin) */}
          {hours.filter((h) => !showNow || Math.abs(h * 60 - now.min) >= 15).map((h) => (
            <Text key={h} style={{ position: 'absolute', left: 0, width: 40, top: (h - h0) * hourH - 8, height: 16, fontSize: 13, lineHeight: 16, color: colors.muted, textAlign: 'right' }}>
              {`${String(h).padStart(2, '0')}:00`}
            </Text>
          ))}
          {showNow && (
            <View pointerEvents="none" style={{ position: 'absolute', left: 3, top: nowY - 9, height: 18, paddingHorizontal: 5, borderRadius: 8, backgroundColor: colors.ink, justifyContent: 'center', zIndex: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.onInk }}>{now.text}</Text>
            </View>
          )}
        </View>
        {days.map((d, i) => {
          const placed = layoutDay(ofDay(inDays, d), h0 * 60, px, compact ? 34 : 40);
          const ext = ofDay(extIn, d);
          return (
            <View key={d} style={[{ flex: 1, height }, i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line }]}>
              {hours.map((h) => (
                <Pressable accessibilityRole="button" key={h} onPress={() => onNew(d, minToHhmm(h * 60))} accessibilityLabel={`${dayTitle(d)} ${String(h).padStart(2, '0')}:00, yeni seans`}
                  style={{ position: 'absolute', top: (h - h0) * hourH, left: 0, right: 0, height: hourH, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }} />
              ))}
              {ext.map((e) => {
                const top = (trMinutes(e.starts_at) - h0 * 60) * px, hh = Math.max(24, extMinutes(e) * px - 2);
                return <Block key={e.id} tone={BLOCK_TONE} title={e.name} line={`${trTime(e.starts_at)}–${trTime(e.ends_at)}`} compact={compact}
                  label={`${e.name}, ${trTime(e.starts_at)}–${trTime(e.ends_at)}`} onPress={() => onExt(e)} style={{ top, height: hh, left: 0, right: 0 }} />;
              })}
              {placed.map(({ item: x, top, height: hh, col, cols }) => {
                const tone = sessionTone(x, asks.has(x.id));
                const name = nameOf(x);
                const narrow = compact || cols > 1;
                const line = narrow ? timeRange(x) : `${x.link_id ? KIND_LABEL[x.kind] : 'Danışansız blok'} · ${timeRange(x)}`;
                return <Block key={x.id} tone={tone} title={name} line={line} compact={narrow} status={!narrow && !!x.link_id ? tone : undefined}
                  label={`${name}, ${x.link_id ? KIND_LABEL[x.kind] : 'Danışansız blok'}, ${timeRange(x)}${x.link_id ? `, ${tone.label}` : ''}`}
                  strike={x.status === 'postponed'} onPress={() => onOpen(x)}
                  style={{ top, height: hh, left: `${(col / cols) * 100}%`, width: `${100 / cols}%` }} />;
              })}
              {showNow && d === now.day && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: nowY, height: 1, backgroundColor: colors.ink }} />}
            </View>
          );
        })}
      </View>
    </View>
  );
  if (!minWidth) return grid;
  return <ScrollView keyboardShouldPersistTaps="handled" horizontal {...hScrollGuard} contentContainerStyle={{ minWidth: '100%', paddingBottom: 4 }} showsHorizontalScrollIndicator={false}>{grid}</ScrollView>;
}

function Block({ tone, title, line, status, compact, label, onPress, style, strike }: {
  tone: Tone; title: string; line: string; status?: Tone; compact?: boolean; label: string; onPress: () => void; style: { top: number; height: number; left: number | `${number}%`; right?: number; width?: `${number}%` }; strike?: boolean;
}) {
  const tall = style.height >= 60;   // iki satır ad + saat sığıyor: uzun ad kesilmez
  return (
    <View style={[{ position: 'absolute', padding: 2, paddingLeft: 4, paddingRight: 4 }, style]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
        style={({ pressed }) => [{ flex: 1, flexDirection: 'row', borderRadius: 8, overflow: 'hidden', backgroundColor: tone.bg }, pressed && { opacity: 0.8 }]}>
        <ToneBar tone={tone} />
        <View style={{ flex: 1, minWidth: 0, paddingHorizontal: compact ? 6 : 8, paddingVertical: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ flex: 1, fontSize: compact ? 13 : 15, lineHeight: 18, fontWeight: '600', color: colors.text, textDecorationLine: strike ? 'line-through' : 'none' }} numberOfLines={tall ? 2 : 1}>{title}</Text>
            {!!status && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 }}>
                {status.ask && <Ionicons name="time-outline" size={12} color={status.fg} />}
                <Text style={{ fontSize: 12, fontWeight: '600', color: status.fg }} numberOfLines={1}>{status.label}</Text>
              </View>
            )}
            {compact && tone.ask && <Ionicons name="time-outline" size={12} color={tone.fg} {...iconLabel('Aile yeni saat öneriyor')} />}
          </View>
          <Text style={{ fontSize: compact ? 12 : 13, lineHeight: 16, color: colors.text }} numberOfLines={1}>{line}</Text>
        </View>
      </Pressable>
    </View>
  );
}

/* ---------- Ay ızgarası ---------- */
export function MonthGrid({ grid, today, selected, sessions, nameOf, asks, onPick, wide }: {
  grid: MonthCell[][]; today: string; selected: string; sessions: Session[]; nameOf: (x: Session) => string; asks: Set<string>;
  onPick: (d: string) => void; wide?: boolean;
}) {
  const max = wide ? 3 : 2;
  return (
    <View style={[st.card, { overflow: 'hidden' }]}>
      <View style={{ flexDirection: 'row', height: 32, alignItems: 'center' }}>
        {WEEKDAY_TWO.map((w) => <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', color: colors.muted }}>{w}</Text>)}
      </View>
      {grid.map((week) => (
        <View key={week[0].day} style={{ flexDirection: 'row', minHeight: wide ? 128 : 76, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }}>
          {week.map((c, i) => {
            const list = ofDay(sessions, c.day).filter((x) => x.status !== 'postponed');
            const isToday = c.day === today, sel = c.day === selected;
            const n = list.filter(countable).length;
            return (
              <Pressable key={c.day} onPress={() => onPick(c.day)} accessibilityRole="button" {...currentProps(sel)}
                accessibilityLabel={`${dayTitle(c.day)}${isToday ? ', bugün' : ''}, ${n ? `${n} seans` : 'seans yok'}`}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [{ flex: 1, minWidth: 0, paddingHorizontal: wide ? 6 : 2, paddingTop: 4, paddingBottom: 6, gap: 3,
                  alignItems: wide ? 'stretch' : 'center' },
                  i > 0 && wide && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line },
                  sel && !isToday && { backgroundColor: colors.inset }, (pressed || hovered) && !sel && { opacity: 0.75 }]}>
                <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', alignSelf: wide ? 'flex-start' : 'center',
                  backgroundColor: isToday ? colors.ink : undefined }}>
                  <Text style={{ fontSize: 14, fontWeight: isToday || sel ? '600' : '400', color: isToday ? colors.onInk : c.inMonth ? colors.text : colors.muted }}>{Number(c.day.slice(8))}</Text>
                </View>
                {list.slice(0, max).map((x) => {
                  const tone = sessionTone(x, asks.has(x.id));
                  const name = nameOf(x);
                  return (
                    <View key={x.id} style={{ alignSelf: 'stretch', height: wide ? 22 : 18, borderRadius: 5, backgroundColor: tone.bg, paddingHorizontal: wide ? 6 : 3, justifyContent: 'center' }}>
                      <Text style={{ fontSize: wide ? 12 : 11, fontWeight: '600', color: tone.fg }} numberOfLines={1}>
                        {wide ? `${trTime(x.starts_at)} ${name}` : x.link_id ? firstName(name) : name}
                      </Text>
                    </View>
                  );
                })}
                {list.length > max && <Text style={{ fontSize: 11, fontWeight: '600', color: colors.muted }}>{`+${list.length - max}`}</Text>}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/* ---------- Renk açıklaması (ızgara ve ay görünümlerinde; renk tek başına anlam taşımasın) ---------- */
export function Legend({ ask, block }: { ask?: boolean; block?: boolean }) {
  const items: { label: string; bg: string; bar: string }[] = [
    { label: 'Planlandı', bg: colors.inset, bar: colors.ink }, { label: 'Yapıldı', bg: colors.okBg, bar: colors.ok },
    { label: 'Yapılmadı', bg: colors.dangerBg, bar: colors.danger },
  ];
  if (ask) items.push({ label: 'Aile yeni saat öneriyor', bg: colors.amberBg, bar: colors.amber });
  if (block) items.push({ label: 'Blok', bg: colors.inset, bar: colors.muted });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 10 }}>
      {items.map((m) => (
        <View key={m.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 14, height: 12, borderRadius: 3, backgroundColor: m.bg, borderLeftWidth: 3, borderLeftColor: m.bar }} />
          <Text style={{ fontSize: 12, color: colors.muted }}>{m.label}</Text>
        </View>
      ))}
    </View>
  );
}

export const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, ...glass.card },
  dayHead: { height: 48, paddingLeft: 16, paddingRight: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayTitle: { fontSize: 15, fontWeight: '600', lineHeight: 20, color: colors.text, flexShrink: 1 },
  todayTag: { height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: colors.ink, justifyContent: 'center' },
  todayTagText: { fontSize: 12, fontWeight: '600', color: colors.onInk },
  row: { flexDirection: 'row', alignItems: 'stretch', minHeight: 68 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  timeCol: { width: 64, paddingTop: 12, alignItems: 'center' },
  timeStart: { fontSize: 15, fontWeight: '600', lineHeight: 22, color: colors.text, fontVariant: ['tabular-nums'] },
  timeEnd: { fontSize: 13, lineHeight: 18, color: colors.muted, fontVariant: ['tabular-nums'] },
  name: { fontSize: 16, fontWeight: '600', lineHeight: 22, color: colors.text },
  sub: { fontSize: 14, lineHeight: 20, color: colors.muted },
});
