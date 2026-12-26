// Tek kullanımlık giriş istekleri (e-posta bağlantısı, Google ve Apple dönüşü) ağ hatasında yeniden denenir (26 Aralık 2026).
// Neden: uygulama arka plandan bağlantıyla öne gelirken eski sunucu bağlantısı ölmüş olabilir; ilk istek hemen "ağ hatası" ile
// düşer, internet varken "İnternet bağlantını kontrol et" yazardı. iOS kopan GET'i kendisi yineler, POST'u yinelemez.
// Neden burada: exchangeCodeForSession her hatada cihazdaki doğrulayıcıyı siler, üstten yeniden çağrılamaz; istek içeride yinelenir.
// Yalnız yanıt hiç gelmediyse yinelenir: sunucu yanıt verdiyse (ör. otp_expired) tek istek atılır.
// Saf; testi tests/oneTimeFetch.test.mjs. Moyo Mercek'te (clinic-app) aynı dosya kullanılabilir, eşit tutulur.
export type AppLike = {
  currentState: string | null;
  addEventListener: (type: 'change', f: (state: string) => void) => { remove: () => void };
};

const ONE_TIME = /\/auth\/v1\/(verify|token\?grant_type=(pkce|id_token))([?&]|$)/;
const WAITS = [500, 1_500]; // ikinci ve üçüncü denemeden önce
const ACTIVE_MAX = 3_000; // uygulama öne gelmezse yine de denenir
const RETRY_UNTIL = 12_000; // istek uzun süre bekleyip düştüyse yinelenmez

const pause = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

export function whenActive(app: AppLike, maxMs = ACTIVE_MAX): Promise<void> {
  if (app.currentState === 'active') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { clearTimeout(limit); sub.remove(); resolve(); };
    const limit = setTimeout(done, maxMs);
    const sub = app.addEventListener('change', (state) => { if (state === 'active') done(); });
  });
}

export function oneTimeFetch(base: typeof fetch, app: AppLike, o: { wait?: (ms: number) => Promise<void>; activeMs?: number; now?: () => number } = {}): typeof fetch {
  const { wait = pause, activeMs = ACTIVE_MAX, now = Date.now } = o;
  return async (input, init) => {
    const url = typeof input === 'string' ? input : 'url' in input ? input.url : String(input);
    if (!ONE_TIME.test(url)) return base(input, init);
    await whenActive(app, activeMs);
    const start = now();
    for (let i = 0; ; i++) {
      try {
        return await base(input, init);
      } catch (e) {
        const name = (e as { name?: unknown } | null)?.name;
        if (i >= WAITS.length || name === 'AbortError' || name === 'TimeoutError' || now() - start > RETRY_UNTIL) throw e;
        await wait(WAITS[i]);
      }
    }
  };
}

// Sunucudan hiç yanıt gelmedi mi (Supabase: AuthRetryableFetchError, durum 0)? 5xx yanıtı bu değildir.
export const noResponse = (e: unknown) => {
  const x = e as { name?: string; status?: number } | null;
  return x?.name === 'AuthRetryableFetchError' && !x.status;
};
