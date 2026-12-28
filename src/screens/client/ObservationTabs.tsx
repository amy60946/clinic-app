import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { colors } from '../../theme';
import { Card, Label, Empty, SmallButton } from '../../components/ui';
import { WeeklyRateBars, RateBar, Stat } from '../../components/charts';
import {
  weekly, perTask, observations, bySkill, windowStarts, lastFullDay, parseDate, DECLINE_LABELS,
  motivationStats, motivationText, MOTIVATION_TREND_TEXT, Completion,
  MASTERY_RATE, MASTERY_WEEKS, dec,
} from '../../lib/metrics';
import type { ClientCtx } from './ClientScreen';
import { skillName } from '../../skills';
import { digestText } from '../../lib/trendCore';
import { actionPlan } from '../../lib/reportPlan';
import { dayMonth } from '../../lib/trendText';
import type { Topic } from '../../lib/topics';
import TopicCard from '../../components/TopicCard';
import { TopicBody } from './Topics';
import { useLayout } from '../../lib/layout';
import { track } from '../../lib/track';
import { byText } from '../../lib/trCase';

const p = (v: number | null) => (v === null ? '–' : `%${v}`);

/* ---------- Gelişim › Özet ---------- */

// Gelişim'in ilk sekmesi "Özet" (kullanıcı kararı 7 Aralık 2026): en üstte raporun "Seansta" satırı, altında izleme listesi
// (hedef davranışlar ve rutinler; her biri aynı kapalı kart: ad, son dönemin değeri, 12 haftalık çizgi, ilk → son, etiket).
// Olumlu / Olumsuz / Değişmedi satırları kalktı: yön her kartın etiketinde. Telefonda karta dokununca konunun rapordaki bölümü
// alttan pencerede açılır (ClientScreen `openTopic`); geniş düzende liste solda, seçilen konu sağda.
function Watchlist({ topics, topicsError, reload, openTopic, openReport, data }: ClientCtx) {
  const { desktop: web, width } = useLayout();
  const desktop = web && width >= 1040;   // liste 360 + seçilen konu: dar web penceresinde sığmaz, konu alttan pencerede açılır
  const [sel, setSel] = useState<string | null>(null);
  // "Seansta" kutusu raporun eylem planının ilk üç satırı (rapor.md §14): konu, ne yapılacak, hangi gün bakılacak
  const plan = useMemo(() => (topics ? actionPlan(topics.trend).slice(0, 3) : []), [topics]);
  if (!topics && topicsError) return (
    <Card style={{ gap: 10, marginTop: 16 }}>
      <Text style={{ fontSize: 15, color: colors.text }}>Veri okunamadı. Bağlantını kontrol edip yeniden dene.</Text>
      <SmallButton label="Yeniden dene" onPress={() => { reload?.(); }} />
    </Card>
  );
  if (!topics) return <ActivityIndicator color={colors.ink} style={{ marginTop: 24 }} />;
  const session = topics.trend.digest.find((r) => r.key === 'session');
  const picked = topics.all.find((x) => x.id === sel) ?? topics.all[0] ?? null;
  const open = (id: string) => { if (desktop) { setSel(id); track('topic.open', { kind: id.startsWith('b:') ? 'behavior' : 'routine', wide: true }); } else openTopic?.(id); };
  const group = (title: string, list: Topic[], empty: string) => (
    <View style={{ gap: 10 }}>
      <Text style={styles.groupTitle}>{title}</Text>
      {list.length === 0 && <Text style={styles.small}>{empty}</Text>}
      {list.map((t) => <TopicCard key={t.id} topic={t} onPress={() => open(t.id)} selected={desktop && picked?.id === t.id} testID={`topic-${t.kind}`} />)}
    </View>
  );
  const list = (
    <View style={{ gap: 18 }}>
      {group(topics.behaviors.some((t) => t.strip) ? 'Hedef davranışlar · son 14 gün' : `Hedef davranışlar · son ${topics.trend.n} hafta`, topics.behaviors, "Hedef davranış yok; Davranış bölümünden ekleyebilirsin.")}
      {group('Rutinler', topics.routines, data.sample ? 'Rutin yok.' : "Son 4 haftada planlı adım yok.")}
      {!!openReport && (
        <Pressable onPress={() => { track('summary.trend_open'); openReport(); }} accessibilityRole="link" hitSlop={6} style={{ alignSelf: 'flex-start' }}>
          <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink }}>Raporun tamamı ›</Text>
        </Pressable>
      )}
    </View>
  );
  return (
    <View style={{ gap: 16 }}>
      {plan.length > 0 ? (
        <View style={[styles.session, { gap: 14 }]} testID="summary-plan">
          <Text style={styles.sessionLabel}>{`Seansta · ${topics.trend.mode === 'days' ? 'son günlere' : `son ${topics.trend.weeks.length} haftaya`} göre`}</Text>
          {plan.map((x) => (
            <View key={x.kind + x.topic} style={{ gap: 3 }} accessible>
              <Text style={[styles.sessionText, { fontWeight: '700' }]}>{x.topic}</Text>
              <Text style={styles.sessionText}>{x.action}</Text>
              <Text style={styles.small}>{`${x.basis} Yeniden bak:\u00a0${dayMonth(x.on).replace(' ', '\u00a0')}.`}</Text>
            </View>
          ))}
        </View>
      ) : !!session && (
        <View style={styles.session} accessible accessibilityLabel={`Seansta: ${digestText(session)}`}>
          <Text style={styles.sessionLabel}>Seansta</Text>
          <Text style={styles.sessionText}>{digestText(session)}</Text>
        </View>
      )}
      {desktop && picked ? (
        <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
          <View style={{ width: 360 }}>{list}</View>
          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <Text style={styles.pickedTitle}>{picked.title}</Text>
            <TopicBody topic={picked} d={topics} onReport={openReport} />
          </View>
        </View>
      ) : list}
    </View>
  );
}

