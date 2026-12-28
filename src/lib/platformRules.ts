export function androidTablet(width: number, height: number) {
  return Math.min(width, height) >= 600;
}

export function desktopLayout(tablet: boolean, mode: 'web' | 'ipad', width: number) {
  return tablet ? mode === 'web' && width >= 700 : width >= 900;
}

// RevenueCat tek başına satın almanın hangi mağazadan geldiğini belirtmez.
export function subscriptionStore(source: string | null | undefined, kind: string) {
  if (source === 'play_store') return 'play_store';
  if (source === 'app_store') return 'app_store';
  if (source === 'revenuecat' && kind === 'play_store') return null;
  return source === 'revenuecat' ? 'app_store' : null;
}

export const subscriptionUrls = {
  app_store: 'https://apps.apple.com/account/subscriptions',
  play_store: 'https://play.google.com/store/account/subscriptions',
};

// "Güncelleme gerekli" ekranı: hangi mağazadan. iOS adresi uzaktan ayardan (`app.clinic` → ios_store_url) ya da derlemeden gelir; yoksa yalnız yazı
export function updateStore(os: string, iosUrl?: string | null) {
  return os === 'android'
    ? { text: "Google Play'den güncelle.", button: "Google Play'de aç", url: 'https://play.google.com/store/apps/details?id=com.clinicapp.uzman' as string | null }
    : { text: "App Store'dan güncelle.", button: "App Store'da aç", url: iosUrl && /^https:\/\/apps\.apple\.com\/[\w/.-]+$/.test(iosUrl) ? iosUrl : null };
}
// Apple'ın gizlediği adres (2026'da açılanlar private.icloud.com, eskiler privaterelay.appleid.com)
export const isHiddenEmail = (email: string) => /@(privaterelay\.appleid|private\.icloud)\.com$/i.test(email.trim());
