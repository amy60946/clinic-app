// Danışan › Davranışlar ve Olaylar (rakipteki "Target behaviors & reported incidents"e sadık; kullanıcı isteği 9 Kasım 2026).
// Düzen (kullanıcı kararları 3 Aralık 2026, 5. tur: D1 → B, D2 → yüzen "+", D3 → alttan pencere + özetli açılır satırlar, D4):
// üç sekme: Hedef davranışlar · Diğer olaylar · Arşiv. Büyük başlık ve yuvarlak simge yok (bölümün adı alt çubukta / sol menüde).
//  - Telefon ve iPad görünümü: hap sekmeler yana kayar (Arşiv kenardan yarım görünür), parmakla sağa sola kaydırınca sekme değişir;
//    "+" yüzen yuvarlak düğme (ClientScreen çizer, alt çubuğun üstünde, her sekmede); hedef davranışa dokununca ayrıntı alttan
//    açılan pencerede (aşağı çekince kapanır): açıklama + özetli açılır satırlar (Stratejiler, Dönemler, Olaylar açık).
//    Olaylar ve Diğer olaylar dar ekranda tablo değil, ekrana sığan kartlar (IncidentCard; 7 Aralık 2026, C1–C2).
//  - Geniş ekran (web): sekmeler üstte tıklanır, "+ Hedef davranış ekle" aynı satırda sağda; liste solda, seçilen davranışın
//    ayrıntısı sağda (ilk davranış seçili gelir, satırların hepsi açık). Kaydırma ve alt alta açılır kart yok.
// "Ebeveyn deneyimini önizle" hedef davranış listesinin altında. Ayar (Düzenle · Arşivle) ve "Geri al" ayrıntının başlığında.
// Diğer olaylar: hedefe bağlı olmayan olaylar ve ebeveynin Moyo'daki "Davranış kaydı" (abc_events), yeniden eskiye.
// Olayları ebeveyn ParentApp'ten bildirir; uzman yalnız okur. focus: bildirimden gelen kayıt: sekmesi ve davranışı açılır, satır vurgulanır.
// Rapor Aşama 2 (ortak akislar.md 24 "Rapor Aşama 2" 4–5; sunucuda yoksa görünmez): formda yön ve tetikleyici / sonuç listeleri,
// ayrıntıda müdahale işaretleri (kullanıcıya "Dönemler", "+ Yeni dönem"), strateji listesi değişince "Yeni bir dönem mi başlıyor?"
// (7 Aralık 2026'dan beri açık gelir), tabloda ebeveynin seçimi.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Alert, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass } from '../../theme';
import { Cta, Input, Notice, IconButton, Toggle, ReadError } from '../../components/ui';
import { useActionMenu, confirmSpec } from '../../components/ActionMenu';
import AbcVoice from '../../components/AbcVoice';
import PillTabs from '../../components/PillTabs';
import BottomSheet from '../../components/BottomSheet';
import type { ClientCtx } from '../client/ClientScreen';
import { SheetFrame, GhostButton } from '../../components/SheetFrame';
import { track } from '../../lib/track';
import { useCached } from '../../lib/cached';
import { mainKind, type TTarget } from '../../lib/trendCore';
import { saveTarget } from '../../lib/targetStore';
import { newGroupId } from '../../lib/routineCore';
import type { TargetTopic } from '../../lib/reportTargets';
import { NO_TARGET, readTarget, TargetFields, TargetHint, TargetLine, targetStarted, type TargetDraft } from '../client/report/TargetsCard';
import { useLayout } from '../../lib/layout';
import { SwipeTabs, hScrollGuard } from '../../lib/tabSwipe';
import { loadAbcEvents, listGoals } from '../../lib/clinic';
import { loadParents } from '../../lib/parents';
import { longDate } from '../../lib/trendText';
import type { AbcEvent } from '../../lib/metrics';
import {
  TargetBehavior, Incident, LogType, BehaviorDraft, LOG_TYPES, MAX_STRATEGIES, responseLabel, typesShown, detailCols, toggleLogType,
  dayLabel, timeLabel, loadBehaviors, loadIncidents, saveBehavior, archiveBehavior, restoreBehavior, cleanStrategies, BehaviorsNotInstalled,
  Phase2, BehaviorPhase, PhaseKind, Direction, DIRECTIONS, cleanOptions, strategiesChanged, phase2Supported, loadPhases, savePhase, deletePhase,
} from '../../lib/behaviors';
import { PhaseList, PhaseSheet, PhaseDraft, OptionList } from './PhaseParts';
import {
  useBehaviorSuggest, NameSuggest, RoutineOffer, RoutineCtx, DescSuggest, StrategySuggest, OptionSuggest, LogWhy, SuggestedBadge, entryFor,
} from './SuggestParts';
import { record, derive, leftovers, strip, isStale, summary as appliedSummary, type Applied, type AppliedForm } from '../../lib/suggestApplied';
import { fillSlots } from '../../lib/behaviorSuggest';
import { MAX_OPTIONS } from '../../lib/behaviors';
import { childBand } from '../../lib/routineCore';
import TopicCard from '../../components/TopicCard';
import RecCard from '../../components/RecCard';
import { LIBRARY } from '../../lib/behaviorLibrary';
import { behaviorRecs, type BehaviorRec } from '../../lib/recEngine';
import { useRecHidden } from '../../lib/recHidden';
import { behaviorPill, type BehaviorPill } from '../../lib/behaviorPill';
import { behaviorStrip } from '../../lib/behaviorStrip';
import { trDay } from '../../lib/sessionCore';
import type { Task } from '../../lib/metrics';
import { OTHER, OtherRow, BehaviorFocus, otherRows, locateFocus, abcWhen, incidentKey } from '../../lib/behaviorRows';
import IncidentPreview, { PreviewBehavior } from './IncidentPreview';
import IncidentCard, { ChoiceChip } from './IncidentCard';
import { errorText, NOT_READY } from '../../lib/errors';
import { useSubmit } from '../../lib/once';
import { useClientConfig, BEHAVIOR_LOG_TYPES_FLAG } from '../../lib/clientConfig';
import { Modal } from '../../components/KeyboardSpace';
import { byText } from '../../lib/trCase';
import { currentProps } from '../../lib/a11y';

export type { BehaviorFocus } from '../../lib/behaviorRows';

const FOOT = { height: 48, marginTop: 0, paddingHorizontal: 18 };
const HEAD_BTN = { height: 44, marginTop: 0, paddingHorizontal: 16 };

type Props = ClientCtx & {
  sample?: boolean;
  hint?: React.ReactNode;   // dar düzende bölümün tek seferlik ipucu: sekmelerin altında çizilir
  // Bildirimden geliş: abc_event → { kind: 'abc', id: data.abc_id }, behavior_incident → { kind: 'incident', id: data.incident_id }
  focus?: BehaviorFocus | null;
  // Satırı kaydırma alanında görünür yapar (iOS'ta danışan ekranının ScrollView'u ile). Verilmezse web'de scrollIntoView, iOS'ta kaydırma yok.
  onScrollTo?: (node: View) => void;
  onTop?: () => void;                 // parmakla sekme değişince liste baştan görünür
};

const NO_P2: Phase2 = { behavior: false, phases: false };
// Bölümün okuduğu her şey tek kayıtta (bellekte 'behaviors:<bağ>'); boş değerler sabit (her çizimde yeni dizi olmasın)
type Loaded = {
  list: TargetBehavior[]; incidents: Incident[]; abc: AbcEvent[]; goals: Record<string, string>; parents: Record<string, string>;
  p2: Phase2; phases: BehaviorPhase[] | null; phasesLost?: boolean;
};
const NONE: never[] = [];
const NO_NAMES: Record<string, string> = {};
const PERIOD_LABEL = 'Strateji listesi değişti';

type TabId = 'targets' | 'other' | 'archive';
const TABS: readonly TabId[] = ['targets', 'other', 'archive'];

