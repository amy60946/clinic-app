// Kısa dönem görünümü: günlük (ortak sozlesme/rapor.md §2.5 "Kısa dönem görünümü: günlük"; kullanıcı isteği 14 Aralık 2026).
// Grafiğin gösterdiği aralık en çok 14 günse x ekseni gündür: haftalık değeri en çok 2 olan konu (kaydın ilk iki haftası ya da
// raporda "son 2 hafta" seçimi). Aralık 14 günü geçince grafik haftalıktır; bir grafik iki ölçeği karışık göstermez.
// Günlük noktalardan cümle, eğilim ya da yön rengi üretilmez: yalnız görsel. Baskı (PDF) ve aile sürümü haftalık kalır.
// Saf işlevler (node testleri: tests/daily.test.mjs).
import { addDays, isoDow, isQuiet, occursOn, rated, type Task } from './metrics.ts';
import { roundHalfUp } from './trendText.ts';

export const DAILY_DAYS = 14;     // günlük görünümün en uzun aralığı
const MIN_DAYS = 7;               // izleme yeni başladıysa bile en az bir hafta gösterilir

// Günlük mü (§2.5): raporun hafta sütunlarından izlemenin kapsadığı en çok 2 ise (kaydın ilk iki haftası ya da "son 2 hafta"
// seçimi). `first`: izlemenin başladığı haftanın sütun indeksi (pencereden önce başladıysa 0). Dolu haftalık değer sayısına
// bakılmaz: süre türünde süresi yazılmamış hafta boş kalır ve 3 haftalık konu yanlışlıkla günlük çizilirdi (önizleme incelemesi
// 14 Aralık 2026). Başlayalı 15–20 gün olan konuda günlük çizgi son 14 günü gösterir (aralık en çok 14 gün); haftalık değerler
// Ayrıntı tablosunda kalır.
export const isShort = (windowWeeks: number, first: number) => windowWeeks - Math.max(0, first) <= 2;

// Günler: tamamlanmış son 14 gün + bugün (bugün sayılmaz, kesikli çizilir); izleme daha yeni başladıysa başladığı günden (en az 7 gün + bugün)
export function dailyDays(today: string, start?: string | null): string[] {
  let from = addDays(today, -DAILY_DAYS);
  if (start && start > from) from = start > addDays(today, -MIN_DAYS) ? addDays(today, -MIN_DAYS) : start;
  const out: string[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) out.push(d);
  return out;
}

type Inc = { day: string; count: number | null; duration_min: number | null };
export type DailyKind = 'frequency' | 'abc' | 'duration';

// Hedef davranış: gün başına olay sayısı (sıklıkta sayıların toplamı, süre türünde toplam dakika).
// Ebeveynin o gün hiç işlemi yoksa ve olay da yoksa "kayıt yok" (null); işlemi var, olay yoksa 0. İzleme başlamadan önceki gün null.
export function behaviorDaily(main: DailyKind, incidents: Inc[], action: Set<string>, days: string[], start?: string | null): (number | null)[] {
  return days.map((d) => {
    if (start && d < start) return null;
    const xs = incidents.filter((i) => i.day === d);
    if (!xs.length) return action.has(d) ? 0 : null;
    if (main === 'frequency') return xs.reduce((s, i) => s + (i.count ?? 1), 0);
    if (main === 'abc') return xs.length;
    // süre türünde süresi yazılmamış olay "0 dakika" değildir: o gün süre kaydı yok (haftalık ortancadaki gibi)
    const ds = xs.map((i) => i.duration_min).filter((x): x is number => x !== null && x !== undefined);
    return ds.length ? ds.reduce((s, x) => s + x, 0) : null;
  });
}

// Kısa görünümün sayım satırı (rapor kısa dönem kararları, 15 Aralık 2026): "8 olay · 12 kayıtlı gün · 2 gün kayıt yok".
// events: aralıktaki olaylar (sıklıkta sayıların toplamı); recorded: ebeveyn işlemi ya da olayı olan gün; empty: kayıtsız gün.
// Bugün sayılmaz (gün bitmedi); izleme başlamadan önceki gün de sayılmaz.
export function behaviorDayCount(main: DailyKind, incidents: Inc[], action: Set<string>, days: string[], today: string, start?: string | null) {
  let events = 0, recorded = 0, empty = 0;
  for (const d of days) {
    if (start && d < start) continue;
    if (d === today) continue;   // bugün sayılmaz (rutin sayımı ve zaman bölümüyle aynı)
    const xs = incidents.filter((i) => i.day === d);
    events += main === 'frequency' ? xs.reduce((s, i) => s + (i.count ?? 1), 0) : xs.length;
    if (xs.length || action.has(d)) recorded++; else empty++;
  }
  return { events, recorded, empty };
}

