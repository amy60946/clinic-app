// E-posta bağlantıları her cihazda açılsın (ortak sozlesme/akislar.md 30). Dönüş adresi platformdan bağımsız, sabit bir https
// adresidir (uzman.moyoapp.com.tr/auth): bilgisayardaki tarayıcı da açar, iPhone / iPad'de uygulama yüklüyse Universal Link
// uygulamayı açar. Yeni e-posta şablonları ?token_hash=…&type=… taşır (verifyOtp; isteği yapan cihaz gerekmez). Eski biçim
// ?code=… (PKCE; yalnız isteği yapan cihazda çözülür) geçiş süresince karşılanır.
// Saf işlevler; testi tests/authLink.test.mjs. Uygulama lib/auth.tsx üzerinden kullanır.
import { ADRES } from './adresler.ts';

export const AUTH_WEB_URL = `https://${ADRES.uzman}/auth`;
export const APP_AUTH_URL = 'clinicapp://auth';

export type OtpType = 'recovery' | 'email' | 'signup' | 'invite' | 'magiclink' | 'email_change';
const OTP_TYPES: readonly string[] = ['recovery', 'email', 'signup', 'invite', 'magiclink', 'email_change'];

export type OtpLink = { kind: 'otp'; tokenHash: string; type: OtpType };
export type AuthLink =
  | OtpLink
  | { kind: 'code'; code: string; type?: string }
  | { kind: 'error'; expired: boolean }
  | { kind: 'google_error'; cancelled: boolean }
  | { kind: 'invalid' };

// Bağlantıdaki anahtarlar yalnız bu karakterlerden olur (Supabase: onaltılık özet, PKCE'de "pkce_" önekiyle; kod UUID)
const TOKEN_RE = /^[A-Za-z0-9_-]{8,300}$/;

// URL'nin hem ?sorgu hem #parça kısmındaki parametreleri oku
export function urlParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.split('?')[1] ?? '';
  [query, hash].forEach((part) =>
    part.split('&').forEach((kv) => {
      if (!kv) return;
      const [k, v = ''] = kv.split('=');
      try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch { /* bozuk parça atlanır */ }
    }),
  );
  return out;
}

// E-posta bağlantısı mı, hangi tür? Bağlantı değilse null. Bağlantıdaki access_token / refresh_token oturum açtırmaz
// (güvenlik denetimi 22 Kasım 2026): geçersiz sayılır.
export function parseAuthLink(url: string | null | undefined): AuthLink | null {
  if (!url) return null;
  const p = urlParams(url);
  // Google dönüşü (?google=1): vazgeçildiyse uyarı yok, başka hatada "bağlantı" değil Google denir
  if (p.google && (p.error || p.error_description || p.error_code)) return { kind: 'google_error', cancelled: p.error === 'access_denied' };
  if (p.error || p.error_description || p.error_code) return { kind: 'error', expired: p.error_code === 'otp_expired' };
  if (p.token_hash) {
    if (!TOKEN_RE.test(p.token_hash) || !OTP_TYPES.includes(p.type)) return { kind: 'invalid' };
    return { kind: 'otp', tokenHash: p.token_hash, type: p.type as OtpType };
  }
  if (p.code) {
    if (!TOKEN_RE.test(p.code)) return { kind: 'invalid' };
    return p.type ? { kind: 'code', code: p.code, type: p.type } : { kind: 'code', code: p.code };
  }
  if (p.access_token || p.refresh_token) return { kind: 'invalid' };
  return null;
}

// Telefon ya da tablet tarayıcısı mı? (iPadOS Safari kendini Mac diye tanıtır; dokunmatik noktası olan "Mac" iPad'dir)
export function isMobileBrowser(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod|Android/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

// Telefonun / tabletin tarayıcısında açılan bağlantıyı uygulamaya aktarmak için (uygulama yüklüyse açar).
// Eski biçimde kod yalnız isteği yapan uygulamada çözülür; yeni biçim her yerde.
export function appLinkFor(link: OtpLink | { kind: 'code'; code: string; type?: string }): string {
  const q = link.kind === 'otp'
    ? `token_hash=${encodeURIComponent(link.tokenHash)}&type=${link.type}`
    : `code=${encodeURIComponent(link.code)}${link.type ? `&type=${encodeURIComponent(link.type)}` : ''}`;
  return `${APP_AUTH_URL}?${q}`;
}

// "Devam et" ekranının başlığı ve açıklaması (web'de doğrulama düğmeyle: e-posta tarayıcıları bağlantıyı önceden açıp
// tek kullanımlık anahtarı tüketmesin)
export function linkCopy(type: OtpType): { title: string; text: string } {
  switch (type) {
    case 'recovery': return { title: 'Şifreni yenile', text: 'Yeni şifreni belirlemek için devam et.' };
    case 'email_change': return { title: 'Yeni e-postanı onayla', text: 'E-posta değişikliğini onaylamak için devam et.' };
    case 'magiclink': return { title: 'Giriş yap', text: 'Hesabına girmek için devam et.' };
    case 'invite': return { title: 'Daveti kabul et', text: 'Hesabını açmak için devam et.' };
    default: return { title: 'E-postanı onayla', text: 'Hesabını onaylamak için devam et.' };
  }
}

// Açık bir hesap varken gelen e-posta bağlantısı oturumu sessizce başka hesaba geçirmesin: önce sorulur, Vazgeç'te bağlantı açılmaz.
// Açık hesap yoksa sorulmaz. true: bağlantı açıldı.
export async function openLinkGuarded(p: {
  current: () => Promise<string | null>;   // açık hesabın e-postası
  ask: (title: string, message: string) => Promise<boolean>;
  open: () => Promise<void>;
}): Promise<boolean> {
  const email = await p.current();
  if (email !== null && !(await p.ask('Hesap değişsin mi?',
    `Şu an ${email ? `${email} hesabıyla` : 'bir hesapla'} giriş yapmışsın. Bu bağlantı başka bir hesapla oturum açabilir. Bağlantıyı sen istemediysen Vazgeç'e dokun.`))) return false;
  await p.open();
  return true;
}

export const LINK_EXPIRED = 'Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bağlantı iste.';
export const LINK_INVALID = 'Bağlantı geçersiz. Yeni bağlantı iste.';

// Aynı bağlantı iki yoldan gelebilir: iOS'un scene düzeninde kapalı uygulama bağlantıyla açılınca hem ilk adres hem "url" olayı.
// Tek kullanımlık anahtar ikinci kez denenip "bağlantı açılamadı" demesin. Yalnız öteki yoldan gelen kopya atlanır;
// kullanıcının yeniden açtığı bağlantı (ağ hatası, vazgeçme) hep "url" olayıyla gelir ve işlenir.
export type LinkSource = 'initial' | 'event';
export function createRepeatGuard(windowMs = 3_000, now: () => number = Date.now) {
  let last: { url: string; source: LinkSource; at: number } | null = null;
  return (url: string, source: LinkSource): boolean => {
    if (last && last.url === url && last.source !== source && now() - last.at < windowMs) {
      last = null; // bir kopya atlanır, sonraki işlenir
      return true;
    }
    last = { url, source, at: now() };
    return false;
  };
}
