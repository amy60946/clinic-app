import { useEffect, useState } from 'react';

/* Web: seçim <html data-theme="light|dark"> ile uygulanır; "Sistem"de öznitelik yoktur, tarayıcının tercihi geçerlidir
 * (değişkenler src/theme.ts'te). Seçim tarayıcı deposunda; sayfa çizilmeden önce okunur (renk sıçraması olmasın). */
export type AppearanceMode = 'system' | 'light' | 'dark';
export const APPEARANCE_KEY = 'clinic.appearance.v1';
// Yalnız Android'de iş yapar (appearance.ts); tarayıcıda renkler kendiliğinden değişir
export function followSystem(): void {}
export const useSchemeKey = (): number => 0;
export const useAppearanceReady = (): boolean => true;
export const APPEARANCE_OPTIONS: { id: AppearanceMode; label: string }[] = [
  { id: 'system', label: 'Sistem' },
  { id: 'light', label: 'Açık' },
  { id: 'dark', label: 'Koyu' },
];

const valid = (v: unknown): v is AppearanceMode => v === 'system' || v === 'light' || v === 'dark';
const listeners = new Set<(m: AppearanceMode) => void>();

function read(): AppearanceMode {
  try { const v = window.localStorage.getItem(APPEARANCE_KEY); return valid(v) ? v : 'system'; } catch { return 'system'; }
}

function apply(m: AppearanceMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (m === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', m);
}

let mode: AppearanceMode = typeof window === 'undefined' ? 'system' : read();
apply(mode);

export async function loadAppearance(): Promise<void> { apply(mode); }

export function getAppearance(): AppearanceMode { return mode; }

export function setAppearance(m: AppearanceMode): void {
  mode = m;
  apply(m);
  listeners.forEach((l) => l(m));
  try { window.localStorage.setItem(APPEARANCE_KEY, m); } catch { /* depo kapalıysa yalnız bu oturumda */ }
}

export function useAppearance(): [AppearanceMode, (m: AppearanceMode) => void] {
  const [m, setM] = useState<AppearanceMode>(mode);
  useEffect(() => { listeners.add(setM); setM(mode); return () => { listeners.delete(setM); }; }, []);
  return [m, setAppearance];
}
