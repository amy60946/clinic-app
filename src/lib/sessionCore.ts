// Seans planlama: saf yardımcılar (sunucusuz; testleri tests/sessions.test.mjs). Sözleşme: ortak sozlesme/veritabani.md 29,
// durumlar.md P18, akislar.md 20. Saatler Türkiye saatiyle gösterilir (Europe/Istanbul, UTC+3, yaz saati yok).
import { observations, instances, addDays as addDay, type Task, type Completion, type AbcEvent } from './metrics.ts';

export type SessionStatus = 'planned' | 'done' | 'no_show' | 'late_cancel' | 'cancelled' | 'postponed' | 'offered';
export type SessionKind = 'individual' | 'family' | 'parent' | 'group' | 'intake' | 'other';
export type SessionMode = 'in_person' | 'online' | 'home';

export type Session = {
  id: string; clinic_id: string; clinician_id: string | null; link_id: string | null; title: string | null; series_id: string | null;
  starts_at: string; duration_min: number; kind: SessionKind; mode: SessionMode; room_id: string | null; status: SessionStatus;
  cancel_reason: string | null; visible_to_family: boolean; booked_by: 'clinic' | 'family';
  family_response: 'ok' | 'unavailable' | null; family_note: string | null; family_responded_at: string | null;
  package_id: string | null; waitlist_id: string | null; offer_expires_at: string | null; external_uid: string | null;
  created_at: string; updated_at: string;
  fee?: number | string | null;   // TL, uzmanın elle yazdığı ücret (akislar 27.1); eski sunucuda yok
  cancelled_by?: 'clinic' | 'family' | null;   // iptal eden (ortak akislar 20.1); eski sunucuda yok
};
export type AgendaItem = { text: string; done: boolean; source?: string };
export type HomeworkItem = { kind: 'suggestion' | 'module' | 'goal'; id: string; title: string };
export type SessionRecord = {
  session_id: string; attendees: string[]; observation: string | null; worked: string | null; next_step: string | null;
  agenda: AgendaItem[]; homework: HomeworkItem[]; author_id: string | null; updated_at: string;
  note_to_family?: string | null; note_to_family_at?: string | null;   // "Aileye not" (Moyo Mercek 11, akislar 20.1.3); eski sunucuda yok
};
// Ailenin yeni gün / saat önerisi (Moyo Mercek 2.a, ortak akislar 20.1; tablo clinic_session_requests). Seçenek: gün + günün bölümü ya da tam saat
export type DayPart = 'morning' | 'afternoon' | 'evening';
export type RequestOption = { date: string; part?: DayPart | null; time?: string | null };
export type SessionRequest = { id: string; session_id: string; options: RequestOption[]; note: string | null; status: string; expires_at: string; created_at: string };
export type Room = { id: string; name: string; location: string | null; active: boolean };
export type Availability = { id: string; clinician_id: string; weekday: number; start_time: string; end_time: string; room_id: string | null; bookable: boolean };
export type SessionSettings = {
  cancel_hours: number; count_late_cancel: boolean; count_no_show: boolean; reminders: number[];
  booking_enabled: boolean; booking_notice_hours: number; booking_horizon_days: number; slot_minutes: number;
};
export type ExternalEvent = { id: string; source_id: string; uid: string; starts_at: string; ends_at: string; summary: string | null; session_id: string | null; ignored: boolean };
export type Busy = { clinician_id: string | null; room_id: string | null; starts_at: string; ends_at: string };

export const DEFAULT_SETTINGS: SessionSettings = {
  cancel_hours: 24, count_late_cancel: true, count_no_show: true, reminders: [120],
  booking_enabled: false, booking_notice_hours: 24, booking_horizon_days: 21, slot_minutes: 45,
};

