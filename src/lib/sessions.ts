// Seans planlama: sunucu çağrıları. Sözleşme ortak sozlesme/veritabani.md 29 (öneri proposed/20261105100000_sessions.sql).
// Tablolar/işlevler sunucuda yoksa SessionsNotInstalled: ekranlar "veritabanı güncellemesi bekleniyor" der, panelin geri kalanı çalışır.
import { supabase } from './supabase';
import type { Session, SessionRecord, SessionRequest, Room, Availability, SessionSettings, ExternalEvent, Busy, SessionKind, SessionMode, SessionStatus } from './sessionCore';
import { DEFAULT_SETTINGS } from './sessionCore';
import { probeOnce } from './probe';
import { WS_PIN } from './workspaceState';
import { isBlankRecord, mergeRecord, type RecordPatch } from './sessionRecord';

export class SessionsNotInstalled extends Error {}

type Err = { code?: string; message: string } | null;
const MISSING = ['PGRST202', 'PGRST205', '42883', '42P01'];
function check<T>(data: T, error: Err): T {
  if (error) {
    if (error.code && MISSING.includes(error.code)) throw new SessionsNotInstalled('Seans veritabanı henüz kurulmadı');
    throw new Error(errorText(error.message));
  }
  return data;
}

// Sunucu hata anahtarları → kısa Türkçe (ortak durumlar.md P18)
const ERRORS: Record<string, string> = {
  session_not_found: 'Seans bulunamadı ya da artık görünmüyor.',
  session_not_started: 'Seans henüz başlamadı; "Yapıldı" ya da "Yapılmadı" seans saatinden sonra işaretlenir.',
  session_has_record: 'Kaydı olan seans silinmez. Seans olmadıysa durumunu "Yapılmadı" yap.',
  link_not_visible: 'Bu danışanın paylaşımı etkin değil ya da sana açık değil.',
  only_owner: 'Bunu yalnız klinik sahibi değiştirebilir.',
  only_owner_assigns: 'Başka bir uzmana seansı yalnız klinik sahibi atayabilir.',
  room_not_in_clinic: 'Oda bu kliniğe ait değil.',
  calendar_url_not_allowed: 'Bu adres desteklenmiyor. Google, Apple (iCloud) ya da Outlook takviminin gizli iCal adresini yapıştır.',
  too_many_sources: 'En çok 3 dış takvim eklenebilir.',
  event_not_found: 'Etkinlik bulunamadı.',
  fee_invalid: 'Ücret geçersiz. Yalnız rakam yaz (ör. 450 ya da 450,50); en çok 1.000.000 TL.',
  // 1 Aralık 2026 (ortak akislar 20.1)
  session_in_past: 'Geçmiş bir tarih ya da saat seçilemez.',
  request_not_found: 'Öneri bulunamadı.',
  request_not_pending: 'Bu öneri artık yanıt beklemiyor.',
  request_expired: 'Önerinin süresi doldu; seans eski saatinde.',
  option_mismatch: 'Kabul için ailenin önerdiği günlerden birini seç. Başka bir gün için "Başka saat".',
  starts_at_required: 'Saati seç.',
  session_closed: 'Seans artık planlı değil.',
  session_not_visible_to_family: 'Bu seans aileye gösterilmiyor; not gönderilemez.',
  note_too_long: 'Not çok uzun.',
};
export const errorText = (m: string) => {
  const k = Object.keys(ERRORS).find((x) => m.includes(x));
  return k ? ERRORS[k] : m;
};

const BASE_COLS = 'id, clinic_id, clinician_id, link_id, title, series_id, starts_at, duration_min, kind, mode, room_id, status, cancel_reason, visible_to_family, booked_by, family_response, family_note, family_responded_at, package_id, waitlist_id, offer_expires_at, external_uid, created_at, updated_at';
// Seans ücreti (ortak migrations/20261123100000_mercek_updates.sql, akislar 27.1) ve iptal eden (proposed/20261201100000_session_changes.sql):
// sütun yoksa (eski sunucu, 42703) onsuz okunur
const OPTIONAL = { fee: true, cancelled_by: true };
const cols = () => [BASE_COLS, ...Object.entries(OPTIONAL).filter(([, on]) => on).map(([c]) => c)].join(', ');
async function sel<T>(run: (c: string) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>): Promise<T> {
  let r = await run(cols());
  for (let i = 0; i < 2 && r.error?.code === '42703'; i++) {
    const miss = (Object.keys(OPTIONAL) as (keyof typeof OPTIONAL)[]).filter((c) => OPTIONAL[c] && r.error!.message.includes(c));
    (miss.length ? miss : (Object.keys(OPTIONAL) as (keyof typeof OPTIONAL)[])).forEach((c) => { OPTIONAL[c] = false; });
    r = await run(cols());
  }
  return check(r.data as T, r.error);
}

