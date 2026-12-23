// Google ile giriş kuralları (saf; testi tests/accountKind.test.mjs)

// Sunucudaki account_kind(): kişi ya ebeveyn ya uzman; none = henüz hesap açılmamış.
// Okunamayan ya da tanınmayan yanıt "none" sayılmaz: yanlışlıkla kayıt ekranı açılmasın.
export type AccountKind = 'clinician' | 'parent' | 'none' | 'unknown';
export function accountKind(r: { data: unknown; error: unknown }): AccountKind {
  return !r.error && (r.data === 'clinician' || r.data === 'parent' || r.data === 'none') ? r.data : 'unknown';
}

type Providers = { identities?: { provider: string }[] | null; app_metadata?: { providers?: string[]; provider?: string } } | null | undefined;

// Şifresi olmayan (yalnız Google ya da Apple ile açılmış) hesap: şifre isteyen ekranlar buna göre değişir. Bilgi yoksa şifre var sayılır.
export function hasPassword(user: Providers): boolean {
  const all = [...(user?.app_metadata?.providers ?? []), ...(user?.identities ?? []).map((i) => i.provider), user?.app_metadata?.provider].filter(Boolean);
  return !all.length || all.includes('email');
}

// Google'ın verdiği ad kayıt formuna ön doldurulur; kişi değiştirebilir
export function googleName(meta: Record<string, unknown> | null | undefined): string {
  const n = meta?.full_name ?? meta?.name;
  return typeof n === 'string' ? n.trim().slice(0, 80) : '';
}

// /auth/v1/settings yanıtı; `mailer_autoconfirm` açıkça false değilse düğme yok
// iOS'ta ikisi birlikte ya da hiçbiri (Apple 4.8); web ve Android'de yalnız Google
export type SocialOn = { google: boolean; apple: boolean };
export function socialVisible(settings: unknown, os: string, appleReady: boolean): SocialOn {
  const s = settings as { mailer_autoconfirm?: unknown; external?: { google?: unknown; apple?: unknown } } | null;
  if (s?.mailer_autoconfirm !== false) return { google: false, apple: false };
  const e = s.external;
  const google = e?.google === true;
  if (os !== 'ios') return { google, apple: false };
  const both = google && e?.apple === true && appleReady;
  return { google: both, apple: both };
}

export const hasProvider = (user: Providers, p: string) =>
  !!(user?.app_metadata?.providers?.includes(p) || user?.app_metadata?.provider === p || user?.identities?.some((i) => i.provider === p));

// Apple'ın yalnız ilk girişte verdiği ad
export const appleName = (n: { givenName?: string | null; familyName?: string | null } | null | undefined) =>
  [n?.givenName, n?.familyName].map((x) => x?.trim()).filter(Boolean).join(' ').slice(0, 80);

// Hesap silmeden önceki Google doğrulaması: aynı kişi mi ve yeni mi (web'de sayfa Google'a gidip döner)
export const VERIFY_MS = 5 * 60_000;
export function verifiedFor(saved: string | null, uid: string, now: number): 'ok' | 'other' | 'none' {
  let v: { uid?: unknown; at?: unknown } | null = null;
  try { v = JSON.parse(saved ?? 'null'); } catch { return 'none'; }
  if (!v || typeof v.at !== 'number' || now - v.at > VERIFY_MS || now < v.at) return 'none';
  return v.uid === uid ? 'ok' : 'other';
}
