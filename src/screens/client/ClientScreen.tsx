import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, Modal, StyleSheet, ActivityIndicator, RefreshControl, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import { Notice, Segmented, IconButton } from '../../components/ui';
import PillTabs from '../../components/PillTabs';
import { SwipeTabs } from '../../lib/tabSwipe';
import Bell from '../../components/Bell';
import NotificationsSheet, { notificationTab } from '../NotificationsSheet';
import { useNotifications } from '../../lib/notificationsContext';
import { markSeen } from '../../lib/boardSeen';
import { AppNotification, notificationChildren } from '../../lib/notifications';
import { track } from '../../lib/track';
import { useClientConfig, CARE_PLAN_FLAG, PARENT_TRAINING_FLAG } from '../../lib/clientConfig';
import { Client, ClientData, ClinicianMe, Member, loadClientData, revokeLink } from '../../lib/clinic';
import TeamAccessSheet from './TeamAccessSheet';
import { isoDate, windowStarts } from '../../lib/metrics';
import { SummaryTab } from './ObservationTabs';
import HomeRoutines, { RoutineView } from './HomeRoutines';
import PlanTab from './PlanTab';
import NotesTab from './NotesTab';
import ReportTab from './ReportTab';
import DetailsTab from './DetailsTab';
import SessionsTab from './SessionsTab';
import SessionStrip from './SessionStrip';
import { SheetHeader } from '../calendar/parts';
import TrainingTab from '../training/TrainingTab';
import BehaviorsTab from '../behaviors/BehaviorsTab';
import { focusFromNotification, type BehaviorFocus } from '../../lib/behaviorRows';
import { fromISO } from '../../dates';
import { SectionHint } from '../SampleTour';
import { useLayout, LayoutToggle } from '../../lib/layout';
import LiquidTabBar, { type BarItem } from '../../components/LiquidTabBar';
import { TabBarProvider, TabBarScrollView, TAB_BAR_CLEARANCE, TAB_BAR_BOTTOM, TAB_BAR_HEIGHT } from '../../lib/tabBar';
import { errorText } from '../../lib/errors';
import { useTopics, TopicSheet, TopicPill, type TopicData } from './Topics';
import { usePin } from '../../lib/pins';
import { pinnedTopic } from '../../lib/topics';

// 'suggestions' eski bağlantılar ve bildirimler için: Ev rutinleri'nde öneri penceresi (Gönderilenler) açılır.
// "Davranış Kayıtları" bölümü (eski 'abc' sekmesi) 10 Kasım 2026'da menüden kalktı (kullanıcı kararı: güncel özellik Davranışlar ve Olaylar);
// ona giden yollar (abc_event bildirimi, seans hazırlığı) Davranışlar ve Olaylar'ı açar.
export type Tab = 'training' | 'behaviors' | 'summary' | 'routine' | 'goals' | 'sessions' | 'notes' | 'suggestions' | 'report' | 'details';
type Section = Exclude<Tab, 'suggestions'>;

// Bölümler: geniş ekranda (web, iPad'de "Web görünümü") gruplu sol menü — Planla · Takip (kullanıcı kararı 30 Ekim 2026;
// 23 Kasım 2026: "Kayıt" grubu Planla'ya katıldı, Ev Rutinleri Takip'te Gelişim'in üstünde; "Özet" bölümünün adı 2 Aralık 2026'da "Gelişim" oldu, kullanıcı seçimi); telefonda ve "iPad görünümü"nde gri zeminli seçici
// Lansman odağı (kullanıcı kararı 11 Kasım 2026, "A"): Takip Planı uzaktan ayar bayrağı `care_plan` (clientConfig.tsx CARE_PLAN_FLAG)
// açık değilse menüde yok (verisi durur). Ebeveyn Eğitimi de bayrak arkasında (`parent_training`, PARENT_TRAINING_FLAG, 23 Kasım 2026);
// kapalıyken danışan Ev Rutinleri'nde açılır.
const MENU_KEY = 'clinic.menu.v1';   // bölüm menüsü açık mı (hamburger); cihazda hatırlanır
type Group = 'plan' | 'watch';
const GROUPS: { id: Group; label: string }[] = [{ id: 'plan', label: 'Planla' }, { id: 'watch', label: 'Takip' }];
const SECTIONS: { id: Section; label: string; icon: keyof typeof Ionicons.glyphMap; group: Group }[] = [
  { id: 'training', label: 'Ebeveyn Eğitimi', icon: 'school-outline', group: 'plan' },
  { id: 'goals', label: 'Takip Planı', icon: 'flag-outline', group: 'plan' },
  { id: 'sessions', label: 'Seanslar', icon: 'calendar-outline', group: 'plan' },
  { id: 'notes', label: 'Notlar', icon: 'create-outline', group: 'plan' },
  { id: 'report', label: 'Rapor', icon: 'print-outline', group: 'plan' },
  { id: 'details', label: 'Danışan Bilgileri', icon: 'person-circle-outline', group: 'plan' },
  { id: 'behaviors', label: 'Davranışlar ve Olaylar', icon: 'locate-outline', group: 'watch' },
  { id: 'routine', label: 'Ev Rutinleri', icon: 'repeat-outline', group: 'watch' },
  { id: 'summary', label: 'Gelişim', icon: 'grid-outline', group: 'watch' },
];

