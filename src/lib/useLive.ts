import { useCallback, useRef, useState, type SetStateAction } from 'react';

/** Yazı alanının değeri + o andaki gerçek değeri.
 *  Klavyedeki "return" son harfle aynı anda gelebilir: ekran daha yeniden çizilmediği için gönderen işlev state'in bir önceki
 *  değerini görür (şifre eksik harfle gider, doğru şifreye "hatalı" denir). Gönderen işlev değeri `now()` ile okur. */
export function useLive<T>(initial: T | (() => T)) {
  const [value, setValue] = useState<T>(initial);
  const live = useRef(value);
  const set = useCallback((next: SetStateAction<T>) => {
    live.current = typeof next === 'function' ? (next as (prev: T) => T)(live.current) : next;
    setValue(live.current);
  }, []);
  const now = useCallback(() => live.current, []);
  return [value, set, now] as const;
}
