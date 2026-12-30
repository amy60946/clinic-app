// Otomatik kilit kuralları (saf; ortak sozlesme/uzman-guvenligi.md §2; testi tests/lockCore.test.mjs).
// Süre hep saatten hesaplanır, arka planda sayaca güvenilmez.
const MIN = 60_000;
export const LOCK_MS = 5 * MIN;

export type LockState = 'open' | 'locked';
export function lockState(now: number, last: number | null, on: boolean): LockState {
  if (!on || last === null) return 'open';          // kilit kapalı ya da ilk açılış: süre şimdi başlar
  const idle = now - last;
  if (idle < -MIN) return 'locked';                 // saat geri alınmış: süre hesaplanamaz, kilit kalkmaz
  return idle < LOCK_MS ? 'open' : 'locked';
}

export function startAt(stored: number | null, signedIn: number, now: number): number {
  if (stored === null) return now;
  return signedIn > stored ? Math.min(signedIn, now) : stored;
}

// Web'de Face ID yok: kilidi doğrulama kodu ya da şifre açar; ikisi de yoksa (yalnız Google / Apple) yeniden giriş
export type WebWay = 'code' | 'password' | 'signin';
export const webWay = (factor: boolean, password: boolean): WebWay => (factor ? 'code' : password ? 'password' : 'signin');
