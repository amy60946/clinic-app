// Tanıtım e-postası izni: saf kurallar (ortak akislar.md 34; testi tests/consentCore.test.mjs)
export type Consent = { on: boolean; version: string; title: string; body: string };

// null: kart gösterilmez (bayrak kapalı ve izin yok, ya da metin eksik)
export function readConsent(d: unknown): Consent | null {
  const r = d as Partial<Record<'available' | 'on' | 'version' | 'title' | 'body', unknown>> | null;
  return r?.available === true && typeof r.version === 'string' && typeof r.title === 'string' && typeof r.body === 'string'
    ? { on: r.on === true, version: r.version, title: r.title, body: r.body } : null;
}

export type ConsentState = { consent: Consent | null; busy: boolean };

// İzin ancak sunucu kaydedince açık görünür. Kayıt başladıktan sonra gelen eski okuma yok sayılır.
export function consentStore(io: { load: () => Promise<Consent | null>; save: (on: boolean, version: string) => Promise<Consent | null> },
  show: (s: ConsentState) => void) {
  let s: ConsentState = { consent: null, busy: false };
  let turn = 0;
  const put = (p: Partial<ConsentState>) => { s = { ...s, ...p }; show(s); };
  const load = async () => {
    const n = ++turn;
    try { const c = await io.load(); if (n === turn) put({ consent: c }); } catch { /* eldeki durum kalır; sayfa açılınca yeniden okunur */ }
  };
  return {
    load: async () => { if (!s.busy) await load(); },
    // false: kaydedilmedi (hata atar, eski durum kalır)
    save: async (on: boolean): Promise<boolean> => {
      const cur = s.consent;
      if (!cur || s.busy) return false;
      turn++;
      put({ busy: true });
      try {
        const next = await io.save(on, cur.version);
        // Bayrak kapalıyken kapatılınca sunucu "gösterme" der; kapandığı görülsün diye kart sayfadan çıkana dek durur
        put({ consent: next ?? { ...cur, on: false }, busy: false });
        return true;
      } catch (e) {
        put({ busy: false });
        await load();   // metin güncellendiyse yenisi görünür
        throw e;
      }
    },
  };
}
