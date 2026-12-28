// Sayısal hedefler (ortak sozlesme/rapor.md §15): raporun sonundaki tablo ve hedef cümlesi. Saf; testi tests/reportTargets.test.mjs.
// İkinci bir hesap yok: başlangıç ve son dönem raporun karşılaştırdığı değerler, yön raporun kararıdır. Yalnız uzman görünümünde.
import { atLeast, median, type BehaviorCard, type TTarget, type TrendReport } from './trendCore.ts';
import { cap, half, longDate, roundHalfUp, routineNom } from './trendText.ts';

export type TargetTopic = { kind: 'behavior' | 'routine' | 'task'; id: string; title: string; measure: TTarget['measure']; bound: TTarget['bound'] };
export type TargetStatus = 'reached' | 'level' | 'closer' | 'away' | 'same' | 'few' | 'stale';
export type TargetRow = {
  topic: TargetTopic; target: TTarget; start: string; now: string; goal: string;
  review: string; overdue: boolean; run: number; status: TargetStatus; text: string; good: boolean | null;
};
export const TARGET_COLUMNS = ['Konu', 'Başlangıç', 'Son dönem', 'Hedef ve ölçüt', 'Bakılacak gün', 'Durum'];
// Kısa açıklama: ekranda (i) içinde, baskıda tablonun altında
export const TARGET_NOTE = 'Başlangıç ve son dönem aile kayıtlarından hesaplanır. Kaydı eksik haftalar hedefe sayılmaz.';

const num = (v: number) => String(v).replace('.', ',');
export const measureUnit = (m: TTarget['measure']) => (m === 'duration' ? 'dakika' : m === 'rate' ? 'yüzde' : 'olay');
const goalValue = (t: Pick<TTarget, 'measure' | 'bound' | 'value'>) =>
  `${t.bound === 'max' ? 'en çok' : 'en az'} ${t.measure === 'rate' ? `%${num(t.value)}` : `${num(t.value)} ${measureUnit(t.measure)}`}`;
// "En çok 3 olay, art arda 3 hafta"
export const targetText = (t: Pick<TTarget, 'measure' | 'bound' | 'value' | 'streak_weeks'>) =>
  cap(`${goalValue(t)}, ${t.streak_weeks === 1 ? '1 hafta' : `art arda ${t.streak_weeks} hafta`}`);

// Tek adım: haftada bir kez bile planlanan her tekrarlı adım (tek seferlik adımın haftalık oranı olmaz)
export const taskTopic = (id: string, title: string): TargetTopic => ({ kind: 'task', id, title: `${title} (adım)`, measure: 'rate', bound: 'min' });
// Hedef yazılabilen konular: rapordaki hedef davranışlar, rutinler ("Rutin dışı adımlar" paket değildir) ve adımlar
export function targetTopics(t: TrendReport): TargetTopic[] {
  // Ebeveyn kaydı kapalı davranış izlenemez: yalnız önceden yazılmış hedefi görünür. Dönemde kaydı olmayan davranış da listededir (quiet).
  const all = [...t.behaviors.map((c) => ({ id: c.id, title: c.title, measure: c.main, bound: c.downGood ? 'max' as const : 'min' as const, logging: c.logging })), ...t.quiet];
  return [
    ...all.filter((c) => c.logging || (t.targets ?? []).some((x) => x.behavior_id === c.id)).map(({ logging: _, ...c }) => ({ kind: 'behavior' as const, ...c })),
    ...(t.routines?.compare ?? []).filter((c) => c.id !== '__none')
      .map((c) => ({ kind: 'routine' as const, id: c.id, title: cap(routineNom(c.title)), measure: 'rate' as const, bound: 'min' as const })),
    ...(t.routines?.steps ?? []).filter((s) => s.weekAP.filter((w) => w.p > 0).length > 1 || (t.targets ?? []).some((x) => x.task_id === s.id)).map((s) => taskTopic(s.id, s.title)),
  ];
}
export const targetOf = (t: TrendReport, topic: TargetTopic): TTarget | null =>
  (t.targets ?? []).find((x) => (topic.kind === 'behavior' ? x.behavior_id : topic.kind === 'routine' ? x.routine_id : x.task_id) === topic.id) ?? null;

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

