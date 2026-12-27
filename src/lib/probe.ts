// "Sunucuda var mı?" yoklaması (saf; testi tests/probe.test.mjs). Yalnız kesin yanıt saklanır: okundu → var, tablo / işlev yok → yok.
// Ağ kesintisi gibi geçici hatada bu çağrı "yok" döner ama saklanmaz; özellik bütün oturum kapalı kalmaz.
export const ABSENT_CODES = ['42P01', '42883', '42703', 'PGRST200', 'PGRST202', 'PGRST204', 'PGRST205'];
export const isAbsent = (e: { code?: string } | null | undefined): boolean => !!e && ABSENT_CODES.includes(e.code ?? '');
export function probeOnce(run: () => PromiseLike<{ error: { code?: string } | null }>): () => Promise<boolean> {
  let known: boolean | null = null;
  let flying: Promise<boolean> | null = null;
  return () => {
    if (known !== null) return Promise.resolve(known);
    if (!flying) {
      flying = Promise.resolve().then(run).then(({ error }) => {
        if (!error) known = true;
        else if (ABSENT_CODES.includes(error.code ?? '')) known = false;
        return known === true;
      }).catch(() => false).finally(() => { flying = null; });
    }
    return flying;
  };
}
