import { useEffect, useState, useSyncExternalStore } from 'react';
import { Appearance, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { forceLayerScheme } from '../theme';

/* Görünüm seçimi (kullanıcı isteği 7 Aralık 2026): Sistem · Açık · Koyu. Yalnız renkler değişir, işlevler aynı.
 * Seçim cihazda saklanır. iOS: Appearance.setColorScheme (renkler DynamicColorIOS, src/theme.ts); degrade ve gölgeler
 * bir kez okunduğundan (theme.ts forceLayerScheme) görünüm değişince ekran orada da yeniden kurulur. Web: appearance.web.ts.
 * Android: renk, öğe çizilirken bir kez okunur; görünüm değişince ekran yeniden kurulur (useSchemeKey, HomeScreen). "Sistem"
 * seçiliyken de ekrandaki görünüm sabitlenir, yoksa telefonun ayarı değişince eski öğeler açık, yeniler koyu kalır. Telefonun yeni
 * ayarı danışan listesinde alınır (followSystem); böylece yarım kalmış bir form silinmez. */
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

const ANDROID = Platform.OS === 'android';
type Scheme = 'light' | 'dark';
const current = (): Scheme => (Appearance.getColorScheme() === 'dark' ? 'dark' : 'light');

let shown: Scheme = ANDROID ? current() : 'light';   // Android: ekrandaki öğelerin çizildiği görünüm
let schemeKey = 0;
let ready = false;
const watchers = new Set<() => void>();
const notify = () => watchers.forEach((w) => w());
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };

// Değişiklik sistemde sonradan olur; olayı bekler (zaten o görünümdeyse olay gelmez, süre dolar)
function change(to: Scheme | 'unspecified'): Promise<void> {
  return new Promise((done) => {
    const end = () => { clearTimeout(timer); sub.remove(); setTimeout(done, 50); }; // renk önbelleği olaydan hemen sonra boşalır
    const sub = Appearance.addChangeListener(end);
    const timer = setTimeout(end, 300);
    Appearance.setColorScheme(to);
  });
}

let queue: Promise<void> = Promise.resolve();
function applyAndroid(m: AppearanceMode): Promise<void> {
  queue = queue.then(async () => {
    if (m !== shown) await change(m === 'system' ? 'unspecified' : m);
    const now = m === 'system' ? current() : m;
    Appearance.setColorScheme(now);
    if (now !== shown) { shown = now; schemeKey += 1; notify(); }
  }).catch(() => {});
  return queue;
}

/** Android, "Sistem" seçili: telefonun şimdiki açık / koyu ayarını alır. Öteki cihazlar kendiliğinden izler. */
export function followSystem(): void {
  if (ANDROID && ready && mode === 'system') applyAndroid('system');
}

/** Görünüm değişince değişir; ekranı yeniden kurmak için `key` olarak verilir. Web'de sabittir. */
export function useSchemeKey(): number { return useSyncExternalStore(watch, () => schemeKey); }

/** Saklanan seçim uygulanana kadar false (yanlış renkle açılmasın). */
export function useAppearanceReady(): boolean { return useSyncExternalStore(watch, () => ready); }

function apply(m: AppearanceMode) {
  if (ANDROID) { applyAndroid(m); return; }
  forceLayerScheme(m);
  try { Appearance.setColorScheme(m === 'system' ? 'unspecified' : m); } catch { /* eski sürüm: sistemle kalır */ }
  schemeKey += 1;
  notify();
}

// Uygulama açılırken bir kez (App.tsx)
export async function loadAppearance(): Promise<void> {
  try {
    const v = await AsyncStorage.getItem(APPEARANCE_KEY);
    if (valid(v)) { mode = v; apply(v); listeners.forEach((l) => l(v)); }
  } catch { /* okunamadıysa sistemle kalır */ }
  if (ANDROID) {
    if (mode === 'system') applyAndroid(shown); // açılıştaki görünüm sabitlenir
    await queue;
  }
  ready = true;
  notify();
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
