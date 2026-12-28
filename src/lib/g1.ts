// G1: gri zeminli mini sütun (kullanıcı kararı 15 Aralık 2026, tools/tasarim-alternatif/rutin-gosterim.html "Yeşil yuvarlaklar").
// Gri zemin = planlı gün, yeşil dolgu = onay payı (yükseklik), %0 = boş zemin, plansız = tabanda kısa çizgi, bugün = kesikli çerçeve
// (sayılmaz), "bu hafta" = haftalık şeridin sonunda aralıklı ve kesikli çerçeveli (karşılaştırmaya girmez).
// Burada yalnız hücre listeleri ve metinler kurulur (saf; hesap yok: a / p dışarıdan gelir). Çizim src/components/G1.tsx.
import { isoDow } from './metrics.ts';
import { DAY_NAMES, DAY_SHORT, cap, dayMonth, poss, roundHalfUp, shortDate } from './trendText.ts';

export type G1Cell = {
  key: string;
  v: number | null;       // onay payı 0..1; null = plansız
  today?: boolean;        // kesikli çerçeve, dolgu yok
  thisWeek?: boolean;     // haftalık şeridin sonundaki süren hafta
  gap?: boolean;          // önünde fazladan boşluk (pazartesi)
  weekend?: boolean;      // gün numarası soluk
  num?: string;           // gün numarası satırı için
  tip: string;            // dokununca şeridin altında: "12 Ara Cmt · 1 / 4 adım"
  label: string;          // ekran okuyucu: "12 Aralık Cumartesi, 4 adımdan biri onaylandı"
};
export type AP = { a: number; p: number };

const dayTip = (d: string) => `${shortDate(d)} ${DAY_SHORT[isoDow(d) - 1]}`;
const dayFull = (d: string) => `${dayMonth(d)} ${cap(DAY_NAMES[isoDow(d) - 1])}`;
// "4 adımdan biri onaylandı" · "4 adımın hepsi onaylandı" · "4 adımdan hiçbiri onaylanmadı"
export function approvedText(a: number, p: number, unit: 'adım' | 'gün' = 'adım'): string {
  const abl = unit === 'gün' ? 'günden' : 'adımdan', gen = unit === 'gün' ? 'günün' : 'adımın';
  if (p === 1) return a ? `1 ${unit} onaylandı` : `1 ${unit}, onay yok`;
  if (a <= 0) return `${p} ${abl} hiçbiri onaylanmadı`;
  if (a >= p) return `${p} ${gen} hepsi onaylandı`;
  return `${p} ${abl} ${poss(a)} onaylandı`;
}
const base = (d: string, i: number) => ({ key: d, gap: i > 0 && isoDow(d) === 1, weekend: isoDow(d) >= 6, num: String(Number(d.slice(8, 10))) });

// Gün gün, havuzlu (rutinin bütünü): gün başına onaylanan / planlı adım
export function dayCells(days: ({ date: string; quiet?: boolean } & AP)[], today: string): G1Cell[] {
  return days.map((x, i) => {
    const b = base(x.date, i);
    if (x.date === today) {
      return { ...b, v: null, today: true,
        tip: `${dayTip(x.date)} · bugün, sayılmaz${x.p > 0 ? ` · ${x.a} / ${x.p} adım` : ' · planlı değil'}`,
        label: `${dayFull(x.date)}, bugün, sayılmaz${x.p > 0 ? `, şimdiye kadar ${approvedText(x.a, x.p)}` : ', planlı değil'}` };
    }
    if (x.p <= 0) return { ...b, v: null, tip: `${dayTip(x.date)} · ${x.quiet ? 'kayıt yok' : 'planlı değil'}`, label: `${dayFull(x.date)}, ${x.quiet ? 'kayıt yok' : 'planlı değil'}` };
    return { ...b, v: x.a / x.p, tip: `${dayTip(x.date)} · ${x.a} / ${x.p} adım`, label: `${dayFull(x.date)}, ${approvedText(x.a, x.p)}` };
  });
}

