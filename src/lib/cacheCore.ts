// Önce eldeki veri, arkada yenileme (kullanıcının 7 Aralık 2026 TestFlight geri bildirimi, "Moyo Mercek: G2": olay bildirme
// ekranı geç açılıyor; bekleten ekranlar akıcı olsun). Ekran açılınca son okunan veri hemen gösterilir, yenisi arkada okunur
// ve gelince yerine geçer. Aynı veri için aynı anda tek istek gider (iki ekran aynı anahtarı isterse ikisi de aynı yanıtı bekler).
//
// YALNIZ BELLEKTE: cihaza (AsyncStorage, tarayıcı deposu) hiçbir şey yazılmaz; uygulama kapanınca silinir. Cihazda tutulanlar
// yasal metinlerde sayılı olduğu için kalıcı önbellek ayrı karar ister. Hesap değişince (çıkış, başka hesap) hepsi silinir.
// Saf modül (React yok); kanca `cached.ts`, testi `tests/cacheCore.test.mjs`. Moyo Ebeveyn (parent-app) ile aynı dosya; eşit tutulur.

export type Snap<T> = { data: T | undefined; refreshing: boolean; error: unknown };
type Entry = { snap: Snap<unknown>; has: boolean; at: number; pending: Promise<unknown> | null; old: Promise<unknown> | null; subs: Set<() => void> };

export const EMPTY: Snap<any> = { data: undefined, refreshing: false, error: null };
const entries = new Map<string, Entry>();
let owner: string | null = null;

function entry(key: string): Entry {
  let e = entries.get(key);
  if (!e) { trim(); e = { snap: EMPTY, has: false, at: 0, pending: null, old: null, subs: new Set() }; entries.set(key, e); }
  return e;
}
// Uzun süre açık kalan uygulamada bellek büyümesin: sınır aşılınca hiçbir ekranın kullanmadığı en eski veriler silinir
export const MAX_ENTRIES = 150;
function trim() {
  if (entries.size < MAX_ENTRIES) return;
  const idle = [...entries].filter(([, e]) => !e.subs.size && !e.pending).sort((a, b) => a[1].at - b[1].at);
  idle.slice(0, Math.max(1, entries.size - MAX_ENTRIES + 20)).forEach(([k]) => entries.delete(k));
}
function put(e: Entry, patch: Partial<Snap<unknown>>) {
  e.snap = { ...e.snap, ...patch };
  [...e.subs].forEach((f) => f());
}

// Belleğin sahibi (hesap; Mercek'te hesap + çalışma alanı). Değişince bellek boşalır ve yoldaki eski yanıt yok sayılır.
// Render sırasında çağrılabilir: açık ekranlara haber bir sonraki turda gider (render içinde başka bileşen güncellenmez).
export function cacheOwner(id: string | null | undefined) {
  const next = id ?? null;
  if (next === owner) return;
  owner = next;
  const waiting: (() => void)[] = [];
  entries.forEach((e, k) => {
    e.pending = null; e.old = null; e.has = false; e.at = 0; e.snap = EMPTY;
    if (e.subs.size) waiting.push(...e.subs); else entries.delete(k);
  });
  if (waiting.length) Promise.resolve().then(() => waiting.forEach((f) => f()));
}
export const currentOwner = () => owner;

export const snapshot = <T,>(key: string): Snap<T> => (entries.get(key)?.snap ?? EMPTY) as Snap<T>;
export const peekCached = <T,>(key: string): T | undefined => entries.get(key)?.snap.data as T | undefined;
export const hasCached = (key: string) => !!entries.get(key)?.has;
// Kaç ms önce okundu (hiç okunmadıysa Infinity)
export const cachedAge = (key: string, now = Date.now()) => { const e = entries.get(key); return e?.has ? now - e.at : Infinity; };

export function subscribe(key: string, f: () => void): () => void {
  const e = entry(key);
  e.subs.add(f);
  return () => { e.subs.delete(f); };
}

