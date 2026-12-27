import React, { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, Alert, StyleSheet, ActivityIndicator, RefreshControl, Platform, AppState, ScrollView, BackHandler } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLayout, PanelInsetProvider } from '../lib/layout';
import { ShellProvider, MenuButton, type ShellValue } from '../lib/shell';
import AppDrawer, { type NavKey, type NavModel } from '../components/AppDrawer';
import SidePanel, { PANEL_OPEN, PANEL_RAIL } from '../components/SidePanel';
import { mergeRecent, pickLaunch, quickOrder, initialsOf, readLast, readRecent, saveOpened } from '../lib/lastClient';
import { reasonsFor } from '../lib/attention';
import { followSystem, useSchemeKey } from '../lib/appearance';
import { loadSeen, peekSeen } from '../lib/boardSeen';
import { loadInviteList } from '../lib/invites';
import { claimCache, fetchCached } from '../lib/cached';
import { prefetchClient, dropClient } from '../lib/clientCache';
import { colors, radius, glass, pageBg } from '../theme';
import { Notice } from '../components/ui';
import { useAuth } from '../lib/auth';
import {
  clinicianMe, listClients, listTeam, deleteAccount, familyKeepsRecords, loadAttention, ClinicNotInstalled, ClinicianMe, Client, Member,
} from '../lib/clinic';
import SettingsScreen, { type AccountPage } from './SettingsScreen';
import { WorkspaceSheet, TeamRequestsCard, PERSONAL_LABEL } from './WorkspaceSheet';
import { useWorkspace } from '../lib/workspace';
import CalendarScreen from './calendar/CalendarScreen';
import LibraryScreen from './training/Library';
import { loadSessions } from '../lib/sessions';
import { trDay, trToIso, isClosed, type Session } from '../lib/sessionCore';
import { CoachProvider, CoachOverlay } from '../lib/coach';
import { StartCard, SampleRow, TOUR, TRAINING_TOUR, BASIC_TOUR, StartFlags, StartMode, StartProgress, startFlags, startDone, startTotal, markSampleSeen, hideStart, hideSample } from './SampleTour';
import { useClientConfig, CARE_PLAN_FLAG, PARENT_TRAINING_FLAG } from '../lib/clientConfig';
import { resetSampleTraining } from '../lib/trainingSample';
import type { Attention } from '../lib/attention';
import { sampleClient } from '../lib/sample';
import { isoDate } from '../lib/metrics';
import MembershipScreen from './MembershipScreen';
import { ConfigBanner } from './ConfigGate';
import InvitesCard from './invite/InvitesCard';
import VerificationSheet from './VerificationSheet';
import { VerificationState, loadVerification } from '../lib/verification';
import HelpTour, { onboardingSeen, markOnboardingSeen } from './Onboarding';
import WelcomeSurvey, { SurveyAction } from './WelcomeSurvey';
import { deleteAccountText } from '../lib/accountDelete';
import DeleteAccountDialog from './DeleteAccountDialog';
import SocialDeleteDialog from './SocialDeleteDialog';
import { hasPassword, hasProvider } from '../lib/accountKind';
import { takeDeleteAsk } from '../lib/socialVerify';
import { OTHER_SOCIAL } from '../lib/accountDelete';
import { surveyAnswered } from '../lib/survey';
import { LegalDoc, legalPending } from '../lib/legal';
import LegalSheet from './legal/LegalSheet';
import LegalUpdateScreen from './legal/LegalUpdateScreen';
import { hasAccess, packageOfProduct, loadPlanStatus, billingStatus, packageName, FAMILY_LIMIT_TEXT, PRO, type PlanStatus, FAMILY_LIMIT_TITLE } from '../lib/billing';
import ClientScreen, { Tab } from './client/ClientScreen';
import NotificationsSheet, { notificationTab } from './NotificationsSheet';
import { focusFromNotification, type BehaviorFocus } from '../lib/behaviorRows';
import Bell from '../components/Bell';
import ClientBoard from './ClientBoard';
import { useNotifications } from '../lib/notificationsContext';
import { AppNotification, notificationChildren, onNotificationTap, unregisterPush } from '../lib/notifications';
import { keepAfterInvalid } from '../lib/notificationTap';
import { track, trackScreen, markSample, flush } from '../lib/track';
import { NAV_SCREENS } from '../lib/screenTrack';
import { createTurn } from '../lib/serial';
import { useDay } from '../lib/useDay';
import ScreenGuard from '../components/ScreenGuard';
import { markScreen } from '../lib/errorLog';
import { supabase } from '../lib/supabase';
import { CANCEL_FLOW_FLAG } from '../lib/cancelFlow';
import { useStoreSubscription, storeIsHere, openAppleSubscriptions } from '../lib/storeState';
import { BillingBanner } from './membership/StoreNotices';
import { useNudges, NUDGES_FLAG, serverNudgesOn, nudgeTarget, syncNudgePref, primerDue, markNudgeOpened, clearNudges } from '../lib/nudges';
import { NudgePrimer } from './NudgeParts';
import type { FamilyInvite } from '../lib/invites';
import type { Training } from '../lib/training';
import { errorText } from '../lib/errors';

type State =
  | { kind: 'loading' }
  | { kind: 'not_installed' }
  | { kind: 'not_clinician' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; me: ClinicianMe; clients: Client[]; team: Member[] };

// Çekmece ve panel seçimleri cihazda (yeni görünüm, 7 Aralık 2026)
const QUICK_KEY = 'clinic.drawer.quick.v1';
const PANEL_KEY = 'clinic.sidepanel.v1';
const PANEL_AUTO_RAIL = 1180;   // pencere bundan darsa yan panel simge şeridi olarak gelir


// Bireysel uzman (kayıtta "Bireysel uzman" seçildi, auth meta `practice`): ana ekranda ekip bölümü yok.
// Klinik paketine geçince ya da ekipte başka uzman varsa görünür. Seçimi kaydı olmayan eski hesapta kliniğin adı uzmanın adıysa bireysel sayılır.
function isSolo(me: ClinicianMe, team: Member[], practice: unknown) {
  if (me.role !== 'owner' || team.length > 1 || me.plan === 'clinic') return false;
  if (practice === 'solo' || practice === 'clinic') return practice === 'solo';
  return me.clinic.trim() === me.name.trim();
}

// Web: ödeme dönüşü (?billing=ok|fail); bugün web'de satış yok, eski iyzico yolu için duruyor
function billingReturn(): 'ok' | 'fail' | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const v = new URLSearchParams(window.location.search).get('billing');
  if (v !== 'ok' && v !== 'fail') return null;
  window.history.replaceState(null, '', window.location.pathname);
  return v;
}

const currentTrDay = () => trDay(new Date().toISOString());

function Rethrow({ error }: { error: unknown }): ReactNode { throw error; }

