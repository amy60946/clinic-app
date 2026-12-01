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

// Ebeveyn eğitimi bayrağı kapalıyken (`parent_training`, 23 Kasım 2026) eğitim satırı listede yok (packageFeatures)
export const TRAINING_FEATURE = 'Ebeveyn eğitimi: öğrenme modülleri, uygulama görevleri, hızlı yapılacaklar';
// Paket içerikleri (üyelik ekranında sade liste); yalnız ClinicApp'te gerçekten olanlar yazılır.
export const PACKAGES: Record<PackageId, { title: string; who: string; features: string[] }> = {
  solo: {
    title: 'Bireysel',
    who: 'Tek başına çalışan uzman için',
    features: [
      'Sınırsız aile (ücretsiz planda 5 aile)',
      'Evdeki rutin verisi: adımlar, tamamlama, "Yapamam" nedenleri',
      'Hedef davranışlar ve ebeveynin bildirdiği olaylar',
      TRAINING_FEATURE,
      'Aileye rutin önerisi; karar ebeveynde',
      'Yazdırılabilir gözlem raporu (PDF)',
      'Yalnız sana görünen klinik notları (aile görmez)',
      'Yeni kayıt ve davranış kaydında anlık bildirim',
    ],
  },
  clinic: {
    title: 'Klinik',
    who: 'Ekiple çalışan klinikler için · 10 uzmana kadar',
    features: [
      'Bireysel paketteki her şey',
      '10 uzmana kadar ekip; uzmanı kişisel koduyla ekle',
      'Kliniğin bütün danışanları ortak listede',
      'Danışan başına sorumlu uzman ve ona giden bildirimler',
      'Ekip notları: herkes okur, yalnız yazarı değiştirir',
      'Tek üyelik, klinik sahibi yönetir',
    ],
  },
};

export const packageFeatures = (id: PackageId, training: boolean) => PACKAGES[id].features.filter((f) => training || f !== TRAINING_FEATURE);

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

// Ücretli planın görünen adı tek yerden (30112026, Moyo Mercek: 9; Koordinatör önerisi "Pro", kullanıcı onayı bekleniyor).
// Ad değişirse yalnız bu nesne: ekler Türkçe ünlü uyumuyla elle (Premium için: 'Premium', "Premium'u", "Premium'la", "Premium'a").
// Mağaza ürün kimlikleri değişmez; App Store görünen adı, ekonomi.md 9 ve yasal metin Koordinatör'de.
export const PRO = { name: 'Pro', acc: "Pro'yu", ins: "Pro'yla", dat: "Pro'ya" } as const;

// Ücretsiz plan (Moyo Mercek 17, 20; ortak akislar 5.8a): deneme yok; 5 aileye kadar her şey açık, ücretli plan sınırsız aile
export const commonTerms = (gift: number) => [
  `Ücretsiz planda 5 aileye kadar her özellik açık; ${PRO.name} sınırsız aile`,
  gift ? `Aylık ya da yıllık; yıllıkta ${gift} ay ücretsiz` : 'Aylık ya da yıllık',
  'Dilediğin an iptal; dönem sonuna kadar açık kalır',
  'Veriler yalnız ebeveyn izniyle görünür; izin geri alınınca erişim biter',
];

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

export function daysLeft(iso: string | null | undefined): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400e3));
}

export const packageName = (me: ClinicianMe) =>
  me.plan === 'solo' ? 'Bireysel' : me.plan === 'clinic' ? 'Klinik' : me.plan === 'trial' ? 'Deneme' : me.plan === 'free' ? 'Ücretsiz' : 'Kurumsal';
// Ücretsiz plan özeti: "3 / 5 aile" (sunucu alanları yoksa boş)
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
// 6. aile davetinde sunucu `family_limit` (hint premium_required) döner
export const FAMILY_LIMIT_TEXT = `Ücretsiz planda 5 aileye kadar çalışabilirsin. 6. aile için ${PRO.dat} geç.`;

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