/* ---------- Seanslar ---------- */
export async function loadSessions(fromIso: string, toIso: string): Promise<Session[]> {
  return (await sel<Session[] | null>((c) => supabase.from('clinic_sessions').select(c).gte('starts_at', fromIso).lt('starts_at', toIso).order('starts_at').limit(1500))) ?? [];
}
export async function loadSession(id: string): Promise<Session | null> {
  return (await sel<Session | null>((c) => supabase.from('clinic_sessions').select(c).eq('id', id).maybeSingle())) ?? null;
}
export async function loadLinkSessions(linkId: string): Promise<Session[]> {
  return (await sel<Session[] | null>((c) => supabase.from('clinic_sessions').select(c).eq('link_id', linkId).order('starts_at', { ascending: false }).limit(400))) ?? [];
}
export const feeSupported = () => OPTIONAL.fee;

/* ---------- Ailenin saat önerisi ve aileye not (Moyo Mercek 2.a, 11; ortak akislar 20.1) ---------- */
// Sunucu önerisi uygulanmadıysa (tablo yok) özellikler görünmez: tek yoklama, sonucu saklanır. Geçici hata (ağ) saklanmaz,
// sonraki açılışta yeniden yoklanır.
const changesProbe = probeOnce(() => supabase.from('clinic_session_requests').select('id').limit(1));
export const sessionChangesSupported = (): Promise<boolean> => changesProbe();
// Bekleyen öneriler (yanıt bekleyen + süresi dolmamış); sessionIds verilmezse görünen bütün seanslar
export async function loadOpenRequests(sessionIds?: string[]): Promise<SessionRequest[]> {
  if (!(await sessionChangesSupported())) return [];
  if (sessionIds && !sessionIds.length) return [];
  let q = supabase.from('clinic_session_requests').select('id, session_id, options, note, status, expires_at, created_at')
    .eq('status', 'pending').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(200);
  if (sessionIds) q = q.in('session_id', sessionIds.slice(0, 200));
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []) as SessionRequest[];
}
export type RequestAction = 'accept' | 'reschedule' | 'keep' | 'cancel';
export async function answerRequest(id: string, action: RequestAction, startsAt: string | null, note: string): Promise<{ status: string; conflicts: Conflict[] }> {
  const { data, error } = await supabase.rpc('clinic_session_request_answer', { p_request: id, p_action: action, p_starts_at: startsAt, p_note: note.trim() || null });
  return check(data as { status: string; conflicts: Conflict[] }, error);
}
export async function sendFamilyNote(sessionId: string, note: string): Promise<{ saved: boolean; notified: boolean }> {
  const { data, error } = await supabase.rpc('clinic_session_family_note', { p_session: sessionId, p_note: note.trim() });
  return check(data as { saved: boolean; notified: boolean }, error);
}
// `ws`: isteğin ait olduğu çalışma alanı (verilmezse seçili alan). Seans penceresi açıkken hesap değişirse son kayıt eski alana gider.
export type Workspace = string | null;
const pin = <T,>(q: T, ws?: Workspace): T => {
  const h = q as { setHeader?: (k: string, v: string) => T };
  return ws === undefined || !h.setHeader ? q : h.setHeader(WS_PIN, ws ?? '');
};
export async function loadRecords(ids: string[], ws?: Workspace): Promise<Record<string, SessionRecord>> {
  if (!ids.length) return {};
  const out: Record<string, SessionRecord> = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await pin(supabase.from('clinic_session_records').select('*').in('session_id', ids.slice(i, i + 200)), ws);
    for (const r of check((data ?? []) as SessionRecord[], error)) out[r.session_id] = r;
  }
  return out;
}

