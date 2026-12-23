// Google ile giriş kuralları (saf; testi tests/accountKind.test.mjs)

// Sunucudaki account_kind(): kişi ya ebeveyn ya uzman; none = henüz hesap açılmamış.
// Okunamayan ya da tanınmayan yanıt "none" sayılmaz: yanlışlıkla kayıt ekranı açılmasın.
export type AccountKind = 'clinician' | 'parent' | 'none' | 'unknown';
export function accountKind(r: { data: unknown; error: unknown }): AccountKind {
  return !r.error && (r.data === 'clinician' || r.data === 'parent' || r.data === 'none') ? r.data : 'unknown';
}

type Providers = { identities?: { provider: string }[] | null; app_metadata?: { providers?: string[]; provider?: string } } | null | undefined;

// Şifresi olmayan (yalnız Google ile açılmış) hesap: şifre isteyen ekranlar buna göre değişir. Bilgi yoksa şifre var sayılır.
export function hasPassword(user: Providers): boolean {
  const all = [...(user?.app_metadata?.providers ?? []), ...(user?.identities ?? []).map((i) => i.provider), user?.app_metadata?.provider].filter(Boolean);
  return !all.length || all.includes('email');
}

// Google'ın verdiği ad kayıt formuna ön doldurulur; kişi değiştirebilir
export function googleName(meta: Record<string, unknown> | null | undefined): string {
  const n = meta?.full_name ?? meta?.name;
  return typeof n === 'string' ? n.trim().slice(0, 80) : '';
}

// /auth/v1/settings yanıtı
export function googleVisible(settings: unknown, os: string, iosReady: boolean): boolean {
  const on = (settings as { external?: { google?: unknown } } | null)?.external?.google === true;
  return on && (os !== 'ios' || iosReady);
}

// Hesap silmeden önceki Google doğrulaması: aynı kişi mi ve yeni mi (web'de sayfa Google'a gidip döner)
export const VERIFY_MS = 5 * 60_000;
export function verifiedFor(saved: string | null, uid: string, now: number): 'ok' | 'other' | 'none' {
  let v: { uid?: unknown; at?: unknown } | null = null;
  try { v = JSON.parse(saved ?? 'null'); } catch { return 'none'; }
  if (!v || typeof v.at !== 'number' || now - v.at > VERIFY_MS || now < v.at) return 'none';
  return v.uid === uid ? 'ok' : 'other';
}