// İki sonuç (kullanıcı kararı 23 Kasım 2026): arayüzde seans yalnız "Yapıldı" (`done`) ya da "Yapılmadı" (`no_show`) işaretlenir,
// gelecekteki seans "Planlandı". Sunucu anahtarları değişmedi. Eski satırlar: `late_cancel` ve `cancelled` "Yapılmadı" görünür ve
// öyle sayılır; `postponed` "Ertelendi" görünür, sayılmaz; bekleme listesi teklifinden kalanlar gösterilmez (isOfferLeftover).
const MISSED_META = { label: 'Yapılmadı', bg: '#FDE7EA', fg: '#B3263E', line: '#B3263E' };
export const STATUS_META: Record<SessionStatus, { label: string; bg: string; fg: string; line: string }> = {
  planned: { label: 'Planlandı', bg: '#FFFFFF', fg: '#0F1B3D', line: '#0F1B3D' },
  done: { label: 'Yapıldı', bg: '#E6F4EA', fg: '#2F7D4A', line: '#2F7D4A' },
  no_show: MISSED_META,
  late_cancel: MISSED_META,
  cancelled: MISSED_META,
  postponed: { label: 'Ertelendi', bg: '#ECEEF3', fg: '#5D6680', line: '#C5C9D3' },
  offered: { label: 'Teklif edildi', bg: '#E6EAF5', fg: '#2C4A9A', line: '#2C4A9A' },
};
// Aile iptal ettiyse çipte "Aile iptal etti" (sayımda yine "Yapılmadı")
export const FAMILY_CANCELLED_META = { label: 'Aile iptal etti', bg: '#FFF3D6', fg: '#7A5600', line: '#C99A2E' };
export const statusMetaOf = (s: Pick<Session, 'status' | 'cancelled_by'>) => (s.status === 'cancelled' && s.cancelled_by === 'family' ? FAMILY_CANCELLED_META : STATUS_META[s.status]);
export const PART_LABEL: Record<DayPart, string> = { morning: 'Sabah', afternoon: 'Öğleden sonra', evening: 'Akşam' };
// Bölüm seçilmiş öneride kabul ederken önerilen başlangıç saati (uzman değiştirebilir)
export const PART_START: Record<DayPart, string> = { morning: '10:00', afternoon: '14:00', evening: '18:00' };
export const optionText = (o: RequestOption) => `${shortDay(o.date)} · ${o.time ? o.time : o.part ? PART_LABEL[o.part] : 'saat fark etmez'}`;
export const optionStart = (o: RequestOption) => o.time || (o.part ? PART_START[o.part] : '10:00');
// "18 sa kaldı" / "40 dk kaldı" (öneri en çok 48 saat bekler)
export const leftText = (expiresAt: string, now: Date) => {
  const m = Math.max(0, Math.round((Date.parse(expiresAt) - now.getTime()) / 60e3));
  return m >= 60 ? `${Math.floor(m / 60)} sa kaldı` : `${m} dk kaldı`;
};
// Silme (ortak akislar 20.1.5): planlı seans notu olsa da silinir; kapanmış seans yalnız kaydı yoksa
export const canDelete = (status: SessionStatus, hasRecord: boolean) => status === 'planned' || status === 'offered' || !hasRecord;
export const isMissed = (st: SessionStatus) => st === 'no_show' || st === 'late_cancel' || st === 'cancelled';
// Durum seçiminde işaretli görünen sonuç (eski "geç iptal" / "iptal" satırı "Yapılmadı" seçili görünür)
export const outcomeOf = (st: SessionStatus): 'done' | 'no_show' | null => (st === 'done' ? 'done' : isMissed(st) ? 'no_show' : null);
// Bekleme listesi teklifi kalktı (23 Kasım 2026): yanıt bekleyen teklif (`offered`) ve reddedilip `cancelled` olan teklif satırı
// (`waitlist_id` dolu) takvimde ve danışanın seanslarında yok sayılır. Aile kabul ettiyse satır `planned` olarak görünmeye devam eder.
export const isOfferLeftover = (s: Pick<Session, 'status' | 'waitlist_id'>) => s.status === 'offered' || (s.status === 'cancelled' && !!s.waitlist_id);
export const KIND_LABEL: Record<SessionKind, string> = {
  individual: 'Bireysel seans', family: 'Aile görüşmesi', parent: 'Ebeveyn görüşmesi', group: 'Grup seansı', intake: 'İlk görüşme', other: 'Diğer',
};
export const MODE_LABEL: Record<SessionMode, string> = { in_person: 'Yüz yüze', online: 'Online', home: 'Ev ziyareti' };
export const RESPONSE_LABEL = { ok: 'Aile gelecek', unavailable: 'Aile uygun değil dedi' } as const;
export const isClosed = (s: SessionStatus) => s === 'cancelled' || s === 'late_cancel' || s === 'postponed';
export const WEEKDAY_LONG = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

