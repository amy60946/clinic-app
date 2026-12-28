// Davranış trendi (R1) ve seans öncesi hazırlık (R2) için veri (ortak sozlesme/rapor.md §2.2). Aşama 1'de yeni sunucu işlevi
// yok: bugünkü tablolar, okuma yalnız RLS'in izin verdiği kadar (uzman: etkin paylaşım). Tablo sunucuda yoksa o kısım boş gelir.
import { supabase } from './supabase';
import { openFile } from './access';
import { addDays } from './metrics';
import type { Completion } from './metrics';
import { BehaviorsNotInstalled, loadBehaviors, loadIncidents, loadPhases, loadNoneDays, phase2Supported } from './behaviors';
import { loadTargets, targetsSupported } from './targetStore';
import { SessionsNotInstalled, loadLinkSessions, loadRecords, loadOpenRequests, sessionChangesSupported } from './sessions';
import { listSuggestions } from './clinic';
import { loadSentReports } from './reportShare';
import { trendWindow, markQuiet, type TrendInput, type TTask, type TEvent, type TBehavior, type TIncident, type TSession } from './trendCore';
import type { PrepExtra } from './prepCore';
import { sampleTrendInput, sampleTargets } from './trendSample';
import { fetchCached, peekCached, reloadCached, staleCached } from './cacheCore';
import { fetchAll } from './fetchAll';
import { byText } from './trCase';

const TASK_COLS = 'id, title, emoji, skill, start_date, end_date, recurring, repeat_kind, repeat_days, reminder, requires_review';
const missing = (e: { code?: string } | null) => !!e && ['42703', 'PGRST204', 'PGRST200', '42P01', 'PGRST205'].includes(e.code ?? '');

const COMP_COLS = 'task_id, date, status, child_done_at, reviewed_at, decline_reason, parent_note';
export type TrendSource = Omit<TrendInput, 'today' | 'weeks' | 'child' | 'strategyBehavior'>;

// Tablo sunucuda yoksa o kısım boştur; okunamayan veri ise hatadır (boş sayılırsa rapor "kayıt yok" der, aileye öyle giderdi).
const notInstalled = <T,>(empty: T) => (e: unknown): T => {
  if (e instanceof BehaviorsNotInstalled || e instanceof SessionsNotInstalled) return empty;
  throw e;
};

