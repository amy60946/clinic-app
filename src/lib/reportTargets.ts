// Sayısal hedefler (ortak sozlesme/rapor.md §15): raporun sonundaki tablo ve hedef cümlesi. Saf; testi tests/reportTargets.test.mjs.
// İkinci bir hesap yok: başlangıç ve son dönem raporun karşılaştırdığı değerler, yön raporun kararıdır. Yalnız uzman görünümünde.
import { median, type BehaviorCard, type TTarget, type TrendReport } from './trendCore.ts';
import { cap, half, longDate, roundHalfUp, routineNom } from './trendText.ts';

export type TargetTopic = { kind: 'behavior' | 'routine'; id: string; title: string; measure: TTarget['measure']; bound: TTarget['bound'] };
export type TargetStatus = 'reached' | 'level' | 'closer' | 'away' | 'same' | 'few' | 'stale';
export type TargetRow = {
  topic: TargetTopic; target: TTarget; start: string; now: string; goal: string;
  review: string; overdue: boolean; run: number; status: TargetStatus; text: string; good: boolean | null;
};
export const TARGET_COLUMNS = ['Konu', 'Başlangıç', 'Son dönem', 'Hedef ve ölçüt', 'Bakılacak gün', 'Durum'];
export const TARGET_NOTE = 'Hedefleri uzman belirler. Başlangıç ve son dönem, raporda karşılaştırılan iki dönemin değeridir. Kayıtsız ve eksik kayıtlı haftalar hedefe ulaşmış sayılmaz.';

const num = (v: number) => String(v).replace('.', ',');
export const measureUnit = (m: TTarget['measure']) => (m === 'duration' ? 'dakika' : m === 'rate' ? 'yüzde' : 'olay');
const goalValue = (t: Pick<TTarget, 'measure' | 'bound' | 'value'>) =>
  `${t.bound === 'max' ? 'en çok' : 'en az'} ${t.measure === 'rate' ? `%${num(t.value)}` : `${num(t.value)} ${measureUnit(t.measure)}`}`;
// "En çok 3 olay, art arda 3 hafta"
export const targetText = (t: Pick<TTarget, 'measure' | 'bound' | 'value' | 'streak_weeks'>) =>
  cap(`${goalValue(t)}, ${t.streak_weeks === 1 ? '1 hafta' : `art arda ${t.streak_weeks} hafta`}`);

// Hedef yazılabilen konular: rapordaki hedef davranışlar ve rutinler ("Rutin dışı adımlar" paket değildir)
export function targetTopics(t: TrendReport): TargetTopic[] {
  return [
    ...t.behaviors.map((c) => ({ kind: 'behavior' as const, id: c.id, title: c.title, measure: c.main, bound: c.downGood ? 'max' as const : 'min' as const })),
    ...(t.routines?.compare ?? []).filter((c) => c.id !== '__none')
      .map((c) => ({ kind: 'routine' as const, id: c.id, title: cap(routineNom(c.title)), measure: 'rate' as const, bound: 'min' as const })),
  ];
}
export const targetOf = (t: TrendReport, topic: TargetTopic): TTarget | null =>
  (t.targets ?? []).find((x) => (topic.kind === 'behavior' ? x.behavior_id : x.routine_id) === topic.id) ?? null;

// Raporda yazan (yuvarlanmış) değerle karşılaştırılır: "%80" görünen hafta %80 hedefine uyar
const shown = (m: TTarget['measure'], v: number) => (m === 'rate' ? roundHalfUp(v) : Math.round(v * 2) / 2);
const hits = (g: TTarget, v: number) => (g.bound === 'max' ? shown(g.measure, v) <= g.value : shown(g.measure, v) >= g.value);

const TEXT: Record<TargetStatus, { text: string; good: boolean | null }> = {
  reached: { text: 'Ulaşıldı', good: true },
  level: { text: 'Hedef düzeyinde, süre dolmadı', good: true },
  closer: { text: 'Yaklaşıyor', good: true },
  away: { text: 'Uzaklaşıyor', good: false },
  same: { text: 'Değişmedi', good: null },
  few: { text: 'Az veri', good: null },
  stale: { text: 'Hedefi yenileyin', good: null },
};

export function targetRow(t: TrendReport, topic: TargetTopic, g: TTarget): TargetRow {
  const c: BehaviorCard | undefined = topic.kind === 'behavior' ? t.behaviors.find((x) => x.id === topic.id) : undefined;
  const r = topic.kind === 'routine' ? t.routines?.compare.find((x) => x.id === topic.id) : undefined;
  const line = topic.kind === 'routine' ? [...(t.routines?.lines ?? []), ...(t.routines?.hidden ?? [])].find((x) => x.id === topic.id) : undefined;
  const stale = g.measure !== topic.measure || g.bound !== topic.bound;
  const pair = c?.compared && c.compared.a.length && c.compared.b.length && c.result !== 'few' ? [median(c.compared.a), median(c.compared.b)]
    : r && r.a !== null && r.b !== null ? [r.a, r.b] : null;
  const weekly = t.mode === 'weeks' ? pair : null;
  const fmt = (v: number) => (topic.measure === 'rate' ? `%${roundHalfUp(v)}` : `${half(v)} ${topic.measure === 'duration' ? 'dk' : 'olay'}`);
  // Şu anki dizi: son haftadan geriye. Kayıtsız (null) ve eksik kayıtlı hafta diziyi keser
  const values = c?.values ?? line?.rates ?? [];
  let run = 0;
  if (!stale) for (let k = values.length - 1; k >= 0; k--) {
    const v = values[k];
    if (v === null || c?.hollow[k] || !hits(g, v)) break;
    run++;
  }
  const good = c ? (c.result === 'good' ? true : c.result === 'bad' ? false : null) : r?.tag.good ?? null;
  const status: TargetStatus = stale ? 'stale' : !weekly ? 'few' : run >= g.streak_weeks ? 'reached' : hits(g, weekly[1]) ? 'level'
    : good === true ? 'closer' : good === false ? 'away' : 'same';
  return {
    topic, target: g, start: weekly ? fmt(weekly[0]) : 'Az veri', now: weekly ? fmt(weekly[1]) : 'Az veri', goal: targetText(g),
    review: longDate(g.review_on), overdue: g.review_on < t.today && status !== 'reached', run: Math.min(run, g.streak_weeks), status, ...TEXT[status],
  };
}

export function targetRows(t: TrendReport): TargetRow[] {
  return targetTopics(t).flatMap((x) => { const g = targetOf(t, x); return g ? [targetRow(t, x, g)] : []; });
}
// Durum hücresi: dizi yalnız başladıysa ve bitmediyse yazılır ("Yaklaşıyor · 1 / 3 hafta")
export const statusText = (r: TargetRow) => (r.status !== 'reached' && r.status !== 'few' && r.status !== 'stale' && r.run > 0 ? `${r.text} · ${r.run} / ${r.target.streak_weeks} hafta` : r.text);
export const reviewText = (r: TargetRow) => (r.overdue ? `${r.review} · günü geçti` : r.review);

// Formdaki değer: "3", "2,5"; geçersizse null
export function parseTarget(text: string, measure: TTarget['measure']): number | null {
  const s = text.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d)?$/.test(s)) return null;
  const v = Number(s);
  return v <= (measure === 'rate' ? 100 : 999) ? v : null;
}
