import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { mfaState } from '../lib/mfa';
import SecuritySection from './SecuritySection';
import { colors, radius, glass, pageBg } from '../theme';
import { Card, Label, Input, SmallButton, Toggle } from '../components/ui';
import { ClinicianMe, Client, Member, updateProfile, updateClinicName, listWorkspaces, createClinicWorkspace } from '../lib/clinic';
import type { FamilyInvite } from '../lib/invites';
import { useWorkspace } from '../lib/workspace';
import { billingStatus, packageName, familyUsage, FREE_FAMILIES } from '../lib/billing';
import { MenuButton, useShell } from '../lib/shell';
import { useAppearance, APPEARANCE_OPTIONS, type AppearanceMode } from '../lib/appearance';
import { tick } from '../lib/haptics';
import { track } from '../lib/track';
import { useTabBarScroll } from '../lib/tabBar';
import { LayoutToggle, isPad, tabletLabel, useLayout } from '../lib/layout';
import TeamCard, { PersonalCodeCard } from './TeamCard';
import { WorkspaceSheet, PERSONAL_LABEL } from './WorkspaceSheet';
import { NudgeSettings } from './NudgeParts';
import { useMarketingConsent } from '../lib/marketingConsent';
import InvitesCard from './invite/InvitesCard';
import PasswordChange from './PasswordChange';
import { useAuth } from '../lib/auth';
import { hasPassword } from '../lib/accountKind';
import { errorText } from '../lib/errors';
import { PAGE_EDGES, usePageBottom } from '../lib/pageEdges';
import { upperTr } from '../lib/trCase';

const dateText = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const initials = (name: string) => upperTr(name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('')) || '?';

// Üyelik özeti (7 Aralık 2026'ya kadar Danışanlar ekranındaki satırdaydı; artık yalnız Hesap › Üyelik'te)
export function planText(me: ClinicianMe) {
  const st = billingStatus(me);
  if (st === 'free') return `Ücretsiz plan${familyUsage(me) ? ` · ${familyUsage(me)}` : ` · ${FREE_FAMILIES} aileye kadar`}`;
  // deneme kalktı (kullanıcı kararı 7 Aralık 2026): sunucu yine 'trial' dönerse sayaçsız, sade bilgi
  if (st === 'trial') return me.trial_ends_at ? `Sınırsız erişim · ${dateText(me.trial_ends_at)} tarihine kadar` : 'Sınırsız erişim';
  if (st === 'expired') return 'Üyelik sona erdi';
  return `${packageName(me)} paket${me.period_end ? ` · ${dateText(me.period_end)}` : ''}`;
}

// Hesap ekranının alt sayfaları (aynı ekranda, geri okuyla döner; yeni pencere açılmaz)
export type AccountPage = 'profile' | 'password' | 'security' | 'clinic' | 'notifications' | 'invites' | 'clients' | 'layout' | 'help';
const PAGE_TITLE: Record<AccountPage, string> = {
  profile: 'Profil', password: 'Şifre değiştir', security: 'Güvenlik', clinic: 'Klinik ve ekip', notifications: 'Bildirimler', invites: 'Davetlerim',
  clients: 'Danışanlar', layout: 'Görünüm', help: 'Yardım',
};

type Row = { key: string; icon: keyof typeof Ionicons.glyphMap; title: string; value?: string; on: () => void; danger?: boolean; testID?: string };