// 26 haftalık veri bir kez okunur; pencere değişince yeniden okunmaz
export async function loadTrendSource(linkId: string, childId: string, today: string, abc: TrendInput['abc']): Promise<TrendSource> {
  await openFile(linkId);   // erişim kaydı: ayrıntı okunmadan önce
  const from = addDays(trendWindow(today, 26).start, -28);   // R2'nin önceki dönemi için biraz daha geri
  const tasksQ = (cols: string) => fetchAll<unknown, { code?: string; message: string }>((a, b) => supabase.from('task_assignments').select(`tasks(${cols})`)
    .eq('child_id', childId).order('task_id').range(a, b));
  // Sayfa sayfa (fetchAll): 30 haftada 1000 satırı aşan çocukta tek istek raporu sessizce eksik bırakıyordu
  const compRows = (cols: string) => fetchAll((a, b) => supabase.from('completions').select(cols)
    .eq('child_id', childId).gte('date', from).order('date').order('task_id').range(a, b));
  // motivation: rutin analizi 12 haftaya bakar, danışan verisi daha kısadır; sütun sunucuda yoksa onsuz (clinic.ts ile aynı)
  const compQ = compRows(`${COMP_COLS}, motivation`)
    .then((r) => (r.error && ['42703', 'PGRST204'].includes((r.error as { code?: string }).code ?? '') ? compRows(COMP_COLS) : r));
  const evQ = fetchAll((a, b) => supabase.from('completion_events').select('task_id, day, event, actor, old_status, at')
    .eq('child_id', childId).gte('day', from).order('id').range(a, b));
  const [behaviors, incidents, tasksR, comps, events, sessions, phases, noneDays, targets] = await Promise.all([
    loadBehaviors(linkId).catch(notInstalled([] as TBehavior[])),
    loadIncidents(linkId).catch(notInstalled([] as TIncident[])),
    tasksQ(`${TASK_COLS}, routine_id, routine_title`).then(async (r) => (missing(r.error) ? tasksQ(TASK_COLS) : r)),
    compQ,
    evQ,
    loadLinkSessions(linkId).catch(notInstalled([] as TSession[])),
    loadPhases(linkId),        // Aşama 2: tablo yoksa null döner
    loadNoneDays(linkId),
    loadTargets(linkId),       // sayısal hedefler: tablo yoksa null döner
  ]);
  if (tasksR.error) throw new Error(tasksR.error.message);
  if (comps.error) throw new Error(comps.error.message);
  if (events.error && !missing(events.error)) throw new Error(events.error.message);
  return {
    behaviors: (behaviors as TBehavior[]).map((b) => ({ id: b.id, title: b.title, description: b.description ?? '', strategies: b.strategies ?? [], parent_logging: b.parent_logging, log_types: b.log_types,
      started_at: b.started_at, archived: b.archived, created_at: b.created_at,
      direction: b.direction === 'increase' ? 'increase' as const : 'decrease' as const,
      antecedent_options: b.antecedent_options ?? [], consequence_options: b.consequence_options ?? [] })),
    incidents: (incidents as TIncident[]).map((i) => ({ behavior_id: i.behavior_id, occurred_at: i.occurred_at, count: i.count, duration_min: i.duration_min,
      strategy: i.strategy ?? '', response: i.response ?? null, created_at: i.created_at,
      antecedent_choice: i.antecedent_choice ?? null, consequence_choice: i.consequence_choice ?? null })),
    abc,
    tasks: ((tasksR.data ?? []) as unknown as { tasks: TTask | null }[]).map((r) => r.tasks).filter((t): t is TTask => !!t),
    completions: (comps.data ?? []) as unknown as Completion[],
    events: events.error ? null : ((events.data ?? []) as TEvent[]),
    sessions: (sessions as TSession[]).map((s) => ({ id: s.id, starts_at: s.starts_at, status: s.status })),
    phases: phases ? phases.map((p) => ({ behavior_id: p.behavior_id, starts_on: p.starts_on, label: p.label, kind: p.kind, task_id: p.task_id, task_ids: p.task_ids })) : null,
    noneDays,
    targets,
  };
}

// Rapor, Gelişim, Ev Rutinleri ve Hazırlık aynı veriyi okur: bağlantı + gün başına bir kez (2 dakika), "Yeniden dene" taze okur.
// Bellek lib/cacheCore.ts'te (hesap değişince boşalır; cihaza yazılmaz). Davranış kayıtları (`abc`) burada okunmaz, danışan
// verisinden gelir ve her çağrıda üstüne yazılır: böylece okuma danışan verisini beklemeden başlayabilir ("Moyo Mercek: G2").
// Ebeveynin hiç işlem yapmadığı haftalar adımlara burada yazılır: rapor, rutin kartı, analiz ve hazırlık aynı paydayı kullanır
const withQuiet = (s: TrendSource, today: string): TrendSource => ({ ...s, tasks: markQuiet({ ...s, today, child: '' }) });
const trendKey = (linkId: string, today: string) => `trend:${linkId}|${today}`;
export function getTrendSource(linkId: string, childId: string, today: string, abc: TrendInput['abc'], fresh = false): Promise<TrendSource> {
  const key = trendKey(linkId, today);
  const load = () => loadTrendSource(linkId, childId, today, []);
  return (fresh ? reloadCached(key, load) : fetchCached(key, load, 120_000)).then((s) => withQuiet({ ...s, abc }, today));
}
// Eldeki kaynak (okunmuşsa), ekranın ilk çiziminde beklemeden göstermek için; yenisi yine getTrendSource ile okunur
export function peekTrendSource(linkId: string, today: string, abc: TrendInput['abc']): TrendSource | undefined {
  const s = peekCached<TrendSource>(trendKey(linkId, today));
  return s ? withQuiet({ ...s, abc }, today) : undefined;
}
// Elle yenilemede ya da aile karar verince: iki dakikalık bellek beklenmez, eldeki veri yenisi gelene dek ekranda kalır
export const staleTrendSource = (linkId: string) => staleCached(`trend:${linkId}|`);
// Danışan sayfası açılırken, danışan verisiyle aynı anda (sonucu bellekte bekler)
export function prefetchTrendSource(linkId: string, childId: string, today: string) {
  getTrendSource(linkId, childId, today, []).catch(() => { /* ekran okurken yeniden denenir */ });
}

