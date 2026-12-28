import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDay } from '../../lib/useDay';
import { View, Text, Pressable, ScrollView, Alert, ActivityIndicator, RefreshControl, Animated, PanResponder, Platform, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, radius, glass, shadow } from '../../theme';
import { IconButton, Notice } from '../../components/ui';
import { useActionMenu } from '../../components/ActionMenu';
import type { Client, ClinicianMe, Member } from '../../lib/clinic';
import { addDays } from '../../lib/metrics';
import { track } from '../../lib/track';
import { tick } from '../../lib/haptics';
import { MOTION, NATIVE, useReduceMotionState } from '../../lib/motion';
import { useLayout } from '../../lib/layout';
import { PAGE_EDGES, usePageBottom } from '../../lib/pageEdges';
import { MenuButton, useShell } from '../../lib/shell';
import {
  DEFAULT_SETTINGS, noteDue, trDay, trToIso, mondayOfDay, shortDay, timeRange, isMissed, isOfferLeftover, countable,
  monthGrid, monthRange, multiDays, weekDaysOf, addMonths, dayTitle, monthTitle, rangeTitle, longDay,
  type Session, type SessionRecord, type SessionSettings, type OtherBlock,
  sessionWindows,
} from '../../lib/sessionCore';
import {
  SessionsNotInstalled, loadSessions, loadSession, loadRecords, loadBusyElsewhere, loadOpenRequests,
} from '../../lib/sessions';
import type { Tab } from '../client/ClientScreen';
import SessionSheet, { type SessionPreset } from './SessionSheet';
import SessionDetailSheet from './SessionDetailSheet';
import CalendarSettingsSheet from './CalendarSettingsSheet';
import { StatusChip, s } from './parts';
import { ViewSwitcher, type PhoneView } from './ViewMenu';
import { WeekStrip, DayCard, TimeGrid, MonthGrid, Legend, type ViewCommon } from './views';
import { errorText, NOT_READY } from '../../lib/errors';
import { useCached } from '../../lib/cached';
import { SESSION_STATIC_KEY, loadSessionStatic, type SessionStatic } from '../../lib/clientCache';
import { byText } from '../../lib/trCase';

// Takvim (ortak akislar.md 20). Yeni görünüm (kullanıcı kararları 7 Aralık 2026; çizimler R3-Takvim*, R3-WebTakvim*):
// telefon / iPad görünümünde tek görünüm menüsü Liste · Gün · Çoklu gün (2 gün) · Ay, Liste ile açılır; geniş düzende üstte beşli seçici
// Gün · Çoklu gün · Hafta · Ay · Liste, Hafta ile açılır. Seçim cihazda (ikisi ayrı anahtar). Bugün siyah daire; renk yalnız seans durumunda.
// 30 Kasım 2026 kuralları sürer: her görünüm parmakla kendi birimi kadar kayar (gün / 2 gün / hafta / ay), geçmiş güne seans açılmaz.
type Kind = PhoneView | 'week';
const NO_EXTERNAL: OtherBlock[] = [];
const PHONE_KEY = 'clinic.calendar.view.v1';
const WEB_KEY = 'clinic.calendar.view.web.v1';
const WEB_VIEWS: { id: Kind; label: string }[] = [{ id: 'day', label: 'Gün' }, { id: 'multi', label: 'Çoklu gün' }, { id: 'week', label: 'Hafta' }, { id: 'month', label: 'Ay' }, { id: 'list', label: 'Liste' }];
const STEP_LABEL: Record<Kind, [string, string]> = {
  list: ['Önceki hafta', 'Sonraki hafta'], week: ['Önceki hafta', 'Sonraki hafta'], day: ['Önceki gün', 'Sonraki gün'],
  multi: ['Önceki günler', 'Sonraki günler'], month: ['Önceki ay', 'Sonraki ay'],
};

