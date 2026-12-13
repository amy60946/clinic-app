// Öneri motorunda uzmanın "Gösterme" dediği öneriler (src/lib/recEngine.ts): danışan başına, yalnız bu cihazda, 90 gün.
// Veritabanı değişmez; kayıt olay olarak (rec.hide) birinci taraf kullanım kaydına da düşer (sıralamayı ileride ayarlamak için).
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const HIDE_DAYS = 90;
type Item = { k: string; d: string };
const key = (linkId: string) => `clinic.rec.hidden.v1.${linkId}`;
const mem = new Map<string, Item[]>();

const fresh = (list: Item[], now = Date.now()) => list.filter((x) => now - Date.parse(x.d) < HIDE_DAYS * 864e5);

export function useRecHidden(linkId: string | null | undefined): [string[], (k: string) => void] {
  const [items, setItems] = useState<Item[]>(linkId ? mem.get(linkId) ?? [] : []);
  useEffect(() => {
    if (!linkId) { setItems([]); return; }
    let live = true;
    if (mem.has(linkId)) setItems(mem.get(linkId)!);
    else AsyncStorage.getItem(key(linkId)).then((v) => {
      let list: Item[] = [];
      try { list = fresh(JSON.parse(v ?? '[]')); } catch { /* bozuk kayıt: boş say */ }
      mem.set(linkId, list);
      if (live) setItems(list);
    }).catch(() => {});
    return () => { live = false; };
  }, [linkId]);
  const hide = useCallback((k: string) => {
    if (!linkId) return;
    const list = [...fresh(mem.get(linkId) ?? []).filter((x) => x.k !== k), { k, d: new Date().toISOString() }];
    mem.set(linkId, list);
    setItems(list);
    AsyncStorage.setItem(key(linkId), JSON.stringify(list)).catch(() => {});
  }, [linkId]);
  return [items.map((x) => x.k), hide];
}
