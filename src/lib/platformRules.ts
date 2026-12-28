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

// Mağaza aboneliği kişiye aittir, hesaba değil: birden çok hesabı olan uzmanda yalnız mağazadan ödenen hesapta gösterilir
export const storeIsHere = (me: { workspaces?: number; billing_source?: string | null }) =>
  (me.workspaces ?? 1) < 2 || ['revenuecat', 'app_store', 'play_store'].includes(me.billing_source ?? '');
