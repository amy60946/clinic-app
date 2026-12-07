// Konu kartı (kullanıcı kararı 7 Aralık 2026; 6. tur "C: izleme listesi + isteyene iğne", ortak sozlesme/rapor.md §3.1a):
// her hedef davranış ve her rutin bir "konu"dur ve uygulamanın her yerinde aynı kapalı kartla görünür (Ev Rutinleri'ndeki
// kapalı rutin kartının biçimi): ad, alt satır, son dönemin değeri, 12 haftalık küçük çizgi, "ilk → son" ve yön etiketi.
// Kullanıldığı yerler: Gelişim › Özet (izleme listesi), Ev Rutinleri (rutin kartının başlığı), seans › Hazırlık › Bak,
// Davranış › Hedef davranışlar (çizgisiz), iğnelenen konu hapı. Sayılar raporla aynı kaynaktan (buildTrend, routineBoard);
// burada yeni hesap yok, yalnız biçim.
import type { BehaviorCard, LogKind, Tag, TrendReport } from './trendCore.ts';
import type { RoutineBoard } from './routineCards.ts';
import { half, roundHalfUp } from './trendText.ts';

export type Topic = {
  id: string;                       // 'b:<hedef davranış>' | 'r:<rutin>' (rutin dışı adımlar: 'r:__none')
  kind: 'behavior' | 'routine'; ref: string;
  title: string; sub: string;
  value: string; valueNote: string; // "3 olay" · "son hafta"  |  "%62" · "son 7 gün"
  series: (number | null)[];        // haftalık değerler (rapor penceresi), eskiden yeniye
  scale: 'pct' | 'max';             // rutin 0–100; davranış kendi en büyük değerine göre
  change: string | null;            // "5 → 2" | "%40 → %62"; null = karşılaştırma için kayıt az
  weeks: number;
  tag: Tag | null;
  good: boolean | null;             // etiketin rengi (olumlu / olumsuz / nötr)
  label: string;                    // ekran okuyucu
};

const KIND_NAME: Record<LogKind, string> = { frequency: 'Sıklık', abc: 'ABC', duration: 'Süre' };
const num = (c: BehaviorCard, v: number) => (c.main === 'duration' ? `${half(v)} dk` : `${half(v)} olay`);
const bare = (c: BehaviorCard, v: number) => (c.main === 'duration' ? `${half(v)} dk` : half(v));

export function behaviorTopic(c: BehaviorCard, weeks: number): Topic {
  const last = c.values.length ? c.values[c.values.length - 1] : null;
  const pair = c.r2 ? [c.r2.m0, c.r2.m1] : c.medians;
  const change = pair ? `${bare(c, pair[0])} → ${bare(c, pair[1])}` : null;
  const value = last === null ? '–' : num(c, last);
  const sub = `${c.kinds.map((k) => KIND_NAME[k]).join(' · ')} · ${c.downGood ? 'azaltılacak' : 'artırılacak'}`;
  return {
    id: `b:${c.id}`, kind: 'behavior', ref: c.id, title: c.title, sub, value, valueNote: 'son hafta',
    series: c.values, scale: 'max', change, weeks, tag: c.tag, good: c.tag.good,
    label: `${c.title}, ${sub}, son hafta ${last === null ? 'kayıt yok' : value}${change ? `, ${weeks} haftada haftalık ortanca ${change.replace(' → ', ', sonra ')}` : ''}, ${c.tag.text}`,
  };
}

export function routineTopics(t: TrendReport, board: RoutineBoard): Topic[] {
  return board.cards.map((card) => {
    const cmp = t.routines?.compare.find((x) => x.id === card.id) ?? null;
    const change = card.first !== null && card.last !== null ? `%${card.first} → %${card.last}` : null;
    const value = card.week === null ? '–' : `%${card.week}`;
    return {
      id: `r:${card.id}`, kind: 'routine' as const, ref: card.id, title: card.title, sub: card.sub, value, valueNote: 'son 7 gün',
      series: card.rates, scale: 'pct' as const, change, weeks: board.weeks, tag: cmp?.tag ?? null, good: cmp?.tag.good ?? null,
      label: `${card.title}, ${card.sub}, son 7 gün ${card.week === null ? 'planlı gün yok' : `yüzde ${card.week}`}${change ? `, ${board.weeks} haftada onay oranı ilk 4 hafta yüzde ${card.first}, son 4 hafta yüzde ${card.last}` : ''}${cmp ? `, ${cmp.tag.text}` : ''}`,
    };
  });
}

// İzleme listesi: önce hedef davranışlar (raporun sırası), sonra rutinler (Ev Rutinleri'nin sırası). Puanla sıralama yok.
export function trendTopics(t: TrendReport, board: RoutineBoard | null): { behaviors: Topic[]; routines: Topic[]; all: Topic[] } {
  const behaviors = t.behaviors.map((c) => behaviorTopic(c, t.n));
  const routines = board ? routineTopics(t, board) : [];
  return { behaviors, routines, all: [...behaviors, ...routines] };
}

// Küçük çizginin 0–100 ölçeğine çevrilmiş değerleri: davranışta en büyük haftalık değer 100 olur (0 her zaman tabanda)
export function sparkValues(topic: Pick<Topic, 'series' | 'scale'>): (number | null)[] {
  if (topic.scale === 'pct') return topic.series.map((v) => (v === null ? null : roundHalfUp(v)));
  const max = Math.max(0, ...topic.series.filter((v): v is number => v !== null));
  return topic.series.map((v) => (v === null ? null : max > 0 ? (v / max) * 100 : 0));
}
// Çizgi en az üç haftalık değerle çizilir: iki noktalık kısa parça okunmuyor (ekran incelemesi 7 Aralık 2026)
export const hasLine = (topic: Pick<Topic, 'series'>) => topic.series.filter((v) => v !== null).length >= 3;

// Örnek gösterim (kayıt azken): yeterli kayıt olunca kartın nasıl görüneceği. Sayılar örnektir.
export const SAMPLE_TOPIC: Record<Topic['kind'], Topic> = {
  routine: {
    id: 'sample:r', kind: 'routine', ref: 'sample', title: 'Sabah rutini', sub: '4 adım, her gün', value: '%78', valueNote: 'son 7 gün',
    series: [48, 52, 50, 57, 61, 60, 66, 70, 68, 74, 77, 79], scale: 'pct', change: '%52 → %75', weeks: 12,
    tag: { dir: 'up', good: true, text: '↑ Arttı · olumlu' }, good: true, label: 'Örnek rutin kartı',
  },
  behavior: {
    id: 'sample:b', kind: 'behavior', ref: 'sample', title: 'Ekranı kapatırken ağlama', sub: 'Sıklık · azaltılacak', value: '2 olay', valueNote: 'son hafta',
    series: [6, 5, 6, 4, 5, 4, 3, 4, 3, 2, 3, 2], scale: 'max', change: '5 → 3', weeks: 12,
    tag: { dir: 'down', good: true, text: '↓ Azaldı · olumlu' }, good: true, label: 'Örnek hedef davranış kartı',
  },
};

// İğnelenen konu (cihazda, danışan başına tek konu): kayıtlı kimlik hâlâ listede mi
export const pinnedTopic = (all: Topic[], id: string | null): Topic | null => (id ? all.find((x) => x.id === id) ?? null : null);
// Pencerede yana kaydırınca sıradaki konu (uçta durur)
export function neighbor(all: Topic[], id: string, step: 1 | -1): Topic | null {
  const i = all.findIndex((x) => x.id === id);
  return i < 0 ? null : all[i + step] ?? null;
}
