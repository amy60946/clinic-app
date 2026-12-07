// Danışan sayfasının verisi bellekte ("Moyo Mercek: G2", 7 Aralık 2026): daha önce açılmış danışan yeniden açılınca içerik
// hemen görünür, yenisi arkada okunur. Bağ + gün başına bir kayıt; yalnız bellekte (lib/cacheCore.ts; hesap değişince boşalır).
import { dropCached, prefetch } from './cacheCore';
import { loadClientData, type ClientData } from './clinic';
import { isoDate, windowStarts } from './metrics';
import { prefetchTrendSource } from './trendData';

export const MAX_WEEKS = 8;   // danışan verisinin dönemi (Gelişim'in 4 / 8 haftası + önceki dönem)

export const clientKey = (linkId: string, today: string) => `client:${linkId}|${today}`;
export const loadClientFor = (childId: string, today: string): Promise<ClientData> =>
  loadClientData(childId, windowStarts(today, MAX_WEEKS + 1)[0]);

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