// Konunun raporda duran sayıları: haftalık değerler (eksik kayıtlı hafta null), karşılaştırılan iki dönem ve yön
function numbers(t: TrendReport, topic: TargetTopic): { values: (number | null)[]; pair: [number, number] | null; good: boolean | null } {
  const none = { values: [], pair: null, good: null };
  if (topic.kind === 'behavior') {
    const c: BehaviorCard | undefined = t.behaviors.find((x) => x.id === topic.id);
    if (!c) return none;
    return { values: c.values.map((v, k) => (c.hollow[k] ? null : v)),
      pair: c.compared && c.compared.a.length && c.compared.b.length && c.result !== 'few' ? [median(c.compared.a), median(c.compared.b)] : null,
      good: c.result === 'good' ? true : c.result === 'bad' ? false : null };
  }
  if (topic.kind === 'task') {
    const s = t.routines?.steps.find((x) => x.id === topic.id);
    if (!s) return none;
    return { values: s.weekRates, pair: s.first !== null && s.last !== null ? [s.first, s.last] : null,
      good: s.first === null || s.last === null || !atLeast(Math.abs(s.last - s.first), 10) ? null : s.last > s.first };   // 10 puan: raporun adım eşiği
  }
  const r = t.routines?.compare.find((x) => x.id === topic.id);
  const line = [...(t.routines?.lines ?? []), ...(t.routines?.hidden ?? [])].find((x) => x.id === topic.id);
  return { values: line?.rates ?? [], pair: r && r.a !== null && r.b !== null ? [r.a, r.b] : null, good: r?.tag.good ?? null };
}
const show = (topic: TargetTopic, v: number) => (topic.measure === 'rate' ? `%${roundHalfUp(v)}` : `${half(v)} ${topic.measure === 'duration' ? 'dk' : 'olay'}`);

// Başlangıç hazır mı (rapor.md §15): kaydı tam en az 3 hafta. Karşılaştırma varsa rapordaki iki değer, yoksa o haftaların ortancası.
// Üç hafta Moyo'nun kuralıdır. Hedef değeri önerilmez, yalnız kayıttaki sayı gösterilir.
export const BASE_WEEKS = 3;
export function baseline(t: TrendReport, topic: TargetTopic): { ready: boolean; weeks: number; text: string } {
  const { values, pair } = numbers(t, topic);
  if (t.mode !== 'weeks') return { ready: false, weeks: 0, text: 'Başlangıç haftalık görünümde hesaplanır' };
  const known = values.filter((v): v is number => v !== null);
  const weeks = known.length;
  if (pair) return { ready: true, weeks, text: `Başlangıç ${show(topic, pair[0])}, son dönem ${show(topic, pair[1])}` };
  if (weeks >= BASE_WEEKS) return { ready: true, weeks, text: `${weeks} haftanın ortancası ${show(topic, median(known))}` };
  return { ready: false, weeks, text: `Başlangıç için ${BASE_WEEKS - weeks} haftalık kayıt daha gerekir` };
}

export function targetRow(t: TrendReport, topic: TargetTopic, g: TTarget): TargetRow {
  const { values, pair, good } = numbers(t, topic);
  const stale = g.measure !== topic.measure || g.bound !== topic.bound;
  const weekly = t.mode === 'weeks' ? pair : null;
  const fmt = (v: number) => show(topic, v);
  // Şu anki dizi: son haftadan geriye. Kayıtsız (null) ve eksik kayıtlı hafta diziyi keser
  let run = 0;
  if (!stale) for (let k = values.length - 1; k >= 0; k--) {
    const v = values[k];
    if (v === null || !hits(g, v)) break;
    run++;
  }
  // Haftada bir planlanan adım rapordaki karşılaştırmanın 10 planlı gününe ulaşmaz; ölçütü (art arda hafta) yine de sayılabilir
  const met = run >= g.streak_weeks;
  const status: TargetStatus = stale ? 'stale' : !weekly && topic.kind === 'task' && t.mode === 'weeks' && met ? 'reached' : !weekly ? 'few' : met ? 'reached' : hits(g, weekly[1]) ? 'level'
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
