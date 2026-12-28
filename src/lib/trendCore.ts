// Rapor 1 · Davranış trendi (ortak sozlesme/rapor.md §2–3, Aşama 1: bugünkü veri, müdahale işareti yok → R2a).
// Saf hesap: satırlar girer, ekranın, baskının ve aileye giden içeriğin okuduğu tek model çıkar (trendHtml.ts,
// trendShare.ts, screens/client/report). Metin kuralla yazılır, yapay zekâ yok. Testleri tests/trendReport.test.mjs.
import { occursOn, rated, isQuiet, mondayOf, addDays, isoDow, parseDate, MASTERY_RATE } from './metrics.ts';
import type { Task, Completion, DeclineReason } from './metrics.ts';
import { trDay, trMinutes } from './sessionCore.ts';
import { behaviorStrip, type BehaviorStrip } from './behaviorStrip.ts';
import { reportPreviousDays, dailyDays, behaviorDaily, routineDaily, isShort, behaviorDayCount, stepMarks, markCount, DAILY_DAYS, type StepMark } from './daily.ts';
import {
  andList, cap, cnt, Cnt, poss, possLoc, numCase, pctMove, nameCase, dayMonth, wordCase, half, one, roundHalfUp, q,
  routineGen, routineLoc, routineLocKi, routineNom, PARTS, PART_PL, PART_PL_LOC, PART_GEN, PART_EXAMPLE, partOfMinutes,
  DAY_NAMES, weekLabel, rangeText, longDate, type Part,
} from './trendText.ts';
import { byText, lowerTr } from './trCase.ts';

/* ---------- Girdi ---------- */

export type LogKind = 'frequency' | 'abc' | 'duration';
export type TBehavior = {
  id: string; title: string; strategies: string[]; parent_logging: boolean; log_types: LogKind[];
  description?: string | null;                                 // uzmanın gözlenebilir tanımı (rapor.md §14)
  started_at: string; archived: boolean; created_at: string;
  direction?: 'decrease' | 'increase';                          // Aşama 2 (§2.4); yoksa azaltılacak
  antecedent_options?: string[]; consequence_options?: string[];  // Aşama 2: uzmanın tetikleyici / sonuç listesi
};
export type TIncident = {
  behavior_id: string | null; occurred_at: string; count: number | null; duration_min: number | null;
  strategy: string | null; response: number | null; created_at: string;
  antecedent_choice?: string | null; consequence_choice?: string | null;   // Aşama 2: listeden seçim ya da "Diğer"
};
// Aşama 2 müdahale işareti (clinic_behavior_phases): başladığı gün, uzmanın verdiği ad, isteğe bağlı rutin adımı (R15)
export type TPhase = { behavior_id: string; starts_on: string; label: string; kind: 'intervention' | 'change'; task_id: string | null; task_ids?: string[] | null };
// Döneme bağlı adımlar: sunucu listeyi tutuyorsa (task_ids) o, tutmuyorsa tek adım (task_id)
export const phaseTaskIds = (p: { task_id: string | null; task_ids?: string[] | null }): string[] =>
  (p.task_ids?.length ? p.task_ids : p.task_id ? [p.task_id] : []);
// Sayısal hedef (rapor.md §15; clinic_report_targets): uzmanın bir hedef davranış, rutin ya da tek adım için yazdığı değer, art arda hafta ve gün
export type TTarget = {
  id: string; behavior_id: string | null; routine_id: string | null; task_id?: string | null; measure: LogKind | 'rate'; bound: 'max' | 'min';
  value: number; streak_weeks: number; review_on: string;
};
// Davranışın ana ölçümü (raporun haftalık değeri): sıklık > süre > yalnız ABC (haftalık olay sayısı)
// Birden çok türde ana değer: süre yalnız tek başına seçiliyse (rapor.md §2.3, 28 Aralık 2026). Olay sayısı her türde vardır; sonradan süre
// eklenince grafik geçmişini kaybetmez, süre Ayrıntı'da kalır.
export const mainKind = (kinds: readonly LogKind[]): LogKind => (kinds.includes('frequency') ? 'frequency' : kinds.includes('abc') ? 'abc' : kinds.includes('duration') ? 'duration' : 'abc');
export type TNoneDay = { behavior_id: string | null; day: string };
export type TTask = Task & { routine_id?: string | null; routine_title?: string | null };
export type TEvent = { task_id: string | null; day: string; event: string; actor: string; old_status: string | null; at: string };
export type TSession = { id: string; starts_at: string; status: string };
export type TrendInput = {
  today: string;            // Türkiye günü (YYYY-MM-DD)
  weeks: number;            // 4 · 8 · 12 · 16 · 26
  child: string;            // ebeveynin Moyo'da girdiği ad
  behaviors: TBehavior[];
  incidents: TIncident[];
  abc: { occurred_at: string; created_at?: string | null }[];   // eski davranış kaydı: yalnız sayısı yazılır
  tasks: TTask[];
  completions: Completion[];
  events: TEvent[] | null;  // completion_events; null = tablo yok (eski sunucu)
  actionDays?: string[];    // ebeveynin işlem günleri; verilmezse kayıtlardan (süzülmüş kayıtla kurulan raporda bütün kayıtlardan gelir)
  sessions: TSession[];     // bu paylaşımın seansları (yapılanlar ▲)
  strategyBehavior?: string | null;   // bölüm 4'te uzmanın seçtiği hedef davranış
  phases?: TPhase[] | null;           // Aşama 2; null / yok = tablo yok (müdahale işareti yok, R2a)
  days?: boolean;                     // "Gün" görünümü (kullanıcı kararı 15 Aralık 2026): son 14 gün, gün gün; buildDayView kurar
  noneDays?: TNoneDay[] | null;       // Aşama 2 "bugün olmadı"; null / yok = tablo yok
  targets?: TTarget[] | null;         // sayısal hedefler; null / yok = tablo yok (alan ve ek gizli)
};

export const TRACE_START = '2026-12-01';      // completion_events o günden beri (geçmiş doldurulmaz)
// NAP (Parker ve Vannest 2009, tek-denekli tasarımda örtüşmeme ölçüsü): her önce-sonra hafta çiftinde sonraki hafta hedef
// yönünde mi; eşitlik yarım sayılır. %50 değişim yok, %100 tam ayrışma. Rapor Ayrıntı'sında (12 Aralık 2026).
export function nap(A: number[], Z: number[], downGood: boolean): number | null {
  if (!A.length || !Z.length) return null;
  let w2 = 0;
  for (const a of A) for (const z of Z) w2 += (downGood ? z < a : z > a) ? 2 : z === a ? 1 : 0;
  return (w2 / (2 * A.length * Z.length)) * 100;
}
function napLine(A: number[], Z: number[], downGood: boolean, keep: (...xs: (string | number | null | undefined)[]) => void): string {
  const v = roundHalfUp(nap(A, Z, downGood) ?? 50), pairs = A.length * Z.length;
  keep(v, pairs);
  return `NAP %${v}: ${pairs} önce-sonra hafta çiftinden sonraki haftası hedef yönünde olanların payı (%50 fark yok, %100 tam ayrışma; eşitlik yarım sayılır).`;
}
// Muhafazakâr çift ölçüt (CDC; Fisher, Kelley ve Lomas 2003, JABA 36(3); scan R paketi cdc()): önceki dönemin ortalama ve
// en küçük kareler eğilim çizgileri sonraki döneme uzatılır, ikisi de beklenen yöne önceki dönemin 0,25 standart sapması kadar
// kaydırılır; sonraki dönemde iki çizginin de ötesinde kalan hafta sayısı tek yönlü binom testinde (p = ,5) p < ,05 ise değişim
// "sistematik" sayılır. Önceki dönemde zaten süren eğilimi değişim saymaz (ortanca farkının yapamadığı). Öneri motoru (13 Aralık 2026).
export type Cdc = { beyond: number; n: number; need: number; met: boolean; baseTrend: 'good' | 'bad' | 'flat' };
export function binomNeed(n: number, alpha = 0.05): number {
  // en küçük k: P(X ≥ k | n, 0,5) < alpha; yoksa n + 1 (ölçüt karşılanamaz)
  let tail = 0;
  const comb = (a: number, b: number) => { let c = 1; for (let i = 1; i <= b; i++) c = (c * (a - b + i)) / i; return c; };
  for (let k = n; k >= 0; k--) {
    const t = tail + comb(n, k) / 2 ** n;
    if (t >= alpha) return k + 1;
    tail = t;
  }
  return 0;
}
// ax, bz: değerlerin gerçek hafta sıraları (kayıtsız haftalar atlandığında eğilim takvime göre uzatılır); yoksa ardışık sayılır.
export function cdc(A: number[], B: number[], downGood: boolean, ax = A.map((_, i) => i), bz = B.map((_, j) => A.length + j)): Cdc | null {
  const a = A.length, n = B.length;
  if (a < 3 || !n) return null;
  const mx = ax.reduce((s, x) => s + x, 0) / a, my = A.reduce((s, x) => s + x, 0) / a;
  let sxy = 0, sxx = 0, ss = 0;
  A.forEach((y, i) => { const x = ax[i]; sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; ss += (y - my) ** 2; });
  const slope = sxx ? sxy / sxx : 0;
  const sd = Math.sqrt(ss / (a - 1));
  const shift = (downGood ? -1 : 1) * 0.25 * sd;
  let beyond = 0;
  B.forEach((y, j) => {
    const x = bz[j];
    const mean = my + shift, trend = my + slope * (x - mx) + shift;
    if (downGood ? y < mean && y < trend : y > mean && y > trend) beyond += 1;
  });
  const need = binomNeed(n);
  // önceki dönemin kendi eğilimi: dönem boyunca toplam değişim ortalamanın %20'sinden ve 1 birimden azsa yatay
  const total = slope * (ax[a - 1] - ax[0]);
  const flat = Math.abs(total) < 1 || (my > 0 && Math.abs(total) / my < 0.2);
  return { beyond, n, need, met: beyond >= need, baseTrend: flat ? 'flat' : (total < 0) === downGood ? 'good' : 'bad' };
}
function cdcLine(c: Cdc, r2: boolean, keep: (...xs: (string | number | null | undefined)[]) => void): string {
  keep(c.beyond, c.n, c.need);
  return `Değişim ölçütü (çift ölçüt, CDC): ${r2 ? 'müdahale sonrası' : 'son'} ${c.n} haftanın ${c.beyond} tanesi önceki dönemin ortalama ve eğilim çizgilerinin ötesinde; sistematik değişim için en az ${c.need} gerekir (${c.met ? 'karşılandı' : 'karşılanmadı'}).`;
}
// 2 hafta seçenekte yok (kullanıcı kararı 15 Aralık 2026 "veriye göre"): verisi en çok 2 hafta olan danışanda rapor kendiliğinden
// kısa görünümdür (TrendReport.short); uzun izlenen danışanın son 2 haftası Gelişim › Özet'in açılan kartında (buildTrend weeks: 2).
export const WEEK_OPTIONS = [4, 8, 12, 16, 26];   // 2 hafta: kısa dönem (kullanıcı isteği 12 Aralık 2026)
export const DEFAULT_WEEKS = 12;

/* ---------- Çıktı ---------- */

export type Dir = 'down' | 'up' | 'same' | 'few';
export type Tag = { dir: Dir; good: boolean | null; text: string };
export type WeekCol = { start: string; end: string; label: string };
export type Detail = { title?: string; lines: string[]; table?: { columns: string[]; rows: string[][]; note?: string } };
export type BehaviorCard = {
  id: string; title: string; kinds: LogKind[]; main: LogKind; unit: string;
  values: (number | null)[];           // haftalık değer (sıklık toplamı, ABC sayısı ya da süre ortancası); null = kayıt yok
  counts: (number | null)[] | null;    // süre davranışında haftalık olay sayısı
  hollow: boolean[]; sessions: boolean[];
  band: [number, number] | null;       // R4 başlangıç aralığı (yalnız uzman)
  bandRec: boolean;                    // aralık takvimin ilk 4 haftası değil, ilk 4 kayıtlı hafta
  medians: [number, number] | null;    // R2a ilk yarı / son yarı ortancası
  split: number | null;                // ilk yarının son haftasının indeksi (grafikte ortanca çizgileri)
  tag: Tag; result: 'good' | 'bad' | 'same' | 'few';
  // Bulgunun kanıt düzeyi (CDC): 'systematic' çift ölçüt karşılandı, 'tentative' yön var ama ölçüt karşılanmadı; null karşılaştırma yok
  evidence: 'systematic' | 'tentative' | null;
  evaluation: string[]; advice: string[]; details: Detail[]; family: string;
  r4: { side: 'above' | 'below'; k: number; since: number | null } | null;
  incidents: number;
  downGood: boolean;                   // Aşama 2 yön: false = artırılacak davranış (artış olumlu)
  // Aşama 2 müdahale işaretleri (pencere içinde, haftaya göre birleşik) ve dönem ortancaları (grafikte gri çizgi)
  phases: { index: number; label: string; starts_on: string; kind: 'intervention' | 'change'; task_id: string | null; task_ids: string[] }[];
  periods: { from: number; to: number; m: number }[];
  // Kısa dönem görünümü (§2.5, 14 Aralık 2026): izleme en çok 2 hafta sütunu kapsıyorsa (ya da haftalık grafik için 2 değer yoksa)
  // son 14 gün gün gün (bugün dahil); değilse null.
  // values: olay sayısı (süre türünde toplam dakika), null = kayıt yok. marks: aralıktaki müdahale başlangıçları. Yalnız grafik.
  daily: DailySeries | null;
  // Rapor standardı (rapor.md §14, 22 Aralık 2026): eylem planı, sayısal özet ve baskı bunları okur (reportPlan.ts)
  definition: string; logging: boolean; started: string;
  compared: { a: number[]; b: number[] } | null;   // karşılaştırılan iki dönemin haftalık değerleri
  cdc: Cdc | null; written: { n: number; total: number };   // written: strateji yazılan olay / bütün olaylar
  target: TTarget | null;              // bu davranışın sayısal hedefi; ölçüm ya da yön sonradan değiştiyse null (grafik ve plan kullanmaz)
  strip: BehaviorStrip;                // HD1: son 14 gün ↔ önceki 14 gün, gün şeridi (Özet kartı, pencere, Davranış menüsü, Hazırlık, hap)
  fresh: boolean;   // izleme pencerenin son iki hafta sütununda başladı (yeni konu): kısa görünüm ve "İlk izlenim" buna bakar
  r2: { label: string; index: number; a: number; b: number; m0: number; m1: number; p: number | null; dir: Dir; task_id: string | null; task_ids: string[]; kind: 'intervention' | 'change' } | null;
};
// count: kısa görünümün sayım satırı ("8 olay · 12 kayıtlı gün · 2 gün kayıt yok"; bugün sayılmaz). advice: kayıtsız gün için taslak
// Öneri (yalnız ekran; sıklık / ABC türünde ve ebeveyn kaydı açıkken).
export type DailySeries = { previous: BehaviorStrip['days']; days: string[]; values: (number | null)[]; sessions: boolean[]; marks: { index: number; label: string }[];
  count: { events: number; recorded: number; empty: number }; advice: string | null };
// daily: kısa dönemde (haftalık değeri en çok 2) TrendReport.dailyDays boyunca gün gün onay oranı; değilse null (§2.5)
export type RoutineLine = { id: string; title: string; rates: (number | null)[]; planned: number; style: 'solid' | 'dash' | 'dot' | 'dashdot'; adds: { week: number; step: string }[]; daily: (number | null)[] | null; addDays: { day: string; step: string }[];
  count: { a: number; p: number; days: number } | null; fresh: boolean;
  // G1 mini sütunları için sayılar (kullanıcı kararı 15 Aralık 2026): gün başına (dailyDays boyunca, günlükse) ve hafta başına onaylanan / planlı
  previous: { date: string; a: number; p: number }[];
  dayAP: { a: number; p: number; quiet?: boolean }[] | null; weekAP: { a: number; p: number; quiet?: boolean }[] };   // kısa görünüm: "26 / 36 adım-günü onaylandı · 9 planlı gün" (bugün hariç)
export type StepClass = 'Yerleşen' | 'Gelişen' | 'Desteğe ihtiyaç duyan' | 'Gerileyen' | 'Değişmedi';
export type StepRow = {
  id: string; title: string; routine: string; routineId: string; first: number | null; last: number | null; cls: StepClass | null;
  approved: number; planned: number; declined: number; rejected: number; pending: number; unmarked: number; undo: number | null;
  // Ekran gösterimi (kullanıcı kararları 15 Aralık 2026): rutini kısa görünümdeyse R2 gün gün işaret (TrendReport.dailyDays boyunca,
  // bugün dahil; sayım bugünsüz), değilse L1 haftalık oran (hafta sütunu başına onaylanan / planlı; planlı değilse null). Baskıda dambıl.
  previous: { date: string; mark: StepMark }[];
  marks: StepMark[] | null; markCount: { a: number; p: number } | null; weekRates: (number | null)[];
  weekAP: { a: number; p: number; quiet?: boolean }[];   // G1 haftalık sütunun dokunma metni ("5 / 7 gün")
};
export type RoutineSection = {
  lines: RoutineLine[]; hidden: RoutineLine[];
  order: string[];   // bütün rutin kimlikleri (seçili dönemden bağımsız): süren önce, eski başlayan önce; rutin renginin sırası (§16.1)
  evaluation: string[]; advice: string[];
  steps: StepRow[]; stepEvaluation: string[]; stepAdvice: string[];
  details: Detail[]; family: string[];
  // id, evaluation, advice: o rutinin kendi Bulgu / Öneri cümleleri (Gelişim › Özet'teki konu penceresi; 7 Aralık 2026)
  compare: { id: string; title: string; a: number | null; b: number | null; tag: Tag; mastered: boolean; diff: number | null; negRun: { h1: number; h2: number; toEnd: boolean; step: string | null } | null; evaluation: string[]; advice: string[] }[];
};
export type TimeSection = {
  enough: boolean; line: string | null; grid: number[][]; hot: boolean[][]; level: number[][]; total: number;
  evaluation: string[]; advice: string[]; family: string | null; details: Detail[];
  focus: { cluster: 'hafta içi' | 'hafta sonu'; part: Part; k: number } | null;
  // Eşik altında ekranda sayılı ısı haritası + taslak Bulgu / Öneri (yalnız ekran; baskıda `line`)
  early: { evaluation: string[]; advice: string[]; note: string } | null;
};
export type StrategyRow = { label: string; events: number; responded: number; positive: number; pct: number | null; tag: 'above' | 'below' | null; dim: boolean };
export type StrategySection = {
  line: string | null; behaviorId: string | null; behaviorTitle: string; choices: { id: string; title: string; n: number }[];
  rows: StrategyRow[]; general: number | null; evaluation: string[]; advice: string[]; family: string | null; details: Detail[];
  kit: KitSection | null;   // Aşama 2 bölüm 4b (yalnız uzman)
  // Eşik altında (strateji yazılı olay < 10) ekranda strateji başına sayı ("3 / 4 olumlu") + taslak Bulgu / Öneri; baskıda `line`
  early: { rows: StrategyRow[]; evaluation: string[]; advice: string[] } | null;
  // 4b hesaplanmıyorsa (hiçbir hedef davranışta tetikleyici / sonuç listesi yok) ekranda kısa bilgi notu; yönlendirme yok
  kitNote: string | null;
};
// Bölüm 4b · veri kiti (rapor.md §3.6, Aşama 2): tetikleyici listeden seçilince. Aileye gitmez.
export type KitPart = { line: string | null; evaluation: string[]; advice: string[]; details: Detail[]; foot: string };
export type KitTriggers = KitPart & { rows: { label: string; events: number; pct: number; dim: boolean }[]; total: number;
  early: { rows: { label: string; events: number }[]; chosen: number; evaluation: string[] } | null };   // eşik altı: "n / N olay" (yalnız ekran)