export default function HomeScreen() {
  const { signOut, rejectAccount, cancelGoogle, session } = useAuth();
  const ws = useWorkspace();
  const [wsOpen, setWsOpen] = useState(false);          // çalışma alanı seçici (ortak akislar.md 21)
  const [deleteAsk, setDeleteAsk] = useState(false);    // hesap silmede son adım: şifre penceresi (ortak akislar.md 28)
  const [reqKey, setReqKey] = useState(0);              // ekibe katılma istekleri yenilensin
  const [state, setState] = useState<State>({ kind: 'loading' });
  const stateRef = useRef(state);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<{ client: Client; tab: Tab; key: number; focus?: BehaviorFocus | null } | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const [attention, setAttention] = useState<Record<string, Attention> | null>(null);
  const [bell, setBell] = useState(false);
  const [plans, setPlansRaw] = useState(false);
  // ücretsiz plan (Moyo Mercek 17): kilitli aileler ve davet sınırı; işlev yoksa null (eski sunucu, sınır yok)
  const [planStatus, setPlanStatus] = useState<PlanStatus | null>(null);
  const [plansReason, setPlansReason] = useState<string | null>(null);
  const setPlans = (v: boolean, reason: string | null = null) => { setPlansReason(v ? reason : null); setPlansRaw(v); };
  const [help, setHelp] = useState(false);          // "Nasıl kullanılır?": adım adım görsel tur (Onboarding.tsx; 24 Kasım 2026)
  const [invitesKey, setInvitesKey] = useState(0);
  const [verify, setVerify] = useState(false);
  const [verification, setVerification] = useState<VerificationState | null>(null);
  // Karşılama anketi (ortak akislar.md 15): cevap yoksa ilk girişte bir kez; bitince seçilen ilk adım
  const [survey, setSurvey] = useState<'unknown' | 'show' | 'hidden'>('unknown');
  const [inviteOpenKey, setInviteOpenKey] = useState(0);
  const [inviteOpenCode, setInviteOpenCode] = useState<string | null>(null);   // "süresi doluyor" hatırlatması: o davetin penceresi
  const skipGuide = useRef(false);
  // Hesap (alt menüde; 7 Aralık 2026'ya kadar "Ayarlar"), örnek aile + tur, "Başlarken" kartı. `page`: açılacak alt sayfa,
  // `key`: her açılışta yeni (ekran baştan kurulur, ör. davet bildirimi Davetlerim'i açar).
  const [settings, setSettings] = useState<false | { page: AccountPage | null; key: number }>(false);
  const openAccount = (page: AccountPage | null = null) => setSettings({ page, key: Date.now() });
  // Takvim (ortak akislar.md 20): ana ekrandan; seans bildirimi o seansı açar
  const [calendar, setCalendar] = useState<{ sessionId?: string | null; key?: number } | null>(null);
  const calendarOpen = useRef(false);
  calendarOpen.current = !!calendar;
  // Ebeveyn eğitimi kaynak kütüphanesi (9 Kasım 2026): ana ekrandan; atanınca danışanın Ebeveyn Eğitimi bölümü açılır
  const [library, setLibrary] = useState(false);
  const [todaySessions, setTodaySessions] = useState<Session[] | null>(null);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [sampleTab, setSampleTab] = useState<Tab>('summary');     // "Göster" örnek ailede bir bölümü açar (tur olmadan)
  const [tourStep, setTourStep] = useState<number | null>(null);
  // Lansman odağı "A" (11 Kasım 2026): Takip Planı uzaktan ayar bayrağı açık değilse tur, Başlarken ve danışanın açılış bölümü ebeveyn eğitimine göre
  const config = useClientConfig();
  const planOn = config.flag(CARE_PLAN_FLAG);
  // Ebeveyn eğitimi bayrağı (23 Kasım 2026): kapalıyken kütüphane, eğitim maddeleri ve eğitim turu yok; danışan Ev Rutinleri'nde açılır
  const trainingOn = config.flag(PARENT_TRAINING_FLAG);
  const startMode: StartMode = planOn ? 'plan' : trainingOn ? 'training' : 'basic';
  // İptal öncesi akış ve yaşam döngüsü hatırlatmaları (uzaktan ayar; yoksa kapalı)
  const cancelFlow = config.flag(CANCEL_FLOW_FLAG);
  // Hatırlatmalar iki yoldan: cihaz içi (`lifecycle_nudges`) ya da sunucu motoru (`nudges_server_clinic` / `nudges_server`).
  // Sunucu açıkken cihaz içi planlama yapılmaz (çift bildirim olmasın); izin açıklaması ve Ayarlar › Bildirimler ikisinde de görünür.
  const serverNudges = serverNudgesOn(config.flags);
  const nudgesOn = config.flag(NUDGES_FLAG) || serverNudges;
  const localNudges = config.flag(NUDGES_FLAG) && !serverNudges;
  const [primer, setPrimer] = useState(false);          // bildirim izni açıklaması (ilk davetten sonra)
  // hatırlatma planı ana ekranın zaten yüklediği listeleri kullanır (undefined: henüz yüklenmedi)
  const [nudgeInvites, setNudgeInvites] = useState<FamilyInvite[] | null | undefined>(undefined);
  const [nudgeTrainings, setNudgeTrainings] = useState<Training[] | null | undefined>(undefined);
  const tour = planOn ? TOUR : trainingOn ? TRAINING_TOUR : BASIC_TOUR;
  const homeTab: Tab = planOn ? 'summary' : trainingOn ? 'training' : 'routine';
  const [trainStat, setTrainStat] = useState<{ any: boolean; active: boolean }>({ any: false, active: false });
  const [start, setStart] = useState<StartFlags | null>(null);
  const [inviteCount, setInviteCount] = useState(0);
  const { desktop, windowWidth } = useLayout();
  // Kabuk (yeni görünüm, 7 Aralık 2026): dar düzende soldan çekmece, geniş düzende sol panel; alt ana menü kalktı
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { if (desktop) setDrawer(false); }, [desktop]);
  const [quickOpen, setQuickOpen] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelPeek, setPanelPeek] = useState(false);   // dar pencerede kullanıcı paneli kendisi açtıysa (saklanmaz)
  useEffect(() => {
    AsyncStorage.getItem(QUICK_KEY).then((v) => { if (v === '0') setQuickOpen(false); }).catch(() => {});
    AsyncStorage.getItem(PANEL_KEY).then((v) => { if (v === '0') setPanelOpen(false); }).catch(() => {});
  }, []);
  // örnek aile açılıştan (danışan yokken) açıldıysa sayfanın başında "Bu bir örnek aile" kartı (ClientScreen `starter`)
  const [sampleStarter, setSampleStarter] = useState(false);
  // son açılanlar (Hızlı erişim sırası) ve açılış kararı: uzman + çalışma alanı başına, cihazda (lib/lastClient.ts)
  const [recent, setRecent] = useState<string[]>([]);
  const recentRef = useRef<string[]>([]);
  const requested = useRef(false);      // bir bildirim, ödeme dönüşü ya da kullanıcı başka bir ekran istedi: açılış kararı uygulanmaz
  const launched = useRef(false);
  // Yasal metinler (ortak akislar.md 17): onay bekleyen varsa panel yerine yeniden onay ekranı. null: sunucuda yok
  const [legal, setLegal] = useState<'unknown' | LegalDoc[] | null>('unknown');
  // Yasal ve gizlilik (tek sayfa; KVKK başvurusu içinde): false ya da açılacak görünüm
  const [legalOpen, setLegalOpen] = useState<false | 'docs' | 'kvkk'>(false);
  const legalAt = useRef(0);
  const { unread, unreadByChild: unreadFor } = useNotifications();
  const pending = useRef<Pick<AppNotification, 'kind' | 'data' | 'childId'> | null>(null);
  const userId = session?.user.id ?? null;
  claimCache(userId);   // bellek (lib/cacheCore.ts) bu uzmanın ve seçili hesabın; aşağıdaki ön okumalar kanca dışında
  const ready = state.kind === 'ready' ? state : null;
  const unreadByChild = useMemo(() => unreadFor(ready?.me.clinic_id), [unreadFor, ready?.me.clinic_id]);
  // App Store'da ödeme sorunu: yalnız sahibe, ana ekranda tek satır (üyelik ekranında başlıklı)
  const { sub: storeSub, refresh: refreshStoreSub } = useStoreSubscription(ready && ready.me.role === 'owner' && storeIsHere(ready.me) ? ready.me.id : null, cancelFlow);
  // Hatırlatmalar: bayrak uzaktan ayar okununca belli olur (o âna kadar hiçbir şey planlanmaz ya da silinmez)
  useNudges(config.status === 'ok' ? localNudges : null,
    ready ? { me: ready.me, clients: ready.clients, signedUpAt: session?.user.created_at ?? ready.me.joined_at ?? null, noTraining: !trainingOn } : null,
    nudgeInvites, trainingOn ? nudgeTrainings : null);
  // "Hatırlatmalar ve ipuçları" tercihi sunucudan (başka cihazda değişmiş olabilir; işlev yoksa sessiz)
  useEffect(() => { if (userId && config.status === 'ok' && nudgesOn) syncNudgePref(userId); }, [userId, config.status, nudgesOn]);

  // Android geri tuşu (gezinme kütüphanesi yok, ekranlar durumla seçiliyor): en üstteki katman kapanır; hiçbiri açık
  // değilse sistemin davranışı (uygulamadan çıkış). Pencereler (Modal) kendi onRequestClose'larıyla kapanır.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawer) { setDrawer(false); return true; }
      if (plans) { setPlans(false); load(); return true; }
      if (settings && settings.page) { setSettings({ page: null, key: Date.now() }); return true; }
      if (settings) { setSettings(false); return true; }
      if (calendar) { setCalendar(null); refreshToday(); return true; }
      if (library) { setLibrary(false); return true; }
      if (sampleOpen) { setSampleOpen(false); return true; }
      if (selected) { setSelected(null); return true; }
      return false;
    });
    return () => sub.remove();
  }, [drawer, plans, settings, calendar, library, sampleOpen, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const [todayTurn] = useState(createTurn);
  const todayOf = useRef('');   // ekrandaki seansların günü: aynı gün içinde bağlantı koparsa liste silinmez
  const refreshToday = useCallback(() => {
    const d = trDay(new Date().toISOString());
    const mine = todayTurn();   // üst üste istenirse yalnız sonuncunun yanıtı yazılır
    loadSessions(trToIso(d, '00:00'), trToIso(d, '23:59'))
      .then((l) => { if (mine()) { todayOf.current = d; setTodaySessions(l); } })
      .catch(() => { if (mine() && todayOf.current !== d) setTodaySessions(null); });
  }, [todayTurn]);
  // Sayfa gece açık kalırsa ya da uygulama ertesi gün öne gelirse dünün seansları "bugün" diye kalmaz
  const day = useDay(currentTrDay);
  useEffect(() => { refreshToday(); }, [refreshToday, day]);

  const [loadTurn] = useState(createTurn);
  const loading = useRef(0);
  const load = useCallback(async (): Promise<State> => {
    const mine = loadTurn();   // geç gelen eski okuma (ya da süren sessiz yenileme) yenisinin üstüne yazmaz
    loading.current++;
    let next: State;
    try {
      // Üçü birlikte istenir ("Moyo Mercek: G2"; önce uzman, sonra liste ve ekip sırayla gidiyordu). Uzman yoksa ya da hesap
      // geçersizse liste ve ekip yanıtı kullanılmaz; hataları ancak uzman okunduktan sonra (eski sırayla) sayılır.
      const settle = <T,>(p: Promise<T>) => p.then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }));
      const [me, clientsR, teamR] = await Promise.all([clinicianMe(), settle(listClients()), settle(listTeam())]);
      if (me?.workspace_invalid && ws.id) { ws.switchTo(null, keepAfterInvalid(pending.current, ws.id)); return { kind: 'loading' }; }   // ayrıldı / çıkarıldı
      if (!me) next = { kind: 'not_clinician' };
      else {
        if (!clientsR.ok) throw clientsR.e;
        if (!teamR.ok) throw teamR.e;
        const clients = clientsR.v, team = teamR.v;
        next = { kind: 'ready', me, clients, team };
        loadPlanStatus().then(setPlanStatus).catch(() => setPlanStatus(null));
      }
    } catch (e) {
      next = e instanceof ClinicNotInstalled ? { kind: 'not_installed' } : { kind: 'error', message: errorText(e) };
    } finally { loading.current--; }
    if (!mine()) return next;
    setState(next);
    stateRef.current = next;
    return next;
  }, [ws, loadTurn]);

  // Öne gelince (en çok dakikada bir) liste, ekip ve bugünün seansları sessizce yenilenir: aile paylaşımı durdurduysa danışan
  // listeden düşer, yeni paylaşım elle yenilemeden görünür. Bağlantı yoksa ekrandaki veri kalır, hata ekranına düşülmez.
  const refreshedAt = useRef(Date.now());
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (st) => {
      if (st !== 'active' || Date.now() - refreshedAt.current < 60e3) return;
      refreshedAt.current = Date.now();
      refreshToday();
      if (stateRef.current.kind !== 'ready' || loading.current) return;   // süren okuma zaten güncel veriyi getirecek
      const mine = loadTurn();
      try {
        const [clients, team] = await Promise.all([listClients(), listTeam()]);
        if (mine()) setState((cur) => (cur.kind === 'ready' ? { ...cur, clients, team } : cur));
      } catch { /* eldeki liste kalır */ }
    });
    return () => sub.remove();
  }, [refreshToday, loadTurn]);

  useEffect(() => {
    load();
    const onReturn = () => {
      const r = billingReturn();
      if (r) requested.current = true;
      // Adres çubuğundaki yazı kanıt değildir: üyelik yalnız sunucudan okununca söylenir
      if (r === 'ok') {
        setPlans(false);
        load().then((n) => { if (n.kind === 'ready' && billingStatus(n.me) === 'active') Alert.alert('Üyeliğin etkin', 'Paketin bu hesapta açık.'); });
      }
      if (r === 'fail') Alert.alert('Ödeme tamamlanmadı', 'Tekrar deneyebilirsin.');
    };
    onReturn();
    // Sayfa yeniden yüklenmeden dönüş (ödeme penceresi adresi değiştirip haber verir)
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    window.addEventListener('clinicapp-billing', onReturn);
    return () => window.removeEventListener('clinicapp-billing', onReturn);
  }, [load]);
  useEffect(() => { stateRef.current = state; }, [state]);
  // İlk kullanım rehberi: henüz danışanı olmayan hesapta bir kez (görüldü bilgisi cihazda)
  const meId = state.kind === 'ready' ? state.me.id : null;
  // Çekmece / panel noktaları ve "n bekliyor" Danışanlar sayfası hiç açılmadan da (açılış danışanla) bilinsin: pano ve davet kartı
  // yüklenince kendi sonuçlarını yine buraya yazar
  const clientsKey = state.kind === 'ready' ? state.clients.map((c) => c.link_id).join(',') : '';
  const [, setSeenTick] = useState(0);
  // Listeden çıkan danışanın (aile paylaşımı durdurdu, ekip erişimi kapandı) bellekteki verisi silinir: bir an bile görünmesin
  const knownLinks = useRef<string[]>([]);
  useEffect(() => {
    if (state.kind !== 'ready') return;
    const now = state.clients.map((c) => c.link_id);
    const gone = knownLinks.current.filter((id) => !now.includes(id));
    gone.forEach(dropClient);
    knownLinks.current = now;
    // O danışanın sayfası açıksa verisi az önce silindi: sayfa dönen göstergede kalmasın, listeye dönülür
    if (selected && gone.includes(selected.client.link_id)) {
      setSelected(null);
      Alert.alert('Danışan artık listende değil', 'Bu çocuğun paylaşımı ya da sana açılan erişim sona erdi.');
    }
  }, [clientsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!meId) return;
    // pano (ClientBoard) aynı okumayı yapar: bellekteki yanıt 10 sn içindeyse yeniden istenmez
    fetchCached('attention', loadAttention, 10_000).then((a) => setAttention((cur) => a ?? cur)).catch(() => {});
    loadSeen(meId).then(() => setSeenTick((n) => n + 1));
  }, [meId, clientsKey]);
  useEffect(() => {
    if (!meId) return;
    // davet kartıyla aynı okuma (InvitesCard 'invites'); ikisi birlikte açılırsa tek istek gider
    fetchCached('invites', loadInviteList, 30_000).then((list) => setNudgeInvites((cur) => (cur === undefined ? list : cur))).catch(() => {});
  }, [meId]);
  // Belge incelemesi durumu (sunucu kurulmadıysa null → satır görünmez)
  const loadVerify = useCallback(() => { loadVerification().then(setVerification).catch(() => setVerification(null)); }, []);
  useEffect(() => { if (meId) loadVerify(); }, [meId, loadVerify]);
  // Anket uzman bilgisini beklemeden, girişle birlikte okunur ("Moyo Mercek: G2"; ekran yine uzman okununca açılır). Yasal onay
  // uzmanı bekler: kayıtta onaylananları sunucuya yazar, uzman olmayan hesapta yazılmasın
  useEffect(() => {
    if (!userId) return;
    surveyAnswered().then((a) => setSurvey(a === false ? 'show' : 'hidden'));
  }, [userId]);
  useEffect(() => { if (meId) startFlags(meId).then(setStart); }, [meId]);
  // danışandan dönünce Başlarken yeniden okunur (rapor açıldı mı)
  useEffect(() => { if (meId && !selected) startFlags(meId).then(setStart); }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const sample = useMemo(() => (sampleOpen ? sampleClient(isoDate(new Date())) : null), [sampleOpen]);
  const openSample = (tab?: Tab) => {
    setSettings(false);
    setSampleStarter(false);
    resetSampleTraining();
    setSampleOpen(true);
    setSampleTab(tab ?? homeTab);
    setTourStep(tab ? null : 0);
    track('sample.open');
    if (meId) markSampleSeen(meId);
    setStart((s) => (s ? { ...s, sampleSeen: true } : s));
  };
  // Örnek aile turu olmadan, başında "Bu bir örnek aile" kartıyla (açılışta ve çekmeceden; danışan yokken)
  const openSampleQuiet = () => {
    setSettings(false); setCalendar(null); setLibrary(false); setSelected(null); setPlans(false);
    resetSampleTraining();
    setSampleOpen(true);
    setSampleTab(homeTab);
    setTourStep(null);
    setSampleStarter(true);
    track('sample.open');
    if (meId) markSampleSeen(meId);
    setStart((s) => (s ? { ...s, sampleSeen: true } : s));
  };
  // Başlarken: gerçek duruma göre beş adım; "İlk hedefi ekle / Aileye gönder / İlk raporu aç" uygun ilk danışanı açar
  const clientList = state.kind === 'ready' ? state.clients : [];
  const attRows = Object.values(attention ?? {});
  const progressOf = (f: StartFlags): StartProgress => ({
    sampleSeen: f.sampleSeen, invited: inviteCount > 0 || clientList.length > 0, hasClient: clientList.length > 0,
    planned: planOn ? attRows.some((a) => a.goals_active > 0 || !!a.plan_published_at) : trainStat.any,
    published: planOn ? attRows.some((a) => !!a.plan_published_at) : trainStat.active, report: f.report,
  });
  const openFirst = (step: 'plan' | 'publish' | 'report') => {
    const att = (c: Client) => attention?.[c.link_id];
    const pick = step === 'plan' ? clientList.find((c) => !att(c)?.goals_active)
      : step === 'publish' ? clientList.find((c) => (att(c)?.plan_unsent ?? 0) + (att(c)?.drafts ?? 0) > 0) : undefined;
    const c = pick ?? clientList[0];
    if (!c) return;
    track('start.step', { step });
    setSelected({ client: c, tab: step === 'report' ? 'report' : planOn ? 'goals' : trainingOn ? 'training' : 'routine', key: Date.now() });
  };
  // "Nasıl kullanılır?" turunun sonu › "Örnek aileyle dene": tur kapanır, örnek aile turu açılır (iOS'ta pencere kapanınca)
  const afterTour = (f: () => void) => { setHelp(false); if (Platform.OS === 'ios') setTimeout(f, 450); else f(); };
  const inviteFirst = () => {
    requested.current = true;
    setSampleStarter(false);
    setSampleOpen(false);
    setTourStep(null);
    setSettings(false);
    setInviteOpenCode(null);
    setInviteOpenKey(Date.now());
  };
  // Davet gönderildi ve pencere kapandı: bayrak açıksa ve bildirim izni henüz sorulmadıysa önce kendi açıklamamız (iOS'ta pencere kapanınca)
  const afterInvite = async () => {
    if (!nudgesOn || !userId || !(await primerDue(userId))) return;
    setTimeout(() => setPrimer(true), Platform.OS === 'ios' ? 500 : 0);
  };
  // Açılışta ve ön plana gelince (en çok 10 dakikada bir) onay bekleyen yasal metin; kayıtta onaylananlar sessizce kaydedilir
  const signedLegal = session?.user.user_metadata?.legal;
  useEffect(() => {
    if (!meId) return;
    const check = () => {
      legalAt.current = Date.now();
      legalPending(signedLegal).catch(() => null).then((p) => setLegal((cur) => (p === null && cur !== 'unknown' ? cur : p)));
    };
    check();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && Date.now() - legalAt.current > 10 * 60e3) check(); });
    return () => sub.remove();
  }, [meId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Android, "Sistem" görünümü: telefonun açık / koyu ayarı yalnız listede alınır (ekran yeniden kurulur, açık form silinmesin)
  const schemeKey = useSchemeKey();
  const onList = !selected && !settings && !calendar && !library && !plans;
  useEffect(() => {
    if (!onList) return;
    followSystem();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') followSystem(); });
    return () => sub.remove();
  }, [onList]);
  // Açılış (kullanıcı kararları 7 Aralık 2026, K1 → A, K2 → E1): kapılar (yasal onay, ödeme duvarı, anket) geçilince bir kez;
  // çalışma alanı değişince HomeScreen baştan kurulduğu için yeniden. Bildirim, ödeme dönüşü ya da kullanıcı başka bir ekran
  // istediyse uygulanmaz. Telefonda / iPad görünümünde: son açılan danışan → tek danışan → liste → örnek aile (turu olmadan).
  // Web Danışanlar'la açılır. İlk girişte danışan yoksa örnek aile turu eskisi gibi kendiliğinden başlar (her düzende).
  const [landed, setLanded] = useState(false);   // açılış kararı verildi: öncesinde görünen Danışanlar sayılmaz
  const gatesOk = state.kind === 'ready' && hasAccess(state.me) && survey === 'hidden' && legal !== 'unknown' && !(Array.isArray(legal) && legal.length > 0);
  useEffect(() => {
    if (!gatesOk || launched.current || state.kind !== 'ready' || !meId) return;
    launched.current = true;
    const { me, clients } = state;
    (async () => {
      const [seen, last, rec] = await Promise.all([
        onboardingSeen(meId), readLast(AsyncStorage, meId, me.clinic_id), readRecent(AsyncStorage, meId, me.clinic_id),
      ]);
      recentRef.current = mergeRecent(recentRef.current, rec);   // bildirimle açılan danışan bu arada yazılmış olabilir
      setRecent(recentRef.current);
      if (skipGuide.current || requested.current) return;     // anketten davet / paket seçildi ya da başka ekran istendi
      if (!seen) {
        // İlk giriş (kullanıcı isteği 3 Kasım 2026): bilgilendirme örnek aile üzerinde, yaptırarak (tur)
        markOnboardingSeen(meId);
        if (clients.length === 0) { openSample(); track('launch.open', { to: 'sample' }); return; }
      }
      if (desktop) return;
      const l = pickLaunch(clients, last);
      track('launch.open', { to: l.to });
      if (l.to === 'client') setSelected({ client: l.client, tab: homeTab, key: Date.now() });
      else if (l.to === 'sample') openSampleQuiet();
    })().finally(() => setLanded(true));
  }, [gatesOk]); // eslint-disable-line react-hooks/exhaustive-deps
  // Açılışta açılacak danışanın verisi kapılar (yasal onay, anket) beklenirken okunmaya başlar ("Moyo Mercek: G2"): sayfa açılınca
  // hazır olur. Karar yukarıdaki açılışla aynı (pickLaunch); açılış başka yere giderse okunan veri yalnız bellekte kalır.
  const prefetched = useRef(false);
  useEffect(() => {
    if (prefetched.current || desktop || state.kind !== 'ready' || !meId || !state.clients.length) return;
    prefetched.current = true;
    const { me, clients } = state;
    readLast(AsyncStorage, meId, me.clinic_id).then((last) => {
      const l = pickLaunch(clients, last);
      if (l.to === 'client' && !requested.current) prefetchClient(l.client);
    }).catch(() => {});
  }, [state, meId, desktop]);
  // Gerçek bir danışanın sayfası açıldı (pano, bildirim, takvim, çekmece): son açılan + Hızlı erişim sırası
  useEffect(() => {
    if (!selected || !meId || state.kind !== 'ready') return;
    saveOpened(AsyncStorage, meId, state.me.clinic_id, selected.client.link_id, recentRef.current).then((r) => { recentRef.current = r; setRecent(r); });
  }, [selected?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  // Anket bitti: davet ya da paket seçildiyse rehber bu açılışta gösterilmez (danışan yoksa sonraki açılışta gelir)
  const finishSurvey = (action: SurveyAction) => {
    if (action === 'invite' || action === 'plans') skipGuide.current = true;
    setSurvey('hidden');
    if (action === 'invite') { setInviteOpenCode(null); setInviteOpenKey(Date.now()); }
    if (action === 'plans') setPlans(true);
    if (action === 'joined') load();
  };
  // Açık kalmış uzman olmayan oturum (ör. ParentApp hesabı): kapatılır, kayıt ekranı açılır
  useEffect(() => { if (state.kind === 'not_clinician') rejectAccount(); }, [state.kind, rejectAccount]);

  // Bildirime dokununca ilgili danışan ve sekme. Danışan listede yoksa (yeni paylaşım) liste yenilenip tekrar aranır.
  const openTarget = useCallback(async (n: Pick<AppNotification, 'kind' | 'data' | 'childId'>) => {
    requested.current = true;
    setBell(false);
    setDrawer(false);
    setSampleStarter(false);
    // hangi sekme ya da ekran açıksa (Takvim, Kütüphane, Ayarlar, Üyelik) kapanır: hedef her yerden açılır
    setSettings(false);
    setLibrary(false);
    if (calendarOpen.current) refreshToday();   // takvimden çıkılıyor: ana ekrandaki "bugün" satırı yenilenir (Geri ve alt menü gibi)
    setCalendar(null);
    setPlans(false);
    setSampleOpen(false);
    setTourStep(null);
    const cur = stateRef.current;
    const target = (n.data as { clinic_id?: string } | null)?.clinic_id;
    if (target && cur.kind === 'ready' && cur.me.workspaces !== undefined && target !== cur.me.clinic_id) { ws.switchTo(target, n); return; }
    // Hatırlatma (cihaz içi lib/nudges.ts ya da sunucu motoru, ikisi de kind 'nudge', aynı data.nudge türleri): davet türleri
    // davet penceresini, eğitim türleri o danışanın Ebeveyn Eğitimi'ni, deneme üyelik ekranını açar (nudgeCore.nudgeTarget)
    if (n.kind === 'nudge') {
      const { type, code, linkId } = nudgeTarget(n.data);
      setSelected(null);
      if (type === 'trial_ending') { setPlans(true); return; }
      if (type === 'invite_none' || type === 'invite_expiring') { setInviteOpenCode(code); setInviteOpenKey(Date.now()); return; }
      if (!linkId) return;
      let st = stateRef.current;
      let c = st.kind === 'ready' ? st.clients.find((x) => x.link_id === linkId) : undefined;
      if (!c) { st = await load(); c = st.kind === 'ready' ? st.clients.find((x) => x.link_id === linkId) : undefined; }
      if (c) setSelected({ client: c, tab: 'training', key: Date.now() });
      return;
    }
    if (n.kind === 'team_request') { setSelected(null); load(); setReqKey((k) => k + 1); return; }
    if (n.kind === 'team_removed' || n.kind === 'team_left' || n.kind === 'team_request_declined') { setSelected(null); load(); return; }
    if (n.kind === 'team_joined') { setSelected(null); load(); return; }
    if (n.kind.startsWith('session_')) { setSelected(null); setCalendar({ sessionId: (n.data as { session_id?: string } | null)?.session_id ?? null, key: Date.now() }); return; }
    if (n.kind === 'kvkk_answered') { setSelected(null); setLegalOpen('kvkk'); return; }
    // bayrak sonradan kapatıldıysa eski bildirim sayfayı açmaz (kapalıyken hiçbir şey görünmez)
    if (n.kind.startsWith('verification_')) {
      setSelected(null);
      loadVerification().then((v) => { setVerification(v); if (v?.enabled) setVerify(true); }).catch(() => setVerification(null));
      return;
    }
    // davet bildirimleri: ana ekrandaki davet listesi yenilenir
    if (n.kind === 'invite_claimed' || n.kind === 'invite_expired' || n.kind === 'invite_declined') { setSelected(null); setCalendar(null); setLibrary(false); openAccount('invites'); setInvitesKey((k) => k + 1); return; }   // Davetlerim Hesap'ta (Moyo Mercek: 16)
    // invite_child_updated: ebeveynin düzelttiği çocuk, danışan olarak açılır (aşağıda)
    const ids = notificationChildren(n);
    if (!ids.length) return;
    let st = stateRef.current;
    let c = st.kind === 'ready' ? st.clients.find((x) => ids.includes(x.child_id)) : undefined;
    // Paylaşım bitti bildirimi: eldeki liste bayat olabilir, bitmiş paylaşımın sayfası açılmaz (aile yeniden paylaştıysa açılır)
    const ended = n.kind === 'clinic_revoked';
    const wasOpen = !!c && selectedRef.current?.client.link_id === c.link_id;
    if (!c || ended) {
      st = await load();
      c = st.kind === 'ready' ? st.clients.find((x) => ids.includes(x.child_id)) : undefined;
    }
    if (!c) {
      if (st.kind === 'loading') { pending.current = n; return; }
      if (ended && wasOpen) return;   // açık sayfa kapanırken "Danışan artık listende değil" zaten yazıldı
      Alert.alert('Danışan bulunamadı', n.kind === 'clinic_revoked'
        ? 'Aile bu paylaşımı durdurdu; çocuğun verisine artık erişilemez.'
        : 'Bu çocuğun paylaşımı artık etkin değil.');
      return;
    }
    setSelected({ client: c, tab: notificationTab(n.kind), key: Date.now(), focus: focusFromNotification(n, c.child_id) });
  }, [load, ws, refreshToday]);

  // Telefon bildirimine dokunma (uygulama kapalıyken de)
  useEffect(() => onNotificationTap((data) => {
    const n = { kind: String(data.kind ?? ''), data, childId: typeof data.child_id === 'string' ? data.child_id : undefined };
    if (n.kind === 'nudge') {
      track('nudge.open', { type: String(data.nudge ?? '') });
      if (userId) markNudgeOpened(userId, String(data.id ?? ''));
    }
    if (stateRef.current.kind === 'ready') openTarget(n);
    else pending.current = n;
  }), [openTarget, userId]);
  useEffect(() => {
    // Yasal onay ve anket okunmadan açılmaz: danışan bir an görünüp onay ekranına düşüyor, bildirimi okunmuş sayılıyordu
    if (state.kind !== 'ready' || legal === 'unknown' || survey === 'unknown') return;
    const moved = ws.takePending();           // alan değiştiren bildirim, yeni alanda açılır
    if (moved) { openTarget({ kind: moved.kind, data: moved.data as AppNotification['data'], childId: moved.childId ?? undefined }); return; }
    if (pending.current) {
      const n = pending.current;
      pending.current = null;
      openTarget(n);
    }
  }, [state, openTarget, ws, legal, survey]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const logout = async () => {
    // Çıkmadan önce bekleyen kullanım olayları gönderilir (bildirim anahtarını signOut siler)
    await flush().catch(() => {});
    if (userId) await clearNudges(userId);   // bu cihazda planlı hatırlatma kalmasın
    signOut();
  };
  // Metin hukuk/50 §5.2 (lib/accountDelete.ts): sunucu "ailenin kayıtları ailede kalır" kuralını uyguluyorsa yeni metin
  const removeAccount = async () => {
    const kind = state.kind === 'ready' && state.team.length <= 1 ? 'solo' : state.kind === 'ready' && state.me.role === 'owner' ? 'owner' : 'member';
    const keeps = kind === 'solo' ? await familyKeepsRecords() : false;
    // Son adım şifre (ortak akislar.md 28): uyarı onaylanınca şifre penceresi; silme ancak şifre doğruysa (iOS'ta uyarı kapanınca açılır)
    Alert.alert('Hesabın silinsin mi?', deleteAccountText(kind, keeps, trainingOn), [{ text: 'Vazgeç', style: 'cancel' }, {
      text: 'Devam et', style: 'destructive', onPress: () => { setTimeout(() => setDeleteAsk(true), Platform.OS === 'ios' ? 350 : 0); },
    }]);
  };
  // Google / Apple ile doğrulamadan dönüldü (web'de sayfa yeniden yüklenir): aynı kişiyse silme penceresi sürer, değilse hiçbir şey silinmez
  useEffect(() => {
    if (!userId) return;
    takeDeleteAsk(userId).then((r) => { if (r === 'ok') setDeleteAsk(true); else if (r === 'other') {
      Alert.alert('Başka bir hesap seçtin', OTHER_SOCIAL);
      cancelGoogle();   // yeni açılmış yarım kayıt varsa sunucu siler; rolü olan hesaba dokunmaz, oturum kapanır
    } });
  }, [userId, cancelGoogle]);
  const appleHere = Platform.OS === 'ios' && hasProvider(session?.user, 'apple');
  // Şifre doğrulandıktan sonra (DeleteAccountDialog): hata atarsa pencere metni gösterir
  const eraseAccount = async (appleCode?: string) => {
    await flush().catch(() => {});
    await unregisterPush().catch(() => {});
    if (userId) await clearNudges(userId);
    // Başka sekmede hesap değişmiş olabilir: yalnız bu ekrandaki (doğrulanan) hesap silinir
    const { data: now } = await supabase.auth.getSession();
    if (!userId || now.session?.user.id !== userId) throw new Error('Açık hesap değişmiş. Sayfayı yenileyip yeniden dene.');
    // Apple, hesap silinince izninin de kaldırılmasını ister; olmazsa silme yine sürer
    if (appleCode) await supabase.functions.invoke('apple-revoke', { body: { app: 'com.clinicapp.uzman', code: appleCode } }).catch(() => {});
    await deleteAccount();
    await supabase.auth.signOut({ scope: 'local' });
  };
  const legalOn = Array.isArray(legal);
  const accountLinks = (
    <View style={styles.accountLinks}>
      {legalOn && <Pressable onPress={() => setLegalOpen('docs')} hitSlop={8}><Text style={styles.link}>Yasal ve gizlilik</Text></Pressable>}
      {state.kind === 'ready' && (state.me.workspaces ?? 1) > 1 && (
        <Pressable onPress={() => setWsOpen(true)} hitSlop={8}><Text style={styles.link}>Hesap değiştir</Text></Pressable>
      )}
      <Pressable onPress={logout} hitSlop={8}><Text style={styles.link}>Çıkış yap</Text></Pressable>
      <Pressable onPress={removeAccount} hitSlop={8}><Text style={[styles.link, { color: colors.danger }]}>Hesabı sil</Text></Pressable>
    </View>
  );
  const wsSheet = state.kind === 'ready' && state.me.workspaces !== undefined
    ? <WorkspaceSheet visible={wsOpen} me={state.me} onClose={() => setWsOpen(false)} /> : null;
  // Kabul edilen istek: bireysel alanda henüz danışan yoksa doğrudan o kliniğe geçilir, varsa sorulur
  const afterAccept = (r: { clinic_id: string; clinic: string }) => {
    if (state.kind !== 'ready') return;
    if (state.clients.length === 0) { ws.switchTo(r.clinic_id); return; }
    load();
    Alert.alert(`${r.clinic} ekibine katıldın`, 'Kliniğin danışanları ayrı bir ekip hesabında. Şimdi o hesaba geçilsin mi?', [
      { text: 'Sonra', style: 'cancel' }, { text: 'Geç', onPress: () => ws.switchTo(r.clinic_id) },
    ]);
  };
  // Yeniden onay ve üyelik ekranlarından da açılır (hukuk/50 bölüm 2: onay beklerken yasal metinler ve KVKK başvurusu açık)
  const legalSheets = (
    <>
      <LegalSheet visible={!!legalOpen} initial={legalOpen || 'docs'} email={session?.user.email ?? ''} onClose={() => setLegalOpen(false)} />
    </>
  );

  // Kabuk (yeni görünüm, 7 Aralık 2026): ekran seçimi bir işlevde; çekmece / panel hepsinin çevresinde, ağaçta aynı yerde durur.
  // `nav` çizilen üst düzey ekran ('client': danışan ya da örnek aile sayfası). Üyelik, yasal onay, anket ve yüklemede null: kabuk yok.
  let nav = null as NavKey | 'client' | null;
  let area = 'clients';   // hata kaydındaki ekran adı (lib/errorLog.ts); danışan sayfası kendi bölümünü yazar
  const renderScreen = () => {
  if (state.kind === 'ready' && Array.isArray(legal) && legal.length > 0) {
    area = 'onboarding';
    return <><LegalUpdateScreen docs={legal} onDone={setLegal} footer={accountLinks} />{legalSheets}{wsSheet}</>;
  }

  // Deneme/üyelik bitti (ya da Bireysel pakette ekip üyesi): panel yerine üyelik ekranı
  if (state.kind === 'ready' && !hasAccess(state.me)) {
    area = 'membership';
    return <><MembershipScreen me={state.me} blocking onChanged={load} footer={accountLinks} />{legalSheets}{wsSheet}</>;
  }
  if (state.kind === 'ready' && survey === 'show' && legal !== 'unknown') {
    area = 'onboarding';
    return <WelcomeSurvey me={state.me} onFinish={finishSurvey} />;
  }
  if (plans && state.kind === 'ready') {
    area = 'membership';
    return (
      <>
        {/* Ayarlar'dan açılan üyelik ekranında hesap bağlantıları yok (Moyo Mercek 9.4: "ekran sade olsun"); ödeme duvarında kalır */}
        <MembershipScreen me={state.me} reason={plansReason} onClose={() => { setPlans(false); load(); }} onChanged={load}
          onHelp={() => { setPlans(false); load(); setHelp(true); }} />
        {legalSheets}
      </>
    );
  }

  if (sample && state.kind === 'ready') {
    nav = 'client';
    const screen = (
      <ClientScreen
        client={sample.client} me={state.me} sample={sample.data} initialTab={tourStep !== null ? tour[tourStep].tab : sampleTab}
        focusTab={tourStep !== null ? tour[tourStep].tab : undefined}
        onBack={() => { setSampleOpen(false); setTourStep(null); setSampleStarter(false); }}
        onRevoked={() => setSampleOpen(false)}
        starter={sampleStarter && tourStep === null ? {
          onInvite: inviteFirst,
          onTour: () => { setSampleStarter(false); setTourStep(0); },
        } : undefined}
        onOpenNotification={openTarget}
        overlay={tourStep !== null ? <CoachOverlay finalLabel="İlk aileni davet et" /> : undefined}
      />
    );
    // sağlayıcı tur kapalıyken de sarar: ağaç değişmez, örnekte yapılanlar tur kapanınca kaybolmaz
    return (
      <CoachProvider steps={tour} index={tourStep}
        onIndex={(i) => { if (i >= tour.length) setTourStep(null); else { setTourStep(i); track('sample.tour_step', { step: tour[i].key }); } }}
        onClose={(i) => { setTourStep(null); track('sample.tour', { step: tour[i]?.key ?? i }); }}
        onFinish={() => { track('sample.tour_done'); inviteFirst(); }}>
        {screen}
      </CoachProvider>
    );
  }

  if (library && trainingOn && state.kind === 'ready') {
    nav = 'library';
    return (
      <LibraryScreen me={state.me} clients={state.clients} onBack={() => setLibrary(false)}
        onOpenTraining={(c) => { setLibrary(false); setSelected({ client: c, tab: 'training', key: Date.now() }); }} />
    );
  }

  if (calendar && state.kind === 'ready') {
    nav = 'calendar';
    return (
      <CalendarScreen me={state.me} team={state.team} clients={state.clients} initialSessionId={calendar.sessionId} openKey={calendar.key}
        onBack={() => { setCalendar(null); refreshToday(); }}
        onOpenClient={(c, tab) => { setCalendar(null); setSelected({ client: c, tab, key: Date.now() }); }} />
    );
  }

  if (settings && state.kind === 'ready') {
    nav = 'settings';
    return (
      <>
        <SettingsScreen
          key={settings.key} initialPage={settings.page} invites={nudgeInvites} onInvites={setNudgeInvites}
          onPage={(page) => setSettings((s) => s && { ...s, page })}
          me={state.me} team={state.team} clients={state.clients} email={session?.user.email ?? ''}
          solo={state.me.personal ?? isSolo(state.me, state.team, session?.user.user_metadata?.practice)}
          onLeft={() => { setSettings(false); ws.switchTo(null); }}
          verified={!!verification?.verified_at} legalOn={Array.isArray(legal)}
          onBack={() => setSettings(false)} onChanged={load} onPlans={() => setPlans(true)}
          onOpenClient={(c) => { setSettings(false); setSelected({ client: c, tab: homeTab, key: Date.now() }); }}
          onSample={() => openSample()}
          onLegal={() => setLegalOpen('docs')}
          nudges={nudgesOn}
          onGuide={() => { setSettings(false); setHelp(true); }}
          onLogout={logout} onDelete={removeAccount}
        />
        {legalSheets}
      </>
    );
  }

  if (selected && state.kind === 'ready') {
    nav = 'client';
    return (
      <ClientScreen
        key={selected.key}
        client={selected.client} me={state.me} team={state.team} initialTab={selected.tab} initialFocus={selected.focus ?? null}
        clients={state.clients}
        onSwitch={(c, tab) => setSelected({ client: c, tab, key: Date.now() })}
        onTeamChanged={async () => {
          const st = await load();
          const c = st.kind === 'ready' ? st.clients.find((x) => x.link_id === selected.client.link_id) : undefined;
          if (c) setSelected((s) => (s ? { ...s, client: c } : s));
          else setSelected(null);
        }}
        onBack={() => { setSelected(null); load(); }}
        onRevoked={() => { setSelected(null); load(); }}
        onOpenNotification={openTarget}
      />
    );
  }

  const pageReady = state.kind === 'ready' && survey !== 'unknown' && legal !== 'unknown';
  if (pageReady) nav = 'clients';
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.scroll, desktop && styles.scrollWide]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        <View style={[styles.column, desktop && styles.columnWide]}>
          {/* Üst çubuk (yeni görünüm): solda menü düğmesi (yalnız dar düzende), sağda zil; altında sayfa başlığı.
              Hesap, hesap seçici, Takvim / Kütüphane / Ekip satırları ve alt bağlantılar çekmecede, panelde ve Hesap'ta. */}
          {!desktop && (
            <View style={styles.topBar}>
              <MenuButton />
              <View style={{ flex: 1 }} />
              {state.kind === 'ready' ? <Bell count={unread} onPress={() => setBell(true)} /> : (
                <Pressable onPress={logout} accessibilityRole="button" accessibilityLabel="Çıkış yap" hitSlop={8} style={styles.iconBtn}>
                  <Ionicons name="log-out-outline" size={20} color={colors.ink} />
                </Pressable>
              )}
            </View>
          )}
          <View style={[styles.titleRow, desktop && { marginTop: 0 }]}>
            <Text style={[styles.title, desktop && styles.titleWide]} accessibilityRole="header">Danışanlar</Text>
            {desktop && state.kind === 'ready' && <Bell count={unread} onPress={() => setBell(true)} />}
            {desktop && state.kind !== 'ready' && (
              <Pressable onPress={logout} accessibilityRole="button" accessibilityLabel="Çıkış yap" hitSlop={8} style={styles.iconBtn}>
                <Ionicons name="log-out-outline" size={20} color={colors.ink} />
              </Pressable>
            )}
          </View>

          {(state.kind === 'loading' || state.kind === 'not_clinician' || (state.kind === 'ready' && (survey === 'unknown' || legal === 'unknown'))) && <ActivityIndicator color={colors.ink} style={{ marginTop: 40 }} />}
          {state.kind === 'not_installed' && (
            <Notice icon="construct-outline" text="Klinik veritabanı henüz kurulmadı. Klinik SQL'i Supabase'e uygulanınca bu panel açılır." />
          )}
          {state.kind === 'error' && <Notice icon="alert-circle-outline" text={`Yüklenemedi: ${state.message}`} />}

          <ConfigBanner />
          {state.kind === 'ready' && pageReady && (
            <>
              <TeamRequestsCard me={state.me} reloadKey={reqKey} onAccepted={afterAccept} />
              {cancelFlow && state.me.role === 'owner' && !!storeSub?.billingIssueAt && (
                <BillingBanner compact solo={(packageOfProduct(storeSub.productId) ?? state.me.plan) === 'solo'}
                  onFix={async () => { track('membership.billing_fix'); await openAppleSubscriptions(state.me.id); refreshStoreSub(true); load(); }} />
              )}
              {!!verification?.enabled && <VerificationRow v={verification} onOpen={() => setVerify(true)} />}
              {start && !start.hidden && startDone(progressOf(start), startMode) < startTotal(startMode) && (
                <StartCard progress={progressOf(start)} mode={startMode} userId={meId} onSample={() => openSample()} onInvite={inviteFirst}
                  onPlan={() => openFirst('plan')} onPublish={() => openFirst('publish')} onReport={() => openFirst('report')}
                  onHide={() => { if (meId) hideStart(meId); setStart((s) => (s ? { ...s, hidden: true } : s)); track('start.hide', { done: startDone(progressOf(start), startMode) }); }} />
              )}
              <ClientBoard clients={state.clients} unread={unreadByChild} me={state.me} team={state.team} onAttention={setAttention}
                headerAction={state.clients.length > 0 ? (
                  <Pressable onPress={() => requestInvite('header')} accessibilityRole="button" accessibilityLabel="Aileyi davet et" hitSlop={6}
                    style={({ pressed }) => [styles.inviteBtn, pressed && { opacity: 0.8 }]}>
                    <Ionicons name="person-add" size={18} color={colors.onInk} />
                  </Pressable>
                ) : undefined}
                belowHeader={state.clients.length > 0 ? (
                  <InvitesCard part="invite" compact onOpenList={() => openAccount('invites')} me={state.me} team={state.team} reloadKey={invitesKey}
                    canInvite={planStatus?.can_invite !== false} onPremium={() => setPlans(true, FAMILY_LIMIT_TEXT)} openKey={inviteOpenKey} openCode={inviteOpenCode} onChanged={refresh} onCount={setInviteCount}
                    onItems={setNudgeInvites} onInviteSent={afterInvite} />
                ) : undefined}
                locked={planStatus?.locked ?? []} onLocked={() => setPlans(true, `Kilitli aileler ${PRO.ins} açılır. Verileri silinmedi.`)}
                plan={planOn} training={trainingOn} onTraining={setTrainStat} onTrainings={setNudgeTrainings}
                onOpen={(c) => openClient(c)} />
              {/* örnek aile listenin altında kendi satırında: ilk açılıştan sonra 30 gün ya da × ile kaldırılana dek */}
              {(state.clients.length === 0 || !!start?.sampleRow) && (
                <SampleRow onOpen={() => openSample()} onHide={state.clients.length === 0 ? undefined : () => {
                  if (meId) hideSample(meId);
                  setStart((s) => (s ? { ...s, sampleRow: false } : s));
                  track('sample.hide');
                }} />
              )}
              {/* danışanı olmayan hesapta büyük davet kartı kalır; danışan varsa davet başlıktaki yuvarlak düğmeden */}
              {state.clients.length === 0 && (
              <InvitesCard part="invite" onOpenList={() => openAccount('invites')} me={state.me} team={state.team} reloadKey={invitesKey}
                canInvite={planStatus?.can_invite !== false} onPremium={() => setPlans(true, FAMILY_LIMIT_TEXT)} openKey={inviteOpenKey} openCode={inviteOpenCode} onChanged={refresh} onCount={setInviteCount}
                onItems={setNudgeInvites} onInviteSent={afterInvite} />
              )}
            </>
          )}
        </View>
      </ScrollView>
      <VerificationSheet visible={verify} onClose={() => { setVerify(false); loadVerify(); }} />
      {legalSheets}
      {wsSheet}
      {!!userId && <NudgePrimer visible={primer} userId={userId} onClose={() => setPrimer(false)} />}
    </SafeAreaView>
  );
  };

  // ---- Kabuk: gezinme işlevleri (çekmece, panel) ----
  // Üst düzey ekrana geç; danışan / örnek aile / üyelik ekranı kapanır
  const goTo = (to: NavKey) => {
    requested.current = true;
    setDrawer(false);
    if (calendar && to !== 'calendar') refreshToday();     // takvimden çıkarken "bugün" notu yenilenir
    setSelected(null);
    setSampleOpen(false); setTourStep(null); setSampleStarter(false);
    setPlans(false);
    setLibrary(to === 'library');
    setCalendar(to === 'calendar' ? (calendar ?? {}) : null);
    // Hesap'ın alt sayfasındayken yeniden Hesap seçilirse Hesap'ın başına dönülür
    setSettings(to === 'settings' ? { page: null, key: Date.now() } : false);
  };
  function openClient(c: Client, tab: Tab = homeTab) {
    requested.current = true;
    setDrawer(false);
    if (calendar) refreshToday();
    setSettings(false); setCalendar(null); setLibrary(false); setPlans(false);
    setSampleOpen(false); setTourStep(null); setSampleStarter(false);
    setSelected({ client: c, tab, key: Date.now() });
  }
  // "Aileyi davet et" (çekmece, Danışanlar başlığı): Danışanlar'a geçilir, davet penceresi var olan yolla açılır.
  // Ücretsiz planın aile sınırı doluysa önce sınır uyarısı (Moyo Mercek: 8).
  function requestInvite(from: 'header' | 'drawer') {
    if (from === 'drawer') goTo('clients');
    if (planStatus?.can_invite === false) {
      track('plan.family_limit', { from });
      Alert.alert(FAMILY_LIMIT_TITLE, FAMILY_LIMIT_TEXT, [{ text: 'Vazgeç', style: 'cancel' }, { text: `${PRO.acc} gör`, onPress: () => setPlans(true, FAMILY_LIMIT_TEXT) }]);
      return;
    }
    setInviteOpenCode(null); setInviteOpenKey(Date.now()); track(from === 'header' ? 'invite.header' : 'invite.drawer');
  }

  // Sayfayı seçen kod da korunur: `nav` burada belirlenir, hata sınırın içinde yeniden atılır (menü ayakta kalır)
  let page: ReactNode = null;
  let failed: { e: unknown } | null = null;
  try { page = renderScreen(); } catch (e) { failed = { e }; }
  if (nav !== 'client') { markScreen(nav ?? area); markSample(false); }
  // Ekran sayımı (ortak akislar.md 9.2); danışan sayfası ve üyelik kendi sayımını yazar, yüklenirken yazılmaz
  const counted = nav === 'clients' && !landed ? null : nav && nav !== 'client' ? NAV_SCREENS[nav] : area === 'onboarding' ? NAV_SCREENS.onboarding : null;
  useEffect(() => { if (counted) trackScreen(counted); }, [counted]);
  const ready2 = state.kind === 'ready' ? state : null;
  const currentLink = nav === 'client' && selected ? selected.client.link_id : null;
  const screen = <ScreenGuard resetKey={`${nav}:${currentLink}`}>{failed ? <Rethrow error={failed.e} /> : page}</ScreenGuard>;   // ekran hata verirse menü çalışır
  // "Ebeveynden yeni" (pano) + okunmamış bildirim: çekmecede / panelde nokta, menü düğmesinde başka danışan için nokta
  const seenMap = meId ? peekSeen(meId) : {};
  const now = new Date();
  const isNew = (c: Client) => (unreadByChild[c.child_id] ?? 0) > 0
    || (!!attention?.[c.link_id] && reasonsFor(attention[c.link_id], seenMap[c.link_id], c.consent_at, now).some((r) => r.family));
  const liveToday = (todaySessions ?? []).filter((x) => !isClosed(x.status) && x.status !== 'offered').length;
  const pendingInvites = nudgeInvites ? nudgeInvites.filter((i) => ['sent', 'opened', 'claimed'].includes(i.status)).length : null;
  const solo = !!ready2 && (ready2.me.personal ?? isSolo(ready2.me, ready2.team, session?.user.user_metadata?.practice));
  const menu: NavModel | null = ready2 ? {
    current: nav === 'client' ? null : nav,
    clientCount: ready2.clients.length,
    todayNote: liveToday > 0 ? `Bugün ${liveToday} seans` : 'Bugün yok',
    training: trainingOn,
    quick: quickOrder(ready2.clients, recent).map((c) => ({
      id: c.link_id, name: c.child_name, initials: initialsOf(c.child_name), current: c.link_id === currentLink, dot: isNew(c),
      onPress: () => { track('drawer.go', { to: 'client' }); openClient(c); },
    })),
    quickOpen,
    toggleQuick: () => {
      const next = !quickOpen;
      setQuickOpen(next);
      AsyncStorage.setItem(QUICK_KEY, next ? '1' : '0').catch(() => {});
      track('drawer.quick', { open: next });
    },
    sample: ready2.clients.length === 0 ? {
      current: nav === 'client' && !!sample,
      onPress: () => { track('drawer.go', { to: 'sample' }); setDrawer(false); openSampleQuiet(); },
    } : null,
    inviteNote: pendingInvites ? `${pendingInvites} bekliyor` : null,
    name: ready2.me.name,
    initials: initialsOf(ready2.me.name),
    accountLine: `${ready2.me.personal || solo ? PERSONAL_LABEL : ready2.me.clinic} · ${billingStatus(ready2.me) === 'free' ? 'Ücretsiz' : packageName(ready2.me)}`,
    go: (to) => { track('drawer.go', { to }); goTo(to); },
    search: () => { track('drawer.go', { to: 'search' }); goTo('clients'); },
    invite: () => { track('drawer.go', { to: 'invite' }); requestInvite('drawer'); },
    invites: () => { track('drawer.go', { to: 'invites' }); goTo('settings'); openAccount('invites'); },
    help: () => { track('drawer.go', { to: 'help' }); setDrawer(false); setHelp(true); },
  } : null;
  const shellOn = nav !== null && !!menu;
  const shell: ShellValue = {
    phone: !desktop,
    openMenu: () => { setDrawer(true); track('drawer.open'); },
    dot: !!ready2 && ready2.clients.some((c) => c.link_id !== currentLink && isNew(c)),
  };
  // Dar pencerede (iPad dikey "Web görünümü", yan yana pencere) panel simge şeridi olarak gelir: içerik sıkışmasın.
  // Kullanıcı yine açabilir; bu seçim saklanmaz, geniş penceredeki tercih (PANEL_KEY) değişmez.
  const panelNarrow = windowWidth < PANEL_AUTO_RAIL;
  const panelShown = panelNarrow ? panelPeek : panelOpen;
  const panelW = panelShown ? PANEL_OPEN : PANEL_RAIL;
  const togglePanel = () => {
    const next = !panelShown;
    if (panelNarrow) setPanelPeek(next);
    else { setPanelOpen(next); AsyncStorage.setItem(PANEL_KEY, next ? '1' : '0').catch(() => {}); }
    track('panel.toggle', { open: next });
  };
  // Boyut değişince yalnız menü değişir; açık formların üst bileşenleri sabit kalır.
  const body = !shellOn ? screen : (
    <AppDrawer open={!desktop && drawer} onClose={() => setDrawer(false)} menu={menu!}
      panel={desktop ? <SidePanel menu={menu!} open={panelShown} onToggle={togglePanel} /> : null}>
      <PanelInsetProvider value={desktop ? panelW : 0}>{screen}</PanelInsetProvider>
    </AppDrawer>
  );
  return (
    <ShellProvider value={shellOn ? shell : null}>
      <View key={schemeKey} style={styles.root}>
        {body}
        <NotificationsSheet visible={bell} onClose={() => setBell(false)} onOpen={openTarget} />
        {state.kind === 'ready' && (
          <HelpTour visible={help} plan={planOn} training={trainingOn} onClose={() => setHelp(false)} onSample={() => afterTour(() => openSample())} />
        )}
        {hasPassword(session?.user) && !appleHere
          ? <DeleteAccountDialog visible={deleteAsk} email={session?.user.email ?? ''} onClose={() => setDeleteAsk(false)} onDelete={eraseAccount} />
          : <SocialDeleteDialog visible={deleteAsk} apple={appleHere} userId={userId ?? ''} email={session?.user.email ?? ''} onClose={() => setDeleteAsk(false)} onDelete={eraseAccount} />}
      </View>
    </ShellProvider>
  );
}

function VerificationRow({ v, onOpen }: { v: VerificationState; onOpen: () => void }) {
  const st = v.last?.status;
  const icon = v.verified_at ? 'shield-checkmark' : st === 'pending' && v.last?.submitted ? 'hourglass-outline' : 'shield-outline';
  const title = v.verified_at ? `Belge yüklendi: ${v.verified_label}`
    : st === 'pending' && v.last?.submitted ? 'Belgen incelemede'
    : st && ['rejected', 'auto_rejected', 'suspended'].includes(st) ? 'Belgeni yeniden yükle' : 'Belgeni yükle';
  const sub = v.verified_at ? 'Ailelerin davet ekranında görünür'
    : st === 'pending' && v.last?.submitted ? 'Ekibimiz inceleyince bildirim gelir'
    : 'Ailelere "Uzman diploma belgesini yükledi" yazısı görünsün';
  return (
    <Pressable onPress={onOpen} accessibilityRole="button"
      style={({ pressed }) => [styles.member, v.verified_at && { backgroundColor: colors.okBg }, pressed && { opacity: 0.8 }]}>
      <Ionicons name={icon} size={20} color={v.verified_at ? colors.ok : colors.ink} />
      <View style={{ flex: 1 }}>
        <Text style={styles.memberTitle}>{title}</Text>
        <Text style={styles.small}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inviteBtn: { width: 44, height: 44, borderRadius: 22, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  root: { flex: 1, ...pageBg },
  safe: { flex: 1, ...pageBg },
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, flexGrow: 1 },
  scrollWide: { padding: 24 },
  column: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  columnWide: { maxWidth: 960, alignSelf: 'flex-start' },
  topBar: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 8 },
  title: { flex: 1, fontSize: 28, fontWeight: '700', letterSpacing: -0.5, color: colors.text },
  titleWide: { fontSize: 22, letterSpacing: -0.4 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, ...glass.control, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  small: { fontSize: 12, color: colors.muted, marginTop: 2 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginTop: 8 },
  memberTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  // ödeme duvarı ve yasal onay ekranlarının altındaki hesap bağlantıları
  accountLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 12, marginTop: 20 },
  link: { fontSize: 13, fontWeight: '600', color: colors.ink },
});
