// Sayı biçimi ("% | ½" tuşu; kullanıcı kararı 15 Aralık 2026): adım satırlarındaki sayı yüzde mi kesir mi. Tek genel seçim,
// cihazda saklanır; açık bütün ekranlar birlikte değişir (Özet penceresi, Rutin menüsü, rapor bölüm 2 aynı depoyu dinler).
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CountMode } from './g1';

export type { CountMode } from './g1';
const KEY = 'clinic.count.v1';
let mode: CountMode = 'pct';
let loaded = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(KEY).then((v) => { if (v === 'frac' && mode !== 'frac') { mode = 'frac'; emit(); } }).catch(() => {});
}
export function setCountMode(m: CountMode): void {
  loaded = true;   // kullanıcı seçti: geç gelen okuma üstüne yazmasın
  if (m === mode) return;
  mode = m;
  AsyncStorage.setItem(KEY, m).catch(() => {});
  emit();
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const get = () => mode;
export function useCountMode(): CountMode {
  load();
  return useSyncExternalStore(subscribe, get, get);
}
