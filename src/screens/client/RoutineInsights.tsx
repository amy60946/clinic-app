// Ev Rutinleri › "Rutin analizi" (kullanıcı isteği 12 Aralık 2026: "kart kart yap, Rutin menüsünde ilk görünen içerik olsun;
// açılınca bulgu / öneri / veri renklensin, iyi mi kötü mü hap gibi görünsün"; önceki düzen 7 Aralık 2026, madde 16;
// ortak sozlesme/rapor.md §3.3b). Dört kart (Beceri alanı · Motive etme zorluğu · "Yapamam" nedenleri · Ebeveynin
// onaylamadıkları), rutin kartlarıyla aynı yüzey. Kapalı kart: başlık, büyük sayı, renkli durum hapı ve tek satırlık bulgu.
// Açık kart: renkli Bulgu kutusu, gri Öneri kutusu, yatay çubuklar (ve ret kartında ebeveynin son notları). İnce ayraç yok;
// bölümler boşluk ve dolguyla ayrılır. Renk yalnız veride: yeşil olumlu, kırmızı dikkat, gri değişmedi / nötr.
// Hesap src/lib/routineInsights.ts.
import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass } from '../../theme';
import type { ClientCtx } from './ClientScreen';
import { routineInsights, type Section, type InsightKey, type InsightRow } from '../../lib/routineInsights';
import { shortDate } from '../../lib/trendText';
import { track } from '../../lib/track';
import StagePill from '../../components/StagePill';
import type { Stage } from '../../lib/dataStage';

type Tone = 'good' | 'bad' | 'neutral';
const toneOfSection = (s: Section): Tone => (!s.enough || !s.tag || s.tag.good === null ? 'neutral' : s.tag.good ? 'good' : 'bad');
const FG = { good: colors.ok, bad: colors.danger, neutral: colors.muted };
const BG = { good: colors.okBg, bad: colors.dangerBg, neutral: colors.inset };
// Bulgu kutusu nötr durumda da Öneri'nin grisinden ayrılsın: açık mavi bilgi tonu
const FIND_BG = { good: colors.okBg, bad: colors.dangerBg, neutral: colors.blueBg };
const FIND_FG = { good: colors.ok, bad: colors.danger, neutral: colors.blue };
const BAR = { good: colors.ok, bad: colors.danger, neutral: colors.muted };
const ICON = { skill: 'school-outline', motivation: 'pulse-outline', decline: 'hand-left-outline', reject: 'close-circle-outline' } as const;

function Bars({ rows }: { rows: InsightRow[] }) {
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r, i) => {
        const tone = r.tone ?? 'neutral';
        const w = Math.max(0, Math.min(1, r.bar ?? 0));
        return (
          <View key={`${r.label}-${i}`} style={{ gap: 4 }} accessible accessibilityLabel={`${r.label}: ${r.value}${r.note ? `, ${r.note}` : ''}`}>
            <View style={st.barHead}>
              <Text style={st.rowLabel} numberOfLines={1}>{r.label}</Text>
              <Text style={st.rowValue}>{r.value}</Text>
            </View>
            {r.bar !== undefined && (
              <View style={st.track}>
                <View style={[st.fill, { width: `${w * 100}%`, backgroundColor: BAR[tone] }]} />
                {/* karşılaştırmanın ilk ucu: ince işaret ("%40 → %62"de %40) */}
                {r.prev !== null && r.prev !== undefined && <View style={[st.prev, { left: `${Math.max(0, Math.min(1, r.prev)) * 100}%` }]} />}
              </View>
            )}
            {!!r.note && <Text style={[st.rowNote, { color: tone === 'neutral' ? colors.muted : FG[tone] }]} numberOfLines={1}>{r.note}</Text>}
          </View>
        );
      })}
    </View>
  );
}

function Box({ kicker, items, tone }: { kicker: string; items: string[]; tone: Tone | 'advice' }) {
  const bg = tone === 'advice' ? colors.inset : FIND_BG[tone];
  const fg = tone === 'advice' ? colors.text : FIND_FG[tone];
  return (
    <View style={[st.box, { backgroundColor: bg }]}>
      <Text style={[st.kicker, { color: fg }]}>{kicker}</Text>
      {items.map((t, i) => <Text key={i} style={st.boxText}>{items.length > 1 ? `• ${t}` : t}</Text>)}
    </View>
  );
}

