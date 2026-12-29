// Otomatik kilit kuralları (saf; ortak sozlesme/uzman-guvenligi.md §2; testi tests/lockCore.test.mjs).
// Süre hep saatten hesaplanır, arka planda sayaca güvenilmez.
const MIN = 60_000;
export const LOCK_MS = 5 * MIN;
export const SHARED_LOCK_MS = 2 * MIN;
export const LOCK_EXPIRE_MS = 12 * 60 * MIN;   // kilitliyken bu kadar geçerse bu cihazda oturum kapanır

export type LockState = 'open' | 'locked' | 'expired';
export function lockState(now: number, last: number | null, shared: boolean): LockState {
  if (last === null) return 'open';                 // ilk açılış: süre şimdi başlar
  const idle = now - last;
  if (idle < -MIN) return 'locked';                 // saat geri alınmış: süre hesaplanamaz, kilit kalkmaz
  const limit = shared ? SHARED_LOCK_MS : LOCK_MS;
  return idle < limit ? 'open' : idle >= limit + LOCK_EXPIRE_MS ? 'expired' : 'locked';
}

// Açılışta sayılacak son hareket: saklanan kayıt, ondan sonra yeniden girildiyse giriş anı. Kayıt çıkışta silinmez: çıkış ağ
// yüzünden yarım kalırsa açık kalan oturum kilitsiz açılmasın. Cihazın saati geriyse giriş anı şimdiye çekilir.
export function startAt(stored: number | null, signedIn: number, now: number): number {
  if (stored === null) return now;
  return signedIn > stored ? Math.min(signedIn, now) : stored;
}

// Kilidin nasıl açılacağı. Paylaşılan cihazda cihaz kilidi önerilmez: başkasının yüzü ya da parmak izi kayıtlı olabilir.
export type UnlockWays = { device: boolean; code: boolean; password: boolean };
export function unlockWays(p: { web: boolean; shared: boolean; deviceLock: boolean; factor: boolean; password: boolean }): UnlockWays {
  return {
    device: !p.web && !p.shared && p.deviceLock,
    code: p.factor,
    // Doğrulaması olmayan uzman: şifresiyle açar (oturum değişmez, yazılmakta olan not kaybolmaz)
    password: !p.factor && p.password,
  };
}