/* ---------- Türkiye saati ---------- */
const TR_OFFSET_MS = 3 * 3600e3;
// ISO zaman → Türkiye takvim günü (YYYY-MM-DD) ve dakika
export const trDay = (iso: string) => new Date(Date.parse(iso) + TR_OFFSET_MS).toISOString().slice(0, 10);
export const trMinutes = (iso: string) => { const d = new Date(Date.parse(iso) + TR_OFFSET_MS); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export const trTime = (iso: string) => { const m = trMinutes(iso); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// Türkiye günü + "HH:MM" → ISO (UTC)
export const trToIso = (day: string, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.parse(`${day}T00:00:00Z`) + ((h * 60 + m) * 60e3) - TR_OFFSET_MS).toISOString();
};
export const endIso = (s: Pick<Session, 'starts_at' | 'duration_min'>) => new Date(Date.parse(s.starts_at) + s.duration_min * 60e3).toISOString();
export const weekdayOf = (day: string) => ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;   // ISO 1 = Pazartesi
export const mondayOfDay = (day: string) => addDay(day, 1 - weekdayOf(day));
export const timeRange = (s: Pick<Session, 'starts_at' | 'duration_min'>) => `${trTime(s.starts_at)}–${trTime(endIso(s))}`;
export const hhmmToMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
export const minToHhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/* ---------- Gün düzeni: çakışan seanslar yan yana sütunlara ---------- */
export type Placed<T> = { item: T; top: number; height: number; col: number; cols: number };
export function layoutDay<T extends { starts_at: string; duration_min: number }>(items: T[], fromMin: number, pxPerMin: number, minHeight = 26): Placed<T>[] {
  const sorted = [...items].sort((a, b) => a.starts_at.localeCompare(b.starts_at) || b.duration_min - a.duration_min);
  const out: Placed<T>[] = [];
  let group: Placed<T>[] = [], groupEnd = -1, colsEnd: number[] = [];
  const flush = () => { const n = colsEnd.length || 1; group.forEach((p) => { p.cols = n; }); group = []; colsEnd = []; };
  for (const it of sorted) {
    const s = trMinutes(it.starts_at), e = s + it.duration_min;
    if (s >= groupEnd) { flush(); groupEnd = -1; }
    let col = colsEnd.findIndex((end) => end <= s);
    if (col < 0) { col = colsEnd.length; colsEnd.push(e); } else colsEnd[col] = e;
    const p: Placed<T> = { item: it, top: (s - fromMin) * pxPerMin, height: Math.max(minHeight, it.duration_min * pxPerMin - 2), col, cols: 1 };
    group.push(p); out.push(p);
    groupEnd = Math.max(groupEnd, e);
  }
  flush();
  return out;
}

/* ---------- Kurallar ---------- */
// "Yapıldı" / "Yapılmadı" seans saatinden (en çok 30 dk önce) sonra işaretlenir; sunucu da denetler (session_not_started)
export const canMarkDone = (startsAt: string, now: Date) => Date.parse(startsAt) <= now.getTime() + 30 * 60e3;

// Notu bekleyen: son 14 günde yapılmış, kaydı olmayan ya da üç alanı da boş seans (danışanlı)
export function noteDue(sessions: Session[], records: Record<string, SessionRecord | undefined>, now: Date, days = 14): Session[] {
  const from = now.getTime() - days * 864e5;
  return sessions.filter((s) => s.status === 'done' && s.link_id && Date.parse(s.starts_at) >= from && Date.parse(s.starts_at) <= now.getTime()
    && !hasNote(records[s.id])).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
}
export const hasNote = (r: SessionRecord | undefined) => !!r && !!(r.observation || r.worked || r.next_step);

// Devam: danışanın geçmiş seansları iki sayaçta (yapıldı / yapılmadı; ertelenen ve teklif kalıntısı sayılmaz) + sıradaki planlı seans
export function attendance(sessions: Session[], now: Date) {
  const shown = sessions.filter((s) => !isOfferLeftover(s));
  const past = shown.filter((s) => Date.parse(s.starts_at) <= now.getTime());
  const next = shown.filter((s) => s.status === 'planned' && Date.parse(s.starts_at) > now.getTime()).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0] ?? null;
  return { done: past.filter((s) => s.status === 'done').length, missed: past.filter((s) => isMissed(s.status)).length, next };
}

