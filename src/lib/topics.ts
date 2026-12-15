// Konu kartı (kullanıcı kararı 7 Aralık 2026; 6. tur "C: izleme listesi + isteyene iğne", ortak sozlesme/rapor.md §3.1a):
// her hedef davranış ve her rutin bir "konu"dur ve uygulamanın her yerinde aynı kapalı kartla görünür (Ev Rutinleri'ndeki
// kapalı rutin kartının biçimi): ad, alt satır, son dönemin değeri, 12 haftalık küçük çizgi, "ilk → son" ve yön etiketi.
// Kullanıldığı yerler: Gelişim › Özet (izleme listesi), Ev Rutinleri (rutin kartının başlığı), seans › Hazırlık › Bak,
// Davranış › Hedef davranışlar (çizgisiz), iğnelenen konu hapı. Sayılar raporla aynı kaynaktan (buildTrend, routineBoard);
// burada yeni hesap yok, yalnız biçim.
import type { BehaviorCard, LogKind, Tag, TrendReport } from './trendCore.ts';
import type { RoutineBoard, RoutineCard } from './routineCards.ts';
import { routineHead } from './g1.ts';
import { half, roundHalfUp } from './trendText.ts';
import { dataStage, type Stage } from './dataStage.ts';
import { stripAlt, stripUnit, stripValue, type BehaviorStrip } from './behaviorStrip.ts';

export type Topic = {
  id: string;                       // 'b:<hedef davranış>' | 'r:<rutin>' (rutin dışı adımlar: 'r:__none')
  kind: 'behavior' | 'routine'; ref: string;
  title: string; sub: string;
  value: string; valueNote: string; // "3 olay" · "son hafta"  |  "%62" · "son 7 gün"
  series: (number | null)[];        // haftalık değerler (rapor penceresi), eskiden yeniye
  scale: 'pct' | 'max';             // rutin 0–100; davranış kendi en büyük değerine göre
  change: string | null;            // "5 → 2" | "%40 → %62"; null = karşılaştırma için kayıt az
  weeks: number;
  span?: string;                    // çizginin süresi başka ise ("14 gün · günlük"); yoksa "<weeks> hafta"
  tag: Tag | null;
  stage?: Stage;                    // kaç hafta kayıt var: İlk izlenim · Erken sinyal · Eğilim (13 Aralık 2026)
  good: boolean | null;             // etiketin rengi (olumlu / olumsuz / nötr)
  label: string;                    // ekran okuyucu
  hollowLast?: boolean;             // günlük çizgide son nokta bugün: içi boş (gün bitmedi; §2.5)
  // Rutin konusunda kartın kendisi (yalnız sunum: kapalı kart V1 = sayı + çubuk, açılınca G1 şeritleri; kullanıcı kararı 15 Aralık 2026)
  routine?: RoutineCard;
  // Hedef davranışta HD1 özeti (kullanıcı kararı 15 Aralık 2026): kart, pencere, Davranış menüsü, Hazırlık ve hap sayıyı buradan alır
  strip?: BehaviorStrip;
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
  // kısa dönem (§2.5): haftalık değeri en çok 2 ise küçük çizgi son 14 gün, gün gün (yeni cümle ya da yön yok)
  const dly = c.daily && c.daily.values.filter((v) => v !== null).length >= 3 ? c.daily : null;
  // HD1: değer, birim ve etiket son 14 günün şeridinden (bugün sayılmaz); haftalık çizgi kartta yok
  const s = c.strip;
  if (s) {
    const tag: Tag | null = s.tag && s.tone ? { dir: s.tone === 'neutral' ? 'same' : (s.last ?? 0) > (s.prev ?? 0) ? 'up' : 'down', good: s.tone === 'good' ? true : s.tone === 'bad' ? false : null, text: s.tag } : null;
    return {
      id: `b:${c.id}`, kind: 'behavior', ref: c.id, title: c.title, sub, value: stripValue(s), valueNote: stripUnit(s), strip: s,
      series: dly ? dly.values : c.values, scale: 'max', change, weeks, tag, good: tag?.good ?? null,
      stage: dataStage(c.values.filter((v) => v !== null).length, 6, true),
      label: stripAlt(`${c.title}, ${sub}`, s),
    };
  }
  return {
    id: `b:${c.id}`, kind: 'behavior', ref: c.id, title: c.title, sub, value, valueNote: 'son hafta',
    series: dly ? dly.values : c.values, scale: 'max', change, weeks, tag: c.tag, good: c.tag.good,
    ...(dly ? { span: `${dly.days.length} gün · günlük`, hollowLast: dly.values[dly.values.length - 1] !== null } : {}),
    stage: dataStage(c.values.filter((v) => v !== null).length, 6, true),   // hedef davranış tanımlı: izleme başladı
    label: `${c.title}, ${sub}, son hafta ${last === null ? 'kayıt yok' : value}${change ? `, ${weeks} haftada haftalık ortanca ${change.replace(' → ', ', sonra ')}` : ''}, ${c.tag.text}`,
  };
}

