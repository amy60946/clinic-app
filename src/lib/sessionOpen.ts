// Açılışta saklı oturumun okunması (29 Aralık 2026). Uygulama bir saatten uzun kapalı kaldıysa oturum önce sunucudan yenilenir; internet
// yoksa Supabase 26 saniye dener, sonra oturumu silmeden "yok" der. Bu, çıkış yapılmış olmak değildir: giriş ekranı değil, bağlantı
// beklenen ekran görünür (screens/ConnectionWait.tsx). Saf kural; testi tests/sessionOpen.test.mjs.

/** Yanıt bu kadar gecikirse açılış ekranında bekletilmez. */
export const SLOW_OPEN_MS = 8000;

/** Oturum cihazda duruyor ama bağlantı (ya da sunucu) yüzünden yenilenemedi mi? */
export const waitingForConnection = (r: { session: unknown; error?: unknown }): boolean =>
  !r.session && (r.error as { name?: string } | null | undefined)?.name === 'AuthRetryableFetchError';