// Danışan › Seanslar › Yaklaşan seanslar (kullanıcı geri bildirimi 7 Aralık 2026): önce yalnız bu ayın (Türkiye saati) seansları,
// kalanı "Dahasını göster" ile. Bu ay seans yoksa en yakın tek seans görünür. Liste başlangıç saatine göre artan sıralı verilir.
export function splitThisMonth<T>(upcoming: T[], startOf: (x: T) => string, now: Date): { shown: T[]; more: T[] } {
  const month = trDay(now.toISOString()).slice(0, 7);
  let n = upcoming.findIndex((x) => trDay(startOf(x)).slice(0, 7) > month);
  if (n === -1) n = upcoming.length;
  if (n === 0 && upcoming.length) n = 1;
  return { shown: upcoming.slice(0, n), more: upcoming.slice(n) };
}

// Takvimin ek ayarları (çalışma saatleri, odalar, ailenin uygulamadan randevu alması, takvim aktarımı, dış takvim) ilk sürümde
// gizli (kullanıcı kararı 30 Kasım 2026, Moyo Mercek: 13): kod ve veri durur, Takvim ayarları'nda yalnız aileye hatırlatma görünür.
export const CALENDAR_EXTRAS = false;

// Son n hafta (pazartesiden), haftada bir durum: yapıldı > yapılmadı > planlandı > seans yok (ertelenen ve teklif kalıntısı yok sayılır)
export type CellStatus = 'done' | 'no_show' | 'planned';
export type WeekCell = { start: string; status: CellStatus | null; count: number };
export function weeklyCells(sessions: Session[], today: string, n = 10): WeekCell[] {
  const first = addDay(mondayOfDay(today), -7 * (n - 1));
  const counted = sessions.filter((s) => !isOfferLeftover(s) && s.status !== 'postponed');
  return Array.from({ length: n }, (_, i) => {
    const start = addDay(first, 7 * i), end = addDay(start, 7);
    const wk = counted.filter((s) => { const d = trDay(s.starts_at); return d >= start && d < end; });
    const status: CellStatus | null = wk.some((s) => s.status === 'done') ? 'done' : wk.some((s) => isMissed(s.status)) ? 'no_show'
      : wk.some((s) => s.status === 'planned') ? 'planned' : null;
    return { start, status, count: wk.length };
  });
}

