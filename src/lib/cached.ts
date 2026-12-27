import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useAuth } from './auth';
import { getWorkspaceKey } from './workspace';
import { EMPTY, Snap, cacheOwner, cachedAge, hasCached, refreshCached, reloadCached, setCached, snapshot, subscribe } from './cacheCore';

export { dropCached, fetchCached, mutateCached, peekCached, prefetch, refreshCached, reloadCached, setCached, staleCached } from './cacheCore';

// Belleğin sahibi: uzmanın kimliği + seçili hesap (çalışma alanı). Çıkışta ya da hesap değişince bellek boşalır.
// Kanca dışından (ör. danışan açılmadan ön okuma) önbelleğe dokunan kod önce bunu çağırır.
export function claimCache(uid: string | null | undefined) {
  cacheOwner(uid ? `${uid}|${getWorkspaceKey()}` : null);
}

// Ekran kancası: önce eldeki veri, ekran her açıldığında arkada yenileme ("Moyo Mercek: G2", 7 Aralık 2026; kurallar cacheCore.ts).
// Mercek'te gezinme kütüphanesi yok: "ekran açıldı" = bileşen kuruldu ya da anahtar değişti. `key` null ise hiçbir şey okunmaz.
// `data` undefined = henüz hiç okunmadı (ilk açılış); yalnız o durumda yükleniyor göstergesi çizilir.
// `maxAgeMs`: veri bundan yeniyse açılışta yeniden okunmaz (varsayılan 0: her açılışta arkada okunur).
export function useCached<T>(key: string | null, load: () => Promise<T>, o: { maxAgeMs?: number } = {}) {
  const uid = useAuth().session?.user.id ?? null;
  claimCache(uid);
  const k = uid ? key : null;
  const loadRef = useRef(load);
  loadRef.current = load;
  const maxAge = o.maxAgeMs ?? 0;

  const sub = useCallback((f: () => void) => (k ? subscribe(k, f) : () => {}), [k]);
  const snap = useSyncExternalStore(sub, () => (k ? snapshot<T>(k) : (EMPTY as Snap<T>)));

  // Hata çağırana fırlatılmaz: eldeki veri durur, `error` dolar
  const reload = useCallback(async () => { if (k) await reloadCached(k, () => loadRef.current()).catch(() => {}); }, [k]);
  const set = useCallback((v: T | ((x: T | undefined) => T)) => {
    if (k) setCached<T>(k, typeof v === 'function' ? (v as (x: T | undefined) => T)(snapshot<T>(k).data) : v);
  }, [k]);

  useEffect(() => {
    if (k && (!hasCached(k) || cachedAge(k) >= maxAge)) refreshCached(k, () => loadRef.current()).catch(() => {});
  }, [k, maxAge]);

  return { data: snap.data, loaded: k ? hasCached(k) : false, refreshing: snap.refreshing, error: snap.error, reload, set };
}
