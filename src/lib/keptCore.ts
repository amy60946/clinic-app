// Silinen ailelerden kalan kendi kayıtların (yasal karar 5): 30 gün yalnız okunur, sonra sunucu siler. Saf; testi tests/kept.test.mjs
import { byText } from './trCase.ts';
import { STATUS_META, type SessionStatus } from './sessionCore.ts';
// label: uzmanın kendi etiketi (yoksa boş); arşiviyle eşleştirsin diye adla birlikte yazılır
export const keptName = (r: { child?: string | null; label?: string | null }): string => [r.child?.trim() || 'Adsız', r.label?.trim()].filter(Boolean).join(' · ');
export type KeptRow = { id: string; child: string; label?: string | null; deleted_at: string; keep_until: string; notes: number; goals: number; sessions: number };
export type KeptRecord = {
  id: string; child: string; label?: string | null; deleted_at: string; keep_until: string; reason?: 'family_deleted' | 'child_deleted';
  notes: { body: string; created_at: string; author?: string | null }[];
  goals: { title: string; description?: string | null; ratings: { week: string; rating: number; note?: string | null }[] }[];
  sessions: { starts_at: string; status?: SessionStatus | null; observation?: string | null; worked?: string | null; next_step?: string | null }[];
};
// Kayıt ekranındaki "Aile bağı" satırı yalnız 30 gün kuralını taşıyan Uzman Hizmet Sözleşmesi yayımlanınca görünür (ortak hukuk/50 §1.2).
// Madde sonraki sürüme kalırsa eşik değişir.
const KEPT_CONTRACT = 6;
export const contractHasKept = (version?: string | null): boolean => Number(/\d+/.exec(version ?? '')?.[0] ?? 0) >= KEPT_CONTRACT;
export const KEPT_SIGNUP = 'Aile paylaşımı bitirirse yeni kayıt göremezsin; aile hesabını ya da çocuğu silerse o aileye ait notların ve kayıtların 30 gün salt okunur kalır, sonra silinir. Saklaman gereken kayıtları raporla, ilerleme notuyla ya da notlarının dökümüyle kendin al.';
const TR = { timeZone: 'Europe/Istanbul' } as const;
const at = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00+03:00` : d);
export const longDate = (d: string): string => at(d).toLocaleDateString('tr-TR', { ...TR, day: 'numeric', month: 'long', year: 'numeric' });
const dayNo = (d: Date) => Math.floor((d.getTime() + 3 * 3600e3) / 86400e3);   // Türkiye günü
// Notu yazılmamış seans da listelenir: hangi gün görüşüldüğü uzmanın kendi kaydıdır
export const sessionHead = (s: { starts_at: string; status?: SessionStatus | null }): string => [longDate(s.starts_at), s.status && STATUS_META[s.status]?.label].filter(Boolean).join(' · ');
export const daysLeft = (until: string, now: Date): number => dayNo(at(until)) - dayNo(now);
export const leftLabel = (until: string, now: Date): string => {
  const n = daysLeft(until, now);
  return n <= 0 ? 'Bugün siliniyor' : `${n} gün kaldı`;
};
// Süresi dolan satır sunucu silene kadar da görünmez; en az günü kalan üstte
export const liveRows = (rows: KeptRow[], now: Date): KeptRow[] =>
  rows.filter((r) => at(r.keep_until) > now).sort((a, b) => byText(a.keep_until, b.keep_until));
export const countText = (r: Pick<KeptRow, 'notes' | 'goals' | 'sessions'>): string =>
  [r.notes && `${r.notes} not`, r.sessions && `${r.sessions} seans`, r.goals && `${r.goals} davranış hedefi`].filter(Boolean).join(' · ') || 'Kayıt yok';