// Adımın gün gün işareti (R2): onaylandı · planlı ama onay yok · planlı değil. Bugün de işaretlenir; sayıma girmez.
export type StepMark = 'ok' | 'miss' | 'off' | 'quiet';   // quiet: ebeveynin hiç işlem yapmadığı hafta (kayıt yok)
export function stepMarks(t: Task, approved: (taskId: string, day: string) => boolean, days: string[]): StepMark[] {
  return days.map((d) => (!occursOn(t, d) ? 'off' : isQuiet(t, d) ? 'quiet' : approved(t.id, d) ? 'ok' : 'miss'));
}
// "7 / 9": bugün hariç onaylanan / planlı gün
export function markCount(marks: StepMark[], days: string[], today: string) {
  let a = 0, p = 0;
  marks.forEach((m, k) => { if (days[k] === today || m === 'off' || m === 'quiet') return; p++; if (m === 'ok') a++; });
  return { a, p };
}

// Rutin: gün başına onay oranı (onaylanan / planlanan adım, %0–100); planlı adım yoksa null
export function routineDaily(steps: Task[], approved: (taskId: string, day: string) => boolean, days: string[]): (number | null)[] {
  return days.map((d) => {
    let a = 0, p = 0;
    for (const t of steps) if (rated(t, d)) { p++; if (approved(t.id, d)) a++; }
    return p > 0 ? roundHalfUp((a / p) * 100) : null;
  });
}

const DOW = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MON = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
// "Pzt 8 Ara"
export const dayLabel = (d: string) => `${DOW[isoDow(d) - 1]} ${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1]}`;
// Ekran okuyucu için uzun ad: "8 Aralık Pazartesi"
const DOW_LONG = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const MON_LONG = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const dayLong = (d: string) => `${Number(d.slice(8, 10))} ${MON_LONG[Number(d.slice(5, 7)) - 1]} ${DOW_LONG[isoDow(d) - 1]}`;

// x ekseninde yazılan günler: ilk gün, her pazartesi ve bugün (son gün). Çakışan yazıyı grafik piksel aralığıyla eler
// (trendCharts dayAxis); `gap` günden yakın pazartesi burada da düşürülebilir (varsayılan: düşürülmez).
export function dayTicks(days: string[], gap = 1): number[] {
  const n = days.length;
  if (!n) return [];
  const out = [0];
  days.forEach((d, k) => { if (k > 0 && k < n - 1 && isoDow(d) === 1 && k - out[out.length - 1] >= gap && n - 1 - k >= gap) out.push(k); });
  if (n > 1) out.push(n - 1);
  return out;
}

// Ekran okuyucu metni: her gün ve değeri; boş gün "kayıt yok" (rutinde "planlı adım yok"); bugün "bugün, gün bitmedi"
// (rutinde yüzde okunmaz: gün bitmeden oran yanıltır)
export function dailyAlt(title: string, unit: 'olay' | 'dk' | '%', days: string[], values: (number | null)[], today: string): string {
  const val = (v: number | null) => (v === null ? (unit === '%' ? 'planlı adım yok' : unit === 'dk' ? 'kayıt yok ya da süre yazılmamış' : 'kayıt yok') : unit === '%' ? `yüzde ${v}` : `${String(v).replace('.', ',')} ${unit === 'dk' ? 'dakika' : 'olay'}`);
  return `${title}, son ${days.filter((d) => d !== today).length} gün, günlük: ${days.map((d, k) => `${dayLong(d)}${d === today ? ' (bugün, gün bitmedi)' : ''}${d === today && unit === '%' && values[k] !== null ? '' : ` ${val(values[k])}`}`).join('; ')}.`;
}

// Yalnız rapor (§13.5). 28. günden itibaren haftalık görünüm, seyrek veride tek günlük şerit.
export function reportPreviousDays(today: string, start: string): string[] {
  const previous: string[] = [];
  if (start <= addDays(today, -2 * DAILY_DAYS)) return previous;
  const recentStart = addDays(today, -DAILY_DAYS);
  for (let d = start; d < recentStart; d = addDays(d, 1)) previous.push(d);
  return previous;
}

export function reportRows<T>(previous: T[], recent: T[]) {
  return previous.length
    ? [{ label: `Önceki ${previous.length} gün`, days: previous }, { label: 'Son 14 gün', days: recent }]
    : [{ label: '', days: recent }];
}