// R2'nin hatırlatıcıları: bekleyen öneri, son seans notu, ailenin seans değişikliği isteği, son gönderilen rapor
export async function loadPrepExtra(linkId: string, sessions: TSession[], session: { id?: string; starts_at: string } | null): Promise<PrepExtra> {
  const now = new Date().toISOString();
  const lastDone = sessions.filter((s) => s.status === 'done' && s.starts_at < now).sort((a, b) => byText(b.starts_at, a.starts_at))[0];
  const upcoming = sessions.filter((s) => s.starts_at >= now && s.status === 'planned').map((s) => s.id);
  let lost = false;
  const or = <T,>(v: T) => () => { lost = true; return v; };
  const [sugg, recs, reqs, reports] = await Promise.all([
    listSuggestions(linkId).catch(or([])),
    lastDone ? loadRecords([lastDone.id]).catch(or({} as Record<string, never>)) : Promise.resolve({} as Record<string, never>),
    upcoming.length ? sessionChangesSupported().then((ok) => (ok ? loadOpenRequests(upcoming) : [])).catch(or([])) : Promise.resolve([]),
    loadSentReports(linkId).catch(or(null)),
  ]);
  const rec = lastDone ? (recs as Record<string, { next_step?: string | null; observation?: string | null }>)[lastDone.id] : undefined;
  const last = reports?.[0];
  return {
    now,
    session: session ? { starts_at: session.starts_at } : null,
    lastNote: rec ? { next_step: rec.next_step ?? null, observation: rec.observation ?? null } : null,
    pendingSuggestions: sugg.filter((s) => s.status === 'pending').map((s) => ({ created_at: s.created_at, title: s.routine?.title || s.task_title || s.title })),
    pendingRequest: reqs.length > 0,
    lastReport: last ? { created_at: last.created_at, seen_at: last.seen_at } : null, lost,
  };
}

// Örnek aile (Mercek sample.ts): rapor örnek veriden; sunucuya gidilmez, aileye gönderme yok. Aşama 2 parçaları (yön, listeler,
// müdahale işareti, "bugün olmadı") yalnız sunucu da destekliyorsa (gerçek danışanla aynı ekran; loadSampleSource yoklar)
export function sampleSource(today: string, phase2 = false, targets = false): TrendSource {
  const { today: _t, weeks: _w, child: _c, ...rest } = sampleTrendInput(today, 'Deniz', { phase2, latest: true });
  return withQuiet(targets ? { ...rest, targets: sampleTargets(today) } : rest, today);
}
export const loadSampleSource = (today: string): Promise<TrendSource> =>
  Promise.all([phase2Supported().then((p) => p.behavior && p.phases, () => false), targetsSupported().catch(() => false)])
    .then(([on, goals]) => sampleSource(today, on, goals));
export const SAMPLE_PREP: Omit<PrepExtra, 'now' | 'session'> = {
  lastNote: { next_step: 'Yatma kartını aileyle birlikte gözden geçir.', observation: null },
  pendingSuggestions: [], pendingRequest: false, lastReport: null,
};
