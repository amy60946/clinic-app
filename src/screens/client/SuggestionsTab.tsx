import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Alert, StyleSheet, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../../theme';
import { useLayout } from '../../lib/layout';
import { Label, Empty, Notice, DifficultyBadge } from '../../components/ui';
import {
  Suggestion, SuggestionInput, SuggestionSchemaMissing, listSuggestions, addSuggestions, updateSuggestion, withdrawSuggestion,
  listOwnRoutines, listTeam,
} from '../../lib/clinic';
import { formatTR } from '../../dates';
import SuggestionEditor, { repeatSummary } from './SuggestionEditor';
import type { ClientCtx } from './ClientScreen';
import { useClientConfig, CARE_PLAN_FLAG } from '../../lib/clientConfig';
import { track } from '../../lib/track';
import { skillName, SKILL_LABEL } from '../../skills';
import { InheritedSuggestions } from './History';
import RoutineSheet, { RoutineGoal } from './RoutineSheet';
import RoutineEditor from './RoutineEditor';
import { Routine, OwnRoutine, routinesFor, childBand, ownToRoutine, agesText, fitsAge, AGE_LABEL, ROUTINES } from '../../lib/routines';
import { loadPlan, domainLabel } from '../../lib/plan';
import { Segmented } from '../../components/ui';
import { errorText } from '../../lib/errors';
import StepPicker, { PickBar, PickBarState, titleKey } from './StepPicker';
import { templates, Template } from '../../templates';
import { hScrollGuard } from '../../lib/tabSwipe';
import RecCard, { RecRow } from '../../components/RecCard';
import { planRecs } from '../../lib/recEngine';
import { useRecHidden } from '../../lib/recHidden';
import { loadBehaviors, type TargetBehavior } from '../../lib/behaviors';
import { taskSetRate, isoDate } from '../../lib/metrics';
import { LIBRARY } from '../../lib/behaviorLibrary';

// Öneri motoru şablonu bekler (anahtar = katalog kimliği)
const catalogTemplates = templates.map((t) => ({ ...t, key: t.id }));

const STATUS: Record<Suggestion['status'], { label: string; fg: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  draft: { label: 'Taslak · Takip Planı\'ndan "Aileye gönder" ile gider', fg: colors.medium.fg, bg: colors.medium.bg, icon: 'document-text-outline' },
  pending: { label: 'Ebeveyn kararı bekleniyor', fg: colors.medium.fg, bg: colors.medium.bg, icon: 'time-outline' },
  accepted: { label: 'Ebeveyn rutinlere ekledi', fg: colors.easy.fg, bg: colors.easy.bg, icon: 'checkmark-circle' },
  declined: { label: 'Ebeveyn eklemedi', fg: colors.muted, bg: colors.inset, icon: 'close-circle-outline' },
};

