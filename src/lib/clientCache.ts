// Danışan sayfasının verisi bellekte ("Moyo Mercek: G2", 7 Aralık 2026): daha önce açılmış danışan yeniden açılınca içerik
// hemen görünür, yenisi arkada okunur. Bağ + gün başına bir kayıt; yalnız bellekte (lib/cacheCore.ts; hesap değişince boşalır).
import { dropCached, prefetch } from './cacheCore';
import { loadClientData, type ClientData } from './clinic';
import { isoDate, windowStarts } from './metrics';
import { prefetchTrendSource } from './trendData';
import { loadLinkSessions, loadRecords, loadSettings } from './sessions';
import { isOfferLeftover, type Session, type SessionRecord, type SessionSettings } from './sessionCore';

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
// records null: seans kayıtları okunamadı ("not yok" / "notu bekliyor" denmez)
export type LinkSessions = { sessions: Session[]; records: Record<string, SessionRecord> | null };
export const linkSessionsKey = (linkId: string) => `client:${linkId}|sessions`;
export async function loadLinkSessionsFull(linkId: string): Promise<LinkSessions> {
  const sessions = (await loadLinkSessions(linkId)).filter((x) => !isOfferLeftover(x));
  const records = await loadRecords(sessions.filter((x) => x.status === 'done').map((x) => x.id)).catch(() => null);
  return { sessions, records };
}

// Takvim ayarı: Takvim ve danışan › Seanslar aynı okumayı kullanır
export type SessionStatic = { settings: SessionSettings };
export const SESSION_STATIC_KEY = 'session-static';
export async function loadSessionStatic(): Promise<SessionStatic> {
  return { settings: await loadSettings() };
}
