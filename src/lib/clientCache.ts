// Danışan sayfasının verisi bellekte ("Moyo Mercek: G2", 7 Aralık 2026): daha önce açılmış danışan yeniden açılınca içerik
// hemen görünür, yenisi arkada okunur. Bağ + gün başına bir kayıt; yalnız bellekte (lib/cacheCore.ts; hesap değişince boşalır).
import { dropCached, prefetch } from './cacheCore';
import { loadClientData, type ClientData } from './clinic';
import { isoDate, windowStarts } from './metrics';
import { prefetchTrendSource } from './trendData';
import { loadLinkSessions, loadRecords, loadSettings, listRooms, listAvailability } from './sessions';
import { isOfferLeftover, type Session, type SessionRecord, type Room, type Availability, type SessionSettings } from './sessionCore';

// Tamamlamalar bu günden başlar: dönem + aynı uzunlukta önceki dönem (ilerleme notu ikisini karşılaştırır). Daha eskisi okunmaz, 0 sayılmaz.
export const dataFrom = (today: string) => windowStarts(today, MAX_WEEKS * 2)[0];
export const MAX_WEEKS = 8;   // danışan verisinin dönemi (Gelişim'in 4 / 8 haftası + önceki dönem)

export const clientKey = (linkId: string, today: string) => `client:${linkId}|${today}`;
export const loadClientFor = (childId: string, today: string): Promise<ClientData> =>
  loadClientData(childId, dataFrom(today));

// Danışan açılmadan önce (açılışta son açılan danışan): danışan verisi ve rapor kaynağı birlikte istenir
export function prefetchClient(c: { link_id: string; child_id: string }, today = isoDate(new Date())) {
  prefetch(clientKey(c.link_id, today), () => loadClientFor(c.child_id, today));
  prefetchTrendSource(c.link_id, c.child_id, today);
}

// Paylaşım bitti: o bağın verisi bir an bile görünmesin
export function dropClient(linkId: string) {
  dropCached(`client:${linkId}|`);
  dropCached(`trend:${linkId}|`);
}

// Danışanın seansları ve yapılanların kayıtları: "Sıradaki seans" şeridi ve Seanslar aynı okumayı kullanır (tek istek)
export type LinkSessions = { sessions: Session[]; records: Record<string, SessionRecord> };
export const linkSessionsKey = (linkId: string) => `client:${linkId}|sessions`;
export async function loadLinkSessionsFull(linkId: string): Promise<LinkSessions> {
  const sessions = (await loadLinkSessions(linkId)).filter((x) => !isOfferLeftover(x));
  const records = await loadRecords(sessions.filter((x) => x.status === 'done').map((x) => x.id)).catch(() => ({} as Record<string, SessionRecord>));
  return { sessions, records };
}

// Takvim ayarları, odalar, çalışma saatleri: Takvim ve danışan › Seanslar aynı okumayı kullanır
export type SessionStatic = { settings: SessionSettings; rooms: Room[]; avail: Availability[] };
export const SESSION_STATIC_KEY = 'session-static';
export async function loadSessionStatic(): Promise<SessionStatic> {
  const [settings, rooms, avail] = await Promise.all([loadSettings(), listRooms(), listAvailability()]);
  return { settings, rooms, avail };
}