const currentTrDay = () => trDay(new Date().toISOString());
export default function CalendarScreen({ me, team, clients, initialSessionId, openKey, onBack, onOpenClient }: {
  me: ClinicianMe; team: Member[]; clients: Client[]; initialSessionId?: string | null; openKey?: number;
  onBack: () => void; onOpenClient: (c: Client, tab: Tab) => void;
}) {
  const { desktop: wide, width } = useLayout();
  const shell = useShell();
  const insets = useSafeAreaInsets();
  const pageBottom = usePageBottom(40);
  const today = useDay(currentTrDay);   // ekran gece boyu açık kalırsa gün yenilenir
  const [phoneView, setPhoneView] = useState<PhoneView>('list');
  const [webView, setWebView] = useState<Kind>('week');
  const kind: Kind = wide ? webView : phoneView;
  const [anchor, setAnchor] = useState(today);
  // Bugüne bakılıyorsa gün değişince de bugünde kalınır; başka bir güne bakılıyorsa yeri değişmez
  const shownDay = useRef(today);
  useEffect(() => { const was = shownDay.current; shownDay.current = today; if (was !== today) setAnchor((a) => (a === was ? today : a)); }, [today]);
  const [who, setWho] = useState<string>('all');
  // takvim ayarı: danışan › Seanslar ile ortak bellek ("Moyo Mercek: G2")
  const fixed = useCached<SessionStatic>(SESSION_STATIC_KEY, loadSessionStatic);
  const settings: SessionSettings = fixed.data?.settings ?? DEFAULT_SETTINGS;
  const [staticMissing, setMissing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [detail, setDetail] = useState<Session | null>(null);
  const [form, setForm] = useState<{ editing?: Session | null; preset?: SessionPreset | null } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [asks, setAsks] = useState<Set<string>>(new Set());
  const [whoMenu, openWhoMenu] = useActionMenu();
  const scrollRef = useRef<ScrollView>(null);
  const dayY = useRef<Record<string, number>>({});
  const listTop = useRef(0);
  const bodyTop = useRef(0);
  const showOther = (e: OtherBlock) => Alert.alert(e.name, 'Bu saatte başka hesabında seansın var. Ayrıntısı için o hesaba geç.');
  const owner = me.role === 'owner';
  const clientOf = useCallback((linkId: string | null) => (linkId ? clients.find((c) => c.link_id === linkId) ?? null : null), [clients]);

  // Görünüm seçimi cihazda: telefon ve web ayrı (ilk açılış Liste / Hafta)
  useEffect(() => {
    AsyncStorage.multiGet([PHONE_KEY, WEB_KEY]).then(([[, p], [, w]]) => {
      if (p === 'list' || p === 'day' || p === 'multi' || p === 'month') setPhoneView(p);
      if (w === 'day' || w === 'multi' || w === 'week' || w === 'month' || w === 'list') setWebView(w);
    }).catch(() => {});
  }, []);
  const choosePhone = (v: PhoneView) => { setPhoneView(v); AsyncStorage.setItem(PHONE_KEY, v).catch(() => {}); track('calendar.view', { view: v, wide: false }); };
  const chooseWeb = (v: Kind) => { if (v === webView) return; tick(); setWebView(v); AsyncStorage.setItem(WEB_KEY, v).catch(() => {}); track('calendar.view', { view: v, wide: true }); };

  // Görünen günler: Liste / Hafta = anchor'ın haftası, Gün = anchor, Çoklu gün = anchor + ertesi gün, Ay = ay ızgarası
  const week = useMemo(() => weekDaysOf(anchor), [anchor]);
  const grid = useMemo(() => monthGrid(anchor), [anchor]);
  const visible = useMemo(() => {
    if (kind === 'day') return [anchor];
    if (kind === 'multi') return multiDays(anchor, 2);
    if (kind === 'month') { const r = monthRange(anchor); return [r.first, r.last]; }
    return week;
  }, [kind, anchor, week]);
  const firstDay = visible[0], lastDay = visible[visible.length - 1];
  // Gün ve Çoklu gün'de üstteki hafta şeridi bütün haftanın seanslarını noktayla gösterir: okunan aralık haftayı da kapsar
  // (önce yalnız bakılan gün okunuyordu, öteki günler boş görünüyordu)
  const strip = kind === 'day' || kind === 'multi';
  const rangeFrom = trToIso(strip ? week[0] : firstDay, '00:00'), rangeTo = trToIso(addDays(strip && week[6] > lastDay ? week[6] : lastDay, 1), '00:00');

  const reloadStatic = fixed.reload;
  const loadStatic = useCallback(async () => { await reloadStatic(); }, [reloadStatic]);
  // Görünen aralığın seansları bellekte ("Moyo Mercek: G2"): Takvim yeniden açılınca ve daha önce bakılan hafta / aya dönünce
  // beklemeden görünür, yenisi arkada okunur; yeni aralık okunurken eldeki görünüm ekranda kalır.
  const rangeKey = `cal:${rangeFrom}|${rangeTo}`;
  const main = useCached<{ sessions: Session[]; external: OtherBlock[] }>(rangeKey, async () => {
    // yan kartlar (Bugün, Bu hafta, Notu bekleyen) için bu hafta ve son 15 gün de yüklenir
    const wk = mondayOfDay(trDay(new Date().toISOString()));
    const side: [string, string] = [new Date(Math.min(Date.now() - 15 * 864e5, Date.parse(trToIso(wk, '00:00')))).toISOString(), trToIso(addDays(wk, 7), '00:00')];
    const [ss, other] = await Promise.all([Promise.all(sessionWindows([rangeFrom, rangeTo], side).map(([a, b]) => loadSessions(a, b))).then((l) => l.flat()),
      loadBusyElsewhere(rangeFrom, rangeTo)]);
    // başka çalışma alanlarındaki kendi seansların gri blok (alanın adıyla; ayrıntı o alanda)
    const mine: OtherBlock[] = other.filter((b) => b.clinic).map((b, i) => ({ id: `ws-${i}-${b.starts_at}`, starts_at: b.starts_at, ends_at: b.ends_at, name: b.clinic! }));
    return { sessions: ss.filter((x) => !isOfferLeftover(x)), external: mine };
  });
  const [lastMain, setLastMain] = useState(main.data);
  useEffect(() => { if (main.data) setLastMain(main.data); }, [main.data]);
  // yeni aralık ilk kez okunurken bir önceki görünüm durur (eskiden de seanslar boşalmıyordu)
  const shownMain = main.data ?? (main.error ? undefined : lastMain);
  const sessions: Session[] | null = shownMain?.sessions ?? null;
  const allExternal: OtherBlock[] = shownMain?.external ?? NO_EXTERNAL;
  const external = useMemo(() => allExternal.filter((x) => trDay(x.starts_at) <= lastDay && trDay(x.ends_at) >= firstDay), [allExternal, firstDay, lastDay]);
  const missing = staticMissing || (!main.data && main.error instanceof SessionsNotInstalled);
  const error = main.error && !(main.error instanceof SessionsNotInstalled) ? errorText(main.error) : '';
  // yapılan seansların kayıtları (notu bekleyen işareti): seanslar gelince, aynı küme için bellekte
  const doneIds = useMemo(() => (main.data?.sessions ?? []).filter((x) => x.status === 'done').map((x) => x.id), [main.data]);
  const rec = useCached<Record<string, SessionRecord>>(main.data ? `calrec:${doneIds.join(',')}` : null,
    () => loadRecords(doneIds));
  const records = rec.data ?? null;   // null: okunuyor ya da okunamadı; o sırada "notu bekliyor" denmez
  // ailenin yanıt bekleyen saat önerileri (Moyo Mercek 2.a): seansta işaret, yanda liste; seanslar her okununca
  useEffect(() => {
    if (!main.data) return;
    loadOpenRequests().then((l) => setAsks(new Set(l.map((r) => r.session_id)))).catch(() => { /* okunamadı: eldeki işaretler durur */ });
  }, [main.data]);
  const reloadMain = main.reload, reloadRec = rec.reload;
  const load = useCallback(async () => { await Promise.all([reloadMain(), reloadRec()]); }, [reloadMain, reloadRec]);
  useEffect(() => { if (fixed.error instanceof SessionsNotInstalled) setMissing(true); }, [fixed.error]);
  // bildirimden: seansı aç (gerekirse o güne git)
  useEffect(() => {
    if (!initialSessionId) return;
    loadSession(initialSessionId).then((x) => { if (x) { setAnchor(trDay(x.starts_at)); if (!isOfferLeftover(x)) setDetail(x); } }).catch(() => {});
  }, [initialSessionId, openKey]);   // aynı seansın ikinci bildirimi de açar

  const refresh = async () => { setRefreshing(true); await Promise.all([load(), loadStatic().catch(() => {})]); setRefreshing(false); };
  const changed = () => { load(); loadStatic().catch(() => {}); };
  const shown = useMemo(() => (sessions ?? []).filter((x) => who === 'all' || (who === 'mine' ? x.clinician_id === me.id : x.clinician_id === who)), [sessions, who, me.id]);
  const inRange = useMemo(() => shown.filter((x) => { const d = trDay(x.starts_at); return d >= firstDay && d <= lastDay; }), [shown, firstDay, lastDay]);
  const due = useMemo(() => noteDue(shown, records, new Date()), [shown, records]);
  const todayList = shown.filter((x) => trDay(x.starts_at) === today).sort((a, b) => byText(a.starts_at, b.starts_at));
  const weekStats = useMemo(() => {
    const wk = shown.filter((x) => !!x.link_id && trDay(x.starts_at) >= mondayOfDay(today) && trDay(x.starts_at) < addDays(mondayOfDay(today), 7));
    return { total: wk.filter((x) => x.status !== 'postponed').length, done: wk.filter((x) => x.status === 'done').length,
             missed: wk.filter((x) => isMissed(x.status)).length };
  }, [shown, today]);
  const monthStats = useMemo(() => {
    const m = anchor.slice(0, 7);
    const ms = shown.filter((x) => trDay(x.starts_at).slice(0, 7) === m && countable(x));
    return { total: ms.length, done: ms.filter((x) => x.status === 'done').length, missed: ms.filter((x) => isMissed(x.status)).length };
  }, [shown, anchor]);

  // Gezinme: her görünüm kendi birimi kadar
  const step = (n: number) => {
    if (kind === 'month') { const m = addMonths(anchor, n); return setAnchor(m.slice(0, 7) === today.slice(0, 7) ? today : m); }
    setAnchor(addDays(anchor, n * (kind === 'day' ? 1 : kind === 'multi' ? 2 : 7)));
  };
  const showsToday = kind === 'month' ? anchor.slice(0, 7) === today.slice(0, 7) : today >= firstDay && today <= lastDay;
  const goToday = () => { tick(); setAnchor(today); };
  // geçmiş güne seans yok; bugünün geçmiş saatine dokunulduysa pencere sıradaki tam saatle açılır
  const newAt = (day: string, hhmm: string) => {
    if (day < today) return Alert.alert('Geçmiş tarihe seans eklenemez', 'Bugünü ya da ileri bir günü seç.');
    const iso = trToIso(day, hhmm);
    setForm({ preset: Date.parse(iso) > Date.now() ? { starts_at: iso } : null });
  };
  const addNew = () => { tick(); return (kind !== 'list' && kind !== 'week' && anchor > today ? newAt(anchor, '10:00') : setForm({ preset: null })); };

  // Parmakla kaydırma: sola = sonraki, sağa = önceki. Yatay hareket belirginse devralır (dikey kaydırma bozulmaz).
  const drag = useRef(new Animated.Value(0)).current;
  const stepRef = useRef(step); stepRef.current = step;
  const calm = useRef(false);
  const reduce = useReduceMotionState();
  calm.current = reduce === true;
  useEffect(() => { if (reduce) { drag.stopAnimation(); drag.setValue(0); } }, [reduce, drag]);
  const turn = useRef(0);   // ok ya da görünüm değişince artar: yarım kalan kaydırma ikinci kez ilerletmez
  const pan = useMemo(() => {
    const native = Platform.OS !== 'web';
    const touch = native || (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0);
    const back = () => Animated.timing(drag, { toValue: 0, duration: 140, useNativeDriver: native }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => touch && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => { if (!calm.current) drag.setValue(g.dx * 0.5); },
      onPanResponderTerminate: back,
      onPanResponderRelease: (_, g) => {
        const go = Math.abs(g.dx) > 56 || Math.abs(g.vx) > 0.6 ? (g.dx < 0 ? 1 : -1) : 0;
        if (!go) return back();
        track('calendar.swipe', { dir: go });
        if (calm.current) return stepRef.current(go);
        const mine = turn.current;
        Animated.timing(drag, { toValue: go > 0 ? -90 : 90, duration: 110, useNativeDriver: native }).start(({ finished }) => {
          if (mine !== turn.current) return;
          stepRef.current(go);
          if (!finished) return;
          drag.setValue(go > 0 ? 60 : -60);
          Animated.timing(drag, { toValue: 0, duration: 170, useNativeDriver: native }).start();
        });
      },
    });
  }, [drag]);
  // Ok ya da görünüm değişince yeni içerik geldiği yönden kısa kaymayla yerine oturur (kaydırmadaki hareketin aynısı)
  const settle = (dir: number) => {
    turn.current += 1;
    if (calm.current) return;
    drag.setValue(dir > 0 ? 36 : -36);
    Animated.timing(drag, { toValue: 0, duration: MOTION.settle, useNativeDriver: NATIVE }).start();
  };
  const slideStep = (n: number) => { settle(n); step(n); };
  const firstKind = useRef(kind);
  useLayoutEffect(() => { if (firstKind.current !== kind) { firstKind.current = kind; settle(1); } }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const swipeStyle = { transform: [{ translateX: drag }], opacity: drag.interpolate({ inputRange: [-90, 0, 90], outputRange: [0.35, 1, 0.35], extrapolate: 'clamp' }) };
  const openClient = (c: Client, tab: Tab) => { setDetail(null); onOpenClient(c, tab); };
  const nameOf = (x: Session) => clientOf(x.link_id)?.child_name ?? (x.link_id ? 'Paylaşım bitti' : x.title || 'Blok');
  const common: ViewCommon = { today, sessions: inRange, external, nameOf, asks, onOpen: setDetail, onExt: showOther };

  // Başlık ve alt satır
  const count = (from: string, to: string) => inRange.filter((x) => { const d = trDay(x.starts_at); return d >= from && d <= to && countable(x); }).length;
  const yearOf = (d: string) => d.slice(0, 4) !== today.slice(0, 4);
  const title = kind === 'day' ? (wide ? longDay(anchor) : dayTitle(anchor)) : kind === 'month' ? monthTitle(anchor)
    : kind === 'multi' ? rangeTitle(visible[0], visible[1], yearOf(visible[1]), !wide) : rangeTitle(week[0], week[6], wide || yearOf(week[6]), !wide);
  const sub = (() => {
    if (kind === 'day') { const n = count(anchor, anchor); return anchor === today ? `Bugün · ${n} seans` : n ? `${n} seans` : 'Seans yok'; }
    if (kind === 'multi') return `2 gün · ${count(visible[0], visible[1])} seans`;
    if (kind === 'month') return `${showsToday ? 'Bu ay ' : ''}${monthStats.total} seans`;
    return `${showsToday ? 'Bu hafta ' : ''}${count(week[0], week[6])} seans`;
  })();

  // Sahip için uzman süzgeci (tek düğme + menü)
  const whoLabel = who === 'all' ? 'Hepsi' : who === 'mine' ? 'Benim' : team.find((m) => m.id === who)?.name ?? 'Uzman';
  const whoButton = owner && team.length > 1 ? (
    <Pressable onPress={(e) => openWhoMenu({ title: 'Kimin takvimi?', items: [{ id: 'all', label: 'Hepsi' }, { id: 'mine', label: 'Benim' },
      ...team.filter((m) => m.id !== me.id).map((m) => ({ id: m.id, label: m.name }))].map((o) => ({ label: o.label, checked: who === o.id, onPress: () => setWho(o.id) })) }, e)}
      accessibilityRole="button" accessibilityLabel={`Uzman: ${whoLabel}. Değiştir`} testID="cal-who"
      style={({ pressed }) => [L.whoBtn, wide && { height: 36 }, pressed && { opacity: 0.8 }]}>
      <Ionicons name="people-outline" size={16} color={colors.ink} />
      <Text style={L.whoText} numberOfLines={1}>{whoLabel}</Text>
      <Ionicons name="chevron-down" size={14} color={colors.muted} />
    </Pressable>
  ) : null;

  const sheets = (
    <>
      <SessionSheet open={!!form} me={me} team={team} clients={clients} settings={settings}
        editing={form?.editing} preset={form?.preset} onClose={() => setForm(null)} onSaved={() => { setForm(null); changed(); }} />
      <SessionDetailSheet session={detail} client={detail ? clientOf(detail.link_id) : null} me={me} team={team}
        onClose={() => setDetail(null)} onChanged={changed}
        onEdit={(x) => { setDetail(null); setTimeout(() => setForm({ editing: x }), 250); }}
        onOpenClient={openClient} />
      <CalendarSettingsSheet open={settingsOpen} me={me} settings={settings}
        onClose={() => setSettingsOpen(false)} onChanged={changed} />
      {whoMenu}
    </>
  );
  const leftButton = shell?.phone ? <MenuButton /> : <IconButton name="chevron-back" onPress={onBack} label="Geri" />;

  if (missing) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={L.topBar}>{!wide && leftButton}<Text style={[L.title, { fontSize: 24 }]}>Takvim</Text></View>
        <View style={{ padding: 16, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
          <Notice icon="alert-circle-outline" text={NOT_READY} />
        </View>
      </SafeAreaView>
    );
  }

  const prevNext = (size: number) => (['prev', 'next'] as const).map((k, i) => (
    <Pressable key={k} onPress={() => { tick(); slideStep(i ? 1 : -1); }} accessibilityRole="button" accessibilityLabel={STEP_LABEL[kind][i]} testID={`cal-${k}`}
      style={({ pressed }) => [L.round, { width: size, height: size, borderRadius: size / 2 }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={i ? 'chevron-forward' : 'chevron-back'} size={18} color={colors.ink} />
    </Pressable>
  ));
  const loading = sessions === null ? <ActivityIndicator color={colors.ink} style={{ marginTop: 40 }} /> : null;

  /* ---------- Geniş düzen (web, iPad web görünümü) ---------- */
  if (wide) {
    const sideRight = width >= 1100;
    const side = kind === 'month' ? (
      <View style={{ gap: 12, width: sideRight ? 300 : '100%' }}>
        <DayCard {...common} day={anchor} title={dayTitle(anchor)} onNew={(d) => newAt(d, '10:00')} />
        <View style={[st2.card, { gap: 10 }]}>
          <Text style={s.label}>Bu ay</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Mini n={monthStats.total} t="seans" /><Mini n={monthStats.done} t="yapıldı" /><Mini n={monthStats.missed} t="yapılmadı" />
          </View>
        </View>
      </View>
    ) : (
      <SideCards today={today} todayList={todayList} weekStats={weekStats} asked={shown.filter((x) => asks.has(x.id))} due={due} nameOf={nameOf}
        onOpen={setDetail} width={sideRight ? 300 : '100%'} />
    );
    const body = kind === 'month'
      ? <MonthGrid grid={grid} today={today} selected={anchor} sessions={inRange} nameOf={nameOf} asks={asks} onPick={(d) => { tick(); setAnchor(d); }} wide />
      : kind === 'list'
        ? <View style={{ gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' }}>{week.map((d) => <DayCard key={d} {...common} day={d} onNew={(x) => newAt(x, '10:00')} />)}</View>
        : <TimeGrid {...common} days={visible} onNew={newAt} hourH={64} compact={kind !== 'day'} header={kind === 'multi' ? 'multi' : 'week'} minWidth={kind === 'week' ? 720 : undefined} />;
    return (
      <SafeAreaView style={s.safe} edges={PAGE_EDGES}>
        <View style={{ flex: 1, width: '100%', maxWidth: 1400, alignSelf: 'center' }}>
          <View style={L.webHead}>
            <View style={[L.webDate, width < 1100 && { width: '100%' }]}>
              <Text style={[L.title, { fontSize: 24, flexShrink: 1 }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable onPress={() => { tick(); slideStep(-1); }} accessibilityRole="button" accessibilityLabel={STEP_LABEL[kind][0]} testID="cal-prev" style={({ pressed }) => [L.webBtn, pressed && { opacity: 0.7 }]}>
                  <Ionicons name="chevron-back" size={16} color={colors.ink} />
                </Pressable>
                <Pressable onPress={goToday} accessibilityRole="button" accessibilityLabel="Bugüne git" testID="cal-today" style={({ pressed }) => [L.webBtn, { width: 'auto', paddingHorizontal: 12 }, pressed && { opacity: 0.7 }]}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>Bugün</Text>
                </Pressable>
                <Pressable onPress={() => { tick(); slideStep(1); }} accessibilityRole="button" accessibilityLabel={STEP_LABEL[kind][1]} testID="cal-next" style={({ pressed }) => [L.webBtn, pressed && { opacity: 0.7 }]}>
                  <Ionicons name="chevron-forward" size={16} color={colors.ink} />
                </Pressable>
              </View>
            </View>
            <View style={L.seg} accessibilityRole="tablist" accessibilityLabel="Görünüm">
              {WEB_VIEWS.map((o) => {
                const on = webView === o.id;
                return (
                  <Pressable key={o.id} onPress={() => chooseWeb(o.id)} accessibilityRole="tab" aria-selected={on} testID={`cal-web-${o.id}`}
                    style={[L.segItem, on && L.segOn]}>
                    <Text style={{ fontSize: 14, fontWeight: on ? '600' : '500', color: on ? colors.ink : colors.muted }}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {whoButton}
            <Pressable onPress={() => setSettingsOpen(true)} accessibilityRole="button" accessibilityLabel="Takvim ayarları" testID="cal-settings" style={({ pressed }) => [L.webBtn, pressed && { opacity: 0.7 }]}>
              <Ionicons name="options-outline" size={17} color={colors.ink} />
            </Pressable>
            <Pressable onPress={addNew} accessibilityRole="button" accessibilityLabel="Yeni seans" testID="cal-add" style={({ pressed }) => [L.webAdd, pressed && { opacity: 0.85 }]}>
              <Ionicons name="add" size={18} color={colors.onInk} />
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.onInk }}>Seans</Text>
            </Pressable>
          </View>
          {!!error && <Text style={[s.small, { color: colors.danger, paddingHorizontal: 24 }]}>{error}</Text>}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, ...pageBottom, paddingTop: 4 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}>
            {loading ?? (
              <View style={{ flexDirection: sideRight ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}>
                <Animated.View {...pan.panHandlers} style={[{ flex: 1, minWidth: 0, width: '100%' }, swipeStyle]}>
                  {body}
                  {kind !== 'list' && <Legend ask={inRange.some((x) => asks.has(x.id))} block={external.length > 0 || inRange.some((x) => !x.link_id)} />}
                </Animated.View>
                {side}
              </View>
            )}
          </ScrollView>
        </View>
        {sheets}
      </SafeAreaView>
    );
  }

  /* ---------- Telefon ve iPad görünümü ---------- */
  const pickStrip = (d: string) => {
    tick();
    if (kind === 'list') {
      // Liste: o günün kartına kaydır
      const y = dayY.current[d];
      if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, bodyTop.current + listTop.current + y - 8), animated: !calm.current });
      return setAnchor(d);
    }
    setAnchor(d);
  };
  const bottomGap = Math.max(insets.bottom, 12) + 12;
  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={{ flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
        <View style={L.topBar}>
          {leftButton}
          <View style={{ flex: 1 }} />
          <ViewSwitcher view={phoneView} onPick={choosePhone} onSettings={() => setSettingsOpen(true)} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" ref={scrollRef} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomGap + 52 + 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}>
          <View style={L.titleRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={L.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityRole="header">{title}</Text>
              <Text style={L.sub} numberOfLines={1}>{sub}</Text>
            </View>
            {prevNext(40)}
          </View>
          {!!whoButton && <View style={{ marginTop: 12, flexDirection: 'row' }}>{whoButton}</View>}
          {!!error && <Text style={[s.small, { color: colors.danger, marginTop: 8 }]}>{error}</Text>}
          {loading ?? (
            <Animated.View {...pan.panHandlers} onLayout={(e) => { bodyTop.current = e.nativeEvent.layout.y; }} style={[{ marginTop: 16, gap: 12 }, swipeStyle]}>
              {kind !== 'month' && <WeekStrip week={week} today={today} selected={kind === 'multi' ? visible : [anchor]} sessions={shown} onPick={pickStrip} />}
              {kind === 'list' && (
                <View style={{ gap: 12 }} onLayout={(e) => { listTop.current = e.nativeEvent.layout.y; }}>
                  {week.map((d) => <DayCard key={d} {...common} day={d} onNew={(x) => newAt(x, '10:00')} onLayout={(y) => { dayY.current[d] = y; }} />)}
                </View>
              )}
              {kind === 'day' && <TimeGrid {...common} days={[anchor]} onNew={newAt} hourH={56} />}
              {kind === 'multi' && (
                <>
                  <TimeGrid {...common} days={visible} onNew={newAt} hourH={56} compact header="multi" />
                  <Text style={{ fontSize: 13, color: colors.muted }}>Yana kaydırınca sonraki günler gelir.</Text>
                </>
              )}
              {kind === 'month' && (
                <>
                  <MonthGrid grid={grid} today={today} selected={anchor} sessions={inRange} nameOf={nameOf} asks={asks} onPick={(d) => { tick(); setAnchor(d); }} />
                  <DayCard {...common} day={anchor} title={dayTitle(anchor)} onNew={(d) => newAt(d, '10:00')} />
                </>
              )}
              {(kind === 'multi' || kind === 'month') && <Legend ask={inRange.some((x) => asks.has(x.id))} block={external.length > 0 || inRange.some((x) => !x.link_id)} />}
            </Animated.View>
          )}
        </ScrollView>
        {/* Yüzen düğmeler: solda "Bugün" (bugün görünüyorsa gizli), sağda "+ Seans" */}
        {!showsToday && (
          <Pressable onPress={goToday} accessibilityRole="button" accessibilityLabel="Bugüne git" testID="cal-today"
            style={({ pressed }) => [L.fabToday, { bottom: bottomGap }, pressed && { opacity: 0.85 }]}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}>Bugün</Text>
          </Pressable>
        )}
        <Pressable onPress={addNew} accessibilityRole="button" accessibilityLabel="Yeni seans" testID="cal-add"
          style={({ pressed }) => [L.fabAdd, { bottom: bottomGap }, pressed && { opacity: 0.9 }]}>
          <Ionicons name="add" size={20} color={colors.onInk} />
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.onInk }}>Seans</Text>
        </Pressable>
      </View>
      {sheets}
    </SafeAreaView>
  );
}

const Mini = ({ n, t }: { n: number; t: string }) => (
  <View style={{ minWidth: 60, flex: 1 }}><Text style={{ fontSize: 20, fontWeight: '700', color: colors.ink }}>{n}</Text><Text style={s.small}>{t}</Text></View>
);

// Geniş düzende sağ sütun (Gün / Hafta / Liste): Bugün · Bu hafta · aile yeni saat öneriyor · Notu bekleyen
function SideCards({ today, todayList, weekStats, asked, due, nameOf, onOpen, width }: {
  today: string; todayList: Session[]; weekStats: { total: number; done: number; missed: number }; asked: Session[]; due: Session[];
  nameOf: (x: Session) => string; onOpen: (x: Session) => void; width: number | '100%';
}) {
  return (
    <View style={{ gap: 12, width }}>
      <View style={st2.card}>
        <Text style={s.label}>Bugün · {shortDay(today)}</Text>
        {todayList.length === 0 && <Text style={[s.small, { marginTop: 6 }]}>Bugün seans yok.</Text>}
        {todayList.map((x) => (
          <Pressable key={x.id} onPress={() => onOpen(x)} accessibilityRole="button" accessibilityLabel={`${nameOf(x)}, ${timeRange(x)}`}
            style={({ pressed }) => [s.row, { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: 6 }, pressed && { opacity: 0.7 }]}>
            <Text style={[s.body, { width: 48, fontWeight: '700', fontVariant: ['tabular-nums'] }]}>{timeRange(x).slice(0, 5)}</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.body} numberOfLines={1}>{nameOf(x)}</Text>
            </View>
            {!!x.link_id && <StatusChip status={x.status} by={x.cancelled_by} small />}
          </Pressable>
        ))}
      </View>
      <View style={[st2.card, { gap: 10 }]}>
        <Text style={s.label}>Bu hafta</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Mini n={weekStats.total} t="seans" /><Mini n={weekStats.done} t="yapıldı" /><Mini n={weekStats.missed} t="yapılmadı" />
        </View>
      </View>
      {asked.length > 0 && (
        <View style={[st2.card, { backgroundColor: colors.amberBg }]}>
          <View style={[s.row, { gap: 6 }]}><Ionicons name="time-outline" size={16} color={colors.amber} /><Text style={[s.label, { color: colors.amber }]}>Aile yeni saat öneriyor</Text></View>
          {asked.slice(0, 6).map((x) => (
            <Pressable key={x.id} onPress={() => onOpen(x)} style={{ paddingVertical: 6 }} accessibilityRole="button">
              <Text style={s.body}>{nameOf(x)} <Text style={s.small}>· {shortDay(trDay(x.starts_at))} {timeRange(x).slice(0, 5)}</Text></Text>
            </Pressable>
          ))}
        </View>
      )}
      {due.length > 0 && (
        <View style={st2.card}>
          <Text style={s.label}>Notu bekleyen {due.length} seans</Text>
          {due.slice(0, 6).map((x) => (
            <Pressable key={x.id} onPress={() => onOpen(x)} style={{ paddingVertical: 6 }} accessibilityRole="button">
              <Text style={s.body}>{nameOf(x)} <Text style={s.small}>· {shortDay(trDay(x.starts_at))}</Text></Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const st2 = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, ...glass.card },
});

const L = StyleSheet.create({
  topBar: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginTop: 8, backgroundColor: 'transparent' },
  titleRow: { marginTop: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, lineHeight: 34, color: colors.text },
  sub: { marginTop: 2, fontSize: 15, lineHeight: 20, color: colors.muted },
  round: { backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  whoBtn: { height: 40, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 220, ...shadow.card },
  whoText: { fontSize: 14, fontWeight: '600', color: colors.ink, flexShrink: 1 },
  fabToday: { position: 'absolute', left: 16, height: 48, paddingHorizontal: 18, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', ...glass.controlFloat },
  fabAdd: { position: 'absolute', right: 16, height: 52, paddingLeft: 16, paddingRight: 20, borderRadius: 26, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', gap: 6, ...glass.inkFloat },
  webDate: { flexDirection: 'row', alignItems: 'center', gap: 10, flexGrow: 1, minWidth: 0 },
  webHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  webBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  seg: { flexDirection: 'row', ...glass.control, backgroundColor: colors.inset, borderRadius: 10, padding: 3, gap: 2 },
  segItem: { height: 32, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.card, ...shadow.card },
  webAdd: { height: 36, paddingLeft: 10, paddingRight: 14, borderRadius: 10, ...glass.ink, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', gap: 4 },
});

