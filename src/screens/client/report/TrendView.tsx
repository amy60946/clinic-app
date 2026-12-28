import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hScrollGuard } from '../../../lib/tabSwipe';
import { colors, radius, glass } from '../../../theme';
import { familyShort, stepWhole } from '../../../lib/trendCore';
import type { TrendReport, BehaviorCard, Tag, Detail, StrategyRow, StepRow, KitSection, KitState, KitTriggers, DigestRow } from '../../../lib/trendCore';
import { behaviorChart, routineChart, routineDash, routineSpark, KIND, dailyRoutineChart, legendSym, type LegendKey } from '../../../lib/trendCharts';
import { useLayout } from '../../../lib/layout';
import { PARTS, DAY_SHORT } from '../../../lib/trendText';
import { actionPlan, numberTables } from '../../../lib/reportPlan';
import { longDate } from '../../../lib/trendText';
import ChartView, { MiniChart } from './ChartView';
import { routineGroups, backLines, type RoutineGroup } from '../../../lib/routineGroups';
import { behaviorRows, routineRows, stepRows } from '../../../lib/reportStrips';
import { NO_VALUE_DK } from '../../../lib/behaviorStrip';
import { HDStrip, HDLegend } from '../../../components/HDStrip';
import { G1Strip, G1Mark, CountToggle } from '../../../components/G1';
import { useCountMode } from '../../../lib/countMode';
import { countLabel, countText, weekCells } from '../../../lib/g1';
import { currentProps } from '../../../lib/a11y';

// Rapor 1 · Davranış trendi, ekran (ortak sozlesme/rapor.md §3). Uzman (u) ve aile (a) görünümü aynı modelden;
// aile görünümünde sayı yorumu, öneri, Ayrıntı, ısı haritası ve "genelin üzerinde/altında" etiketleri yok (§6.1).
// Günlük görünümde gün sayısı bugünsüz (bugün kesikli çizilir, sayılmaz)
const doneDays = (days: string[], today: string) => days.filter((d) => d !== today).length;

export type View_ = 'u' | 'a';

// "3–5" gibi aralıklar satır sonunda bölünmesin (yalnız ekranda; modeldeki metin aynı kalır)
const nb = (x: string) => x.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');

// Ekranda jetonlar (trendCharts.ts'in sabit renkleri yalnız baskı içindir)
const TAG_TONE = { good: { bg: colors.okBg, fg: colors.ok }, bad: { bg: colors.dangerBg, fg: colors.danger }, same: { bg: colors.inset, fg: colors.muted } };
const KIND_TONE = { frequency: colors.blue, abc: colors.orange, duration: colors.purple };
// Isı haritası: hücre koyuluğu vurgu renginin opaklığıyla (koyu görünümde de okunur)
const HEAT = [0.04, 0.12, 0.24, 0.4];

export const SECTION_TITLES = ['Hedef davranışlar', 'Rutin adımları', 'Zaman dağılımı', 'Strateji ve tepki'];