function InsightCard({ s, open, onToggle, common }: { s: Section & { stage: Stage }; open: boolean; onToggle: () => void; common: boolean }) {
  const tone = toneOfSection(s);
  // kapalı karttaki bulgu, büyük sayının anlattığı şeyle aynı olsun (ör. en düşük beceri alanı)
  const lead = s.enough ? (s.evaluation.find((e) => !!s.headlineNote && e.includes(s.headlineNote)) ?? s.evaluation[0] ?? '') : s.need || 'Kayıt az.';
  return (
    <View style={st.card}>
      <Pressable testID="insight-row" onPress={onToggle} accessibilityRole="button" aria-expanded={open}
        accessibilityLabel={`${s.title}, ${s.stage.text}${s.enough ? `, ${s.headline} ${s.headlineNote}` : ', kayıt az'}${s.tag && s.enough ? `, ${s.tag.text}` : ''}. ${lead}`}
        style={({ pressed }) => [st.head, pressed && { backgroundColor: colors.inset }]}>
        <View style={st.headRow}>
          <View style={[st.icon, { backgroundColor: BG[tone] }]}>
            <Ionicons name={ICON[s.key]} size={16} color={tone === 'neutral' ? colors.text : FG[tone]} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.title} numberOfLines={2}>{s.title}</Text>
            <View style={st.pills}>
              {!common && <StagePill stage={s.stage} />}
              {s.enough && s.tag && s.tag.dir !== 'few' && <Text style={[st.pill, { backgroundColor: BG[tone], color: tone === 'neutral' ? colors.muted : FG[tone] }]} numberOfLines={1}>{s.tag.text}</Text>}
            </View>
          </View>
          {s.enough && (
            <View style={{ alignItems: 'flex-end', maxWidth: '42%' }}>
              <Text style={st.big} numberOfLines={1}>{s.headline}</Text>
              {!!s.headlineNote && <Text style={st.small} numberOfLines={1}>{s.headlineNote}</Text>}
            </View>
          )}
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
        </View>
        {/* kapalıyken bile tek satırlık bulgu: "hap" */}
        {!open && <Text style={[st.lead, !s.enough && { color: colors.muted }]} numberOfLines={2}>{lead}</Text>}
      </Pressable>
      {open && (
        <View style={st.body}>
          {s.enough ? (
            <>
              {s.evaluation.length > 0 && <Box kicker={s.evaluation.length > 1 ? 'Bulgular' : 'Bulgu'} items={s.evaluation} tone={tone} />}
              {s.advice.length > 0 && <Box kicker={s.advice.length > 1 ? 'Öneriler' : 'Öneri'} items={s.advice} tone="advice" />}
              {s.rows.length > 0 && <Bars rows={s.rows} />}
              {!!s.notes?.length && (
                <View style={{ gap: 4 }}>
                  <Text style={st.kickerPlain}>Ebeveynin notları</Text>
                  {s.notes.map((n, i) => (
                    <Text key={`${n.date}-${i}`} style={st.note}>
                      <Text style={st.noteMeta}>{`${shortDate(n.date)} · ${n.step}: `}</Text>{n.text}
                    </Text>
                  ))}
                </View>
              )}
            </>
          ) : <Text style={st.need}>{s.need || 'Kayıt az.'}</Text>}
        </View>
      )}
    </View>
  );
}

export default function RoutineInsights({ ctx, wide }: { ctx: ClientCtx; wide?: boolean }) {
  const { data, today } = ctx;
  const res = useMemo(() => routineInsights(data.tasks, data.completions, today), [data.tasks, data.completions, today]);
  const [open, setOpen] = useState<InsightKey | null>(null);
  const toggle = (k: InsightKey) => {
    const v = open !== k;
    track('routine.insight', { key: k, open: v });
    setOpen(v ? k : null);
  };
  // Dört kartın veri süresi aynıysa etiket yalnız başlıkta durur, kartlarda yinelenmez
  const common = res.sections.every((s) => s.stage.text === res.sections[0].stage.text);
  const cards = res.sections.map((s) => <InsightCard key={s.key} s={s} common={common} open={open === s.key} onToggle={() => toggle(s.key)} />);
  return (
    <View style={st.wrap}>
      {/* başlık gerçek veri süresini yazar (en çok 12 hafta); kart başına süre kartın etiketinde (13 Aralık 2026) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text style={st.heading}>{common || !res.weeks ? 'Rutin analizi' : `Rutin analizi · eldeki veri ${res.weeks} hafta`}</Text>
        {common && <StagePill stage={res.sections[0].stage} />}
      </View>
      {wide ? (
        // satır satır (okuma sırası korunur): açılan kart kendi satırını uzatır, öteki kart yerinde kalır
        <View style={{ gap: 14 }}>
          {[0, 2].map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
              {cards.slice(r, r + 2).map((c, i) => <View key={i} style={{ flex: 1, minWidth: 0 }}>{c}</View>)}
            </View>
          ))}
        </View>
      ) : <View style={{ gap: 8 }}>{cards}</View>}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { marginTop: 14, gap: 8 },
  heading: { fontSize: 13, fontWeight: '600', color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', ...glass.card },
  head: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 11, gap: 6 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 },
  pill: { alignSelf: 'flex-start', fontSize: 11.5, fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  big: { fontSize: 20, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  small: { fontSize: 11.5, color: colors.muted },
  lead: { fontSize: 13, lineHeight: 18, color: colors.text },
  body: { gap: 14, paddingHorizontal: 16, paddingBottom: 16 },
  box: { borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, gap: 3 },
  kicker: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3 },
  kickerPlain: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3, color: colors.text },
  boxText: { fontSize: 13.5, lineHeight: 19, color: colors.text },
  barHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  rowLabel: { flex: 1, minWidth: 0, fontSize: 13, color: colors.text },
  rowValue: { fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  rowNote: { fontSize: 11.5, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.inset, overflow: 'visible' },
  fill: { height: 8, borderRadius: 4 },
  prev: { position: 'absolute', top: -2, width: 2, height: 12, marginLeft: -1, borderRadius: 1, backgroundColor: colors.text },
  note: { fontSize: 13, color: colors.text, lineHeight: 18 },
  noteMeta: { color: colors.muted },
  need: { fontSize: 12.5, color: colors.muted, lineHeight: 17 },
});
