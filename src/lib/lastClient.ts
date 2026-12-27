// Son açılan danışan ve "Hızlı erişim" sırası (yeni görünüm, 7 Aralık 2026; kullanıcı kararı K1 → A).
// Telefonda uygulama son açılan danışanın sayfasıyla açılır; çekmece ve web paneli son açılanları önce gösterir.
// Kayıt cihazda, uzman + çalışma alanı başına (başka alanın danışanı karışmaz). Saf yardımcılar; depo dışarıdan verilir
// (testte AsyncStorage yok; tests/lastClient.test.mjs).

export type KV = { getItem: (k: string) => Promise<string | null>; setItem: (k: string, v: string) => Promise<void> };

export const lastKey = (uid: string, clinicId: string) => `clinic.last.v1.${uid}.${clinicId}`;
export const recentKey = (uid: string, clinicId: string) => `clinic.recent.v1.${uid}.${clinicId}`;
export const RECENT_MAX = 12;
export const QUICK_MAX = 6;

type C = { link_id: string; child_name: string };

// Açılış kararı: son açılan hâlâ listedeyse o; yoksa tek danışan varsa o; birden çoksa liste; hiç yoksa örnek aile
export type Launch<T extends C> = { to: 'client'; client: T } | { to: 'clients' } | { to: 'sample' };
export function pickLaunch<T extends C>(clients: T[], lastId: string | null): Launch<T> {
  const last = lastId ? clients.find((c) => c.link_id === lastId) : undefined;
  if (last) return { to: 'client', client: last };
  if (clients.length === 1) return { to: 'client', client: clients[0] };
  if (clients.length > 1) return { to: 'clients' };
  return { to: 'sample' };
}

// En yeni başta, tekrar yok, en çok `max`
export function pushRecent(list: string[], id: string, max = RECENT_MAX): string[] {
  return [id, ...list.filter((x) => x !== id)].slice(0, max);
}

export const mergeRecent = (now: string[], stored: string[], max = RECENT_MAX): string[] => [...now, ...stored.filter((x) => !now.includes(x))].slice(0, max);

// Hızlı erişim: önce son açılanlar (sırasıyla), sonra kalanlar ada göre; en çok `max`
export function quickOrder<T extends C>(clients: T[], recent: string[], max = QUICK_MAX): T[] {
  const byId = new Map(clients.map((c) => [c.link_id, c]));
  const first = recent.map((id) => byId.get(id)).filter((c): c is T => !!c);
  const seen = new Set(first.map((c) => c.link_id));
  const rest = clients.filter((c) => !seen.has(c.link_id)).sort((a, b) => a.child_name.localeCompare(b.child_name, 'tr'));
  return [...first, ...rest].slice(0, max);
}

export const initialsOf = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toLocaleUpperCase('tr-TR') || '?';

// Depo: okuma hataları boş liste sayılır
export async function readRecent(kv: KV, uid: string, clinicId: string): Promise<string[]> {
  try {
    const v = await kv.getItem(recentKey(uid, clinicId));
    const list = v ? JSON.parse(v) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}
export async function readLast(kv: KV, uid: string, clinicId: string): Promise<string | null> {
  try { return (await kv.getItem(lastKey(uid, clinicId))) || null; } catch { return null; }
}
// Bir danışanın sayfası açıldı: son açılan + son açılanlar listesi yazılır, yeni liste döner
export async function saveOpened(kv: KV, uid: string, clinicId: string, linkId: string, recent: string[]): Promise<string[]> {
  // Açılışta bildirimden gelindiyse ekrandaki liste henüz okunmamıştır (boş): cihazdaki sıra silinmesin, birleştirilir
  const next = pushRecent(mergeRecent(recent, await readRecent(kv, uid, clinicId)), linkId);
  kv.setItem(lastKey(uid, clinicId), linkId).catch(() => {});
  kv.setItem(recentKey(uid, clinicId), JSON.stringify(next)).catch(() => {});
  return next;
}
