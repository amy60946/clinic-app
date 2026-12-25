// Hedef davranışın kısa dönem özeti (HD1, kullanıcı kararı 15 Aralık 2026): Gelişim › Özet kartı ve açılan penceresi,
// Davranış menüsündeki satır, Seans › Hazırlık › Bak ve iğneli hap aynı hesabı kullanır (tek kaynak). Saf.
// - Dönem: tamamlanmış son 14 gün (bugün sayılmaz) ↔ ondan önceki 14 gün. Karşılaştırma yalnız izleme iki dönemi de
//   kapsıyorsa (başlangıç ≤ bugün − 28).
// - Sayı: olay sayısı (sıklıkta yazılan sayıların toplamı, ABC'de olay); süre türünde olay başına ortalama dakika
//   (süresi yazılmış olaylar; süresiz olay ortalamaya girmez).
// - Etiket: iki dönemde de en az 3 olay ve en az %30 fark varken renkli (sayımda ayrıca rastlantı sınaması, Davranış
//   menüsündeki hap kuralıyla aynı); yoksa "Belirgin değişim yok" (7 → 10 gibi, sayı farklı ama az olayda rastlantıyla
//   açıklanabilir; "Değişmedi" yanındaki sayılarla çelişiyordu, 24 Aralık 2026); az veride etiket yok.
// - Gün şeridi: raporun günlük kuralı (§2.5): kayıt yok null, ebeveynin işlemi var ama olay yok 0, süre türünde gün başına
//   toplam dakika.
import { addDays } from './metrics.ts';
import { dailyDays, behaviorDaily, type DailyKind } from './daily.ts';

export const STRIP_DAYS = 14;
export const NO_CLEAR_CHANGE = 'Belirgin değişim yok';
export const NO_VALUE_DK = 'kayıt yok ya da süre yazılmamış';
const MIN = 3, SHIFT = 0.3, ALPHA = 0.05;

export type StripInc = { day: string; count: number | null; duration_min: number | null };
export type StripTone = 'good' | 'bad' | 'neutral';
export type BehaviorStrip = {
  kind: 'n' | 'dk';
  // untimed (yalnız süre türü): olay var, süresi yazılmamış; rec (yalnız sıklık): o günkü kayıt sayısı (`v` kayıtlardaki "kaç kez"lerin toplamı)
  days: { date: string; v: number | null; untimed?: boolean; rec?: number }[];    // 14 tamamlanmış gün + bugün (yeni izlemede başladığı günden, en az 7 + bugün)
  today: string;
  span: number;                                   // sayının kapsadığı tamamlanmış gün (en çok 14)
  last: number | null; prev: number | null;       // n: olay toplamı; dk: ortalama dakika (süreli olay yoksa null)
  lastEvents: number; prevEvents: number;         // dönemdeki olay (sıklıkta sayı toplamı; dk: bütün olaylar)
  lastTimed: number; prevTimed: number;           // dk: süresi yazılmış olay (ortalama ve renk bunlardan); n: olayla aynı
  hasPrev: boolean;
  recorded: number; missing: number;              // sayının kapsadığı günlerde kayıtlı / kayıtsız gün
  tone: StripTone | null;                         // null: etiket yok (az veri ya da karşılaştırma yok)
  tag: string | null;                             // "Olumlu · azalıyor", "Belirgin değişim yok" …
  weekly: boolean;                                // en az 4 haftalık veri: açılan pencerede haftalık çizgi gösterilir
};

// Sayımda iki dönem farkının rastlantı sınaması (trendCore countShift ile aynı: binom, p = 0,5, iki yönlü)
function shiftP(n: number, m: number): number {
  const N = n + m, k = Math.min(n, m);
  if (!N) return 1;
  let p = 0, c = 1;
  for (let i = 0; i <= k; i++) { p += c; c = (c * (N - i)) / (i + 1); }
  return Math.min(1, (2 * p) / 2 ** N);
}

const r1 = (x: number) => Math.round(x * 10) / 10;