// Sunucudan oku ve belleğe yaz. Aynı anahtar için süren bir okuma varsa yenisi başlamaz, o beklenir; okuma "eski" sayıldıysa
// (`old`: yola çıktıktan sonra bir şey yazıldı) beklenmez, yenisi başlar ve eskinin yanıtı kullanılmaz.
// Hata olursa eldeki veri durur (ekran boşalmaz), hata `error`a yazılır ve çağırana fırlatılır.
export function refreshCached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const e = entry(key);
  if (e.pending && e.pending !== e.old) return e.pending as Promise<T>;
  const owned = owner;
  // Geride kalan okuma: yenisi sürüyorsa çağıran onu bekler, bittiyse eldeki yeni veriyi alır; eski yanıt ekrana dönmez.
  // Hesap değiştiyse eski yanıt yalnız eski (artık kapanmış) çağırana döner, yeni hesabın verisi ona verilmez.
  const newer = (): Promise<T> | null => (owner !== owned ? null : e.pending && e.pending !== p ? e.pending as Promise<T> : e.has ? Promise.resolve(e.snap.data as T) : null);
  const done = () => { if (e.old === p) e.old = null; };
  const p: Promise<T> = Promise.resolve().then(load).then(
    (v) => {
      if (e.pending !== p) { done(); return newer() ?? v; }
      e.pending = null; e.has = true; e.at = e.old === p ? 0 : Date.now(); done();
      put(e, { data: v, refreshing: false, error: null });
      return v;
    },
    (err) => {
      if (e.pending !== p) { done(); const n = newer(); if (n) return n; throw err; }
      e.pending = null; done(); put(e, { refreshing: false, error: err });
      throw err;
    },
  );
  e.pending = p;
  if (!e.snap.refreshing) put(e, { refreshing: true });
  return p;
}

// Kayıttan, bildirimden ya da "Yeniden dene"den sonra oku: o sırada süren okumaya katılmaz. O okuma kayıttan önce yola çıkmış
// olabilir; ona katılınca ekrana kaydın olmadığı eski hâl geliyordu (27 Aralık 2026).
export function reloadCached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const e = entry(key);
  e.old = e.pending;
  return refreshCached(key, load);
}

// Eldeki veri `maxAgeMs`den yeniyse onu döndürür, değilse okur. maxAgeMs 0: her çağrıda okur.
export function fetchCached<T>(key: string, load: () => Promise<T>, maxAgeMs = 0): Promise<T> {
  const e = entry(key);
  if (e.has && Date.now() - e.at < maxAgeMs) return Promise.resolve(e.snap.data as T);
  return refreshCached(key, load);
}

// Ekran açılmadan önce hazırla (giriş sonrası, bir önceki ekrandayken). Hata sessizce geçilir; ekran açılınca yeniden denenir.
export function prefetch<T>(key: string, load: () => Promise<T>, maxAgeMs = 30_000) {
  fetchCached(key, load, maxAgeMs).catch(() => { /* ekran açılınca yeniden denenir */ });
}

// Veriyi elle yaz (kayıttan hemen sonra ekranda göstermek için). Süren okuma varsa yanıtı yok sayılır: eski yanıt yeni
// yazılanın üstüne binmesin; çağıran sunucuya yazdıktan sonra `reloadCached` ile tazeler.
export function setCached<T>(key: string, value: T) {
  const e = entry(key);
  e.pending = null; e.has = true; e.at = Date.now();
  put(e, { data: value, refreshing: false, error: null });
}
export function mutateCached<T>(key: string, fn: (x: T) => T) {
  const e = entries.get(key);
  if (e?.has) setCached(key, fn(e.snap.data as T));
}

// Bu önekle başlayan veriler "eski" sayılır: ekranda durur, bir sonraki açılışta / öne gelişte yeniden okunur.
export function staleCached(prefix: string) {
  entries.forEach((e, k) => { if (k.startsWith(prefix)) { e.at = 0; e.old = e.pending; } });
}
// Bu önekle başlayan veriler silinir (ör. paylaşım bitti: eski veri ekranda bir an bile görünmesin).
export function dropCached(prefix: string) {
  entries.forEach((e, k) => {
    if (!k.startsWith(prefix)) return;
    e.pending = null; e.old = null; e.has = false; e.at = 0;
    put(e, { data: undefined, refreshing: false, error: null });
  });
}
