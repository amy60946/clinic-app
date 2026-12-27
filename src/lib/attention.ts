// Tüm danışanlar dikkat panosu (kullanıcı kararı 2 Kasım 2026: "liste + neden"; ortak veritabani.md 23, clinic_attention_summary).
// Saf yardımcılar (veritabanı içe aktarmaz; testleri tests/attention.test.mjs). Danışan başına tek satır, yalnız OLGU söyleyen
// neden çipleri. Puan, renkli risk ve "en kötüden iyiye" sıralama YOK; her bölümde sıra ailenin son kaydına göre (yeniden eskiye).
import { trDay } from './sessionCore.ts';

export type Attention = {
  link_id: string; last_family_at: string | null; done_7d: number; abc_7d: number; abc_last_at: string | null; logs_7d: number;
  decided_7d: number; decided_last_at: string | null; pending: number;
};
export type Section = 'family' | 'quiet' | 'rest';
export type Reason = { key: 'abc' | 'decided' | 'quiet' | 'pending'; text: string; icon: string; family?: boolean };
export type BoardRow<C> = { client: C; reasons: Reason[]; last: string | null; section: Section; fresh: boolean };

const DAY = 86400000;
// Ekranda yazan gün farkı Türkiye takvim gününe göredir: dün 18.30'daki kayıt bu sabah "dün"dür (24 saat dolmasa da)
export const daysSince = (iso: string, now: Date) => Math.round((Date.parse(trDay(now.toISOString())) - Date.parse(trDay(iso))) / DAY);
// "Son 7 gün" eşiği sunucudaki pencereyle aynı kalır (clinic_attention_summary: now() - 7 gün, saatiyle); takvim gününe çevrilirse
// aynı kayıt hem "yeni kayıt" hem "7 gündür kayıt yok" sayılabilir
const weekPassed = (iso: string, now: Date) => now.getTime() - Date.parse(iso) >= 7 * DAY;
export const relDay = (iso: string, now: Date) => {
  const d = daysSince(iso, now);
  return d <= 0 ? 'bugün' : d === 1 ? 'dün' : `${d} gün önce`;
};
const after = (a: string | null, b: string | undefined) => !!a && (!b || Date.parse(a) > Date.parse(b));

export function reasonsFor(a: Attention, seenAt: string | undefined, consentAt: string | null, now: Date): Reason[] {
  const out: Reason[] = [];
  if (a.abc_7d > 0 && after(a.abc_last_at, seenAt)) {
    out.push({ key: 'abc', text: `${a.abc_7d} davranış kaydı · ${relDay(a.abc_last_at!, now)}`, icon: 'pulse-outline', family: true });
  }
  if (a.decided_7d > 0 && after(a.decided_last_at, seenAt)) {
    out.push({ key: 'decided', text: `${a.decided_7d} öneriye karar verdi`, icon: 'checkmark-done-outline', family: true });
  }
  // sessiz: paylaşım en az 7 günlük ve ailenin son 7 günde hiç kaydı yok
  const settled = !consentAt || weekPassed(consentAt, now);
  if (settled && (!a.last_family_at || weekPassed(a.last_family_at, now))) {
    out.push({ key: 'quiet', text: a.last_family_at ? `${daysSince(a.last_family_at, now)} gündür kayıt yok` : 'Henüz kayıt yok', icon: 'moon-outline' });
  }
  if (a.pending > 0) out.push({ key: 'pending', text: `${a.pending} öneri ebeveyn kararı bekliyor`, icon: 'hourglass-outline' });
  return out;
}

export function sectionOf(reasons: Reason[]): Section {
  if (reasons.some((r) => r.family)) return 'family';
  if (reasons.some((r) => r.key === 'quiet')) return 'quiet';
  return 'rest';
}

// Bölümlere ayır; özetinde olmayan danışan (ör. yeni paylaşım) "rest"e düşer. Sıra: ailenin son kaydı yeniden eskiye, kaydı olmayan sonda.
export function buildBoard<C extends { link_id: string; consent_at: string | null }>(
  clients: C[], att: Record<string, Attention>, seen: Record<string, string>, now: Date,
): Record<Section, BoardRow<C>[]> {
  const out: Record<Section, BoardRow<C>[]> = { family: [], quiet: [], rest: [] };
  for (const c of clients) {
    const a = att[c.link_id];
    const reasons = a ? reasonsFor(a, seen[c.link_id], c.consent_at, now) : [];
    const section = sectionOf(reasons);
    out[section].push({ client: c, reasons, last: a?.last_family_at ?? null, section, fresh: reasons.some((r) => r.family) });
  }
  const byLast = (x: BoardRow<C>, y: BoardRow<C>) => (y.last ? Date.parse(y.last) : 0) - (x.last ? Date.parse(x.last) : 0);
  (Object.keys(out) as Section[]).forEach((k) => out[k].sort(byLast));
  return out;
}
