// İğnelenen konu (kullanıcı kararı 7 Aralık 2026, 6. tur "C"): danışan başına tek konu, yalnız bu cihazda saklanır
// (veritabanı değişmez). İğnelenen konu danışanın bütün bölümlerinde alt çubuğun üstünde ve seans penceresinde hap olarak durur.
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (linkId: string) => `clinic.pin.v1.${linkId}`;
const mem = new Map<string, string | null>();
const subs = new Set<(linkId: string) => void>();

export function usePin(linkId: string | null | undefined): [string | null, (id: string | null) => void] {
  const [pin, setPin] = useState<string | null>(linkId ? mem.get(linkId) ?? null : null);
  useEffect(() => {
    if (!linkId) { setPin(null); return; }
    let live = true;
    if (mem.has(linkId)) setPin(mem.get(linkId) ?? null);
    else AsyncStorage.getItem(key(linkId)).then((v) => { mem.set(linkId, v || null); if (live) setPin(v || null); }).catch(() => {});
    const on = (id: string) => { if (id === linkId && live) setPin(mem.get(linkId) ?? null); };
    subs.add(on);
    return () => { live = false; subs.delete(on); };
  }, [linkId]);
  const set = useCallback((id: string | null) => {
    if (!linkId) return;
    mem.set(linkId, id);
    (id ? AsyncStorage.setItem(key(linkId), id) : AsyncStorage.removeItem(key(linkId))).catch(() => {});
    subs.forEach((f) => f(linkId));
  }, [linkId]);
  return [pin, set];
}
