// Uzman erişim kaydı: dosya açma izni (saf; ortak sozlesme/uzman-guvenligi.md §3; testi tests/accessCore.test.mjs).
// Çocuğun ayrıntısı okunmadan önce sunucuya "bu dosyayı açıyorum" denir. İşlev sunucuda yoksa bugünkü gibi okunur.
export type OpenResult = { until: number } | 'absent';
export function createOpener(call: (link: string) => Promise<OpenResult>, now: () => number = Date.now) {
  const EARLY = 60_000;   // süre dolmadan biraz önce yenilenir
  let absent = false;
  const until = new Map<string, number>();
  const running = new Map<string, Promise<void>>();
  const open = (key: string, link: string, fresh: boolean): Promise<void> => {
    if (absent) return Promise.resolve();
    const going = running.get(key);
    if (going) return going;
    if (!fresh && (until.get(key) ?? 0) - EARLY > now()) return Promise.resolve();
    const p = call(link).then((r) => {
      if (r === 'absent') absent = true; else until.set(key, r.until);
    }).finally(() => { if (running.get(key) === p) running.delete(key); });
    running.set(key, p);
    return p;
  };
  return { open, clear: () => { absent = false; until.clear(); running.clear(); } };
}
