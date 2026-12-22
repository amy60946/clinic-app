import { subscriptionStore, subscriptionUrls } from '../lib/platformRules';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, StyleSheet, Linking, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass, pageBg } from '../theme';
import { Segmented } from '../components/ui';
import { clinicianMe, type ClinicianMe } from '../lib/clinic';
import {
  BillingPlan, PackageId, Period, PACKAGES, compareRows, yearlyGift, listPlans, tl, billingStatus, hasAccess, familyUsage, PRO, BRAND, packageName, packageOfProduct, periodOfProduct, FREE_FAMILIES,
  OrgPlan, loadOrgPlan, storeBlocked, orgPlanName } from '../lib/billing';
import * as store from '../lib/store';
import type { StorePrices, StoreResult } from '../lib/storeTypes';
import { track } from '../lib/track';
import { useLegalOn, openLegal } from '../lib/legal';
import { useClientConfig, PARENT_TRAINING_FLAG } from '../lib/clientConfig';
import { CANCEL_FLOW_FLAG } from '../lib/cancelFlow';
import { useStoreSubscription, openAppleSubscriptions } from '../lib/storeState';
import ManageSheet from './membership/ManageSheet';
import { CancelledCard, BillingBanner } from './membership/StoreNotices';
import { errorText } from '../lib/errors';

const APPLE_EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL;
const dateText = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const SOURCE: Record<string, string> = { app_store: 'App Store', play_store: 'Google Play', revenuecat: 'Üyelik', manual: 'klinik anlaşması' };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Web'de satış yok (kullanıcı kararı 22 Ekim 2026): fiyatların üstündeki bilgi
const WEB_BUY_NOTE = 'Satın alma iPhone ya da iPad\'deki Moyo Mercek uygulamasından yapılır. Üyelik hesabına bağlıdır; web\'de de geçerli olur.';

// Satın almadan sonra üyeliği sunucu yazar (RevenueCat → billing-webhook, birkaç saniye): açılana dek kısa aralıkla bakılır
async function waitForServer(planOk: (me: ClinicianMe) => boolean): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    await wait(i ? 2500 : 1500);
    const me = await clinicianMe().catch(() => null);
    if (me && billingStatus(me) === 'active' && planOk(me)) return true;
  }
  return false;
}

