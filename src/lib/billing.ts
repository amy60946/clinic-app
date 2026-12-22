import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { ClinicianMe } from './clinic';

// Üyelik: ortak/supabase/migrations/20261022200000_clinic_billing.sql (paketler, durum) + functions/billing-webhook.
// Plan/süre yalnız sunucuda yazılır: App Store satın alması RevenueCat'ten webhook'la gelir (store.ios.ts),
// uygulama yalnız satın almayı başlatır ve sonra clinician_me'yi yeniden okur. Fiyat iOS'ta mağazadan okunur.

export type PackageId = 'solo' | 'clinic';
export type Period = 'monthly' | 'yearly';
export type BillingPlan = {
  id: string;
  package: PackageId;
  period: Period;
  seat_limit: number;
  price_try: number | null;   // sunucudaki katalog fiyatı (web'de gösterilir); iOS'ta fiyat mağazadan
  apple_product_id: string | null;
  iyzico_plan_ref: string | null;
};

// Paket tablosu okunamazsa gösterilecek katalog (fiyatsız: fiyat sabit yazılmaz, mağazadan ya da sunucudan gelir)
const DEFAULT_PLANS: BillingPlan[] = [
  { id: 'solo_monthly', package: 'solo', period: 'monthly', seat_limit: 1, price_try: null, apple_product_id: 'com.clinicapp.uzman.solo.monthly', iyzico_plan_ref: null },
  { id: 'solo_yearly', package: 'solo', period: 'yearly', seat_limit: 1, price_try: null, apple_product_id: 'com.clinicapp.uzman.solo.yearly', iyzico_plan_ref: null },
  { id: 'clinic_monthly', package: 'clinic', period: 'monthly', seat_limit: 10, price_try: null, apple_product_id: 'com.clinicapp.uzman.clinic.monthly', iyzico_plan_ref: null },
  { id: 'clinic_yearly', package: 'clinic', period: 'yearly', seat_limit: 10, price_try: null, apple_product_id: 'com.clinicapp.uzman.clinic.yearly', iyzico_plan_ref: null },
];

// Paketler: ad ve kime göre. İçerik listesi 1 Aralık 2026'da kalktı; üyelik ekranında yerine karşılaştırma tablosu (compareRows).
export { PRO, BRAND } from './planName.ts';
import { PRO, BRAND } from './planName.ts';

// title: kısa ad (düğme, durum satırı); full: mağazadaki ad (paket kutusu, abonelik özeti)
export const PACKAGES: Record<PackageId, { title: string; full: string; who: string }> = {
  solo: { title: PRO.name, full: `${BRAND} ${PRO.name}`, who: 'Tek başına çalışan uzman için' },
  clinic: { title: 'Klinik', full: `${BRAND} Klinik`, who: 'Ekiple çalışan klinikler için · 10 uzmana kadar' },
};

// Üyelik ekranının karşılaştırma tablosu (30112026, Moyo Mercek: 9.4; kullanıcı kararı 1 Aralık 2026): fark tek satır (Aile),
// öteki satırlar iki planda da açık. "Klinik notları" → "Notlar" (aynı karar). Ebeveyn eğitimi satırı yalnız bayrak açıkken.
export type CompareRow = { label: string; free?: string; pro?: string };
export const compareRows = (training: boolean): CompareRow[] => [
  { label: 'Aile', free: String(FREE_FAMILIES), pro: 'Sınırsız' },
  { label: 'Ev rutinleri' },
  { label: 'Davranış kaydı' },
  { label: 'Seans ve takvim' },
  { label: 'Rapor (PDF)' },
  { label: 'Notlar' },
  ...(training ? [{ label: 'Ebeveyn eğitimi' }] : []),
];

// Yıllıkta kaç ay hediye: fiyatlardan hesaplanır (fiyat değişince metin de değişir; bilinmiyorsa 0)
export function yearlyGift(monthly: number | null | undefined, yearly: number | null | undefined): number {
  if (!monthly || !yearly) return 0;
  return Math.max(0, Math.floor(12 - yearly / monthly + 0.05));
}

// App Store ürün kimliğinden paket (com.clinicapp.uzman.<paket>.<dönem>); paket tablosu elde yokken (ana ekran) kullanılır
export const packageOfProduct = (productId: string | null | undefined): PackageId | null =>
  !productId ? null : productId.includes('.solo.') ? 'solo' : productId.includes('.clinic.') ? 'clinic' : null;
export const periodOfProduct = (productId: string | null | undefined): Period | null =>
  !productId ? null : productId.endsWith('.monthly') ? 'monthly' : productId.endsWith('.yearly') ? 'yearly' : null;

