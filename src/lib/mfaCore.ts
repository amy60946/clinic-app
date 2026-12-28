// Girişte ikinci adımın kuralları (saf; ortak sozlesme/uzman-guvenligi.md §1; testi tests/mfaCore.test.mjs)
// offer: genel bayrak açık ya da bu hesapta zaten kurulu; değilse Hesap › Güvenlik'te satır görünmez. ok: doğrulaması olmayanda hep true
export type MfaState = { ok: boolean; offer: boolean; recoveryLeft: number };
export type MfaAnswer = { kind: 'state'; state: MfaState } | { kind: 'absent' } | { kind: 'error' };

// İşlev sunucuda yoksa bugünkü akış sürer; başka her hatada ve tanınmayan yanıtta panel açılmaz
export function readMfaState(r: { data: unknown; error: { code?: string } | null }): MfaAnswer {
  if (r.error) return r.error.code === 'PGRST202' || r.error.code === '42883' ? { kind: 'absent' } : { kind: 'error' };
  const d = r.data as { available?: unknown; enabled?: unknown; ok?: unknown; recovery_left?: unknown } | null;
  if (!d || typeof d.ok !== 'boolean') return { kind: 'error' };
  return { kind: 'state', state: { ok: d.ok, offer: d.available === true || d.enabled === true, recoveryLeft: Number(d.recovery_left) || 0 } };
}

// Oturum anahtarındaki güven düzeyi; okunamazsa ikinci adım geçilmemiş sayılır
export function tokenAal(token: string | null | undefined): 'aal1' | 'aal2' {
  try {
    const part = (token ?? '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))).aal === 'aal2' ? 'aal2' : 'aal1';
  } catch { return 'aal1'; }
}

type Factor = { id: string; factor_type?: string; status?: string; friendly_name?: string };
export const verifiedTotp = (all: Factor[] | null | undefined) => (all ?? []).filter((f) => f.factor_type === 'totp' && f.status === 'verified');
export const halfTotp = (all: Factor[] | null | undefined) => (all ?? []).filter((f) => f.factor_type === 'totp' && f.status !== 'verified');

// Kod boşluk ya da tireyle yapıştırılabilir
export const cleanCode = (s: string) => s.replace(/[^0-9]/g, '').slice(0, 6);
export const cleanRecovery = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);

export const WRONG_CODE = 'Kod doğru değil. Uygulamadaki en yeni kodu yaz. Olmuyorsa telefonunun saatinin otomatik ayarlı olduğunu kontrol et.';
export const isWrongCode = (e: unknown) => ['mfa_verification_failed', 'mfa_verification_rejected', 'mfa_challenge_expired'].includes((e as { code?: string } | null)?.code ?? '');