// Üyelik ekranı (CANLIYA_ALMA 2.4). blocking: deneme/üyelik bitti, panel yerine bu ekran gösterilir (kapatılamaz).
// Satın alma yalnız klinik sahibinde ve iOS'ta (App Store, RevenueCat); web'de satış yok. Ekip üyesine fiyat gösterilmez.
export default function MembershipScreen({ me, blocking, onClose, onChanged, onHelp, footer, reason }: {
  me: ClinicianMe;
  reason?: string | null;         // açılış nedeni (ör. 6. aile daveti; Moyo Mercek 17)
  blocking?: boolean;
  onClose?: () => void;
  onChanged: () => void;
  onHelp?: () => void;            // "Nasıl kullanılır?" (iptal öncesi akıştaki ipuçları düğmesi; ödeme duvarında yok)
  footer?: React.ReactNode;
}) {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [prices, setPrices] = useState<StorePrices | null | undefined>(undefined);   // undefined = yükleniyor
  const [reload, setReload] = useState(0);
  const [period, setPeriod] = useState<Period>(me.billing_period ?? 'yearly');
  const [busy, setBusy] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);   // ödeme alındı, sunucunun üyeliği açması bekleniyor
  const legalOn = useLegalOn();
  const status = billingStatus(me);
  const owner = me.role === 'owner';
  const ios = store.storeKind === 'app_store';
  // Android: Google Play satın alması (store.android.ts, RevenueCat) açılana kadar satış yok. Play kuralı gereği başka
  // ödeme yoluna yönlendiren metin ("iPhone'dan al") gösterilmez; düğmenin yerinde "Yakında" (docs/android/README.md).
  const android = Platform.OS === 'android';
  // Kurum paketi (ortak sozlesme/kurumsal.md §3): sözleşmeyle gelir, App Store'dan satılmaz; satın alma, geri yükleme ve
  // abonelik yönetimi gösterilmez, paket adı + koltuk + bitiş tarihi gösterilir. org null = kurum bağı yok ya da işlev yok.
  // Sonuç klinik kimliğiyle saklanır: çalışma alanı değişince eski kurumun bilgisi görünmez, yeni sonuç gelene kadar mağaza kapalı
  const [orgRes, setOrgRes] = useState<{ clinic: string; plan: OrgPlan | null } | null>(null);
  useEffect(() => {
    let on = true;
    const clinic = me.clinic_id;
    loadOrgPlan().then((plan) => { if (on) setOrgRes({ clinic, plan }); });
    return () => { on = false; };
  }, [me.clinic_id, me.plan, me.period_end, me.billing_source, me.seat_limit]);   // üyelik yenilenince de yeniden okunur
  const orgLoaded = orgRes?.clinic === me.clinic_id;
  const org = orgLoaded ? orgRes!.plan : null;
  const contract = storeBlocked(me, org);
  const shownOrg = org?.active ? org : null;   // kurumun aboneliği bitmişse eski kurumun adı ve tarihleri gösterilmez
  const shop = ios && owner && store.storeEnabled && orgLoaded && !contract;
  // İptal öncesi akış (uzaktan ayar `cancel_flow`, yoksa kapalı): "Aboneliği yönet" önce kendi penceremizi açar
  // (membership/ManageSheet). Mağazadaki durum (yenileme kapatıldı / ödeme alınamadı) yalnız sahipte ve bayrak açıkken okunur.
  const cancelFlow = useClientConfig().flag(CANCEL_FLOW_FLAG);
  const { sub, refresh: refreshSub } = useStoreSubscription(owner && orgLoaded && !contract ? me.id : null, cancelFlow);
  const [manageOpen, setManageOpen] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const packagesY = useRef(0);
  const trainingOn = useClientConfig().flag(PARENT_TRAINING_FLAG);
  // Klinik paketi (9.3 / 9.4): tablonun altındaki "Ekibin mi var?" satırına dokununca fiyat kutularının altında açılır;
  // kliniği zaten Klinik paketindeyse ya da ekibi varsa baştan açık
  const [clinicOpen, setClinicOpen] = useState(me.plan === 'clinic' || (me.member_count ?? 1) > 1);
  const clinicY = useRef(0);
  const goClinic = useRef(false);

  useEffect(() => { track('screen.membership', { status }); }, [status]);
  useEffect(() => {
    let on = true;
    setPrices(undefined);
    listPlans().then(async (ps) => {
      if (!on) return;
      setPlans(ps);
      if (!shop) return setPrices(null);
      const ids = ps.map((p) => p.apple_product_id).filter(Boolean) as string[];
      const pr = await store.storePrices(me.id, ids).catch(() => null);
      if (on) setPrices(pr);
    });
    return () => { on = false; };
  }, [shop, me.id, reload]);

  // Fiyat: iOS'ta yalnız mağazadan (sabit fiyat yazılmaz), web'de sunucudaki paket tablosundan
  const storePrice = (p: BillingPlan) => (p.apple_product_id ? prices?.[p.apple_product_id] : undefined);
  const priceOf = (p: BillingPlan) => (ios ? storePrice(p)?.priceString ?? null : p.price_try != null ? tl(p.price_try) : null);
  const amount = (p: BillingPlan | undefined) => (!p ? null : ios ? storePrice(p)?.price ?? null : p.price_try);
  // Yıllıkta ayda düşen: kuruşsuz ("ayda yaklaşık ₺1.000"), web'de ve iOS'ta aynı biçim; mağaza TL dışında fiyat verirse onun metni
  const perMonth = (p: BillingPlan) => {
    if (p.period !== 'yearly') return null;
    const sp = ios ? storePrice(p) : undefined;
    if (sp && sp.currency !== 'TRY') return sp.perMonth ?? null;
    const n = ios ? sp?.price : p.price_try;
    return n != null ? tl(Math.round(n / 12)) : null;
  };
  const giftOf = (pkg: string) => yearlyGift(amount(plans.find((p) => p.package === pkg && p.period === 'monthly')),
    amount(plans.find((p) => p.package === pkg && p.period === 'yearly')));
  const pkgs = [...new Set(plans.map((p) => p.package))];
  const gift = pkgs.length ? Math.min(...pkgs.map(giftOf)) : 0;   // iki pakette de doğru olan en küçük değer
  const current = (p: BillingPlan) => status === 'active' && me.plan === p.package && me.billing_period === p.period;

  // Satın alma ya da geri yüklemenin sonucu
  const after = async (r: StoreResult, planOk: (m: ClinicianMe) => boolean, okTitle: string, okText: string, lateTitle = 'Ödeme alındı') => {
    if (r.ok) {
      setSyncing(true);
      const done = await waitForServer(planOk);
      setSyncing(false);
      onChanged();
      return done ? Alert.alert(okTitle, okText)
        : Alert.alert(lateTitle, 'Üyeliğin birkaç dakika içinde açılır. Açılmazsa bu ekranda "Satın alımları geri yükle"ye dokun.');
    }
    if (r.reason === 'canceled') return;
    if (r.reason === 'pending') return Alert.alert('Ödeme onay bekliyor', 'Apple ödemeyi onaylayınca üyeliğin kendiliğinden açılır.');
    if (r.reason === 'none') return Alert.alert('Bu Apple hesabında Moyo Mercek üyeliği bulunamadı.');
    if (r.reason === 'unavailable') return Alert.alert('Bu paket şu an App Store\'da satın alınamıyor.', 'Biraz sonra yeniden dene.');
    if (r.reason === 'not_connected') return Alert.alert('App Store bağlantısı bu sürümde kapalı.');
    Alert.alert('İşlem tamamlanamadı', errorText(r.message, 'Biraz sonra yeniden dene.'));   // mağaza metni İngilizce olabilir
  };

  const choose = async (p: BillingPlan) => {
    if (!shop || !p.apple_product_id) return;
    if (p.package === 'solo' && (me.member_count ?? 1) > 1) {
      const ok = await new Promise<boolean>((res) => Alert.alert('Ekibin var',
        `Klinikte ${me.member_count} uzman var. ${PRO.name} pakette yalnız sen panele erişirsin; ekip üyelerinin erişimi kapanır.`,
        [{ text: 'Vazgeç', style: 'cancel', onPress: () => res(false) }, { text: 'Yine de seç', onPress: () => res(true) }]));
      if (!ok) return;
    }
    track('membership.choose', { plan: p.id });
    setBusy(p.id);
    try {
      const r = await store.storePurchase(me.id, p.apple_product_id, me.clinic_id);
      if (r.ok) track('membership.purchased', { plan: p.id, source: 'revenuecat' });
      await after(r, (m) => m.plan === p.package, 'Üyeliğin başladı', `${PACKAGES[p.package].title} paketi etkin.`);
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    setBusy('restore');
    try {
      const r = await store.storeRestore(me.id, me.clinic_id);
      track('membership.restore', { found: r.ok });
      await after(r, () => true, 'Satın alımlar geri yüklendi', 'Üyeliğin bu hesapta etkin.', 'Satın alımların bulundu');
    } finally {
      setBusy(null);
    }
  };

  // Bugünkü plan: mağazadaki ürün kimliğinden, yoksa sunucudaki üyelikten (yalnız Bireysel / Klinik yönetilir)
  const subPlan = sub?.productId ? plans.find((p) => p.apple_product_id === sub.productId) : undefined;
  const mine = status === 'active';
  const myPkg: PackageId | null = subPlan?.package ?? packageOfProduct(sub?.productId)
    ?? (mine && (me.plan === 'solo' || me.plan === 'clinic') ? me.plan : null);
  const myPeriod: Period | null = subPlan?.period ?? periodOfProduct(sub?.productId) ?? (!sub && mine ? me.billing_period ?? null : null);
  const myPlan = subPlan ?? plans.find((p) => p.package === myPkg && p.period === myPeriod);
  const source = sub ? subscriptionStore(store.storeKind, store.storeKind) : subscriptionStore(me.billing_source, store.storeKind);
  const storeMember = mine && (!!source || me.billing_source === 'revenuecat');
  // Pencere yalnız yönetilecek bir App Store aboneliği varken açılır; yoksa (deneme, anlaşmalı klinik) eski davranış
  const sheetReady = cancelFlow && owner && !contract && !!myPkg && (!!sub || storeMember);

  // Apple'ın abonelik sayfası (iptal, sürdürme, ödeme yöntemi); kapanınca mağaza durumu ve üyelik yeniden okunur
  const openApple = async () => {
    if (source && source !== store.storeKind && android) await Linking.openURL(subscriptionUrls[source]).catch(() => {});
    else await openAppleSubscriptions(me.id);
    await refreshSub(true);
    onChanged();
  };
  const manage = () => {
    track('membership.manage');
    if (sheetReady) return setManageOpen(true);
    store.storeManage(me.id).catch(() => {});
  };
  const showPackages = (to?: Period) => {
    if (to) setPeriod(to);
    scrollRef.current?.scrollTo({ y: Math.max(0, packagesY.current - 12), animated: true });
  };

  const planOf = (pkg: PackageId) => plans.find((p) => p.package === pkg && p.period === period);
  const proPlan = planOf('solo');
  const clinicPlan = planOf('clinic');
  const scrollTo = (y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  const openClinic = () => {
    track('membership.team_row', { open: clinicOpen });
    if (clinicOpen) return scrollTo(clinicY.current);
    goClinic.current = true;   // kutu yerleşince (onLayout) oraya kaydırılır
    setClinicOpen(true);
  };
  // Satın alma düğmesinin adı: bugünkü paketin öteki dönemi → "Yıllığa geç" / "Aylığa geç"
  const ctaOf = (p: BillingPlan) => (status === 'active' && me.plan === p.package
    ? (p.period === 'yearly' ? 'Yıllığa geç' : 'Aylığa geç')
    : p.package === 'solo' ? `${PRO.dat} geç` : "Klinik'e geç");
  const paid = (p: BillingPlan, lead: string, icon: keyof typeof Ionicons.glyphMap) => (
    <PaidCard plan={p} title={PACKAGES[p.package].full} short={PACKAGES[p.package].title} lead={lead} icon={icon} price={priceOf(p)} perMonth={perMonth(p)}
      current={current(p)} loading={shop && prices === undefined} canBuy={shop && !!storePrice(p)} cta={ctaOf(p)} web={!ios}
      busy={busy === p.id} disabled={!!busy && busy !== p.id} onChoose={() => choose(p)} />
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.brand}>Moyo Mercek</Text>
              <Text style={styles.title}>Üyelik</Text>
            </View>
            {!blocking && onClose && (
              <Pressable onPress={onClose} accessibilityLabel="Kapat" hitSlop={8} style={styles.iconBtn}>
                <Ionicons name="close" size={20} color={colors.ink} />
              </Pressable>
            )}
          </View>

          {cancelFlow && owner && !contract && !!sub?.billingIssueAt && (
            <BillingBanner solo={myPkg === 'solo'} onFix={() => { track('membership.billing_fix'); openApple(); }} />
          )}
          {cancelFlow && owner && !contract && !!sub && !sub.billingIssueAt && !sub.willRenew && !!sub.expiresAt && (
            <CancelledCard until={sub.expiresAt} onResume={() => { track('membership.resume'); openApple(); }} />
          )}
          {!!reason && (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.amberBg, borderRadius: 12, padding: 12, marginBottom: 10 }}>
              <Ionicons name="people-outline" size={18} color={colors.amber} />
              <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: colors.text }}>{reason}</Text>
            </View>
          )}
          {/* Ücretsiz planda durum, Ücretsiz kutusunun içinde (aile sayısı ve çubuk); öteki durumlar (yenileme tarihi, bitti) üstte kart */}
          {(!owner || status !== 'free') && (
            <StatusCard me={me} status={status} owner={owner} org={shownOrg} contract={contract}
              store={cancelFlow && owner && sub ? { billing: !!sub.billingIssueAt, willRenew: sub.willRenew, until: sub.expiresAt } : null} />
          )}

          {contract ? (
            <ContractCard me={me} org={shownOrg} owner={owner} />
          ) : owner && !orgLoaded ? (
            <ActivityIndicator style={{ marginTop: 24 }} color={colors.ink} />
          ) : !owner ? (
            <Text style={[styles.body, { marginTop: 12 }]}>
              Üyeliği klinik sahibi{me.owner_name ? ` (${me.owner_name})` : ''} yönetir.
            </Text>
          ) : (
            <>
              {/* 30112026, Moyo Mercek: 9.4 (kullanıcı kararı 1 Aralık 2026): fark tablosu üstte, ekip satırı altında, dönem seçimi
                  ve fiyat kutuları en altta; "0 TL" yok; Pro'ya geç kutunun parçası */}
              <CompareTable rows={compareRows(trainingOn)} />
              <TeamRow open={clinicOpen} onPress={openClinic} />

              <View style={{ marginTop: 28 }} onLayout={(e) => { packagesY.current = e.nativeEvent.layout.y; }}>
                {/* web'de satış yok: nereden alınacağı fiyatların hemen üstünde (kullanıcı isteği 24 Kasım 2026) */}
                {!ios && !android && (
                  <View style={styles.buyNote}>
                    <Ionicons name="phone-portrait-outline" size={20} color={colors.ink} />
                    <Text style={styles.buyNoteText}>{WEB_BUY_NOTE}</Text>
                  </View>
                )}
                <Segmented options={[{ id: 'monthly', label: 'Aylık' }, { id: 'yearly', label: gift ? `Yıllık · ${gift} ay ücretsiz` : 'Yıllık' }]}
                  value={period} onChange={setPeriod} />
              </View>

              {shop && prices === null && (
                <View style={styles.notice}>
                  <Text style={[styles.body, { flex: 1 }]}>Paketler App Store'dan yüklenemedi. İnternet bağlantını kontrol edip yeniden dene.</Text>
                  <Pressable onPress={() => setReload((n) => n + 1)} hitSlop={8}><Text style={styles.link}>Yeniden dene</Text></Pressable>
                </View>
              )}
              {ios && !store.storeEnabled && (
                <Text style={[styles.small, { marginTop: 12 }]}>Bu sürümde App Store bağlantısı kapalı; üyelik bir sonraki sürümle alınabilir.</Text>
              )}

              <View style={styles.twin}>
                <FreeCard me={me} current={status === 'free'} />
                {!!proPlan && paid(proPlan, 'Sınırsız aile', 'people')}
              </View>
              {clinicOpen && !!clinicPlan && (
                <View style={{ marginTop: 12 }} onLayout={(e) => {
                  clinicY.current = e.nativeEvent.layout.y;
                  if (goClinic.current) { goClinic.current = false; scrollTo(clinicY.current); }
                }}>
                  {paid(clinicPlan, '10 uzman · sınırsız aile', 'business')}
                </View>
              )}

              {mine && source === 'app_store' && !ios && (
                <Text style={[styles.small, { marginTop: 12 }]}>Üyeliğin App Store üzerinden alındı; iPhone/iPad'de Ayarlar › Apple Hesabı › Abonelikler'den yönetilir.</Text>
              )}

              {mine && source === 'play_store' && (
                <Text style={[styles.small, { marginTop: 12 }]}>Üyeliğini Google Play › Ödemeler ve abonelikler › Abonelikler bölümünden yönetebilirsin.</Text>
              )}
              {storeMember && !source && (
                <Text style={[styles.small, { marginTop: 12 }]}>Üyeliğini satın aldığın mağazanın abonelikler bölümünden yönetebilirsin.</Text>
              )}
              {(shop || sheetReady) && (
                <View style={styles.links}>
                  {shop && (
                    <Pressable onPress={restore} disabled={!!busy} hitSlop={8}>
                      <Text style={styles.link}>{syncing ? 'Üyelik açılıyor…' : busy === 'restore' ? 'Geri yükleniyor…' : 'Satın alımları geri yükle'}</Text>
                    </Pressable>
                  )}
                  {status !== 'free' && <Pressable onPress={manage} hitSlop={8} accessibilityRole="button"><Text style={styles.link}>Aboneliği yönet</Text></Pressable>}
                </View>
              )}

              {ios && (
                // Apple'ın istediği en kısa hâl (30112026, Moyo Mercek: 9.1; App Store İnceleme Kuralları 3.1.2): ad, dönem ve fiyat paket
                // kutusunda; burada tek satır, altında Kullanım Koşulları (EULA) · Uzman Hizmet Sözleşmesi · Gizlilik bağlantıları.
                <>
                  <Text style={styles.legal}>Kendiliğinden yenilenir; Apple hesabından istediğin zaman iptal edebilirsin.</Text>
                  {/* hukuk/50 §6.2 son cümle (Koordinatör iletisi 14 Aralık 2026); sayı sunucudan (family_limit), yoksa FREE_FAMILIES */}
                  <Text style={[styles.legal, { marginTop: 6 }]}>
                    Üyelik bitince ücretsiz plana dönersin: ilk bağlanan {me.family_limit ?? FREE_FAMILIES} aile açık kalır, öteki aileler kilitlenir; verilerin silinmez.
                  </Text>
                </>
              )}
            </>
          )}
          <View style={styles.links}>
            {ios && owner && <Pressable onPress={() => Linking.openURL(APPLE_EULA)} hitSlop={8}><Text style={styles.smallLink}>Kullanım Koşulları (EULA)</Text></Pressable>}
            {(legalOn || ios) && <Pressable onPress={() => openLegal('sozlesme-uzman')} hitSlop={8}><Text style={styles.smallLink}>Uzman Hizmet Sözleşmesi</Text></Pressable>}
            {(legalOn || ios) ? <Pressable onPress={() => openLegal('gizlilik')} hitSlop={8}><Text style={styles.smallLink}>Gizlilik Politikası</Text></Pressable>
              : !!PRIVACY_URL && <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}><Text style={styles.smallLink}>Gizlilik Politikası</Text></Pressable>}
          </View>
          {footer}
        </View>
      </ScrollView>
      {sheetReady && !!myPkg && (
        <ManageSheet
          visible={manageOpen} source={source} web={!ios} onClose={() => setManageOpen(false)}
          summary={{
            name: PACKAGES[myPkg].full, period: myPeriod, seats: myPlan?.seat_limit ?? null, price: myPlan ? priceOf(myPlan) : null,
            until: sub ? sub.expiresAt : me.period_end ?? null,
            willRenew: sub ? sub.willRenew : me.period_end && typeof me.auto_renew === 'boolean' ? me.auto_renew : null,
          }}
          plan={{ pkg: myPkg, period: myPeriod, members: me.member_count ?? 1, gift: giftOf(myPkg), help: !!onHelp }}
          onPackages={showPackages}
          onRestore={shop || store.storePreview ? restore : undefined}
          onHelp={onHelp}
          onExit={openApple}
          onResume={source ? () => { track('membership.resume'); openApple(); } : undefined}
        />
      )}
    </SafeAreaView>
  );
}

