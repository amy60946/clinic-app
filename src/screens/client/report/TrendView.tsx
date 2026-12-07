import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hScrollGuard } from '../../../lib/tabSwipe';
import { colors, radius } from '../../../theme';
import type { TrendReport, BehaviorCard, Tag, Detail, StrategyRow, KitSection, KitState, DigestRow } from '../../../lib/trendCore';
import { behaviorChart, routineChart, routineDash, KIND, HEAT, TAG_BG, TAG_FG, INK, NEUTRAL } from '../../../lib/trendCharts';
import { PARTS, DAY_SHORT } from '../../../lib/trendText';
import ChartView from './ChartView';
import SampleFold from '../../../components/SampleFold';
import { addDays } from '../../../lib/metrics';
import { sampleTrend, sampleBehavior, routineChartable } from '../../../lib/trendSampleReport';

// Rapor 1 · Davranış trendi, ekran (ortak sozlesme/rapor.md §3). Uzman (u) ve aile (a) görünümü aynı modelden;
// aile görünümünde sayı yorumu, öneri, Ayrıntı, ısı haritası ve "genelin üzerinde/altında" etiketleri yok (§6.1).
export type View_ = 'u' | 'a';

// "3–5" gibi aralıklar satır sonunda bölünmesin (yalnız ekranda; modeldeki metin aynı kalır)
const nb = (x: string) => x.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');

export const SECTION_TITLES = ['Hedef davranışlar', 'Rutin adımları', 'Zaman dağılımı', 'Strateji ve tepki'];

