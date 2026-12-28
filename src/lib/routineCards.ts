// Ev Rutinleri › rutin kartları (kullanıcı seçimi 2 Aralık 2026 "R2" + dikkat satırı; ortak sozlesme/rapor.md §3.3a).
// Her rutin bir kart: son 7 günün onay oranı, rapor penceresinin haftalık çizgisi (ilk 4 hafta → son 4 hafta) ve adım
// satırları (adım sınıfı, son 7 gün kutuları, son 4 haftanın oranı). Sayılar raporla aynı kaynaktan: sınıf, haftalık oran ve
// 4 haftalık oran buildTrend'den gelir; burada yalnız son 7 günün kutuları ve oranı hesaplanır. Bugün sayılmaz (gün bitmedi).
import type { StepMark } from './daily.ts';
import { addDays, dayCell, isQuiet, occursOn, rated, type CellState, type Completion } from './metrics.ts';
import { roundHalfUp } from './trendText.ts';
import type { StepClass, TrendReport, TTask } from './trendCore.ts';
import { byText } from './trCase.ts';

export type StepLine = {
  task: TTask; routine: string; cls: StepClass | null;
  cells: { date: string; state: CellState }[];
  rate4: number | null;   // raporun son 4 haftası: onaylanan ÷ planlanan gün
  // Tek seferlik adım (tekrarı yok): 7 kutu yerine tek durum hapı (kullanıcı isteği 12 Aralık 2026). Son kaydın günü ve durumu;
  // kayıt yoksa planlandığı gün. Tekrarlayan adımda null.
  once: { date: string; state: CellState } | null;
  // G1 (kullanıcı kararı 15 Aralık 2026): kısa dönemde gün gün ikili işaret (kartın strip günleri, bugün dahil) ve sayımı (bugünsüz);
  // uzun dönemde izlenen haftalar ve son 4 hafta (raporla aynı)
  marks: StepMark[]; count14: { a: number; p: number };
  weeks: { a: number; p: number }[]; a4: number | null; p4: number | null;
};
export type RoutineCard = {
  id: string; title: string; sub: string; steps: StepLine[];
  week: number | null; weekApproved: number; weekPlanned: number;   // son 7 tam gün, havuzlu
  rates: (number | null)[];                                         // rapor penceresi, hafta hafta
  first: number | null; last: number | null;                        // ilk 4 hafta → son 4 hafta (rapor R7)
  // Son 14 tam gün, gün gün onay oranı (havuzlu; planlı gün yoksa null) ve iki yarısı: 3 haftadan az veride kartın çizgisi
  // bundan çizilir (kullanıcı isteği 12 Aralık 2026: "2 haftalık data olmasına rağmen çizgi görünmüyor").
  days: (number | null)[]; prev7: number | null; last7: number | null;
  daily: (number | null)[];   // kısa dönem görünümü (§2.5): bugün dahil son 14 gün (bugün içi boş çizilir; gün bitmedi)
  // G1 (kullanıcı kararları 15 Aralık 2026). short: rutinin verisi 4 haftadan az (açılan kartta gün gün, değilse haftalık).
  short: boolean;
  strip: { date: string; a: number; p: number }[];        // tamamlanmış son 14 gün + bugün (rutin yeniyse başladığı günden), gün başına onaylanan / planlı
  prevAP: { a: number; p: number }; lastAP: { a: number; p: number };   // önceki 7 gün → son 7 gün (bugünsüz)
  weekAP: { start: string; a: number; p: number; quiet?: boolean }[];      // izlenen haftalar (rapor penceresi, rutinin başladığı haftadan)
  thisWeek: { a: number; p: number; days: number } | null;   // rapor penceresinden sonra düne kadar ("bu hafta"; karşılaştırmaya girmez)
  quiet?: boolean;                // son 7 günün planlı günleri kayıtsız haftada: "Kayıt yok"
  nextPlanned: string | null;                              // son 7 günde planlı gün yoksa ilk planlı gün (bugün dahil, 60 gün içinde)
};
export type RoutineBoard = {
  dates: string[];            // son 7 tam gün (dün dahil), eskiden yeniye
  weeks: number;              // rapor penceresi (çizginin hafta sayısı)
  cards: RoutineCard[];
  support: StepLine[];        // "Desteğe ihtiyaç duyan" adımlar, kartların sırasıyla (puanla sıralanmaz)
};