// store: App Store'daki güncel durum (bayrak `cancel_flow`, yalnız sahip). Sunucu kaydı gecikebilir; kart üstteki
// iptal / ödeme bildirimiyle çelişmesin diye yenileme satırı mağazadaki duruma göre yazılır.
function StatusCard({ me, status, owner, org, contract, store: st }: {
  me: ClinicianMe; status: 'free' | 'trial' | 'active' | 'expired'; owner: boolean; org?: OrgPlan | null; contract?: boolean;
  store?: { billing: boolean; willRenew: boolean; until: string | null } | null;
}) {
  let icon: keyof typeof Ionicons.glyphMap = 'time-outline';
  let title = '';
  let text = '';
  if (status === 'free') {
    // Ücretsiz plan (Moyo Mercek 17; ortak akislar 5.8a, metin önerisi 7)
    icon = 'ribbon-outline';
    title = `Ücretsiz plan · ${FREE_FAMILIES} aileye kadar`;
    const locked = me.locked_count ?? 0;
    text = `${familyUsage(me) || `${FREE_FAMILIES} aileye kadar`} bağlı; bütün özellikler açık. ${PRO.name} · sınırsız aile.${locked ? ` ${locked} aile kilitli; ${PRO.ins} açılır.` : ''}`;
  } else if (status === 'trial') {
    // Deneme kalktı (kullanıcı kararı 7 Aralık 2026). Sunucu yine 'trial' dönerse (free_plans SQL'i uygulanmamış sunucu ya da
    // yönetimin verdiği süre) sayaçsız, sade bir bilgi: gün sayısı, aciliyet yok
    icon = 'lock-open-outline';
    title = 'Sınırsız erişim açık';
    text = `${me.trial_ends_at ? `${dateText(me.trial_ends_at)} tarihine kadar bütün aileler açık.` : 'Bütün aileler açık.'} Sonra ücretsiz planla devam edersin: ${FREE_FAMILIES} aile, bütün özellikler.${owner ? '' : ' Paketi klinik sahibi seçer.'}`;
  } else if (status === 'active' && !hasAccess(me)) {
    icon = 'lock-closed-outline';
    title = 'Ekip erişimi kapalı';
    text = `Klinik ${PRO.name} pakete geçti; bu pakette yalnız klinik sahibi panele erişir. Klinik sahibi Klinik paketini seçince erişimin geri gelir.`;
  } else if (status === 'active' && contract) {
    // Sözleşmeli üyelik: yenileme yok. Kurum bilgisi varsa paket adı + anlaşma bitişi; geçiş döneminde (ended) erişim bitişi.
    // Kurum bilgisi yoksa (işlev yok ya da yönetimin verdiği abonelik) paket adı ve erişim bitişi olduğu gibi.
    icon = org ? 'business-outline' : 'checkmark-circle-outline';
    title = org ? orgPlanName(org, me) : `${packageName(me)} · ${me.seat_limit} uzman`;
    const until = org?.access_until ?? me.period_end;
    text = org?.ended
      ? `Kurum anlaşması sona erdi.${until ? ` Erişim ${dateText(until)} tarihine kadar açık.` : ''}`
      : org?.ends_on ? `Anlaşma ${dateText(org.ends_on)} tarihine kadar geçerli.`
      : until ? `${dateText(until)} tarihine kadar açık.` : 'Etkin';
  } else if (status === 'active') {
    icon = 'checkmark-circle-outline';
    title = `${packageName(me)}${me.billing_period ? ` · ${me.billing_period === 'yearly' ? 'Yıllık' : 'Aylık'}` : ''}`;
    const until = st?.until ?? me.period_end;
    const renews = st ? st.willRenew : me.auto_renew;
    text = st?.billing ? 'Ödeme bekleniyor'
      : until ? (renews ? `${dateText(until)} tarihinde yenilenir` : `${dateText(until)} tarihine kadar açık; yenilenmeyecek`)
      : 'Etkin';
    // kaynak adı satır sonunda bölünmez ("App / Store"), satır "·" ile başlamaz
    if (me.billing_source) text += `\u00a0· ${(SOURCE[subscriptionStore(st ? store.storeKind : me.billing_source, store.storeKind) ?? me.billing_source] ?? me.billing_source).replace(/ /g, '\u00a0')}`;
  } else {
    icon = 'lock-closed-outline';
    title = 'Üyeliğin sona erdi';
    text = 'Danışanların, notların ve davranış hedeflerin silinmedi. Bir paket seçince kaldığın yerden devam edersin; o zamana kadar çocuk verileri görünmez.';
  }
  return (
    <View style={[styles.status, status === 'expired' && { backgroundColor: colors.dangerBg }]}>
      <Ionicons name={icon} size={22} color={status === 'expired' ? colors.danger : colors.ink} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.statusTitle}>{title}</Text>
        <Text style={styles.body}>{text}</Text>
      </View>
    </View>
  );
}