/* ---------- Seans öncesi özet (C): son yapılan seanstan bu yana evde olanlar ---------- */
export type Prep = {
  since: string;           // önceki seansın günü (yoksa 14 gün önce)
  to: string;              // hesaba giren son gün (seans gününden ya da bugünden bir önceki gün)
  sinceSession: boolean;
  days: number;
  rate: number | null; prevRate: number | null; planned: number; approved: number; declined: number;
  abc: AbcEvent[];
  pending: number;          // ebeveyn kararı bekleyen öneri
  agenda: AgendaItem[];
};
export function prepSummary(target: Pick<Session, 'starts_at' | 'link_id' | 'id'>, linkSessions: Session[],
                            data: { tasks: Task[]; completions: Completion[]; abc: AbcEvent[] },
                            extra: { pending: { title: string }[]; reviewDue: { title: string }[]; declineTop?: string | null }, now: Date): Prep {
  const day = trDay(target.starts_at);
  const prev = linkSessions.filter((s) => s.id !== target.id && s.status === 'done' && s.starts_at < target.starts_at)
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
  const since = prev ? trDay(prev.starts_at) : addDay(day, -14);
  const lastDay = addDay(trDay(new Date(Math.min(now.getTime(), Date.parse(target.starts_at))).toISOString()), -1);
  const days = Math.max(1, Math.round((Date.parse(`${lastDay}T12:00:00Z`) - Date.parse(`${since}T12:00:00Z`)) / 864e5) + 1);
  const cur = observations(data.tasks, data.completions, since, lastDay);
  const prevFrom = addDay(since, -days), prevTo = addDay(since, -1);
  const before = observations(data.tasks, data.completions, prevFrom, prevTo);
  const abc = data.abc.filter((e) => { const d = trDay(e.occurred_at); return d >= since && d <= lastDay; })
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  const agenda: AgendaItem[] = [];
  if (cur.declined > 0) agenda.push({ text: `"Yapamam" ${cur.declined} kez${extra.declineTop ? ` · en sık: ${extra.declineTop}` : ''}`, done: false, source: 'Ev rutinleri' });
  if (cur.rate !== null && before.rate !== null && cur.rate < before.rate - 10) agenda.push({ text: `Rutin oranı düştü: %${before.rate} → %${cur.rate}`, done: false, source: 'Ev rutinleri' });
  if (abc.length) agenda.push({ text: `${abc.length} davranış kaydı · en son: ${abc[0].antecedent}`, done: false, source: 'Davranışlar ve Olaylar' });
  for (const g of extra.reviewDue.slice(0, 2)) agenda.push({ text: `Değerlendirme zamanı: ${g.title}`, done: false, source: 'Takip Planı' });
  for (const p of extra.pending.slice(0, 2)) agenda.push({ text: `Bekleyen öneri: ${p.title}`, done: false, source: 'Ebeveyn kararı bekliyor' });
  return { since, to: lastDay, sinceSession: !!prev, days, rate: cur.rate, prevRate: before.rate, planned: cur.planned, approved: cur.approved,
           declined: cur.declined, abc, pending: extra.pending.length, agenda };
}

// Hazırlık › Ev rutinleri kartı (Moyo Mercek: 6, 30112026): dönemdeki her adımın planlanan / onaylanan sayısı; en düşük oran üstte
export type PrepTask = { id: string; title: string; planned: number; approved: number; declined: number; rate: number | null };
export function prepTasks(data: { tasks: Task[]; completions: Completion[] }, from: string, to: string): PrepTask[] {
  if (to < from) return [];
  const m = new Map<string, PrepTask>();
  for (const i of instances(data.tasks, data.completions, from, to)) {
    const r = m.get(i.task.id) ?? { id: i.task.id, title: i.task.title, planned: 0, approved: 0, declined: 0, rate: null };
    r.planned++;
    if (i.c?.status === 'approved') r.approved++;
    if (i.c?.status === 'declined') r.declined++;
    m.set(i.task.id, r);
  }
  return [...m.values()].map((r) => ({ ...r, rate: r.planned ? Math.round((r.approved / r.planned) * 100) : null }))
    .sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101) || a.title.localeCompare(b.title, 'tr'));
}

// Danışan sayfasındaki "Sıradaki seans" şeridi (30112026, Moyo Mercek: 5.b A): planlı sıradaki seans, yapılmış seans sayısı,
// son 14 günde notu bekleyen yapılmış seans. Ertelenen ve teklif kalıntısı sayılmaz.
export type StripSummary = { next: Session | null; past: number; due: number };
export function stripSummary(sessions: Session[], records: Record<string, SessionRecord | undefined>, now: Date): StripSummary {
  const t = now.getTime();
  const next = sessions.filter((s) => s.status === 'planned' && Date.parse(s.starts_at) + s.duration_min * 60000 > t)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0] ?? null;
  const past = sessions.filter((s) => s.status === 'done').length;
  return { next, past, due: noteDue(sessions, records, now).length };
}

