// Önizleme (web) için deneme mağazası: src/lib/store.ts'in yerine kopyalanır (preview/build.sh). Gerçek App Store'a
// bağlanmaz, satın alma yok.
import type { StorePrices, StoreResult } from './storeTypes';

// `demo.store_ios` (kabukta "iPhone'daki üyelik ekranı"): üyelik ekranı iPhone'daki gibi görünür (fiyatlar, satın alma düğmeleri,
// Apple satırı); satın alma yine yok. Fiyatlar ortak ekonomi.md 9 (KDV dahil).
const IOS = (() => { try { return !!localStorage.getItem('demo.store_ios'); } catch { return false; } })();
export const storeKind: 'web' | 'app_store' = IOS ? 'app_store' : 'web';
export const storeEnabled = IOS;
const PRICES: Record<string, number> = {
  'com.clinicapp.uzman.solo.monthly': 1199.99, 'com.clinicapp.uzman.solo.yearly': 11999.99,
  'com.clinicapp.uzman.clinic.monthly': 3999.99, 'com.clinicapp.uzman.clinic.yearly': 39999.99,
};
const lira = (n: number) => `₺${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const MANAGE_URL = 'https://apps.apple.com/account/subscriptions';

export async function storeLogOut(): Promise<void> {}
export async function storePrices(_userId: string, productIds: string[]): Promise<StorePrices | null> {
  if (!IOS) return null;
  const out: StorePrices = {};
  for (const id of productIds) {
    const n = PRICES[id];
    if (n) out[id] = { price: n, priceString: lira(n), currency: 'TRY', ...(id.endsWith('.yearly') ? { perMonth: lira(Math.round((n / 12) * 100) / 100) } : {}) };
  }
  return out;
}
export async function storePurchase(_userId: string, _productId: string, _clinicId: string, _opening?: () => void): Promise<StoreResult> { return { ok: false, reason: 'not_connected' }; }
export async function storeRestore(_userId: string, _clinicId: string): Promise<StoreResult> { return { ok: false, reason: 'not_connected' }; }
export async function storeOpenSubscriptions(_userId: string): Promise<boolean> { return false; }