export const tl = (n: number) =>
  `₺${n.toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export async function listPlans(): Promise<BillingPlan[]> {
  const { data, error } = await supabase.from('billing_plans')
    .select('id, package, period, seat_limit, price_try, apple_product_id, iyzico_plan_ref').order('sort');
  if (error || !data?.length) return DEFAULT_PLANS;
  return (data as BillingPlan[]).map((p) => ({ ...p, price_try: p.price_try == null ? null : Number(p.price_try) }));
}

export type Status = 'free' | 'trial' | 'active' | 'expired';
export function billingStatus(me: ClinicianMe): Status {
  if (me.status) return me.status;
  // eski sunucu (üyelik SQL'i uygulanmadan önce)
  if (me.plan === 'free') return 'free';
  if (me.plan === 'trial') return me.active ? 'trial' : 'expired';
  return me.active ? 'active' : 'expired';
}
export const hasAccess = (me: ClinicianMe) => me.access ?? me.active;

// plan 'trial': deneme kalktı (kullanıcı kararı 7 Aralık 2026); sunucu yine dönerse (free_plans SQL'i uygulanmamış sunucu ya da yönetimin
// verdiği süre) sayaçsız "Sınırsız erişim" denir
export const packageName = (me: ClinicianMe) =>
  me.plan === 'solo' ? PRO.name : me.plan === 'clinic' ? 'Klinik' : me.plan === 'trial' ? 'Sınırsız erişim' : me.plan === 'free' ? 'Ücretsiz' : 'Kurumsal';
// Ücretsiz plan özeti: "2 / 3 aile" (sunucu alanları yoksa boş)
export const familyUsage = (me: ClinicianMe) => (me.family_limit ? `${me.family_count ?? 0} / ${me.family_limit} aile` : '');

// Ücretsiz planın durumu ve kilitli aileler (clinic_plan_status; işlev yoksa null: eski sunucu, sınır yok)
export type PlanStatus = { tier: 'free' | 'premium'; family_limit: number | null; family_count: number; can_invite: boolean;
  locked: { link_id: string; child_id: string; child: string; since: string }[] };
export async function loadPlanStatus(): Promise<PlanStatus | null> {
  const { data, error } = await supabase.rpc('clinic_plan_status');
  if (error || !data) return null;
  const d = data as PlanStatus;
  return { ...d, locked: d.locked ?? [] };
}
// Sınırdan sonraki aile davetinde sunucu `family_limit` (hint premium_required) döner
// Ücretsiz planın aile sınırı (kullanıcı kararı 7 Aralık 2026: 5 → 3; ortak ekonomi.md 9, akislar.md 5.8a). Sunucudaki değer
// clinic_plan_status / clinician_me ile gelir; bu sabit yalnız sunucu sayıyı vermediğinde ve tanıtım metinlerinde kullanılır.
export const FREE_FAMILIES = 3;
export const FAMILY_LIMIT_TITLE = `${FREE_FAMILIES} aile sınırı`;
export const FAMILY_LIMIT_TEXT = `Ücretsiz planda ${FREE_FAMILIES} aileye kadar çalışabilirsin. ${FREE_FAMILIES + 1}. aile için ${PRO.dat} geç.`;
export const FAMILY_FULL_TEXT = `Ücretsiz planda ${FREE_FAMILIES} aile doldu. ${FREE_FAMILIES + 1}. aile için ${PRO.name}.`;
export const FAMILY_LOCKED_INFO = `Ücretsiz planda ${FREE_FAMILIES} aileye kadar çalışabilirsin.`;

// Edge Function çağrısı (clinic-billing; bugün kullanılmıyor: iyzico yolu ileride kendi sisteme geçiş için duruyor)
async function call<T>(route: string, body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke(`clinic-billing/${route}`, { body: body as Record<string, unknown> });
  if (error) {
    let msg = error.message;
    if (error instanceof FunctionsHttpError) {
      msg = ((await error.context.json().catch(() => ({}))) as { error?: string }).error ?? msg;
    }
    throw new Error(msg === 'Failed to send a request to the Edge Function' ? 'Ödeme sunucusuna ulaşılamadı. İnternet bağlantını kontrol et.' : msg);
  }
  return data as T;
}

// Web ödemesi (iyzico): bugün kullanılmıyor — web'de satış yok (kullanıcı kararı 22 Ekim 2026)
export type Buyer = { name: string; surname: string; identityNumber: string; gsmNumber: string; city: string; address: string };
export const startWebCheckout = (planId: string, buyer: Buyer) =>
  call<{ token: string; checkoutFormContent: string }>('iyzico-start', { plan_id: planId, buyer });
export const cancelWeb = () => call<{ ok: boolean }>('iyzico-cancel', {});

// Kurum paketi (ortak sozlesme/kurumsal.md §3; sunucu proposed/20261222120000_kurum_mercek_uyelik.sql `clinic_org_plan()`):
// kurum_10 / 25 / 50 / 100, yıllık, sözleşmeyle (billing_source 'manual'); App Store'dan satılmaz, uygulama yalnız gösterir.
// İşlev sunucuda yoksa ya da klinik kuruma bağlı değilse null. Koltuk sayısı her zaman sunucunun seat_limit'i (10'dan fazla olabilir).
export type OrgPlan = {
  plan_id: string;
  seat_limit: number;
  org: string;
  kind: 'okul' | 'isveren' | 'merkez' | 'diger' | string;
  stage: string;
  starts_on: string | null;
  ends_on: string | null;
  ended?: boolean;          // aşama 'bitti' ya da sözleşme bitiş günü geçti (geçiş dönemi)
  active?: boolean;         // kurumun abonelik satırı etkin
  access_until: string | null;
};
export async function loadOrgPlan(): Promise<OrgPlan | null> {
  try {
    const { data, error } = await supabase.rpc('clinic_org_plan');
    if (error || !data || typeof data !== 'object') return null;
    const o = data as OrgPlan;
    return o.plan_id ? { ...o, seat_limit: Number(o.seat_limit) } : null;
  } catch {
    return null;
  }
}
// Mağaza düğmeleri gizlenir: üyelik etkin ve ya kurum aboneliği etkin ya da kaynak 'manual' (kurum ya da yönetimin verdiği
// abonelik; manual tek başına kurum demek değildir, kurum adı ve anlaşma metni yalnız clinic_org_plan sonucundan yazılır)
export const storeBlocked = (me: ClinicianMe, org?: OrgPlan | null) =>
  billingStatus(me) === 'active' && (me.billing_source === 'manual' || !!org?.active);
export const orgPlanName = (org: OrgPlan | null | undefined, me: ClinicianMe) =>
  `Kurum paketi · ${org?.seat_limit ?? me.seat_limit ?? 10} uzman`;