/* ---------- Uygun saatler (yeni seans penceresi) ---------- */
// Bir gün için uzmanın çalışma saatlerinden, dolu saatler çıkarılarak "slot" dakikalık başlangıçlar
export function freeStarts(day: string, avail: Availability[], busy: Busy[], clinicianId: string, slot: number, roomId?: string | null): string[] {
  const wd = weekdayOf(day);
  const out: string[] = [];
  for (const a of avail.filter((x) => x.clinician_id === clinicianId && x.weekday === wd)) {
    for (let m = hhmmToMin(a.start_time); m + slot <= hhmmToMin(a.end_time); m += slot) {
      const s = Date.parse(trToIso(day, minToHhmm(m))), e = s + slot * 60e3;
      const clash = busy.some((b) => (b.clinician_id === clinicianId || (!!roomId && b.room_id === roomId))
        && Date.parse(b.starts_at) < e && s < Date.parse(b.ends_at));
      if (!clash) out.push(minToHhmm(m));
    }
  }
  return [...new Set(out)].sort();
}

// Seri önizlemesi
export function seriesDates(startIso: string, repeat: 'none' | 'weekly' | 'biweekly', count: number): string[] {
  const n = repeat === 'none' ? 1 : Math.min(Math.max(count, 1), 52);
  const step = (repeat === 'biweekly' ? 14 : 7) * 864e5;
  return Array.from({ length: n }, (_, i) => new Date(Date.parse(startIso) + step * i).toISOString());
}

/* ---------- Dış takvim etkinliği → danışan önerisi ---------- */
const fold = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function matchClient<C extends { child_name: string; link_id: string }>(summary: string | null, clients: C[]): C | null {
  if (!summary) return null;
  const words = fold(summary).split(/[^a-z0-9]+/).filter(Boolean);
  const hits = clients.filter((c) => { const n = fold(c.child_name).split(/\s+/)[0]; return n.length >= 2 && words.includes(n); });
  return hits.length === 1 ? hits[0] : null;
}

// Türkçe kısa tarih: "11 Kas Çar"
const MON = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const DOW = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export const shortDay = (day: string) => { const [, m, d] = day.split('-').map(Number); return `${d} ${MON[m - 1]} ${DOW[weekdayOf(day) - 1]}`; };
export const longDay = (day: string) => { const [y, m, d] = day.split('-').map(Number); return `${d} ${['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][m - 1]} ${y}, ${WEEKDAY_LONG[weekdayOf(day) - 1]}`; };
export const sessionWhen = (s: Pick<Session, 'starts_at' | 'duration_min'>) => `${shortDay(trDay(s.starts_at))} · ${timeRange(s)}`;

// Seans ücreti (akislar 27.1): "450", "450,50", "1.200" → sunucuya noktalı metin ("450.50"); boş → null; geçersiz → undefined
export function parseFee(text: string): string | null | undefined {
  const t = text.trim().replace(/\s|TL|₺/gi, '');
  if (!t) return null;
  // binlik nokta + ondalık virgül (1.200,50) ya da yalnız virgül / nokta ondalık
  let n = t;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(n)) n = n.replace(/\./g, '').replace(',', '.');
  else n = n.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(n)) return undefined;
  const v = Number(n);
  if (!(v >= 0) || v > 1_000_000) return undefined;
  return v.toFixed(2);
}
// Görünüm: 450 → "450 TL", 450.5 → "450,50 TL", 1200 → "1.200 TL"
export function feeText(fee: number | string | null | undefined): string | null {
  if (fee == null || fee === '') return null;
  const v = Number(fee);
  if (!Number.isFinite(v)) return null;
  const whole = Number.isInteger(v);
  return `${v.toLocaleString('tr-TR', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })} TL`;
}
// Ücretin düzenleme kutusundaki ilk hâli: 450.5 → "450,50", 450 → "450"
export const feeInput = (fee: number | string | null | undefined) => {
  const t = feeText(fee);
  return t ? t.replace(/\sTL$/, '').replace(/\./g, '') : '';
};

