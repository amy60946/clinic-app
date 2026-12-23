import AsyncStorage from '@react-native-async-storage/async-storage';
import { verifiedFor } from './accountKind';

// Şifresi olmayan hesapta silme öncesi "Google ile doğrula". Web'de sayfa Google'a gidip döndüğü için iki kısa not cihazda durur:
// DONE: Google girişi gerçekten tamamlandı (kim, ne zaman) · ASK: silme penceresinden çıkıldı (dönünce pencere yeniden açılır)
const DONE = 'clinic.google.done.v1', ASK = 'clinic.google.delete.v1';
const put = (k: string, uid: string) => AsyncStorage.setItem(k, JSON.stringify({ uid, at: Date.now() })).catch(() => {});
const read = async (k: string, uid: string) => verifiedFor(await AsyncStorage.getItem(k).catch(() => null), uid, Date.now());

export const markGoogleDone = (uid: string) => put(DONE, uid);
export const isGoogleVerified = async (uid: string) => (await read(DONE, uid)) === 'ok';
export const askDelete = (uid: string) => put(ASK, uid);
export const clearDeleteAsk = () => AsyncStorage.removeItem(ASK).catch(() => {});
export async function takeDeleteAsk(uid: string) {
  const r = await read(ASK, uid);
  if (r !== 'none') await clearDeleteAsk();
  return r;
}