export type KitConsequence = KitPart & { phase: string; starts_on: string; na: number; nb: number; rows: { label: string; a: number | null; b: number | null; dim: boolean }[] };
// rest: 5 olaydan az kullanılan stratejiler tek satırda ('some' = başka satır da var, 'none' = hiçbiri 5'e ulaşmadı)
export type KitStateRow = { label: string; events: number; positive: number; pct: number | null; tag: 'above' | 'below' | null; rest: 'some' | 'none' | null };
export type KitState = { label: string; events: number; positive: number; pct: number | null; rows: KitStateRow[] };
export type KitStates = KitPart & { caption: string; groups: KitState[]; others: string[]; general: number | null };
export type KitSection = {
  behaviorId: string; behaviorTitle: string;
  triggers: KitTriggers | null; consequence: KitConsequence | null; states: KitStates | null;
  focus: { state: string; none: boolean } | null;   // olumlu tepki payı en düşük durum (bölüm 1 önerisi, R2 kartı 3)
};
// Özet ve öneriler (rapor.md §3.1): etiketli satırlar. parts sırayla okunur; section taşıyan parça o bölüme bağlantıdır.
export type DigestKey = 'good' | 'bad' | 'same' | 'few' | 'pattern' | 'session';
export type DigestPart = { text: string; section?: 1 | 2 | 3 | 4 };
export type DigestRow = { key: DigestKey; label: string; parts: DigestPart[] };
export const digestText = (r: DigestRow) => r.parts.map((p) => p.text).join('');
export type TrendReport = {
  weeks: WeekCol[]; n: number; start: string; end: string;
  title: string; period: string;
  span: { start: string; end: string; short: boolean };   // sayımların aralığı: kısa görünümde izlemenin başından düne, yoksa pencere
  adequacy: { badges: string[]; warnings: string[] };
  digest: DigestRow[]; family: string[];
  behaviors: BehaviorCard[]; emptyBehaviors: string[]; emptyAsk: number; noBehaviors: boolean;
  quiet: { id: string; title: string; measure: LogKind; bound: 'max' | 'min'; logging: boolean }[];   // dönemde kaydı olmayan etkin davranışlar (hedefi yine görünür)
  routines: RoutineSection | null;
  today: string;
  short: boolean;        // kısa görünüm: "Gün" görünümü ya da bütün konular yeni (izleme son iki hafta sütununda başladı) ve günlük
  mode: 'days' | 'weeks';
  requested: number;     // seçilen hafta sayısı; veri daha kısaysa n ona göre kısalır (en az 4; "Veri n hafta" notu)
  dailyDays: string[];   // rutinlerin kısa dönem görünümünün günleri (bugün dahil son 14 gün, rutin yeni başladıysa başladığı günden)
  dailySessions: boolean[];
  time: TimeSection | null;
  strategy: StrategySection | null;
  footer: { u: string; a: string };
  targets: TTarget[] | null;   // sayısal hedefler (yalnız uzman; aile içeriğine girmez); null = sunucuda tablo yok
  numbers: string[];   // aile yorumu sayı denetimi için izinli değerler (§3.7)
};

/* ---------- Ortak hesaplar ---------- */

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function theilSen(pts: [number, number][]): number {
  const sl: number[] = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) sl.push((pts[j][1] - pts[i][1]) / (pts[j][0] - pts[i][0]));
  return sl.length ? median(sl) : 0;
}
const days = (a: string, b: string) => Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 864e5);

// R1 penceresi (§2.1): bitiş dünden geriye ilk Pazar (dün Pazar ise dün), başlangıç N hafta önceki Pazartesi
export function trendWindow(today: string, weeks: number) {
  const y = addDays(today, -1);
  const end = isoDow(y) === 7 ? y : addDays(y, -isoDow(y));
  const start = addDays(end, -weeks * 7 + 1);
  const cols: WeekCol[] = Array.from({ length: weeks }, (_, i) => {
    const s = addDays(start, i * 7);
    return { start: s, end: addDays(s, 6), label: weekLabel(s, addDays(s, 6)) };
  });
  return { start, end, cols };
}

// Yön eşikleri (§2.4): sayıda ≥ 1 ve ≥ %20, sürede ≥ 1 dk ve ≥ %20, oranda ≥ 5 puan
export function countDir(a: number, b: number): Dir {
  const d = b - a;
  if (Math.abs(d) < 1) return 'same';
  if (a > 0 && Math.abs(d) / a < 0.2) return 'same';
  return d < 0 ? 'down' : 'up';
}
// Eşik karşılaştırması: yüzdeler kayan noktalı; tam eşikteki fark (%55 → %65 = 10) 9,999… çıkıp kaçmasın
export const atLeast = (x: number, limit: number) => x >= limit - 1e-9;
export const rateDir = (a: number, b: number): Dir => (!atLeast(Math.abs(b - a), 5) ? 'same' : b < a ? 'down' : 'up');
// Hedef davranışta azalma olumlu; rutinde artış olumlu
export function tagOf(dir: Dir, downGood: boolean): Tag {
  if (dir === 'few') return { dir, good: null, text: 'az veri' };
  if (dir === 'same') return { dir, good: null, text: '= Değişmedi' };
  const good = (dir === 'down') === downGood;
  return { dir, good, text: `${dir === 'down' ? '↓ Azaldı' : '↑ Arttı'} · ${good ? 'olumlu' : 'olumsuz'}` };
}
const goodWord = (good: boolean) => (good ? 'olumlu' : 'olumsuz');
const range = (xs: number[], fmt: (x: number) => string = (x) => half(x)) => {
  if (!xs.length) return '–';
  const lo = Math.min(...xs), hi = Math.max(...xs);
  return lo === hi ? fmt(lo) : `${fmt(lo)}–${fmt(hi)}`;
};
const pct = (a: number, b: number) => (b > 0 ? (a * 100) / b : null);
// Olumsuz yönde değişim (yöne göre): azaltılacak davranışta "daha sık kaydedildi / daha uzun sürdü", artırılacakta tersi
const moreText = (c: { main: LogKind; downGood: boolean }) => (c.main === 'duration'
  ? (c.downGood ? 'daha uzun sürdü' : 'daha kısa sürdü') : (c.downGood ? 'daha sık kaydedildi' : 'daha seyrek kaydedildi'));
const lowerFirst = (s: string) => (s ? lowerTr(s.charAt(0)) + s.slice(1) : s);
// "{müdahale adı} {eklendikten/başladıktan}" (rapor.md §3.1 Ö2, §3.2 aile): adı zaten "… eklendi / başladı" ise ek ona uyar;
// rutin adımına bağlı işaret "eklendikten", öteki "başladıktan"
export function afterPhase(p: { label: string; task_id: string | null }): string {
  const m = p.label.match(/^(.*\S)\s+(eklendi|başladı)$/i);
  if (m) return `${m[1]} ${lowerTr(m[2]) === 'eklendi' ? 'eklendikten' : 'başladıktan'}`;
  return `${p.label} ${p.task_id ? 'eklendikten' : 'başladıktan'}`;
}
const pctTxt = (x: number | null) => (x === null ? '—' : `%${roundHalfUp(x)}`);
// R15 gün bölümü sözcükleri (adımın hatırlatma saatinden; saat yoksa "gün")
const PART_NOM: Record<Part | 'gün', string> = { sabah: 'sabah', öğle: 'öğle', akşam: 'akşam', gece: 'gece', gün: 'gün' };
const PART_PLN: Record<Part | 'gün', string> = { sabah: 'sabahlar', öğle: 'öğleler', akşam: 'akşamlar', gece: 'geceler', gün: 'günler' };
const PART_PLLOC: Record<Part | 'gün', string> = { sabah: 'sabahlarda', öğle: 'öğlelerde', akşam: 'akşamlarda', gece: 'gecelerde', gün: 'günlerde' };
const PART_PLACC: Record<Part | 'gün', string> = { ...PART_PL, gün: 'günleri' };
const rate2 = (a: number, b: number) => (b > 0 ? (a / b).toFixed(2).replace('.', ',') : '—');
// "%32'si", "%30'u" (iyelik)
const pctPoss = (x: number) => { const n = roundHalfUp(x); return n >= 10 ? `%${poss(n)}` : `%${n}'${['ı', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n]}`; };
const OTHER = 'Diğer';
export const KIT_NOTE = 'Bu hedef davranış için hesaplanmıyor: tetikleyici ve sonuç listesi tanımlı değil. Listeler kayıt türünde ABC seçiliyken tanımlanır.';   // rapor.md §13.6
// Strateji tablosunun iki toplama satırı; strateji adı değildir
const NOT_WRITTEN = 'Strateji yazılmadı', OFF_LIST = 'Diğer (listede yok)';
const isStrategy = (label: string) => label !== NOT_WRITTEN && label !== OFF_LIST;
const strategyOf = (b: TBehavior, i: TIncident) => { const s = (i.strategy ?? '').trim(); return !s ? NOT_WRITTEN : b.strategies.includes(s) ? s : OFF_LIST; };
const choiceOf = (s: string | null | undefined) => { const t = (s ?? '').trim(); return t || null; };

/* ---------- Gün görünümü ve veri süresi (kullanıcı kararları 15 Aralık 2026) ---------- */

// Haftalık görünüm en az 4 haftalık (28 tam gün) veriyle açılır; "Gün" görünümünde yalnız verisi 4 haftadan az konular listelenir.
export const WEEKLY_MIN_DAYS = 28;
const startOf = (xs: string[]) => [...xs].sort()[0] ?? null;
// Şu an izlenen konular: arşivlenmemiş hedef davranışlar ve son 4 haftada (bugün dahil) planlı günü olan adımlar
function currentTopics(r: Pick<TrendInput, 'today' | 'behaviors' | 'tasks'>) {
  const from = addDays(r.today, -WEEKLY_MIN_DAYS);
  const behaviors = r.behaviors.filter((b) => !b.archived);
  const tasks = r.tasks.filter((t) => { for (let d = from; d <= r.today; d = addDays(d, 1)) if (occursOn(t, d)) return true; return false; });
  // rutinin başlangıcı: o rutinin bütün adımlarının en eskisi (eski rutine yeni eklenen adım rutini "yeni" yapmaz); rutin dışı adım tek tek
  const groupStart = new Map<string, string>();
  for (const t of r.tasks) if (t.routine_id) { const s0 = groupStart.get(t.routine_id); if (!s0 || t.start_date < s0) groupStart.set(t.routine_id, t.start_date); }
  const taskStart = (t: TTask) => (t.routine_id ? groupStart.get(t.routine_id)! : t.start_date);
  return { behaviors, tasks, taskStart };
}
// Aile sürümünde kısa rapor (rapor.md §17): ilk 4 ve son 4 hafta ayrı dönemler değilse adımlar bütün dönemin tek oranıyla
// gösterilir, strateji bölümü gitmez. 5'ten az planlı günde oran yazılmaz.
export const familyShort = (t: Pick<TrendReport, 'n'>) => t.n < 8;
export function stepWhole(s: Pick<StepRow, 'weekAP'>): number | null {
  const a = s.weekAP.reduce((x, w) => x + w.a, 0), p = s.weekAP.reduce((x, w) => x + w.p, 0);
  return p >= 5 ? (a / p) * 100 : null;
}
// Verinin süresi: şu an izlenen konuların en eskisinden düne kadar tam gün (bugün sayılmaz)
export function dataAge(r: Pick<TrendInput, 'today' | 'behaviors' | 'tasks'>): { days: number; weeklyOk: boolean; left: number } {
  const c = currentTopics(r);
  const first = startOf([...c.behaviors.map((b) => trDay(b.started_at)), ...c.tasks.map(c.taskStart)]);
  const d = first ? Math.max(0, days(first, r.today)) : 0;
  return { days: d, weeklyOk: d >= WEEKLY_MIN_DAYS, left: Math.max(0, WEEKLY_MIN_DAYS - d) };
}
// Haftalık pencere verinin süresine göre kısalır (en az 4 hafta, en çok seçilen); veri yoksa seçilen
function trackedWeeks(r: TrendInput): number {
  const N0 = r.weeks;
  const c = currentTopics(r);
  const first = startOf([...c.behaviors.map((b) => trDay(b.started_at)), ...c.tasks.map(c.taskStart)]);
  if (!first) return N0;
  const w0 = trendWindow(r.today, N0);
  const k = w0.cols.findIndex((col) => col.end >= first);
  const tracked = k < 0 ? N0 : N0 - k;
  return Math.max(Math.min(4, N0), Math.min(N0, tracked));
}
// "Gün" görünümü: son 14 gün, gün gün. Bütün konular az verili ise rapor tamdır; değilse yalnız verisi 4 haftadan az konular
// listelenir (partial: zaman, strateji ve veri kiti bölümleri ile "Aileye gönder" gösterilmez). Az verili konu yoksa trend null.
export function buildDayView(r0: Omit<TrendInput, 'weeks'>): { trend: TrendReport | null; partial: boolean } {
  const r = { ...r0, tasks: markQuiet(r0) };   // süzmeden önce: kayıtsız hafta bütün kayıtlardan belirlenir
  const c = currentTopics(r);
  const low = (start: string) => days(start, r.today) < WEEKLY_MIN_DAYS;
  const lowB = c.behaviors.filter((b) => low(trDay(b.started_at)));
  const lowT = c.tasks.filter((t) => low(c.taskStart(t)));
  if (lowB.length === c.behaviors.length && lowT.length === c.tasks.length) return { trend: buildTrend({ ...r, weeks: 2, days: true }), partial: false };
  if (!lowB.length && !lowT.length) return { trend: null, partial: true };
  const ids = new Set(lowB.map((b) => b.id));
  return {
    // işlem günleri bütün kayıtlardan: süzülen konunun kaydı da ebeveynin o gün uygulamada olduğunu gösterir (0 ile "kayıt yok" ayrımı)
    trend: buildTrend({ ...r, weeks: 2, days: true, actionDays: [...parentActionDays(r)], behaviors: lowB, tasks: lowT, abc: [],
      incidents: r.incidents.filter((i) => !!i.behavior_id && ids.has(i.behavior_id)),
      phases: r.phases ? r.phases.filter((x) => ids.has(x.behavior_id)) : r.phases,
      noneDays: r.noneDays ? r.noneDays.filter((x) => !!x.behavior_id && ids.has(x.behavior_id)) : r.noneDays,
      strategyBehavior: r.strategyBehavior && ids.has(r.strategyBehavior) ? r.strategyBehavior : null }),
    partial: true,
  };
}

// Ebeveynin uygulamada işlem yaptığı günler (rapor.md §2.3): olay, davranış kaydı, inceleme, durum değişikliği, "bugün olmadı"
export function parentActionDays(r: Omit<TrendInput, 'weeks'>): Set<string> {
  const action = new Set<string>();
  for (const i of r.incidents) action.add(trDay(i.created_at));
  for (const a of r.abc) if (a.created_at) action.add(trDay(a.created_at));
  for (const c of r.completions) if (c.reviewed_at) action.add(trDay(c.reviewed_at));
  for (const e of r.events ?? []) if (e.actor === 'parent') action.add(trDay(e.at));
  for (const d of r.noneDays ?? []) action.add(d.day);   // Aşama 2 "bugün olmadı": işaretlenen gün sayılır (§2.3)
  return action;
}

// Kayıtsız haftalar (pazartesileri): bitmiş hafta, ebeveynin o hafta işlemi yok ve o haftanın adımlarında ebeveyn kararı da yok
// (pazarın adımı pazartesi onaylanabilir). Süren hafta kayıtsız sayılmaz.
export function quietWeeks(r: Omit<TrendInput, 'weeks'>): Set<string> {
  const out = new Set<string>();
  if (!r.tasks.length) return out;
  const live = new Set([...parentActionDays(r)].map(mondayOf));
  for (const c of r.completions) if (c.status === 'approved' || c.status === 'rejected' || c.status === 'retry') live.add(mondayOf(c.date));
  const first = mondayOf(r.tasks.map((t) => t.start_date).sort()[0]);
  const oldest = mondayOf(addDays(r.today, -52 * 7));
  for (let m = first > oldest ? first : oldest; addDays(m, 6) < r.today; m = addDays(m, 7)) if (!live.has(m)) out.add(m);
  return out;
}
export function markQuiet(r: Omit<TrendInput, 'weeks'>): TTask[] {
  if (r.tasks.every((t) => t.quiet)) return r.tasks;
  const quiet = quietWeeks(r);
  return r.tasks.map((t) => (t.quiet ? t : { ...t, quiet }));
}

/* ---------- Model ---------- */