/* ---------- Takvim görünümleri (yeni görünüm, 7 Aralık 2026): Liste · Gün · Çoklu gün · Ay; web'de Gün · Hafta · Ay · Liste ---------- */
export const MONTH_LONG = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const WEEKDAY_TWO = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
export const WEEKDAY_SHORT = DOW;
// Ayın ilk günü ("2026-12-07" → "2026-12-01"); n ay ileri / geri
export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
export function addMonths(day: string, n: number): string {
  const [y, m] = day.split('-').map(Number);
  const k = y * 12 + (m - 1) + n;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-01`;
}
// Ay ızgarası: pazartesiyle başlayan haftalar, ayın bütün günlerini kapsar (önceki / sonraki ayın günleri inMonth: false)
export type MonthCell = { day: string; inMonth: boolean };
export function monthGrid(day: string): MonthCell[][] {
  const first = monthStart(day), month = first.slice(0, 7);
  const last = addDay(addMonths(first, 1), -1);
  const weeks: MonthCell[][] = [];
  for (let d = mondayOfDay(first); d <= last; d = addDay(d, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => { const x = addDay(d, i); return { day: x, inMonth: x.slice(0, 7) === month }; }));
  }
  return weeks;
}
// Ay ızgarasının ilk ve son günü (ikisi dahil): yükleme aralığı
export function monthRange(day: string): { first: string; last: string } {
  const g = monthGrid(day);
  return { first: g[0][0].day, last: g[g.length - 1][6].day };
}
// Çoklu gün: day'den başlayan n gün
export const multiDays = (day: string, n: number) => Array.from({ length: n }, (_, i) => addDay(day, i));
export const weekDaysOf = (day: string) => multiDays(mondayOfDay(day), 7);

// Başlıklar: "7 Aralık Pazartesi", "Aralık 2026", "7–13 Aralık", "30 Kasım – 6 Aralık", "29 Aralık 2026 – 4 Ocak 2027"
const dmy = (day: string) => day.split('-').map(Number);
export const dayTitle = (day: string) => { const [, m, d] = dmy(day); return `${d} ${MONTH_LONG[m - 1]} ${WEEKDAY_LONG[weekdayOf(day) - 1]}`; };
export const monthTitle = (day: string) => { const [y, m] = dmy(day); return `${MONTH_LONG[m - 1]} ${y}`; };
export function rangeTitle(from: string, to: string, withYear = false): string {
  const [y1, m1, d1] = dmy(from), [y2, m2, d2] = dmy(to);
  if (from === to) return `${d1} ${MONTH_LONG[m1 - 1]}${withYear ? ` ${y1}` : ''}`;
  if (y1 !== y2) return `${d1} ${MONTH_LONG[m1 - 1]} ${y1} – ${d2} ${MONTH_LONG[m2 - 1]} ${y2}`;
  if (m1 !== m2) return `${d1} ${MONTH_LONG[m1 - 1]} – ${d2} ${MONTH_LONG[m2 - 1]}${withYear ? ` ${y2}` : ''}`;
  return `${d1}–${d2} ${MONTH_LONG[m2 - 1]}${withYear ? ` ${y2}` : ''}`;
}
// "Ege Kaya" → "Ege" (ay hücresindeki çip)
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
// Gün kartı başlığı: "Pzt 7 Ara"
export const dayHead = (day: string) => { const [, m, d] = dmy(day); return `${DOW[weekdayOf(day) - 1]} ${d} ${MON[m - 1]}`; };
// Görünümün sayılan seansları: danışanlı ve ertelenmemiş (danışansız blok seans sayılmaz)
export const countable = (x: Pick<Session, 'link_id' | 'status'>) => !!x.link_id && x.status !== 'postponed';

// Takvimin okuyacağı aralıklar: bakılan aralık ve yan kartların aralığı (son 15 gün + bu hafta). Örtüşüyorlarsa tek istek; aylar
// ilerisine ya da gerisine bakılınca aradaki seanslar okunmaz (satır sınırı dolup bakılan ayın seansları eksik gelmesin).
export function sessionWindows(range: [string, string], side: [string, string]): [string, string][] {
  const t = (x: string) => Date.parse(x);
  if (t(range[0]) > t(side[1]) || t(side[0]) > t(range[1])) return [side, range];
  return [[t(range[0]) < t(side[0]) ? range[0] : side[0], t(range[1]) > t(side[1]) ? range[1] : side[1]]];
}