export function routineTopics(t: TrendReport, board: RoutineBoard): Topic[] {
  return board.cards.map((card) => {
    const cmp = t.routines?.compare.find((x) => x.id === card.id) ?? null;
    const value = card.week === null ? '–' : `%${card.week}`;
    const head = routineHead(card, card.strip[card.strip.length - 1]?.date ?? '').label;   // ekran okuyucu: "son 7 günde 27 adımdan 15'i onaylandı, yüzde 56"
    // 3 haftadan az haftalık değer varsa son 14 gün, gün gün, bugün dahil (yön etiketi yok: kısa veride eğilim söylenmez; §2.5)
    // karar raporun rutin çizgisiyle aynı (RoutineLine.daily: pencere en çok 2 hafta ya da adımlar başlayalı en çok 14 gün)
    const weekly = card.rates.filter((v) => v !== null).length;
    const line = t.routines ? [...t.routines.lines, ...t.routines.hidden].find((l) => l.id === card.id) : undefined;
    const daily = (line ? !!line.daily : weekly < 3) && card.daily.filter((v) => v !== null).length >= 3;
    if (daily) {
      const ch = card.prev7 !== null && card.last7 !== null ? `%${card.prev7} → %${card.last7}` : null;
      return {
        id: `r:${card.id}`, kind: 'routine' as const, ref: card.id, routine: card, title: card.title, sub: card.sub, value, valueNote: 'son 7 gün',
        series: card.daily, scale: 'pct' as const, change: ch, weeks: board.weeks, span: '14 gün · günlük', tag: null, good: null,
        hollowLast: card.daily[card.daily.length - 1] !== null,
        stage: dataStage(weekly, 5, card.steps.length > 0),
        label: `${card.title}, ${card.sub}, ${head}${ch ? `, onay oranı önceki 7 gün yüzde ${card.prev7}, son 7 gün yüzde ${card.last7}` : ''}`,
      };
    }
    const change = card.first !== null && card.last !== null ? `%${card.first} → %${card.last}` : null;
    return {
      id: `r:${card.id}`, kind: 'routine' as const, ref: card.id, routine: card, title: card.title, sub: card.sub, value, valueNote: 'son 7 gün',
      series: card.rates, scale: 'pct' as const, change, weeks: board.weeks, tag: cmp?.tag ?? null, good: cmp?.tag.good ?? null,
      stage: dataStage(weekly, 5, card.steps.length > 0),
      label: `${card.title}, ${card.sub}, ${head}${change ? `, ${board.weeks} haftada onay oranı ilk 4 hafta yüzde ${card.first}, son 4 hafta yüzde ${card.last}` : ''}${cmp ? `, ${cmp.tag.text}` : ''}`,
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

// İğnelenen konu (cihazda, danışan başına tek konu): kayıtlı kimlik hâlâ listede mi
export const pinnedTopic = (all: Topic[], id: string | null): Topic | null => (id ? all.find((x) => x.id === id) ?? null : null);
// Pencerede yana kaydırınca sıradaki konu (uçta durur)
export function neighbor(all: Topic[], id: string, step: 1 | -1): Topic | null {
  const i = all.findIndex((x) => x.id === id);
  return i < 0 ? null : all[i + step] ?? null;
}
