// Otomatik kilidin cihaz tarafı (kurallar lockCore.ts). Son hareket cihazda, hesap başına saklanır: uygulama yeniden açılınca kilit sürer.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';

const lastKey = (uid: string) => `clinic.lock.last.v1.${uid}`;
const ON = 'clinic.lock.on.v1';

export const readLast = async (uid: string) => { const v = Number(await AsyncStorage.getItem(lastKey(uid)).catch(() => null)); return v > 0 ? v : null; };
export const saveLast = (uid: string, at: number) => AsyncStorage.setItem(lastKey(uid), String(at)).catch(() => {});

// Kilit bu cihazda açık mı: kullanıcının seçimi; seçilmemişse telefonda ve tablette açık, web'de kapalı
const watchers = new Set<(on: boolean) => void>();
export const readLock = async () => { const v = await AsyncStorage.getItem(ON).catch(() => null); return v === null ? Platform.OS !== 'web' : v === '1'; };
export async function saveLock(on: boolean) { await AsyncStorage.setItem(ON, on ? '1' : '0'); watchers.forEach((f) => f(on)); }
export const onLock = (f: (on: boolean) => void) => { watchers.add(f); return () => { watchers.delete(f); }; };

// Cihazda yüz, parmak izi ya da en azından ekran kilidi var mı
export async function hasDeviceLock() {
  try { return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE; } catch { return false; }
}
// Face ID, Touch ID, parmak izi ya da cihazın şifresi. none: cihazda ekran kilidi hiç kurulu değil (sorulacak bir şey yok)
export async function deviceUnlock(promptMessage: string): Promise<'ok' | 'no' | 'none'> {
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Vazgeç' });
    return r.success ? 'ok' : r.error === 'passcode_not_set' || r.error === 'not_enrolled' ? 'none' : 'no';
  } catch { return 'no'; }
}

// Ses ya da video oynarken hareketsizlik sayılmaz
let playing = 0;
export const mediaOn = () => playing > 0;
export function holdLock() { playing += 1; let done = false; return () => { if (!done) { done = true; playing -= 1; } }; }

// Kullanıcı hareketi kilit sağlayıcısına buradan ulaşır
let touch = () => {};
export const setTouch = (f: () => void) => { touch = f; };
export const noteActivity = () => touch();
