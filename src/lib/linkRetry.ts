// Bağlantıyla açılan uygulamada ilk istek ağ hatasıyla düşebiliyor (uygulama arka plandan gelirken eski bağlantı ölmüş olur).
// Tek kullanımlık anahtarı çözen iki istek (e-posta bağlantısı `verify`, Google / eski biçim `token?grant_type=pkce`) uygulama öne
// gelince gönderilir ve YALNIZ sunucudan hiç yanıt gelmediyse yeniden denenir. Deneme istek katmanındadır: supabase-js,
// exchangeCodeForSession düşünce PKCE anahtarını siler, dışarıdan ikinci çağrı işe yaramaz.
// Saf işlevler; testi tests/linkRetry.test.mjs. Moyo Ebeveyn'de aynı dosya (eşit tutulur).

export const isLinkRequest = (url: string) => /\/auth\/v1\/(verify(\?|$)|token\?(.*&)?grant_type=pkce(&|$))/.test(url);

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Yanıt geldiyse (hata yanıtı dahil) olduğu gibi döner; istek hiç yanıt almadan düştüyse en çok `waits.length` kez yeniden dener
export async function sendWithRetry<T>(send: () => Promise<T>, ready: () => Promise<void>, waits: readonly number[] = [400, 1200],
  wait: (ms: number) => Promise<void> = sleep): Promise<T> {
  for (let i = 0; ; i++) {
    await ready();
    try { return await send(); } catch (e) {
      if (i >= waits.length || (e as { name?: string } | null)?.name === 'AbortError') throw e;
      await wait(waits[i]);
    }
  }
}

type AppStateLike = { currentState: string | null; addEventListener: (type: 'change', f: (s: string) => void) => { remove: () => void } };

// Uygulama öne gelene kadar bekler; olay hiç gelmezse kısa üst sınırda yine de sürer
export function whenActive(app: AppStateLike, limitMs = 2_000): Promise<void> {
  if (app.currentState === 'active') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { clearTimeout(timer); sub.remove(); resolve(); };
    const timer = setTimeout(done, limitMs);
    const sub = app.addEventListener('change', (s) => { if (s === 'active') done(); });
  });
}

// supabase-js'in "sunucudan yanıt yok" hatası (5xx yanıtında status doludur)
export const isNoAnswer = (e: unknown) => {
  const x = e as { name?: string; status?: number } | null;
  return x?.name === 'AuthRetryableFetchError' && !x.status;
};