export const NO_ROUTINE = '__none';
const NONE = NO_ROUTINE;
const pct = (a: number, p: number) => (p > 0 ? roundHalfUp((a / p) * 100) : null);
const sameDays = (a: number[], b: number[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// "3 adım, her gün" · "2 adım, hafta içi" · "4 adım" (adımların tekrarı aynı değilse yalnız sayı)
export function routineSub(steps: TTask[]): string {
  const n = `${steps.length} adım`;
  const t = steps[0];
  if (!t || steps.some((s) => !s.recurring || s.repeat_kind !== t.repeat_kind)) return n;
  if (t.repeat_kind === 'daily') return `${n}, her gün`;
  if (t.repeat_kind !== 'weekly' || steps.some((s) => !sameDays(s.repeat_days, t.repeat_days))) return n;
  if (t.repeat_days.length === 7) return `${n}, her gün`;
  if (sameDays(t.repeat_days, [1, 2, 3, 4, 5])) return `${n}, hafta içi`;
  if (sameDays(t.repeat_days, [6, 7])) return `${n}, hafta sonu`;
  return `${n}, haftada ${t.repeat_days.length} gün`;
}

export function routineBoard(tasks: TTask[], completions: Completion[], trend: TrendReport | null, today: string): RoutineBoard {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(today, i - 7));
  const groupStart = new Map<string, string>();
  for (const t of tasks) if (t.routine_id) { const s0 = groupStart.get(t.routine_id); if (!s0 || t.start_date < s0) groupStart.set(t.routine_id, t.start_date); }
  const ok = (id: string, d: string) => comp.get(`${id}|${d}`)?.status === 'approved';
  const comp = new Map(completions.map((c) => [`${c.task_id}|${c.date}`, c]));
  // Kartta yalnız süren adımlar: son 4 haftada (bugün dahil) en az bir planlı günü olanlar. Biten adım raporda kalır.
  const from = addDays(today, -28);
  // Yeni eklenip ilk planlı günü henüz gelmemiş adım da kartta (kullanıcı kararı 15 Aralık 2026: "Planlı gün yok · İlk planlı gün: …")
  // ve ayda bir gelen adım: planlı günü 28 günün dışında kalan ay sonlarında karttan düşmez (27 Aralık 2026)
  const soon = (t: TTask) => Array.from({ length: 60 }, (_, i) => addDays(today, i + 1)).some((d) => occursOn(t, d));
  const active = tasks.filter((t) => { for (let d = from; d <= today; d = addDays(d, 1)) if (occursOn(t, d)) return true; return soon(t); });
  const R = trend?.routines ?? null;
  const rowOf = new Map((R?.steps ?? []).map((s) => [s.id, s]));
  const lines = R ? [...R.lines, ...R.hidden] : [];

  const groups = new Map<string, { title: string; steps: TTask[] }>();
  for (const t of active) {
    const id = t.routine_id ?? NONE;
    if (!groups.has(id)) groups.set(id, { title: t.routine_id ? (t.routine_title || 'Rutin') : 'Rutin dışı adımlar', steps: [] });
    groups.get(id)!.steps.push(t);
  }
  // Sıra raporla aynı (planlı adım-günü çok olan önce), "Rutin dışı adımlar" en sonda
  const order = (id: string) => { const i = lines.findIndex((l) => l.id === id); return i < 0 ? lines.length : i; };
  const ids = [...groups.keys()].sort((a, b) => Number(a === NONE) - Number(b === NONE) || order(a) - order(b));

  const cards: RoutineCard[] = ids.map((id) => {
    const g = groups.get(id)!;
    const sorted = [...g.steps].sort((a, b) => byText(a.reminder ?? '99', b.reminder ?? '99') || byText(a.start_date, b.start_date));
    const start = id === NONE ? sorted.map((t) => t.start_date).sort()[0] : (groupStart.get(id) ?? sorted.map((t) => t.start_date).sort()[0]);
    const span = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 864e5);
    const from14 = addDays(today, -14);
    const stripDays: string[] = [];
    for (let d = start > from14 ? (start > addDays(today, -7) ? addDays(today, -7) : start) : from14; d <= today; d = addDays(d, 1)) stripDays.push(d);
    const k0 = trend ? Math.max(0, trend.weeks.findIndex((c) => c.end >= start)) : 0;
    let wa = 0, wp = 0;
    const steps: StepLine[] = sorted.map((task) => {
      const cells = dates.map((date) => {
        const c = comp.get(`${task.id}|${date}`);
        if (rated(task, date)) { wp++; if (c?.status === 'approved') wa++; }
        return { date, state: dayCell(task, c, date, today) };
      });
      const row = rowOf.get(task.id);
      let once: StepLine['once'] = null;
      if (!task.recurring) {
        const own = completions.filter((c) => c.task_id === task.id && c.date <= today).sort((a, b) => byText(b.date, a.date))[0];
        once = own ? { date: own.date, state: dayCell(task, own, own.date, today) } : { date: task.start_date, state: dayCell(task, undefined, task.start_date, today) };
      }
      const marks = stripDays.map((d) => (!occursOn(task, d) ? 'off' as const : isQuiet(task, d) ? 'quiet' as const : ok(task.id, d) ? 'ok' as const : 'miss' as const));
      const count14 = { a: 0, p: 0 };
      stripDays.forEach((d, k) => { if (d === today || marks[k] === 'off' || marks[k] === 'quiet') return; count14.p++; if (marks[k] === 'ok') count14.a++; });
      return { task, routine: g.title, cls: row?.cls ?? null, cells, rate4: row ? pct(row.approved, row.planned) : null, once,
        marks, count14, weeks: row ? row.weekAP.slice(k0) : [], a4: row ? row.approved : null, p4: row ? row.planned : null };
    });
    const days: (number | null)[] = [];
    let pa = 0, pp = 0, la = 0, lp = 0;
    for (let i = 14; i >= 1; i--) {
      const d = addDays(today, -i);
      let a = 0, p = 0;
      for (const task of sorted) if (rated(task, d)) { p++; if (comp.get(`${task.id}|${d}`)?.status === 'approved') a++; }
      days.push(pct(a, p));
      if (i > 7) { pa += a; pp += p; } else { la += a; lp += p; }
    }
    let ta = 0, tp = 0;
    for (const task of sorted) if (occursOn(task, today)) { tp++; if (comp.get(`${task.id}|${today}`)?.status === 'approved') ta++; }
    const li = lines.findIndex((l) => l.id === id);
    const cmp = li >= 0 ? R!.compare[li] : undefined;
    const apOn = (d: string) => { let a = 0, p = 0; for (const task of sorted) if (rated(task, d)) { p++; if (ok(task.id, d)) a++; } return { a, p }; };
    const strip = stripDays.map((d) => ({ date: d, ...apOn(d), quiet: sorted.some((t) => occursOn(t, d) && isQuiet(t, d)) }));
    let thisWeek: RoutineCard['thisWeek'] = null;
    if (trend && addDays(trend.end, 1) <= addDays(today, -1)) {
      thisWeek = { a: 0, p: 0, days: 0 };
      for (let d = addDays(trend.end, 1); d < today; d = addDays(d, 1)) { const x = apOn(d); thisWeek.a += x.a; thisWeek.p += x.p; thisWeek.days++; }
    }
    let nextPlanned: string | null = null;
    const quiet = wp === 0 && dates.some((d) => d < today && sorted.some((t) => occursOn(t, d) && isQuiet(t, d)));
    if (wp === 0 && !quiet) for (let i = 0; i <= 60 && !nextPlanned; i++) { const d = addDays(today, i); if (sorted.some((t) => occursOn(t, d))) nextPlanned = d; }
    return {
      quiet, id, title: g.title, sub: id === NONE ? `${sorted.length} adım` : routineSub(sorted), steps,
      week: pct(wa, wp), weekApproved: wa, weekPlanned: wp,
      rates: li >= 0 ? lines[li].rates.map((x) => (x === null ? null : roundHalfUp(x))) : [],
      first: cmp && cmp.a !== null && cmp.a !== undefined ? roundHalfUp(cmp.a) : null,
      last: cmp && cmp.b !== null && cmp.b !== undefined ? roundHalfUp(cmp.b) : null,
      days, prev7: pct(pa, pp), last7: pct(la, lp), daily: [...days.slice(1), pct(ta, tp)],
      short: span < 28, strip, prevAP: { a: pa, p: pp }, lastAP: { a: la, p: lp },
      weekAP: li >= 0 && trend ? lines[li].weekAP.slice(k0).map((x, k) => ({ start: trend.weeks[k0 + k].start, ...x })) : [],
      thisWeek, nextPlanned,
    };
  });
  const support = cards.flatMap((c) => c.steps.filter((s) => s.cls === 'Desteğe ihtiyaç duyan'));
  return { dates, weeks: trend?.n ?? 0, cards, support };
}

// Kıvılcım çizgi: 0–100 ölçeği, boş haftada çizgi kopar; tek başına kalan hafta nokta olur. Ölçek yazılmaz (yanında değerler).
export function sparkPath(rates: (number | null)[], w: number, h: number, pad = 3): { d: string; dots: { x: number; y: number }[]; last: { x: number; y: number } | null; mid: number } {
  const n = rates.length;
  const x = (i: number) => (n <= 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (n - 1));
  const y = (v: number) => pad + ((100 - Math.max(0, Math.min(100, v))) * (h - 2 * pad)) / 100;
  const r1 = (v: number) => Math.round(v * 10) / 10;
  let d = '';
  const dots: { x: number; y: number }[] = [];
  let last: { x: number; y: number } | null = null;
  rates.forEach((v, i) => {
    if (v === null) return;
    const pt = { x: r1(x(i)), y: r1(y(v)) };
    const prev = i > 0 && rates[i - 1] !== null, next = i + 1 < n && rates[i + 1] !== null;
    if (!prev && !next) dots.push(pt);
    d += `${prev ? 'L' : 'M'}${pt.x} ${pt.y}`;
    last = pt;
  });
  return { d, dots, last, mid: r1(y(50)) };
}