// Fark tablosu: fark tek satır (Aile), öteki satırlar iki planda da açık; Pro sütunu açık lacivert zeminde
// Kurum paketinin ayrıntısı: kurum adı, koltuk kullanımı, tarihler; satın alma yok. Fiyat, kota ve iletişim bilgisi
// sunucudan gelmez (clinic_org_plan yalnız bunları döndürür).
function ContractCard({ me, org, owner }: { me: ClinicianMe; org: OrgPlan | null; owner: boolean }) {
  const seats = org?.seat_limit ?? me.seat_limit;
  const used = me.member_count ?? null;
  const rows: [string, string][] = [];
  if (org?.org) rows.push(['Kurum', org.org]);
  if (!org) rows.push(['Paket', packageName(me)]);
  rows.push(['Uzman', used != null ? `${used} / ${seats}` : `${seats} uzmana kadar`]);
  rows.push(['Aile', 'Sınırsız']);
  if (org?.starts_on) rows.push(['Başlangıç', dateText(org.starts_on)]);
  if (org?.ends_on) rows.push([org.ended ? 'Anlaşma bitti' : 'Anlaşma bitişi', dateText(org.ends_on)]);
  const until = org?.access_until ?? me.period_end;
  if (until) rows.push(['Erişim', `${dateText(until)} tarihine kadar`]);
  const note = org
    ? (owner
      ? 'Bu paket kurum anlaşmasıyla gelir; App Store\'dan satın alınmaz ve kendiliğinden yenilenmez. Uzatmak ya da uzman sayısını değiştirmek için kurumunla görüş.'
      : `Paket kurum anlaşmasıyla gelir${me.owner_name ? `; klinik sahibi ${me.owner_name}` : ''}.`)
    : 'Bu üyelik bir anlaşmayla verildi; App Store\'dan yönetilmez ve kendiliğinden yenilenmez.';
  return (
    <View style={styles.contract}>
      {rows.map(([k, v]) => (
        <View key={k} style={styles.contractRow}>
          <Text style={styles.contractKey}>{k}</Text>
          <Text style={styles.contractVal}>{v}</Text>
        </View>
      ))}
      <Text style={[styles.small, { marginTop: 10 }]}>{note}</Text>
    </View>
  );
}

