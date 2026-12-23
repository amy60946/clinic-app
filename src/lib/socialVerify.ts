import AsyncStorage from '@react-native-async-storage/async-storage';
import { verifiedFor } from './accountKind';

// Şifresi olmayan hesapta silme öncesi "Google / Apple ile doğrula". Web'de sayfa Google'a gidip döndüğü için iki kısa not cihazda durur:
// DONE: giriş gerçekten tamamlandı (kim, ne zaman) · ASK: silme penceresinden çıkıldı (dönünce pencere yeniden açılır)
const DONE = 'clinic.google.done.v1', ASK = 'clinic.google.delete.v1';
const put = (k: string, uid: string) => AsyncStorage.setItem(k, JSON.stringify({ uid, at: Date.now() })).catch(() => {});
const read = async (k: string, uid: string) => verifiedFor(await AsyncStorage.getItem(k).catch(() => null), uid, Date.now());

// Yalnız silme penceresinden başlatılan giriş doğrulama sayılır; sıradan giriş sayılmaz
export const markSocialDone = async (uid: string) => { if (!(await AsyncStorage.getItem(ASK).catch(() => null))) return; await put(DONE, uid); waiting.forEach((f) => f()); };
// Web'de eski oturum, dönüş çözülmeden önce yüklenebilir: açık pencere doğrulama tamamlanınca haber alır
const waiting = new Set<() => void>();
export const onSocialDone = (f: () => void) => { waiting.add(f); return () => { waiting.delete(f); }; };
export const isSocialVerified = async (uid: string) => (await read(DONE, uid)) === 'ok';
export const clearDeleteAsk = () => AsyncStorage.multiRemove([ASK, DONE]).catch(() => {});
export const askDelete = async (uid: string) => { await clearDeleteAsk(); await put(ASK, uid); };
export async function takeDeleteAsk(uid: string) {
  const r = await read(ASK, uid);
  // Aynı kişide not kalır (dönüş henüz çözülmemiş olabilir); pencere kapanınca ya da hesap silinince temizlenir
  if (r === 'other') await AsyncStorage.removeItem(ASK).catch(() => {});
  return r;
}