export default function BehaviorsTab({ client, me, data, today, sample, focus, onScrollTo, onTop, setFab, hint, topics, refreshTopics }: Props) {
  const { desktop, width } = useLayout();
  const stack = width < 900;   // dar web penceresi: liste ile ayrıntı yan yana sığmaz, alt alta
  const [tab, setTab] = useState<TabId>('targets');
  const [picked, setPicked] = useState<string | null>(null);  // telefonda penceresi açık, geniş ekranda sağda gösterilen hedef davranış
  const [hl, setHl] = useState<string | null>(null);         // vurgulanan satır (bildirimden gelen kayıt)
  const [lost, setLost] = useState(false);                    // bildirimdeki kayıt bulunamadı
  // prefill: öneri motorundan "Ekle" (ad ve yön dolu gelir; formdaki öneri kutuları gerisini önerir)
  const [sheet, setSheet] = useState<null | { edit: TargetBehavior | null; prefill?: Prefill } | 'preview'>(null);
  const [phaseSheet, setPhaseSheet] = useState<null | { behavior: TargetBehavior; edit: BehaviorPhase | null; kind: PhaseKind; label?: string }>(null);
  const [menu, openMenu] = useActionMenu();
  // Kayıt türü çoklu seçim: Moyo güncellenene dek kapalı (eski Moyo çok türlü davranışa olay gönderemez; ortak akislar.md 27.3)
  const multiType = useClientConfig().flag(BEHAVIOR_LOG_TYPES_FLAG);
  const abcFallback = useRef(data.abc);
  abcFallback.current = data.abc;
  const sheetScroll = useRef<ScrollView>(null);
  const sheetContent = useRef<View>(null);

  // Yedi okuma birlikte ve bellekte ("Moyo Mercek: G2"): bölüm yeniden açılınca liste beklemeden görünür, yenisi arkada okunur;
  // kayıttan sonra da liste ekranda kalır. Okunamazsa eldeki liste durur, üstte "Yüklenemedi".
  const loadAll = useCallback(async (): Promise<Loaded> => {
    const [bs, is, ab, gs, ps, sup, ph] = await Promise.all([
      loadBehaviors(client.link_id),
      loadIncidents(client.link_id),
      // davranış kaydı okunamazsa danışan verisindeki kopya (ekranı durdurmaz)
      loadAbcEvents(client.child_id).catch(() => abcFallback.current),
      listGoals(client.link_id).then((g) => Object.fromEntries(g.map((x) => [x.id, x.title]))).catch(() => ({} as Record<string, string>)),
      loadParents(client.link_id, client.parents)
        .then((p) => Object.fromEntries(p.filter((x) => x.id).map((x) => [x.id as string, x.name]))).catch(() => ({} as Record<string, string>)),
      // Rapor Aşama 2: yoklama ya da okuma olmazsa alanlar gizli kalır (ekranı durdurmaz)
      phase2Supported().catch(() => NO_P2),
      loadPhases(client.link_id).catch(() => 'okunamadı' as const),
    ]);
    return { list: bs, incidents: is, abc: ab, goals: gs, parents: ps, p2: sup, phases: sup.phases && ph !== 'okunamadı' ? ph : null, phasesLost: ph === 'okunamadı' };
  }, [client.link_id, client.child_id, client.parents]);
  const loaded = useCached<Loaded>(sample ? null : `client:${client.link_id}|behaviors`, loadAll);
  const got = loaded.data;
  const missing = !got && loaded.error instanceof BehaviorsNotInstalled;
  const error = loaded.error && !(loaded.error instanceof BehaviorsNotInstalled) ? errorText(loaded.error) : null;
  const list: TargetBehavior[] | null = got ? got.list : null;
  const incidents: Incident[] = got?.incidents ?? NONE;
  const abc: AbcEvent[] = got?.abc ?? NONE;
  const goals = got?.goals ?? NO_NAMES;
  const parents = got?.parents ?? NO_NAMES;
  const p2 = got?.p2 ?? NO_P2;
  const phases = got ? got.phases : null;   // null: tablo yok (müdahale işareti gizli)
  const reload = loaded.reload;

  const shown = useMemo(() => (list ?? []).filter((b) => !b.archived), [list]);
  const archived = useMemo(() => (list ?? []).filter((b) => b.archived), [list]);
  const others = useMemo(() => otherRows(incidents, list ?? [], abc), [incidents, list, abc]);
  // Öneri motoru (13 Aralık 2026; src/lib/recEngine.ts): ailenin hedefe bağlamadan bildirdikleri ve azaltılacak hedefin karşı davranışı.
  // Yalnız bu cihazda hesaplanır; "Gösterme" danışan başına bu cihazda saklanır. Örnek ailede yok.
  const [recHidden, hideRec] = useRecHidden(sample ? null : client.link_id);
  const recs = useMemo(() => (got && !sample ? behaviorRecs({ library: LIBRARY, targets: got.list, incidents: got.incidents, abc: got.abc, hidden: recHidden, today }) : []),
    [got, sample, recHidden, today]);
  const addFromRec = (r: { key: string; item: BehaviorRec }) => {
    setSheet({ edit: null, prefill: { key: r.key, title: r.item.name, direction: r.item.direction } });
    track('behavior.add_open', { from: 'rec' });
  };
  const recCard = recs.length > 0 && tab === 'targets' && (
    <RecCard surface="behavior" testID="behavior-recs" onHide={hideRec}
      info="Ailenin bildirdiği olaylardan ve hedef davranışlardan bu cihazda hesaplanır; sen eklemedikçe bir şey değişmez."
      rows={recs.map((r) => ({
        key: r.key, title: r.item.name, reasons: r.reasons, source: r.source, icon: r.source === 'pair' ? 'swap-horizontal-outline' : 'chatbubble-ellipses-outline',
        kind: r.item.direction === 'increase' ? 'Artırılacak davranış' : 'Azaltılacak davranış',
        action: { label: 'Ekle', a11y: `Hedef davranış olarak ekle: ${r.item.name}`, onPress: () => addFromRec(r) },
      }))} />
  );
  const otherCols = useMemo(() => otherColumns(goals, parents), [goals, parents]);

  // Yüzen "+" (telefon ve iPad görünümü): danışan ekranı çizer, alt çubuğun üstünde; her sekmede yeni hedef davranış formunu açar.
  // Geniş ekranda düğme sekme satırının sağında.
  const ready = !sample && !missing && !!list;
  useEffect(() => {
    if (!setFab || !ready || desktop) return;
    setFab({ label: 'Hedef davranış ekle', onPress: () => { setSheet({ edit: null }); track('behavior.add_open', { from: 'fab' }); } });
    return () => setFab(null);
  }, [setFab, ready, desktop]);

  // Bildirimden gelen kayıt: sekmesi ve (hedef davranışsa) ayrıntısı açılır, satır vurgulanır; bulunamazsa bir kez yeniden okur
  const rows = useRef(new Map<string, View>());
  const applied = useRef<string | null>(null);
  const retried = useRef<string | null>(null);
  const pendingScroll = useRef<string | null>(null);
  const focusKey = focus ? `${focus.kind}:${focus.id}` : null;
  useEffect(() => {
    if (!focus || !focusKey || !list || applied.current === focusKey) return;
    const place = locateFocus(focus, list, incidents, abc);
    if (!place) {
      if (retried.current !== focusKey) { retried.current = focusKey; reload(); } else { applied.current = focusKey; setLost(true); }
      return;
    }
    applied.current = focusKey;
    setLost(false);
    if (place.card === OTHER) { setTab('other'); setPicked(null); } else { setTab(place.archived ? 'archive' : 'targets'); setPicked(place.card); }
    setHl(place.row);
    pendingScroll.current = place.row;
  }, [focusKey, list, incidents, abc]); // eslint-disable-line react-hooks/exhaustive-deps
  const inSheet = !desktop && !!picked;
  useEffect(() => {
    if (!pendingScroll.current) return;
    // pencere açılırken satır henüz yerinde değil: açılış bitince kaydır
    const t = setTimeout(() => {
      const key = pendingScroll.current;
      const node = key ? rows.current.get(key) : undefined;
      if (!node) return;
      pendingScroll.current = null;
      if (Platform.OS === 'web') { (node as unknown as { scrollIntoView?: (o: object) => void }).scrollIntoView?.({ block: 'center', behavior: 'smooth' }); return; }
      if (inSheet) {
        const host = sheetContent.current;
        if (host) node.measureLayout(host as any, (_x, y) => sheetScroll.current?.scrollTo({ y: Math.max(0, y - 60), animated: true }), () => {});
      } else onScrollTo?.(node);
    }, inSheet ? 420 : 150);
    return () => clearTimeout(t);
  }, [hl, tab, inSheet, onScrollTo]);
  const rowRef = useCallback((key: string) => (node: View | null) => { if (node) rows.current.set(key, node); else rows.current.delete(key); }, []);

  if (sample) return <Notice icon="locate-outline" text="Davranışlar ve olaylar gerçek danışanlarda: aileyi davet et, sonra buradan hedef davranış tanımla; ebeveyn olayları aile uygulamasından bildirir." />;
  if (missing) return <Notice icon="alert-circle-outline" text={NOT_READY} />;
  // hiç okunamadı: "henüz yok" ve "0" yazan sekmeler çizilmez
  if (error && !got) return <ReadError text={`Davranışlar okunamadı: ${error}`} onRetry={() => { reload(); }} />;
  if (!list) return <ActivityIndicator color={colors.ink} style={{ marginTop: 30 }} />;

  // false: kaydedilemedi; form açık kalır, yazılanlar silinmez (useSubmit)
  const run = async (fn: () => Promise<unknown>) => {
    try { await fn(); } catch (e) { Alert.alert('Kaydedilemedi', errorText(e)); return false; }
    try { await reload(); } catch { Alert.alert('Kaydedildi', 'Ekran yenilenemedi. Bağlantını kontrol edip sayfayı yeniden aç.'); }
    return true;
  };
  const phasesOf = (id: string) => (phases ?? []).filter((p) => p.behavior_id === id);
  // Kaydet: hedef davranış, sonra istenmişse bugün "yeni dönem" işareti (işaret kaydedilemezse davranış yine kaydedilmiş kalır)
  const saveSheet = (edit: TargetBehavior | null, prefill?: Prefill) => (d: BehaviorDraft, period: string | null, target?: NewTarget | null) => run(async () => {
    const newId = !edit && target ? newGroupId() : undefined;
    await saveBehavior({ ...d, id: edit?.id, newId, clinic_id: client.clinic_id, link_id: client.link_id });
    if (period && edit) {
      try {
        await savePhase({ clinic_id: client.clinic_id, link_id: client.link_id, behavior_id: edit.id, starts_on: today, label: period, kind: 'change', task_ids: [] });
      } catch (e) { Alert.alert('Yeni dönem işaretlenemedi', errorText(e)); }
    }
    if (newId && target) {
      try {
        await saveTarget(client, { kind: 'behavior', id: newId, title: d.title, ...target.topic }, target.value);
      } catch (e) { Alert.alert('Hedef davranış kaydedildi, sayısal hedef kaydedilemedi', errorText(e)); }
    }
    if (!sample) refreshTopics?.();
    if (!edit) setTab('targets');
    if (!edit && prefill) track('rec.accept', { surface: 'behavior', key: prefill.key, same: d.title.trim() === prefill.title });
  });
  // Yeni dönem › "Adım bağla" (kullanıcı kararı 7 Aralık 2026, üçüncü tur): dönem ailede olan bir ya da birkaç adıma bağlanır
  // (task_ids; ortak proposed/20261207100000_phase_task_ids.sql). Sunucu listeyi tutmuyorsa savePhase tek adımdan fazlasını reddeder.
  // Bu pencereden yeni rutin önerilmez (Ev Rutinleri › Aileye öner ve hedef davranış formundaki alışkanlık önerisi).
  const savePhaseOf = (b: TargetBehavior, edit: BehaviorPhase | null, kind: PhaseKind) => async (d: PhaseDraft) => {
    await savePhase({ ...d, id: edit?.id, kind: edit?.kind ?? kind, clinic_id: client.clinic_id, link_id: client.link_id, behavior_id: b.id });
    // "behavior.phase" savePhase'in içinde yazılır; bağ ayrıntısı ayrı olayla (çift sayım olmasın)
    if (d.task_ids.length) track('behavior.phase_link', { steps: d.task_ids.length });
    refreshTopics?.();   // rapor ve Gelişim eldeki eski dönemle çizilmesin
    await reload();
  };
  const removePhase = (p: BehaviorPhase, e?: any) => openMenu(confirmSpec('Dönem silinsin mi?',
    `"${p.label}" rapordan kalkar; karşılaştırma bir önceki döneme göre yapılır. Olaylar silinmez.`, 'Sil',
    () => run(async () => { await deletePhase(p.id); refreshTopics?.(); })), e);
  // arşivlenen / geri alınan davranış bulunduğu listeden çıkar: ayrıntısı kapanır (geniş ekranda sıradaki seçilir)
  const leave = (fn: () => Promise<unknown>) => run(async () => { await fn(); setPicked(null); refreshTopics?.(); });
  const gear = (b: TargetBehavior) => (e: any) => openMenu({ items: [
    { label: 'Düzenle', icon: 'create-outline', onPress: () => setSheet({ edit: b }) },
    { label: 'Arşivle', icon: 'archive-outline', destructive: true, onPress: () => openMenu(confirmSpec('Hedef davranış arşivlensin mi?',
      'Ebeveyn bu davranış için artık olay bildiremez. Kaydedilen olaylar silinmez; "Arşiv" sekmesinde durur, oradan geri alınabilir.', 'Arşivle',
      () => leave(() => archiveBehavior(b.id)), 'archive-outline')) },
  ] }, e);
  const add = () => { setSheet({ edit: null }); track('behavior.add_open', { from: desktop ? 'tabs' : 'empty' }); };
  const previewOf = (bs: TargetBehavior[]): PreviewBehavior[] => bs.map((b) => ({ id: b.id, title: b.title, strategies: b.strategies, log_types: b.log_types,
    parent_logging: b.parent_logging, antecedent_options: b.antecedent_options, consequence_options: b.consequence_options }));
  const incidentsOf = (id: string) => incidents.filter((i) => i.behavior_id === id);
  // kartın hap özeti (12 Aralık 2026): son 14 gün ve önceki 14 gün, olumlu tepki payı, Bulgu / Öneri
  // Sayılar kartın şeridinden (tek kaynak); rapor verisi henüz gelmediyse ya da davranış arşivdeyse şerit aynı kuralla burada kurulur
  const stripFor = (b: TargetBehavior) => (b.archived ? undefined : topics?.behaviors.find((t) => t.ref === b.id)?.strip)
    ?? behaviorStrip(mainKind(b.log_types), incidentsOf(b.id).map((i) => ({ day: trDay(i.occurred_at), count: i.count, duration_min: i.duration_min })),
      new Set(), trDay(b.started_at), today, b.direction !== 'increase');
  const pillOf = (b: TargetBehavior) => behaviorPill(incidentsOf(b.id), today, stripFor(b), b.parent_logging);
  const abcCount = others.filter((r) => r.kind === 'abc').length;

  const pickTab = (to: TabId, via: 'tap' | 'swipe') => { if (to === tab) return; setTab(to); if (via === 'swipe') onTop?.(); if (!desktop) setPicked(null); track('behavior.tab', { to, via }); };
  const open = (b: TargetBehavior) => { setPicked(b.id); track('behavior.open', { archived: b.archived }); };
  const tabList = tab === 'archive' ? archived : shown;
  // Telefonda: penceresi açık davranış. Geniş ekranda: seçilen, yoksa sekmenin ilk davranışı.
  const current = tab === 'other' ? null : desktop ? tabList.find((b) => b.id === picked) ?? tabList[0] ?? null : tabList.find((b) => b.id === picked) ?? null;

  const subOf = (b: TargetBehavior, n: number) => `Başlangıç: ${dayLabel(b.started_at)} · ${n} olay${b.archived ? '' : b.parent_logging ? '' : ' · Ebeveyn kaydı kapalı'}`;
  const restoreBtn = (b: TargetBehavior) => (
    <Pressable onPress={() => leave(() => restoreBehavior(b.id))} style={({ pressed }) => [styles.outline, pressed && { opacity: 0.7 }]} accessibilityRole="button"
      accessibilityLabel={`${b.title}: arşivden geri al`} hitSlop={4}>
      <Ionicons name="arrow-undo-outline" size={15} color={colors.ink} />
      <Text style={styles.outlineText}>Geri al</Text>
    </Pressable>
  );
  const headAction = (b: TargetBehavior) => (b.archived ? restoreBtn(b) : <IconButton name="settings-outline" label="Hedef davranış ayarları" onPress={gear(b)} />);
  // Sayısal hedef satırı: ebeveyn kaydı kapalı davranışta yalnız önceden yazılmış hedef görünür
  const canTarget = (b: TargetBehavior) => !b.archived && !sample && (b.parent_logging || !!topics?.trend.targets?.some((g) => g.behavior_id === b.id));
  const detailOf = (b: TargetBehavior) => (
    <BehaviorDetail key={b.id} behavior={b} incidents={incidentsOf(b.id)} pill={b.archived ? null : pillOf(b)} hl={hl} rowRef={rowRef} allOpen={desktop} cards={!desktop}
      phases={phases ? phasesOf(b.id) : null} phaseList={phases ? (
        <PhaseList bare phases={phasesOf(b.id)} tasks={data.tasks} readOnly={b.archived}
          onAdd={() => setPhaseSheet({ behavior: b, edit: null, kind: 'intervention' })}
          onEdit={(p) => setPhaseSheet({ behavior: b, edit: p, kind: p.kind })} onDelete={removePhase} />
      ) : null}
      target={!canTarget(b) ? null : <TargetLine t={topics?.trend} topic={targetTopicOf(b)} link={client} onChanged={() => refreshTopics?.()} />} />
  );
  // Etkin hedef davranış satırı uygulamadaki ortak konu kartıdır (çizgisiz): ad, kayıt türü · yön, son haftanın değeri ve
  // rapordaki yön etiketi (kullanıcı kararı 7 Aralık 2026). Rapor verisi gelmediyse ya da arşivdeyse eski sade satır.
  const row = (b: TargetBehavior) => {
    const topic = b.archived ? undefined : topics?.behaviors.find((t) => t.ref === b.id);
    if (topic) {
      return (
        <TopicCard key={b.id} topic={{ ...topic, sub: `${topic.sub}${b.parent_logging ? '' : ' · Ebeveyn kaydı kapalı'}` }} onPress={() => open(b)}
          selected={desktop && current?.id === b.id} accessory={desktop ? 'none' : 'forward'} testID="behavior-row">
          <PillLine p={pillOf(b)} strip={!!topic.strip} onPress={() => open(b)} />
          {canTarget(b) && <TargetHint t={topics?.trend} topic={targetTopicOf(b)} />}
        </TopicCard>
      );
    }
    return (
      <BehaviorRow key={b.id} behavior={b} sub={subOf(b, incidentsOf(b.id).length)} onPress={() => open(b)} selected={desktop && current?.id === b.id}
        hint={!canTarget(b) ? null : <TargetHint bare t={topics?.trend} topic={targetTopicOf(b)} />}
        chevron={!desktop} right={b.archived && !desktop ? restoreBtn(b) : null} />
    );
  };
  const previewLink = (
    <Pressable onPress={() => { setSheet('preview'); track('behavior.preview', { from: 'tab' }); }} style={styles.previewLink} accessibilityRole="button" hitSlop={6}>
      <Ionicons name="phone-portrait-outline" size={15} color={colors.ink} />
      <Text style={styles.link}>Ebeveyn deneyimini önizle</Text>
    </Pressable>
  );
  const emptyTargets = (
    <View style={styles.empty}>
      <Ionicons name="locate-outline" size={26} color={colors.muted} />
      <Text style={styles.emptyTitle}>Henüz hedef davranış yok</Text>
      <Text style={[styles.small, { textAlign: 'center' }]}>Odaklanmak istediğin davranışı ve ailenin uygulayacağı stratejileri ekle; ebeveyn olayları aile uygulamasından bildirir.</Text>
      <Cta label="+ Hedef davranış ekle" onPress={add} style={HEAD_BTN} />
    </View>
  );
  const archNote = <Text style={styles.small}>{`Ebeveyn arşivlenen davranışlar için olay bildiremez; kaydedilen olaylar durur. "Geri\u00a0al" ile etkin listeye döner.`}</Text>;
  const emptyArch = <Text style={[styles.small, { paddingVertical: 6 }]}>Arşivlenen hedef davranış yok. Bir hedef davranışı ayar menüsünden arşivleyebilirsin; kaydedilen olaylar silinmez.</Text>;
  // Dar ekranda kartlar (yatay kaydırma yok, üstteki açıklama yok); geniş ekranda tablo
  const otherBody = desktop ? (
    <>
      <Text style={styles.small}>Hedef davranışlara bağlı olmayan olaylar ve ebeveynin Leikki'de girdiği davranış kayıtları</Text>
      <Table cols={otherCols} rows={others} rowKey={(r) => r.key} hl={hl} rowRef={rowRef} empty="Henüz olay ya da davranış kaydı yok." />
      {abcCount > 0 && <Text style={styles.small}>"Davranış kaydı" satırlarını ebeveyn Leikki'de "Davranış kaydı ekle" ile girer; şiddet ebeveynin değerlendirmesidir.</Text>}
    </>
  ) : (
    <View style={{ gap: 8 }}>
      {others.length === 0 && <Text style={[styles.small, { paddingVertical: 6 }]}>Henüz olay ya da davranış kaydı yok.</Text>}
      {others.map((r) => (r.kind === 'abc'
        ? <IncidentCard key={r.key} ref={rowRef(r.key)} kind="abc" abc={r.abc} hl={r.key === hl}
            reporter={r.abc.created_by ? parents[r.abc.created_by] ?? '' : ''} goal={r.abc.goal_id ? goals[r.abc.goal_id] ?? 'Davranış hedefi' : null} />
        : <IncidentCard key={r.key} ref={rowRef(r.key)} kind="incident" incident={r.incident} showBehavior hl={r.key === hl} />))}
      {abcCount > 0 && <Text style={styles.small}>"Davranış kaydı" satırlarını ebeveyn Leikki'de "Davranış kaydı ekle" ile girer; şiddet ebeveynin değerlendirmesidir.</Text>}
    </View>
  );

  // Açık pencereler: telefonda ayrıntı penceresi açıkken onun içinde çizilir (iOS'ta açık pencerenin dışındaki pencere açılmaz)
  const overlays = (
    <>
      {menu}
      {sheet === 'preview' && <IncidentPreview behaviors={previewOf(shown)} childName={client.child_name} onClose={() => setSheet(null)} />}
      {sheet && typeof sheet === 'object' && (
        <BehaviorSheet behavior={sheet.edit} others={previewOf(shown.filter((x) => x.id !== sheet.edit?.id))} childName={client.child_name}
          multi={multiType} p2={p2} periodOk={!!phases && !!sheet.edit && !phasesOf(sheet.edit.id).some((p) => p.starts_on === today)}
          routine={{ client, me, data }} prefill={sheet.prefill} targetToday={!sheet.edit && !sample && topics?.trend.targets ? today : null}
          onClose={() => setSheet(null)} onSave={saveSheet(sheet.edit, sheet.prefill)} />
      )}
      {phaseSheet && (
        <PhaseSheet behaviorTitle={phaseSheet.behavior.title} edit={phaseSheet.edit} kind={phaseSheet.kind} defaultLabel={phaseSheet.label}
          tasks={data.tasks} today={today} source={{ linkId: client.link_id, childId: client.child_id, abc: data.abc }}
          taken={phasesOf(phaseSheet.behavior.id).filter((p) => p.id !== phaseSheet.edit?.id).map((p) => p.starts_on)}
          onClose={() => setPhaseSheet(null)} onSave={savePhaseOf(phaseSheet.behavior, phaseSheet.edit, phaseSheet.kind)} />
      )}
    </>
  );
  const notices = (
    <>
      {error && <ReadError text={`Yüklenemedi: ${error}`} onRetry={() => { reload(); }} />}
      {!error && !!got?.phasesLost && <ReadError text="Dönemler okunamadı." onRetry={() => { reload(); }} />}
      {lost && <Notice icon="information-circle-outline" text="Bildirimdeki kayıt artık görünmüyor (silinmiş ya da paylaşım dışında kalmış olabilir)." />}
    </>
  );
  const tabs = [
    { id: 'targets' as const, label: 'Hedef davranışlar', count: shown.length },
    { id: 'other' as const, label: 'Diğer olaylar', count: others.length },
    { id: 'archive' as const, label: 'Arşiv', count: archived.length },
  ];

  // ---- geniş ekran (web): sekmeler tıklanır; liste solda, seçilen davranış sağda
  if (desktop) {
    return (
      <View style={{ gap: 16 }}>
        {overlays}
        {notices}
        <PillTabs options={tabs} value={tab} onChange={(to) => pickTab(to, 'tap')} label="Davranışlar ve Olaylar"
          right={<Cta label="+ Hedef davranış ekle" onPress={add} style={HEAD_BTN} />} />
        {tab === 'other' && <View style={{ gap: 10 }}>{otherBody}</View>}
        {tab !== 'other' && tabList.length === 0 && (tab === 'targets' ? <>{recCard}{emptyTargets}</> : emptyArch)}
        {tab !== 'other' && tabList.length > 0 && (
          <View style={[styles.split, stack && styles.splitStack]}>
            <View style={[styles.listCol, stack && styles.listStack]}>
              {tab === 'archive' && archNote}
              {recCard}
              {tabList.map(row)}
              {tab === 'targets' && <View style={{ marginTop: 4 }}>{previewLink}</View>}
            </View>
            {current && (
              <View style={[styles.card, styles.detailCol, stack && styles.detailStack, current.archived && styles.cardArchived]}>
                <View style={styles.detailHead}>
                  <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                    <Text style={styles.detailTitle} accessibilityRole="header">{current.title}</Text>
                    <Text style={styles.small}>{subOf(current, incidentsOf(current.id).length)}</Text>
                  </View>
                  {headAction(current)}
                </View>
                {detailOf(current)}
              </View>
            )}
          </View>
        )}
      </View>
    );
  }

  // ---- telefon ve iPad görünümü: hap sekmeler + kaydırma; ayrıntı alttan pencerede
  return (
    <View style={{ gap: 14 }}>
      {!current && overlays}
      {notices}
      <PillTabs scroll options={tabs} value={tab} onChange={(to) => pickTab(to, 'tap')} label="Davranışlar ve Olaylar" />
      <SwipeTabs ids={TABS} value={tab} onChange={(to) => pickTab(to, 'swipe')} name="behaviors" style={styles.pane}>
        {/* ipucu kaydırma alanının içinde: üstünde başlayan kaydırma da sekme değiştirir */}
        {hint}
        {tab === 'targets' && (
          <>
            {recCard}
            {shown.length === 0 ? emptyTargets : shown.map(row)}
            <View style={{ marginTop: 2 }}>{previewLink}</View>
          </>
        )}
        {tab === 'other' && otherBody}
        {tab === 'archive' && (archived.length === 0 ? emptyArch : <>{archNote}{archived.map(row)}</>)}
      </SwipeTabs>
      {current && (
        <BottomSheet title={current.title} sub={subOf(current, incidentsOf(current.id).length)} right={headAction(current)} onClose={() => setPicked(null)}
          scrollRef={sheetScroll} contentRef={sheetContent} testID="behavior-sheet">
          {detailOf(current)}
          {overlays}
        </BottomSheet>
      )}
    </View>
  );
}

type RowRef = (key: string) => (node: View | null) => void;

// Listedeki satır: ad + "Başlangıç · n olay". Dokununca ayrıntı açılır (telefonda alttan pencere, geniş ekranda sağdaki alan).
function BehaviorRow({ behavior: b, sub, onPress, selected, chevron, right, hint }: {
  hint?: React.ReactNode;   // sayısal hedef (rapor verisi henüz olmayan yeni davranışta da görünür)
  behavior: TargetBehavior; sub: string; onPress: () => void; selected: boolean; chevron: boolean; right: React.ReactNode;
}) {
  return (
    <View style={[styles.row, b.archived || selected ? glass.cardEdge : glass.card, b.archived && styles.cardArchived, selected && styles.rowOn]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={b.title} {...currentProps(selected)}
        style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text style={styles.cardTitle}>{b.title}</Text>
          <Text style={styles.small}>{sub}</Text>
          {hint}
        </View>
        {chevron && !right && <Ionicons name="chevron-forward" size={18} color={colors.faint} />}
      </Pressable>
      {right}
    </View>
  );
}

// Ayrıntının içi (telefonda pencere, geniş ekranda sağdaki alan): açıklama + özetli açılır satırlar. Kapalı satır içindekini tek
// satırda özetler (ilk strateji, son işaret, son olay); "Olaylar" açık gelir. Geniş ekranda (allOpen) hepsi açık gelir.
type FoldId = 'strategies' | 'phases' | 'incidents';
// Kapalı kartın hap satırı: kademe etiketi + tek satır sayı (renk yalnız veride)
const PILL_FG = { good: colors.ok, bad: colors.danger, neutral: colors.muted };
const PILL_BG = { good: colors.okBg, bad: colors.dangerBg, neutral: colors.inset };
// strip: kart sayıyı zaten gösteriyor (HD1); satır yalnız "olumlu tepki …" kısmını söyler, o da yoksa satır yok
function PillLine({ p, onPress, strip }: { p: BehaviorPill; onPress: () => void; strip?: boolean }) {
  const text = strip ? p.resp : p.line;
  if (!text) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} accessibilityLabel={text} style={styles.pillLine}>
      <Text style={styles.pillText} numberOfLines={2}>{text}</Text>
    </Pressable>
  );
}
function PillBoxes({ p }: { p: BehaviorPill }) {
  return (
    <View style={{ gap: 8 }}>
      {p.evaluation.length > 0 && (
        <View style={[styles.pbox, { backgroundColor: p.tone === 'neutral' ? colors.blueBg : PILL_BG[p.tone] }]}>
          <Text style={[styles.pkick, { color: p.tone === 'neutral' ? colors.blue : PILL_FG[p.tone] }]}>{p.evaluation.length > 1 ? 'Bulgular' : 'Bulgu'}</Text>
          {p.evaluation.map((t, i) => <Text key={i} style={styles.ptext}>{p.evaluation.length > 1 ? `• ${t}` : t}</Text>)}
        </View>
      )}
      {p.advice.length > 0 && (
        <View style={[styles.pbox, { backgroundColor: colors.inset }]}>
          <Text style={[styles.pkick, { color: colors.text }]}>{p.advice.length > 1 ? 'Öneriler' : 'Öneri'}</Text>
          {p.advice.map((t, i) => <Text key={i} style={styles.ptext}>{p.advice.length > 1 ? `• ${t}` : t}</Text>)}
        </View>
      )}
    </View>
  );
}

function BehaviorDetail({ behavior: b, incidents, pill, phases, phaseList, hl, rowRef, allOpen, cards, target }: {
  target?: React.ReactNode;   // sayısal hedef satırı
  pill: BehaviorPill | null;
  behavior: TargetBehavior; incidents: Incident[]; phases: BehaviorPhase[] | null; phaseList: React.ReactNode; hl: string | null; rowRef: RowRef; allOpen: boolean;
  cards: boolean;   // dar ekran: tablo yerine olay kartları (yeniden eskiye)
}) {
  const cols = useMemo(() => colsFor(typesShown(b, incidents)), [b, incidents]);
  const [open, setOpen] = useState<Record<FoldId, boolean>>({ strategies: allOpen, phases: allOpen, incidents: true });
  const flip = (id: FoldId) => setOpen((o) => { track('behavior.fold', { part: id, open: !o[id] }); return { ...o, [id]: !o[id] }; });
  const lastPhase = phases?.length ? [...phases].sort((x, y) => byText(y.starts_on, x.starts_on))[0] : null;
  const lastIncident = incidents.length ? incidents.reduce((m, i) => (i.occurred_at > m.occurred_at ? i : m)) : null;
  const recent = useMemo(() => (cards ? [...incidents].sort((x, y) => Date.parse(y.occurred_at) - Date.parse(x.occurred_at)) : incidents), [incidents, cards]);
  // arşivde işareti olmayan davranışta işaret satırı yok (eklenemez)
  const showPhases = !!phases && !(b.archived && !phases.length);
  return (
    <View style={{ gap: 10 }}>
      {pill && <PillBoxes p={pill} />}
      {target}
      {!!b.description && <Text style={styles.body}>{b.description}</Text>}
      {b.strategies.length > 0 && (
        <Fold title="Stratejiler" count={b.strategies.length} open={open.strategies} onToggle={() => flip('strategies')}
          preview={b.strategies.length > 1 ? `${b.strategies[0]}, +${b.strategies.length - 1}` : b.strategies[0]}>
          {b.strategies.map((x, i) => <Text key={i} style={styles.body}>• {x}</Text>)}
        </Fold>
      )}
      {showPhases && (
        <Fold title="Dönemler" count={phases!.length} open={open.phases} onToggle={() => flip('phases')}
          preview={lastPhase ? `${lastPhase.label} · ${longDate(lastPhase.starts_on)}` : 'Henüz dönem yok'}>
          {phaseList}
        </Fold>
      )}
      <Fold title="Olaylar" count={incidents.length} open={open.incidents} onToggle={() => flip('incidents')}
        preview={lastIncident ? `Son olay: ${dayLabel(lastIncident.occurred_at)}` : 'Henüz olay kaydedilmedi'}>
        {cards ? (
          recent.length ? (
            <View style={{ gap: 8 }}>
              {recent.map((i) => <IncidentCard key={i.id} ref={rowRef(incidentKey(i.id))} kind="incident" incident={i} hl={incidentKey(i.id) === hl} />)}
            </View>
          ) : <Text style={[styles.small, { paddingVertical: 6 }]}>Henüz olay kaydedilmedi.</Text>
        ) : <Table cols={cols} rows={incidents} rowKey={(i) => incidentKey(i.id)} hl={hl} rowRef={rowRef} empty="Henüz olay kaydedilmedi." />}
      </Fold>
    </View>
  );
}

function Fold({ title, count, preview, open, onToggle, children }: {
  title: string; count: number; preview: string; open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  return (
    <View style={styles.fold}>
      <Pressable onPress={onToggle} style={styles.foldHead} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${title}, ${count}`}>
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.ink} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.foldTitle}>{title}</Text>
            <Text style={styles.foldCount}>{count}</Text>
          </View>
          {!open && <Text style={styles.small} numberOfLines={1}>{preview}</Text>}
        </View>
      </Pressable>
      {open && <View style={styles.foldBody}>{children}</View>}
    </View>
  );
}

// ---------------------------------------------------------------- olay tablosu
type Col<R> = { key: string; label: string; w: number; render: (r: R) => React.ReactNode };
const muted = (t: string) => <Text style={[styles.td, { color: colors.muted }]}>{t}</Text>;
const txt = (t: string | null | undefined, empty = '—') => (t && t.trim() ? <Text style={styles.td}>{t}</Text> : muted(empty));
// Ebeveynin listeden seçtiği tetikleyici / sonuç (Aşama 2) çip (ChoiceChip, olay kartıyla aynı), altında yazdığı açıklama ("Diğer"de zorunlu);
// seçim yoksa yalnız metin
const chosen = (choice: string | null | undefined, text: string) => {
  if (!choice) return txt(text);
  const note = text?.trim() && text.trim() !== choice ? text.trim() : '';
  return <View style={{ gap: 3, alignItems: 'flex-start' }}><ChoiceChip text={choice} />{!!note && <Text style={styles.td}>{note}</Text>}</View>;
};
const when = (day: string, sub: string) => <View><Text style={[styles.td, { fontWeight: '600' }]}>{day}</Text><Text style={styles.tdSmall}>{sub}</Text></View>;
const C = {
  date: { key: 'date', label: 'Tarih', w: 72, render: (i: Incident) => when(dayLabel(i.occurred_at), timeLabel(i.occurred_at)) },
  reporter: { key: 'reporter', label: 'Bildiren', w: 110, render: (i: Incident) => txt(i.reporter_name, 'Ebeveyn') },
  count: { key: 'count', label: 'Sayı', w: 60, render: (i: Incident) => txt(i.count != null ? String(i.count) : '') },
  frequency: { key: 'frequency', label: 'Sıklık', w: 64, render: (i: Incident) => txt(i.count != null ? `${i.count} kez` : '') },
  antecedent: { key: 'antecedent', label: 'Öncül', w: 170, render: (i: Incident) => chosen(i.antecedent_choice, i.antecedent) },
  consequence: { key: 'consequence', label: 'Sonuç', w: 170, render: (i: Incident) => chosen(i.consequence_choice, i.consequence) },
  duration: { key: 'duration', label: 'Süre', w: 70, render: (i: Incident) => txt(i.duration_min != null ? `${i.duration_min} dk` : '') },
  // hedefi silinmiş olayda hedefin son adı (behavior_title, ortak 20261120200000)
  behavior: { key: 'behavior', label: 'Davranış', w: 150, render: (i: Incident) => txt(i.other_behavior || i.behavior_title) },
  strategy: { key: 'strategy', label: 'Uygulanan strateji', w: 170, render: (i: Incident) => txt(i.strategy, 'Hiçbiri') },
  response: { key: 'response', label: 'Çocuğun tepkisi', w: 120, render: (i: Incident) => (i.response != null
    ? <Text style={styles.td}>{responseLabel(i.response)} <Text style={styles.tdSmall}>· {i.response}/5</Text></Text> : muted('—')) },
} satisfies Record<string, Col<Incident>>;

// Sıklık → Sayı, ABC → Öncül + Sonuç, Süre → Süre (detailCols); olayın sormadığı türün hücresi boş (—)
const colsFor = (types: LogType[]): Col<Incident>[] => [C.date, C.reporter, ...detailCols(types).map((k) => C[k]), C.strategy, C.response];

// "Diğer bildirilen olaylar": olay ve davranış kaydı aynı tabloda. Davranış kaydında saat yerine gün bölümü; davranış hücresinde
// "Davranış kaydı" etiketi, eskiden bağlanmış davranış hedefi, ebeveynin şiddet değerlendirmesi ve ses; sıklık / süre / strateji / tepki yok.
// Dokuz sütun: geniş ekranda (≈ 930 px) kaydırmadan sığsın diye metin sütunları daha dar.
function otherColumns(goals: Record<string, string>, parents: Record<string, string>): Col<OtherRow>[] {
  const of = (c: Col<Incident>, w: number, abc: (e: AbcEvent) => React.ReactNode = () => muted('—')): Col<OtherRow> =>
    ({ key: c.key, label: c.label, w, render: (r) => (r.kind === 'abc' ? abc(r.abc) : c.render(r.incident)) });
  return [
    of(C.date, 72, (e) => when(dayLabel(e.occurred_at), abcWhen(e))),
    of(C.reporter, 84, (e) => txt(e.created_by ? parents[e.created_by] : '', 'Ebeveyn')),
    of(C.behavior, 170, (e) => <AbcBehavior e={e} goal={e.goal_id ? goals[e.goal_id] ?? 'Davranış hedefi' : null} />),
    of(C.antecedent, 125, (e) => txt(e.antecedent)),
    of(C.consequence, 125, (e) => txt(e.consequence)),
    of(C.duration, 60),
    of(C.frequency, 64),
    of(C.strategy, 120),
    of(C.response, 110),
  ];
}

function AbcBehavior({ e, goal }: { e: AbcEvent; goal: string | null }) {
  return (
    <View style={{ gap: 4, alignItems: 'flex-start' }}>
      <View style={styles.tag}><Text style={styles.tagText}>Davranış kaydı</Text></View>
      <Text style={styles.td}>{e.behavior}</Text>
      {!!goal && <Text style={styles.goal}>Davranış hedefi: {goal}</Text>}
      <Text style={styles.tdSmall}>Şiddet {e.intensity}/5 · ebeveyn</Text>
      {!!e.audio_path && <AbcVoice path={e.audio_path} durationMs={e.duration_ms} compact />}
    </View>
  );
}

// Sütun genişlikleri ölçülen alana göre hesaplanır (yatay kaydırmada içerik metnin tek satırlık genişliğine yayılmasın; web ve iOS aynı):
// alan yetiyorsa sütunlar orantılı genişler; biraz dar kalıyorsa (geniş metin sütunları %80'ine kadar) yalnız metin sütunları daralır;
// daha da darsa tablo en dar hâliyle yatay kayar. hl: vurgulanan satır (bildirimden gelen kayıt).
// Yana kayan alan sekme kaydırmasını devralmaz (hScrollGuard): tabloda parmak tabloyu kaydırır, sekme değişmez.
const FLEX_FROM = 110;   // bu genişlikten itibaren sütun "metin sütunu" sayılır (daralabilir)
const FLEX_MIN = 0.8;
function Table<R>({ cols, rows, rowKey, hl, rowRef, empty }: {
  cols: Col<R>[]; rows: R[]; rowKey: (r: R) => string; hl: string | null; rowRef: RowRef; empty: string;
}) {
  const [avail, setAvail] = useState(0);
  if (!rows.length) return <Text style={[styles.small, { paddingVertical: 6 }]}>{empty}</Text>;
  const total = cols.reduce((n, c) => n + c.w, 0);
  const flex = cols.reduce((n, c) => n + (c.w >= FLEX_FROM ? c.w : 0), 0);
  const fixed = total - flex;
  const tight = avail > 0 && avail < total && flex > 0 && avail >= fixed + flex * FLEX_MIN;
  const width = tight ? avail : Math.max(total, avail);
  const widthOf = (c: Col<R>) => (tight ? (c.w >= FLEX_FROM ? Math.floor((c.w * (avail - fixed)) / flex) : c.w) : Math.floor((c.w * width) / total));
  const cell = (c: Col<R>) => [styles.cell, { width: widthOf(c) }];
  // dar ekranda son sütunlar görünmeyebilir: tablonun yana kaydığını söyle (ör. ABC'de "Sonuç" tam kenarda bitiyordu)
  const scrolls = avail > 0 && width > avail;
  return (
    <View style={{ gap: 4 }}>
    {scrolls && <Text style={[styles.small, { textAlign: 'right' }]}>{`Öteki sütunlar için sağa kaydır ›`}</Text>}
    <View style={styles.table} onLayout={(e) => setAvail(Math.floor(e.nativeEvent.layout.width) - 2)}>
      <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator testID="table-scroll" {...hScrollGuard}>
        <View style={{ width }}>
          <View style={[styles.trow, styles.thead]}>
            {cols.map((c) => <View key={c.key} style={[cell(c), { justifyContent: 'center' }]}><Text style={styles.th}>{c.label}</Text></View>)}
          </View>
          {rows.map((r, k) => {
            const key = rowKey(r);
            return (
              <View key={key} ref={rowRef(key)} style={[styles.trow, k === rows.length - 1 && { borderBottomWidth: 0 }, key === hl && styles.trowHl]}>
                {cols.map((c) => <View key={c.key} style={cell(c)}>{c.render(r)}</View>)}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
    </View>
  );
}

// ---------------------------------------------------------------- ekleme / düzenleme
// Durum alanı yok (kullanıcı kararı 23 Kasım 2026): yeni kayıtta sunucunun varsayılanı, düzenlemede eski değer kalır.
// Kayıt türü: bayrak açıkken çoklu seçim (en az biri); kapalıyken tek seçim, yine log_types: [tür] yazılır. Bayrak kapalıyken de
// zaten birden çok türü olan davranışta çoklu seçim görünür (düzenleme türleri sessizce düşürmesin).
// Aşama 2 (p2.behavior): yön her zaman, tetikleyici / sonuç listeleri ABC seçiliyken; ABC seçili değilse listeler gönderilmez (var olan kalır).
// periodOk: düzenlemede müdahale işareti tablosu var ve bugün işaret yok → strateji listesi değişince "Yeni bir dönem mi başlıyor?"
// Öneriler (7 Aralık 2026; SuggestParts.tsx, ortak akislar.md 24.4): ad yazıldıkça cihazda kütüphaneyle eşleşir; ilgili alanın altında
// leylak kutu, "Kullan" / "Ekle" ile gelir, hiçbiri kendiliğinden uygulanmaz. Düzenlemede yalnız ad değiştirilince başlar.
// routine: alışkanlık gibi görünen adda standart rutin önerisi penceresini açmak için (danışan, uzman, danışan verisi).
type Prefill = { key: string; title: string; direction: Direction };
// Yeni davranışla birlikte yazılan sayısal hedef (isteğe bağlı; ölçüm ve yön formdaki seçimden)
type NewTarget = { topic: Pick<TargetTopic, 'measure' | 'bound'>; value: Pick<TTarget, 'value' | 'streak_weeks' | 'review_on'> };
const targetTopicOf = (b: TargetBehavior): TargetTopic => ({ kind: 'behavior', id: b.id, title: b.title, ...topicFor(b.log_types, b.direction) });
const topicFor = (types: LogType[], dir: Direction | undefined) => ({ measure: mainKind(types), bound: dir === 'increase' ? 'min' as const : 'max' as const });
function BehaviorSheet({ behavior, others, childName, multi: multiFlag, p2, periodOk, routine, prefill, targetToday, onClose, onSave }: {
  targetToday: string | null;   // yeni davranışta sayısal hedef sorulabiliyorsa bugün; yoksa bölüm görünmez
  behavior: TargetBehavior | null; others: PreviewBehavior[]; childName: string; multi: boolean; p2: Phase2; periodOk: boolean;
  routine: RoutineCtx; prefill?: Prefill;
  onClose: () => void; onSave: (d: BehaviorDraft, period: string | null, target?: NewTarget | null) => unknown;
}) {
  const { busy, submit } = useSubmit(onClose);
  const [title, setTitle] = useState(behavior?.title ?? prefill?.title ?? '');
  const [typed, setTyped] = useState(!behavior);
  const { sug, clean, text: sugText } = useBehaviorSuggest(typed ? title : '');
  const entry = sug?.entry ?? null;
  const [desc, setDesc] = useState(behavior?.description ?? '');
  const [strategies, setStrategies] = useState<string[]>(behavior?.strategies.length ? behavior.strategies : ['', '']);
  const [logging, setLogging] = useState(behavior?.parent_logging ?? true);
  const [types, setTypes] = useState<LogType[]>(behavior?.log_types.length ? behavior.log_types : ['frequency']);
  const multi = multiFlag || (behavior?.log_types.length ?? 0) > 1;
  const [direction, setDirection] = useState<Direction>(behavior?.direction ?? prefill?.direction ?? 'decrease');
  const [ants, setAnts] = useState<string[]>(behavior?.antecedent_options ?? []);
  const [cons, setCons] = useState<string[]>(behavior?.consequence_options ?? []);
  const [period, setPeriod] = useState(true);   // strateji listesi değişince açık gelir (7 Aralık 2026, C3); kapatılabilir
  const [periodLabel, setPeriodLabel] = useState(PERIOD_LABEL);
  const [tried, setTried] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [goal, setGoal] = useState<TargetDraft>(NO_TARGET);
  const [preview, setPreview] = useState(false);
  const missingTitle = !title.trim();
  const chosenTypes = multi ? types : types.slice(0, 1);
  const lists = p2.behavior && logging && chosenTypes.includes('abc');
  const askPeriod = periodOk && !!behavior && strategiesChanged(behavior.strategies, strategies);
  // Öneriler adla uyumlu (7 Aralık 2026, kullanıcı isteği; src/lib/suggestApplied.ts): öneriden eklenenler kaydedilir; ad başka bir
  // kayda (ya da eşleşmeyen bir ada) dönünce, değiştirilmeden duranlar için küçük pencerede sorulur. Yazarken sorulmaz, aynı durum
  // için bir kez sorulur; düzenlemede başlangıç kaydı formdaki değerlerin özgün adın önerisiyle aynı olanlarıdır.
  // Aileye gönderilmiş rutin önerilerine dokunulmaz (Ev Rutinleri › Önerdiklerin'den geri çekilir).
  const origKey = useMemo(() => (behavior ? entryFor(behavior.title)?.key ?? null : null), [behavior]);
  const [appliedSug, setAppliedSug] = useState<Applied | null>(() => (behavior ? derive(entryFor(behavior.title), {
    description: behavior.description ?? '', strategies: behavior.strategies, antecedents: behavior.antecedent_options ?? [], consequences: behavior.consequence_options ?? [],
  }) : null));
  const [nameFocus, setNameFocus] = useState(false);
  const [realign, setRealign] = useState(false);
  const asked = useRef<string | null>(null);
  const sugForm: AppliedForm = { description: desc, strategies, antecedents: ants, consequences: cons };
  const curKey = typed ? entry?.key ?? null : origKey;
  const stale = (!typed || sugText === title) && isStale(appliedSug, curKey, sugForm);   // eşleme yazıya yetişmeden sorulmaz
  const staleSig = stale && appliedSug ? `${appliedSug.key}>${curKey ?? ''}` : null;
  useEffect(() => {
    if (!staleSig || nameFocus || realign || asked.current === staleSig) return;
    asked.current = staleSig;
    setRealign(true);
  }, [staleSig, nameFocus, realign]);
  const noteApplied = (patch: Partial<Omit<Applied, 'key'>>) => { if (entry) setAppliedSug((a) => record(a, entry.key, patch)); };
  const realignDone = (action: 'remove' | 'keep') => {
    const n = leftovers(appliedSug, sugForm).count;
    if (action === 'remove') {
      const s = strip(sugForm, appliedSug);
      setDesc(s.description); setStrategies(s.strategies.length ? s.strategies : ['', '']); setAnts(s.antecedents); setCons(s.consequences);
    }
    track('behavior.suggest_realign', { action, n });
    setAppliedSug(null);
    setRealign(false);
  };
  // Ölçüm ya da yön değişince yazılan rakam yeni ölçüme taşınmaz
  const goalTopic = topicFor(chosenTypes, direction);
  const goalSig = `${goalTopic.measure}:${goalTopic.bound}`;
  const lastSig = useRef(goalSig);
  useEffect(() => { if (lastSig.current !== goalSig) { lastSig.current = goalSig; setGoal((x) => ({ ...x, value: '' })); } }, [goalSig]);
  const goalOn = !!targetToday && goalOpen && targetStarted(goal);
  const goalNoLog = goalOn && !logging;   // kaydı olmayan davranışın hedefi izlenemez: kullanıcı ya kaydı açar ya hedefi kaldırır
  const goalValue = goalOn && logging ? readTarget(goal, goalTopic, targetToday!) : null;
  const goalHalf = goalOn && !goalValue;   // yarım bırakılmış hedef sessizce atılmaz
  const save = () => {
    if (missingTitle) { setTried(true); return; }
    if (goalHalf) return;
    if (staleSig) { asked.current = staleSig; setRealign(true); return; }
    submit(() => onSave({
      title, description: desc, strategies: cleanStrategies(strategies), parent_logging: logging, log_types: chosenTypes,
      ...(p2.behavior ? { direction } : {}),
      ...(lists ? { antecedent_options: cleanOptions(ants), consequence_options: cleanOptions(cons) } : {}),
    }, askPeriod && period && periodLabel.trim() ? periodLabel.trim() : null, goalValue ? { topic: goalTopic, value: goalValue } : null));
  };
  const draft: PreviewBehavior = { id: behavior?.id ?? '__draft__', title: title.trim() || 'Yeni hedef davranış', strategies: cleanStrategies(strategies), log_types: chosenTypes, parent_logging: logging,
    ...(lists ? { antecedent_options: cleanOptions(ants), consequence_options: cleanOptions(cons) } : {}) };
  return (
    <SheetFrame title={behavior ? 'Hedef davranışı düzenle' : 'Yeni hedef davranış'} onClose={onClose}
      footer={<><GhostButton label="Vazgeç" onPress={onClose} /><Cta label="Kaydet" onPress={save} busy={busy} disabled={missingTitle || goalHalf} style={FOOT} /></>}>
      <Pressable onPress={() => { setPreview(true); track('behavior.preview', { from: 'form' }); }} style={styles.previewLink} accessibilityRole="button" hitSlop={6}>
        <Text style={styles.link}>Ebeveyn deneyimini önizle ↗</Text>
      </Pressable>
      <Text style={styles.body}>Kaydettikten sonra ebeveynler olayları ve kullandıkları stratejileri kaydedebilir.</Text>

      <Text style={styles.label}>Hedef davranış</Text>
      <Text style={styles.small}>Odaklandığın davranış</Text>
      <Input value={title} onChangeText={(t) => { setTitle(t); setTyped(true); }} maxLength={80} placeholder="ör. Ekranı kapatırken ağlama" accessibilityLabel="Hedef davranış"
        onFocus={() => setNameFocus(true)} onBlur={() => setNameFocus(false)} />
      {tried && missingTitle && <Text style={styles.error}>⚠ Lütfen bir başlık gir</Text>}
      {sug?.habit
        ? <RoutineOffer key={entry?.key ?? '_habit'} entry={entry} text={sugText} ctx={routine} />
        : <NameSuggest sug={sug} clean={clean} current={title} onUse={setTitle} />}

      {p2.behavior && (
        <>
          <Text style={styles.label}>Yön</Text>
          {DIRECTIONS.map((d) => {
            const on = direction === d.key;
            return (
              <Pressable key={d.key} onPress={() => setDirection(d.key)} style={[styles.opt, on && styles.optOn]} accessibilityRole="radio" aria-checked={on}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={[styles.optTitle, { flexShrink: 1 }]}>{d.label}</Text>
                    {!on && !!sug?.directionConfident && sug.direction === d.key && <SuggestedBadge />}
                  </View>
                  <Text style={styles.small}>{d.hint}</Text>
                </View>
                <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.ink : colors.faint} />
              </Pressable>
            );
          })}
        </>
      )}

      <Text style={styles.label}>Açıklama</Text>
      <Text style={styles.small}>Bu davranış aile için ne anlama geliyor, aileden ne istiyorsun?</Text>
      <Input value={desc} onChangeText={setDesc} maxLength={1000} multiline numberOfLines={4} placeholder="Açıklama" accessibilityLabel="Açıklama" />
      {entry && !desc.trim() && <DescSuggest entry={entry} onAdd={(t) => { setDesc(t); noteApplied({ description: t }); }} />}

      <Text style={styles.label}>Stratejiler</Text>
      {strategies.map((v, i) => (
        <View key={i} style={styles.stratRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Input value={v} onChangeText={(t) => setStrategies((x) => x.map((y, j) => (j === i ? t : y)))} maxLength={200} placeholder={`Strateji ${i + 1}`}
              accessibilityLabel={`Strateji ${i + 1}`} />
          </View>
          <IconButton name="close" label={`Strateji ${i + 1}'i kaldır`} onPress={() => setStrategies((x) => x.filter((_, j) => j !== i))} />
        </View>
      ))}
      {strategies.length < MAX_STRATEGIES && (
        <Pressable onPress={() => setStrategies((x) => [...x, ''])} style={styles.previewLink} accessibilityRole="button" hitSlop={6}>
          <Text style={styles.link}>+ Strateji ekle</Text>
        </Pressable>
      )}
      {entry && (
        <StrategySuggest entry={entry} current={strategies} full={strategies.length >= MAX_STRATEGIES && strategies.every((v) => v.trim())}
          onAdd={(list) => { setStrategies((x) => fillSlots(x, list, MAX_STRATEGIES)); noteApplied({ strategies: list }); }} />
      )}
      {askPeriod && (
        <View style={[styles.toggleRow, period && { alignItems: 'flex-start' }]}>
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={styles.optTitle}>Yeni bir dönem mi başlıyor?</Text>
            <Text style={styles.small}>Strateji listesi değişti. Açık kalırsa bugün yeni dönem başlar; rapor bu günün öncesini ve sonrasını karşılaştırır.</Text>
            {period && <Input value={periodLabel} onChangeText={setPeriodLabel} maxLength={60} placeholder={PERIOD_LABEL} accessibilityLabel="Dönemin adı" />}
          </View>
          <Toggle label="Yeni bir dönem mi başlıyor?" value={period} onChange={setPeriod} />
        </View>
      )}

      <View style={styles.toggleRow}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={styles.optTitle}>Ebeveyn davranış kaydı</Text>
          <Text style={styles.small}>Ebeveyn bu davranışın olaylarını aile uygulamasından bildirir.</Text>
        </View>
        <Toggle label="Ebeveyn davranış kaydı" value={logging} onChange={setLogging} />
      </View>

      {logging && (
        <>
          <Text style={styles.label}>{multi ? 'Kayıt türlerini seç' : 'Kayıt türünü seç'}</Text>
          {multi && <Text style={styles.small}>Birden çok seçebilirsin; ebeveyn her olayda seçtiklerinin hepsini girer. En az biri seçili kalır.</Text>}
          {LOG_TYPES.map((t) => {
            const on = multi ? types.includes(t.key) : t.key === types[0];
            const icon = multi ? (on ? 'checkbox' : 'square-outline') : on ? 'radio-button-on' : 'radio-button-off';
            return (
              <Pressable key={t.key} onPress={() => setTypes((x) => (multi ? toggleLogType(x, t.key) : [t.key]))} style={[styles.opt, on && styles.optOn]}
                accessibilityRole={multi ? 'checkbox' : 'radio'}
                aria-checked={on}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={[styles.optTitle, { flexShrink: 1 }]}>{t.label}</Text>
                    {entry?.log === t.key && <SuggestedBadge />}
                  </View>
                  <Text style={styles.small}>{t.hint}</Text>
                </View>
                <Ionicons name={icon} size={22} color={on ? colors.ink : colors.faint} />
              </Pressable>
            );
          })}
          {entry && <LogWhy entry={entry} />}
          {lists && (
            <>
              <OptionList label="Tetikleyiciler" item="Tetikleyici" add="Tetikleyici ekle" values={ants} onChange={setAnts}
                hint={'Ebeveyn olayın öncesini bu listeden seçer; listede yoksa "Diğer"i seçip yazar. Boş bırakırsan ebeveyn kendisi yazar.'} />
              {entry && (
                <OptionSuggest items={entry.antecedents} current={ants} field="antecedents" full={ants.length >= MAX_OPTIONS && ants.every((v) => v.trim())}
                  onAdd={(list) => { setAnts((x) => fillSlots(x, list, MAX_OPTIONS)); noteApplied({ antecedents: list }); }} />
              )}
              <OptionList label="Sonuçlar" item="Sonuç" add="Sonuç ekle" values={cons} onChange={setCons}
                hint={'Olaydan sonra ne olduğu: ebeveyn bu listeden seçer ya da "Diğer"i seçip yazar.'} />
              {entry && (
                <OptionSuggest items={entry.consequences} current={cons} field="consequences" full={cons.length >= MAX_OPTIONS && cons.every((v) => v.trim())}
                  onAdd={(list) => { setCons((x) => fillSlots(x, list, MAX_OPTIONS)); noteApplied({ consequences: list }); }} />
              )}
            </>
          )}
        </>
      )}
      {!!targetToday && (logging || goalOn) && (
        <>
          <Pressable onPress={() => { if (goalOpen) setGoal(NO_TARGET); setGoalOpen(!goalOpen); }} style={[styles.toggleRow, { marginTop: 8 }]} accessibilityRole="button"
            aria-expanded={goalOpen} testID="behavior-target-toggle">
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={styles.optTitle}>Sayısal hedef (isteğe bağlı)</Text>
              <Text style={styles.small}>Başlangıcı biliyorsan şimdi yaz. Bilmiyorsan boş bırak; üç haftalık kayıt birikince kartında hatırlatılır.</Text>
            </View>
            <Text style={styles.link}>{goalOpen ? 'Kaldır' : 'Ekle'}</Text>
          </Pressable>
          {goalOpen && (
            <View style={{ gap: 12 }}>
              <TargetFields topic={goalTopic} today={targetToday} d={goal} onChange={setGoal} />
              <Text style={styles.small}>{goalNoLog ? 'Ebeveyn kaydı kapalıyken hedef izlenemez. Kaydı aç ya da hedefi kaldır.' : goalHalf ? 'Kaydetmek için üç alanı da doldur ya da hedefi kaldır.' : 'Yalnız sen ve yetkili ekibin görür. Aileye gitmez.'}</Text>
            </View>
          )}
        </>
      )}
      {preview && <IncidentPreview behaviors={[...others, draft]} childName={childName} onClose={() => setPreview(false)} />}
      {/* Ad değişince önceki öneriden eklenenler: bu pencerenin içinde küçük onay (iOS'ta açık pencerenin dışındaki pencere açılmaz) */}
      <Modal visible={realign} transparent animationType="fade" onRequestClose={() => realignDone('keep')}>
        <View style={{ flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 400, backgroundColor: colors.card, borderRadius: 16, padding: 20, gap: 12 }} accessibilityRole="alert" testID="realign-dialog">
            <Text style={[styles.optTitle, { fontSize: 17 }]}>Hedef davranış değişti</Text>
            <Text style={styles.body}>Önceki öneriden eklenenler duruyor: {appliedSummary(leftovers(appliedSug, sugForm))}. Kaldırılsın mı?</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10 }}>
              <GhostButton label="Kalsın" onPress={() => realignDone('keep')} />
              <Cta label="Kaldır" onPress={() => realignDone('remove')} style={FOOT} />
            </View>
          </View>
        </View>
      </Modal>
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  pane: { gap: 12, minHeight: 340 },   // kısa içerikte de sağa sola kaydırılacak alan kalsın
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  listCol: { width: 320, flexShrink: 0, gap: 10 },   // 12 Aralık 2026: kartın hap satırı sığsın (önce 264)
  detailCol: { flex: 1, minWidth: 0, gap: 14 },
  splitStack: { flexDirection: 'column', alignItems: 'stretch' },
  listStack: { width: '100%' },
  detailStack: { flex: undefined, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },   // sütun yönünde flex: 1 Yoga'da yüksekliği sıfırlar
  detailHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  detailTitle: { fontSize: 17, fontWeight: '700', color: colors.text, lineHeight: 22, flexShrink: 1 },
  // satır beyaz kart + dar gölge (çerçeve yok); seçili satır siyah ince kenarla (görünmez kenar ölçü kaymasın diye hep var)
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1.5, borderColor: 'transparent', borderRadius: 16, paddingRight: 12 },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14, paddingLeft: 14, minHeight: 64 },
  rowOn: { borderColor: colors.ink },
  // bölümler ince çizgiyle değil, açık gri dolgulu yuvarlak kutuyla ayrılır (kullanıcı isteği 12 Aralık 2026)
  fold: { ...glass.control, backgroundColor: colors.soft, borderRadius: radius.sm, paddingHorizontal: 10 },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2, paddingVertical: 10, minHeight: 48 },
  pillLine: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 14, marginTop: -4 },
  pillTag: { fontSize: 11, fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden', flexShrink: 0 },
  pillText: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 18, color: colors.text },
  pbox: { borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, gap: 3 },
  pkick: { fontSize: 12, fontWeight: '800' },
  ptext: { fontSize: 13.5, lineHeight: 19, color: colors.text },
  foldTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  foldCount: { fontSize: 12.5, fontWeight: '700', color: colors.muted, fontVariant: ['tabular-nums'] },
  foldBody: { paddingHorizontal: 2, paddingBottom: 12, gap: 6 },
  outline: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, ...glass.card, borderRadius: radius.md, paddingHorizontal: 12, flexShrink: 0 },
  outlineText: { fontSize: 13.5, fontWeight: '600', color: colors.text },
  previewLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  link: { color: colors.text, fontWeight: '700', textDecorationLine: 'underline', fontSize: 13.5 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24, paddingHorizontal: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint, borderRadius: 12, backgroundColor: colors.card },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14, gap: 10, ...glass.card },
  cardArchived: { backgroundColor: colors.inset },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text, flexShrink: 1 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20, flexShrink: 1 },
  small: { fontSize: 12.5, color: colors.muted, flexShrink: 1 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 6 },
  error: { fontSize: 13, color: colors.danger, fontWeight: '600' },
  table: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.card },
  trow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  trowHl: { backgroundColor: colors.amberBg },
  thead: { backgroundColor: colors.inset },
  cell: { flexShrink: 0, paddingHorizontal: 10, paddingVertical: 9 },
  th: { fontSize: 12, fontWeight: '700', color: colors.muted },
  td: { fontSize: 13.5, color: colors.text, lineHeight: 19, flexShrink: 1 },
  tdSmall: { fontSize: 12, color: colors.muted },
  tag: { backgroundColor: colors.inset, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 11.5, fontWeight: '700', color: colors.ink },
  goal: { fontSize: 12, fontWeight: '600', color: colors.ink, flexShrink: 1 },
  stratRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, borderRadius: 10, padding: 12, backgroundColor: colors.inset },
  // seçilmemiş seçenek çok açık gri (kullanıcı, 8 Aralık 2026: koyu gri dolgu "seçilmiş gibi" duruyordu); seçili olan siyah çerçeveli beyaz
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: colors.soft, borderRadius: 10, padding: 12, backgroundColor: colors.soft },
  optOn: { borderColor: colors.ink, ...glass.control, backgroundColor: colors.card },
  optTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
});