export function buildTrend(r0: TrendInput): TrendReport {
  const r = { ...r0, tasks: markQuiet(r0) };
  const daysMode = !!r.days;
  // Seçilen dönem verinin süresinden uzunsa grafik yalnız veri olan haftaları gösterir (kullanıcı kararı 15 Aralık 2026):
  // pencere ilk konunun başladığı haftaya kadar kısalır, en az 4 hafta. Gün görünümünde pencere 2 hafta sütunu.
  const N = daysMode ? 2 : trackedWeeks(r);
  const w = trendWindow(r.today, N);
  const inWin = (d: string) => d >= w.start && d <= w.end;
  const weekOf = (d: string) => Math.floor(days(w.start, d) / 7);
  const numbers = new Set<string>();
  const keep = (...xs: (string | number | null | undefined)[]) => { for (const x of xs) if (x !== null && x !== undefined) numbers.add(String(x)); };

  // Ebeveyn işlem günü (§2.3) ve eksik kayıt haftası (< 4 işlem günü)
  const action = r.actionDays ? new Set(r.actionDays) : parentActionDays(r);
  const actionDays = [...action].filter(inWin);
  const perWeekAction = w.cols.map((c) => actionDays.filter((d) => d >= c.start && d <= c.end).length);
  const hollow = perWeekAction.map((n) => n < 4);
  const hollowCount = hollow.filter(Boolean).length;
  const sessionWeeks = w.cols.map((c) => r.sessions.some((s) => s.status === 'done' && trDay(s.starts_at) >= c.start && trDay(s.starts_at) <= c.end));
  // Kısa dönem görünümü (§2.5): gün gün seri; izleme başladığı günden (en az 7, en çok 14 gün), bugün dahil
  const sessionOn = (d: string) => r.sessions.some((s) => s.status === 'done' && trDay(s.starts_at) === d);
  // Yeni konu: izleme pencerenin son iki hafta sütununda başladı (Gelişim › Özet'teki 2 haftalık pencerede eski konu yeni sayılmaz)
  const fresh = (startDay: string) => startDay >= w.cols[Math.max(0, N - 2)].start;
  function dailyOf(b: TBehavior, main: LogKind): DailySeries {
    const start = trDay(b.started_at);
    const days = dailyDays(r.today, start);
    const incs = r.incidents.filter((i) => i.behavior_id === b.id).map((i) => ({ day: trDay(i.occurred_at), count: i.count, duration_min: i.duration_min }));
    const marks = (r.phases ?? []).filter((p) => p.behavior_id === b.id && days.includes(p.starts_on))
      .map((p) => ({ index: days.indexOf(p.starts_on), label: p.label })).sort((a, b2) => a.index - b2.index);
    const count = behaviorDayCount(main, incs, action, days, r.today, start);
    // Taslak Öneri (Koordinatör onayı bekliyor): kayıtsız gün olay olmadı mı, kaydedilmedi mi; süre türünde boş gün süresiz olay da olabilir
    const advice = main !== 'duration' && b.parent_logging && count.empty > 0
      ? `Kayıt olmayan ${cnt(count.empty)} günü aileye sorun: olay olmadıysa "Bugün olmadı" işaretlenebilir.` : null;
    const earlier = reportPreviousDays(r.today, start);
    const previous = behaviorDaily(main, incs, action, earlier, start).map((v, k) => ({ date: earlier[k], v }));
    return { previous, days, values: behaviorDaily(main, incs, action, days, start), sessions: days.map(sessionOn), marks, count, advice };
  }

  const active = r.behaviors.filter((b) => !b.archived).sort((a, b) => byText(a.created_at, b.created_at));
  const winInc = r.incidents.filter((i) => inWin(trDay(i.occurred_at)));
  // Kısa görünüm (kullanıcı kararı 15 Aralık 2026, "veriye göre"): bütün konular pencerenin son iki hafta sütununda başladıysa
  // rapor izlemenin başladığı günden düne kadar anlatılır (dönem, rozetler, zaman, strateji, kit); haftalık hesaplar aynı kalır.
  // Son hafta sütunu geçen pazarda biter; kısa görünüm düne kadar gider: bu hafta başlayan konu da sayılır (yoksa rozet "beş olay",
  // bölüm "bu dönemde kayıt yok" der).
  const yday = addDays(r.today, -1);
  const plannedUntil = (end: string) => r.tasks.filter((t) => { for (let d = w.start; d <= end; d = addDays(d, 1)) if (occursOn(t, d)) return true; return false; });
  const recentSteps = plannedUntil(yday);
  const shortView = daysMode || (active.length + recentSteps.length > 0 && active.every((b) => fresh(trDay(b.started_at))) && recentSteps.every((t) => fresh(t.start_date)));
  const winSteps = shortView ? recentSteps : plannedUntil(w.end);
  const first14 = addDays(r.today, -DAILY_DAYS);
  const minStart = [...active.map((b) => trDay(b.started_at)), ...winSteps.map((t) => t.start_date)].sort()[0] ?? first14;
  const spanStart = shortView ? (minStart > first14 ? minStart : first14) : w.start;
  const spanEnd = shortView ? yday : w.end;
  const spanDays = Math.max(1, days(spanStart, spanEnd) + 1);
  const spanInc = shortView ? r.incidents.filter((i) => { const d = trDay(i.occurred_at); return d >= spanStart && d <= spanEnd; }) : winInc;
  const inSpan = (d: string) => d >= spanStart && d <= spanEnd;
  const linked = spanInc.filter((i) => i.behavior_id && active.some((b) => b.id === i.behavior_id));

  // Bir hedef davranışın olay sayısı: sıklıkta ebeveynin yazdığı sayıların toplamı, öteki türlerde kayıt
  const eventsOf = (b: TBehavior, xs: TIncident[]) => (mainKind(b.log_types) === 'frequency' ? xs.reduce((t, i) => t + (i.count ?? 1), 0) : xs.length);

  /* --- Bölüm 1 · Hedef davranışlar --- */
  const cards: BehaviorCard[] = [];
  const emptyBehaviors: string[] = [];
  let emptyAsk = 0;   // kaydı olabilecekken olmayanlar: dönem bitmeden en az bir hafta izlenmiş, ebeveyn kaydı açık
  for (const b of active) {
    const inc = winInc.filter((i) => i.behavior_id === b.id);
    if (!inc.length && !(shortView && spanInc.some((i) => i.behavior_id === b.id))) {
      // Aile "Bugün olmadı" işaretlediyse kayıt vardır, olay yoktur
      const from = trDay(b.started_at);
      if (from > spanEnd) { emptyBehaviors.push(`${b.title}: ${nameCase(dayMonth(from), 'loc')} eklendi; bu dönem ${nameCase(dayMonth(spanEnd), 'loc')} bitiyor`); continue; }
      const none = new Set((r.noneDays ?? []).filter((x) => x.behavior_id === b.id && inSpan(x.day)).map((x) => x.day)).size;
      emptyBehaviors.push(none ? `${b.title}: bu dönemde olay yazılmadı; ${none} gün "Bugün olmadı" işaretli` : `${b.title}: bu dönemde kayıt yok${b.parent_logging ? '' : ' · Ebeveyn kaydı kapalı'}`);
      if (!none && b.parent_logging && days(from, spanEnd) >= 6) emptyAsk++;
      continue;
    }
    cards.push(behaviorCard(b, inc));
  }

  function behaviorCard(b: TBehavior, inc: TIncident[]): BehaviorCard {
    const kinds = b.log_types.length ? b.log_types : ['abc' as LogKind];
    const main: LogKind = mainKind(kinds);
    const isDur = main === 'duration';
    const unit = isDur ? 'dakika' : 'olay';
    // Yön (§2.4, Aşama 2): azaltılacak davranışta azalma, artırılacak davranışta artış olumlu; alan yoksa azaltılacak
    const downGood = b.direction !== 'increase';
    const goodDir: Dir = downGood ? 'down' : 'up';
    const badSide: 'above' | 'below' = downGood ? 'above' : 'below';
    const startDay = trDay(b.started_at) < w.start ? w.start : trDay(b.started_at);
    const first = Math.max(0, weekOf(startDay));
    const byWeek = w.cols.map((c) => inc.filter((i) => { const d = trDay(i.occurred_at); return d >= c.start && d <= c.end; }));
    // Ebeveynin hiç işlem yapmadığı ve olay yazılmayan hafta kayıtsızdır (null), 0 olay değildir: gün görünümüyle aynı kural (rapor.md §14.2)
    const blank = byWeek.map((xs, k) => k < first || (!xs.length && perWeekAction[k] === 0));
    const values = byWeek.map((xs, k) => {
      if (blank[k]) return null;
      if (main === 'frequency') return xs.reduce((s, i) => s + (i.count ?? 1), 0);
      if (main === 'abc') return xs.length;
      const ds = xs.map((i) => i.duration_min).filter((x): x is number => x !== null && x !== undefined);
      return ds.length ? median(ds) : null;
    });
    const counts = isDur ? byWeek.map((xs, k) => (blank[k] ? null : xs.length)) : null;
    const valid = values.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0);
    const vv = valid.map((k) => values[k] as number);
    values.forEach((v) => keep(v === null ? null : half(v)));
    counts?.forEach((v) => keep(v));
    const n = valid.length;
    // Son dört değer son dört takvim haftası değilse (arada kayıtsız hafta) metin bunu söyler
    const rec4 = n >= 4 && valid[n - 4] !== N - 4 ? 'kayıtlı ' : '';
    const fmt = (x: number) => (isDur ? `${half(x)} dakika` : half(x));
    const fmtTo = (x: number) => (isDur ? `${half(x)} dakikaya` : numCase(half(x), 'dat'));
    const moved = (d: string) => (d === 'down' ? (isDur ? 'kısaldı' : 'düştü') : (isDur ? 'uzadı' : 'çıktı'));
    const measure = isDur ? 'olay başına süre' : 'olay sayısının';
    const measureNom = isDur ? 'olay başına süre' : 'olay sayısı';
    const evaluation: string[] = [];
    const advice: string[] = [];
    const lines: string[] = [];          // Ayrıntı satırları (seyir, ilk değişim, örtüşmeyen hafta, müdahale …)
    let dir: Dir = 'few';
    let medians: [number, number] | null = null;
    let split: number | null = null;
    let h = 0, recA = '', recB = '';     // yarılar takvimde bitişik değilse "kayıtlı" yazılır
    let ka: number[] = [], kz: number[] = [];      // o değerlerin hafta sıraları
    let before: number[] = [], after: number[] = [];   // karşılaştırılan iki dönemin haftalık değerleri (R2a: ilk / son yarı)

    // Müdahale işaretleri (Aşama 2): pencere içindekiler grafikte; aynı haftadaki adlar birleşir ("A · B", ≤ 60)
    const allPh = (r.phases ?? []).filter((p) => p.behavior_id === b.id).sort((x, y) => byText(x.starts_on, y.starts_on));
    const inPh = allPh.filter((p) => inWin(p.starts_on) && weekOf(p.starts_on) > 0);
    const merged: BehaviorCard['phases'] = [];
    for (const p of inPh) {
      const k = weekOf(p.starts_on);
      const last = merged[merged.length - 1];
      const ids = phaseTaskIds(p);
      if (last && last.index === k) {
        last.label = `${last.label} · ${p.label}`.slice(0, 60);
        last.task_ids = [...new Set([...last.task_ids, ...ids])];
        last.task_id = last.task_ids[0] ?? null;
      } else merged.push({ index: k, label: p.label, starts_on: p.starts_on, kind: p.kind, task_id: ids[0] ?? null, task_ids: ids });
    }
    // Dönemler: işaret haftalarıyla bölünür (işaretin haftası sonraki döneme girer)
    const bounds = [0, ...merged.map((p) => p.index), N];
    const segs = bounds.slice(0, -1).map((a, i) => ({ from: a, to: bounds[i + 1] - 1 }));
    const segVals = (s: { from: number; to: number }) => valid.filter((k) => k >= s.from && k <= s.to).map((k) => values[k] as number);
    // R2: en son işaret, önceki döneminde en az 3, kendi döneminde en az 5 haftalık kayıtla
    let r2: BehaviorCard['r2'] = null;
    for (let i = merged.length - 1; i >= 0; i--) {
      const a = segVals(segs[i]), z = segVals(segs[i + 1]);
      if (a.length >= 3 && z.length >= 5) {
        const m0 = median(a), m1 = median(z);
        r2 = { label: merged[i].label, index: merged[i].index, a: a.length, b: z.length, m0, m1, p: m0 >= 2 ? (Math.abs(m1 - m0) / m0) * 100 : null,
          dir: countDir(m0, m1), task_id: merged[i].task_id, task_ids: merged[i].task_ids, kind: merged[i].kind };
        before = a; after = z;
        const inSeg = (g: { from: number; to: number }) => valid.filter((k) => k >= g.from && k <= g.to);
        ka = inSeg(segs[i]); kz = inSeg(segs[i + 1]);
        break;
      }
    }
    const periods: BehaviorCard['periods'] = merged.length
      ? segs.map((s) => { const xs = segVals(s); return xs.length ? { from: s.from, to: s.to, m: median(xs) } : null; }).filter((x): x is NonNullable<typeof x> => !!x)
      : [];

    if (r2) {
      dir = r2.dir;
      keep(r2.a, r2.b, half(r2.m0), half(r2.m1), r2.p === null ? null : roundHalfUp(r2.p));
      const good = (dir === 'down') === downGood;
      evaluation.push(dir === 'same'
        ? `Haftalık ${measure} ortancası ${fmt(r2.m0)} ve ${fmt(r2.m1)}: belirgin değişim yok.`
        : `Haftalık ${measure} ortancası müdahale öncesi ${r2.a} haftada ${fmt(r2.m0)} iken müdahale sonrası ${r2.b} haftada ${fmtTo(r2.m1)} ${moved(dir)} (${r2.p === null ? '' : `%${roundHalfUp(r2.p)} ${dir === 'down' ? (isDur ? 'kısalma' : 'azalma') : (isDur ? 'uzama' : 'artış')}; `}${goodWord(good)} yönde).`);
    } else if (shortView) {
      // Kısa görünüm (15 Aralık 2026): ilk hafta çoğu zaman yarım olduğu için haftalık karşılaştırma yanıltır;
      // cümle sayım satırıyla aynı aralıktan (izlemenin başladığı günden düne kadar).
      const dc = dailyOf(b, main).count, dd = dc.recorded + dc.empty;
      keep(dd, dc.events);
      evaluation.push(`${fresh(trDay(b.started_at)) ? `İlk kayıtlar: ${cnt(dd)} günde` : `Son ${cnt(dd)} günde`} ${cnt(dc.events)} olay. Eğilim için en az 6 haftalık kayıt gerekir.`);
    } else if (n < 6) {
      // Kısa veri (kullanıcı isteği 12 Aralık 2026): karşılaştırma yerine kademeli ön bilgi; yön ve renk yok.
      // 1 hafta "İlk izlenim", 2–5 hafta "Erken sinyal" (WWC: bir evrede en az 3, çekincesiz 5 ölçüm).
      const shown = vv.slice(-4);
      keep(n, 6 - n, ...shown.map((x) => half(x)));
      evaluation.push(n <= 1
        ? `İlk kayıtlar: ${n ? `ilk haftada haftalık ${measureNom} ${fmt(vv[0])}` : 'henüz tam hafta kaydı yok'}. Eğilim için en az 6 haftalık kayıt gerekir.`
        : `İlk kayıtlar: son ${cnt(shown.length)} haftada haftalık ${measureNom} ${shown.map((x) => fmt(x)).join(' → ')}. Eğilim için ${cnt(6 - n)} hafta daha kayıt gerekir.`);
    } else {
      h = Math.floor(n / 2);
      before = vv.slice(0, h); after = vv.slice(n - h); ka = valid.slice(0, h); kz = valid.slice(n - h);
      recA = ka[h - 1] !== h - 1 ? 'kayıtlı ' : '';   // grafiğin ilk haftaları boşsa (geç başlayan izleme) da yazılır
      recB = kz[0] !== N - h ? 'kayıtlı ' : '';
      const m0 = median(before), m1 = median(after);
      medians = [m0, m1]; split = valid[h - 1];
      dir = countDir(m0, m1);
      keep(h, half(m0), half(m1));
      evaluation.push(dir === 'same'
        ? `Haftalık ${measure} ortancası ${fmt(m0)} ve ${fmt(m1)}: belirgin değişim yok.`
        : `Haftalık ${measure} ortancası ilk ${h} ${recA}haftada ${fmt(m0)} iken son ${h} ${recB}haftada ${fmtTo(m1)} ${moved(dir)} (${goodWord((dir === 'down') === downGood)} yönde).`);
    }
    const compared = !!r2 || n >= 6;
    // R4 başlangıç aralığı (≥ 8 hafta): son 4 haftanın en az 3'ü ilk 4 haftanın aralığı dışında
    let band: [number, number] | null = null, bandRec = false;
    let r4: BehaviorCard['r4'] = null;
    if (n >= 8) {
      const base = vv.slice(0, 4); const lo = Math.min(...base), hi = Math.max(...base);
      band = [lo, hi]; bandRec = valid[3] !== 3;
      const last = vv.slice(n - 4);
      const above = last.filter((x) => x > hi).length, below = last.filter((x) => x < lo).length;
      if (above >= 3 || below >= 3) {
        const side = above >= 3 ? 'above' : 'below';
        let since: number | null = null;
        for (let j = 4; j < n; j++) {
          const out = (x: number) => (side === 'above' ? x > hi : x < lo);
          if (!out(vv[j])) continue;
          const next = vv.slice(j + 1, j + 4);
          if (next.filter(out).length >= Math.min(2, next.length)) { since = valid[j] + 1; break; }
        }
        r4 = { side, k: side === 'above' ? above : below, since };
        keep(r4.k, since);
        evaluation.push(`Son 4 ${rec4}haftanın ${poss(r4.k)} başlangıç aralığının ${side === 'above' ? 'üstünde' : 'altında'}.`);
      }
    }
    // Süre eki: süre davranışında olay sayısı da eşiği aşarak değişti (R2'de önce / sonra, R2a'da ilk / son yarı)
    if (isDur && counts && compared) {
      const cOf = (ks: number[]) => ks.map((k) => counts[k] as number);
      const c0 = r2 ? cOf(valid.filter((k) => k < r2!.index)).slice(-r2.a) : cOf(valid.slice(0, h));
      const c1 = r2 ? cOf(valid.filter((k) => k >= r2!.index)).slice(0, r2.b) : cOf(valid.slice(n - h));
      const cd = c0.length && c1.length ? countDir(median(c0), median(c1)) : 'same';
      if (cd === 'down' || cd === 'up') {
        evaluation.push(`Haftalık olay sayısının ortancası da ${numCase(half(median(c0)), 'abl')} ${numCase(half(median(c1)), 'dat')} ${cd === 'down' ? 'düştü' : 'çıktı'}.`);
        keep(half(median(c0)), half(median(c1)));
      }
    }
    // R3 seyir: R2'de müdahale öncesi ve sonrası ayrı, yoksa bütün dönem
    const slopeOf = (ks: number[], xs: number[]) => theilSen(ks.map((k, j) => [k, xs[j]] as [number, number]));
    const flatOf = (sl: number, xs: number[], ks: number[]) => {
      const span = xs.length < 2 ? 0 : ks[ks.length - 1] - ks[0];   // gerçek hafta aralığı
      const m = xs.length ? median(xs) : 0;
      return xs.length < 2 || Math.abs(sl * span) < 1 || (m > 0 && Math.abs(sl * span) / m < 0.2);
    };
    const word = (sl: number, flat: boolean) => (flat ? 'yatay' : sl < 0 ? 'azalma eğilimi' : 'artış eğilimi');
    let slope: number, flat: boolean, trend: string | null;
    if (r2) {
      const sa = slopeOf(ka, before), sz = slopeOf(kz, after);
      slope = sz; flat = flatOf(sz, after, kz);
      trend = `Seyir: müdahale öncesinde ${word(sa, flatOf(sa, before, ka))}; sonrasında ${word(sz, flat)} (haftada yaklaşık ${one(Math.abs(sz))} ${unit})${n < 12 ? ' (erken)' : ''}.`;
    } else {
      slope = slopeOf(valid, vv); flat = flatOf(slope, vv, valid);
      trend = n >= 6 ? `Seyir: dönem boyunca ${word(slope, flat)} (haftada yaklaşık ${one(Math.abs(slope))} ${unit})${n < 12 ? ' (erken)' : ''}.` : null;
    }
    keep(one(Math.abs(slope)));

    const bad = (r4?.side === badSide) || (compared && dir !== 'same' && dir !== 'few' && dir !== goodDir);
    const good = !bad && dir === goodDir;
    const result: BehaviorCard['result'] = !compared ? 'few' : bad ? 'bad' : good ? 'good' : 'same';
    // R4 tek başına (ortanca farkı eşik altı): etiket "arttı" demez, aralığın dışında olduğunu söyler
    const tag: Tag = result === 'bad' && dir !== (downGood ? 'up' : 'down')
      ? (downGood ? { dir: 'up', good: false, text: '↑ Başlangıç aralığının üstünde · olumsuz' } : { dir: 'down', good: false, text: '↓ Başlangıç aralığının altında · olumsuz' })
      : tagOf(dir, downGood);
    const sustained = !flat && (slope < 0) === downGood;   // seyir olumlu yönde sürüyor
    const change = downGood ? 'Artış' : 'Azalma';
    // Kanıt düzeyi (CDC, en az 3 + 5 hafta; WWC evre ölçüsü): yön olumluysa olumlu yönde, olumsuzsa olumsuz yönde sınanır.
    // Sistematik değilse olumlu Bulgu çekinceyle yazılır ve "sürdürün" önerisi izlemeyle birlikte gelir. Olumsuz bulgu çekincesiz
    // kalır (ölçüt yalnız Ayrıntı'da): kötüleşmeyi geç fark etmek, iyileşmeyi geç onaylamaktan pahalıdır.
    const cdcRes = compared && (dir === 'down' || dir === 'up') && after.length >= 5 ? cdc(before, after, dir === 'down', ka, kz) : null;
    const evidence: BehaviorCard['evidence'] = cdcRes ? (cdcRes.met ? 'systematic' : 'tentative') : null;
    if (cdcRes && !cdcRes.met && result === 'good') {
      keep(cdcRes.beyond, cdcRes.n, cdcRes.need);
      const what = isDur ? (dir === 'down' ? 'kısalma' : 'uzama') : dir === 'down' ? 'azalma' : 'artış';
      evaluation.push(cdcRes.baseTrend === 'good'
        ? `Bu ${what} henüz kesin değil: ${r2 ? 'müdahale öncesinde de' : 'ilk haftalarda da'} ${what} vardı; o eğilimin sürmesi olabilir.`
        : `Bu ${what} henüz kesin değil: ${r2 ? 'müdahale sonrası' : 'son'} ${cdcRes.n} haftanın ${poss(cdcRes.beyond)} önceki düzeyin ve eğilimin ötesinde (en az ${cdcRes.need} gerekir).`);
    }
    if (result === 'good' && evidence === 'tentative') advice.push(b.parent_logging ? 'Kayıt aynı biçimde sürsün; 2–3 hafta sonra yeniden karşılaştırın.' : 'Değişimin sürüp sürmediğini görmek için ebeveyn kaydını açın.');
    else if (result === 'good') advice.push(b.parent_logging ? 'Kayıt aynı biçimde sürsün; düzeyin korunup korunmadığına sonraki raporda bakın.' : 'Düzeyin korunup korunmadığını görmek için ebeveyn kaydını açın.');
    if (result === 'bad') {
      advice.push(r4?.since && r4.side === badSide ? `${change} ${r4.since}. haftada başladı; o dönemde evde neyin değiştiğini sorun.` : `${downGood ? 'Artışın' : 'Azalmanın'} başladığı haftalarda evde neyin değiştiğini sorun.`);
      if (!kinds.includes('abc')) advice.push('Tetikleyiciyi görmek için bu hedef davranışa ABC kaydını açın.');
      if (!merged.length && !allPh.length) advice.push(`${change} sürerse planı seansta gözden geçirin.`);
    }
    if (result === 'same') advice.push('Bu davranışın tanımını ve kaydını seansta aileyle gözden geçirin.');

    // R15 aynı gün eşleştirme (Aşama 2): müdahale rutin adım(lar)ına bağlıysa son 4 haftada olayın günü ile adımın o günkü durumu.
    // Her bağlı adım ayrı hesaplanır (bağlama sırasıyla, Ayrıntı'da en çok 3 tablo); adım başına en az 10 olay ve 20 planlı gün;
    // birlikte görülme, neden-sonuç değil. Öneri cümlesi eşleşen ilk adım için yazılır.
    const r15s: Detail[] = [];
    const r15Ids = r2?.task_ids.length ? r2.task_ids : phaseTaskIds([...allPh].reverse().find((p) => phaseTaskIds(p).length) ?? { task_id: null });
    const steps = r15Ids.map((id) => r.tasks.find((t) => t.id === id)).filter((t): t is (typeof r.tasks)[number] => !!t);
    let advised = false;
    for (const step of steps) {
      if (r15s.length >= 3) break;
      const from = w.cols[Math.max(0, N - 4)].start;
      const status = new Map(r.completions.filter((c) => c.task_id === step.id).map((c) => [c.date, c.status]));
      const planned: string[] = [];
      for (let d = from; d <= w.end; d = addDays(d, 1)) if (rated(step, d)) planned.push(d);
      const occ = (i: TIncident) => (main === 'frequency' ? i.count ?? 1 : 1);
      const onDay = new Map<string, number>();
      for (const i of inc) { const d = trDay(i.occurred_at); if (d >= from) onDay.set(d, (onDay.get(d) ?? 0) + occ(i)); }
      const okDays = planned.filter((d) => status.get(d) === 'approved'), noDays = planned.filter((d) => status.get(d) !== 'approved');
      const sum = (ds: string[]) => ds.reduce((s, d) => s + (onDay.get(d) ?? 0), 0);
      const all = sum(planned), ok = sum(okDays), no = sum(noDays);
      if (planned.length >= 20 && all >= 10) {
        const part: Part | 'gün' = step.reminder ? partOfMinutes(Number(step.reminder.slice(0, 2)) * 60 + Number(step.reminder.slice(3, 5))) : 'gün';
        const P = cap(PART_NOM[part]);
        r15s.push({ title: steps.length > 1 ? `Rutinle aynı gün · ${step.title}` : 'Rutinle aynı gün', lines: [], table: {
          columns: ['Rutinle aynı gün · son 4 hafta', P, 'Olay', `${P} başına olay`],
          rows: [
            [`${q(step.title)} onaylandı`, String(okDays.length), String(ok), rate2(ok, okDays.length)],
            ['Onaylanmadı ya da işaretlenmedi', String(noDays.length), String(no), rate2(no, noDays.length)],
            [`Bütün ${PART_PLN[part]}`, String(planned.length), String(all), rate2(all, planned.length)],
          ],
          note: `${P} sayıları adım tablosuyla aynı payda (bölüm 2). Birlikte görülme; neden-sonuç değil.`,
        } });
        // Eşleşme: azaltılacak davranışta olayların çoğu adımın onaylanmadığı günlerde (ve gün başına daha çok); artırılacak
        // davranışta tersi. Onaylanmayan gün "uygulanmadı" demek değildir, metin bunu söylemez.
        const more = (x: number, xDays: number, y: number, yDays: number) => xDays > 0 && yDays > 0 && x > all / 2 && x / xDays > y / yDays;
        const match = downGood ? more(no, noDays.length, ok, okDays.length) : more(ok, okDays.length, no, noDays.length);
        if (match && result === 'good' && r2 && !advised) {
          advised = true;
          advice[0] = `Son 4 haftada olayların çoğu ${q(step.title)} adımının ${downGood ? 'onaylanmadığı' : 'onaylandığı'} ${PART_PLLOC[part]} (Ayrıntı); ${downGood ? 'bu' : 'onaylanmayan'} ${PART_PLACC[part]} aileyle konuşun.`;
        }
      }
    }

    // Ayrıntı
    // Dönemin olayları: kısa görünümde rozetle aynı aralık (düne kadar); sıklıkta yazılan sayıların toplamı, grafikle aynı
    const incSpan = spanInc.filter((i) => i.behavior_id === b.id);
    const events = eventsOf(b, incSpan);
    const details: Detail[] = [];
    const phaseCol = new Map(merged.map((p) => [p.index, p]));
    const rows: string[][] = [[isDur ? 'Süre ortancası (dk)' : main === 'frequency' ? 'Olay (sayı toplamı)' : 'Olay', ...values.map((v, k) => (v === null ? '' : `${half(v)}${hollow[k] ? '*' : ''}`))]];
    if (counts) rows.push(['Olay sayısı', ...counts.map((v) => (v === null ? '' : String(v)))]);
    // Birden çok türde öteki türün değeri Ayrıntı'da (§2.3): sıklıkla birlikte süre ortancası
    if (main !== 'duration' && kinds.includes('duration')) {
      rows.push(['Süre ortancası (dk)', ...byWeek.map((xs, k) => {
        const ds = xs.map((i) => i.duration_min).filter((x): x is number => x !== null && x !== undefined);
        return k < first || !ds.length ? '' : half(median(ds));
      })]);
    }
    details.push({ title: 'Haftalık değer', lines: [
      '*: eksik kayıt haftası (4 günden az işlem). Boş: henüz kayıt yok.',
      ...merged.map((p) => `|${p.index + 1}: ${p.kind === 'change' ? 'değişiklik' : 'müdahale başlangıcı'} (${p.index + 1}. hafta, ${q(p.label)}).`),
    ], table: { columns: ['', ...w.cols.map((_, k) => `${phaseCol.has(k) ? '|' : ''}${k + 1}`)], rows } });
    if (trend) lines.push(trend);
    if (r2) {
// R6 ilk değişim ve örtüşmeyen hafta (yalnız R2)
      const l3 = before.slice(-3), f3 = after.slice(0, 3);
      lines.push(`İlk değişim: müdahaleden önceki son 3 haftanın ortancası ${fmt(median(l3))}, sonraki ilk 3 haftanın ${fmt(median(f3))}.`);
      keep(half(median(l3)), half(median(f3)));
      const edge = downGood ? Math.min(...before) : Math.max(...before);
      const k = after.filter((x) => (downGood ? x < edge : x > edge)).length;
      keep(k, half(edge));
      lines.push(isDur
        ? `Örtüşmeyen hafta: müdahale sonrası ${r2.b} haftanın ${poss(k)}, önceki en ${downGood ? 'kısa' : 'uzun'} haftadan (${half(edge)} dk) daha ${downGood ? 'kısa' : 'uzun'}.`
        : `Örtüşmeyen hafta: müdahale sonrası ${r2.b} haftanın ${poss(k)}, önceki dönemin en ${downGood ? 'düşük' : 'yüksek'} haftasından (${half(edge)}) daha ${downGood ? 'düşük' : 'yüksek'}.`);
      lines.push(napLine(before, after, downGood, keep));
      if (cdcRes) lines.push(cdcLine(cdcRes, !!r2, keep));
      if (r2.a < 5) lines.push(`Başlangıç ölçümü ${r2.a} hafta: karşılaştırma için yeterli (en az 3) ama kısa.`);
      lines.push(`Dalgalanma: müdahale öncesi ${range(before)}, sonrası ${range(after)}, son 4 ${rec4}hafta ${range(vv.slice(Math.max(0, n - 4)))}${isDur ? ' dakika' : ''}.`);
      keep(range(before), range(after), range(vv.slice(Math.max(0, n - 4))));
    } else if (n >= 6) {
      const l4 = vv.slice(Math.max(0, n - 4));
      lines.push(`Dalgalanma: ilk ${h} ${recA}hafta ${range(before)}, son ${h} ${recB}hafta ${range(after)}, son 4 ${rec4}hafta ${range(l4)}${isDur ? ' dakika' : ''}.`);
      lines.push(napLine(before, after, downGood, keep));
      if (cdcRes) lines.push(cdcLine(cdcRes, !!r2, keep));
      keep(range(before), range(after), range(l4));
    }
    if (merged.length && !r2) lines.push('Müdahale işareti var ama önce / sonra karşılaştırması için kayıt az (önce en az 3, sonra en az 5 hafta); ilk yarı ile son yarı karşılaştırıldı.');
    const miss = hollow.map((x, k) => (x && k >= first ? `${k + 1}.` : '')).filter(Boolean);
    lines.push(`Eksik kayıt haftası: ${miss.length ? `${miss.join(', ')} hafta` : 'yok'}.`);
    // "Bugün olmadı" (Aşama 2): olaysız gün kaydı; olay ÷ kayıtlı gün
    if (r.noneDays) {
      const none = new Set(r.noneDays.filter((x) => x.behavior_id === b.id && inSpan(x.day) && x.day >= trDay(b.started_at)).map((x) => x.day));
      const withInc = new Set(incSpan.map((i) => trDay(i.occurred_at)));
      const recorded = new Set([...none, ...withInc]).size;
      keep(none.size, withInc.size, recorded);
      lines.push(none.size
        ? `"Bugün olmadı": ${none.size} gün. Olaylı ${withInc.size} gün; kayıtlı ${recorded} günün her birinde ortalama ${one(events / recorded)} olay.`
        : '"Bugün olmadı" işaretlenmedi: olay kaydı olmayan günlerin olaysız mı, kaydedilmemiş mi olduğu bilinmiyor.');
    }
    lines.push(events === incSpan.length ? `${events} olay.` : `${events} olay, ${incSpan.length} kayıtta.`);
    keep(events, incSpan.length);
    for (const p of allPh) {
      lines.push(`${p.kind === 'change' ? 'Değişiklik' : 'Müdahale'}: ${q(p.label)}, ${longDate(p.starts_on)}${inWin(p.starts_on) ? ` (${weekOf(p.starts_on) + 1}. hafta)` : p.starts_on < w.start ? ' (dönemden önce)' : ' (dönemden sonra)'}.`);
    }
    details.push({ lines });
    details.push(...r15s);

    // Aile "Bu dönemde" (yön uygulanmış; artırılacak davranışta artış olumlu)
    // Karşılaştırma yapılamıyorsa dönemin kendisi yazılır (§17): kısa raporda yalnız bu, uzun raporda ardından az kayıt notu
    let family = 'Karşılaştırma için kayıt henüz az.';
    if (!compared && !shortView && n > 0) {
      const lastV = values[N - 1], sum = vv.reduce((x, y) => x + y, 0);
      if (lastV !== null) keep(lastV);
      if (!isDur) keep(sum);
      const tail = lastV === null ? 'son hafta kayıt yok' : isDur ? `son hafta ${half(lastV)} dakika` : `son hafta ${half(lastV)}`;
      const fact = !isDur && sum === 0 ? 'Bu dönemde olay kaydedilmedi.'
        : n === 1 ? (isDur ? `Kayıt olan tek haftada tipik bir olay ${half(vv[0])} dakika sürdü.` : `Kayıt olan tek haftada ${half(sum)} kez kaydettiniz.`)
        : isDur ? `Tipik bir olay haftalara göre ${range(vv)} dakika sürdü; ${tail}.`
        : `${n < N ? `Kayıt olan ${n}` : N} haftada toplam ${half(sum)} kez kaydettiniz; ${tail}.`;
      family = N < 8 ? fact : `${fact} ${family}`;
    }
    // Aralık yalnız iki ucu da söylenen yönde değiştiyse yazılır; değilse tipik haftanın değeri (yön ondan geliyor)
    const agrees = (xs: number[], ys: number[]) => {
      const lo = Math.min(...ys) - Math.min(...xs), hi = Math.max(...ys) - Math.max(...xs);
      return xs.length > 0 && ys.length > 0 && range(xs) !== range(ys) && (downGood ? lo <= 0 && hi <= 0 : lo >= 0 && hi >= 0);
    };
    const typ = (xs: number[]) => half(median(xs));
    if (compared) {
      const moreWord = isDur ? (downGood ? 'daha uzun sürdü' : 'daha kısa sürdü') : (downGood ? 'daha sık kaydedildi' : 'daha seyrek kaydedildi');
      if (result === 'good' && !isDur) {
        family = !agrees(before, after)
          ? `${r2 ? 'Müdahaleden önce' : `İlk ${h} ${recA}haftada`} tipik bir haftada ${typ(before)} kez, ${r2 ? 'sonra' : `son ${h} ${recB}haftada`} ${typ(after)} kez kaydettiniz; ${downGood ? 'azaldı' : 'arttı'}.`
          : r2
          ? `Müdahaleden önce haftada ${range(before)} kez, sonra ${range(after)} kez kaydettiniz; ${downGood ? 'azaldı' : 'arttı'}.`
          : `İlk ${h} ${recA}haftada her hafta ${range(before)} kez, son ${h} ${recB}haftada ${range(after)} kez kaydettiniz; ${downGood ? 'azaldı' : 'arttı'}.`;
      } else if (result === 'good') {
        const last4 = vv.slice(Math.max(0, n - 4)), l4 = range(last4);
        const how = agrees(before, last4) ? `önce ${range(before)} dakika, son 4 ${rec4}haftada ${l4} dakika` : `önce tipik olarak ${typ(before)} dakika, sonra ${typ(after)} dakika`;
        family = r2
          ? `${afterPhase(r2)} sonra ${lowerFirst(b.title)} daha ${downGood ? 'kısa' : 'uzun'} sürdü: ${how}.`
          : `${b.title} ilk haftalara göre daha ${downGood ? 'kısa' : 'uzun'} sürdü: ${how}.`;
      } else if (result === 'bad') family = `Son haftalarda ${moreWord}. Uzmanınız bunu seansta sizinle konuşacak.`;
      else family = isDur ? 'Süresi haftadan haftaya benzer kaldı.' : 'Haftadan haftaya benzer sayıda kaydedildi.';
    }
    return {
      target: (r.targets ?? []).find((x) => x.behavior_id === b.id && x.measure === main && x.bound === (downGood ? 'max' : 'min')) ?? null,
      id: b.id, title: b.title, kinds, main, unit: isDur ? 'dk' : 'olay', values, counts, hollow, sessions: sessionWeeks,
      band, bandRec, medians, split, tag, result, evidence, evaluation, advice, details, family, r4, incidents: inc.length,
      downGood, phases: merged, periods, r2, daily: isShort(N, first) || vv.length < 2 ? dailyOf(b, main) : null,
      strip: behaviorStrip(main, r.incidents.filter((i) => i.behavior_id === b.id).map((i) => ({ day: trDay(i.occurred_at), count: i.count, duration_min: i.duration_min })), action, trDay(b.started_at), r.today, downGood),   // haftalık grafik 2 değer ister; yoksa günlük
      fresh: fresh(trDay(b.started_at)),
      definition: (b.description ?? '').trim(), logging: b.parent_logging, started: trDay(b.started_at),
      compared: compared ? { a: before, b: after } : null, cdc: cdcRes,
      written: (() => { const xs = spanInc.filter((i) => i.behavior_id === b.id); return { n: xs.filter((i) => (i.strategy ?? '').trim()).length, total: xs.length }; })(),
    };
  }

  /* --- Bölüm 2 · Rutin adımları --- */
  // Kısa dönem görünümünün günleri: bugün dahil son 14 gün; adımlar daha yeni başladıysa ilk adımın başladığı günden (§2.5)
  let routineDays = dailyDays(r.today);
  const routines = routineSection();
  function routineSection(): RoutineSection | null {
    const steps = winSteps;
    if (!steps.length) return null;
    routineDays = dailyDays(r.today, steps.map((t) => t.start_date).sort()[0]);
    const comp = new Map(r.completions.map((c) => [`${c.task_id}|${c.date}`, c]));
    // adım × hafta: planlı ve onaylı gün
    const grid = new Map<string, { planned: number[]; approved: number[] }>();
    for (const t of steps) {
      const planned = w.cols.map(() => 0), approved = w.cols.map(() => 0);
      for (let d = w.start; d <= w.end; d = addDays(d, 1)) {
        if (!rated(t, d)) continue;
        const k = weekOf(d);
        planned[k]++;
        if (comp.get(`${t.id}|${d}`)?.status === 'approved') approved[k]++;
      }
      grid.set(t.id, { planned, approved });
    }
    const quietIn = (xs: TTask[], k: number) => xs.some((t) => t.start_date <= w.cols[k].end && isQuiet(t, w.cols[k].start));
    const quietCols = w.cols.filter((_, k) => quietIn(steps, k)).length;
    const groups = new Map<string, { title: string; steps: TTask[] }>();
    for (const t of steps) {
      const id = t.routine_id ?? '__none';
      if (!groups.has(id)) groups.set(id, { title: t.routine_id ? (t.routine_title || 'Rutin') : 'Rutin dışı adımlar', steps: [] });
      groups.get(id)!.steps.push(t);
    }
    const STYLES: RoutineLine['style'][] = ['solid', 'dash', 'dot', 'dashdot'];
    const all: RoutineLine[] = [...groups.entries()].map(([id, g]) => {
      const pw = w.cols.map((_, k) => g.steps.reduce((s, t) => s + grid.get(t.id)!.planned[k], 0));
      const aw = w.cols.map((_, k) => g.steps.reduce((s, t) => s + grid.get(t.id)!.approved[k], 0));
      const adds = g.steps.filter((t) => t.start_date > w.start && t.start_date <= w.end).map((t) => ({ week: weekOf(t.start_date), step: t.title }));
      const rates = pw.map((p, k) => pct(aw[k], p));
      const start = g.steps.map((t) => t.start_date).sort()[0];
      const daily = isShort(N, weekOf(start)) || rates.filter((x) => x !== null).length < 2 ? routineDaily(g.steps, (id2, d) => comp.get(`${id2}|${d}`)?.status === 'approved', routineDays) : null;
      // günlük grafikte "{adım} eklendi" çizgisi gün üstünde (haftalıktaki adds'in karşılığı; yalnız aralığın içindeyse)
      const addDays = daily ? g.steps.filter((t) => t.start_date > routineDays[0] && t.start_date <= routineDays[routineDays.length - 1]).map((t) => ({ day: t.start_date, step: t.title })) : [];
      const approvalsOn = (d: string) => {
        let a = 0, p = 0;
        for (const t of g.steps) if (rated(t, d)) { p++; if (comp.get(`${t.id}|${d}`)?.status === 'approved') a++; }
        return { a, p, ...(!p && g.steps.some((t) => occursOn(t, d) && isQuiet(t, d)) ? { quiet: true } : {}) };
      };
      const dayAP = daily ? routineDays.map(approvalsOn) : null;
      const previous = daily ? reportPreviousDays(r.today, start).map((date) => ({ date, ...approvalsOn(date) })) : [];
      const count = dayAP ? { a: 0, p: 0, days: 0 } : null;
      if (count) dayAP?.forEach(({ a, p }, k) => {
        if (routineDays[k] === r.today || !p) return;
        count.a += a;
        count.p += p;
        count.days++;
      });
      return { previous, id, title: g.title, rates, planned: pw.reduce((a, b) => a + b, 0), style: 'solid' as const, adds, daily, addDays, count,
        fresh: fresh(start), dayAP, weekAP: pw.map((p, k) => ({ a: aw[k], p, ...(!p && quietIn(g.steps, k) ? { quiet: true } : {}) })) };
    }).sort((a, b) => b.planned - a.planned);
    const lines = all.slice(0, 4).map((l, i) => ({ ...l, style: STYLES[i] }));
    const hidden = all.slice(4);
    lines.forEach((l) => l.rates.forEach((x) => keep(x === null ? null : roundHalfUp(x))));

    const pooled = (ids: string[], ks: number[]) => {
      let p = 0, a = 0;
      for (const id of ids) for (const k of ks) { p += grid.get(id)!.planned[k]; a += grid.get(id)!.approved[k]; }
      return { p, a, rate: pct(a, p) };
    };
    const evaluation: string[] = [], advice: string[] = [], family: string[] = [];
    const famUp: { label: string; much: boolean }[] = [];
    const compare: RoutineSection['compare'] = [];
    const lastK = [N - 4, N - 3, N - 2, N - 1].filter((k) => k >= 0);
    for (const l of all) {
      const g = groups.get(l.id)!;
      const e0 = evaluation.length, v0 = advice.length;
      const ids = g.steps.map((t) => t.id);
      const withData = w.cols.map((_, k) => k).filter((k) => l.rates[k] !== null);
      const firstK = withData.slice(0, 4);
      const isNone = l.id === '__none';
      const nameGen = isNone ? 'Rutin dışı adımların' : routineGen(l.title);
      let a: number | null = null, b: number | null = null, d: Dir = 'few';
      if (N >= 8 && withData.length >= 5 && firstK[firstK.length - 1] < lastK[0]) {
        a = pooled(ids, firstK).rate; b = pooled(ids, lastK).rate;
        if (a !== null && b !== null) d = rateDir(a, b);
      }
      const tag = tagOf(d, false);
      // R7 seyir: en az 3 hafta üst üste aynı yönde değişim ve toplam en az 10 puan; en uzun iki seyir
      const runs: { h1: number; h2: number; dir: 1 | -1; d: number }[] = [];
      let i = 0;
      while (i < N - 1) {
        if (l.rates[i] === null) { i++; continue; }
        let j = i; let sgn: 0 | 1 | -1 = 0;
        while (j + 1 < N && l.rates[j + 1] !== null) {
          const s = Math.sign((l.rates[j + 1] as number) - (l.rates[j] as number)) as 0 | 1 | -1;
          if (s === 0 || (sgn && s !== sgn)) break;
          sgn = s; j++;
        }
        if (sgn && j - i >= 3 && atLeast(Math.abs((l.rates[j] as number) - (l.rates[i] as number)), 10)) runs.push({ h1: i, h2: j, dir: sgn, d: Math.abs((l.rates[j] as number) - (l.rates[i] as number)) });
        i = Math.max(j, i + 1);
      }
      runs.sort((x, y) => (y.h2 - y.h1) - (x.h2 - x.h1) || y.d - x.d);
      const addedNear = (h1: number) => l.adds.find((ad) => h1 >= ad.week && h1 <= ad.week + 2)?.step ?? null;
      const last4 = lastK.map((k) => l.rates[k]);
      const mastered = last4.length === 4 && last4.every((x) => x !== null && x >= MASTERY_RATE);
      const negRun = runs.find((x) => x.dir < 0) ?? null;
      const cmp: RoutineSection['compare'][number] = { id: l.id, title: l.title, a, b, tag, mastered, diff: a !== null && b !== null ? b - a : null,
        negRun: negRun ? { h1: negRun.h1 + 1, h2: negRun.h2 + 1, toEnd: negRun.h2 === N - 1, step: addedNear(negRun.h1) } : null, evaluation: [], advice: [] };
      compare.push(cmp);
      if (a !== null && b !== null) {
        keep(roundHalfUp(a), roundHalfUp(b), roundHalfUp(Math.abs(b - a)));
        evaluation.push(d === 'same'
          ? `${cap(nameGen)} onay oranı ilk 4 haftada %${roundHalfUp(a)}, son 4 haftada %${roundHalfUp(b)}: belirgin değişim yok.`
          : `${cap(nameGen)} onay oranı ilk 4 haftada %${roundHalfUp(a)} iken son 4 haftada ${numCase(`%${roundHalfUp(b)}`, 'dat')} ${d === 'up' ? 'çıktı' : 'düştü'} (${goodWord(d === 'up')}).`);
      } else if (l.planned > 0 || (shortView && !!l.count && l.count.p > 0)) {
        // Kısa veri (kullanıcı isteği 12 Aralık 2026): "karşılaştırma yapılamadı" yerine kademeli ön bilgi.
        // 1 hafta "İlk izlenim", 2 hafta ve üstü "Erken sinyal" (ön bulgu, yön etiketi yok); ayrıca en çok kaçan adım.
        const shown = withData.slice(-4).map((k) => roundHalfUp(l.rates[k] as number));
        const all1 = pooled(ids, withData);
        keep(...shown, withData.length, Math.max(0, 5 - withData.length), all1.p, all1.a);
        if (shortView && l.count && l.count.p > 0) {
          // Kısa görünüm: sayım satırıyla aynı aralık (yarım ilk hafta yerine izlemenin başladığı günden düne kadar); cümle rapor.md §13.6 (Koordinatör, 15 Aralık 2026)
          const rate = roundHalfUp((l.count.a / l.count.p) * 100);
          keep(l.count.p, l.count.a, rate);
          evaluation.push(`${l.fresh ? 'İlk kayıtlar: ' : `Son ${cnt(routineDays.length - 1)} günde `}${l.title} için planlanan ${cnt(l.count.p)} adımın ${poss(l.count.a)} onaylandı (%${rate}). Eğilim için en az 5 haftalık kayıt gerekir.`);
        } else if (withData.length <= 1) {
          evaluation.push(all1.rate === null
            ? `İlk kayıtlar: ${isNone ? 'Rutin dışı adımlar' : routineNom(l.title)} için henüz tam hafta kaydı yok.`
            : `İlk kayıtlar: ${nameGen} ilk haftasında planlı ${all1.p} adım gününün ${possLoc(all1.a)} onay var (%${roundHalfUp(all1.rate)}).`);
        } else {
          evaluation.push(`İlk kayıtlar: ${nameGen} onay oranı son ${cnt(shown.length)} haftada ${shown.map((x) => `%${x}`).join(' → ')}.${withData.length < 5 ? ` Eğilim için ${cnt(5 - withData.length)} hafta daha kayıt gerekir.` : ''}`);
        }
        if (!isNone) {
          let worst: { t: TTask; p: number; a: number } | null = null;
          for (const t of g.steps) {
            const gr = grid.get(t.id); if (!gr) continue;
            let p = 0, a = 0; for (const k of withData) { p += gr.planned[k]; a += gr.approved[k]; }
            if (p >= 3 && (!worst || a / p < worst.a / worst.p)) worst = { t, p, a };
          }
          if (worst && worst.a / worst.p < 0.7) {
            keep(worst.p, worst.a);
            advice.push(`En çok kaçan adım ${q(worst.t.title)}: planlı ${worst.p} günün ${possLoc(worst.a)} onaylandı. Seansta bu adımın saatini ve büyüklüğünü sorun.`);
          }
        }
      }
      for (const run of runs.slice(0, 2)) {
        const step = addedNear(run.h1);
        const when = run.h2 === N - 1 ? `son ${cnt(run.h2 - run.h1 + 1)} haftada` : `${run.h1 + 1}.–${run.h2 + 1}. haftalarda`;
        const r0 = l.rates[run.h1] as number, r1 = l.rates[run.h2] as number;
        keep(roundHalfUp(r0), roundHalfUp(r1), run.h1 + 1, run.h2 + 1);
        evaluation.push(`${cap(nameGen)} onay oranı ${step ? `${q(step)} eklendikten sonra ` : ''}${when} ${pctMove(r0, r1)} (${goodWord(run.dir > 0)}).`);
      }
      if (!isNone) {
        const lastRate = pooled(ids, lastK).rate;
        if (mastered) advice.push(`${cap(routineLoc(l.title))} ustalık ölçütü karşılandı; hatırlatmayı azaltmayı konuşun.`);
        else if (lastRate !== null && lastRate >= 80) advice.push(`${cap(routineLoc(l.title))} ustalık ölçütü (4 hafta üst üste %90) henüz karşılanmadı; karşılanınca hatırlatmayı azaltmayı konuşun.`);
        if (negRun && addedNear(negRun.h1)) advice.push(`${cap(routineLocKi(l.title))} azalma ${q(addedNear(negRun.h1)!)} adımı eklendikten sonra başladı; rutinin uzayıp uzamadığını sorun.`);
      }
      cmp.evaluation = evaluation.slice(e0); cmp.advice = advice.slice(v0);
      // aile
      const label = isNone ? 'Rutin dışı adımlar' : routineNom(l.title);
      if (negRun && negRun.h2 < N - 1 && runs.some((x) => x.dir > 0 && x.h1 >= negRun.h2) && addedNear(negRun.h1)) {
        family.push(`${cap(label)} ${q(addedNear(negRun.h1)!)} eklendikten sonra birkaç hafta daha az tamamlandı, son haftalarda yeniden artıyor.`);
      } else if (d === 'up' && a !== null && b !== null) {
        famUp.push({ label, much: atLeast(b - a, 20) });
      } else if (d === 'down') {
        family.push(`${cap(label)} son haftalarda daha az tamamlandı; uzmanınız bunu seansta sizinle konuşacak.`);
      }
    }
    // aynı yönde artan rutinler tek cümle ("Sabah rutini ve Akşam rutini 12 haftada daha sık tamamlandı.")
    for (const much of [true, false]) {
      const xs = famUp.filter((f) => f.much === much).map((f) => f.label);
      if (xs.length) family.unshift(`${cap(andList(xs))} son ${N} haftada ${much ? 'çok daha sık' : 'daha sık'} tamamlandı.`);
    }
    // R8 adım sınıfı ve R9 geri alma (son 4 hafta)
    const lastStart = w.cols[Math.max(0, N - 4)].start;
    const traceOk = !!r.events && (shortView ? spanStart : lastStart) >= TRACE_START;
    // Adım toplamlarının aralığı: son 4 hafta; kısa görünümde rozetle aynı (izlemenin başından düne)
    const detFrom = shortView ? spanStart : lastStart, detTo = shortView ? spanEnd : w.end;
    const rows: StepRow[] = steps.map((t) => {
      const g = grid.get(t.id)!;
      const startK = t.start_date > w.start ? weekOf(t.start_date) : 0;
      const fk = [startK, startK + 1, startK + 2, startK + 3].filter((k) => k < N);
      const f = pooled([t.id], fk), z = pooled([t.id], lastK);
      const enough = f.p >= 10 && z.p >= 10 && fk[fk.length - 1] < lastK[0];
      let cls: StepClass | null = null;
      if (enough && f.rate !== null && z.rate !== null) {
        const up = z.rate - f.rate;
        cls = atLeast(z.rate, 80) ? 'Yerleşen' : atLeast(up, 10) ? 'Gelişen' : !atLeast(z.rate, 60) ? 'Desteğe ihtiyaç duyan' : atLeast(-up, 10) ? 'Gerileyen' : 'Değişmedi';
      }
      let declined = 0, rejected = 0, pending = 0, unmarked = 0, approvedN = 0, plannedN = 0;
      for (let d = detFrom; d <= detTo; d = addDays(d, 1)) {
        if (!rated(t, d)) continue;
        plannedN++;
        const c = comp.get(`${t.id}|${d}`);
        if (!c) unmarked++;
        else if (c.status === 'declined') declined++;
        else if (c.status === 'rejected' || c.status === 'retry') rejected++;
        else if (c.status === 'pending') pending++;
        else if (c.status === 'approved') approvedN++;
      }
      const undo = traceOk ? (r.events ?? []).filter((e) => e.task_id === t.id && e.event === 'undo' && e.old_status === 'pending' && e.day >= detFrom && e.day <= detTo).length : null;
      const routine = t.routine_id ? (t.routine_title || 'Rutin') : 'Rutin dışı';
      keep(f.rate === null ? null : roundHalfUp(f.rate), z.rate === null ? null : roundHalfUp(z.rate), approvedN, plannedN);
      // ekran: rutini kısa görünümdeyse R2 gün gün işaret, değilse L1 haftalık oran
      const line = all.find((l) => l.id === (t.routine_id ?? '__none'));
      const approved = (id: string, d: string) => comp.get(`${id}|${d}`)?.status === 'approved';
      const marks = line?.daily ? stepMarks(t, approved, routineDays) : null;
      const earlier = line?.previous.map((d) => d.date) ?? [];
      const previous = stepMarks(t, approved, earlier).map((mark, k) => ({ date: earlier[k], mark }));
      const weekRates = g.planned.map((p, k) => (p ? (g.approved[k] / p) * 100 : null));
      const weekAP = g.planned.map((p, k) => ({ a: g.approved[k], p, ...(!p && quietIn([t], k) ? { quiet: true } : {}) }));
      return { id: t.id, title: t.title, routine, routineId: t.routine_id ?? '__none', first: enough ? f.rate : null, last: enough ? z.rate : null, cls,
        approved: approvedN, planned: plannedN, declined, rejected, pending, unmarked, undo,
        previous, marks, markCount: marks ? markCount(marks, routineDays, r.today) : null, weekRates, weekAP };
    });
    const of = (c: StepClass) => rows.filter((x) => x.cls === c).map((x) => q(x.title));
    const settled = of('Yerleşen'), growing = of('Gelişen'), falling = of('Gerileyen'), support = rows.filter((x) => x.cls === 'Desteğe ihtiyaç duyan').sort((x, y) => (x.last as number) - (y.last as number));
    const stepEvaluation: string[] = [];
    const parts: string[] = [];
    if (settled.length) parts.push(`Yerleşen ${settled.length > 1 ? 'adımlar' : 'adım'}: ${andList(settled)}.`);
    if (growing.length) parts.push(`Gelişen ${growing.length > 1 ? 'adımlar' : 'adım'}: ${andList(growing)}.`);
    if (falling.length) parts.push(`Gerileyen ${falling.length > 1 ? 'adımlar' : 'adım'}: ${andList(falling)}.`);
    if (support.length) {
      const maxUndo = Math.max(0, ...rows.map((x) => x.undo ?? 0));
      const undoTop = support[0].undo !== null && (support[0].undo ?? 0) >= 2 && support[0].undo === maxUndo;
      const fell = support.some((x) => atLeast((x.first as number) - (x.last as number), 10));   // düşen varsa "değişim yok" denmez
      parts.push(`Desteğe ihtiyaç duyan ${support.length > 1 ? 'adımlar' : 'adım'}: ${andList(support.map((x) => q(x.title)))}${fell ? '' : '; belirgin değişim yok'}${undoTop ? `${fell ? ';' : ' ve'} "Yaptım"ı geri alma en çok bu adımda (Ayrıntı)` : ''}.`);
    }
    if (parts.length) stepEvaluation.push(parts.join(' '));
    else if (rows.every((x) => x.cls === null)) { if (!shortView) stepEvaluation.push('Adım sınıfı için kayıt az: her uçta en az 10 planlı gün gerekir.'); }   // kısa görünümde gün gün işaretler (R2) yeter
    else stepEvaluation.push('Adımlarda belirgin değişim yok.');
    const stepAdvice: string[] = [];
    if (support.length) stepAdvice.push(`${q(support[0].title)} adımını küçültmeyi (ör. ilk hareketi ayrı adım yapmak) ya da saatini değiştirmeyi aileyle konuşun.`);
    if (falling.length) stepAdvice.push(`${falling[0]} adımında onay oranı düştü: o dönemde saatin ya da evdeki düzenin değişip değişmediğini sorun.`);
    const um = [...rows].sort((a, b) => b.unmarked - a.unmarked)[0];
    if (um && um.unmarked >= 5 && um.planned > 0 && um.unmarked / um.planned >= 0.15) stepAdvice.push(`İşaretlenmeyen gün en çok ${q(um.title)} adımında (Ayrıntı): adımın mı, kaydın mı eksik olduğunu sorun.`);
    const settledFam = rows.find((x) => x.cls === 'Yerleşen');
    if (settledFam || support.length) {
      family.push([settledFam ? `${q(settledFam.title)} adımı artık neredeyse her gün yapılıyor.` : '', support.length ? `${q(support[0].title)} adımı hâlâ en çok desteğe ihtiyacı olan adım.` : ''].filter(Boolean).join(' '));
    }
    // Ayrıntı
    const details: Detail[] = [];
    details.push({ title: 'Haftalık onay oranı', lines: ['Onay oranı: onaylanan ÷ planlanan adım-gün. +: o hafta adım eklendi.'],
      table: { columns: ['Rutin', ...w.cols.map((_, k) => String(k + 1))], rows: all.map((l) => [l.title, ...l.rates.map((x, k) => `${x === null ? '' : roundHalfUp(x)}${l.adds.some((a) => a.week === k) ? '+' : ''}`)]) } });
    details.push({ title: shortView ? 'Bu dönem, adım başına' : 'Son 4 hafta, adım başına', lines: [
      'İşaretlenmedi: planlı gün, kayıt yok. Geri aldı: çocuk "Yaptım"ı geri aldı.', 'Yerleşen: son 4 hafta ≥ %80. Gelişen: onay oranı en az 10 yüzde puan yükseldi (ör. %60\'tan %70\'e). Desteğe ihtiyaç duyan: < %60. Gerileyen: en az 10 yüzde puan düştü (son 4 hafta %60–79). Değişmedi: ötekiler.',
      ...(quietCols && !shortView ? [`Kayıtsız hafta: ${quietCols}. Ebeveynin hiç işlem yapmadığı hafta orana girmez.`] : []),
      ...(traceOk ? [] : [`Geri aldı: ${numCase(longDate(TRACE_START), 'abl')} beri kaydediliyor; öncesi "—".`]),
    ], table: { columns: ['Adım', 'Onay / planlı', '"Yapamam"', 'Ret, tekrar dene', 'Onay bekliyor', 'İşaretlenmedi', 'Geri aldı'],
      rows: rows.map((x) => [x.title, x.planned ? `${x.approved} / ${x.planned}` : 'Kayıt yok', String(x.declined), String(x.rejected), String(x.pending), String(x.unmarked), x.undo === null ? '—' : String(x.undo)]) } });
    const reasons: Record<DeclineReason, number> = { hard: 0, no_time: 0, did_not_want: 0, other: 0 };
    let blank = 0;
    for (const c of r.completions) if (c.status === 'declined' && inWin(c.date)) { if (c.decline_reason) reasons[c.decline_reason]++; else blank++; }
    const anyReason = Object.values(reasons).some((x) => x > 0);
    details.push({ lines: [
      anyReason ? `"Yapamam" nedeni: Zor ${reasons.hard} · Vakit yok ${reasons.no_time} · İstemedim ${reasons.did_not_want} · Başka ${reasons.other} · Boş ${blank}.` : '"Yapamam" nedeni boş: oyun nedeni sormuyor.',
      ...(hidden.length ? [`Grafikte gösterilmeyen rutinler: ${hidden.map((l) => l.title).join(', ')}.`] : []),
    ] });
    const since = new Map<string, { on: boolean; from: string }>();
    for (const t of r.tasks) {
      if (!t.routine_id) continue;
      const x = since.get(t.routine_id), on = !t.end_date || t.end_date >= r.today;
      since.set(t.routine_id, { on: on || !!x?.on, from: x && x.from < t.start_date ? x.from : t.start_date });
    }
    const order = [...since].sort(([i, a], [j, b]) => Number(b.on) - Number(a.on) || byText(a.from, b.from) || byText(i, j)).map(([id]) => id);
    return { lines, hidden, order, evaluation, advice, steps: rows, stepEvaluation, stepAdvice, details, family, compare };
  }

  /* --- Bölüm 3 · Zaman dağılımı (R10) --- */
  const time = timeSection();
  // Eşik altı (kullanıcı kararı 15 Aralık 2026: "Öneri B", hücrede sayı): taslak Bulgu / Öneri (Koordinatör onayı bekliyor).
  // Bir gün bölümü olayların en az yarısını ve en az 3 olayı taşıyorsa adı geçer; yoğunlaşma ya da yön cümlesi yok.
  // "İlk izlenim" yalnız bütün hedef davranışlar kısa görünümdeyse (yeni danışan); değilse "Bu dönemde". Eksik koşul adıyla yazılır.
  function timeEarly(grid: number[][], total: number): TimeSection['early'] {
    if (!total) return null;
    const byPart = PARTS.map((_, p) => grid.reduce((s, row) => s + row[p], 0));
    const k = Math.max(...byPart), part = PARTS[byPart.indexOf(k)];
    const lead = k >= 3 && k / total >= 0.5;
    const need = 'Saat örüntüsü için en az 15 olay ve 4 haftadan uzun kayıt gerekir.';   // rapor.md §13.7 (Koordinatör onayı 15 Aralık 2026)
    // Not (rapor.md §13.6): her hafta günü dönemde kaç kez var, kaç gün hiç kayıt yok (olay ya da "Bugün olmadı")
    const dows = DAY_NAMES.map(() => 0), rec = new Set(linked.map((i) => trDay(i.occurred_at)));
    for (const x of r.noneDays ?? []) if (x.behavior_id && active.some((b) => b.id === x.behavior_id) && x.day >= spanStart && x.day <= spanEnd) rec.add(x.day);
    let empty = 0;
    for (let d = spanStart; d <= spanEnd; d = addDays(d, 1)) { dows[isoDow(d) - 1]++; if (!rec.has(d)) empty++; }
    const lo = Math.min(...dows), hi = Math.max(...dows);
    const note = `${lo === hi ? `Her hafta günü bu dönemde ${lo} kez var` : `Hafta günleri bu dönemde ${lo} ya da ${hi} kez var`}${empty ? `; ${empty} gün kayıt yok` : ''}. Yoğunlaşma değerlendirmesi 8 haftalık kayıtla yazılır.`;
    const head = cards.length && cards.every((c) => c.fresh) ? 'İlk kayıtlar: ' : shortView ? `Son ${cnt(spanDays)} günde ` : 'Bu dönemde ';
    return {
      evaluation: [lead ? `${head}${cnt(total)} olayın ${poss(k)} ${part} saatlerinde kaydedildi. ${need}` : `${head}${cnt(total)} olay kaydedildi. ${need}`],
      advice: lead ? [`${cap(part)} olaylarının öncesinde ne olduğunu seansta sorun.`] : [],
      note,
    };
  }
  function timeSection(): TimeSection | null {
    if (!active.length) return null;
    const grid = DAY_NAMES.map(() => PARTS.map(() => 0));
    const owner = DAY_NAMES.map(() => PARTS.map(() => new Map<string, number>()));
    for (const i of linked) {
      const dw = isoDow(trDay(i.occurred_at)) - 1, pt = PARTS.indexOf(partOfMinutes(trMinutes(i.occurred_at)));
      grid[dw][pt]++;
      const m = owner[dw][pt]; m.set(i.behavior_id!, (m.get(i.behavior_id!) ?? 0) + 1);
    }
    const total = linked.length;
    const level = grid.map(() => PARTS.map(() => 0));
    const hot = grid.map(() => PARTS.map(() => false));
    const other = spanInc.filter((i) => !i.behavior_id).length;
    const abcN = r.abc.filter((a) => inSpan(trDay(a.occurred_at))).length;
    const details: Detail[] = [{ lines: [
      'Gün bölümleri: sabah 05–11, öğle 11–16, akşam 16–21, gece 21–05.',
      'Ortam olayı: davranıştan önceki koşul (uyku, açlık, program değişikliği).',
      r.noneDays ? '"Bugün olmadı" günleri olaysız sayılır; öteki boş hücreler kesin değil.' : 'Olaysız günler kaydedilmiyor; boş hücre kesin "olay yok" demek değil.',
      `Haritada yok: hedefe bağlı olmayan ${other} olay, eski kayıt ${abcN}.`,
      `${total} olay.`,
    ] }];
    keep(total, other, abcN);
    // R10 (rapor.md §11, 1 Aralık 2026): pencere içinde ilk ve son olay arası en az 28 gün ve en az 15 olay
    const ds = linked.map((i) => trDay(i.occurred_at)).sort();
    const span = ds.length ? days(ds[0], ds[ds.length - 1]) : 0;
    if (span < 28 || total < 15) {
      return { enough: false, line: `Zaman dağılımı için kayıt az (hedef davranışlara bağlı ${total} olay; en az 15 olay ve ilk ile son kayıt arasında 28 gün gerekir).`, grid, hot, level, total, evaluation: [], advice: [], family: null, details, focus: null, early: timeEarly(grid, total) };
    }
    const avg = total / 28;
    for (let d = 0; d < 7; d++) for (let p = 0; p < 4; p++) {
      const v = grid[d][p];
      level[d][p] = v < 0.5 * avg ? 0 : v < avg ? 1 : v < 1.5 * avg ? 2 : 3;
      hot[d][p] = v >= 2 * avg && v >= 5;
    }
    const clusters: { name: 'hafta içi' | 'hafta sonu'; days: number[] }[] = [{ name: 'hafta içi', days: [0, 1, 2, 3, 4] }, { name: 'hafta sonu', days: [5, 6] }];
    let best: { cluster: 'hafta içi' | 'hafta sonu'; days: number[]; p: number; k: number } | null = null;
    for (const c of clusters) for (let p = 0; p < 4; p++) {
      const k = c.days.reduce((s, d) => s + grid[d][p], 0);
      if (k / total >= 0.4 && (!best || k > best.k)) best = { cluster: c.name, days: c.days, p, k };
    }
    const evaluation: string[] = [], advice: string[] = [];
    let family: string | null = null;
    let focus: TimeSection['focus'] = null;
    if (best) {
      const part = PARTS[best.p];
      focus = { cluster: best.cluster, part, k: best.k };
      keep(best.k, Math.round((best.k / total) * 100));
      const hotDays = best.days.filter((d) => hot[d][best!.p]);
      evaluation.push(`Olaylar ${best.cluster} ${PART_PL_LOC[part]} yoğunlaştı: ${total} olayın ${poss(best.k)}.${hotDays.length ? ` ${cap(andList(hotDays.map((d) => DAY_NAMES[d])))} ${PART_PL[part]} ortalamanın iki katını aştı (koyu hücreler).` : ''}`);
      advice.push(hotDays.length
        ? `Bu ${cnt(hotDays.length)} ${PART_GEN[part]} ortak yanını sorun: kurs, ekran süresi, kim evde.`
        : `${cap(best.cluster)} ${PART_PL[part]} ortak yanını sorun: kurs, ekran süresi, kim evde.`);
      const m = new Map<string, number>();
      for (const d of best.days) for (const [id, n] of owner[d][best.p]) m.set(id, (m.get(id) ?? 0) + n);
      const top = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] / best.k >= 0.6) {
        const t = active.find((b) => b.id === top[0])?.title ?? '';
        advice.push(`${cap(best.cluster)} ${part} olaylarının çoğu ${q(t)}. Olası ortam olayı (hipotez): ${best.cluster} ${part} programının değişmesi (ör. ${PART_EXAMPLE[part]}). Aileye sorarak sınayın.`);
      }
      const byDay = best.days.map((d) => ({ d, n: grid[d][best!.p] })).sort((a, b) => b.n - a.n).filter((x) => x.n > 0).slice(0, 2);
      // Artırılacak davranış "zorlanma" değildir; "çoğu" yalnız yarıdan fazlaysa
      const hard = active.every((b) => b.direction !== 'increase' || !linked.some((i) => i.behavior_id === b.id));
      const much = best.k * 2 > total;
      family = `${hard ? (much ? 'Zorlanmaların çoğu' : 'Zorlanmalar en çok') : (much ? 'Kayıtların çoğu' : 'Kayıtlar en çok')} ${best.cluster} ${PART_PL[part]} ${hard ? 'kaydedildi' : 'girildi'} (${total} kaydın ${poss(best.k)})${byDay.length ? `, ${much ? 'en çok' : 'özellikle'} ${andList(byDay.map((x) => DAY_NAMES[x.d]))} ${PART_PL[part]}` : ''}.`;
    } else {
      evaluation.push('Olaylar gün ve saatlere dağılmış; öne çıkan zaman yok.');
    }
    grid.forEach((row) => row.forEach((v) => keep(v)));
    return { enough: true, line: null, grid, hot, level, total, evaluation, advice, family, details, focus, early: null };
  }

  /* --- Bölüm 4 · Strateji ve tepki (R11) --- */
  const strategy = strategySection();
  function strategyRows(b: TBehavior, inc: TIncident[]) {
    const list = b.strategies;
    const buckets = new Map<string, TIncident[]>();
    for (const s of list) buckets.set(s, []);
    buckets.set(NOT_WRITTEN, []); buckets.set(OFF_LIST, []);
    for (const i of inc) {
      const s = (i.strategy ?? '').trim();
      buckets.get(!s ? NOT_WRITTEN : list.includes(s) ? s : OFF_LIST)!.push(i);
    }
    const responded = inc.filter((i) => i.response !== null && i.response !== undefined);
    const general = pct(responded.filter((i) => (i.response ?? 0) >= 4).length, responded.length);
    const rows: StrategyRow[] = [...buckets.entries()].filter(([label, xs]) => xs.length || list.includes(label)).map(([label, xs]) => {
      const rr = xs.filter((i) => i.response !== null && i.response !== undefined);
      const positive = rr.filter((i) => (i.response ?? 0) >= 4).length;
      const p = xs.length >= 5 ? pct(positive, rr.length) : null;
      let tag: StrategyRow['tag'] = null;
      if (p !== null && general !== null && atLeast(p - general, 20) && positive >= 3) tag = 'above';
      else if (p !== null && general !== null && atLeast(general - p, 20)) tag = 'below';
      return { label, events: xs.length, responded: rr.length, positive, pct: p, tag, dim: xs.length < 5 };
    });
    return { rows, general, buckets };
  }
  function strategySection(): StrategySection | null {
    if (!active.length) return null;
    const withS = (b: TBehavior) => spanInc.filter((i) => i.behavior_id === b.id && (i.strategy ?? '').trim());
    const choices = active.map((b) => ({ id: b.id, title: b.title, n: withS(b).length })).filter((c) => c.n > 0).sort((a, b) => b.n - a.n);
    const pick = (r.strategyBehavior && choices.find((c) => c.id === r.strategyBehavior)) || choices[0];
    if (!pick || pick.n < 10) {
      // Eşik altı (kullanıcı kararı 15 Aralık 2026): ekranda strateji başına sayı, yüzde ve "genelin üstünde / altında" yok
      let early: StrategySection['early'] = null;
      if (pick) {
        const b0 = active.find((x) => x.id === pick.id)!;
        const inc0 = spanInc.filter((i) => i.behavior_id === b0.id);
        const pos = inc0.filter((i) => (i.strategy ?? '').trim() && (i.response ?? 0) >= 4).length;
        const head = cards.find((c) => c.id === b0.id)?.fresh ? 'İlk kayıtlar: s' : 'Bu dönemde s';
        early = {
          rows: strategyRows(b0, inc0).rows.map((x) => ({ ...x, pct: null, tag: null, dim: false })),
          evaluation: [`${head}trateji yazılan ${cnt(pick.n)} olayın ${possLoc(pos)} tepki "iyi" ya da "çok iyi" ${pos ? 'işaretlendi' : 'işaretlenmedi'}. Karşılaştırma için en az 10 stratejili olay gerekir.`],
          advice: ['Hangi stratejinin hangi durumda seçildiğini seansta sorun.'],
        };
      }
      const kit0 = kitSection(pick?.id ?? null);
      return { line: `Strateji ve tepki için kayıt az: strateji yazılan ${pick?.n ?? 0} olay; en az 10 gerekir.`, behaviorId: pick?.id ?? null, behaviorTitle: pick?.title ?? '',
        choices, rows: [], general: null, evaluation: [], advice: [], family: null, details: [], kit: kit0, early, kitNote: kit0 ? null : KIT_NOTE };
    }
    const b = active.find((x) => x.id === pick.id)!;
    const inc = spanInc.filter((i) => i.behavior_id === b.id);
    const { rows, general } = strategyRows(b, inc);
    rows.forEach((x) => keep(x.events, x.pct === null ? null : roundHalfUp(x.pct), x.positive));
    keep(general === null ? null : roundHalfUp(general));
    const above = rows.filter((x) => x.tag === 'above'), below = rows.filter((x) => x.tag === 'below');
    const evaluation: string[] = [];
    if (!above.length && !below.length) evaluation.push('Hiçbir strateji genelden belirgin farklı değil.');
    else {
      const parts: string[] = [];
      const up = above.map((x) => (x.label === NOT_WRITTEN ? 'strateji yazılmayan olaylar' : x.label === OFF_LIST ? 'listede olmayan stratejiler' : q(x.label)));
      if (up.length) parts.push(`${cap(andList(up))} olumlu tepkiyle genelden daha sık birlikte görüldü.`);
      const named = below.filter((x) => x.label !== NOT_WRITTEN).map((x) => q(x.label));
      const unwritten = below.some((x) => x.label === NOT_WRITTEN);
      if (named.length || unwritten) parts.push(`${cap([andList(named), unwritten ? (named.length ? 'strateji yazılmayan olaylar' : 'Strateji yazılmayan olaylar') : ''].filter(Boolean).join(' ve '))} genelin altında.`);
      evaluation.push(parts.join(' '));
    }
    const advice: string[] = [];
    // Yazılmamış ya da listede olmayan strateji "sürdürülecek" bir strateji değildir
    for (const x of above) if (isStrategy(x.label)) advice.push(`${q(x.label)} stratejisini aileyle gözden geçirin.`);
    const kit = kitSection(b.id);
    if (below.length) advice.push(`Genelin altındaki stratejilerin hangi durumda seçildiğine ${kit?.behaviorId === b.id && kit.states ? 'veri kitinden ' : ''}bakın; zor anlarda seçilmiş olabilirler.`);
    const fam = rows.filter((x) => x.pct !== null && x.events >= 5 && isStrategy(x.label)).sort((a, b) => (b.pct as number) - (a.pct as number))[0];
    // payda tepkisi işaretli olaylar (yüzdeyle aynı taban; "22 olayın 14'ü" %64 sanılmasın)
    const family = fam ? `${q(fam.label)} uyguladığınız ve tepki işaretlediğiniz ${fam.responded} olayın ${possLoc(fam.positive)} ${nameCase(r.child, 'gen')} tepkisi "iyi" ya da "çok iyi" oldu.` : null;
    const dist = rows.map((x) => {
      const xs = inc.filter((i) => { const s = (i.strategy ?? '').trim(); return x.label === NOT_WRITTEN ? !s : x.label === OFF_LIST ? !!s && !b.strategies.includes(s) : s === x.label; });
      const by = (lo: number, hi: number) => xs.filter((i) => i.response !== null && (i.response as number) >= lo && (i.response as number) <= hi).length;
      return [x.label, String(by(4, 5)), String(by(3, 3)), String(by(1, 2)), String(xs.filter((i) => i.response === null || i.response === undefined).length)];
    });
    const details: Detail[] = [{ title: 'Tepki dağılımı', lines: [
      'Tepkiyi ebeveyn işaretler. Strateji ve tepki "birlikte görüldü" denir; neden-sonuç iddiası yok.',
      `${inc.length} olay, tepkisi işaretli ${inc.filter((i) => i.response !== null && i.response !== undefined).length}.`,
    ], table: { columns: ['Strateji', 'İyi (4–5)', 'Orta (3)', 'Kötü (1–2)', 'Tepki işaretlenmedi'], rows: dist } }];
    return { line: null, behaviorId: b.id, behaviorTitle: b.title, choices, rows, general, evaluation, advice, family, details, kit, early: null, kitNote: kit ? null : KIT_NOTE };
  }

  /* --- Bölüm 4b · Veri kiti (R12, R14, durum başına strateji; Aşama 2, yalnız uzman) --- */
  // Hesaplanmıyorsa ekranda yalnız bilgi notu (kullanıcı kararı 15 Aralık 2026: "kısa, net, sadece bilgilendirme; yönlendirme yok")
  function kitSection(prefer: string | null): KitSection | null {
    const has = (b: TBehavior) => !!((b.antecedent_options ?? []).length || (b.consequence_options ?? []).length)
      || spanInc.some((i) => i.behavior_id === b.id && (choiceOf(i.antecedent_choice) || choiceOf(i.consequence_choice)));
    const cand = active.filter(has);
    if (!cand.length) return null;
    const nChosen = (b: TBehavior) => spanInc.filter((i) => i.behavior_id === b.id && choiceOf(i.antecedent_choice)).length;
    const b = cand.find((x) => x.id === prefer) ?? [...cand].sort((x, y) => nChosen(y) - nChosen(x))[0];
    const inc = spanInc.filter((i) => i.behavior_id === b.id);
    const total = inc.length;
    const card = cards.find((c) => c.id === b.id);
    const isPos = (i: TIncident) => (i.response ?? 0) >= 4;
    const hasResp = (i: TIncident) => i.response !== null && i.response !== undefined;
    const responded = inc.filter(hasResp);
    const general = pct(responded.filter(isPos).length, responded.length);

    // R12 tetikleyici: en az 10 olayda listeden seçim; en sık olan olayların en az %30'u ve en az 5 olay
    const chosen = inc.filter((i) => choiceOf(i.antecedent_choice));
    let triggers: KitTriggers | null = null;
    let topTrigger: string | null = null;
    const trigFoot = '**Olayların payı:** tetikleyicinin seçildiği olayların bütün olaylara oranı. **Olay:** o tetikleyicinin seçildiği olay sayısı.';
    if ((b.antecedent_options ?? []).length || chosen.length) {
      if (chosen.length < 10) {
        // Eşik altı (kullanıcı kararı 15 Aralık 2026): ekranda "n / N olay" sayımı + taslak Bulgu; pay ve "en sık" cümlesi yok
        let early: KitTriggers['early'] = null;
        if (chosen.length) {
          const m = new Map<string, number>();
          for (const i of chosen) { const c = choiceOf(i.antecedent_choice)!; m.set(c, (m.get(c) ?? 0) + 1); }
          const rows = [...m.entries()].map(([label, events]) => ({ label, events }))
            .sort((x, y) => Number(x.label === OTHER) - Number(y.label === OTHER) || y.events - x.events);
          const top = rows.find((x) => x.label !== OTHER);
          const need = 'Pay için en az 10 seçimli olay gerekir.';
          const head = cards.find((c) => c.id === b.id)?.fresh ? 'İlk kayıtlar: l' : 'Bu dönemde l';
          early = { rows, chosen: chosen.length, evaluation: [top && top.events >= 2
            ? `${head}isteden seçim yapılan ${cnt(chosen.length)} olayın ${possLoc(top.events)} tetikleyici ${q(top.label)}. ${need}`
            : `${head}isteden seçim yapılan ${cnt(chosen.length)} olay var. ${need}`] };
        }
        triggers = { line: `Tetikleyici için kayıt az: listeden tetikleyici seçilen ${chosen.length} olay; en az 10 gerekir.`, evaluation: [], advice: [], details: [], foot: trigFoot, rows: [], total, early };
      } else {
        const m = new Map<string, number>();
        for (const i of chosen) { const c = choiceOf(i.antecedent_choice)!; m.set(c, (m.get(c) ?? 0) + 1); }
        const rows = [...m.entries()].map(([label, events]) => ({ label, events, pct: (events / total) * 100, dim: false }))
          .sort((x, y) => Number(x.label === OTHER) - Number(y.label === OTHER) || y.events - x.events);
        if (total > chosen.length) rows.push({ label: 'Seçilmedi', events: total - chosen.length, pct: ((total - chosen.length) / total) * 100, dim: true });
        const top = rows.filter((x) => !x.dim && x.label !== OTHER).sort((x, y) => y.events - x.events)[0];
        const evaluation: string[] = [], advice: string[] = [];
        if (top && top.pct >= 30 && top.events >= 5) {
          topTrigger = top.label;
          const share = top.pct > 50 ? 'yarısından fazlası' : top.pct === 50 ? 'yarısı' : top.pct > 100 / 3 ? 'üçte birinden fazlası' : pctPoss(top.pct);
          evaluation.push(`En sık tetikleyici ${q(top.label)}; olayların ${share}.`);
          advice.push('Bu durumda önceden yapılacakları aileyle birlikte netleştirin.');
        } else evaluation.push('Öne çıkan tetikleyici yok: hiçbiri olayların en az %30\'unda ve en az 5 olayda seçilmedi.');
        triggers = { line: null, evaluation, advice, foot: trigFoot, rows, total, early: null, details: [{ lines: [
          'Bölüm 4b\'deki sayılar olay sayısıdır; bir olayda tek tetikleyici seçilir.',
          `${total} olay.`,
        ] }] };
      }
    }

    // R14 sonuç önce / sonra (müdahale işareti gerekir; her dönemde en az 10 olay). Göreli değişim yazılmaz.
    let consequence: KitConsequence | null = null;
    const consFoot = '**Öncesi, sonrası:** o sonucun seçildiği olayların, o dönemdeki bütün olaylara oranı; olay sayıları Ayrıntı\'da.';
    if ((b.consequence_options ?? []).length || inc.some((i) => choiceOf(i.consequence_choice))) {
      const ph = card?.r2 ?? (card?.phases.length ? card.phases[card.phases.length - 1] : null);
      const base = { evaluation: [] as string[], advice: [] as string[], details: [] as Detail[], foot: consFoot, phase: ph?.label ?? '', starts_on: '', na: 0, nb: 0, rows: [] as KitConsequence['rows'] };
      if (!ph) consequence = { ...base, line: (r.phases ?? []).some((p) => p.behavior_id === b.id && inWin(p.starts_on))
        ? 'Sonuç önce / sonra için dönem yetmiyor: müdahale işareti raporun ilk haftasında. Daha uzun bir dönem seçin.'
        : 'Sonuç önce / sonra için müdahale işareti gerekir (hedef davranış kartında "Yeni dönem").' };
      else {
        const startsOn = card!.phases.find((p) => p.index === ph.index)?.starts_on ?? w.cols[ph.index].start;
        const A = inc.filter((i) => weekOf(trDay(i.occurred_at)) < ph.index), Z = inc.filter((i) => weekOf(trDay(i.occurred_at)) >= ph.index);
        if (A.length < 10 || Z.length < 10) {
          consequence = { ...base, starts_on: startsOn, na: A.length, nb: Z.length,
            line: `Sonuç önce / sonra için kayıt az: müdahaleden önce ${A.length}, sonra ${Z.length} olay; her dönemde en az 10 gerekir.` };
        } else {
          const labels = new Set<string>();
          for (const i of inc) { const c = choiceOf(i.consequence_choice); if (c) labels.add(c); }
          const cnt2 = (xs: TIncident[], l: string | null) => xs.filter((i) => choiceOf(i.consequence_choice) === l).length;
          const rows = [...labels].map((label) => ({ label, ca: cnt2(A, label), cz: cnt2(Z, label) }))
            .sort((x, y) => Number(x.label === OTHER) - Number(y.label === OTHER) || y.ca + y.cz - (x.ca + x.cz));
          const none = { label: 'Seçilmedi', ca: cnt2(A, null), cz: cnt2(Z, null) };
          if (none.ca + none.cz) rows.push(none);
          const evaluation: string[] = [], advice: string[] = [];
          const moveOf = (x: (typeof rows)[number]) => {
            const s0 = roundHalfUp((x.ca / A.length) * 100), s1 = roundHalfUp((x.cz / Z.length) * 100);
            keep(s0, s1);
            return { label: q(x.label), text: `${q(x.label)} ${numCase(`%${s0}`, 'abl')} ${numCase(`%${s1}`, 'dat')}` };
          };
          const fell = rows.filter((x) => x.label !== 'Seçilmedi' && atLeast((x.ca / A.length - x.cz / Z.length) * 100, 20)).map(moveOf);
          const rose = rows.filter((x) => x.label !== 'Seçilmedi' && atLeast((x.cz / Z.length - x.ca / A.length) * 100, 20)).map(moveOf);
          if (fell.length || rose.length) {
            evaluation.push(`Müdahaleden sonra sonuçların olaylardaki payı değişti: ${[fell.length ? `${andList(fell.map((x) => x.text))} düştü` : '', rose.length ? `${andList(rose.map((x) => x.text))} çıktı` : ''].filter(Boolean).join(', ')}.`);
            const firstBefore = rows.filter((x) => x.label !== 'Seçilmedi' && x.label !== OTHER).sort((x, y) => y.ca - x.ca)[0];
            if (topTrigger && firstBefore?.ca) advice.push(`Seansta şu hipotezi sınayın: ${q(topTrigger)} → ${q(b.title)} → ${q(firstBefore.label)}. Ev kaydı davranışın işlevini kanıtlamaz.`);
          } else evaluation.push('Sonuçların payı müdahaleden önce ve sonra benzer.');
          consequence = { ...base, line: null, starts_on: startsOn, na: A.length, nb: Z.length, evaluation, advice,
            rows: rows.map((x) => ({ label: x.label, a: (x.ca / A.length) * 100, b: (x.cz / Z.length) * 100, dim: x.label === 'Seçilmedi' })),
            details: [{ lines: [
              'Göreli değişim ("%69 azaldı") küçük tabanda abartır; bu yüzden olayların payı ve sayısı birlikte verilir.',
              'Aileye giden sürümde yer almaz: ebeveyni suçlar gibi okunabilir.',
            ], table: { columns: ['Sonuç (olay)', 'Öncesi', 'Sonrası'], rows: [
              ...rows.map((x) => [x.label, String(x.ca), String(x.cz)]),
              ['Bütün olaylar', String(A.length), String(Z.length)],
            ] } }] };
        }
      }
    }

    // Durum başına strateji (R11 hücre düzeyinde): her durum ≥ 5 olayla, içinde ≥ 5 olaylı stratejiler
    let states: KitStates | null = null;
    let focus: KitSection['focus'] = null;
    if (chosen.length >= 10) {
      const byState = new Map<string, TIncident[]>();
      for (const i of chosen) { const c = choiceOf(i.antecedent_choice)!; byState.set(c, [...(byState.get(c) ?? []), i]); }
      const share = (xs: TIncident[]) => { const rr = xs.filter(hasResp); return pct(rr.filter(isPos).length, rr.length); };
      const tagFor = (p: number | null, positive: number): KitStateRow['tag'] =>
        p !== null && general !== null && atLeast(p - general, 20) && positive >= 3 ? 'above' : p !== null && general !== null && atLeast(general - p, 20) ? 'below' : null;
      const groups: KitState[] = [], others: string[] = [];
      const strategyNames = [...b.strategies, NOT_WRITTEN, OFF_LIST];
      const matrix: string[][] = [];
      const usedS = strategyNames.filter((sn) => chosen.some((i) => strategyOf(b, i) === sn));
      const cell = (xs: TIncident[]) => {
        if (!xs.length) return '–';
        // payda tepkisi işaretlenen olay: yazan kesir yüzdeyi verir
        const pos = xs.filter(isPos).length, rated = xs.filter(hasResp).length, p = share(xs);
        return rated ? `${pos} / ${rated}${xs.length >= 5 && p !== null ? ` · %${roundHalfUp(p)}` : ''}` : 'tepki yok';
      };
      const ordered = [...byState.entries()].sort((x, y) => Number(x[0] === OTHER) - Number(y[0] === OTHER) || y[1].length - x[1].length);
      for (const [label, xs] of ordered) {
        matrix.push([label, ...usedS.map((sn) => cell(xs.filter((i) => strategyOf(b, i) === sn))), cell(xs)]);
        if (xs.length < 5) { others.push(label); continue; }
        const rows: KitStateRow[] = [];
        const small: { label: string; n: number }[] = [];
        for (const sn of usedS) {
          const ys = xs.filter((i) => strategyOf(b, i) === sn);
          if (!ys.length) continue;
          if (ys.length < 5) { small.push({ label: sn, n: ys.length }); continue; }
          const positive = ys.filter(isPos).length, p = share(ys);
          rows.push({ label: sn, events: ys.length, positive, pct: p, tag: tagFor(p, positive), rest: null });
        }
        rows.sort((x, y) => y.events - x.events);
        if (small.length) rows.push({ label: `${rows.length ? '5 olaydan az' : 'Hiçbir strateji 5 olaya ulaşmadı'}: ${small.map((x) => x.label).join(', ')}`,
          events: small.reduce((s2, x) => s2 + x.n, 0), positive: 0, pct: null, tag: null, rest: rows.length ? 'some' : 'none' });
        groups.push({ label, events: xs.length, positive: xs.filter(isPos).length, pct: share(xs), rows });
      }
      const evaluation: string[] = [], advice: string[] = [];
      for (const g of groups) {
        const up = g.rows.filter((x) => x.tag === 'above').map((x) => q(x.label));
        if (up.length) evaluation.push(`${q(g.label)} durumunda ${andList(up)} genelin üzerinde.`);
      }
      const ranked = groups.filter((g) => g.pct !== null && g.label !== OTHER);
      const low = ranked.length >= 2 ? [...ranked].sort((x, y) => (x.pct as number) - (y.pct as number) || y.events - x.events)[0] : null;
      if (low) {
        const none = !low.rows.some((x) => !x.rest);
        focus = { state: low.label, none };
        evaluation.push(`${q(low.label)} olumlu tepki payı en düşük durum${none ? '; hiçbir strateji 5 kez denenmedi' : ''}.`);
        advice.push(`${q(low.label)} durumunu seansta aileyle konuşun; kararlaştırdığınız stratejiyi hedef davranışın listesine eklerseniz sonraki rapor bu durumu ayrıca gösterir.`);
      }
      if (!evaluation.length) evaluation.push('Durumlar arasında belirgin bir fark görünmüyor.');
      states = {
        line: groups.length ? null : 'Durum başına strateji için kayıt az: hiçbir durum 5 olaya ulaşmadı.',
        caption: 'Her durumun ilk satırı o durumdaki bütün olaylar; altında ebeveynin uyguladığı stratejiler. 5 olaydan az kullanılan stratejiler tek satırda toplanır.',
        groups, others, general, evaluation, advice,
        foot: `**Olumlu tepki payı:** çocuğun tepkisinin 4 ya da 5 işaretlendiği olayların, o satırda tepkisi işaretlenen olaylara oranı. **Olay:** o satırdaki olay sayısı.${general === null ? '' : ` Kesikli çizgi: bütün olaylarda olumlu tepki payı (%${roundHalfUp(general)}).`} —: 5 olaydan az, oran yazılmaz; hücreler Ayrıntı tablosunda.`,
        details: [{ title: 'Tetikleyici × strateji tablosunun tamamı', lines: [
          'Hücre: olumlu tepki / o durumda o stratejinin kullanıldığı ve tepkisi işaretlenen olay. Yüzdesi olmayan hücre 5 olaydan az, yorumlanmaz.',
        ], table: { columns: ['Durum', ...usedS, 'Toplam'], rows: matrix } }],
      };
    }
    if (!triggers && !consequence && !states) return null;
    return { behaviorId: b.id, behaviorTitle: b.title, triggers, consequence, states, focus };
  }
  // Bölüm 1: veri kiti varsa olumlu R2 önerisine "Sıradaki odak" eki (rapor.md §3.2)
  if (strategy?.kit?.focus) {
    const c = cards.find((x) => x.id === strategy.kit!.behaviorId);
    const f = strategy.kit.focus;
    if (c && c.result === 'good' && c.r2 && c.advice.length) {
      c.advice[0] += ` Olumlu tepki payı en düşük durum ${q(f.state)}${f.none ? ' ve hiçbir strateji 5 kez denenmedi' : ''} (durum başına strateji); bu durumda ne yapıldığını seansta aileyle konuşun.`;
    }
  }
  // Bölüm 4'te olmayan davranışların strateji tablosu kendi Ayrıntı'sında (§3.2, 7)
  for (const c of cards) {
    if (strategy?.behaviorId === c.id && !strategy.line) continue;
    const b = active.find((x) => x.id === c.id)!;
    const inc = winInc.filter((i) => i.behavior_id === c.id);
    if (!inc.some((i) => (i.strategy ?? '').trim())) continue;
    const { rows, buckets } = strategyRows(b, inc);
    const mostPart = (xs: TIncident[]) => {
      const m = new Map<Part, number>();
      for (const i of xs) { const p = partOfMinutes(trMinutes(i.occurred_at)); m.set(p, (m.get(p) ?? 0) + 1); }
      return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
    };
    c.details.push({ title: 'Strateji', lines: [], table: { columns: ['Ebeveynin uyguladığı strateji', 'Olay', 'Olumlu tepki payı', 'En sık zaman'],
      rows: rows.filter((x) => x.events).map((x) => [x.label, String(x.events), pctTxt(x.pct), mostPart(buckets.get(x.label) ?? [])]) } });
  }

  /* --- Başlık, kayıt yeterliliği, özet --- */
  // kısa görünümde rozetler izlemenin başladığı günden düne kadar (kartlardaki sayımlarla aynı aralık)
  const spanAction = shortView ? [...action].filter((d) => d >= spanStart && d <= spanEnd).length : actionDays.length;
  // Bir hedef davranışa bağlanmamış ("Hiçbiri") olaylar da sayılır; bölümler yalnız bağlı olanları sayar (103 ↔ 97 gibi), fark başlıkta yazar
  // burada olayı olan davranışlar sayılır; yeni eklenip henüz olayı olmayan davranış sayıya girmez
  const loose = spanInc.length - linked.length;
  const badges = [loose > 0 && linked.length > 0
    ? `${cnt(spanInc.length)} olay, ${poss(linked.length)} ${cnt(new Set(linked.map((i) => i.behavior_id)).size)} hedef davranışta`
    : `${spanInc.length ? `${cnt(spanInc.length)} olay` : 'Olay yok'}, ${active.length ? `${cnt(active.length)} hedef davranış` : 'hedef davranış yok'}`,
    `Ebeveyn ${shortView ? spanDays : N * 7} günün ${possLoc(spanAction)} işlem ${spanAction ? 'yaptı' : 'yapmadı'}`];
  keep(spanInc.length, linked.length, active.length, shortView ? spanDays : N * 7, spanAction, N);
  // Aşama 2: tetikleyici listesi olan bir hedef davranış varsa tetikleyici sayılabilir; yoksa serbest metin
  const warnings = active.some((b) => (b.antecedent_options ?? []).length) ? [] : ['Tetikleyici serbest metin'];
  if (!r.completions.some((c) => c.status === 'declined' && c.decline_reason && inWin(c.date))) warnings.push('"Yapamam" nedeni boş');
  if (w.end < TRACE_START) warnings.push(`Geri alma kaydı bu dönemde yok (${numCase(longDate(TRACE_START), 'abl')} beri tutuluyor)`);
  else if (w.start < TRACE_START) warnings.push(`Geri alma kaydı ${numCase(longDate(TRACE_START), 'abl')} beri tutuluyor`);
  if (hollowCount >= N / 2 && !shortView) warnings.push(`Haftaların ${hollowCount * 2 > N ? 'yarısından çoğunda' : 'yarısında'} kayıt az`);

  // Özet ve öneriler (rapor.md §3.1; kullanıcı seçimi 2 Aralık 2026 "B, etiketli özet"): cümle yerine etiketli satırlar.
  // Olumlu · Olumsuz · Değişmedi · Kayıt az · Örüntü · Seansta; boş satır yazılmaz, "Seansta" her zaman vardır.
  // Her ad kendi bölümüne bağlantıdır (section); özet yeni sayı üretmez, en çok bir anahtar sayı taşır (en önemli değişim).
  const res = cards.filter((c) => c.result !== 'few');
  const badSideOf = (c: BehaviorCard) => (c.downGood ? 'above' : 'below');
  const r4Bad = (c: BehaviorCard) => !!c.r4 && c.r4.side === badSideOf(c);
  const goods = res.filter((c) => c.result === 'good'), bads = res.filter((c) => c.result === 'bad'), sames = res.filter((c) => c.result === 'same');
  const fews = cards.filter((c) => c.result === 'few');
  const rc = routines?.compare.filter((c) => c.a !== null && c.b !== null && c.tag.dir !== 'same' && c.tag.dir !== 'few') ?? [];
  const rNom = (title: string) => (title === 'Rutin dışı adımlar' ? title : routineNom(title));
  const dip = rc.filter((c) => c.tag.dir === 'up' && c.negRun && !c.negRun.toEnd);
  const ups = rc.filter((c) => c.tag.dir === 'up'), downs = rc.filter((c) => c.tag.dir === 'down');
  // En önemli değişim: R2 sonucu olan hedef davranışlar arasında mutlak göreli değişimi en büyük olan (eşitlikte olay sayısı);
  // R2 yoksa en büyük rutin puan farkı. Özetin tek anahtar sayısı budur.
  const r2s = cards.filter((c) => c.r2 && c.r2.dir !== 'same' && c.r2.dir !== 'few' && c.r2.p !== null)
    .sort((a, b) => (b.r2!.p as number) - (a.r2!.p as number) || b.incidents - a.incidents);
  const keyCard = r2s[0] ?? null;
  const big = keyCard ? null : [...rc].sort((a, b) => Math.abs(b.diff as number) - Math.abs(a.diff as number))[0] ?? null;
  const keyNote = (c: BehaviorCard) => {
    if (c !== keyCard) return null;
    const d = c.r2!, isDur = c.main === 'duration';
    // iki ucuyla: göreli değişim ("%69 azaldı") tek başına verilmez (Akl ve ark. 2011)
    const from = numCase(half(d.m0), 'abl');
    return isDur ? `olay başına ${from} ${half(d.m1)} dakikaya ${d.dir === 'down' ? 'kısaldı' : 'uzadı'}`
      : `haftada ${from} ${half(d.m1)} olaya ${d.dir === 'down' ? 'düştü' : 'çıktı'}`;
  };
  const bigNote = (c: (typeof rc)[number]) => (c === big ? `onay oranı ${pctMove(c.a as number, c.b as number)}` : null);
  type Item = { name: string; note: string | null; section: 1 | 2 | 3 | 4 };
  const good: Item[] = [], bad: Item[] = [], same: Item[] = [];
  // kanıt düzeyi (CDC) karşılanmadıysa ad çekinceyle ("henüz kesin değil")
  const sure = (c: BehaviorCard, note: string | null) => (c.evidence === 'tentative' ? (note ? `${note}, henüz kesin değil` : 'henüz kesin değil') : note);
  for (const c of goods) if (!r4Bad(c)) good.push({ name: c.title, note: sure(c, keyNote(c)), section: 1 });
  for (const c of ups) good.push({ name: rNom(c.title), section: 2,
    note: dip.includes(c) ? `onay oranı ${c.negRun!.h1}.–${c.negRun!.h2}. haftalarda düştü, yeniden yükseliyor` : bigNote(c) });
  // Güçlü yanlar da yazılır: rutini listede olmayan yerleşen adımlar (en çok 2; rapor.md §14)
  for (const x of (routines?.steps ?? []).filter((y) => y.cls === 'Yerleşen' && !ups.some((u) => u.title === y.routine)).slice(0, 2)) good.push({ name: x.title, note: 'adım', section: 2 });
  for (const c of cards) if (r4Bad(c)) bad.push({ name: c.title, section: 1,
    note: `${c.r4!.since ? `${c.r4!.since}. haftadan beri ` : ''}başlangıç aralığının ${c.downGood ? 'üstünde' : 'altında'}` });
  for (const c of bads) if (!r4Bad(c)) bad.push({ name: c.title, note: keyNote(c) ?? moreText(c), section: 1 });
  for (const c of downs) bad.push({ name: rNom(c.title), note: bigNote(c) ?? 'onay oranı düştü', section: 2 });
  for (const c of routines?.compare ?? []) if (c.negRun?.toEnd && !downs.includes(c as (typeof rc)[number])) bad.push({ name: rNom(c.title), note: 'onay oranı son haftalarda düşüyor', section: 2 });
  // en az 10 puan düşen adım, sınıfı "Desteğe ihtiyaç duyan" olsa da Değişmedi sayılmaz
  const fellStep = (y: StepRow) => y.cls === 'Gerileyen' || (y.cls === 'Desteğe ihtiyaç duyan' && (y.last as number) - (y.first as number) <= -10);
  for (const x of routines?.steps.filter(fellStep) ?? []) bad.push({ name: x.title, note: 'adım', section: 2 });
  for (const c of sames) if (!r4Bad(c)) same.push({ name: c.title, note: null, section: 1 });
  for (const x of routines?.steps.filter((y) => y.cls === 'Desteğe ihtiyaç duyan' && !fellStep(y)) ?? []) same.push({ name: x.title, note: 'adım', section: 2 });
  // Satır: adlar virgülle; her ad bağlantı, not ayraç içinde düz yazı. En çok 5 ad, kalanı "ve n konu daha".
  const listParts = (xs: Item[]): DigestPart[] => {
    const out: DigestPart[] = [];
    xs.slice(0, 5).forEach((x, i) => {
      if (i) out.push({ text: ', ' });
      out.push({ text: x.name, section: x.section });
      if (x.note === 'adım') out.push({ text: ' adımı' });
      else if (x.note) out.push({ text: ` (${x.note})` });
    });
    if (xs.length > 5) out.push({ text: ` ve ${cnt(xs.length - 5)} konu daha` });
    return out;
  };
  const digest: DigestRow[] = [];
  if (good.length) digest.push({ key: 'good', label: 'Olumlu', parts: listParts(good) });
  if (bad.length) digest.push({ key: 'bad', label: 'Olumsuz', parts: listParts(bad) });
  if (same.length) digest.push({ key: 'same', label: 'Değişmedi', parts: listParts(same) });
  if (shortView) digest.push({ key: 'few', label: 'Kayıt az', parts: [{ text: `Kayıt ${cnt(spanDays)} gün; karşılaştırma yok, ilk sayımlar gösteriliyor.` }] });
  else if (fews.length || hollowCount >= N / 2) {
    const parts = listParts(fews.map((c) => ({ name: c.title, note: null, section: 1 as const })));
    if (hollowCount >= N / 2) parts.push({ text: `${parts.length ? '. ' : ''}Haftaların ${hollowCount * 2 > N ? 'yarısından çoğunda' : 'yarısında'} kayıt az; değerlendirmeler temkinli okunmalı.` });
    digest.push({ key: 'few', label: 'Kayıt az', parts });
  }
  // Örüntü: R10 yoğunlaşma ve R11 "genelin üzerinde" stratejisi (hangisi varsa)
  const above = strategy?.rows.find((x) => x.tag === 'above');
  const pattern: DigestPart[] = [];
  if (time?.focus) pattern.push({ text: 'Olaylar en çok ' }, { text: `${time.focus.cluster} ${PART_PL[time.focus.part]}`, section: 3 }, { text: '.' });
  if (above) pattern.push({ text: pattern.length ? ' ' : '' }, { text: q(above.label), section: 4 }, { text: ' olumlu tepkiyle genelden daha sık birlikte görüldü.' });
  if (pattern.length) digest.push({ key: 'pattern', label: 'Örüntü', parts: pattern.filter((x) => x.text) });
  // Seansta: dikkat gereken ilk iki konunun eylemi; yoksa olumlu davranış için "sürdürün"; o da yoksa genel cümle.
  // Öncelik: (a) R4 olumsuz, (b) R2 / R2a olumsuz, (c) desteğe ihtiyaç duyan adım, (d) rutinde son haftaya kadar süren azalma, (e) gerileyen adım.
  const acts: string[] = [];
  for (const c of cards) if (r4Bad(c)) acts.push(`${q(c.title)} için ${c.downGood ? 'artışın' : 'azalmanın'} başladığı dönemde evde neyin değiştiğini sorun`);
  for (const c of cards) if (c.result === 'bad' && !r4Bad(c)) acts.push(`${q(c.title)} için o dönemde evde neyin değiştiğini sorun`);
  for (const x of routines?.steps.filter((y) => y.cls === 'Desteğe ihtiyaç duyan').sort((y, z) => (y.last as number) - (z.last as number)) ?? []) acts.push(`${q(x.title)} adımını küçültmeyi ya da saatini değiştirmeyi konuşun`);
  for (const c of routines?.compare ?? []) if (c.negRun?.toEnd) acts.push(`${c.title === 'Rutin dışı adımlar' ? 'rutin dışı adımların' : routineGen(c.title)} uzayıp uzamadığını sorun`);
  // rutininin azalması zaten sorulan adım yinelenmez
  for (const x of routines?.steps.filter((y) => y.cls === 'Gerileyen' && !routines.compare.some((c) => c.id === y.routineId && c.negRun?.toEnd)) ?? []) acts.push(`${q(x.title)} adımında onay oranının düştüğü dönemde neyin değiştiğini sorun`);
  const top = acts.slice(0, 2);
  if (!top.length && goods.length) top.push(`${q(goods[0].title)} için evde neyin işe yaradığını sorun`);
  digest.push({ key: 'session', label: 'Seansta', parts: [{ text: top.length ? top.map((x) => `${cap(x)}.`).join(' ') : 'Kayıtları aileyle birlikte gözden geçirin.' }] });

  // Aile "Kısaca" (A1–A4): sayı yok, öneri yok
  const family: string[] = [];
  // A1: azalan / artan (yöne göre olumlu) sayılar, kısalan / uzayan süreler
  const a1 = ([
    [goods.filter((c) => c.main !== 'duration' && c.downGood), 'azaldı'],
    [goods.filter((c) => c.main !== 'duration' && !c.downGood), 'arttı'],
    [goods.filter((c) => c.main === 'duration' && c.downGood), 'artık daha kısa sürüyor'],
    [goods.filter((c) => c.main === 'duration' && !c.downGood), 'artık daha uzun sürüyor'],
  ] as [BehaviorCard[], string][]).filter(([xs]) => xs.length).map(([xs, v]) => `${andList(xs.map((c) => c.title))} ${v}`);
  if (a1.length) family.push(`${a1.join('; ')}.`);
  const bestR = rc.filter((c) => c.tag.dir === 'up').sort((a, b) => (b.diff as number) - (a.diff as number))[0];
  if (bestR) {
    const sup = routines?.steps.filter((x) => x.cls === 'Desteğe ihtiyaç duyan').sort((x, y) => (x.last as number) - (y.last as number))[0];
    family.push(`${cap(bestR.title === 'Rutin dışı adımlar' ? bestR.title : routineNom(bestR.title))} son ${N} haftada ${(bestR.diff as number) >= 20 ? 'çok daha sık' : 'daha sık'} tamamlandı.${sup ? ` ${q(sup.title)} adımı hâlâ en çok desteğe ihtiyacı olan adım.` : ''}`);
  }
  for (const c of bads) family.push(`${c.title} son haftalarda ${moreText(c)}; uzmanınız bunu seansta sizinle konuşacak.`);
  if (time?.focus) family.push(`Zorlanmalar en çok ${time.focus.cluster} ${PART_PL[time.focus.part]} kaydedildi.`);
  // 12 Aralık 2026 (kullanıcı isteği, aile raporu literatüre göre): kısa veride boş kalmasın; ebeveynin kayıt emeği
  // yerine kısa bir ön bilgi. Sayı ve öneri yok.
  if (!family.length && actionDays.length && perWeekAction.filter((x) => x > 0).length < 5) {
    // Kayıt daha eskiye gidiyorsa neden kaydın azlığı değil, raporun kısalığıdır (§17)
    const steps = shortView ? [] : (routines?.steps ?? []).map((x) => ({ title: x.title, v: stepWhole(x) })).filter((x): x is { title: string; v: number } => x.v !== null).sort((x, y) => y.v - x.v);
    const hi = steps[0], lo = steps[steps.length - 1];
    if (hi && lo && hi.v - lo.v >= 20) family.push(`En sık tamamlanan adım ${q(hi.title)}, en az tamamlanan ${q(lo.title)}.`);
    family.push(!shortView && dataAge(r).days > N * 7 + 7
      ? `Bu rapor ${N} haftayı gösteriyor; değişimi karşılaştırmak için daha uzun bir dönem gerekiyor.`
      : 'İlk kayıtlarınız geldi; değişimi görebilmek için birkaç hafta daha kayıt gerekiyor.');
  }

  const out: TrendReport = {
    weeks: w.cols, n: N, start: w.start, end: w.end,
    title: 'Davranış trendi', period: shortView ? `${rangeText(spanStart, spanEnd)}, ${spanDays}\u00a0gün` : `${rangeText(w.start, w.end)}, ${N}\u00a0hafta`,
    span: { start: spanStart, end: spanEnd, short: shortView },
    adequacy: { badges, warnings },
    digest, family: family.slice(0, 4),
    behaviors: cards, emptyBehaviors, emptyAsk, noBehaviors: !active.length,
    quiet: active.filter((b) => !cards.some((c) => c.id === b.id)).map((b) => ({ id: b.id, title: b.title, measure: mainKind(b.log_types),
      bound: b.direction === 'increase' ? 'min' as const : 'max' as const, logging: b.parent_logging })),
    routines, time, strategy,
    targets: r.targets ?? null,
    today: r.today, dailyDays: routineDays, dailySessions: routineDays.map(sessionOn),
    short: shortView && cards.every((c) => !!c.daily) && (routines?.lines ?? []).every((l) => !!l.daily),
    mode: daysMode ? 'days' : 'weeks', requested: daysMode ? 2 : r.weeks,
    footer: {
      u: 'Ailenin uygulamada bıraktığı kayıtların özetidir; tanı ya da değerlendirme değildir. Karşılaştırma yalnız çocuğun kendi önceki haftalarıyladır.',
      a: 'Sizin Leikki\'de bıraktığınız kayıtların özetidir; tanı ya da değerlendirme değildir.',
    },
    numbers: [],
  };
  out.numbers = [...numbers];
  return out;
}

/* ---------- Kısa özet (danışan › Gelişim, Moyo Mercek 2) ---------- */
// Özetin yön satırları ve seans önerisi (Örüntü ve Kayıt az raporda kalır)
export const shortDigest = (t: TrendReport) => t.digest.filter((r) => r.key === 'good' || r.key === 'bad' || r.key === 'same' || r.key === 'session');
