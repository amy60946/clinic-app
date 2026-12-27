import { Linking, Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL, PRODUCT_CATEGORY, PURCHASES_ERROR_CODE,
  type CustomerInfo, type PurchasesPackage, type PurchasesStoreProduct,
} from 'react-native-purchases';
import type { StorePrices, StoreResult, StoreSubscription } from './storeTypes';

// Mağaza üyeliği (RevenueCat; ortak CANLIYA_ALMA.md 1.8 D, 2.4). Mağazayla konuşan tek dosya: store.ios.ts ve
// store.android.ts bunu dışa aktarır; web: store.ts (satış yok).
// Anahtar: iOS EXPO_PUBLIC_REVENUECAT_IOS_KEY (appl_…), Android EXPO_PUBLIC_REVENUECAT_ANDROID_KEY (goog_…); GitHub Secrets → CI .env.
// Android (11 Aralık 2026, hazırlık; docs/android/README.md): Play abonelik kimlikleri Apple ürün kimlikleriyle aynı
// (com.clinicapp.uzman.solo.monthly …), her birinde tek temel plan. RevenueCat Play ürününü "abonelik:temel plan" diye
// adlandırır; dışarıya ":"den önceki kısım verilir, böylece billing.ts ve sunucu aynı kimliği görür.
// Gizli anahtar (sk_…) uygulamaya ve depoya asla girmez. Anahtar yoksa mağaza kapalı: üyelik ekranı "henüz açık değil" der.
// Kimlik: RevenueCat app_user_id = Supabase kullanıcı kimliği. Satın almadan ve geri yüklemeden hemen önce abone niteliği
// `clinic_id` = seçili çalışma alanı (billing-webhook üyeliği o kliniğe yazar; yoksa uzmanın varsayılan kliniğine).
// Üyeliği sunucu yazar (billing-webhook → billing_apply); uygulama yalnız satın alır ve sonra clinician_me'yi yeniden okur.
const ANDROID = Platform.OS === 'android';
const KEY = (ANDROID ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY : process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY) ?? '';
const ENTITLEMENT = 'clinic';
const OFFERING = 'clinic';   // proje ParentApp ile ortak; varsayılan (current) offering ParentApp'in, bu değil
const PREFIX = 'com.clinicapp.uzman.';
export const MANAGE_URL = ANDROID
  ? 'https://play.google.com/store/account/subscriptions'
  : 'https://apps.apple.com/account/subscriptions';

// 'play_store': üyelik ekranı Android'e uyarlanana kadar satın alma arayüzü gösterilmez (MembershipScreen 'app_store' arar)
export const storeKind: 'web' | 'app_store' | 'play_store' = ANDROID ? 'play_store' : 'app_store';
export const storeEnabled = KEY.startsWith(ANDROID ? 'goog_' : 'appl_');
const STORES = ANDROID ? ['PLAY_STORE'] : ['APP_STORE', 'MAC_APP_STORE'];
// Play: "com.clinicapp.uzman.solo.monthly:p1m" → "com.clinicapp.uzman.solo.monthly"; iOS'ta kimlik aynen
const baseId = (id: string) => id.split(':')[0];
export const storePreview = false;   // yalnız web önizlemesindeki deneme mağazasında true (preview/demo-store.ts)

let configured = false;
let current: string | null = null;
let queue: Promise<unknown> = Promise.resolve();
const pkgs: Record<string, PurchasesPackage> = {};
const products: Record<string, PurchasesStoreProduct> = {};

// Kimlik değişimleri sırayla: ilk seferde configure(appUserID), kullanıcı değiştiyse logIn
function identify(userId: string): Promise<boolean> {
  const p = queue.then(async () => {
    if (!configured) {
      if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.DEBUG).catch(() => {});
      Purchases.configure({ apiKey: KEY, appUserID: userId });
      configured = true;
      current = userId;
    } else if (current !== userId) {
      await Purchases.logIn(userId);
      current = userId;
    }
  });
  queue = p.catch(() => {});
  return p.then(() => true, () => false);
}
const ready = async (userId: string) => storeEnabled && !!userId && (await identify(userId));

// Çıkışta mağaza kimliği bırakılır (anonim kullanıcıda logOut hata verir, atlanır)
export async function storeLogOut(): Promise<void> {
  if (!storeEnabled || !configured) return;
  const p = queue.then(async () => {
    current = null;
    if (!(await Purchases.isAnonymous())) await Purchases.logOut();
  });
  queue = p.catch(() => {});
  await p.catch(() => {});
}

// Fiyatlar mağazadan, kullanıcının para biriminde (ürün kimliği → fiyat). Hiçbiri gelmezse null.
export async function storePrices(userId: string, productIds: string[]): Promise<StorePrices | null> {
  if (!(await ready(userId))) return null;
  const out: StorePrices = {};
  const put = (p: PurchasesStoreProduct) => {
    products[baseId(p.identifier)] = p;
    out[baseId(p.identifier)] = { price: p.price, priceString: p.priceString, perMonth: p.pricePerMonthString ?? undefined, currency: p.currencyCode };
  };
  try {
    const off = (await Purchases.getOfferings()).all[OFFERING];
    off?.availablePackages.forEach((x) => {
      if (!productIds.includes(baseId(x.product.identifier))) return;
      pkgs[baseId(x.product.identifier)] = x;
      put(x.product);
    });
  } catch { /* ürünlere doğrudan sor */ }
  const missing = productIds.filter((id) => !out[id]);
  if (missing.length) {
    try { (await Purchases.getProducts(missing, PRODUCT_CATEGORY.SUBSCRIPTION)).forEach(put); } catch { /* yok */ }
  }
  return Object.keys(out).length ? out : null;
}