export type SessionInput = {
  link_id: string | null; clinician_id?: string | null; title?: string | null; starts_at: string; duration_min: number;
  kind: SessionKind; mode: SessionMode; room_id?: string | null; visible_to_family: boolean;
  repeat?: 'none' | 'weekly' | 'biweekly'; count?: number;
};
export type Conflict = { starts_at: string; room: boolean; clinician: boolean };
export async function createSession(p: SessionInput): Promise<{ ids: string[]; conflicts: Conflict[] }> {
  const { data, error } = await supabase.rpc('clinic_session_create', { p });
  return check(data as { ids: string[]; conflicts: Conflict[] }, error);
}
export async function updateSession(id: string, p: Partial<SessionInput>, scope: 'one' | 'following' = 'one'): Promise<{ updated: number; conflicts: Conflict[] }> {
  const { data, error } = await supabase.rpc('clinic_session_update', { p_id: id, p, p_scope: scope });
  return check(data as { updated: number; conflicts: Conflict[] }, error);
}
// Arayüz yalnız iki sonuç yazar: Yapıldı (`done`) / Yapılmadı (`no_show`) (kullanıcı kararı 23 Kasım 2026; işlevin imzası aynı)
export async function setSessionStatus(id: string, status: 'done' | 'no_show'): Promise<SessionStatus> {
  const { data, error } = await supabase.rpc('clinic_session_set_status', { p_id: id, p_status: status, p_reason: null, p_waive: false });
  return check(data as SessionStatus, error);
}
export async function deleteSession(id: string, scope: 'one' | 'following' = 'one'): Promise<number> {
  const { data, error } = await supabase.rpc('clinic_session_delete', { p_id: id, p_scope: scope });
  return check(data as number, error);
}
// Seans notlarının yalnız değişen alanlarını yazar (öteki cihazın yazdığı alan korunur). `seed`: kayıt hiç yokken ekranda duran
// hazır gündem. Kısmi yazma işlevi (clinic_session_record_patch) sunucuda yoksa kayıt yazmadan hemen önce yeniden okunur ve
// değişen alanlar üstüne konarak tam kayıt gönderilir (eski işlev gönderilmeyen alanı boşaltıyor). Okunamazsa yazılmaz, hata döner.
let patchMissing = false;
export async function saveRecordFields(sessionId: string, patch: RecordPatch, seed: RecordPatch = {}, ws?: Workspace): Promise<void> {
  const read = async () => (await loadRecords([sessionId], ws))[sessionId] ?? null;
  const first = Object.keys(seed).length ? isBlankRecord(await read()) : false;   // kayıt yok ya da boş: hazır gündem de yazılır
  if (!Object.keys(patch).length) return;   // değişiklik yok: yalnız bakmak kayıt oluşturmaz
  if (!patchMissing) {
    const { error } = await pin(supabase.rpc('clinic_session_record_patch', { p_session: sessionId, p: first ? { ...seed, ...patch } : patch }), ws);
    if (error?.code !== 'PGRST202') return check(undefined, error);
    patchMissing = true;
  }
  const cur = await read();   // yazmadan hemen önce, taze
  const { error } = await pin(supabase.rpc('clinic_session_record_save', { p_session: sessionId, p: mergeRecord(cur, patch, seed) }), ws);
  check(null, error);
}
// Dolu saatler: seçili alandaki seanslar + ekibin başka çalışma alanlarındaki seansları (yalnız "dolu"; ortak akislar.md 21)
export async function loadBusy(fromIso: string, toIso: string): Promise<Busy[]> {
  const [{ data, error }, other] = await Promise.all([
    supabase.rpc('clinic_busy', { p_from: fromIso, p_to: toIso }),
    loadBusyElsewhere(fromIso, toIso),
  ]);
  return [...check((data ?? []) as Busy[], error), ...other.map((b) => ({ clinician_id: b.clinician_id, room_id: null, starts_at: b.starts_at, ends_at: b.ends_at }))];
}
export type BusyElsewhere = { clinician_id: string; starts_at: string; ends_at: string; clinic: string | null };
// Sunucuda çalışma alanları yoksa boş
export async function loadBusyElsewhere(fromIso: string, toIso: string): Promise<BusyElsewhere[]> {
  const { data, error } = await supabase.rpc('clinic_busy_elsewhere', { p_from: fromIso, p_to: toIso });
  if (error) return [];
  return (data ?? []) as BusyElsewhere[];
}

