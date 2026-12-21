// Öğretim görevlisine gösterilecek örnek rapor (kullanıcı isteği 21 Aralık 2026). Uygulamanın kendi örnek ailesine
// (trendSample.ts, phase2 + latest; "Örnek veri" penceresinin verisi) iki hedef davranış ve bir rutin adımı eklenir, böylece
// bütün kayıt türleri (sıklık, ABC, süre, rutin onayları, "bugün olmadı", müdahale işareti) olumlu, olumsuz ve değişmeyen
// gidişatla raporda görünür. Uydurma veri; gerçek kişi ya da kayıt değildir, veritabanına yazılmaz.
import { addDays, isoDow } from '../../src/lib/metrics.ts';
import { sampleTrendInput } from '../../src/lib/trendSample.ts';
import { trendWindow, type TrendInput, type TBehavior, type TIncident, type TTask } from '../../src/lib/trendCore.ts';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const at = (day: string, hh: number, mm = 0) => new Date(Date.parse(`${day}T00:00:00Z`) + ((hh * 60 + mm) - 180) * 60e3).toISOString();

export function ornekGirdi(today: string, child: string): TrendInput {
  const x = sampleTrendInput(today, child, { phase2: true, latest: true });
  const r = rng(20261221);
  const start12 = trendWindow(today, 12).start;
  const startedAt = at(addDays(start12, -3), 10, 5);
  const add: TBehavior[] = [
    // Değişmeyen (normal) gidişat: azaltılacak, haftada ~3, düz
    { id: 'ornek-b-table', title: 'Yemekte masadan kalkma', strategies: ['Oturma süresini önceden söyleme', 'Övgü'],
      parent_logging: true, log_types: ['frequency'], started_at: startedAt, archived: false, created_at: startedAt,
      direction: 'decrease', antecedent_options: [], consequence_options: [] },
    // Artırılacak davranış: haftada 1'den 5'e çıkar (olumlu)
    { id: 'ornek-b-share', title: 'Oyuncağını kardeşiyle paylaşma', strategies: ['Sıra kartı', 'Övgü'],
      parent_logging: true, log_types: ['frequency'], started_at: startedAt, archived: false, created_at: startedAt,
      direction: 'increase', antecedent_options: [], consequence_options: [] },
  ];
  const inc: TIncident[] = [...x.incidents];
  const push = (b: string, day: string, hh: number, extra: Partial<TIncident>) => {
    if (day >= today) return;
    inc.push({ behavior_id: b, occurred_at: at(day, hh, Math.floor(r() * 50)), count: 1, duration_min: null, strategy: '', response: null,
      created_at: at(day, Math.min(23, hh + 1), 10), ...extra });
  };
  const table = [3, 3, 4, 3, 3, 2, 3, 4, 3, 3, 3, 3];
  const share = [1, 1, 2, 1, 2, 2, 3, 3, 4, 4, 5, 5];
  for (let k = 0; k < 12; k++) {
    const monday = addDays(start12, k * 7);
    for (let i = 0; i < table[k]; i++) push('ornek-b-table', addDays(monday, (i * 2 + k) % 7), 19,
      { strategy: r() < 0.5 ? 'Oturma süresini önceden söyleme' : 'Övgü', response: r() < 0.5 ? 3 : 4 });
    for (let i = 0; i < share[k]; i++) push('ornek-b-share', addDays(monday, (i * 3 + 1) % 7), 16,
      { strategy: r() < 0.6 ? 'Sıra kartı' : 'Övgü', response: r() < 0.7 ? 5 : 4 });
  }
  // Olumsuz giden rutin adımı: akşam kitap okuma, %85'ten %35'e iner
  const base = { emoji: '⭐', skill: 'self_care', end_date: null, recurring: true, repeat_kind: 'daily' as const, repeat_days: [] as number[], requires_review: true };
  const w26 = trendWindow(today, 26).start;
  const book: TTask = { ...base, id: 'ornek-t-book', title: 'Kitap okuma (15 dk)', start_date: w26, reminder: '20:00', routine_id: 'sample-r-evening', routine_title: 'Akşam rutini' };
  const completions = [...x.completions];
  for (let d = w26; d < today; d = addDays(d, 1)) {
    const k = Math.floor((Date.parse(d) - Date.parse(start12)) / (7 * 864e5));
    const p = 0.85 - Math.max(0, k) * 0.045;
    const y = r();
    const status = y < p ? 'approved' : y < p + 0.15 ? 'declined' : null;
    if (!status) continue;
    completions.push({ task_id: book.id, date: d, status, child_done_at: at(d, 20, 20), reviewed_at: at(d, isoDow(d) >= 6 ? 10 : 21, 15),
      decline_reason: null, parent_note: null });
  }
  return { ...x, behaviors: [...x.behaviors, ...add], incidents: inc, tasks: [...x.tasks, book], completions };
}

// Aynı örneğin kısa dönem sürümü: bütün konular `gun` gün önce başlamış gibi, yalnız son `gun` günün kayıtları kalır.
// Verisi 28 günden az olduğu için Mercek raporu "Gün" görünümünde açar (ReportTab: dataAge → buildDayView).
export function kisaGirdi(today: string, child: string, gun: number): TrendInput {
  const x = ornekGirdi(today, child);
  const start = addDays(today, -gun);
  const day = (iso: string) => new Date(Date.parse(iso) + 3 * 3600e3).toISOString().slice(0, 10);
  return {
    ...x,
    behaviors: x.behaviors.map((b) => ({ ...b, started_at: at(start, 10), created_at: at(start, 10) })),
    tasks: x.tasks.map((t) => ({ ...t, start_date: t.start_date > start ? t.start_date : start })),
    incidents: x.incidents.filter((i) => day(i.occurred_at) >= start),
    abc: x.abc.filter((a) => day(a.occurred_at) >= start),
    completions: x.completions.filter((c) => c.date >= start),
    events: x.events ? x.events.filter((e) => e.day >= start) : x.events,
    sessions: x.sessions.filter((s) => day(s.starts_at) >= start),
    phases: x.phases ? x.phases.filter((p) => p.starts_on >= start) : x.phases,
    noneDays: x.noneDays ? x.noneDays.filter((n) => n.day >= start) : x.noneDays,
  };
}