// Sıra: Seansta + izleme listesi (12 hafta) en üstte, sonra Dönem seçici (period) ve onun göstergeleri
export function SummaryTab({ period, ...ctx }: ClientCtx & { period?: React.ReactNode }) {
  const { data, today, weeks } = ctx;
  const from = windowStarts(today, weeks)[0];
  const o = useMemo(() => observations(data.tasks, data.completions, from, lastFullDay(today)), [data, from, today]);
  const w = useMemo(() => weekly(data.tasks, data.completions, today, weeks), [data, today, weeks]);

  if (!o.planned) {
    return (
      <View>
        <Watchlist {...ctx} />
        {period}
        <Empty text={data.tasks.some((t) => t.quiet?.size) ? 'Bu dönemde ebeveyn kaydı yok. Ebeveyn Leikki\'de işlem yaptıkça göstergeler burada oluşur.' : 'Bu dönemde çocuğa atanmış adım yok. Ebeveyn Leikki\'de rutin ekledikçe göstergeler burada oluşur.'} />
      </View>
    );
  }
  return (
    <View>
      <Watchlist {...ctx} />
      {period}
      <Label>{`Son ${weeks} hafta (dünkü güne kadar)`}</Label>
      <View style={styles.stats}>
        <Stat value={p(o.rate)} label="Tamamlama" hint={`${o.approved} / ${o.planned} planlanan adım onaylandı`} />
        <Stat value={p(o.fullDayRate)} label="Tam gün" hint={`${o.fullDays} / ${o.plannedDays} günde planlanan her şey yapıldı`} />
        <Stat value={p(o.beforeReminderRate)} label="Hatırlatmadan önce"
          hint={o.withReminder ? `Hatırlatmalı ${o.withReminder} adımın ${o.beforeReminder} tanesi saatinden önce başlandı` : 'Hatırlatma saati olan adım yok'} />
        <Stat value={p(o.declineRate)} label="Yapamam" hint={`${o.declined} kez "Yapamam" dedi`} />
      </View>
      <Label>Haftalık tamamlama</Label>
      <Card><WeeklyRateBars data={w} /></Card>
      <Label>Ebeveyn döngüsü</Label>
      <Card style={{ gap: 6 }}>
        <Row k="Ebeveyn ret oranı" v={p(o.rejectRate)} />
        <Row k={'"Yaptım" → ebeveyn kararı (ortanca)'} v={o.reviewDelayHours === null ? '–' : `${dec(o.reviewDelayHours)} saat`} />
      </Card>
    </View>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={styles.body}>{k}</Text>
      <Text style={[styles.body, { fontWeight: '700' }]}>{v}</Text>
    </View>
  );
}

/* ---------- Rutin (görev başına, beceri alanı, Yapamam nedenleri, ret notları) ---------- */