/* ---------- Ayar, oda, çalışma saati ---------- */
export async function loadSettings(): Promise<SessionSettings> {
  const { data, error } = await supabase.rpc('clinic_session_settings');
  return { ...DEFAULT_SETTINGS, ...(check(data as SessionSettings | null, error) ?? {}) };
}
export async function saveSettings(p: Partial<SessionSettings>): Promise<void> {
  const { error } = await supabase.rpc('clinic_session_settings_save', { p });
  check(null, error);
}
export async function listRooms(): Promise<Room[]> {
  const { data, error } = await supabase.from('clinic_rooms').select('id, name, location, active').order('name');
  return check((data ?? []) as Room[], error);
}
export async function saveRoom(id: string | null, name: string, location: string, active = true): Promise<string> {
  const { data, error } = await supabase.rpc('clinic_room_save', { p_id: id, p_name: name, p_location: location || null, p_active: active });
  return check(data as string, error);
}
export async function listAvailability(): Promise<Availability[]> {
  const { data, error } = await supabase.from('clinic_availability').select('id, clinician_id, weekday, start_time, end_time, room_id, bookable').order('weekday').order('start_time');
  return check(((data ?? []) as Availability[]).map((a) => ({ ...a, start_time: a.start_time.slice(0, 5), end_time: a.end_time.slice(0, 5) })), error);
}
export async function addAvailability(clinicId: string, a: Omit<Availability, 'id'>): Promise<void> {
  const { error } = await supabase.from('clinic_availability').insert({ clinic_id: clinicId, ...a });
  check(null, error);
}
export async function updateAvailability(id: string, p: Partial<Omit<Availability, 'id' | 'clinician_id'>>): Promise<void> {
  const { error } = await supabase.from('clinic_availability').update(p).eq('id', id);
  check(null, error);
}
export async function deleteAvailability(id: string): Promise<void> {
  const { error } = await supabase.from('clinic_availability').delete().eq('id', id);
  check(null, error);
}

/* ---------- Takvim aboneliği ve dış takvim (E) ---------- */
export type Feed = { token: string; show_initials: boolean } | null;
export async function calendarFeed(action: 'get' | 'rotate' | 'set' | 'delete', initials?: boolean): Promise<Feed> {
  const { data, error } = await supabase.rpc('clinic_calendar_feed', { p_action: action, p_initials: initials ?? null });
  return check(data as Feed, error);
}
export const feedUrl = (token: string) => {
  const base = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://uhelhxqgpcjemadhsifx.supabase.co').replace(/\/$/, '');
  return `${base}/functions/v1/calendar-feed?t=${token}`;
};
export type CalendarSource = { id: string; label: string | null; url: string; last_synced_at: string | null; last_error: string | null };
export async function listSources(): Promise<CalendarSource[]> {
  const { data, error } = await supabase.from('clinic_calendar_sources').select('id, label, url, last_synced_at, last_error').order('created_at');
  return check((data ?? []) as CalendarSource[], error);
}
export async function addSource(url: string, label: string): Promise<void> {
  const { error } = await supabase.rpc('clinic_calendar_source_save', { p_url: url, p_label: label || null, p_remove: null });
  check(null, error);
}
export async function removeSource(id: string): Promise<void> {
  const { error } = await supabase.rpc('clinic_calendar_source_save', { p_url: null, p_label: null, p_remove: id });
  check(null, error);
}
// Dış takvimi şimdi okur (Edge Function calendar-import); işlev yayında değilse null
export async function syncSources(): Promise<{ events: number; failed: number } | null> {
  const { data, error } = await supabase.functions.invoke('calendar-import', { body: {} });
  if (error) return null;
  return data as { events: number; failed: number };
}
export async function loadExternal(fromIso: string, toIso: string): Promise<ExternalEvent[]> {
  const { data, error } = await supabase.from('clinic_external_events').select('id, source_id, uid, starts_at, ends_at, summary, session_id, ignored')
    .gte('starts_at', fromIso).lt('starts_at', toIso).order('starts_at');
  return check((data ?? []) as ExternalEvent[], error);
}
export async function markExternal(eventId: string, p: { link_id?: string | null; kind?: SessionKind; mode?: SessionMode; ignore?: boolean }): Promise<string | null> {
  const { data, error } = await supabase.rpc('clinic_external_event_mark', { p_event: eventId, p_link: p.link_id ?? null, p_kind: p.kind ?? 'individual',
    p_mode: p.mode ?? 'in_person', p_ignore: !!p.ignore });
  return check(data as string | null, error);
}