// Tek adım, gün gün (ikili): tam yeşil ya da boş zemin
export function markCells(marks: ('ok' | 'miss' | 'off' | 'quiet')[], dates: string[], today: string): G1Cell[] {
  return marks.map((m, i) => {
    const d = dates[i], b = base(d, i);
    const word = m === 'quiet' ? 'kayıt yok' : m === 'off' ? 'planlı değil' : m === 'ok' ? 'onaylandı' : 'onay yok';
    if (d === today) return { ...b, v: null, today: true, tip: `${dayTip(d)} · bugün, sayılmaz${m === 'off' ? ' · planlı değil' : m === 'ok' ? ' · onaylandı' : ''}`, label: `${dayFull(d)}, bugün, sayılmaz${m === 'off' ? ', planlı değil' : m === 'ok' ? ', onaylandı' : ''}` };
    return { ...b, v: m === 'off' || m === 'quiet' ? null : m === 'ok' ? 1 : 0, tip: `${dayTip(d)} · ${word}`, label: `${dayFull(d)}, ${word}` };
  });
}

// Hafta hafta: rutinde birim "adım" (havuzlu), tek adımda "gün". Sonda isteğe bağlı "bu hafta".
export function weekCells(weeks: (AP & { start: string; quiet?: boolean })[], thisWeek?: (AP & { days: number }) | null, unit: 'adım' | 'gün' = 'adım'): G1Cell[] {
  const cells: G1Cell[] = weeks.map((w) => (w.p <= 0
    ? { key: w.start, v: null, tip: `Hafta ${shortDate(w.start)} · ${w.quiet ? 'kayıt yok' : 'planlı gün yok'}`, label: `${dayMonth(w.start)} haftası, ${w.quiet ? 'kayıt yok' : 'planlı gün yok'}` }
    : { key: w.start, v: w.a / w.p, tip: `Hafta ${shortDate(w.start)} · ${w.a} / ${w.p} ${unit}`, label: `${dayMonth(w.start)} haftası, ${approvedText(w.a, w.p, unit)}` }));
  if (thisWeek) {
    const t = thisWeek;
    cells.push({ key: 'bu-hafta', v: t.p > 0 ? t.a / t.p : null, thisWeek: true, gap: true,
      tip: `Bu hafta · ${t.days} gün${t.p > 0 ? ` · ${t.a} / ${t.p} ${unit}` : ' · planlı gün yok'} · sürüyor`,
      label: `Bu hafta, ${t.days} gün, ${t.p > 0 ? approvedText(t.a, t.p, unit) : 'planlı gün yok'}; sürüyor, karşılaştırmaya girmez` });
  }
  return cells;
}

// Sayı biçimi tuşu ("% | ½"): yüzde ya da kesir
export type CountMode = 'pct' | 'frac';
export const countText = (a: number | null, p: number | null, mode: CountMode): string =>
  (a === null || p === null || p <= 0 ? '–' : mode === 'frac' ? `${a} / ${p}` : `%${roundHalfUp((a / p) * 100)}`);
export const countLabel = (a: number | null, p: number | null, unit: 'adım' | 'gün' = 'gün'): string =>
  (a === null || p === null || p <= 0 ? 'planlı gün yok' : approvedText(a, p, unit));

// Kapalı rutin kartının büyük sayısı (V1): son 7 tam gün. Planlı adım 5'ten azsa yüzde yerine kesir; planlı gün yoksa sayı yok.
export type RoutineHead = {  none?: string;big: string | null; note: string; next: string | null; rate: number | null; label: string };
export function routineHead(c: { week: number | null; weekApproved: number; weekPlanned: number; nextPlanned: string | null; quiet?: boolean }, today: string): RoutineHead {
  if (c.week === null || c.weekPlanned <= 0) {
    const next = c.nextPlanned ? `İlk planlı gün: ${c.nextPlanned === today ? 'bugün' : `${DAY_SHORT[isoDow(c.nextPlanned) - 1]} ${shortDate(c.nextPlanned)}`}` : null;
    const none = c.quiet ? 'Kayıt yok' : 'Planlı gün yok';   // ebeveynin hiç işlem yapmadığı hafta
    return { big: null, none, note: 'son 7 gün', next, rate: null, label: `son 7 günde ${c.quiet ? 'kayıt yok' : 'planlı gün yok'}${next ? `, ${next.replace(':', '')}` : ''}` };
  }
  const frac = `${c.weekApproved} / ${c.weekPlanned}`;
  const rate = c.weekApproved / c.weekPlanned;
  const label = `son 7 günde ${approvedText(c.weekApproved, c.weekPlanned)}`;
  return c.weekPlanned < 5 ? { big: frac, note: 'adım · son 7 gün', next: null, rate, label }
    : { big: `%${c.week}`, note: `${frac} adım · son 7 gün`, next: null, rate, label: `${label}, yüzde ${c.week}` };
}