function CompareTable({ rows }: { rows: { label: string; free?: string; pro?: string }[] }) {
  const cell = (v: string | undefined, pro: boolean) => (v
    ? <Text style={[styles.cellText, pro && styles.cellPro]}>{v}</Text>
    : <Ionicons name="checkmark" size={18} color={colors.ok} accessibilityLabel="Var" />);
  return (
    <View style={styles.table} accessibilityRole="summary" accessibilityLabel="Ücretsiz ve Pro planların karşılaştırması">
      <View style={[styles.tr, styles.trHead]}>
        <Text style={[styles.th, { flex: 1, textAlign: 'left' }]}>Neler var</Text>
        <View style={styles.col}><Text style={styles.th}>Ücretsiz</Text></View>
        <View style={[styles.col, styles.colPro, styles.colProTop]}><Text style={[styles.th, { color: colors.ink }]}>{PRO.name}</Text></View>
      </View>
      {rows.map((r, i) => (
        <View key={r.label} style={[styles.tr, i === rows.length - 1 && { borderBottomWidth: 0 }]}>
          <Text style={[styles.td, r.free && { fontWeight: '700' }]}>{r.label}</Text>
          <View style={styles.col}>{cell(r.free, false)}</View>
          <View style={[styles.col, styles.colPro, i === rows.length - 1 && styles.colProBottom]}>{cell(r.pro, true)}</View>
        </View>
      ))}
    </View>
  );
}

