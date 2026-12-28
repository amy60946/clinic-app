// Bildirim listesi sunucudan yeniden okunurken gelen canlı değişiklikler eski yanıtla ezilmez (Moyo'daki kuralla aynı). Saf; testi tests/scan2.test.mjs.
// initial = okuma başlarken ekrandaki liste, current = okuma bitince ekrandaki liste.
export function mergeReload<T extends { id: string | number }>(loaded: T[], initial: T[], current: T[]): T[] {
  if (current === initial) return loaded;
  const before = new Map(initial.map((x) => [x.id, x]));
  const after = new Set(current.map((x) => x.id));
  const out = new Map(loaded.map((x) => [x.id, x]));
  for (const x of initial) if (!after.has(x.id)) out.delete(x.id);           // okuma sürerken silindi
  for (const x of current) if (before.get(x.id) !== x) out.set(x.id, x);     // okuma sürerken geldi ya da okundu
  return [...out.values()];
}

// Canlı kanalın "2026-12-27 10:05:00+00" biçimi, okumanın "2026-12-27T10:05:00+00:00" biçimine çevrilir (sıra ve "n dk önce" bozulmasın)
export const isoStamp = (v: string): string =>
  v.replace(/^(\d{4}-\d\d-\d\d) /, '$1T').replace(/([+-]\d\d)$/, (m, z, at: number) => (at > 10 ? `${z}:00` : m));