export default function TrendView({ t, view, onJump, onSection, strategyPick, partial }: {
  partial?: boolean;                                        // "Gün" görünümünde yalnız verisi 4 haftadan az konular: zaman, strateji ve veri kiti bölümleri yok
  t: TrendReport; view: View_;
  onJump?: (section: number) => void;                       // "Özet ve öneriler"deki adlar kendi bölümüne bağlantı
  onSection?: (section: number, node: View | null) => void; // bölümün görünümü (iOS'ta kaydırma için; web'de nativeID yeter)
  strategyPick?: (behaviorId: string) => void;              // bölüm 4: uzman başka hedef davranışı seçer
}) {
  const u = view === 'u';
  const plan = React.useMemo(() => (u ? actionPlan(t) : []), [t, u]);
  const rDaily = !!t.routines?.lines.length && t.routines.lines.every((l) => !!l.daily) && u;   // aileye haftalık veri gider, önizleme de onu çizer
  return (
    <View style={{ gap: 18 }}>
      {u && (
        <View style={st.badges}>
          {t.adequacy.badges.map((b) => <View key={b} style={st.badge}><Text style={st.badgeText}>{b}</Text></View>)}
          {t.adequacy.warnings.map((b) => (
            <View key={b} style={[st.badge, st.warn]}><Ionicons name="alert-circle-outline" size={13} color={colors.amber} /><Text style={[st.badgeText, { color: colors.amber }]}>{b}</Text></View>
          ))}
        </View>
      )}

      {u ? (
        <View style={[st.summary, { gap: 0, paddingBottom: 0, overflow: 'hidden' }]}>
          <Text style={[st.summaryTitle, { paddingBottom: 8 }]}>{DIGEST_TITLE}{t.mode === 'days' ? <Text style={st.summarySub}>{`  ·  son ${doneDays(t.dailyDays, t.today)} gün`}</Text> : !t.short && <Text style={st.summarySub}>{`  ·  son ${t.n} hafta`}</Text>}</Text>
          <DigestRows rows={plan.length ? t.digest.filter((r) => r.key !== 'session') : t.digest} onJump={onJump} bleed={16} />
        </View>
      ) : (
        <View style={st.summary}>
          <Text style={st.summaryTitle}>Kısaca</Text>
          {t.family.map((s, i) => (
            <View key={i} style={st.bulletRow}>
              <Text style={st.bullet}>•</Text>
              <Text style={st.summaryText}>{nb(s)}</Text>
            </View>
          ))}
          {!t.family.length && <Text style={st.summaryText}>Bu dönemde öne çıkan değişim yok.</Text>}
        </View>
      )}

      {plan.length > 0 && <PlanCard rows={plan} onJump={onJump} />}
      {u && <NumbersCard t={t} />}

      {/* 1 Hedef davranışlar */}
      <Section n={1} onSection={onSection}>
        {t.noBehaviors ? <Text style={st.body}>Hedef davranış yok; Davranışlar ve Olaylar'dan ekleyebilirsiniz.</Text> : (
          <>
            {t.behaviors.map((c) => <BehaviorView key={c.id} c={c} t={t} view={view} />)}
            {t.emptyBehaviors.map((l) => <Text key={l} style={st.muted}>{l}</Text>)}
          </>
        )}
      </Section>

      {/* 2 Rutin adımları */}
      <Section n={2} onSection={onSection}>
        {!t.routines ? <Text style={st.body}>Rutin yok.</Text> : (
          <View style={st.card}>
            {/* uzman: rutin başına bir satır (rapor.md §16.1); aile: bütün rutinler tek çizgi grafikte */}
            {u ? <RoutineGroups R={t.routines} t={t} /> : (
              <>
                <View style={st.legend}>
                  {t.routines.lines.map((l) => (
                    <View key={l.id} style={st.legendItem}>
                      <DashSample dash={routineDash(l.style)} />
                      <Text style={st.legendText} numberOfLines={1}>{l.title}</Text>
                    </View>
                  ))}
                </View>
                <ScaleNote daily={rDaily} t={t} />
                <ChartView make={(w) => (rDaily ? dailyRoutineChart(t.routines!.lines, t.dailyDays, t.today, w) : routineChart(t.routines!.lines, t.weeks, w, undefined, u ? 'u' : 'a'))} />
              </>
            )}
            {u ? <EvalAdvice evaluation={t.routines.evaluation} advice={t.routines.advice} />
              : t.routines.family.length > 0 && <Family lines={t.routines.family} />}
            {!u && (familyShort(t) ? <StepBars t={t} /> : <Dumbbells steps={t.routines.steps} view={view} />)}
            {u && (t.routines.stepEvaluation.length > 0 || t.routines.stepAdvice.length > 0) && <Text style={st.kicker}>Adımlar</Text>}
            {u && <EvalAdvice evaluation={t.routines.stepEvaluation} advice={t.routines.stepAdvice} />}
            {u && !t.short && <Details details={t.routines.details} />}
          </View>
        )}
      </Section>

      {/* 3 Zaman dağılımı (aileye tek cümle) */}
      {!partial && !t.noBehaviors && t.time && (u || !familyShort(t) || !!t.time.family) && (
        <Section n={3} onSection={onSection}>
          <View style={st.card}>
            {!t.time.enough ? (u && t.time.early ? (
              <>
                <Text style={st.key}>{`${t.time.total} olay · gün × gün bölümü`}</Text>
                <Heat grid={t.time.grid} level={t.time.level} hot={t.time.hot} plain />
                <Text style={st.small}>{t.time.early.note}</Text>
                <EvalAdvice evaluation={t.time.early.evaluation} advice={t.time.early.advice} />
              </>
            ) : <Text style={st.body}>{t.time.line}</Text>) : u ? (
              <>
                <Heat grid={t.time.grid} level={t.time.level} hot={t.time.hot} />
                <EvalAdvice evaluation={t.time.evaluation} advice={t.time.advice} />
                <Details details={t.time.details} />
              </>
            ) : <Text style={st.body}>{t.time.family ?? 'Kayıtlar gün ve saatlere dağılmış.'}</Text>}
          </View>
        </Section>
      )}

      {/* 4 Strateji ve tepki */}
      {!partial && !t.noBehaviors && t.strategy && (u || !familyShort(t)) && (
        <Section n={4} onSection={onSection}>
          <View style={st.card}>
            {u && t.strategy.choices.length > 1 && strategyPick && (
              <View style={st.chips}>
                {t.strategy.choices.map((c) => (
                  <Pressable key={c.id} onPress={() => strategyPick(c.id)} accessibilityRole="button" {...currentProps(c.id === t.strategy!.behaviorId)}
                    style={[st.chip, c.id === t.strategy!.behaviorId && st.chipOn]}>
                    <Text style={[st.chipText, c.id === t.strategy!.behaviorId && { color: colors.onInk }]}>{c.title}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {t.strategy.line ? (u && t.strategy.early ? (
              <>
                {!(t.strategy.choices.length > 1 && strategyPick) && <Text style={st.cardSub}>{t.strategy.behaviorTitle}</Text>}
                <CountBars rows={t.strategy.early.rows.map((r) => ({ label: r.label, k: r.positive, n: r.responded, unit: 'olumlu', extra: `${r.events} olay` }))} />
                <Text style={st.small}>Olumlu: tepkisi "iyi" ya da "çok iyi" işaretlenen olay. Tepkisi işaretlenmeyen sayılmaz. Pay ve "genelin üzerinde / altında" etiketi en az 10 stratejili olayla yazılır.</Text>
                <EvalAdvice evaluation={t.strategy.early.evaluation} advice={t.strategy.early.advice} />
              </>
            ) : <Text style={st.body}>{t.strategy.line}</Text>) : (
              <>
                {!(u && t.strategy.choices.length > 1 && strategyPick) && <Text style={st.cardSub}>{t.strategy.behaviorTitle}</Text>}
                <Bars rows={t.strategy.rows} general={t.strategy.general} view={view} />
                {u ? <EvalAdvice evaluation={t.strategy.evaluation} advice={t.strategy.advice} /> : !!t.strategy.family && <Family lines={[t.strategy.family]} />}
                {u && <Details details={t.strategy.details} />}
              </>
            )}
          </View>
        </Section>
      )}

      {/* 4b Veri kiti (Aşama 2, yalnız uzman) */}
      {u && !partial && !t.noBehaviors && t.strategy?.kit && <KitView k={t.strategy.kit} />}
      {u && !partial && !t.noBehaviors && t.strategy && !t.strategy.kit && !!t.strategy.kitNote && (
        <View style={{ gap: 10 }}>
          <KitHead title="Veri kiti" />
          <View style={[st.evalBox, { backgroundColor: colors.inset }]}><Text style={st.body}>{t.strategy.kitNote}</Text></View>
        </View>
      )}

      {/* Alt bilgideki "kayıtların özetidir…" cümlesi ekranda yok (Oguz, 22 Aralık 2026); yazdırılan raporda durur (trendHtml.ts) */}
    </View>
  );
}

// Özet ve öneriler (ortak rapor.md §3.1; kullanıcı seçimi 2 Aralık 2026 "B"): solda kısa etiket, sağda kısa içerik.
// Her ad kendi bölümüne bağlantıdır (hangi maddenin bağlantısı sorusu kalmaz); hiçbir şey gizlenmez. "Seansta" satırı
// açık lacivert zeminde, kartın alt kenarına kadar. İç içe Text tek metin düğümüdür; kayan satırda ayrı kutu ölçülmez.
// Danışan › Gelişim'in başındaki kısa özet de bunu kullanır (bağlantısız).
export const DIGEST_TITLE = 'Özet ve öneriler';
export function DigestRows({ rows, onJump, bleed = 0 }: { rows: DigestRow[]; onJump?: (n: number) => void; bleed?: number }) {
  return (
    <View>
      {rows.map((r, i) => {
        const last = r.key === 'session';
        return (
          <View key={r.key} style={[st.dgRow, i === 0 && { borderTopWidth: 0 },
            last && { backgroundColor: colors.inset, borderTopWidth: 0, marginHorizontal: -bleed, paddingHorizontal: bleed, marginTop: 4, paddingVertical: 10 }]}>
            <Text style={[st.dgLabel, last && { color: colors.text }]}>{r.label}</Text>
            <Text style={st.dgText}>
              {r.parts.map((p, k) => (p.section && onJump ? (
                <Text key={k} style={st.link} onPress={() => onJump(p.section as number)} accessibilityRole="link" suppressHighlighting
                  accessibilityLabel={`${p.text}: bölüm ${p.section}, ${SECTION_TITLES[p.section - 1]}`}>{nb(p.text)}</Text>
              ) : p.section ? <Text key={k} style={st.dgName}>{nb(p.text)}</Text> : nb(p.text)))}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// Eylem planı (rapor.md §14; reportPlan.ts): baskıdakiyle aynı satırlar. Konu bölümüne bağlantı.
export function PlanCard({ rows, onJump }: { rows: ReturnType<typeof actionPlan>; onJump?: (n: number) => void }) {
  return (
    <View style={[st.summary, { gap: 0 }]} testID="report-plan">
      <Text style={[st.summaryTitle, { paddingBottom: 6 }]} accessibilityRole="header">Eylem planı</Text>
      {rows.map((p, i) => (
        <View key={`${p.kind}:${p.topic}`} style={[st.planRow, i === 0 && { borderTopWidth: 0 }]}>
          <Text style={st.planNo}>{i + 1}</Text>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text style={onJump ? [st.planTopic, st.link] : st.planTopic} onPress={onJump ? () => onJump(p.section) : undefined} accessibilityRole={onJump ? 'link' : undefined}>{p.topic}</Text>
            <Text style={st.small}>{nb(p.basis)}</Text>
            <Text style={st.body}>{nb(p.action)}</Text>
            <Text style={st.small}><Text style={st.planWhen}>{longDate(p.on)}</Text>{` · ${nb(p.check)}`}</Text>
            <Text style={st.small}>{p.who}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

// Sayısal özet: baskıdaki tablo; ekranda kapalı gelir
function NumbersCard({ t }: { t: TrendReport }) {
  const tables = React.useMemo(() => numberTables(t), [t]);
  const [open, setOpen] = useState(false);
  if (!tables.length) return null;
  return (
    <View style={[st.summary, { gap: 10 }]} testID="report-numbers">
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open} style={st.foldHead}>
        <Text style={st.summaryTitle}>Sayısal özet</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </Pressable>
      {open && tables.map((x) => (
        <View key={x.title} style={{ gap: 6 }}>
          <Text style={st.detailTitle}>{x.title}</Text>
          <Table columns={x.columns} rows={x.rows} />
          {!!x.note && <Text style={st.small}>{x.note}</Text>}
        </View>
      ))}
    </View>
  );
}

function Section({ n, children, onSection }: { n: number; children: React.ReactNode; onSection?: (n: number, node: View | null) => void }) {
  return (
    <View nativeID={`trend-sec-${n}`} ref={(r) => onSection?.(n, r)} collapsable={false} style={{ gap: 10, paddingTop: 12, marginTop: -12 }}>
      <View style={st.secHead}>
        <View style={st.secNum}><Text style={st.secNumText}>{n}</Text></View>
        <Text style={st.secTitle} accessibilityRole="header">{SECTION_TITLES[n - 1]}</Text>
      </View>
      {children}
    </View>
  );
}

export function TagChip({ tag }: { tag: Tag }) {
  const k = tag.good === true ? 'good' : tag.good === false ? 'bad' : 'same';
  return <View style={[st.tag, { backgroundColor: TAG_TONE[k].bg }]}><Text style={[st.tagText, { color: TAG_TONE[k].fg }]}>{tag.text}</Text></View>;
}

function Kinds({ kinds }: { kinds: BehaviorCard['kinds'] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
      {kinds.map((k) => <Text key={k} style={[st.kind, { color: KIND_TONE[k] }]}>{KIND[k].mark} <Text style={{ color: colors.muted }}>{KIND[k].name}</Text></Text>)}
    </View>
  );
}

// head={false}: konu penceresinde ad ve etiket pencere başlığında ve değer şeridinde yazılı, burada yinelenmez
export function BehaviorView({ c, t, view, head = true }: { c: BehaviorCard; t: TrendReport; view: View_; head?: boolean }) {
  const u = view === 'u';
  const dly = u ? c.daily : null;   // kısa dönem (§2.5): izleme en çok 2 hafta sütunu ya da haftalık değer 2'den az ise son 14 gün, gün gün
  // Özet penceresi (head=false) kendi HD1 şeridini gösterir.
  const hd = head && dly;
  const kind = c.main === 'duration' ? 'dk' : 'n';
  const enough = !!hd || (dly ? dly.values : c.values).filter((v) => v !== null).length >= (u ? 2 : 1);   // tek noktalık grafik çizilmez
  const chart = !!hd || (enough && !dly);   // konu penceresinde günlük değerleri üstteki HD1 şeridi gösterir (rapor.md §16.3)
  return (
    <View style={st.card}>
      {(head || chart) && (
        <View style={{ gap: 4 }}>
          {head && (
            <View style={st.cardHead}>
              <Text style={[st.cardTitle, { flex: 1, minWidth: 0 }]}>{c.title}</Text>
              {u && <TagChip tag={c.tag} />}
            </View>
          )}
          {head && u && <Text style={st.cardSub}>{c.definition ? `Tanım: ${c.definition}` : 'Tanım yazılmamış; Davranış bölümünde açıklamaya ekleyebilirsin.'}</Text>}
          {chart && <Kinds kinds={c.kinds} />}
        </View>
      )}
      {hd ? <>
        <ScaleNote daily t={t} days={hd.previous.length + doneDays(hd.days, t.today)} />
        {behaviorRows(hd).map(({ label, days }) => (
          <View key={label} style={{ gap: 4 }}>
            {!!label && <Text style={st.key}>{label}</Text>}
            <HDStrip strip={{ kind, days, today: t.today }} testID="report-hd-strip" />
          </View>
        ))}
        <HDLegend kind={kind} />
      </> : chart && <><ScaleNote daily={false} t={t} /><ChartView make={(w) => behaviorChart(c, t.weeks, view, w)} /><ChartKey c={c} u={u} /></>}
      {u && dly && <CountLine strong={`${dly.count.events} ${c.main === 'duration' ? 'kayıt' : 'olay'}`} rest={` · ${dly.count.recorded} kayıtlı gün${dly.count.empty ? ` · ${dly.count.empty} gün kayıt yok` : ''}${hd && hd.previous.length ? ' · son 14 gün' : ''}`} />}
      {u ? <EvalAdvice good={c.tag.dir === 'few' ? null : c.tag.good} evaluation={enough ? c.evaluation : [`${c.evaluation[0]?.startsWith('Kayıt') ? c.evaluation[0].replace('karşılaştırma için', 'grafik için en az 2, karşılaştırma için') : c.evaluation[0] ?? ''}`]} advice={dly?.advice ? [...c.advice, dly.advice] : c.advice} />
        : <Family lines={[c.family]} />}
      {u && !t.short && <Details details={c.details} />}
    </View>
  );
}

// Grafiğin ölçeği başlıkta (§2.5): "Son 14 gün · günlük" / "Son 12 hafta · haftalık"
export function ScaleNote({ daily, t, days }: { daily: boolean; t: TrendReport; days?: number }) {
  return <Text style={st.key}>{daily ? `Son ${days ?? doneDays(t.dailyDays, t.today)} gün · günlük` : `Son ${t.n} hafta · haftalık`}</Text>;
}

// Açıklama satırları: her birinin başında grafikteki işaretin kendisi durur (tek paragrafta işaretin adı aranıyordu)
function ChartKey({ c, u }: { c: BehaviorCard; u: boolean }) {
  const { width } = useLayout();
  const items: [LegendKey, string][] = [];
  const med = u ? 'median' as const : 'medianFamily' as const;
  if (c.periods.length) items.push([med, u ? 'müdahale işaretleri arasındaki dönemlerin ortancası' : 'her dönemde tipik bir haftanın değeri']);
  else if (c.medians) items.push([med, u ? 'ilk ve son yarının ortancası' : 'ilk ve son yarıda tipik bir haftanın değeri']);
  if (c.phases.length) items.push(['phase', `müdahale başlangıcı, üstünde ${u ? 'verdiğin' : 'uzmanınızın verdiği'} ad`]);
  if (c.sessions.some(Boolean)) items.push(['session', 'yapılan seans']);
  if (c.hollow.some((h, k) => h && c.values[k] !== null && c.values[k] !== 0)) items.push(['hollow', u ? 'eksik kayıt haftası' : 'o hafta az kayıt girildi']);
  if (c.values.some((v, k) => v === 0 && !c.hollow[k])) items.push(['zero', '0 olay']);
  if (c.values.some((v, k) => v === 0 && c.hollow[k])) items.push(['zeroHollow', `0 olay, ${u ? 'eksik kayıt haftası' : 'o hafta az kayıt girildi'}`]);
  if (c.values.some((v) => v === null)) items.push(['none', c.main === 'duration' ? NO_VALUE_DK : 'kayıt yok']);
  if (u && c.band) items.push(['band', `ilk 4 ${c.bandRec ? 'kayıtlı ' : ''}haftanın aralığı`]);
  if (!items.length) return null;
  return (
    <View style={st.keys}>
      {items.map(([k, text]) => (
        <View key={k} style={st.keyItem}>
          <MiniChart chart={legendSym(k)} />
          <Text style={[st.key, { flexShrink: 1, fontSize: width >= 700 ? 13 : 12 }]}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

// Birden çok cümle varsa küçük yuvarlak madde imiyle; tek cümle düz yazı. Baskıda da aynı (trendHtml block).
function Items({ items }: { items: string[] }) {
  if (items.length === 1) return <Text style={st.body}>{nb(items[0])}</Text>;
  return (
    <View style={{ gap: 4 }}>
      {items.map((x) => (
        <View key={x} style={st.bulletRow}>
          <Text style={st.itemDot}>•</Text>
          <Text style={[st.body, { flex: 1 }]}>{nb(x)}</Text>
        </View>
      ))}
    </View>
  );
}

// Bulgu ve Öneri renkli kutularda (kullanıcı isteği 13 Aralık 2026: Rutin analizi ve Davranış'taki gibi hap ve hızlı okunur).
// Bulgu: olumlu yeşil, olumsuz kırmızı, nötr / ön bulgu açık mavi; Öneri: gri. Renk yalnız veride (baskı ve aile sürümü ayrı).
export function EvalAdvice({ evaluation, advice, good = null }: { evaluation: string[]; advice: string[]; good?: boolean | null }) {
  const bg = good === true ? colors.okBg : good === false ? colors.dangerBg : colors.blueBg;
  const fg = good === true ? colors.ok : good === false ? colors.danger : colors.blue;
  return (
    <View style={{ gap: 8 }}>
      {evaluation.length > 0 && (
        <View style={[st.evalBox, { backgroundColor: bg }]}>
          <Text style={[st.kicker, { color: fg }]}>{evaluation.length > 1 ? 'Bulgular' : 'Bulgu'}</Text>
          <Items items={evaluation} />
        </View>
      )}
      {advice.length > 0 && (
        <View style={[st.evalBox, { backgroundColor: colors.inset }]}>
          <Text style={st.kicker}>{advice.length > 1 ? 'Öneriler' : 'Öneri'}</Text>
          <Items items={advice} />
        </View>
      )}
    </View>
  );
}

function Family({ lines }: { lines: string[] }) {
  return (
    <View style={{ gap: 3 }}>
      <Text style={st.kicker}>Bu dönemde</Text>
      <Items items={lines} />
    </View>
  );
}

export function Details({ details, label = 'Ayrıntı' }: { details: Detail[]; label?: string }) {
  const [open, setOpen] = useState(false);
  if (!details.length) return null;
  return (
    <View style={st.fold}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open} style={st.foldHead}>
        <Text style={st.foldTitle}>{label}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </Pressable>
      {open && (
        <View style={{ gap: 10, paddingTop: 4 }}>
          {details.map((d, i) => (
            <View key={i} style={{ gap: 6 }}>
              {!!d.title && <Text style={st.detailTitle}>{d.title}</Text>}
              {d.table && <Table columns={d.table.columns} rows={d.table.rows} />}
              {d.lines.map((l) => <Text key={l} style={st.small}>{l}</Text>)}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// Sütunlu tablo: ilk sütun sola, sayılar sağa hizalı ve eşit genişlikli rakam; dar ekranda yatay kayar
export function Table({ columns, rows }: { columns: string[]; rows: string[][] }) {
  // Sütun genişliği içeriğe göre: başlıkta en uzun sözcük, hücrede en uzun değer sığar (sabit 52 pt'de "8 / 12" ve başlıklar
  // sözcük ortasından kesiliyordu). İlk sütun sarar; sayı sütunları tek satır. Sığmazsa tablo yatay kayar.
  const first = Math.min(200, Math.max(90, ...rows.map((r) => (r[0] ?? '').length * 6.5), longestWord(columns[0] ?? '') * 6.8 + 8));
  const widths = columns.map((c, i) => (i === 0 ? first
    : Math.min(230, Math.max(48, longestWord(c) * 6.8 + 16, ...rows.map((r) => (r[i] ?? '').length * 7.4 + 16)))));
  const total = widths.reduce((a, b) => a + b, 0);
  const [box, setBox] = useState(0);
  return (
    <View onLayout={(e) => setBox(e.nativeEvent.layout.width)}>
    <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator contentContainerStyle={{ flexGrow: 1 }} {...hScrollGuard}>
      <View style={{ flexGrow: 1 }}>
        <View style={[st.tr, st.trHead]}>
          {columns.map((c, i) => <Text key={i} style={[st.th, i === 0 ? { width: first, textAlign: 'left' } : [st.num, { width: widths[i] }]]}>{c}</Text>)}
        </View>
        {rows.map((r, j) => (
          <View key={j} style={st.tr}>
            {r.map((v, i) => <Text key={i} style={[st.td, i === 0 ? { width: first } : [st.num, { width: widths[i] }]]} numberOfLines={i === 0 ? undefined : 1}>{v}</Text>)}
          </View>
        ))}
      </View>
    </ScrollView>
    {box > 0 && total > box + 4 && <Text style={[st.small, { textAlign: 'right', paddingTop: 4 }]}>Öteki sütunlar için sağa kaydır ›</Text>}
    </View>
  );
}
const longestWord = (t: string) => Math.max(0, ...t.split(/[\s/]+/).map((w) => w.length));

function DashSample({ dash }: { dash?: string }) {
  const segs = dash ? dash.split(' ').map(Number) : [24];
  const out: React.ReactNode[] = [];
  let x = 0, on = true, i = 0;
  while (x < 24 && out.length < 12) { const len = Math.min(segs[i % segs.length], 24 - x); if (on) out.push(<View key={x} style={{ position: 'absolute', left: x, width: Math.max(1.5, len), height: 2.5, top: 0, backgroundColor: colors.ink, borderRadius: 1 }} />); x += len; on = !on; i++; }
  return <View style={{ width: 24, height: 2.5 }}>{out}</View>;
}

// Kısa görünümün sayım satırı: "8 olay · 12 kayıtlı gün · 2 gün kayıt yok"
export function CountLine({ strong, rest }: { strong: string; rest: string }) {
  return <Text style={st.countLine}><Text style={st.countStrong}>{strong}</Text>{rest}</Text>;
}
// Bölüm 2, uzman görünümü (ortak rapor.md §16.1; Oguz'un kararı 23 Aralık 2026, "A4"): rutin başına bir satır. Kapalıyken rutinin
// çizgisi renkli, ötekiler arkada soluk gri; açılınca eksenli grafik ve yalnız o rutinin adımları (G1). Kaydı kısa rutinde (dayAP)
// grafik yerine sayım ve gün şeridi. Aile görünümü dambılda kalır.
const WEEKS_MAX = 16, WEEKS_SHOWN = 12;
const STEP_TONE: Record<string, { bg: string; fg: string }> = {
  'Yerleşen': { bg: colors.okBg, fg: colors.ok }, 'Gelişen': { bg: colors.okBg, fg: colors.ok },
  'Desteğe ihtiyaç duyan': { bg: colors.amberBg, fg: colors.amber }, 'Gerileyen': { bg: colors.dangerBg, fg: colors.danger }, 'Değişmedi': { bg: colors.inset, fg: colors.muted },
};
function RoutineGroups({ R, t }: { R: NonNullable<TrendReport['routines']>; t: TrendReport }) {
  const groups = React.useMemo(() => routineGroups(R), [R]);
  const back = backLines(groups), narrow = useWindowDimensions().width < 360;   // çok dar ekranda ad küçük grafikten önce gelir
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (g: RoutineGroup, i: number) => open[g.line.id] ?? i === 0;
  const weekly = groups.some((g) => !g.line.dayAP), days = groups.some((g) => !!g.line.dayAP);
  const shown = (f: (g: RoutineGroup) => boolean) => groups.some((g, i) => isOpen(g, i) && f(g));
  return (
    <View testID="report-routines">
      <View style={st.rgHead}>
        <Text style={[st.key, { flex: 1, minWidth: 0 }]}>{weekly ? `Son ${t.n} hafta · haftalık` : `Son ${doneDays(t.dailyDays, t.today)} gün · günlük`}</Text>
        <CountToggle />
      </View>
      {weekly && (
        <View style={st.rgHead} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
          <Text style={[st.key, { flex: 1, minWidth: 0 }]}>Rutin</Text>
          <Text style={[st.key, st.rgNum, { width: 110 }]}>ilk 4 → son 4 hafta</Text>
          <View style={st.rgChev} />
        </View>
      )}
      {groups.map((g, i) => {
        const { line: l, steps, color, ab } = g, on = isOpen(g, i);
        // karışık dönemde (yeni rutin) sayımın dönemi satırda yazar: başlıktaki "ilk 4 → son 4 hafta" ona ait değil
        const sub = `${steps.length} adım${l.dayAP && weekly ? ' · son 14 gün' : ''}`;
        const say = l.dayAP ? (l.count?.p ? `${l.count.p} planlı adımın ${l.count.a} tanesi onaylandı` : l.count ? 'kayıt yok' : 'planlı gün yok')
          : ab ? `ilk 4 hafta ${ab[0].replace('%', 'yüzde ')}, son 4 hafta ${ab[1].replace('%', 'yüzde ')}` : 'karşılaştırma için az veri';
        return (
          <View key={l.id}>
            <Pressable onPress={() => setOpen({ ...open, [l.id]: !on })} style={st.rgRow} testID="report-routine"
              accessibilityRole="button" aria-expanded={on} accessibilityLabel={`${l.title}, ${sub}, ${say}`}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.rgName}>{l.title}</Text>
                <Text style={st.key}>{sub}</Text>
              </View>
              {!l.dayAP && !on && !narrow && <View style={st.rgSpark}><MiniChart chart={routineSpark(back, { line: l, color })} /></View>}
              <Text style={st.rgNum}>{l.dayAP ? <Text style={st.rgStrong}>{l.count ? `${l.count.a} / ${l.count.p}` : '—'}</Text>
                : ab ? <>{`${ab[0]} → `}<Text style={st.rgStrong}>{ab[1]}</Text></> : 'az veri'}</Text>
              <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} style={st.rgChev} />
            </Pressable>
            {on && (
              <View style={st.rgBody}>
                {l.dayAP ? <RoutineStrip l={l} t={t} /> : (
                  <>
                    <ChartView make={(w) => routineChart(back, t.weeks, w, { line: l, color })} />
                    {back.some((x) => x.id !== l.id) && <Text style={st.key}>gri çizgiler: öteki rutinler</Text>}
                  </>
                )}
                {steps.map((s) => (s.marks ? <StepDay key={s.id} s={s} t={t} /> : <StepWeek key={s.id} s={s} t={t} />))}
              </View>
            )}
          </View>
        );
      })}
      {shown((g) => g.steps.some((s) => !s.marks)) && <>
        <G1Legend long />
        <Text style={st.key}>{`Her sütun bir hafta: planlı günlerin ne kadarı onaylandı. Adımın sağındaki sayı son 4 haftanın. İlk 4 → son 4 hafta oranı ve sınıf, adım dönemde en az 8 hafta izlendiyse ve iki uçta da en az 10 planlı gün varsa yazılır; yoksa "az veri".${t.n > WEEKS_MAX ? ` Sütunlar son ${WEEKS_SHOWN} haftayı gösterir.` : ''}`}</Text>
      </>}
      {days && shown((g) => g.steps.some((s) => !!s.marks)) && <G1Legend long={false} today={t.dailyDays.includes(t.today)} />}
    </View>
  );
}
function RoutineStrip({ l, t }: { l: RoutineGroup['line']; t: TrendReport }) {
  return (
    <View style={{ gap: 4 }}>
      {routineRows(l, t.dailyDays, t.today).map(({ label, cells }) => (
        <View key={label} style={{ gap: 4 }}>
          {!!label && <Text style={st.key}>{label}</Text>}
          <G1Strip cells={cells} numbers testID="report-routine-strip" />
        </View>
      ))}
      {l.count && !l.count.p && <Text style={st.small}>Kayıt yok</Text>}
      {!!l.count?.p && <CountLine strong={`${l.count.a} / ${l.count.p}`} rest={` adım onaylandı · ${l.count.days} planlı gün${l.previous.length ? ' · son 14 gün' : ''}`} />}
    </View>
  );
}
function G1Legend({ long, today }: { long: boolean; today?: boolean }) {
  const items: [React.ReactNode, string][] = long
    ? [[<G1Mark v={1} />, 'Hepsi'], [<G1Mark v={0.5} />, 'Yarısı'], [<G1Mark v={0} />, 'Onay yok'], [<G1Mark v={null} />, 'Planlı gün ya da kayıt yok']]
    : [[<G1Mark v={1} />, 'Onaylandı'], [<G1Mark v={0} />, 'Planlı, onay yok'], [<G1Mark v={null} />, 'Planlı değil ya da kayıt yok'], ...(today ? [[<G1Mark v={null} today />, 'Bugün (sayılmaz)'] as [React.ReactNode, string]] : [])];
  return (
    <View style={st.stepLegend} accessible accessibilityLabel={`İşaretler: her sütun bir ${long ? 'hafta' : 'gün'}; gri zemin planlı, yeşil dolgu onaylanan pay, boş zemin onay yok, tabanda kısa çizgi planlı değil`}>
      {items.map(([el, text]) => <View key={text} style={st.legendItem}><View style={st.g1Mark}>{el}</View><Text style={st.key}>{text}</Text></View>)}
    </View>
  );
}
function StepDay({ s, t }: { s: StepRow; t: TrendReport }) {
  const mode = useCountMode();
  return (
    <View style={st.stepRow} testID="report-step-days">
      <View style={st.stepTop} accessible accessibilityLabel={`${s.title}: ${countLabel(s.markCount?.a ?? null, s.markCount?.p ?? null)}`}>
        <Text style={st.stepName}>{s.title}</Text>
        <Text style={st.stepCount}>{countText(s.markCount?.a ?? null, s.markCount?.p ?? null, mode)}</Text>
      </View>
      {stepRows(s, t.dailyDays, t.today).map(({ label, cells }) => (
        <View key={label}>
          {!!label && <Text style={st.key}>{label}</Text>}
          <G1Strip cells={cells} numbers={!!s.previous.length} />
        </View>
      ))}
    </View>
  );
}
function StepWeek({ s, t }: { s: StepRow; t: TrendReport }) {
  const mode = useCountMode();
  const from = t.n > WEEKS_MAX ? t.n - WEEKS_SHOWN : 0;
  const ab = s.first !== null && s.last !== null ? `ilk 4 hafta %${Math.round(s.first)} → son 4 hafta %${Math.round(s.last)}` : null;
  return (
    <View style={st.stepRow} testID="report-step-weeks">
      <View style={st.stepTop} accessible
        accessibilityLabel={`${s.title}${s.cls ? `, ${s.cls}` : ''}${ab ? `, ${ab.replace(/%/g, 'yüzde ').replace('→', ',')}` : ''}, son 4 hafta ${countLabel(s.approved, s.planned)}`}>
        <View style={st.stepNameCol}>
          <Text style={st.stepNameW}>{s.title}</Text>
          {s.cls ? <View style={[st.tag, st.stepTag, { backgroundColor: STEP_TONE[s.cls].bg }]}><Text style={[st.stepTagText, { color: STEP_TONE[s.cls].fg }]}>{s.cls}</Text></View>
            : <Text style={st.key}>az veri</Text>}
        </View>
        <Text style={st.stepCount}>{countText(s.approved, s.planned, mode)}</Text>
      </View>
      <G1Strip cells={weekCells(s.weekAP.slice(from).map((w, k) => ({ ...w, start: t.weeks[from + k]?.start ?? String(k) })), null, 'gün')} />
      {!!ab && <Text style={st.stepAb}>{ab}</Text>}
    </View>
  );
}

// Eşik altı sayım çubuğu: "3 / 4 olumlu · 4 olay"; yüzde, etiket ve genel çizgisi yok
export function CountBars({ rows }: { rows: { label: string; k: number; n: number; unit: string; extra?: string }[] }) {
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 5 }} accessible accessibilityLabel={`${r.label}: ${r.n ? `${r.n} olayın ${r.k} tanesi ${r.unit}` : 'tepki işaretlenmedi'}${r.extra ? `, ${r.extra}` : ''}`}>
          <View style={st.stepTop}>
            <Text style={[st.body, { flex: 1, minWidth: 0 }]}>{r.label}</Text>
            <Text style={st.key}><Text style={st.stepCount}>{r.n ? `${r.k} / ${r.n}` : '—'}</Text>{`${r.n ? ` ${r.unit}` : ''}${r.extra ? ` · ${r.extra}` : ''}`}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            {r.n ? Array.from({ length: Math.min(r.n, 12) }, (_, i) => <View key={i} style={[st.seg, i < Math.round((r.k / r.n) * Math.min(r.n, 12)) && { backgroundColor: colors.ink }]} />)
              : <View style={[st.seg, { opacity: 0.5 }]} />}
          </View>
        </View>
      ))}
    </View>
  );
}

// Kısa aile raporu (rapor.md §17): adım başına bütün dönemin tek oranı
function StepBars({ t }: { t: TrendReport }) {
  return (
    <View style={{ gap: 6 }}>
      {(t.routines?.steps ?? []).map((s) => {
        const v = stepWhole(s);
        return (
          <View key={s.id} style={[st.barRow, v === null && { opacity: 0.55 }]}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Text style={[st.dbName, { flex: 1 }]} numberOfLines={2}>{s.title}</Text>
              <Text style={st.dbName}>{v === null ? 'az veri' : `%${Math.round(v)}`}</Text>
            </View>
            <View style={st.barTrack}>{v !== null && <View style={[st.barFill, { width: `${v}%` }]} />}</View>
          </View>
        );
      })}
      <Text style={st.key}>{`${t.n} haftada adımın planlandığı günlerin yüzde kaçında onaylandığı`}</Text>
    </View>
  );
}

// Adım dambılı: ○ ilk 4 hafta → ● son 4 hafta, %0–100 (aile görünümü)
export function Dumbbells({ steps, view }: { steps: NonNullable<TrendReport['routines']>['steps']; view: View_ }) {
  const [w, setW] = useState(0);
  return (
    <View style={{ gap: 6 }}>
      <View style={st.dbHead}>
        <Text style={[st.th, { flex: 1, textAlign: 'left' }]}>Adım</Text>
        <View style={{ width: '46%' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          <View style={st.scale}><Text style={st.scaleText}>%0</Text><Text style={st.scaleText}>%50</Text><Text style={st.scaleText}>%100</Text></View>
        </View>
      </View>
      {steps.map((s) => (
        <View key={s.id} style={st.dbRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.dbName} numberOfLines={2}>{s.title}</Text>
            <Text style={st.small} numberOfLines={2}>{s.cls === null ? 'az veri' : `${view === 'u' ? `${s.cls} · ` : ''}%${Math.round(s.first!)} → %${Math.round(s.last!)}`}</Text>
          </View>
          <View style={{ width: '46%', height: 18, justifyContent: 'center' }}>
            <View style={st.track} />
            {s.first !== null && s.last !== null && w > 0 && (
              <>
                <View style={[st.dbLine, { left: (Math.min(s.first, s.last) / 100) * w, width: Math.abs(s.last - s.first) / 100 * w }]} />
                <View style={[st.dot, st.dotHollow, { left: (s.first / 100) * w - 6 }]} />
                <View style={[st.dot, { left: (s.last / 100) * w - 6 }]} />
              </>
            )}
          </View>
        </View>
      ))}
      <Text style={st.key}>○ ilk 4 hafta · ● son 4 hafta (onay oranı)</Text>
    </View>
  );
}

// Isı haritası: 7 gün × 4 gün bölümü; ton hücrenin ortalamaya oranından, öne çıkan hücre koyu ve kalın
function Heat({ grid, level, hot, plain = false }: { grid: number[][]; level: number[][]; hot: boolean[][]; plain?: boolean }) {
  // plain (eşik altı): ton yalnız sayıyı izler (1 · 2 · 3+), öne çıkan hücre ve efsane yok
  const lv = (d: number, p: number) => (plain ? Math.min(3, grid[d][p]) : level[d][p]);
  const legend = [['< 0,5×', HEAT[0]], ['< 1×', HEAT[1]], ['< 1,5×', HEAT[2]], ['≥ 1,5× ortalama', HEAT[3]], ['öne çıkan: 2× ve en az 5 olay', 1]] as const;
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`Olayların gün ve gün bölümüne dağılımı: ${grid.map((r, d) => `${DAY_SHORT[d]} ${r.map((v, p) => `${PARTS[p]} ${v}`).join(', ')}`).join('; ')}`}>
      <View style={st.heatRow}>
        <View style={st.heatDay} />
        {PARTS.map((p) => <Text key={p} style={[st.th, st.heatCellHead]}>{p}</Text>)}
      </View>
      {grid.map((row, d) => (
        <View key={d} style={st.heatRow}>
          <Text style={[st.small, st.heatDay]}>{DAY_SHORT[d]}</Text>
          {row.map((v, p) => (
            <View key={p} style={[st.heatCell, hot[d][p] && { backgroundColor: colors.ink }]}>
              {!hot[d][p] && <View style={[st.heatFill, { opacity: plain && !v ? 0.03 : HEAT[lv(d, p)] }]} />}
              <Text style={[st.heatText, hot[d][p] && { color: colors.onInk, fontWeight: '800' }]}>{v || ''}</Text>
            </View>
          ))}
        </View>
      ))}
      {!plain && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
        {legend.map(([l, c]) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={st.heatKey}><View style={[st.heatFill, { opacity: c }]} /></View>
            <Text style={st.key}>{l}</Text>
          </View>
        ))}
      </View>}
    </View>
  );
}

// Pay çubuğu: etiket | çubuk (kesikli çizgi = bütün olaylardaki pay) | Olumlu tepki payı | Olay
function Bars({ rows, general, view }: { rows: StrategyRow[]; general: number | null; view: View_ }) {
  const [w, setW] = useState(0);
  return (
    <View style={{ gap: 6 }}>
      <View style={st.barHead}>
        <Text style={[st.th, { flex: 1, textAlign: 'left' }]}>Strateji</Text>
        <Text style={[st.th, st.colPct]} numberOfLines={2}>Olumlu tepki payı</Text>
        <Text style={[st.th, st.colN]}>Olay</Text>
      </View>
      {rows.map((r) => (
        <View key={r.label} style={[st.barRow, r.dim && { opacity: 0.55 }]}>
          <View style={st.barTop}>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text style={st.body}>{r.label}</Text>
              {view === 'u' && r.tag && <View style={[st.tag, { backgroundColor: r.tag === 'above' ? colors.okBg : colors.dangerBg }]}><Text style={[st.tagText, { color: r.tag === 'above' ? colors.ok : colors.danger }]}>{r.tag === 'above' ? 'genelin üzerinde' : 'genelin altında'}</Text></View>}
            </View>
            <Text style={[st.td, st.num, st.colPct]}>{r.pct === null ? '—' : `%${Math.round(r.pct)}`}{view === 'u' && r.pct !== null ? <Text style={st.key}>{`\n${r.positive} / ${r.responded}`}</Text> : null}</Text>
            <Text style={[st.td, st.colN, st.num]}>{r.events}</Text>
          </View>
          <View style={st.barTrack} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
            {r.pct !== null && <View style={[st.barFill, { width: `${r.pct}%` }]} />}
            {general !== null && w > 0 && <View style={[st.ref, { left: (general / 100) * w }]} />}
          </View>
        </View>
      ))}
      {view === 'u' ? (
        <Text style={st.small}>
          Olumlu tepki payı: çocuğun tepkisinin 4 (iyi) ya da 5 (çok iyi) işaretlendiği olayların, o satırdaki tepkisi işaretli olaylara oranı; altında olumlu / tepkisi işaretli olay. Olay: stratejinin uygulandığı olay sayısı.{general !== null ? ` Kesikli çizgi: bütün olaylarda olumlu tepki payı (%${Math.round(general)}).` : ''} —: 5 olaydan az, oran yazılmaz.
        </Text>
      ) : (
        <Text style={st.small}>Çubuk: tepkisini "iyi" ya da "çok iyi" diye işaretlediğiniz olayların payı. Kesikli çizgi: bütün olaylarda bu pay. 5 olaydan azsa pay yazılmaz.</Text>
      )}
    </View>
  );
}

// Bölüm 4b · Veri kiti (rapor.md §3.6): tetikleyici payı (R12), sonuç önce / sonra (R14), durum başına strateji
type KitRow = { key: string; label: string; pct: number | null; pct2?: number | null; cells: [string, string]; dim?: boolean; bold?: boolean; indent?: boolean; tag?: 'above' | 'below' | null };
function Foot({ text }: { text: string }) {
  // "**kalın:** metin" biçimi (modeldeki dipnot baskıyla aynı)
  return <Text style={st.small}>{text.split('**').map((x, i) => <Text key={i} style={i % 2 ? { fontWeight: '700' } : undefined}>{x}</Text>)}</Text>;
}
function KitBars({ head, rows, refPct }: { head: [string, string, string]; rows: KitRow[]; refPct: number | null }) {
  const [w, setW] = useState(0);
  return (
    <View style={{ gap: 6 }}>
      <View style={st.barHead}>
        <Text style={[st.th, { flex: 1, textAlign: 'left' }]}>{head[0]}</Text>
        <Text style={[st.th, st.colPct]} numberOfLines={2}>{head[1]}</Text>
        <Text style={[st.th, st.colN]}>{head[2]}</Text>
      </View>
      {rows.map((r) => (
        <View key={r.key} style={[st.barRow, r.dim && { opacity: 0.55 }, r.bold && st.kitGroup]}>
          <View style={st.barTop}>
            <View style={{ flex: 1, minWidth: 0, gap: 3, paddingLeft: r.indent ? 12 : 0 }}>
              <Text style={[st.body, r.bold && { fontWeight: '700' }]}>{r.label}</Text>
              {r.tag && <View style={[st.tag, { backgroundColor: r.tag === 'above' ? colors.okBg : colors.dangerBg }]}><Text style={[st.tagText, { color: r.tag === 'above' ? colors.ok : colors.danger }]}>{r.tag === 'above' ? 'genelin üzerinde' : 'genelin altında'}</Text></View>}
            </View>
            <Text style={[st.td, st.num, st.colPct]}>{r.cells[0]}</Text>
            <Text style={[st.td, st.colN, st.num]}>{r.cells[1]}</Text>
          </View>
          {r.pct2 !== undefined && (
            <View style={st.barTrack}>{r.pct !== null && <View style={[st.barFill, st.barSoft, { width: `${r.pct}%` }]} />}</View>
          )}
          {!(r.dim && r.pct === null && r.pct2 === undefined) && (
            <View style={st.barTrack} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
              {(r.pct2 !== undefined ? r.pct2 : r.pct) !== null && <View style={[st.barFill, { width: `${(r.pct2 !== undefined ? r.pct2 : r.pct) as number}%` }]} />}
              {refPct !== null && w > 0 && <View style={[st.ref, { left: (refPct / 100) * w }]} />}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
const pctS = (x: number | null) => (x === null ? '—' : `%${Math.round(x)}`);
function KitHead({ title }: { title: string }) {
  return (
    <View style={st.secHead}>
      <View style={[st.secNum, { width: 34 }]}><Text style={st.secNumText}>4b</Text></View>
      <Text style={[st.secTitle, { flex: 1 }]} accessibilityRole="header">{title}</Text>
    </View>
  );
}
function TriggerEarly({ e }: { e: NonNullable<KitTriggers['early']> }) {
  return (
    <>
      <CountBars rows={e.rows.map((r) => ({ label: r.label, k: r.events, n: e.chosen, unit: 'olay' }))} />
      <Text style={st.small}>Pay, önce / sonra ve durum başına strateji en az 10 listeden seçimli olayla yazılır.</Text>
      <EvalAdvice evaluation={e.evaluation} advice={[]} />
    </>
  );
}
function KitView({ k }: { k: KitSection }) {
  const T = k.triggers, C = k.consequence, S = k.states;
  return (
    <View style={{ gap: 10 }}>
      <KitHead title="Veri kiti: hangi tetikleyici, hangi strateji?" />
      {T && (
        <View style={st.card}>
          <Text style={st.cardTitle}>Tetikleyici: davranıştan hemen önce ne oldu?</Text>
          <Text style={st.cardSub}>{k.behaviorTitle}</Text>
          {T.line ? (T.early ? <TriggerEarly e={T.early} /> : <Text style={st.body}>{T.line}</Text>) : (
            <>
              <KitBars head={['Tetikleyici', 'Olayların payı', 'Olay']} refPct={null}
                rows={T.rows.map((r) => ({ key: r.label, label: r.label, pct: r.pct, cells: [pctS(r.pct), String(r.events)], dim: r.dim }))} />
              <Foot text={T.foot} />
              <EvalAdvice evaluation={T.evaluation} advice={T.advice} />
              <Details details={T.details} />
            </>
          )}
        </View>
      )}
      {C && (
        <View style={st.card}>
          <Text style={st.cardTitle}>Sonuç: davranıştan hemen sonra ne oldu?</Text>
          <Text style={st.cardSub}>{k.behaviorTitle}{C.phase ? ` · müdahale: ${C.phase}` : ''} · yalnız sen görürsün</Text>
          {C.line ? <Text style={st.body}>{C.line}</Text> : (
            <>
              <KitBars head={['Sonuç', 'Öncesi', 'Sonrası']} refPct={null}
                rows={C.rows.map((r) => ({ key: r.label, label: r.label, pct: r.a, pct2: r.b, cells: [pctS(r.a), pctS(r.b)], dim: r.dim }))} />
              <Text style={st.small}>Açık çubuk: müdahaleden önce ({C.na} olay); koyu çubuk: sonra ({C.nb} olay).</Text>
              <Foot text={C.foot} />
              <EvalAdvice evaluation={C.evaluation} advice={C.advice} />
              <Details details={C.details} />
            </>
          )}
        </View>
      )}
      {S && (
        <View style={st.card}>
          <Text style={st.cardTitle}>Hangi durumda hangi strateji?</Text>
          <Text style={st.cardSub}>{k.behaviorTitle}</Text>
          {S.line ? <Text style={st.body}>{S.line}</Text> : (
            <>
              <Text style={st.small}>{S.caption}</Text>
              <StateFolds groups={S.groups} general={S.general} focus={k.focus?.state ?? null} />
              {S.others.length > 0 && <Text style={st.small}>Öteki durumlar ({S.others.join(', ')}) hiçbir stratejide 5 olaya ulaşmadı; sayıları Ayrıntı tablosunda.</Text>}
              <Foot text={S.foot} />
              <EvalAdvice evaluation={S.evaluation} advice={S.advice} />
              <Details details={S.details} />
            </>
          )}
        </View>
      )}
    </View>
  );
}

// Durum başına strateji: her durum açılır kapanır satır; aynı anda biri açık (varsayılan: sıradaki odak)
function StateFolds({ groups, general, focus }: { groups: KitState[]; general: number | null; focus: string | null }) {
  const [open, setOpen] = useState<string | null>(focus && groups.some((g) => g.label === focus) ? focus : null);
  return (
    <View>
      {groups.map((g) => {
        const on = open === g.label;
        const best = g.rows.filter((r) => !r.rest && r.pct !== null).sort((a, b) => (b.pct as number) - (a.pct as number))[0];
        const sum = `${g.events} olay${best ? ` · en iyi: ${best.label} ${pctS(best.pct)}` : ''}`;
        return (
          <View key={g.label} style={st.stateRow}>
            <Pressable onPress={() => setOpen(on ? null : g.label)} accessibilityRole="button" aria-expanded={on}
              accessibilityLabel={`${g.label}, ${sum}`} style={st.stateHead}>
              <View style={{ flexShrink: 1, minWidth: 0, gap: 2 }}>
                <Text style={st.stateName}>{g.label}</Text>
                {g.label === focus && <Text style={st.stateFocus}>Sıradaki odak</Text>}
              </View>
              <Text style={st.stateSum}>{sum}</Text>
              <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
            </Pressable>
            {on && (
              <View style={{ paddingBottom: 10 }}>
                <KitBars head={['Strateji', 'Olumlu tepki payı', 'Olay']} refPct={general}
                  rows={[
                    { key: `g:${g.label}`, label: 'Bütün olaylar', pct: g.pct, cells: [pctS(g.pct), String(g.events)] as [string, string], bold: true },
                    ...g.rows.map((r) => ({ key: `${g.label}:${r.label}`, label: r.label, pct: r.pct, cells: [pctS(r.pct), String(r.events)] as [string, string], indent: true, dim: !!r.rest, tag: r.tag })),
                  ]} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.inset, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, maxWidth: '100%' },
  warn: { backgroundColor: colors.amberBg },
  badgeText: { fontSize: 12.5, fontWeight: '600', color: colors.text, flexShrink: 1 },
  summary: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, gap: 8, ...glass.card },
  summaryTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  summarySub: { fontSize: 12.5, fontWeight: '500', color: colors.muted },
  dgRow: { flexDirection: 'row', gap: 10, paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  dgLabel: { width: 76, fontSize: 12, fontWeight: '800', color: colors.muted, lineHeight: 20, letterSpacing: 0.2 },
  dgText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  dgName: { fontWeight: '600', color: colors.text },
  bulletRow: { flexDirection: 'row', gap: 8 },
  bullet: { fontSize: 14, color: colors.ink, lineHeight: 21 },
  summaryText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 21 },
  link: { color: colors.ink, fontWeight: '700', textDecorationLine: 'underline' },
  itemDot: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  planRow: { flexDirection: 'row', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  planNo: { width: 18, fontSize: 14, fontWeight: '800', color: colors.muted, lineHeight: 20, fontVariant: ['tabular-nums'] } as object,
  planTopic: { fontSize: 14, fontWeight: '700', color: colors.text, lineHeight: 20 },
  planWhen: { fontWeight: '700', color: colors.text },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  secNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  secNumText: { color: colors.onInk, fontSize: 13, fontWeight: '800' },
  secTitle: { fontSize: 17, fontWeight: '700', color: colors.text, flexShrink: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, gap: 12, ...glass.card },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  cardSub: { fontSize: 12.5, color: colors.muted },
  kind: { fontSize: 12.5, fontWeight: '700' },
  tag: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  tagText: { fontSize: 12, fontWeight: '700' },
  key: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  kicker: { fontSize: 12, fontWeight: '700', color: colors.text, letterSpacing: 0.3 },
  evalBox: { borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, gap: 3 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  muted: { fontSize: 13.5, color: colors.muted, lineHeight: 19 },
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 18 },
  stateRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  stateHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 6 },
  stateName: { fontSize: 14, fontWeight: '700', color: colors.text },
  stateFocus: { fontSize: 11.5, fontWeight: '700', color: colors.muted },
  stateSum: { flex: 1, flexShrink: 1, fontSize: 12.5, color: colors.muted, textAlign: 'right' },
  fold: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  foldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  foldTitle: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  detailTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, minHeight: 30 },
  trHead: { minHeight: 28 },
  th: { fontSize: 11.5, fontWeight: '700', color: colors.muted, textAlign: 'right' },
  td: { fontSize: 13, color: colors.text, paddingRight: 6 },
  num: { width: 52, textAlign: 'right', fontVariant: ['tabular-nums'], paddingRight: 6, paddingLeft: 8 } as object,
  countLine: { fontSize: 13.5, color: colors.muted, lineHeight: 19 },
  countStrong: { fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] } as object,
  stepsHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12, paddingRight: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginBottom: 4 },
  stepsTitle: { fontSize: 12.5, fontWeight: '700', color: colors.muted },
  stepRow: { paddingVertical: 5 },
  rgHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 4 },
  rgRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  rgName: { fontSize: 14.5, fontWeight: '700', color: colors.text, lineHeight: 19 },
  rgSpark: { width: 96, alignItems: 'center' },
  rgNum: { width: 88, textAlign: 'right', fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] } as object,
  rgStrong: { fontSize: 15, fontWeight: '700', color: colors.text },
  rgChev: { width: 16 },
  rgBody: { gap: 8, paddingBottom: 14 },
  stepTop: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 },
  stepNameCol: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  stepName: { flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: '600', color: colors.text, lineHeight: 18 },
  stepNameW: { flexShrink: 1, fontSize: 13.5, fontWeight: '600', color: colors.text, lineHeight: 18 },
  stepTag: { paddingHorizontal: 7, paddingVertical: 1, alignSelf: 'center' },
  stepTagText: { fontSize: 10.5, fontWeight: '700' },
  stepCount: { minWidth: 52, textAlign: 'right', fontSize: 13.5, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] } as object,
  stepAb: { fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'], marginTop: 2 } as object,
  stepLegend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4, marginTop: 8 },
  g1Mark: { height: 13, justifyContent: 'flex-end' },
  seg: { flex: 1, maxWidth: 44, height: 10, borderRadius: 4, ...glass.control, backgroundColor: colors.inset },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  legendText: { fontSize: 12.5, color: colors.text, flexShrink: 1 },
  dbHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleText: { fontSize: 11, color: colors.muted, fontVariant: ['tabular-nums'] } as object,
  dbRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  dbName: { fontSize: 13.5, color: colors.text, fontWeight: '600' },
  track: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: colors.line, borderRadius: 1 },
  dbLine: { position: 'absolute', height: 3, backgroundColor: colors.faint, borderRadius: 2 },
  dot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: colors.ink },
  dotHollow: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.ink },
  heatRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  heatDay: { width: 34 },
  heatCellHead: { flex: 1, textAlign: 'center' },
  heatCell: { flex: 1, height: 30, borderRadius: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.card },
  heatFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.ink },
  heatKey: { width: 12, height: 12, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  heatText: { fontSize: 12.5, color: colors.text, fontVariant: ['tabular-nums'] } as object,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: radius.pill, ...glass.control, backgroundColor: colors.inset, paddingHorizontal: 12, paddingVertical: 7, maxWidth: '100%' },
  chipOn: { ...glass.ink, backgroundColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  barHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  barRow: { gap: 4, paddingVertical: 4 },
  barTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barTag: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  colPct: { width: 88 },
  colN: { width: 44 },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: colors.inset, overflow: 'visible' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: colors.ink },
  barSoft: { backgroundColor: colors.faint },
  kitGroup: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: 4, paddingTop: 8 },
  ref: { position: 'absolute', top: -3, width: 0, height: 14, borderLeftWidth: 1.5, borderLeftColor: colors.ink, borderStyle: 'dashed' },
});
