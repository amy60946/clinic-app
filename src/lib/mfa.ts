// İkinci adımın sunucu çağrıları (Supabase TOTP; ortak sozlesme/uzman-guvenligi.md §1). Kodlar hiçbir kayda ya da ölçüme yazılmaz.
import { supabase } from './supabase';
import { authErrorText } from './authErrors';
import { errorText } from './errors';
import { halfTotp, isWrongCode, readMfaState, verifiedTotp, WRONG_CODE, type MfaAnswer } from './mfaCore';

export const mfaState = async (): Promise<MfaAnswer> => {
  try { return readMfaState(await supabase.rpc('account_mfa_state')); } catch { return { kind: 'error' }; }
};

export async function listTotp() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return data.all;
}

export async function verifyCode(code: string, factorId?: string) {
  // Birden çok doğrulama uygulaması olabilir: kod hangisinindir bilinmez, sırayla denenir
  const ids = factorId ? [factorId] : verifiedTotp(await listTotp()).map((f) => f.id);
  if (!ids.length) throw new Error('Bu hesapta doğrulama uygulaması kayıtlı değil.');
  let last: unknown;
  for (const id of ids) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code });
    if (!error) return;
    last = error;
    if (!isWrongCode(error)) break;
  }
  throw last;
}

export type NewTotp = { id: string; uri: string; secret: string; svg: string };
export async function startTotp(): Promise<NewTotp> {
  const all = await listTotp();
  for (const f of halfTotp(all)) {   // yarım kalmış kurulum; zaten silinmişse sorun değil
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
    if (error && error.code !== 'mfa_factor_not_found') throw error;
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp', issuer: 'Leikki Uzman', friendlyName: `Doğrulama ${verifiedTotp(all).length + 1} · ${new Date().toISOString().slice(0, 16)}`,
  });
  if (error) throw error;
  return { id: data.id, uri: data.totp.uri, secret: data.totp.secret, svg: data.totp.qr_code.slice(data.totp.qr_code.indexOf('<svg')) };
}
export async function removeTotp(id: string) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
  if (error) throw error;
}

export async function newRecoveryCodes(): Promise<string[]> {
  const { data, error } = await supabase.rpc('account_mfa_recovery_create');
  if (error) throw error;
  if (!Array.isArray(data) || !data.length) throw new Error('Kurtarma kodları alınamadı.');
  return data as string[];
}
export async function useRecoveryCode(code: string) {
  const { error } = await supabase.rpc('account_mfa_recover', { p_code: code });
  if (error) throw error;
}

export const mfaErrorText = (e: unknown) => (isWrongCode(e) ? WRONG_CODE
  : (e as { name?: string } | null)?.name?.startsWith('Auth') ? authErrorText(e) : errorText(e));

// Hesap silmeden önce: doğrulaması varsa kod şart. Kayıt okunamazsa hata atar, silme başlamaz.
export const hasTotp = async () => verifiedTotp(await listTotp()).length > 0;
export async function deleteCode(code: string) {
  if (!(await hasTotp())) return;
  if (code.length < 6) throw Object.assign(new Error('Doğrulama kodu gerekli'), { hint: 'mfa_required' });
  await verifyCode(code);
}

// Hesap silme penceresi açıkken oturum bilerek yenilenir; kapı o sırada araya girmez, pencere kapanınca yeniden bakar
let holds = 0;
const waiting = new Set<() => void>();
export const mfaHeld = () => holds > 0;
export const onMfaRelease = (f: () => void) => { waiting.add(f); return () => { waiting.delete(f); }; };
export function holdMfa() {
  holds += 1;
  let done = false;
  return () => { if (done) return; done = true; holds -= 1; if (!holds) waiting.forEach((f) => f()); };
}
