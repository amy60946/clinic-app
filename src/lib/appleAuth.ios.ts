import * as Apple from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { supabase } from './supabase';
import { appleName } from './accountKind';
import { markSocialDone } from './socialVerify';

// Apple ile giriş: yerel pencere (yalnız iPhone / iPad). Tek kullanımlık sayı: Apple'a özeti, Supabase'e aslı gider.
export const appleAvailable = () => Apple.isAvailableAsync().catch(() => false);

// Dönüş: hesap silinirken Apple iznini kaldırmak için kısa ömürlü kod; vazgeçilirse null
// opening: Apple penceresi kapandıktan sonra oturum açılırken beklemeyi gösterir
export async function openApple(opening: <T>(f: () => Promise<T>) => Promise<T> = (f) => f()): Promise<{ code: string } | null> {
  const nonce = [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  let c: Apple.AppleAuthenticationCredential;
  try {
    c = await Apple.signInAsync({
      requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
      nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce),
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw e;
  }
  if (!c.identityToken) throw new Error('Apple girişi tamamlanamadı. Yeniden dene.');
  const token = c.identityToken;
  await opening(async () => {
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce });
    if (error) throw error;
    if (data.user) await markSocialDone(data.user.id);
  });
  // Apple adı yalnız ilk girişte verir: hemen saklanır, kayıt formu buradan dolar
  const name = appleName(c.fullName);
  if (name) await supabase.auth.updateUser({ data: { full_name: name } }).catch(() => {});
  return { code: c.authorizationCode ?? '' };
}