// noSteps: Ev Rutinleri'nin altındaki açılır bölüm (adımlar rutin kartlarında; burada yalnız beceri, "Yapamam", notlar)
export function RoutineTab({ data, today, weeks, noSteps }: ClientCtx & { noSteps?: boolean }) {
  const from = windowStarts(today, weeks)[0];
  const tasks = useMemo(() => perTask(data.tasks, data.completions, today, weeks), [data, today, weeks]);
  const skills = useMemo(() => bySkill(data.tasks, data.completions, from, lastFullDay(today)), [data, from, today]);
  const o = useMemo(() => observations(data.tasks, data.completions, from, lastFullDay(today)), [data, from, today]);
  const notes = data.completions
    .filter((c) => c.status === 'rejected' && c.parent_note && c.date >= from)
    .sort((a, b) => byText(b.date, a.date))
    .slice(0, 10);
  const titles = new Map(data.tasks.map((t) => [t.id, t.title]));
  const motivation = useMemo(() => motivationStats(data.completions, from, lastFullDay(today)), [data, from, today]);

  if (!tasks.length) return <Empty text="Bu dönemde planlanmış adım yok." />;
  return (
    <View>
      {!noSteps && (<>
      <Label>Adım başına (en zorlanandan başlayarak)</Label>
      <Card style={{ gap: 14 }}>
        {tasks.map((s) => (
          <View key={s.task.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 16 }}>{s.task.emoji}</Text>
              <Text style={[styles.body, { flex: 1, fontWeight: '600' }]}>{s.task.title}</Text>
              {s.mastered && <Text style={styles.badge}>Ustalık</Text>}
              <Text style={[styles.body, { fontWeight: '700', width: 48, textAlign: 'right' }]}>{p(s.rate)}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <RateBar rate={s.rate} />
              <Text style={styles.small}>{s.approved}/{s.planned}</Text>
            </View>
            <Text style={styles.small}>
              Haftalar: {s.weeklyRates.map((r) => (r === null ? '–' : r)).join(' · ')}
              {s.task.reminder ? ` · hatırlatma ${s.task.reminder}` : ''}{skillName(s.task.skill) ? ` · ${skillName(s.task.skill)}` : ''}
            </Text>
            <TaskMotivation comps={data.completions} from={from} to={lastFullDay(today)} taskId={s.task.id} />
          </View>
        ))}
      </Card>
      <Text style={styles.note}>
        Ustalık: tamamlanmış son {MASTERY_WEEKS} haftanın her birinde ≥ %{MASTERY_RATE}. Ödülü azaltmak ya da yeni bir hedef davranış koymak için bir işaret; kalıcı değişimi garanti etmez.
      </Text>
      </>)}

      <Label>Beceri alanına göre</Label>
      <Card style={{ gap: 10 }}>
        {skills.map((s) => (
          <View key={s.skill} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={[styles.body, { width: 140 }]}>{s.skill}</Text>
            <RateBar rate={s.rate} />
            <Text style={[styles.body, { width: 48, textAlign: 'right' }]}>{p(s.rate)}</Text>
          </View>
        ))}
      </Card>

      {motivation.answered > 0 && (
        <>
          <Label>Motive etmek (ebeveyn gözlemi)</Label>
          <Card style={{ gap: 6 }}>
            <Row k="Kolay" v={String(motivation.easy)} />
            <Row k="Orta" v={String(motivation.medium)} />
            <Row k="Zor" v={String(motivation.hard)} />
            {motivation.trend && <Text style={styles.small}>Ebeveynin yanıtlarına göre {MOTIVATION_TREND_TEXT[motivation.trend]}.</Text>}
          </Card>
          <Text style={styles.note}>Ebeveynin incelemede verdiği isteğe bağlı yanıt ("Motive etmek ne kadar zordu?"). Sorumluluğun çocuğa uygunluğunu konuşmak için bir ipucudur.</Text>
        </>
      )}

      <Label>"Yapamam" nedenleri</Label>
      <Card style={{ gap: 6 }}>
        {o.declined === 0 ? <Empty text={'Bu dönemde "Yapamam" seçilmedi.'} /> : (
          (Object.keys(o.declineReasons) as (keyof typeof o.declineReasons)[])
            .filter((k) => o.declineReasons[k] > 0)
            .map((k) => <Row key={k} k={DECLINE_LABELS[k]} v={String(o.declineReasons[k])} />)
        )}
      </Card>
      <Text style={styles.note}>Neden, sorumluluğun çocuğa uygun olup olmadığını ve açıklamanın netliğini gösterir.</Text>

      <Label>Ebeveynin ret notları</Label>
      <Card style={{ gap: 8 }}>
        {notes.length === 0 ? <Empty text="Bu dönemde notlu ret yok." /> : notes.map((c) => (
          <Text key={c.task_id + c.date} style={styles.body}>
            <Text style={{ fontWeight: '600' }}>{parseDate(c.date).toLocaleDateString('tr-TR')} · {titles.get(c.task_id) ?? ''}: </Text>
            {c.parent_note}
          </Text>
        ))}
      </Card>
    </View>
  );
}

// Görev satırında ebeveynin motivasyon gözlemi (yanıt varsa)
function TaskMotivation({ comps, from, to, taskId }: { comps: Completion[]; from: string; to: string; taskId: string }) {
  const m = motivationStats(comps, from, to, taskId);
  if (!m.answered) return null;
  return <Text style={styles.small}>Motive etmek (ebeveyn): {motivationText(m)}</Text>;
}

// Davranış kayıtları (ABC) sekmesi 10 Kasım 2026'da kaldırıldı (kullanıcı kararı: güncel özellik Davranışlar ve Olaylar,
// src/screens/behaviors). Eski kayıtların sayısı rapor, ilerleme notu ve seans hazırlığında görünmeye devam eder.

const styles = StyleSheet.create({
  groupTitle: { fontSize: 13, fontWeight: '600', color: colors.muted },
  session: { backgroundColor: colors.inset, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  sessionLabel: { fontSize: 12, fontWeight: '800', color: colors.text, letterSpacing: 0.3 },
  sessionText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  pickedTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12, color: colors.muted },
  note: { fontSize: 11, color: colors.muted, marginTop: 6, lineHeight: 16 },
  badge: {
    fontSize: 11, fontWeight: '700', color: colors.ok, backgroundColor: colors.easy.bg,
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden',
  },
});