// "Ekibin mi var?" (9.3): Klinik paketi tablonun altında tek satır; dokununca fiyatı fiyat kutularının altında açılır
const TeamRow = ({ open, onPress }: { open: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Ekibin mi var? Klinik paketi: 10 uzmana kadar"
    style={({ pressed }) => [styles.team, pressed && { opacity: 0.85 }]}>
    <View style={styles.teamIcon}><Ionicons name="people-outline" size={18} color={colors.ink} /></View>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={styles.teamTitle}>Ekibin mi var?</Text>
      <Text style={styles.teamSub}>{open ? 'Klinik: 10 uzmana kadar · fiyatı aşağıda' : 'Klinik: 10 uzmana kadar'}</Text>
    </View>
    <Ionicons name={open ? 'arrow-down' : 'chevron-forward'} size={18} color={open ? colors.ink : colors.faint} />
  </Pressable>
);

// Ücretsiz: fiyat yerine planın değeri ("0 TL" kalktı, kullanıcı kararı 1 Aralık 2026); bugünkü plansa aile sayısı ve çubuk
function FreeCard({ me, current }: { me: ClinicianMe; current: boolean }) {
  const limit = me.family_limit ?? FREE_FAMILIES;
  const count = me.family_count ?? 0;
  const locked = me.locked_count ?? 0;
  return (
    <View style={[styles.box, current && styles.boxFree]}>
      <View style={styles.boxBody}>
        <View accessible accessibilityLabel="Ücretsiz plan">
          <Text style={styles.boxBrand}>{BRAND}</Text>
          <Text style={styles.boxName}>Ücretsiz</Text>
        </View>
        <View style={[styles.lead, styles.leadFree]}>
          <Ionicons name="people" size={16} color={colors.ok} />
          <Text style={[styles.leadText, { color: colors.ok }]} numberOfLines={1}>{`${limit} aile`}</Text>
        </View>
        <Text style={styles.freeBig}>Her özellik açık</Text>
        {current && !!me.family_limit && (
          <View style={{ gap: 6, marginTop: 10 }}>
            <Text style={styles.small}>{count} / {limit} aile</Text>
            <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.min(100, Math.round((count / limit) * 100))}%` }]} /></View>
            {locked > 0 && <Text style={styles.small}>{locked} aile kilitli; {PRO.ins} açılır.</Text>}
          </View>
        )}
      </View>
      {current && <View style={styles.footNow}><Ionicons name="checkmark" size={16} color={colors.ok} /><Text style={styles.footNowText}>Şu anki planın</Text></View>}
    </View>
  );
}

// Ücretli paket (Pro ya da Klinik): satın alma düğmesi kutunun alt kenarına ve yanlarına yapışık, kutunun parçası
function PaidCard({ plan, title, short, lead, icon, price, perMonth, current, loading, canBuy, cta, busy, disabled, onChoose, web }: {
  plan: BillingPlan; title: string; short: string; lead: string; icon: keyof typeof Ionicons.glyphMap; price: string | null; perMonth: string | null;
  current: boolean; loading: boolean; canBuy: boolean; cta: string; busy: boolean; disabled: boolean; onChoose: () => void; web?: boolean;
}) {
  return (
    <View style={[styles.box, styles.boxPro]}>
      <View style={styles.boxBody}>
        {/* mağazadaki ad "Moyo Mercek Pro" iki satırda: marka küçük, paket büyük (dar telefonda kutu taşmasın) */}
        <View accessible accessibilityLabel={title}>
          <Text style={styles.boxBrand}>{BRAND}</Text>
          <Text style={styles.boxName}>{short}</Text>
        </View>
        <View style={[styles.lead, styles.leadPro]}>
          <Ionicons name={icon} size={16} color={colors.onInk} />
          <Text style={[styles.leadText, { color: colors.onInk }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{lead}</Text>
        </View>
        {price ? (
          <>
            <Text style={styles.price} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{price}</Text>
            <Text style={styles.per}>{plan.period === 'yearly' ? '/ yıl' : '/ ay'}</Text>
            {!!perMonth && <Text style={styles.per}>(aylık {perMonth})</Text>}
          </>
        ) : (
          <Text style={[styles.small, { marginTop: 10 }]}>{loading ? 'Fiyat yükleniyor…' : plan.period === 'yearly' ? 'Yıllık' : 'Aylık'}</Text>
        )}
      </View>
      {current ? (
        <View style={styles.footNow}><Ionicons name="checkmark" size={16} color={colors.ok} /><Text style={styles.footNowText}>Şu anki planın</Text></View>
      ) : canBuy ? (
        <Pressable onPress={onChoose} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={`${cta}: ${title}${price ? `, ${price}` : ''}`}
          style={({ pressed }) => [styles.footCta, (disabled || pressed) && { opacity: disabled ? 0.5 : 0.85 }]}>
          {busy ? <ActivityIndicator color={colors.onInk} /> : <Text style={styles.footCtaText}>{cta}</Text>}
        </Pressable>
      ) : web ? (
        // web'de satış yok: düğmenin yerinde dokunulmayan soluk bant (alttaki boşluk yarım görünmesin)
        <View style={styles.footWeb}><Ionicons name={Platform.OS === 'android' ? 'time-outline' : 'phone-portrait-outline'} size={15} color={colors.ink} /><Text style={styles.footWebText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{Platform.OS === 'android' ? 'Yakında' : 'Uygulamada'}</Text></View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  scroll: { padding: 24, paddingTop: 16, flexGrow: 1 },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  brand: { fontSize: 13, fontWeight: '700', color: colors.muted, letterSpacing: 1 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 6 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...glass.controlFloat },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12, color: colors.muted, marginTop: 2, lineHeight: 17 },
  contract: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, marginTop: 12, ...glass.card },
  contractRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  contractKey: { fontSize: 14, color: colors.muted },
  contractVal: { fontSize: 14, color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  status: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 16, marginTop: 8, ...glass.card },
  statusTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  table: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 6, marginTop: 16, ...glass.card },
  tr: { flexDirection: 'row', alignItems: 'center', minHeight: 46, borderBottomWidth: 1, borderBottomColor: colors.line },
  trHead: { minHeight: 40 },
  th: { fontSize: 12, fontWeight: '700', color: colors.muted, textAlign: 'center' },
  td: { flex: 1, minWidth: 0, fontSize: 14.5, color: colors.text, paddingRight: 8 },
  col: { width: 92, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  colPro: { backgroundColor: colors.inset },
  colProTop: { borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  colProBottom: { borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  cellText: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  cellPro: { color: colors.ink, fontWeight: '800' },
  team: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, marginTop: 12, ...glass.card },
  teamIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  teamTitle: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  teamSub: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
  twin: { flexDirection: 'row', gap: 12, marginTop: 16 },
  box: { flex: 1, minWidth: 0, backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', ...glass.card },
  boxFree: { borderColor: colors.ok, borderWidth: 2 },
  boxPro: { borderColor: colors.ink, borderWidth: 2 },
  boxBody: { flex: 1, padding: 14, gap: 4 },
  boxBrand: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.muted, letterSpacing: 0.4, marginBottom: 4 },
  boxName: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: colors.text },
  lead: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6, marginTop: 6, maxWidth: '100%' },
  leadFree: { backgroundColor: colors.okBg },
  leadPro: { backgroundColor: colors.ink },
  leadText: { fontSize: 14, fontWeight: '800', flexShrink: 1 },
  freeBig: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 10 },
  price: { fontSize: 21, fontWeight: '800', color: colors.ink, marginTop: 10 },
  per: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.ok },
  // üç alt bant aynı boyda (kutular yan yana dururken bantların üst çizgisi aynı hizada)
  footNow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.okBg, minHeight: 50, paddingHorizontal: 8 },
  footNowText: { fontSize: 14, fontWeight: '700', color: colors.ok },
  footCta: { ...glass.ink, backgroundColor: colors.ink, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  footWeb: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.inset, minHeight: 50, paddingHorizontal: 8 },
  footWebText: { fontSize: 13.5, fontWeight: '700', color: colors.ink, textAlign: 'center', flexShrink: 1 },
  footCtaText: { fontSize: 15, fontWeight: '700', color: colors.onInk, textAlign: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginTop: 16 },
  link: { fontSize: 13, fontWeight: '600', color: colors.ink },
  smallLink: { fontSize: 12, color: colors.muted, textDecorationLine: 'underline' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.amberBg, borderRadius: radius.md, padding: 12, marginTop: 12 },
  buyNote: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 12, ...glass.card },
  buyNoteText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 19 },
  legal: { fontSize: 11, color: colors.muted, lineHeight: 16, marginTop: 20 },
});
