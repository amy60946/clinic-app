// Hatırlatmalar (ortak akislar.md 25 "Sunucu motoru"). Saf işlevler (testi tests/nudges.test.mjs).
// Yalnız iki tür (kullanıcı kararı 27 Aralık 2026): kayıttan bir gün sonra davet yoksa, son kez 5. günde (`invite_none`)
// ve süresi dolmak üzere olan davet, davet başına bir kez (`invite_expiring`). İkisini de sunucu gönderir: göndermeden hemen önce
// davetin durumuna bakar, aile daveti kabul ettiyse ya da uzman web'den davet gönderdiyse hatırlatma gitmez (uygulama açılmasa da).
// Uzaktan ayarda `nudges_server_clinic` tanımlıysa o, değilse `nudges_server` geçer (sunucudaki nudge_flag_on ile aynı sıra).
export const NUDGES_FLAG = 'nudges_server_clinic';
export const NUDGES_ANY = 'nudges_server';
export function remindersOn(flags: Record<string, boolean> | null | undefined): boolean {
  if (!flags) return false;
  return NUDGES_FLAG in flags ? flags[NUDGES_FLAG] === true : flags[NUDGES_ANY] === true;
}

// Bildirime dokununca açılacak yer. Tanınmayan tür (çıkarılan bölümlerin eski bildirimi) ana ekranda kalır: null
export type NudgeTarget = { open: 'invite'; code: string | null } | { open: 'membership' } | null;
export function nudgeTarget(data: Record<string, unknown> | null | undefined): NudgeTarget {
  const d = data ?? {};
  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
  switch (d.nudge) {
    case 'invite_none': return { open: 'invite', code: null };
    case 'invite_expiring': return { open: 'invite', code: str(d.code) ?? str(d.ref) };
    case 'trial_ending': return { open: 'membership' };
    default: return null;
  }
}