export default function TrendView({ t, view, onJump, onSection, strategyPick }: {
  t: TrendReport; view: View_;
  onJump?: (section: number) => void;                       // "Özet ve öneriler"deki adlar kendi bölümüne bağlantı
  onSection?: (section: number, node: View | null) => void; // bölümün görünümü (iOS'ta kaydırma için; web'de nativeID yeter)
  strategyPick?: (behaviorId: string) => void;              // bölüm 4: uzman başka hedef davranışı seçer
}) {
  const u = view === 'u';
  return (
    <View style={{ gap: 18 }}>
      {u && (
        <View style={st.badges}>
          {t.adequacy.badges.map((b) => <View key={b} style={st.badge}><Text style={st.badgeText}>{b}</Text></View>)}
          {t.adequacy.warnings.map((b) => (
            <View key={b} style={[st.badge, st.warn]}><Ionicons name="alert-circle-outline" size={13} color="#7A5600" /><Text style={[st.badgeText, { color: '#7A5600' }]}>{b}</Text></View>
          ))}
        </View>
      )}

      {u ? (
        <View style={[st.summary, { gap: 0, paddingBottom: 0, overflow: 'hidden' }]}>
          <Text style={[st.summaryTitle, { paddingBottom: 8 }]}>{DIGEST_TITLE}<Text style={st.summarySub}>{`  ·  son ${t.n} hafta`}</Text></Text>
          <DigestRows rows={t.digest} onJump={onJump} bleed={16} />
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
        {!t.routines ? (
          <>
            <Text style={st.body}>Rutin yok.</Text>
            {u && <RoutineSample t={t} />}
          </>
        ) : (
          <View style={st.card}>
            <View style={st.legend}>
              {t.routines.lines.map((l) => (
                <View key={l.id} style={st.legendItem}>
                  <DashSample dash={routineDash(l.style)} />
                  <Text style={st.legendText} numberOfLines={1}>{l.title}</Text>
                </View>
              ))}
            </View>
            <ChartView make={(w) => routineChart(t.routines!.lines, t.weeks, w)} />
            {u && !routineChartable(t.routines) && <RoutineSample t={t} />}
            {u ? <EvalAdvice evaluation={t.routines.evaluation} advice={t.routines.advice} />
              : t.routines.family.length > 0 && <Family lines={t.routines.family} />}
            <Dumbbells steps={t.routines.steps} view={view} />
            {u && <EvalAdvice evaluation={t.routines.stepEvaluation} advice={t.routines.stepAdvice} />}
            {u && <Details details={t.routines.details} />}
          </View>
        )}
      </Section>

      {/* 3 Zaman dağılımı (aileye tek cümle) */}
      {!t.noBehaviors && t.time && (
        <Section n={3} onSection={onSection}>
          <View style={st.card}>
            {!t.time.enough ? (u ? <TimeSample t={t} note={t.time.line} /> : <Text style={st.body}>{t.time.line}</Text>) : u ? (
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
      {!t.noBehaviors && t.strategy && (
        <Section n={4} onSection={onSection}>
          <View style={st.card}>
            {u && t.strategy.choices.length > 1 && strategyPick && (
              <View style={st.chips}>
                {t.strategy.choices.map((c) => (
                  <Pressable key={c.id} onPress={() => strategyPick(c.id)} accessibilityRole="button" accessibilityState={{ selected: c.id === t.strategy!.behaviorId }}
                    style={[st.chip, c.id === t.strategy!.behaviorId && st.chipOn]}>
                    <Text style={[st.chipText, c.id === t.strategy!.behaviorId && { color: '#fff' }]} numberOfLines={1}>{c.title}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {t.strategy.line ? (u ? <StrategySample t={t} note={t.strategy.line} /> : <Text style={st.body}>{t.strategy.line}</Text>) : (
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
      {u && !t.noBehaviors && t.strategy?.kit && <KitView k={t.strategy.kit} />}

      <Text style={st.footer}>{u ? t.footer.u : t.footer.a}</Text>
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
            last && { backgroundColor: '#EEF1FA', borderTopWidth: 0, marginHorizontal: -bleed, paddingHorizontal: bleed, marginTop: 4, paddingVertical: 10 }]}>
            <Text style={[st.dgLabel, last && { color: colors.navy }]}>{r.label}</Text>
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
  return <View style={[st.tag, { backgroundColor: TAG_BG[k] }]}><Text style={[st.tagText, { color: TAG_FG[k] }]}>{tag.text}</Text></View>;
}

function Kinds({ kinds }: { kinds: BehaviorCard['kinds'] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
      {kinds.map((k) => <Text key={k} style={[st.kind, { color: KIND[k].color }]}>{KIND[k].mark} <Text style={{ color: NEUTRAL }}>{KIND[k].name}</Text></Text>)}
    </View>
  );
}

// head={false}: konu penceresinde ad ve etiket pencere başlığında ve değer şeridinde yazılı, burada yinelenmez
export function BehaviorView({ c, t, view, head = true }: { c: BehaviorCard; t: TrendReport; view: View_; head?: boolean }) {
  const u = view === 'u';
  const chart = c.values.filter((v) => v !== null).length >= 2;   // tek noktalık grafik çizilmez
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
          {head && u && <Text style={st.cardSub}>Hedef davranış (uzmanın tanımı)</Text>}
          {chart && <Kinds kinds={c.kinds} />}
        </View>
      )}
      {chart && <><ChartView make={(w) => behaviorChart(c, t.weeks, view, w)} /><ChartKey c={c} u={u} /></>}
      {u ? <EvalAdvice evaluation={chart ? c.evaluation : [`${c.evaluation[0]?.startsWith('Kayıt') ? c.evaluation[0].replace('karşılaştırma için', 'grafik için en az 2, karşılaştırma için') : c.evaluation[0] ?? ''}`]} advice={c.advice} />
        : <Family lines={[c.family]} />}
      {u && !chart && <BehaviorSample t={t} />}
      {u && <Details details={c.details} />}
    </View>
  );
}

// "Örnek gösterim" (kullanıcı isteği 7 Aralık 2026, madde 15): kayıt azken açılan örnek; yalnız uzman görünümünde ve ekranda
// (baskı ve aileye giden içerik değişmez). Örnek aile verisinden (trendSampleReport.ts); örnekte o parça yoksa hiç görünmez.
const sampleOf = (t: TrendReport) => sampleTrend(addDays(t.end, 1));

function BehaviorSample({ t }: { t: TrendReport }) {
  const s = sampleOf(t);
  const c = sampleBehavior(s);
  if (!c) return null;
  return (
    <SampleFold where="behavior_chart" note="Grafik için en az 2 haftalık kayıt gerekir.">
      <Text style={st.cardSub} numberOfLines={1}>{c.title}</Text>
      <Kinds kinds={c.kinds} />
      <ChartView make={(w) => behaviorChart(c, s.weeks, 'u', w)} />
      <ChartKey c={c} u />
    </SampleFold>
  );
}

function RoutineSample({ t }: { t: TrendReport }) {
  const s = sampleOf(t);
  const r = s.routines;
  if (!r || !routineChartable(r)) return null;
  return (
    <SampleFold where="routine_chart" note="Çizgi için en az 2 haftalık rutin kaydı gerekir.">
      <View style={st.legend}>
        {r.lines.map((l) => (
          <View key={l.id} style={st.legendItem}>
            <DashSample dash={routineDash(l.style)} />
            <Text style={st.legendText} numberOfLines={1}>{l.title}</Text>
          </View>
        ))}
      </View>
      <ChartView make={(w) => routineChart(r.lines, s.weeks, w)} />
      <Dumbbells steps={r.steps} view="u" />
    </SampleFold>
  );
}

// Zaman ve strateji: gerçek bölümün tek cümlesi örneğin notu olur (iki kez yazılmaz); örnekte parça yoksa cümle düz kalır
function TimeSample({ t, note }: { t: TrendReport; note?: string | null }) {
  const x = sampleOf(t).time;
  if (!x?.enough) return note ? <Text style={st.body}>{note}</Text> : null;
  return (
    <SampleFold bare where="time_heat" note={note ?? undefined}>
      <Heat grid={x.grid} level={x.level} hot={x.hot} />
    </SampleFold>
  );
}

function StrategySample({ t, note }: { t: TrendReport; note: string }) {
  const x = sampleOf(t).strategy;
  if (!x || x.line || !x.rows.length) return <Text style={st.body}>{note}</Text>;
  return (
    <SampleFold bare where="strategy_bars" note={note}>
      <Text style={st.cardSub} numberOfLines={1}>{x.behaviorTitle}</Text>
      <Bars rows={x.rows} general={x.general} view="u" />
    </SampleFold>
  );
}

function ChartKey({ c, u }: { c: BehaviorCard; u: boolean }) {
  const items = [
    c.periods.length ? (u ? 'kesikli gri: müdahale işaretleri arasındaki dönemlerin ortancası' : 'kesikli gri: dönemlerin tipik değeri')
      : c.medians ? (u ? 'kesikli gri: ilk ve son yarının ortancası' : 'kesikli gri: ilk ve son haftaların tipik değeri') : null,
    c.phases.length ? `kesikli dikey: müdahale başlangıcı (üstünde ${u ? 'verdiğin' : 'uzmanınızın verdiği'} ad)` : null,
    c.sessions.some(Boolean) ? '▲ yapılan seans' : null,
    c.hollow.some((h, k) => h && c.values[k] !== null) ? 'içi boş: eksik kayıt haftası' : null,
    u && c.band ? 'gri bant: ilk 4 haftanın aralığı' : null,
  ].filter(Boolean);
  return items.length ? <Text style={st.key}>{items.join(' · ')}</Text> : null;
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

export function EvalAdvice({ evaluation, advice }: { evaluation: string[]; advice: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {evaluation.length > 0 && (
        <View style={{ gap: 3 }}>
          <Text style={st.kicker}>{evaluation.length > 1 ? 'Bulgular' : 'Bulgu'}</Text>
          <Items items={evaluation} />
        </View>
      )}
      {advice.length > 0 && (
        <View style={{ gap: 3 }}>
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
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={st.foldHead}>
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
    : Math.min(170, Math.max(48, longestWord(c) * 6.8 + 16, ...rows.map((r) => (r[i] ?? '').length * 7.4 + 16)))));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ flexGrow: 1 }} {...hScrollGuard}>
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
  );
}
const longestWord = (t: string) => Math.max(0, ...t.split(/[\s/]+/).map((w) => w.length));

function DashSample({ dash }: { dash?: string }) {
  const segs = dash ? dash.split(' ').map(Number) : [24];
  const out: React.ReactNode[] = [];
  let x = 0, on = true, i = 0;
  while (x < 24 && out.length < 12) { const len = Math.min(segs[i % segs.length], 24 - x); if (on) out.push(<View key={x} style={{ position: 'absolute', left: x, width: Math.max(1.5, len), height: 2.5, top: 0, backgroundColor: NEUTRAL, borderRadius: 1 }} />); x += len; on = !on; i++; }
  return <View style={{ width: 24, height: 2.5 }}>{out}</View>;
}

// Adım dambılı: ○ ilk 4 hafta → ● son 4 hafta, %0–100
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
function Heat({ grid, level, hot }: { grid: number[][]; level: number[][]; hot: boolean[][] }) {
  const legend = [['< 0,5×', HEAT[0]], ['< 1×', HEAT[1]], ['< 1,5×', HEAT[2]], ['≥ 1,5× ortalama', HEAT[3]], ['öne çıkan: 2× ve en az 5 olay', INK]] as const;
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
            <View key={p} style={[st.heatCell, { backgroundColor: hot[d][p] ? INK : HEAT[level[d][p]] }]}>
              <Text style={[st.heatText, hot[d][p] && { color: '#fff', fontWeight: '800' }]}>{v || ''}</Text>
            </View>
          ))}
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
        {legend.map(([l, c]) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c }} />
            <Text style={st.key}>{l}</Text>
          </View>
        ))}
      </View>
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
              <Text style={st.body} numberOfLines={2}>{r.label}</Text>
              {view === 'u' && r.tag && <View style={[st.tag, { backgroundColor: r.tag === 'above' ? TAG_BG.good : TAG_BG.bad }]}><Text style={[st.tagText, { color: r.tag === 'above' ? TAG_FG.good : TAG_FG.bad }]}>{r.tag === 'above' ? 'genelin üzerinde' : 'genelin altında'}</Text></View>}
            </View>
            <Text style={[st.td, st.colPct, st.num]}>{r.pct === null ? '—' : `%${Math.round(r.pct)}`}</Text>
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
          Olumlu tepki payı: çocuğun tepkisinin 4 (iyi) ya da 5 (çok iyi) işaretlendiği olayların, o satırdaki tepkisi işaretli olaylara oranı. Olay: stratejinin uygulandığı olay sayısı.{general !== null ? ` Kesikli çizgi: bütün olaylarda olumlu tepki payı (%${Math.round(general)}).` : ''} —: 5 olaydan az, oran yazılmaz.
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
              {r.tag && <View style={[st.tag, { backgroundColor: r.tag === 'above' ? TAG_BG.good : TAG_BG.bad }]}><Text style={[st.tagText, { color: r.tag === 'above' ? TAG_FG.good : TAG_FG.bad }]}>{r.tag === 'above' ? 'genelin üzerinde' : 'genelin altında'}</Text></View>}
            </View>
            <Text style={[st.td, st.colPct, st.num]}>{r.cells[0]}</Text>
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
function KitView({ k }: { k: KitSection }) {
  const T = k.triggers, C = k.consequence, S = k.states;
  return (
    <View style={{ gap: 10 }}>
      <View style={st.secHead}>
        <View style={[st.secNum, { width: 34 }]}><Text style={st.secNumText}>4b</Text></View>
        <Text style={[st.secTitle, { flex: 1 }]} accessibilityRole="header">Veri kiti: hangi tetikleyici, hangi strateji?</Text>
      </View>
      {T && (
        <View style={st.card}>
          <Text style={st.cardTitle}>Tetikleyici: davranıştan hemen önce ne oldu?</Text>
          <Text style={st.cardSub}>{k.behaviorTitle}</Text>
          {T.line ? <Text style={st.body}>{T.line}</Text> : (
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
            <Pressable onPress={() => setOpen(on ? null : g.label)} accessibilityRole="button" accessibilityState={{ expanded: on }}
              accessibilityLabel={`${g.label}, ${sum}`} style={st.stateHead}>
              <View style={{ flexShrink: 1, minWidth: 0, gap: 2 }}>
                <Text style={st.stateName}>{g.label}</Text>
                {g.label === focus && <Text style={st.stateFocus}>Sıradaki odak</Text>}
              </View>
              <Text style={st.stateSum} numberOfLines={2}>{sum}</Text>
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
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EEF1FA', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, maxWidth: '100%' },
  warn: { backgroundColor: '#FFF3D6' },
  badgeText: { fontSize: 12.5, fontWeight: '600', color: colors.navy, flexShrink: 1 },
  summary: { backgroundColor: '#fff', borderRadius: radius.md, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.line },
  summaryTitle: { fontSize: 15, fontWeight: '800', color: colors.navy },
  summarySub: { fontSize: 12.5, fontWeight: '500', color: colors.muted },
  dgRow: { flexDirection: 'row', gap: 10, paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  dgLabel: { width: 76, fontSize: 12, fontWeight: '800', color: colors.muted, lineHeight: 20, letterSpacing: 0.2 },
  dgText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  dgName: { fontWeight: '600', color: colors.navy },
  bulletRow: { flexDirection: 'row', gap: 8 },
  bullet: { fontSize: 14, color: colors.navy, lineHeight: 21 },
  summaryText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 21 },
  link: { color: colors.navy, fontWeight: '700', textDecorationLine: 'underline' },
  itemDot: { fontSize: 14, color: colors.navy, lineHeight: 20 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  secNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  secNumText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  secTitle: { fontSize: 17, fontWeight: '800', color: colors.navy, flexShrink: 1 },
  card: { backgroundColor: '#fff', borderRadius: radius.md, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.line },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.navy },
  cardSub: { fontSize: 12.5, color: colors.muted },
  kind: { fontSize: 12.5, fontWeight: '700' },
  tag: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  tagText: { fontSize: 12, fontWeight: '700' },
  key: { fontSize: 11.5, color: colors.muted, lineHeight: 16 },
  kicker: { fontSize: 12, fontWeight: '800', color: colors.navy, letterSpacing: 0.3 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  muted: { fontSize: 13.5, color: colors.muted, lineHeight: 19 },
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 18 },
  footer: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  stateRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  stateHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 6 },
  stateName: { fontSize: 14, fontWeight: '700', color: colors.navy },
  stateFocus: { fontSize: 11.5, fontWeight: '700', color: colors.muted },
  stateSum: { flex: 1, flexShrink: 1, fontSize: 12.5, color: colors.muted, textAlign: 'right' },
  fold: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  foldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  foldTitle: { fontSize: 13.5, fontWeight: '700', color: colors.navy },
  detailTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, minHeight: 30 },
  trHead: { minHeight: 28 },
  th: { fontSize: 11.5, fontWeight: '700', color: colors.muted, textAlign: 'right' },
  td: { fontSize: 13, color: colors.text, paddingRight: 6 },
  num: { width: 52, textAlign: 'right', fontVariant: ['tabular-nums'], paddingRight: 6, paddingLeft: 8 } as object,
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  legendText: { fontSize: 12.5, color: colors.text, flexShrink: 1 },
  dbHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleText: { fontSize: 11, color: colors.muted, fontVariant: ['tabular-nums'] } as object,
  dbRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  dbName: { fontSize: 13.5, color: colors.text, fontWeight: '600' },
  track: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: colors.line, borderRadius: 1 },
  dbLine: { position: 'absolute', height: 3, backgroundColor: '#C9C7DA', borderRadius: 2 },
  dot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: NEUTRAL },
  dotHollow: { backgroundColor: '#fff', borderWidth: 2, borderColor: NEUTRAL },
  heatRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  heatDay: { width: 34 },
  heatCellHead: { flex: 1, textAlign: 'center' },
  heatCell: { flex: 1, height: 30, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  heatText: { fontSize: 12.5, color: INK, fontVariant: ['tabular-nums'] } as object,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 7, maxWidth: '100%' },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.navy },
  barHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  barRow: { gap: 4, paddingVertical: 4 },
  barTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barTag: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  colPct: { width: 88 },
  colN: { width: 44 },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: '#F1F1F6', overflow: 'visible' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: NEUTRAL },
  barSoft: { backgroundColor: '#C9C7DA' },
  kitGroup: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: 4, paddingTop: 8 },
  ref: { position: 'absolute', top: -3, width: 0, height: 14, borderLeftWidth: 1.5, borderLeftColor: INK, borderStyle: 'dashed' },
});