const hasClinic = (ci: CustomerInfo, productId?: string) =>
  !!ci.entitlements.active[ENTITLEMENT]
  || ci.activeSubscriptions.some((s) => (productId ? baseId(s) === productId : s.startsWith(PREFIX)));

const fail = (e: any): StoreResult => {
  if (e?.userCancelled || e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { ok: false, reason: 'canceled' };
  if (e?.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return { ok: false, reason: 'pending' };
  const name = Object.entries(PURCHASES_ERROR_CODE).find(([, v]) => v === e?.code)?.[0];
  return { ok: false, reason: 'failed', message: e?.message, code: name ? name.toLowerCase().replace(/_error$/, '') : 'unknown' };
};

// Üyelik hangi klinik için: webhook bu niteliği okur (satın almayla birlikte RevenueCat'e gider)
// Yazılamazsa işlem durur: üyelik önceki hesaba yazılmasın
const tagClinic = (clinicId: string) => Purchases.setAttributes({ clinic_id: clinicId });

// opening: mağazanın ödeme penceresi açılmadan hemen önce (ürün bulunamadıysa çağrılmaz)
export async function storePurchase(userId: string, productId: string, clinicId: string, opening?: () => void): Promise<StoreResult> {
  if (!(await ready(userId))) return { ok: false, reason: 'not_connected' };
  if (!pkgs[productId] && !products[productId]) await storePrices(userId, [productId]);
  const pkg = pkgs[productId];
  const product = products[productId];
  if (!pkg && !product) return { ok: false, reason: 'unavailable' };
  try {
    await tagClinic(clinicId);
    opening?.();
    const r = pkg ? await Purchases.purchasePackage(pkg) : await Purchases.purchaseStoreProduct(product);
    return hasClinic(r.customerInfo, productId) ? { ok: true } : { ok: false, reason: 'pending' };
  } catch (e) {
    return fail(e);
  }
}

// Geri yükle: bu Apple hesabındaki ClinicApp aboneliği bu kullanıcıya bağlanır (RevenueCat aktarır, webhook yazar)
export async function storeRestore(userId: string, clinicId: string): Promise<StoreResult> {
  if (!(await ready(userId))) return { ok: false, reason: 'not_connected' };
  try {
    await tagClinic(clinicId);
    return hasClinic(await Purchases.restorePurchases()) ? { ok: true } : { ok: false, reason: 'none' };
  } catch (e) {
    return fail(e);
  }
}

// Aboneliği yönet: uygulama içinde Apple'ın abonelik sayfası; olmazsa App Store bağlantısı
export async function storeManage(userId: string): Promise<void> {
  await storeOpenSubscriptions(userId);
}

// Apple'ın abonelik sayfasını açar (iptal, yeniden başlatma, ödeme yöntemi orada; uygulama iptal edemez). Sırayla:
// uygulama içi sayfa (StoreKit) → RevenueCat'in verdiği yönetim adresi → App Store abonelikler adresi.
// Sayfa kapanınca döner; true: bir şey açıldı (web'de false, store.ts).
export async function storeOpenSubscriptions(userId: string): Promise<boolean> {
  let url: string | null = null;
  if (await ready(userId)) {
    if (!ANDROID) {
      try { await Purchases.showManageSubscriptions(); return true; } catch { /* bağlantıya düş */ }
    }
    try { url = (await Purchases.getCustomerInfo()).managementURL; } catch { /* App Store adresi */ }
  }
  try { await Linking.openURL(url || MANAGE_URL); return true; } catch { return false; }
}

// Aboneliğin mağazadaki durumu: yenileme kapalı mı (iptal edildi), ödeme sorunu var mı. Yalnız App Store aboneliği
// (RevenueCat panelinden verilen hak ya da başka mağaza Apple'ın sayfasından yönetilemez → null).
// fresh: önbellek atılır (Apple'ın sayfasından dönünce ve uygulama ön plana gelince).
export async function storeSubscription(userId: string, fresh = false): Promise<StoreSubscription | null> {
  if (!(await ready(userId))) return null;
  try {
    if (fresh) await Purchases.invalidateCustomerInfoCache().catch(() => {});
    const e = (await Purchases.getCustomerInfo()).entitlements.active[ENTITLEMENT];
    if (!e || !STORES.includes(e.store)) return null;
    return { productId: e.productIdentifier ? baseId(e.productIdentifier) : null, willRenew: e.willRenew, expiresAt: e.expirationDate, billingIssueAt: e.billingIssueDetectedAt };
  } catch {
    return null;
  }
}