// Uzman yalnız önerir; görevi ekleyip eklememek ebeveynin kararıdır (ParentApp › Uzmanım › <uzman> › Görev önerileri).
// Bekleyen öneri güncellenebilir ya da geri çekilebilir; karar verilmiş öneri değişmez.
// section: Ev rutinleri'ndeki pencere "Öner" ve "Önerdiklerin" bölümlerini ayrı gösterir (yoksa ikisi alt alta)
// preset: pencere bu rutinin önerisiyle açılır (hedef davranış formundaki alışkanlık önerisi); kapanınca standart öneri sayfası kalır.
// onSent: standart gönderimden sonra (adım sayısı).
// onPick: seçili adım varken yapışık alt çubuğun durumu; kabuk (Ev Rutinleri penceresi, SuggestWindow) ScrollView'un dışında
// <PickBar> çizer. Verilmezse çubuk sayfanın sonunda çizilir.
// "Öner" bölümü tek sayfa (G5, 7 Aralık 2026; Moyo Ebeveyn "Rutin ekle" örnek): arama + rutin kartları + adım kataloğu.
type Props = Pick<ClientCtx, 'client' | 'me' | 'data'> & {
  section?: 'suggest' | 'sent'; onCount?: (n: number) => void;
  preset?: Routine | null; onSent?: (n: number) => void;
  onPick?: (bar: PickBarState | null) => void;
  // arama metni değişince: kabuk sayfayı başa alır (arama kutusu ve ilk sonuçlar görünür kalsın)
  onSearch?: () => void;
};
type EditorState = { open: boolean; editing: Suggestion | null; start?: { picked: Template[]; custom: boolean } | null };
export default function SuggestionsTab({ client, me, data, section, onCount, preset = null, onSent, onPick, onSearch }: Props) {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [editor, setEditor] = useState<EditorState>({ open: false, editing: null });
  const [query, setQuery] = useState('');
  const searched = useRef(false);
  useEffect(() => {
    if (!searched.current) { searched.current = true; return; }
    onSearch?.();
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setPicked] = useState<string[]>([]);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [routineTab, setRoutineTab] = useState<'catalog' | 'own'>('catalog');
  const [own, setOwn] = useState<OwnRoutine[] | null>(null);       // null: sunucuda yok (Rutinlerim görünmez)
  const [ownEditor, setOwnEditor] = useState<{ open: boolean; editing: OwnRoutine | null }>({ open: false, editing: null });
  const [goals, setGoals] = useState<RoutineGoal[]>([]);
  const planOn = useClientConfig().flag(CARE_PLAN_FLAG);
  const [teamSize, setTeamSize] = useState(1);
  const [allAges, setAllAges] = useState(false);
  const { width } = useLayout();
  // Rutinler çocuğun yaş grubuna göre (ortak hazir_rutinler.json sürüm 2); yaş bilinmiyorsa hepsi
  const band = childBand(data.child);
  const catalog = useMemo(() => routinesFor(allAges ? null : band), [band, allAges]);
  const ownRoutines = useMemo(() => (own ?? []).map(ownToRoutine), [own]);
  // çocukta zaten olan görevler ve bekleyen öneriler (rutinde baştan seçili gelmez)
  const taken = [...data.tasks.map((t) => t.title), ...(items ?? []).filter((s) => s.status === 'pending' || s.status === 'draft').map((s) => s.title)];
  // adım listesinde yalnız işaret (seçim engellenmez)
  const takenMap = useMemo(() => {
    const m = new Map<string, string>();
    (items ?? []).filter((x) => x.status === 'pending' || x.status === 'draft').forEach((x) => m.set(titleKey(x.title), 'Öneride bekliyor'));
    data.tasks.forEach((t) => m.set(titleKey(t.title), 'Ailede var'));
    return m;
  }, [items, data.tasks]);
  const q = titleKey(query);
  const routineList = (routineTab === 'own' && own !== null ? ownRoutines : catalog).filter((r) => !q || r.title.toLocaleLowerCase('tr').includes(q));
  const showRoutines = !q || routineList.length > 0;

  // Öneri motoru (13 Aralık 2026; src/lib/recEngine.ts): hedef davranışlar, ailedeki adımların son 14 günü ve önceki öneriler.
  // Cihazda hesaplanır; arama yazılınca ve örnek ailede görünmez. "Gösterme" danışan başına bu cihazda saklanır.
  const [targets, setTargets] = useState<TargetBehavior[] | null>(null);
  useEffect(() => {
    if (section === 'sent' || data.sample) return;
    loadBehaviors(client.link_id).then(setTargets).catch(() => setTargets([]));
  }, [client.link_id, section, data.sample]);
  const [recHidden, hideRec] = useRecHidden(data.sample ? null : client.link_id);
  const recs = useMemo(() => {
    if (!items || !targets || data.sample) return null;
    const today = isoDate(new Date());
    const rates = Object.fromEntries(data.tasks.map((t) => {
      const r = taskSetRate(data.tasks, data.completions, [t.id], today, 14);
      return [t.id, { planned: r.planned, approved: r.approved }];
    }));
    return planRecs({
      library: LIBRARY, band, targets, routines: ROUTINES, templates: catalogTemplates, tasks: data.tasks, rates, hidden: recHidden, today,
      suggestions: items.map((x) => ({ title: x.title, status: x.status, template_key: x.template_key, routine_key: x.routine?.key || null, decided_at: x.decided_at, created_at: x.created_at })),
    });
  }, [items, targets, data.sample, data.tasks, data.completions, band, recHidden]);
  const recFrom = useRef<{ routine: string | null; steps: Set<string> }>({ routine: null, steps: new Set() });
  const recRows: RecRow[] = !recs ? [] : [
    ...recs.routines.map((r): RecRow => {
      const full = ROUTINES.find((x) => x.key === r.key)!;
      return {
        key: r.key, title: full.title, reasons: r.reasons, source: r.source, icon: full.icon as RecRow['icon'], kind: `Rutin · ${full.tasks.length} adım`,
        action: { label: 'Aç', a11y: `Rutini aç: ${full.title}`, onPress: () => { recFrom.current.routine = full.key; setRoutine(full); } },
      };
    }),
    ...recs.steps.map((r): RecRow => {
      const t = r.item.template;
      const on = picked.includes(t.key);
      return {
        key: r.key, title: t.title, reasons: r.reasons, source: r.source, emoji: t.emoji, kind: `Adım · ${SKILL_LABEL[t.skill as keyof typeof SKILL_LABEL] ?? ''}`.replace(/ · $/, ''),
        action: { label: on ? 'Seçildi' : 'Seç', on, a11y: `Adımı seç: ${t.title}`, onPress: () => { if (!on) recFrom.current.steps.add(t.key); toggle(t.key); } },
      };
    }),
  ];

  const loadOwn = useCallback(() => { listOwnRoutines().then(setOwn).catch(() => setOwn(null)); }, []);
  useEffect(() => {
    loadOwn();
    listTeam().then((t) => setTeamSize(t.length)).catch(() => {});
    // hedefe bağlama için bu danışanın etkin hedefleri (Takip Planı kapalıyken hedef seçici yok)
    if (!planOn) { setGoals([]); return; }
    loadPlan({ kind: 'link', linkId: client.link_id, clinicId: client.clinic_id })
      .then((p) => setGoals(p.goals.filter((g) => !g.archived && g.status !== 'achieved').map((g) => ({
        id: g.id, title: g.title, meta: [g.domain && domainLabel(g.domain), g.target && `Hedef düzey: ${g.target}`, g.shared ? '' : 'yalnız sende'].filter(Boolean).join(' · '),
      }))))
      .catch(() => setGoals([]));
  }, [loadOwn, client.link_id, client.clinic_id, planOn]);

  const sendRoutine = async (list: SuggestionInput[]) => {
    let grouped = true;
    try {
      ({ grouped } = await addSuggestions(client, me.id, list));
    } catch (e) {
      if (e instanceof SuggestionSchemaMissing) setSchemaMissing(true);
      throw e;
    }
    track('suggestion.routine', { routine: list[0]?.routine?.key ?? '', n: list.length, grouped, goal: !!list[0]?.goal_id });
    const rk = list[0]?.routine?.key ?? '';
    if (rk && rk === recFrom.current.routine) track('rec.accept', { surface: 'plan', key: rk, n: list.length });
    recFrom.current.routine = null;
    setRoutine(null);
    load();
    Alert.alert('Rutin önerildi', grouped
      ? `${list.length} adım tek rutin olarak ebeveynin onayına gönderildi.`
      : `${list.length} adım ebeveynin onayına gönderildi. (Rutin ve davranış hedefi bağı için veritabanı güncellemesi bekleniyor; adımlar ayrı öneri olarak gitti.)`);
    onSent?.(list.length);
  };

  const [loaded, setLoaded] = useState(false);
  const load = useCallback(() => {
    listSuggestions(client.link_id).then((x) => { setItems(x); onCount?.(x.length); }).catch((e) => Alert.alert('Öneriler yüklenemedi', errorText(e)))
      .finally(() => setLoaded(true));
  }, [client.link_id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  // preset: önerilen rutin, bekleyen öneriler okunduktan SONRA açılır (ailede bekleyen adım seçili gelmesin: aynı adım iki kez gitmez)
  const presetShown = useRef(false);
  useEffect(() => {
    if (!preset || !loaded || presetShown.current) return;
    presetShown.current = true;
    setRoutine(preset);
  }, [preset, loaded]);

  const close = () => setEditor({ open: false, editing: null });
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const openPicked = () => {
    track('suggestion.pick', { n: picked.length });
    setEditor({ open: true, editing: null, start: { picked: templates.filter((t) => picked.includes(t.id)), custom: false } });
  };
  const openCustom = () => setEditor({ open: true, editing: null, start: { picked: [], custom: true } });

  // Yapışık alt çubuk: kabuğa bildirilir (geri çağrı değişse de çubuk en son işlevi çağırır)
  const continueRef = useRef(openPicked);
  continueRef.current = openPicked;
  const barN = section !== 'sent' ? picked.length : 0;
  useEffect(() => {
    onPick?.(barN ? { n: barN, onContinue: () => continueRef.current(), onClear: () => setPicked([]) } : null);
  }, [barN]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onPick?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (list: SuggestionInput[]) => {
    let sent = 0;
    try {
      if (editor.editing) {
        await updateSuggestion(editor.editing.id, list[0]);
        track('suggestion.update');
      } else {
        await addSuggestions(client, me.id, list);
        track('suggestion.send', { n: list.length });
        list.forEach((x) => { if (x.template_key && recFrom.current.steps.has(x.template_key)) track('rec.accept', { surface: 'plan', key: x.template_key, n: 1 }); });
        recFrom.current.steps.clear();
        sent = list.length;
      }
    } catch (e) {
      if (e instanceof SuggestionSchemaMissing) setSchemaMissing(true);
      throw e;
    }
    close();
    load();
    // seçilenlerle gönderildiyse seçim sıfırlanır ("Kendi adımını yaz" seçime dokunmaz)
    if (sent) { if (editor.start && !editor.start.custom) setPicked([]); onSent?.(sent); }
  };

  const withdraw = (s: Suggestion) => Alert.alert('Öneri geri çekilsin mi?', 'Ebeveyn bu öneriyi artık görmez.', [
    { text: 'Vazgeç', style: 'cancel' },
    {
      text: 'Geri çek', style: 'destructive',
      onPress: () => withdrawSuggestion(s.id).then(() => { close(); load(); }).catch((e) => Alert.alert('Geri çekilemedi', errorText(e))),
    },
  ]);

  const showSuggest = section !== 'sent';
  const showSent = section !== 'suggest';
  return (
    <View>
      {showSuggest && (<>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput testID="suggest-search" value={query} onChangeText={setQuery} placeholder="Adım ya da rutin ara"
          placeholderTextColor={colors.muted} accessibilityLabel="Adım ya da rutin ara" returnKeyType="search"
          style={[styles.searchInput, WEB_NO_OUTLINE]} />
        {!!query && (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Aramayı temizle">
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>
      <Text style={styles.sub}>Ebeveyn öneriyi Moyo'da görür; eklerse çocuğun listesine düşer.</Text>
      {!q && recRows.length > 0 && (
        <View style={{ marginBottom: 6 }}>
          <RecCard surface="plan" rows={recRows} onHide={hideRec} testID="plan-recs"
            info="Hedef davranışlardan, ailedeki adımların son 14 gününden ve önceki önerilerden bu cihazda hesaplanır." />
        </View>
      )}

      {showRoutines && (<>
      <Label>Rutinler</Label>
      {own !== null && (
        <View style={{ marginBottom: 10 }}>
          <Segmented options={[{ id: 'catalog' as const, label: 'Hazır rutinler' }, { id: 'own' as const, label: `Rutinlerim (${ownRoutines.length})` }]}
            value={routineTab} onChange={setRoutineTab} />
        </View>
      )}
      {(() => {
        const wide = width >= 720;
        const cardW = wide ? '32%' : 150;
        const cards = routineList.map((r) => (
          <Pressable key={r.id} onPress={() => setRoutine(r)} accessibilityRole="button" accessibilityLabel={`Rutin: ${r.title}, ${r.tasks.length} adım`}
            style={({ pressed }) => [styles.routine, styles.routineFill, { width: cardW }, pressed && { opacity: 0.85 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <View style={styles.routineIcon}><Ionicons name={r.icon as keyof typeof Ionicons.glyphMap} size={20} color={colors.ink} /></View>
              {r.source === 'own' && (
                <Pressable onPress={() => setOwnEditor({ open: true, editing: own!.find((o) => o.id === r.id) ?? null })} hitSlop={8}
                  accessibilityRole="button" accessibilityLabel={`${r.title} rutinini düzenle`}>
                  <Ionicons name="create-outline" size={18} color={colors.ink} />
                </Pressable>
              )}
            </View>
            <Text style={styles.routineTitle} numberOfLines={2}>{r.title}</Text>
            <Text style={styles.meta} numberOfLines={wide ? undefined : 2}>{r.subtitle} · {r.tasks.length} adım</Text>
            {(!band || allAges || r.source === 'own') && <Text style={[styles.meta, !fitsAge(r, band) && { color: colors.medium.fg }]}>{agesText(r.ages)}</Text>}
          </Pressable>
        ));
        const add = routineTab === 'own' && own !== null && !q && (
          <Pressable key="new" onPress={() => setOwnEditor({ open: true, editing: null })} accessibilityRole="button" accessibilityLabel="Yeni rutin"
            style={({ pressed }) => [styles.routine, styles.newRoutine, { width: cardW }, pressed && { opacity: 0.85 }]}>
            <Ionicons name="add-circle-outline" size={26} color={colors.ink} />
            <Text style={styles.routineTitle}>Yeni rutin</Text>
            <Text style={styles.meta} numberOfLines={wide ? undefined : 3}>Kendi rutinini kur, bütün danışanlarında kullan</Text>
          </Pressable>
        );
        // Telefonda yatay kayan tek sıra (Moyo "Rutin ekle" ile aynı); genişte ızgara
        return wide ? <View style={styles.routines}>{cards}{add}</View> : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...hScrollGuard}
            style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingVertical: 4 }}>
            {cards}{add}
          </ScrollView>
        );
      })()}
      {routineTab === 'catalog' && !!band && !q && (
        <Pressable onPress={() => setAllAges((v) => !v)} hitSlop={6} style={{ alignSelf: 'flex-start', marginTop: 8 }} accessibilityRole="button">
          <Text style={styles.link}>{allAges ? `Yalnız ${AGE_LABEL[band]} yaş rutinlerini göster` : 'Bütün yaş gruplarını göster'}</Text>
        </Pressable>
      )}
      </>)}

      <Label>Adımlar</Label>
      <StepPicker query={query} picked={picked} onToggle={toggle} onCustom={openCustom} defaultAge={band} bleed={20}
        takenLabel={(t) => takenMap.get(titleKey(t.title)) ?? null} />
      {!onPick && picked.length > 0 && (
        <View style={{ marginTop: 14, marginHorizontal: -20 }}>
          <PickBar n={picked.length} onContinue={openPicked} onClear={() => setPicked([])} />
        </View>
      )}
      {planOn && <Text style={[styles.sub, { marginTop: 14 }]}>Bir davranış hedefine bağlı, plandaki diğer değişikliklerle birlikte göndermek için Takip Planı'nda davranış hedefinin satırındaki "+ Rutin ya da adım bağla"yı kullan.</Text>}
      </>)}
      {schemaMissing && (
        <Notice icon="construct-outline" text="Öneri ayrıntıları (tekrar günleri, hatırlatma, ödül…) için veritabanı güncellemesi bekleniyor. Güncelleme uygulanınca bu özellik açılır." />
      )}

      {showSent && (<>
      {/* pencerede sekme adı zaten "Önerdiklerin (n)": başlık yalnız iki bölüm alt alta gösterilirken */}
      {section !== 'sent' && <Label>{`Önerdiklerin (${items?.length ?? 0})`}</Label>}
      {!items ? <ActivityIndicator color={colors.ink} /> : items.length === 0 ? <Empty text="Henüz öneri gönderilmedi." /> : (
        <View style={{ gap: 10 }}>
          {groupSent(items).map((entry) => entry.kind === 'routine' ? (
            <RoutinePackage key={entry.group} items={entry.items} goals={goals} onEdit={(s) => setEditor({ open: true, editing: s })} />
          ) : (
            <SuggestionCard key={entry.item.id} s={entry.item} onEdit={() => setEditor({ open: true, editing: entry.item })} />
          ))}
        </View>
      )}
      <InheritedSuggestions linkId={client.link_id} />
      </>)}

      <RoutineSheet routine={routine} childName={client.child_name} band={band} taken={taken} goals={goals} onClose={() => setRoutine(null)} onSubmit={sendRoutine} />
      <RoutineEditor visible={ownEditor.open} me={me} editing={ownEditor.editing} teamSize={teamSize}
        onClose={() => setOwnEditor({ open: false, editing: null })}
        onSaved={() => { setOwnEditor({ open: false, editing: null }); setRoutineTab('own'); loadOwn(); }} />
      <SuggestionEditor
        visible={editor.open}
        childName={client.child_name}
        editing={editor.editing}
        start={editor.start ?? null}
        onClose={close}
        onSubmit={submit}
        onWithdraw={editor.editing ? () => withdraw(editor.editing!) : undefined}
      />
    </View>
  );
}

function Meta({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={13} color={colors.muted} />
      <Text style={styles.meta}>{text}</Text>
    </View>
  );
}

// Paketsiz tek öneri kartı
function SuggestionCard({ s, onEdit }: { s: Suggestion; onEdit: () => void }) {
            const st = STATUS[s.status] ?? STATUS.pending;
            const pending = s.status === 'pending' || s.status === 'draft';
            return (
              <Pressable key={s.id} disabled={!pending} onPress={onEdit}
                accessibilityHint={pending ? 'Öneriyi düzenle' : undefined} style={styles.card}>
                <Text style={{ fontSize: 22 }}>{s.emoji}</Text>
                <View style={{ flex: 1, gap: 5 }}>
                  {s.kind === 'change' && <Text style={[styles.meta, { fontWeight: '700', color: colors.text }]}>{s.change_remove ? 'Değişiklik önerisi · adımı bitir' : 'Değişiklik önerisi'}</Text>}
                  <Text style={styles.cardTitle}>{s.title}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <DifficultyBadge d={s.difficulty} coins={s.coins} />
                    {!!skillName(s.skill) && <Text style={styles.meta}>{skillName(s.skill)}</Text>}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Meta icon={s.recurring ? 'repeat' : 'calendar-outline'}
                      text={s.recurring ? repeatSummary(s.repeat_kind, s.repeat_days) : s.start_date ? formatTR(s.start_date) : 'Tek seferlik'} />
                    {!!s.reminder && <Meta icon="alarm-outline" text={s.reminder} />}
                    {!s.requires_review && <Meta icon="flash-outline" text="Otomatik onay" />}
                  </View>
                  {!!s.description && <Text style={styles.meta} numberOfLines={2}>{s.description}</Text>}
                  {!!s.note && <Text style={styles.meta} numberOfLines={2}>Not: {s.note}</Text>}
                  <View style={[styles.pill, { backgroundColor: st.bg }]}>
                    <Ionicons name={st.icon} size={13} color={st.fg} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: st.fg }}>
                      {st.label}{s.task_title ? ` · adım: ${s.task_title}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.date}>
                    {new Date(s.created_at).toLocaleDateString('tr-TR')}
                    {s.updated_at ? ` · güncellendi ${new Date(s.updated_at).toLocaleDateString('tr-TR')}` : ''}
                  </Text>
                </View>
                {pending && <Ionicons name="create-outline" size={20} color={colors.ink} />}
              </Pressable>
            );
}

// Önerdiklerin: aynı paketteki öneriler tek kartta (en yeni üstte); paketsiz öneriler tek tek
type SentEntry = { kind: 'routine'; group: string; items: Suggestion[] } | { kind: 'single'; item: Suggestion };
function groupSent(items: Suggestion[]): SentEntry[] {
  const out: SentEntry[] = [];
  const seen = new Map<string, Suggestion[]>();
  for (const s of items) {
    const g = s.routine?.group;
    // değişiklik önerisi rutinin paketine karışmaz
    if (!g || s.kind === 'change') { out.push({ kind: 'single', item: s }); continue; }
    const list = seen.get(g);
    if (list) list.push(s);
    else { const l = [s]; seen.set(g, l); out.push({ kind: 'routine', group: g, items: l }); }
  }
  out.forEach((e) => { if (e.kind === 'routine') e.items.sort((a, b) => (a.routine?.position ?? 0) - (b.routine?.position ?? 0)); });
  return out;
}

function RoutinePackage({ items, goals, onEdit }: { items: Suggestion[]; goals: RoutineGoal[]; onEdit: (s: Suggestion) => void }) {
  const [open, setOpen] = useState(false);
  const r = items[0].routine!;
  const added = items.filter((s) => s.status === 'accepted').length;
  const waiting = items.filter((s) => s.status === 'pending').length;
  const drafts = items.filter((s) => s.status === 'draft').length;
  const goal = goals.find((g) => g.id === items[0].goal_id)?.title;
  return (
    <View style={styles.pkg}>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.pkgHead}>
        <View style={styles.routineIcon}><Ionicons name={r.icon as keyof typeof Ionicons.glyphMap} size={20} color={colors.ink} /></View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.cardTitle}>{r.title} · {items.length} adım</Text>
          <Text style={styles.meta}>
            {[drafts ? `${drafts} taslak` : `${added} / ${items.length} eklendi`, waiting ? `${waiting} karar bekliyor` : '', goal ? `Davranış hedefi: ${goal}` : ''].filter(Boolean).join(' · ')}
          </Text>
          <View style={styles.pkgBar}><View style={[styles.pkgFill, { width: `${Math.round((added / items.length) * 100)}%` }]} /></View>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open && items.map((s) => {
        const st = STATUS[s.status] ?? STATUS.pending;
        return (
          <Pressable key={s.id} disabled={s.status !== 'pending' && s.status !== 'draft'} onPress={() => onEdit(s)} style={styles.pkgRow}
            accessibilityHint={s.status === 'pending' || s.status === 'draft' ? 'Öneriyi düzenle' : undefined}>
            <Text style={styles.pkgTime}>{s.reminder ?? ''}</Text>
            <Text style={{ fontSize: 18 }}>{s.emoji}</Text>
            <Text style={[styles.meta, { flex: 1, color: colors.text, fontSize: 13 }]}>{s.title}</Text>
            <Ionicons name={st.icon} size={16} color={st.fg} accessibilityLabel={st.label} />
          </Pressable>
        );
      })}
    </View>
  );
}

// web: yuvarlak kutunun içinde tarayıcının dikdörtgen odak çizgisi görünmesin (kutu zaten belirgin)
const WEB_NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, height: 46, marginTop: 4, ...shadow.card },
  searchInput: { flex: 1, fontSize: 15, color: colors.text },
  sub: { fontSize: 12, color: colors.muted, lineHeight: 17, marginTop: 8 },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, ...shadow.card },
  cardTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, marginTop: 2 },
  date: { fontSize: 11, color: colors.faint },
  routines: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  // hazır rutin kartı: kataloğun renk tonu (tint) kullanılmaz, beyaz kart (yeni görünüm: renk yalnız veride)
  routine: { borderRadius: radius.md, padding: 14, gap: 4, minHeight: 112 },
  routineFill: { backgroundColor: colors.card, ...shadow.card },
  routineIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  newRoutine: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.faint, justifyContent: 'center' },
  link: { fontSize: 13, fontWeight: '600', color: colors.ink },
  pkg: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', ...shadow.card },
  pkgHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  pkgBar: { height: 6, borderRadius: 3, backgroundColor: colors.inset, overflow: 'hidden', marginTop: 4 },
  pkgFill: { height: 6, backgroundColor: colors.ok },
  pkgRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  pkgTime: { width: 40, fontSize: 12, fontWeight: '700', color: colors.text },
  routineTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
});
