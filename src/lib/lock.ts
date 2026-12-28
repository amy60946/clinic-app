// Otomatik kilidin cihaz tarafı (kurallar lockCore.ts). Son hareket cihazda, hesap başına saklanır: uygulama yeniden açılınca kilit sürer.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';

const lastKey = (uid: string) => `clinic.lock.last.v1.${uid}`;
const SHARED = 'clinic.lock.shared.v1';

export const readLast = async (uid: string) => { const v = Number(await AsyncStorage.getItem(lastKey(uid)).catch(() => null)); return v > 0 ? v : null; };
export const saveLast = (uid: string, at: number) => AsyncStorage.setItem(lastKey(uid), String(at)).catch(() => {});
export const forgetLast = (uid: string) => AsyncStorage.removeItem(lastKey(uid)).catch(() => {});

const watchers = new Set<(on: boolean) => void>();
export const readShared = async () => (await AsyncStorage.getItem(SHARED).catch(() => null)) === '1';
export async function saveShared(on: boolean) { await AsyncStorage.setItem(SHARED, on ? '1' : '0'); watchers.forEach((f) => f(on)); }
export const onShared = (f: (on: boolean) => void) => { watchers.add(f); return () => { watchers.delete(f); }; };

// Cihazda yüz, parmak izi ya da en azından ekran kilidi var mı
export async function hasDeviceLock() {
  if (Platform.OS === 'web') return false;
  try { return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE; } catch { return false; }
}
export async function deviceUnlock() {
  try {
    return (await LocalAuthentication.authenticateAsync({ promptMessage: 'Leikki Mercek kilidini aç', cancelLabel: 'Vazgeç' })).success;
  } catch { return false; }
}

// Ses ya da video oynarken hareketsizlik sayılmaz
let playing = 0;
export const mediaOn = () => playing > 0;
export function holdLock() { playing += 1; let done = false; return () => { if (!done) { done = true; playing -= 1; } }; }

// Kullanıcı hareketi kilit sağlayıcısına buradan ulaşır
let touch = () => {};
export const setTouch = (f: () => void) => { touch = f; };
export const noteActivity = () => touch();