export const MAX_WEEKS = 8;

export function ageText(birthday: string | null): string {
  if (!birthday) return '';
  // YYYY-MM-DD yerel gün olarak çözülür (new Date('YYYY-MM-DD') UTC sayar, batı saat dilimlerinde bir gün kayar)
  const b = fromISO(birthday.slice(0, 10));
  const n = new Date();
  let y = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) y -= 1;
  return `${y} yaş`;
}

export type ClientCtx = {
  client: Client;
  me: ClinicianMe;
  data: ClientData;
  today: string;
  weeks: number;
  reload?: () => Promise<void>;     // çocuğun görev/kayıt verisini yeniden okur (aile az önce bir öneriyi kabul ettiyse)
  openReport?: () => void;          // Gelişim'deki kısa özetten ve Ev Rutinleri'nden Rapor'a (Davranış trendi; Moyo Mercek 2)
  scrollTo?: (node: View) => void;  // iPhone / iPad'de sayfayı bir görünüme kaydırır (rapor özetindeki "bölüm n" bağlantısı)
  // Davranış Kayıtları bölümü kalktı (10 Kasım 2026); Takip Planı'ndaki "Davranış kaydı · son 4 hafta" satırı yalnız bilgi (openAbc verilmez)
  openAbc?: (goalId: string) => void;
  // Yüzen yuvarlak "+" (telefon ve iPad görünümü): bölüm kendi ekleme işini verir, danışan ekranı alt çubuğun üstünde çizer; null kaldırır
  setFab?: (fab: FabSpec | null) => void;
  // Konular (hedef davranışlar + rutinler; Gelişim › Özet'in izleme listesi) ve bir konunun penceresini açma (7 Aralık 2026)
  topics?: TopicData | null;
  openTopic?: (id: string) => void;
};
export type FabSpec = { label: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap };
const FAB_SIZE = 56;
const FAB_GAP = 12;      // alt çubukla düğme arası
const PILL_H = 44;       // iğnelenen konu hapı (alt çubuğun üstünde)
const PILL_GAP = 10;
const PROGRESS: readonly Section[] = ['summary', 'report'];

