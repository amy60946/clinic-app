import { useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* Görünüm seçimi (kullanıcı isteği 7 Aralık 2026): Sistem · Açık · Koyu. Yalnız renkler değişir, işlevler aynı.
 * Seçim cihazda saklanır. iOS: Appearance.setColorScheme (renkler DynamicColorIOS, src/theme.ts); web: appearance.web.ts. */
export type AppearanceMode = 'system' | 'light' | 'dark';
export const APPEARANCE_KEY = 'clinic.appearance.v1';
export const APPEARANCE_OPTIONS: { id: AppearanceMode; label: string }[] = [
  { id: 'system', label: 'Sistem' },
  { id: 'light', label: 'Açık' },
  { id: 'dark', label: 'Koyu' },
];

let mode: AppearanceMode = 'system';
const listeners = new Set<(m: AppearanceMode) => void>();
const valid = (v: unknown): v is AppearanceMode => v === 'system' || v === 'light' || v === 'dark';

function apply(m: AppearanceMode) {
  try { Appearance.setColorScheme(m === 'system' ? 'unspecified' : m); } catch { /* eski sürüm: sistemle kalır */ }
}

// Uygulama açılırken bir kez (App.tsx)
export async function loadAppearance(): Promise<void> {
  try {
    const v = await AsyncStorage.getItem(APPEARANCE_KEY);
    if (valid(v)) { mode = v; apply(v); listeners.forEach((l) => l(v)); }
  } catch { /* okunamadıysa sistemle kalır */ }
}

export function getAppearance(): AppearanceMode { return mode; }

export function setAppearance(m: AppearanceMode): void {
  mode = m;
  apply(m);
  listeners.forEach((l) => l(m));
  AsyncStorage.setItem(APPEARANCE_KEY, m).catch(() => {});
}

export function useAppearance(): [AppearanceMode, (m: AppearanceMode) => void] {
  const [m, setM] = useState<AppearanceMode>(mode);
  useEffect(() => { listeners.add(setM); setM(mode); return () => { listeners.delete(setM); }; }, []);
  return [m, setAppearance];
}