// Hesap (alt menüde "Hesap", 7 Aralık 2026'ya kadar "Ayarlar"): üstte kısa profil başlığı, altında gruplu satırlar.
// Satıra dokununca o bölümün içeriği aynı ekranda alt sayfa olarak açılır. Davetlerim 30 Kasım 2026'da ana ekrandan buraya taşındı.
export default function SettingsScreen({
  me, team, clients, email, solo, onBack, onChanged, onPlans, onOpenClient, onSample, onLegal, onGuide, onLogout, onDelete, legalOn, onLeft, nudges,
  initialPage = null, invites, onInvites, onPage,
}: {
  me: ClinicianMe; team: Member[]; clients: Client[]; email: string; solo: boolean; legalOn: boolean;
  nudges?: boolean;   // hatırlatmalar açık (lib/nudgeCore.ts)
  onBack: () => void; onChanged: () => void; onPlans: () => void; onOpenClient: (c: Client) => void; onSample: () => void;
  onLegal: () => void; onGuide: () => void; onLogout: () => void; onDelete: () => void; onLeft: () => void;
  initialPage?: AccountPage | null;               // bildirimden gelişte (ör. davet bildirimi → Davetlerim)
  invites?: FamilyInvite[] | null;                // bekleyen davet sayısı için (ana ekranın yüklediği liste)
  onInvites?: (list: FamilyInvite[] | null) => void;
  onPage?: (p: AccountPage | null) => void;      // açık bölüm (Android geri tuşu; görünüm değişince aynı bölüme dönüş)
}) {
  const { session } = useAuth();
  const owner = me.role === 'owner';
  const [page, setPage] = useState<AccountPage | null>(initialPage);
  const [name, setName] = useState(me.name);
  const [title, setTitle] = useState(me.title);
  const [clinic, setClinic] = useState(me.clinic);
  const [busy, setBusy] = useState<string | null>(null);
  const st = billingStatus(me);
  const { mode, desktop } = useLayout();
  const shell = useShell();
  const [appearance, setAppearance] = useAppearance();
  const [accountsOpen, setAccountsOpen] = useState(false);   // hesap seçici (profil kartındaki düğme)
  const appearanceLabel = APPEARANCE_OPTIONS.find((o) => o.id === appearance)?.label ?? 'Sistem';
  const chooseAppearance = (m: AppearanceMode) => {
    if (m === appearance) return;
    tick();
    setAppearance(m);
    track('settings.appearance', { mode: m });
  };
  const { scrollProps, bottomPad } = useTabBarScroll();     // alt ana menü
  const pageBottom = usePageBottom(48 + bottomPad);
  const scrollRef = useRef<ScrollView>(null);
  const go = (p: AccountPage | null) => { setPage(p); onPage?.(p); scrollRef.current?.scrollTo({ y: 0, animated: false }); if (p) track('settings.page', { page: p }); };
  // Kendi kliniğini kur (kullanıcı kararı 5 Kasım 2026): hesap seçicide değil, burada; kliniğin adını yalnız sahibi yazar.
  // Sahibi olduğu bir klinik varsa görünmez.
  const { switchTo } = useWorkspace();
  const [securityOn, setSecurityOn] = useState(false);
  useEffect(() => { mfaState().then((r) => setSecurityOn(r.kind === 'state')); }, []);
  const [canFound, setCanFound] = useState(false);
  const [newClinic, setNewClinic] = useState<string | null>(null);
  useEffect(() => {
    if (me.workspaces === undefined) return;
    listWorkspaces().then((l) => setCanFound(!!l && !l.some((w) => !w.personal && w.role === 'owner'))).catch(() => setCanFound(false));
  }, [me.workspaces]);
  const foundClinic = async () => {
    if (!newClinic?.trim()) return Alert.alert('Kliniğin adını yaz.');
    setBusy('found');
    try {
      const id = await createClinicWorkspace(newClinic);
      track('workspace.create', { kind: 'clinic' });
      switchTo(id);   // ana ekran yeni hesapla baştan açılır
    } catch (e) {
      Alert.alert('Kurulamadı', errorText(e));
      setBusy(null);
    }
  };

  const saveProfile = () => {
    if (!name.trim()) return Alert.alert('Adını yaz.');
    const save = async () => {
      setBusy('profile');
      try {
        // bireysel hesapta çalışma alanının adı uzmanın adıdır; ad değişince o da değişir
        await updateProfile(me.id, name, title);
        if (solo && owner && me.clinic.trim() === me.name.trim()) await updateClinicName(me.clinic_id, name);
        track('settings.profile');
        onChanged();
        Alert.alert('Kaydedildi');
      } catch (e) {
        Alert.alert('Kaydedilemedi', errorText(e));
      } finally {
        setBusy(null);
      }
    };
    save();
  };

  const saveClinic = async () => {
    if (!clinic.trim()) return Alert.alert('Kliniğin adını yaz.');
    setBusy('clinic');
    try {
      await updateClinicName(me.clinic_id, clinic);
      track('settings.clinic');
      onChanged();
      Alert.alert('Kaydedildi');
    } catch (e) {
      Alert.alert('Kaydedilemedi', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const responsible = (c: Client) => (c.clinician_id ? (c.clinician_id === me.id ? 'sen' : c.clinician_name || team.find((m) => m.id === c.clinician_id)?.name || '') : '');
  const waiting = invites ? invites.filter((i) => ['sent', 'opened', 'claimed'].includes(i.status)).length : 0;
  const hasClinic = !solo || me.workspaces !== undefined;
  const notifOn = !!nudges;
  const promo = useMarketingConsent();
  const savePromo = async (on: boolean) => {
    try {
      if (await promo.save(on)) track('marketing.consent', { on });
    } catch (e) {
      Alert.alert('Kaydedilemedi', errorText(e));
    }
  };

  const groups: Row[][] = [
    [
      { key: 'profile', icon: 'person-outline', title: 'Profil', value: me.title || 'Ad ve unvan', on: () => go('profile') },
      // Şifre değiştir (ortak akislar.md 31, 14 Aralık 2026)
      // Yalnız Google ile açılmış hesapta şifre yoktur, satır görünmez
      ...(hasPassword(session?.user) ? [{ key: 'password', icon: 'key-outline' as const, title: 'Şifre değiştir', on: () => go('password'), testID: 'account-row-password' }] : []),
      // Sunucudaki güvenlik güncellemesi yoksa satır görünmez
      ...(securityOn ? [{ key: 'security', icon: 'lock-closed-outline' as const, title: 'Güvenlik', on: () => go('security'), testID: 'account-row-security' }] : []),
      ...(hasClinic ? [{ key: 'clinic', icon: 'business-outline' as const, title: 'Klinik ve ekip',
        value: !solo ? `${team.length} uzman` : 'Kişisel kodun', on: () => go('clinic') }] : []),
      { key: 'plan', icon: 'ribbon-outline', title: 'Üyelik', value: planText(me), on: onPlans },
    ],
    [
      ...(notifOn || promo.consent ? [{ key: 'notifications', icon: 'notifications-outline' as const, title: 'Bildirimler',
        value: notifOn ? 'Hatırlatmalar ve ipuçları' : promo.consent?.title ?? '', on: () => { promo.load(); go('notifications'); } }] : []),
      { key: 'invites', icon: 'mail-outline', title: 'Davetlerim', value: waiting > 0 ? `${waiting} yanıt bekliyor` : undefined, on: () => go('invites') },
      { key: 'clients', icon: 'people-outline', title: 'Danışanlar', value: `${clients.length}`, on: () => go('clients') },
      // Görünüm (7 Aralık 2026): renk seçimi her platformda; iPad'de ayrıca web / iPad düzeni
      { key: 'layout', icon: 'contrast-outline', title: 'Görünüm', value: isPad ? `${appearanceLabel} · ${mode === 'web' ? 'Web' : tabletLabel}` : appearanceLabel,
        on: () => go('layout'), testID: 'account-row-layout' },
    ],
    [
      { key: 'help', icon: 'help-circle-outline', title: 'Yardım', on: () => go('help') },
      ...(legalOn ? [{ key: 'legal', icon: 'shield-checkmark-outline' as const, title: 'Yasal ve gizlilik', on: onLegal }] : []),
      { key: 'logout', icon: 'log-out-outline', title: 'Çıkış yap', on: onLogout },
    ],
  ];

  // Satır: 52 pt, 20 pt simge, ad 16, sağda değer 14 + ok; satırlar arasında simgeden sonra başlayan ince çizgi
  const rowList = (rows: Row[]) => (
    <View style={styles.group}>
      {rows.map((r, i) => (
        <Pressable key={r.key} onPress={r.on} accessibilityRole="button" accessibilityLabel={r.value ? `${r.title}: ${r.value}` : r.title}
          testID={r.testID} style={({ pressed }) => [styles.tr, pressed && { backgroundColor: colors.inset }]}>
          <Ionicons name={r.icon} size={20} color={r.danger ? colors.danger : colors.ink} />
          <View style={[styles.trBody, i > 0 && styles.line]}>
            <Text style={[styles.rowTitle, { flex: 1 }, r.danger && { color: colors.danger }]} numberOfLines={1}>{r.title}</Text>
            {!!r.value && <Text style={styles.rowValue} numberOfLines={1}>{r.value}</Text>}
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </View>
        </Pressable>
      ))}
    </View>
  );

  const showSwitch = me.workspaces !== undefined;
  const accountName = me.personal ? PERSONAL_LABEL : me.clinic;
  const root = (
    <>
      {/* Üst düzey sayfa, Danışanlar ve Takvim'le aynı düzen: üst çubukta menü düğmesi (çekmece), başlık altında.
          Kabuk yoksa (eski giriş yolu) geri düğmesi kalır; geniş düzende üst çubuk yok, yalnız başlık. */}
      {!(shell && desktop) && (
        <View style={styles.header}>
          {shell ? <MenuButton /> : (
            <Pressable onPress={onBack} accessibilityLabel="Geri" accessibilityRole="button" hitSlop={8} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={20} color={colors.ink} />
            </Pressable>
          )}
        </View>
      )}
      <Text style={[styles.title, { marginBottom: 8 }, desktop ? styles.titleWide : { marginTop: 12 }]} accessibilityRole="header">Hesap</Text>
      <View style={styles.profile}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{initials(me.name)}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.profileName} numberOfLines={1}>{me.name}</Text>
          {/* Hesap seçici (kullanıcı kararı 7 Aralık 2026): adın altında; çekmece ve web paneli yalnız gösterir */}
          {showSwitch && (
            <Pressable onPress={() => { tick(); setAccountsOpen(true); track('settings.accounts'); }} accessibilityRole="button"
              accessibilityLabel={`Hesap değiştir: ${accountName}`} testID="account-switch" hitSlop={4}
              style={({ pressed }) => [styles.switch, pressed && { opacity: 0.8 }]}>
              <Text style={styles.switchText} numberOfLines={1}>{accountName}</Text>
              <Ionicons name="chevron-down" size={14} color={colors.muted} />
            </Pressable>
          )}
          {!!(me.title || email) && <Text style={[styles.rowValue, { marginTop: 6, maxWidth: '100%' }]} numberOfLines={1}>{me.title || email}</Text>}
        </View>
      </View>
      {groups.map((g, i) => <View key={i}>{rowList(g)}</View>)}
      <Pressable onPress={onDelete} hitSlop={8} style={styles.delete} accessibilityRole="button">
        <Text style={styles.deleteText}>Hesabı sil</Text>
      </Pressable>
      {!!email && <Text style={styles.foot}>{`Giriş: ${email}`}</Text>}
    </>
  );

  const body = (p: AccountPage) => {
    switch (p) {
      case 'profile':
        return (
          <>
            <Label>Adın soyadın</Label>
            <Input value={name} onChangeText={setName} placeholder="Adın soyadın" maxLength={80} autoComplete="name" autoCapitalize="words" autoCorrect={false} />
            <Label>Unvanın</Label>
            <Input accessibilityLabel="Unvanın" value={title} onChangeText={setTitle} placeholder="Ör. Klinik Psikolog" maxLength={80} />
            <Text style={[styles.small, { marginTop: 8 }]}>Aileler bu ad ve unvanı davet e-postasında ve Leikki › Uzmanım'da görür.</Text>
            <View style={{ alignItems: 'flex-start', marginTop: 10 }}>
              <SmallButton label="Kaydet" onPress={saveProfile} busy={busy === 'profile'} />
            </View>
          </>
        );
      case 'password':
        return <PasswordChange email={email} />;
      case 'security':
        return <SecuritySection />;
      case 'clinic':
        return (
          <>
            {!solo && (
              <>
                <Text style={[styles.section, styles.first]}>Klinik</Text>
                {owner ? (
                  <>
                    <Label>Kliniğin adı</Label>
                    <Input value={clinic} onChangeText={setClinic} placeholder="Kliniğin adı" maxLength={120} autoCapitalize="words" autoCorrect={false} />
                    <View style={{ alignItems: 'flex-start', marginTop: 10 }}>
                      <SmallButton label="Klinik adını kaydet" onPress={saveClinic} busy={busy === 'clinic'} />
                    </View>
                  </>
                ) : <Card><Text style={styles.body}>{me.clinic}</Text></Card>}
                <TeamCard me={me} team={team} onChanged={onChanged} onUpgrade={onPlans} onLeft={onLeft} />
              </>
            )}
            {me.workspaces !== undefined && (
              <>
                <Text style={[styles.section, solo && styles.first]}>Kişisel kodun</Text>
                <PersonalCodeCard />
                {canFound && (newClinic === null ? (
                  <Pressable onPress={() => setNewClinic('')} accessibilityRole="button"
                    style={({ pressed }) => [styles.foundRow, pressed && { opacity: 0.85 }]}>
                    <Ionicons name="business-outline" size={20} color={colors.ink} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>Kendi kliniğini kur</Text>
                      <Text style={styles.small}>Sahibi sen olursun; ayrı bir ekip hesabı açılır.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </Pressable>
                ) : (
                  <Card style={{ gap: 8, marginTop: 12 }}>
                    <Text style={styles.rowTitle}>Kendi kliniğini kur</Text>
                    <Input value={newClinic} onChangeText={setNewClinic} placeholder="Kliniğin adı" maxLength={120} autoCapitalize="words" autoCorrect={false} />
                    <Text style={styles.small}>Sahibi sen olursun; uzmanları kişisel kodlarıyla ekibine eklersin. Klinik ayrı bir ekip hesabı olur, bireysel hesabın ayrı kalır.</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <SmallButton label="Kur" onPress={foundClinic} busy={busy === 'found'} />
                      <SmallButton label="Vazgeç" onPress={() => setNewClinic(null)} />
                    </View>
                  </Card>
                ))}
              </>
            )}
          </>
        );
      case 'notifications':
        return (
          <>
            {notifOn && <NudgeSettings />}
            {/* Tanıtım e-postası izni bildirim tercihi değildir: ayrı kart, metni sunucudan (ortak akislar.md 34) */}
            {promo.consent && (
              <Card style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.promoTitle}>{promo.consent.title}</Text>
                  <Text style={styles.small}>{promo.consent.body}</Text>
                </View>
                <Toggle value={promo.consent.on} onChange={savePromo} disabled={promo.busy} label={promo.consent.title} testID="marketing-consent" />
              </Card>
            )}
          </>
        );
      case 'invites':
        return <InvitesCard part="list" me={me} team={team} onChanged={onChanged} onItems={onInvites} />;
      case 'clients':
        return (
          <Card style={{ padding: 0, overflow: 'hidden', marginTop: 12 }}>
            {clients.length === 0 ? <Text style={[styles.small, { padding: 16 }]}>Henüz danışan yok.</Text> : clients.map((c, i) => (
              <Pressable key={c.link_id} onPress={() => onOpenClient(c)} accessibilityRole="button"
                style={({ pressed }) => [styles.trPad, i > 0 && styles.line, pressed && { backgroundColor: colors.inset }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.rowTitle}>{c.child_name || 'Adsız'}</Text>
                  <Text style={styles.small}>
                    {[c.parents && `Ebeveyn: ${c.parents}`, `Eklendi ${dateText(c.consent_at)}`, team.length > 1 && responsible(c) && `Uzman:\u00a0${responsible(c)}`]
                      .filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </Pressable>
            ))}
          </Card>
        );
      case 'layout':
        return (
          <>
            <Text style={[styles.section, styles.first]}>Renk</Text>
            <View style={styles.group} accessibilityRole="radiogroup">
              {APPEARANCE_OPTIONS.map((o, i) => {
                const on = appearance === o.id;
                return (
                  <Pressable key={o.id} onPress={() => chooseAppearance(o.id)} accessibilityRole="radio" aria-checked={on}
                    accessibilityLabel={o.label} testID={`appearance-${o.id}`}
                    style={({ pressed }) => [styles.tr, pressed && { backgroundColor: colors.inset }]}>
                    <View style={[styles.trBody, i > 0 && styles.line, { paddingLeft: 0 }]}>
                      <Text style={[styles.rowTitle, { flex: 1 }]}>{o.label}</Text>
                      {on && <Ionicons name="checkmark" size={20} color={colors.ink} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.small, { marginTop: 8 }]}>Sistem: cihazının görünüm ayarını izler. Yalnız renkler değişir.</Text>
            {isPad && (
              <>
                <Text style={styles.section}>Düzen</Text>
                <Card style={{ gap: 10 }}>
                  <View style={{ alignItems: 'flex-start' }}><LayoutToggle /></View>
                  <Text style={styles.small}>Web: solda menü. {tabletLabel}: üstte bölüm seçici.</Text>
                </Card>
              </>
            )}
          </>
        );
      case 'help':
        return rowList([
          { key: 'guide', icon: 'help-circle-outline', title: 'Nasıl kullanılır?', on: onGuide },
          { key: 'sample', icon: 'sparkles-outline', title: 'Örnek aileyi aç', on: onSample },
        ]);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={PAGE_EDGES}>
      <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, pageBottom]} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets {...scrollProps}>
        <View style={[styles.column, desktop && { alignSelf: 'flex-start' }]}>
          {page === null ? root : (
            <>
              <View style={styles.header}>
                <Pressable onPress={() => go(null)} accessibilityLabel="Hesap'a dön" accessibilityRole="button" hitSlop={8} style={styles.iconBtn}>
                  <Ionicons name="chevron-back" size={20} color={colors.ink} />
                </Pressable>
                <Text style={styles.title} numberOfLines={1}>{PAGE_TITLE[page]}</Text>
              </View>
              {body(page)}
            </>
          )}
        </View>
      </ScrollView>
      {/* iOS: bir pencere açıkken ikincisi açılmaz; seçici ekran düzeyinde çizilir */}
      {showSwitch && <WorkspaceSheet visible={accountsOpen} me={me} onClose={() => setAccountsOpen(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  promoTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  safe: { flex: 1, ...pageBg },
  scroll: { padding: 16, paddingTop: 8, paddingBottom: 48, flexGrow: 1 },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44, backgroundColor: 'transparent' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...glass.controlFloat },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, color: colors.text, flexShrink: 1 },
  titleWide: { fontSize: 22, letterSpacing: -0.4 },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 28, marginBottom: 8 },
  first: { marginTop: 16 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 17 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 16, padding: 16, marginTop: 16, ...glass.card },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.text, fontSize: 19, fontWeight: '600' },
  profileName: { fontSize: 18, fontWeight: '600', color: colors.text },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%', minHeight: 36, borderRadius: 18,
    backgroundColor: colors.inset, paddingHorizontal: 12, marginTop: 8 },
  switchText: { fontSize: 14, fontWeight: '500', color: colors.text, flexShrink: 1 },
  group: { backgroundColor: colors.card, borderRadius: 16, overflow: 'hidden', marginTop: 16, ...glass.card },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 },
  trBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingRight: 16 },
  trPad: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, minHeight: 52 },
  rowTitle: { fontSize: 16, color: colors.text },
  rowValue: { fontSize: 14, color: colors.muted, flexShrink: 1, maxWidth: '55%' },
  foundRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, padding: 14, marginTop: 12, ...glass.card },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  delete: { alignSelf: 'center', marginTop: 24, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  deleteText: { fontSize: 16, fontWeight: '600', color: colors.danger },
  foot: { fontSize: 11, color: colors.muted, marginTop: 4, textAlign: 'center' },
});