export default function ClientScreen({
  client, me, team = [], clients = [], initialTab = 'summary', initialFocus = null, sample, focusTab, onBack, onRevoked, onOpenNotification, onTeamChanged, onSwitch, footer, overlay,
}: {
  client: Client; me: ClinicianMe; team?: Member[]; initialTab?: Tab; onBack: () => void; onRevoked: () => void;
  onOpenNotification: (n: AppNotification) => void;
  onTeamChanged?: () => void;
  clients?: Client[];                              // sol menüdeki danışan seçici
  onSwitch?: (c: Client, tab: Tab) => void;
  sample?: ClientData;                             // örnek aile: veri yüklenmez, salt okunur
  footer?: React.ReactNode;
  overlay?: React.ReactNode;                       // örnek ailede yaptırarak öğreten tur: perde + kart, her şeyin üstünde
  focusTab?: Tab;                                  // tur adımı değişince o bölüm açılır
  initialFocus?: BehaviorFocus | null;             // bildirimden: Davranışlar ve Olaylar'da o kayıt açılır
}) {
  const config = useClientConfig();
  const trainingOn = config.flag(PARENT_TRAINING_FLAG);
  // eğitim kapalıyken eğitim sekmesiyle gelen (bildirim, eski bağlantı) Ev Rutinleri'nde açılır; TrainingTab hiç çizilmez
  const [tab, setTab] = useState<Section>(initialTab === 'suggestions' || (initialTab === 'training' && !trainingOn) ? 'routine' : initialTab);
  const [behFocus, setBehFocus] = useState<BehaviorFocus | null>(initialFocus);
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  // iOS'ta odaklanan kayda kaydır (web'de BehaviorsTab kendisi kaydırır)
  const scrollToNode = useCallback((node: View) => {
    const host = contentRef.current;
    if (!host) return;
    node.measureLayout(host as any, (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 80), animated: true }), () => {});
  }, []);
  const [routineView, setRoutineView] = useState<RoutineView>(initialTab === 'suggestions' ? 'suggest' : 'week');
  const [bell, setBell] = useState(false);
  const [access, setAccess] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);   // dar düzende Seanslar alttan açılan pencerede (5.b A)
  // dar düzende Danışan Bilgileri de alttan pencerede (kullanıcı geri bildirimi 2 Aralık 2026, Moyo Mercek geri bildirim 12): ada dokununca
  // bölüm değişiyor, Gelişim | Rapor seçicisi kayboluyor ve geri dönüş yolu görünmüyordu; pencere kapanınca kalınan yere dönülür
  const [infoOpen, setInfoOpen] = useState(false);
  const [stripKey, setStripKey] = useState(0);
  const [fab, setFab] = useState<FabSpec | null>(null);
  const insets = useSafeAreaInsets();
  const { desktop } = useLayout();
  const planOn = config.flag(CARE_PLAN_FLAG);
  const sections = useMemo(() => SECTIONS.filter((x) => (x.id !== 'goals' || planOn) && (x.id !== 'training' || trainingOn)), [planOn, trainingOn]);
  // Bölüm menüsü hep açık gelir; hamburger düğmesiyle kapatılıp açılır (kullanıcı kararı 11 Kasım 2026)
  const [menuOpen, setMenuOpen] = useState(true);
  const [trainingOpen, setTrainingOpen] = useState(false);   // eğitim sayfası açıkken bölüm ipucu gizlenir (kendi anlatım kartı var)
  useEffect(() => { AsyncStorage.getItem(MENU_KEY).then((v) => { if (v === '0') setMenuOpen(false); }).catch(() => {}); }, []);
  const toggleMenu = () => setMenuOpen((o) => { AsyncStorage.setItem(MENU_KEY, o ? '0' : '1').catch(() => {}); track('client.menu', { open: !o }); return !o; });
  const sidebar = desktop && menuOpen;
  const bar = !desktop;   // alt çubuk: ☰ ve 4 + 3 seçici yok
  const owner = me.role === 'owner';
  const nameOf = (id: string) => team.find((m) => m.id === id)?.name || 'Adsız';
  const others = (client.assigned ?? []).filter((id) => id !== client.clinician_id).map(nameOf);
  const teamLine = !sample && team.length > 1 && client.clinician_id !== undefined
    ? [client.clinician_id ? `Uzman: ${client.clinician_id === me.id ? 'sen' : client.clinician_name || nameOf(client.clinician_id)}` : '',
       owner && others.length ? `Erişen: ${others.join(', ')}` : ''].filter(Boolean).join(' · ')
    : '';
  // Bildirim sekmesi: öneri kararları Ev rutinleri'ndeki öneri penceresinde
  const current: Tab = tab === 'routine' && routineView === 'suggest' ? 'suggestions' : tab;
  const sectionOf = (t: Tab): Section => (t === 'suggestions' ? 'routine' : t);
  const { items, unreadByChild, markRead } = useNotifications();
  // Danışanın sayfasına girilince (hangi yoldan olursa olsun) bu çocuğun okunmamış bildirimleri okunmuş sayılır ve panoda
  // "Ebeveynden yeni" görüldü işareti yazılır: dönüşte satırdaki zil sönmüş, satır normal listededir (kullanıcı isteği 24 Kasım 2026).
  // Önce yalnız açılan bölümün bildirimleri okunuyordu; danışan Ev Rutinleri'nde açıldığı için davranış kaydı bildirimi
  // okunmamış kalıyor, satırdaki zil Davranışlar ve Olaylar açılana dek yanıyordu.
  // Hangi bölümde yeni bir şey olduğu bu açılış için saklanır (`fresh`: bildirim → bölüm): bölüm noktaları buradan, bölüm
  // açılınca noktası kalkar. Öneri kararları Ev rutinleri'nde (öneri penceresi) ve Takip planı'nda görünür.
  const [fresh, setFresh] = useState<Record<string, Tab>>({});
  useEffect(() => { if (!sample) markSeen(me.id, client.link_id); }, [me.id, client.link_id, sample]);
  useEffect(() => {
    if (sample) return;
    const seen = (t: Tab) => t === current || (t === 'suggestions' && (current === 'routine' || current === 'goals'));
    const mine = items.filter((n) => !n.readAt && notificationChildren(n).includes(client.child_id));
    if (mine.length) markRead(mine.map((n) => n.id));
    setFresh((f) => {
      const next: Record<string, Tab> = {};
      Object.entries(f).forEach(([id, t]) => { if (!seen(t)) next[id] = t; });
      mine.forEach((n) => { const t = notificationTab(n.kind); if (!seen(t)) next[String(n.id)] = t; });
      const same = Object.keys(next).length === Object.keys(f).length && Object.keys(next).every((id) => id in f);
      return same ? f : next;
    });
  }, [current, items, client.child_id, markRead, sample]);
  useEffect(() => { track('screen.client', { tab: current, ...(sample ? { sample: true } : {}) }); }, [current, sample]);
  // Bölümde yeni bildirim işareti (bu açılışta henüz bakılmamış bölümler)
  const dots = useMemo(() => {
    const out: Partial<Record<Section, boolean>> = {};
    Object.values(fresh).forEach((t) => { out[sectionOf(t)] = true; });
    return out;
  }, [fresh]);
  const [weeks, setWeeks] = useState<'4' | '8'>('4');
  const [data, setData] = useState<ClientData | null>(sample ?? null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const today = useMemo(() => isoDate(new Date()), []);

  const load = useCallback(async () => {
    if (sample) return;
    try {
      setData(await loadClientData(client.child_id, windowStarts(today, MAX_WEEKS + 1)[0]));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [client.child_id, today, sample]);

  useEffect(() => { load(); }, [load]);
  // Aile bu çocuk için bir öneriye karar verince (bildirim) görevler yeniden okunur; Takip planı ve Ev rutinleri güncel kalır
  const decided = useMemo(() => items.filter((n) => n.kind === 'suggestion_decided' && notificationChildren(n).includes(client.child_id))
    .map((n) => n.id).join(','), [items, client.child_id]);
  const seenDecided = useRef(decided);
  useEffect(() => {
    if (decided === seenDecided.current) return;
    seenDecided.current = decided;
    load();
  }, [decided, load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const revoke = () => {
    Alert.alert('Paylaşımı sonlandır', `${client.child_name} için erişimin hemen biter. Notların ve davranış hedeflerin klinikte kalır. Yeniden görmek için ailenin yeni bir kod girmesi gerekir.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sonlandır', style: 'destructive',
        onPress: () => revokeLink(client.link_id).then(onRevoked).catch((e) => Alert.alert('Sonlandırılamadı', errorText(e))),
      },
    ]);
  };

  // Çocuk satırı görünmüyorsa rıza geri alınmıştır (RLS)
  const revoked = data && !data.child;
  const shown: Client = client;
  const go = (s: Section) => { setTab(s); setBehFocus(null); if (s === 'routine') setRoutineView('week'); };
  // Konular: rapor ve Ev Rutinleri'yle aynı veriden; iğnelenen konu bu cihazda saklanır ve her bölümde hap olarak durur
  const topics = useTopics(data && data.child ? { linkId: client.link_id, childId: client.child_id, child: data.child.name ?? client.child_name, today, abc: data.abc, sample: !!data.sample } : null, data);
  const [pin, setPin] = usePin(client.link_id);
  const [topicOpen, setTopicOpen] = useState<string | null>(null);
  const pinned = pinnedTopic(topics?.all ?? [], pin);
  const ctx: ClientCtx | null = data && data.child ? {
    client: shown, me, data, today, weeks: Number(weeks), reload: load, openReport: () => go('report'), scrollTo: scrollToNode, setFab,
    topics, openTopic: setTopicOpen,
  } : null;
  useEffect(() => { if (focusTab) go(sectionOf(focusTab)); }, [focusTab]); // eslint-disable-line react-hooks/exhaustive-deps
  // dar düzende "Seanslar" bölümü yok: oraya giden yol (bildirim, tur, eski bağlantı) seans penceresini açar
  useEffect(() => {
    if (bar && tab === 'sessions' && !sample) { setSessionsOpen(true); setTab('routine'); }
    if (bar && tab === 'details') { setInfoOpen(true); setTab('routine'); }
  }, [bar, tab, sample]);
  useEffect(() => {
    if (!planOn && tab === 'goals') setTab(trainingOn ? 'training' : 'routine');
    else if (!trainingOn && tab === 'training') go('routine');
  }, [planOn, trainingOn, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const header = (
    <View style={styles.header}>
      {!bar && (
        <Pressable onPress={toggleMenu} accessibilityRole="button" accessibilityLabel={menuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
          accessibilityState={{ expanded: menuOpen }} hitSlop={8} style={styles.iconBtn}>
          <Ionicons name="menu" size={20} color={colors.navy} />
        </Pressable>
      )}
      {!sidebar && (
        <Pressable onPress={onBack} accessibilityLabel="Danışanlar" hitSlop={8} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={20} color={colors.navy} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {bar ? (
            <Pressable onPress={() => { setInfoOpen(true); track('client.info'); }} accessibilityRole="button" accessibilityLabel={`${client.child_name || 'Adsız'}: Danışan Bilgileri`} hitSlop={6}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 4 }, pressed && { opacity: 0.7 }]}>
              <Text style={styles.title}>{client.child_name || 'Adsız'}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.muted} />
            </Pressable>
          ) : <Text style={styles.title}>{client.child_name || 'Adsız'}</Text>}
          {sample && <Text style={styles.sampleTag}>Örnek aile</Text>}
        </View>
        <Text style={styles.subtitle}>
          {[ageText(data?.child?.birthday ?? null), client.parents ? `Ebeveyn: ${client.parents}` : '', `Onay\u00a0${new Date(client.consent_at).toLocaleDateString('tr-TR')}`]
            .filter(Boolean).join('\u00a0· ')}
        </Text>
        {!!teamLine && <Text style={styles.subtitle}>{teamLine}</Text>}
      </View>
      <LayoutToggle />
      {!sample && (
        <>
          {!bar && (
            <Pressable onPress={refresh} accessibilityLabel="Yenile" hitSlop={8} style={styles.iconBtn}>
              <Ionicons name="refresh" size={18} color={colors.navy} />
            </Pressable>
          )}
          <Bell count={unreadByChild[client.child_id] ?? 0} onPress={() => setBell(true)} />
        </>
      )}
    </View>
  );

  const body = (
    <>
      {header}
      {!data && !error && <ActivityIndicator color={colors.navy} style={{ marginTop: 40 }} />}
      {error && <Notice icon="alert-circle-outline" text={`Yüklenemedi: ${error}`} />}
      {revoked && <Notice icon="lock-closed-outline" text="Ebeveyn paylaşımı durdurmuş. Bu çocuğun verisine artık erişilemez." />}
      {sample && <Notice icon="sparkles-outline" text="Örnek aile: gerçek bir aile bağlandığında göreceğin verinin örneği. Hiçbir şey kaydedilmez." />}
      {/* "Sıradaki seans" şeridi: telefonda seans penceresini, geniş ekranda (web) Seanslar bölümünü açar (geri bildirim 9: uygulamadaki
          şerit web'de yoktu). Seanslar bölümünün kendisinde gösterilmez. */}
      {ctx && !sample && (bar || tab !== 'sessions') && (
        <SessionStrip linkId={client.link_id} reloadKey={stripKey}
          onOpen={() => { if (bar) setSessionsOpen(true); else go('sessions'); track('client.sessions_strip', { wide: !bar }); }} />
      )}

      {ctx && (
        <>
          {bar && (tab === 'summary' || tab === 'report') && (
            <View style={{ marginBottom: 6, marginTop: sample ? 12 : 0 }}>
              <PillTabs scroll options={[{ id: 'summary', label: 'Özet', dot: !!dots.summary && tab !== 'summary' }, { id: 'report', label: 'Rapor', dot: !!dots.report && tab !== 'report' }]}
                value={tab} onChange={(v) => go(v as Section)} label="Özet ve Rapor" />
            </View>
          )}
          {!bar && !menuOpen && (
            <Pressable onPress={toggleMenu} accessibilityRole="button" accessibilityLabel={`Bölüm: ${sections.find((x) => x.id === tab)?.label ?? ''}. Menüyü aç`} style={styles.closedMenu}>
              <Text style={styles.closedMenuText} numberOfLines={1}>{sections.find((x) => x.id === tab)?.label ?? ''}</Text>
              {Object.keys(dots).some((k) => k !== tab) && <View style={styles.tabDot} />}
              <Ionicons name="chevron-down" size={16} color={colors.navy} />
            </Pressable>
          )}
          {/* Rapor'un kendi pencere seçimi var (4–26 hafta, Davranış trendi): bu seçici orada yok. Ev Rutinleri'nin dönemleri sabit
              (son 7 gün, 4 hafta, 12 hafta; rutin kartları, 2 Aralık 2026) */}
          <SwipeTabs ids={PROGRESS} value={tab} onChange={go} enabled={bar && PROGRESS.includes(tab)} name="progress" style={{ marginTop: 18 }}>
            {/* Davranış'ta (dar düzen) ipucu sekmelerin altında çizilir: Gelişim | Rapor'la aynı sıra (önce sekmeler, sonra ipucu) */}
            {!sample && !(tab === 'training' && trainingOpen) && !(bar && tab === 'behaviors') && <SectionHint userId={me.id} section={tab} />}
            {tab === 'summary' && (
              <SummaryTab {...ctx} period={(
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 24 }}>
                  <Text style={styles.small}>Dönem</Text>
                  <View style={{ flex: 1, maxWidth: 220 }}>
                    <Segmented options={[{ id: '4', label: '4 hafta' }, { id: '8', label: '8 hafta' }]} value={weeks} onChange={setWeeks} />
                  </View>
                </View>
              )} />
            )}
            {tab === 'routine' && <HomeRoutines {...ctx} view={routineView} onView={setRoutineView} />}
            {tab === 'training' && trainingOn && <TrainingTab {...ctx} sample={!!sample} onDetail={setTrainingOpen} />}
            {tab === 'behaviors' && (
              <BehaviorsTab {...ctx} sample={!!sample} focus={behFocus} onScrollTo={scrollToNode}
                hint={bar && !sample ? <SectionHint userId={me.id} section="behaviors" /> : null} />
            )}
            {tab === 'goals' && <PlanTab {...ctx} />}
            {tab === 'sessions' && (sample
              ? <Notice icon="calendar-outline" text={'Seanslar gerçek danışanlarda görünür: Takvim\'den ya da burada "+ Seans" ile planlanır.'} />
              : <SessionsTab {...ctx} team={team} clients={clients} onOpenTab={(t) => go(t === 'suggestions' ? 'routine' : t)} />)}
            {tab === 'notes' && <NotesTab {...ctx} />}
            {tab === 'report' && <ReportTab {...ctx} />}
            {tab === 'details' && !bar && (
              <DetailsTab {...ctx} team={team}
                onTeamAccess={!sample && owner && team.length > 1 ? () => setAccess(true) : undefined}
                onRevoke={sample ? undefined : revoke} />
            )}
          </SwipeTabs>
        </>
      )}
    </>
  );
  const fabOn = bar && !!ctx && !!fab && tab === 'behaviors';
  const pillOn = bar && !!ctx && !!pinned && !footer;

  return (
    <TabBarProvider visible={bar && !!ctx}>
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {sidebar && (
          <View style={styles.sidebar}>
            <Pressable onPress={onBack} style={styles.back} accessibilityRole="button">
              <Ionicons name="chevron-back" size={16} color={colors.navy} />
              <Text style={styles.backText}>Tüm Danışanlar</Text>
            </Pressable>
            <Pressable onPress={() => clients.length > 1 && !sample && setSwitcher(true)} style={styles.switch} accessibilityRole="button"
              accessibilityLabel="Danışan değiştir">
              <Text style={styles.switchText} numberOfLines={1}>{client.child_name || 'Adsız'}</Text>
              {clients.length > 1 && !sample && <Ionicons name="chevron-down" size={16} color={colors.muted} />}
            </Pressable>
            {GROUPS.map((g) => (
              <View key={g.id} style={{ gap: 2 }}>
                <Text style={styles.group}>{g.label}</Text>
                {sections.filter((s) => s.group === g.id).map((s) => {
                  const on = s.id === tab;
                  return (
                    <Pressable key={s.id} onPress={() => go(s.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                      style={({ pressed }) => [styles.nav, on && styles.navOn, pressed && !on && { backgroundColor: '#ECEEF3' }]}>
                      <Ionicons name={s.icon} size={17} color={on ? colors.navy : colors.muted} />
                      <Text style={[styles.navText, on && { color: colors.navy, fontWeight: '700' }]}>{s.label}</Text>
                      {dots[s.id] && <View style={styles.tabDot} />}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        )}
        <TabBarScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          refreshControl={sample ? undefined : <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.navy} />}
        >
          <View ref={contentRef} collapsable={false} style={[styles.column, sidebar && tab === 'goals' && { maxWidth: 1320 }, desktop && tab === 'behaviors' && { maxWidth: 1200 },
            !!footer && { paddingBottom: 170 }, pillOn && { paddingBottom: PILL_H + PILL_GAP + 8 }, fabOn && { paddingBottom: FAB_SIZE + FAB_GAP + 8 }]}>{body}</View>
        </TabBarScrollView>
      </View>
      {/* tanıtım turu içeriğin üstünde, altta durur; içerik altına boşluk bırakılır */}
      {bar && ctx && (
        <LiquidTabBar<Section> items={BAR.map((b) => ({ ...b, dot: !!dots[b.id] || (b.id === 'summary' && !!dots.report) }))}
          hide={BAR.map((b) => b.id).filter((id) => !sections.some((x) => x.id === id))}
          active={tab === 'report' ? 'summary' : tab} onSelect={(to) => { if (to !== tab) { go(to); track('client.bar', { to }); } }} />
      )}
      {/* Yüzen "+": alt çubuğun üstünde, sağda. İçeriğin sonuna düğme kadar boşluk bırakılır: son satır düğmenin altında kalmaz. */}
      {fabOn && fab && (
        <Pressable onPress={fab.onPress} accessibilityRole="button" accessibilityLabel={fab.label} testID="fab"
          style={({ pressed }) => [styles.fab, { bottom: insets.bottom + TAB_BAR_BOTTOM + TAB_BAR_HEIGHT + FAB_GAP, right: 20 + insets.right }, pressed && { transform: [{ scale: 0.95 }] }]}>
          <Ionicons name={fab.icon ?? 'add'} size={30} color="#fff" />
        </Pressable>
      )}
      {/* İğnelenen konu: alt çubuğun üstünde küçük hap; dokununca konunun penceresi açılır. Yüzen "+" varsa ona yer bırakır. */}
      {pillOn && pinned && (
        <View pointerEvents="box-none" style={[styles.pillWrap, { bottom: insets.bottom + TAB_BAR_BOTTOM + TAB_BAR_HEIGHT + PILL_GAP, left: 20 + insets.left, right: (fabOn ? 20 + FAB_SIZE + 12 : 20) + insets.right }]}>
          <TopicPill topic={pinned} onPress={() => setTopicOpen(pinned.id)} />
        </View>
      )}
      {!!ctx && !!topics && !!topicOpen && (
        <TopicSheet d={topics} id={topicOpen} onChange={setTopicOpen} onClose={() => setTopicOpen(null)} pin={pin} onPin={setPin}
          onOpenReport={() => { setTopicOpen(null); go('report'); }} />
      )}
      {!!footer && <View pointerEvents="box-none" style={[styles.footer, sidebar && { left: 232 }, bar && { bottom: TAB_BAR_CLEARANCE }]}>{footer}</View>}
      {overlay}
      {owner && !sample && (
        <TeamAccessSheet visible={access} onClose={() => setAccess(false)} client={client} me={me} team={team}
          onChanged={() => onTeamChanged?.()} />
      )}
      <Switcher visible={switcher} clients={clients} current={client.link_id} onClose={() => setSwitcher(false)}
        onPick={(c) => { setSwitcher(false); if (c.link_id !== client.link_id) onSwitch?.(c, current); }} />
      {bar && ctx && !sample && (
        <Modal visible={sessionsOpen} animationType="slide" presentationStyle="pageSheet"
          onRequestClose={() => { setSessionsOpen(false); setStripKey((k) => k + 1); }}>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
            <SheetHeader title="Seanslar" sub={client.child_name || undefined} onClose={() => { setSessionsOpen(false); setStripKey((k) => k + 1); }} />
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
              <SessionsTab {...ctx} team={team} clients={clients}
                onOpenTab={(t) => { setSessionsOpen(false); setStripKey((k) => k + 1); go(t === 'suggestions' ? 'routine' : t === 'sessions' ? 'routine' : t); }} />
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
      {bar && ctx && (
        <Modal visible={infoOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setInfoOpen(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
            <SheetHeader title="Danışan Bilgileri" sub={client.child_name || undefined} onClose={() => setInfoOpen(false)} />
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
              {/* iOS'ta bir pencere açıkken ikincisi açılmaz: önce bu kapanır, sonra ekip erişimi açılır */}
              <DetailsTab {...ctx} team={team}
                onTeamAccess={!sample && owner && team.length > 1 ? () => { setInfoOpen(false); setTimeout(() => setAccess(true), 350); } : undefined}
                onRevoke={sample ? undefined : () => { setInfoOpen(false); setTimeout(revoke, 350); }} />
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
      {!sample && (
        <NotificationsSheet
          visible={bell} onClose={() => setBell(false)} childId={client.child_id} childName={client.child_name}
          onOpen={(n) => {
            setBell(false);
            // Bu danışanın bildirimi: ilgili bölüme geç; başka danışan ya da ekip: ana ekran yönlendirir
            if (notificationChildren(n).includes(client.child_id) && n.kind !== 'clinic_revoked') {
              const t = notificationTab(n.kind);
              setBehFocus(focusFromNotification(n, client.child_id));
              setTab(sectionOf(t));
              if (t === 'suggestions') setRoutineView('suggest');
            } else onOpenNotification(n);
          }}
        />
      )}
    </SafeAreaView>
    </TabBarProvider>
  );
}

// Danışanlar arasında hızlı geçiş (sol menüdeki ad)
// Telefon ve iPad görünümünde bölümler altta yüzen çubukta (30112026 listesi, Moyo Mercek: 4, seçenek A; 5.a tekil adlar, 5.b A
// dört öğe): Rutin · Davranış · Gelişim · Notlar (+ bayrak açıkken Eğitim, Plan). Seanslar çubukta değil, her bölümün üstündeki
// "Sıradaki seans" şeridinde (SessionStrip; dokununca liste alttan açılır). Rapor Gelişim'in içinde (Gelişim | Rapor), Danışan Bilgileri
// çocuğun adına dokununca. Ana menüyle aynı bileşen ve aynı açık renk.
const BAR: BarItem<Section>[] = [
  { id: 'training', label: 'Eğitim', icon: 'school-outline', iconOn: 'school' },
  { id: 'goals', label: 'Plan', icon: 'flag-outline', iconOn: 'flag' },
  { id: 'routine', label: 'Rutin', icon: 'repeat-outline', iconOn: 'repeat' },
  { id: 'behaviors', label: 'Davranış', icon: 'locate-outline', iconOn: 'locate' },
  { id: 'summary', label: 'Gelişim', icon: 'grid-outline', iconOn: 'grid' },
  { id: 'notes', label: 'Notlar', icon: 'create-outline', iconOn: 'create' },
];

function Switcher({ visible, clients, current, onClose, onPick }: {
  visible: boolean; clients: Client[]; current: string; onClose: () => void; onPick: (c: Client) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.pop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 }}>
            <Text style={[styles.small, { flex: 1, fontWeight: '600' }]}>Danışan değiştir</Text>
            <IconButton name="close" onPress={onClose} label="Kapat" size={18} />
          </View>
          <ScrollView style={{ maxHeight: 420 }}>
            {clients.map((c) => (
              <Pressable key={c.link_id} onPress={() => onPick(c)} style={({ pressed }) => [styles.popRow, pressed && { backgroundColor: '#F7F8FA' }]}>
                <Text style={[styles.navText, c.link_id === current && { color: colors.navy, fontWeight: '700' }]} numberOfLines={1}>
                  {c.child_name || 'Adsız'}
                </Text>
                {!!c.parents && <Text style={styles.small} numberOfLines={1}>{c.parents}</Text>}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}


const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40, flexGrow: 1 },
  grid: { backgroundColor: '#ECEEF3', borderRadius: 10, padding: 3, gap: 3 },
  gridRow: { flexDirection: 'row', gap: 3 },
  gridItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: 8 },
  gridActive: { backgroundColor: '#fff' },
  tabDot: { position: 'absolute', top: 5, right: 5, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger },
  column: { width: '100%', maxWidth: 960, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  closedMenu: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: '#ECEEF3', borderRadius: 10, paddingVertical: 11, paddingHorizontal: 14 },
  closedMenuText: { fontSize: 14, fontWeight: '700', color: colors.navy, flexShrink: 1 },
  title: { fontSize: 20, fontWeight: '700', color: colors.navy },
  subtitle: { fontSize: 13, color: colors.muted, marginTop: 2 },
  small: { fontSize: 12, color: colors.muted },
  sampleTag: { fontSize: 11, fontWeight: '700', color: colors.navy, backgroundColor: colors.today, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  pillWrap: { position: 'absolute', alignItems: 'center' },
  fab: {
    position: 'absolute', width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_SIZE / 2, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#0F1B3D', shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8,
  },
  sidebar: { width: 232, paddingHorizontal: 12, paddingTop: 16, gap: 4, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.line, backgroundColor: '#FAFBFC' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 6 },
  backText: { fontSize: 13, fontWeight: '600', color: colors.navy },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, marginVertical: 8 },
  switchText: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.navy },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 10, borderRadius: radius.sm },
  navOn: { backgroundColor: colors.today },
  navText: { flex: 1, fontSize: 14, color: colors.text },
  group: { fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 10, marginTop: 10, marginBottom: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,27,61,0.25)', alignItems: 'flex-start', paddingTop: 110, paddingLeft: 16 },
  pop: { width: 300, backgroundColor: '#fff', borderRadius: radius.md, overflow: 'hidden' },
  popRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