export function behaviorStrip(main: DailyKind, incs: StripInc[], action: Set<string>, start: string, today: string, downGood: boolean): BehaviorStrip {
  const yday = addDays(today, -1);
  const from = addDays(today, -STRIP_DAYS), prevFrom = addDays(today, -2 * STRIP_DAYS);
  const days = dailyDays(today, start);
  const vals = behaviorDaily(main, incs, action, days, start);
  const kind: 'n' | 'dk' = main === 'duration' ? 'dk' : 'n';
  const lo = start > from ? start : from;
  // olay var ama süresi yazılmamış: sütun çizilmez, ama "kayıt yok" da değildir (ebeveyn kaydetti)
  const untimed = (d: string, k: number) => kind === 'dk' && vals[k] === null && d >= start && incs.some((i) => i.day === d);
  let span = 0, recorded = 0;
  days.forEach((d, k) => { if (d >= lo && d <= yday) { span++; if (vals[k] !== null || untimed(d, k)) recorded++; } });
  const hasPrev = start <= prevFrom;
  const inP = (a: string, b: string) => incs.filter((i) => i.day >= a && i.day <= b && i.day >= start);
  const L = inP(lo, yday), P = hasPrev ? inP(prevFrom, addDays(from, -1)) : [];
  const total = (xs: StripInc[]) => (main === 'frequency' ? xs.reduce((s, i) => s + (i.count ?? 1), 0) : xs.length);
  const durs = (xs: StripInc[]) => xs.map((i) => i.duration_min).filter((x): x is number => x !== null && x !== undefined);
  let last: number | null, prev: number | null, lastEvents: number, prevEvents: number, lastTimed: number, prevTimed: number;
  if (kind === 'dk') {
    const a = durs(L), b = durs(P);
    last = a.length ? r1(a.reduce((s, x) => s + x, 0) / a.length) : null;
    prev = b.length ? r1(b.reduce((s, x) => s + x, 0) / b.length) : null;
    lastEvents = L.length; prevEvents = P.length; lastTimed = a.length; prevTimed = b.length;
  } else {
    last = total(L); prev = hasPrev ? total(P) : null; lastEvents = last; prevEvents = prev ?? 0; lastTimed = lastEvents; prevTimed = prevEvents;
  }
  let tone: StripTone | null = null;
  if (hasPrev && lastTimed >= MIN && prevTimed >= MIN && last !== null && prev !== null) {
    const big = Math.abs(last - prev) / Math.max(last, prev) >= SHIFT;
    const sig = kind === 'dk' ? true : shiftP(last, prev) < ALPHA;
    tone = big && sig ? ((last < prev) === downGood ? 'good' : 'bad') : 'neutral';
  }
  const up = (last ?? 0) > (prev ?? 0);
  const verb = kind === 'dk' ? (up ? 'uzuyor' : 'kısalıyor') : (up ? 'artıyor' : 'azalıyor');
  const tag = tone === null ? null : tone === 'neutral' ? (last === prev ? 'Değişmedi' : NO_CLEAR_CHANGE) : `${tone === 'good' ? 'Olumlu' : 'Olumsuz'} · ${verb}`;
  return {
    kind, days: days.map((d, k) => (kind === 'dk' ? { date: d, v: vals[k], untimed: untimed(d, k) } : main === 'frequency' && vals[k] ? { date: d, v: vals[k], rec: incs.filter((i) => i.day === d).length } : { date: d, v: vals[k] })), today, span, last, prev, lastEvents, prevEvents, lastTimed, prevTimed, hasPrev,
    recorded, missing: span - recorded, tone, tag, weekly: start <= addDays(today, -28),
  };
}

// Ekran metinleri (kart, pencere, hap ve ekran okuyucu aynı cümleleri kullanır)
const dec = (x: number) => String(x).replace('.', ',');
export function stripValue(s: BehaviorStrip): string {
  if (s.kind === 'dk') return s.last === null ? '–' : `${dec(s.last)} dk`;
  return String(s.last ?? 0);
}
export function stripUnit(s: BehaviorStrip): string {
  return s.kind === 'dk' ? 'ort. / olay' : `olay · ${s.span} gün`;
}
// Süre türünde olay sayısı; süresi yazılmamış olay varsa söylenir (ortalama yalnız süreli olaylardan)
export const stripEvents = (s: BehaviorStrip) => (s.lastTimed < s.lastEvents ? `${s.lastEvents} olay, ${s.lastTimed} tanesinde süre` : `${s.lastEvents} olay`);
// "önceki 14 gün 9 → son 14 gün 5 · 2 gün kayıt yok" ya da "10 günde 8 olay · 3 gün kayıt yok"
export function stripCaption(s: BehaviorStrip): string {
  const miss = s.missing ? ` · ${s.missing} gün kayıt yok` : '';
  if (s.kind === 'dk') {
    const ev = stripEvents(s);
    if (s.hasPrev && s.prev !== null) return `önceki 14 gün ort. ${dec(s.prev)} dk → son 14 gün ${s.last === null ? '–' : `${dec(s.last)} dk`} (${ev})${miss}`;
    return `${s.span} günde ${ev}${s.last === null ? '' : `, ort. ${dec(s.last)} dk`}${miss}`;
  }
  if (s.hasPrev) return `önceki 14 gün ${s.prev ?? 0} → son 14 gün ${s.last ?? 0}${miss}`;
  return `${s.span} günde ${s.last ?? 0} olay${miss}`;
}
// Ekran okuyucu: gün gün
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const DOW = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export function dayLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}`;
}
export function stripDayText(s: Pick<BehaviorStrip, 'kind' | 'today'>, d: { date: string; v: number | null; untimed?: boolean; rec?: number }): string {
  if (d.date === s.today) return `${dayLong(d.date)}: bugün, sayılmaz`;
  // raporun gün görünümü bu ayrımı taşımaz (untimed yok): iki olasılık da yazılır
  if (d.v === null) return `${dayLong(d.date)}: ${d.untimed ? 'olay var, süre yazılmamış' : s.kind === 'dk' && d.untimed === undefined ? NO_VALUE_DK : 'kayıt yok'}`;
  if (d.rec) return `${dayLong(d.date)}: ${d.v} kez (ebeveynin ${d.rec} kaydında)`;
  return `${dayLong(d.date)}: ${s.kind === 'dk' ? `${dec(d.v)} dk` : `${d.v} olay`}`;
}
export function stripAlt(title: string, s: BehaviorStrip): string {
  return `${title}. ${stripValue(s)} ${stripUnit(s)}. ${stripCaption(s)}.${s.tag ? ` ${s.tag}.` : ''} Gün gün: ${s.days.map((d) => stripDayText(s, d)).join('; ')}.`;
}
