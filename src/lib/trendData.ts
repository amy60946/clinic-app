// Davranış trendi (R1) ve seans öncesi hazırlık (R2) için veri (ortak sozlesme/rapor.md §2.2). Aşama 1'de yeni sunucu işlevi
// yok: bugünkü tablolar, okuma yalnız RLS'in izin verdiği kadar (uzman: etkin paylaşım). Tablo sunucuda yoksa o kısım boş gelir.
import { supabase } from './supabase';
import { addDays } from './metrics';
import type { Completion } from './metrics';
import { loadBehaviors, loadIncidents } from './behaviors';
import { loadLinkSessions, loadRecords, loadOpenRequests, sessionChangesSupported } from './sessions';
import { listSuggestions } from './clinic';
import { loadSentReports } from './reportShare';
import { trendWindow, type TrendInput, type TTask, type TEvent, type TBehavior, type TIncident, type TSession } from './trendCore';
import type { PrepExtra } from './prepCore';
import { sampleTrendInput } from './trendSample';

const TASK_COLS = 'id, title, emoji, skill, start_date, end_date, recurring, repeat_kind, repeat_days, reminder, requires_review';
const missing = (e: { code?: string } | null) => !!e && ['42703', 'PGRST204', 'PGRST200', '42P01', 'PGRST205'].includes(e.code ?? '');

export type TrendSource = Omit<TrendInput, 'today' | 'weeks' | 'child' | 'strategyBehavior'>;

// 26 haftalık veri bir kez okunur; pencere değişince yeniden okunmaz
export async function loadTrendSource(linkId: string, childId: string, today: string, abc: TrendInput['abc']): Promise<TrendSource> {
  const from = addDays(trendWindow(today, 26).start, -28);   // R2'nin önceki dönemi için biraz daha geri
  const tasksQ = (cols: string) => supabase.from('task_assignments').select(`tasks(${cols})`).eq('child_id', childId);
  const compQ = supabase.from('completions').select('task_id, date, status, child_done_at, reviewed_at, decline_reason, parent_note').eq('child_id', childId).gte('date', from);
  const evQ = supabase.from('completion_events').select('task_id, day, event, actor, old_status, at').eq('child_id', childId).gte('day', from);
  const [behaviors, incidents, tasksR, comps, events, sessions] = await Promise.all([
    loadBehaviors(linkId).catch(() => [] as TBehavior[]),
    loadIncidents(linkId).catch(() => [] as TIncident[]),
    tasksQ(`${TASK_COLS}, routine_id, routine_title`).then(async (r) => (missing(r.error) ? tasksQ(TASK_COLS) : r)),
    compQ,
    evQ,
    loadLinkSessions(linkId).catch(() => [] as TSession[]),
  ]);
  if (tasksR.error) throw new Error(tasksR.error.message);
  if (comps.error) throw new Error(comps.error.message);
  return {
    behaviors: (behaviors as TBehavior[]).map((b) => ({ id: b.id, title: b.title, strategies: b.strategies ?? [], parent_logging: b.parent_logging, log_types: b.log_types,
      started_at: b.started_at, archived: b.archived, created_at: b.created_at })),
    incidents: (incidents as TIncident[]).map((i) => ({ behavior_id: i.behavior_id, occurred_at: i.occurred_at, count: i.count, duration_min: i.duration_min,
      strategy: i.strategy ?? '', response: i.response ?? null, created_at: i.created_at })),
    abc,
    tasks: ((tasksR.data ?? []) as unknown as { tasks: TTask | null }[]).map((r) => r.tasks).filter((t): t is TTask => !!t),
    completions: (comps.data ?? []) as unknown as Completion[],
    events: events.error ? null : ((events.data ?? []) as TEvent[]),
    sessions: (sessions as TSession[]).map((s) => ({ id: s.id, starts_at: s.starts_at, status: s.status })),
  };
}

// Rapor ve Özet aynı veriyi okur: bağlantı + gün başına bir kez (2 dakika), "Yeniden dene" taze okur
const cache = new Map<string, { at: number; p: Promise<TrendSource> }>();
export function getTrendSource(linkId: string, childId: string, today: string, abc: TrendInput['abc'], fresh = false): Promise<TrendSource> {
  const key = `${linkId}|${today}`;
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < 120_000) return hit.p;
  const p = loadTrendSource(linkId, childId, today, abc);
  cache.set(key, { at: Date.now(), p });
  p.catch(() => cache.delete(key));
  return p;
}

// R2'nin hatırlatıcıları: bekleyen öneri, son seans notu, ailenin seans değişikliği isteği, son gönderilen rapor
export async function loadPrepExtra(linkId: string, sessions: TSession[], session: { id?: string; starts_at: string } | null): Promise<PrepExtra> {
  const now = new Date().toISOString();
  const lastDone = sessions.filter((s) => s.status === 'done' && s.starts_at < now).sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
  const upcoming = sessions.filter((s) => s.starts_at >= now && s.status === 'planned').map((s) => s.id);
  const [sugg, recs, reqs, reports] = await Promise.all([
    listSuggestions(linkId).catch(() => []),
    lastDone ? loadRecords([lastDone.id]).catch(() => ({} as Record<string, never>)) : Promise.resolve({} as Record<string, never>),
    upcoming.length ? sessionChangesSupported().then((ok) => (ok ? loadOpenRequests(upcoming) : [])).catch(() => []) : Promise.resolve([]),
    loadSentReports(linkId).catch(() => null),
  ]);
  const rec = lastDone ? (recs as Record<string, { next_step?: string | null; observation?: string | null }>)[lastDone.id] : undefined;
  const last = reports?.[0];
  return {
    now,
    session: session ? { starts_at: session.starts_at } : null,
    lastNote: rec ? { next_step: rec.next_step ?? null, observation: rec.observation ?? null } : null,
    pendingSuggestions: sugg.filter((s) => s.status === 'pending').map((s) => ({ created_at: s.created_at, title: s.routine?.title || s.task_title || s.title })),
    pendingRequest: reqs.length > 0,
    lastReport: last ? { created_at: last.created_at, seen_at: last.seen_at } : null,
  };
}

// Örnek aile (Mercek sample.ts): rapor örnek veriden; sunucuya gidilmez, aileye gönderme yok
export function sampleSource(today: string): TrendSource {
  const { today: _t, weeks: _w, child: _c, ...rest } = sampleTrendInput(today);
  return rest;
}
export const SAMPLE_PREP: Omit<PrepExtra, 'now' | 'session'> = {
  lastNote: { next_step: 'Yatma kartını aileyle birlikte gözden geçir.', observation: null },
  pendingSuggestions: [], pendingRequest: false, lastReport: null,
};
