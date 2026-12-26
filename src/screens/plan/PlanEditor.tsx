import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { Toggle } from '../../components/Toggle';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass, pageBg } from '../../theme';
import { CoachSheetOverlay, CoachTarget } from '../../lib/coach';
import { Card, Label, Input, Cta, Empty, SmallButton, IconButton, Notice } from '../../components/ui';
import { GasLine } from '../../components/charts';
import { weekStarts } from '../../lib/metrics';
import { track } from '../../lib/track';
import {
  PlanTarget, PlanGoal, PlanModule, ModuleLog, GoalInput, ModuleInput, Measure, GoalStatus, ModuleStatus, PackageT,
  DOMAINS, GOAL_TEMPLATES, MODULE_TEMPLATES, PACKAGES, MEASURES, TARGET_HINTS, BARRIERS,
  loadPlan, loadLogs, addGoals, updateGoal, deleteGoal, addModules, updateModule, deleteModule, ModuleHasFamilyLogs, rateGoal, applyPackage,
  goalFromTemplate, moduleFromTemplate, domainLabel, logSummary, lastLogDay, PlanSchemaMissing,
} from '../../lib/plan';
import { errorText } from '../../lib/errors';
import { Modal } from '../../components/KeyboardSpace';

// Takip planı düzenleyicisi (ortak/sozlesme/akislar.md 12): hedefler + aile programı. Bir paylaşımda (danışan › Plan)
// ya da aile davetinde taslak olarak çalışır. Şablonlar ortak/veri/takip_sablonlari.json; uzman her alanı düzenler.
// Haftalık GAS puanı ve ebeveyn kaydı özeti yalnız paylaşımda (taslakta aile yok).

export const GAS_LABELS: Record<number, string> = {
  [-2]: 'Beklenenden çok az', [-1]: 'Beklenenden az', 0: 'Beklenen düzey', 1: 'Beklenenden fazla', 2: 'Beklenenden çok fazla',
};
const GOAL_STATUS: { id: GoalStatus; label: string }[] = [
  { id: 'active', label: 'Sürüyor' }, { id: 'achieved', label: 'Ulaşıldı' }, { id: 'paused', label: 'Ara verildi' },
];
const MODULE_STATUS: { id: ModuleStatus; label: string }[] = [
  { id: 'planned', label: 'Planlandı' }, { id: 'active', label: 'Etkin' }, { id: 'done', label: 'Tamamlandı' },
];

// preset: hazır veriyle salt okunur gösterim (önceki uzmandan devralınan plan; sunucudan ayrıca yüklenmez)
export default function PlanEditor({ target, today, onChanged, readOnly = false, preset, goalExtra }: {
  target: PlanTarget; today?: string; onChanged?: () => void; readOnly?: boolean;
  preset?: { goals: PlanGoal[]; modules: PlanModule[]; logs: ModuleLog[] };
  goalExtra?: (goalId: string) => React.ReactNode;   // hedef kartında ek bilgi (ör. bağlı rutinin oranı)
}) {
  const [plan, setPlan] = useState<{ goals: PlanGoal[]; modules: PlanModule[]; legacy: boolean } | null>(null);
  const [logs, setLogs] = useState<ModuleLog[]>([]);
  const [error, setError] = useState('');
  const [goalSheet, setGoalSheet] = useState<{ open: boolean; editing?: PlanGoal }>({ open: false });
  const [moduleSheet, setModuleSheet] = useState<{ open: boolean; editing?: PlanModule }>({ open: false });
  const [pkgOpen, setPkgOpen] = useState(false);
  const [which, setWhich] = useState<'this' | 'last'>('this');
  const [showArchived, setShowArchived] = useState(false);
  const isLink = target.kind === 'link';
  const key = target.kind === 'link' ? target.linkId : target.code;

  const load = useCallback(async () => {
    if (preset) {
      setPlan({ goals: preset.goals, modules: preset.modules, legacy: false });
      setLogs(preset.logs);
      return;
    }
    try {
      const p = await loadPlan(target);
      setPlan(p);
      if (target.kind === 'link') setLogs(await loadLogs(p.modules.map((m) => m.id)));
    } catch (e) {
      setError(e instanceof PlanSchemaMissing ? e.message : errorText(e));
    }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  const changed = () => { load(); onChanged?.(); };
  const act = (p: Promise<unknown>, what = 'Kaydedilemedi') => p.then(changed).catch((e) => Alert.alert(what, errorText(e)));
  // ailenin kaydı olan modül silinemez (sunucu ipucu module_has_family_logs): Tamamlandı önerilir
  const removeModule = (id: string) => deleteModule(id).then(changed).catch((e) => e instanceof ModuleHasFamilyLogs
    ? Alert.alert('Modül silinemez', 'Ailenin bu modülde uygulama kaydı var; kayıtlar korunur. Modülü Tamamlandı yapabilirsin: aile geçmişini görmeye devam eder, yeni uygulama beklenmez.', [
      { text: 'Vazgeç', style: 'cancel' }, { text: 'Tamamlandı yap', onPress: () => act(updateModule(id, { status: 'done' })) }])
    : Alert.alert('Silinemedi', errorText(e)));

  if (error) return <Notice icon="construct-outline" text={error} />;
  if (!plan) return <ActivityIndicator color={colors.ink} style={{ marginTop: 24 }} />;

  const weeks = today ? weekStarts(today, 8) : [];
  const week = which === 'this' ? weeks[weeks.length - 1] : weeks[weeks.length - 2];
  const goals = plan.goals.filter((g) => !g.archived);
  const archived = plan.goals.filter((g) => g.archived);
  const empty = goals.length === 0 && plan.modules.length === 0;

  return (
    <View>
      {plan.legacy && isLink && (
        <Notice icon="construct-outline" text="Aile programı ve ayrıntılı davranış hedefi alanları için veritabanı güncellemesi bekleniyor. Şimdilik yalnız davranış hedefi ve haftalık puan." />
      )}
      {!readOnly && !plan.legacy && (
        <Pressable style={styles.pkg} onPress={() => setPkgOpen(true)} accessibilityRole="button">
          <Ionicons name="albums-outline" size={20} color={colors.ink} />
          <View style={{ flex: 1 }}>
            <Text style={styles.pkgTitle}>{empty ? 'Hazır paketle başla' : 'Paketten ekle'}</Text>
            <Text style={styles.small}>Ör. uyku, rutin, duygu düzenleme. Davranış hedefi ve modüller gelir; hepsini düzenleyebilirsin.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.faint} />
        </Pressable>
      )}

      <Label>{`Çocuğun davranış hedefleri (${goals.length})`}</Label>
      {isLink && !readOnly && goals.some((g) => g.ratings) && weeks.length > 1 && (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
          {(['this', 'last'] as const).map((w) => (
            <Pressable key={w} onPress={() => setWhich(w)} style={[styles.chip, which === w && styles.chipOn]}>
              <Text style={[styles.chipText, which === w && { color: colors.onInk }]}>{w === 'this' ? 'Bu hafta' : 'Geçen hafta'}</Text>
            </Pressable>
          ))}
          <Text style={[styles.small, { alignSelf: 'center' }]}>haftalık değerlendirme (aile görmez)</Text>
        </View>
      )}
      {goals.length === 0 && <Empty text="Henüz davranış hedefi yok." />}
      <View style={{ gap: 10 }}>
        {goals.map((g) => (
          <GoalCard key={g.id} g={g} isLink={isLink} readOnly={readOnly} week={week} weeks={weeks} legacy={plan.legacy} extra={goalExtra?.(g.id)}
            onEdit={() => setGoalSheet({ open: true, editing: g })}
            onToggleShared={(v) => act(updateGoal(g.id, { shared: v }))}
            onStatus={(s) => act(updateGoal(g.id, { status: s }))}
            onArchive={() => act(updateGoal(g.id, { archived: true }))}
            onDelete={() => Alert.alert('Davranış hedefi silinsin mi?', '', [
              { text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => act(deleteGoal(g.id), 'Silinemedi') }])}
            onRate={(r) => target.kind === 'link' && act(rateGoal(target.clinicId, g.id, week, r), 'Puan kaydedilemedi')} />
        ))}
      </View>
      {!readOnly && <View style={{ marginTop: 10, alignItems: 'flex-start' }}><SmallButton label="+ Davranış hedefi ekle" onPress={() => setGoalSheet({ open: true })} /></View>}
      {archived.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <SmallButton label={showArchived ? 'Arşivi gizle' : `Arşiv (${archived.length})`} onPress={() => setShowArchived((v) => !v)} />
          {showArchived && archived.map((g) => (
            <Card key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <Text style={[styles.small, { flex: 1 }]}>{g.title} · {g.ratings.length} değerlendirme</Text>
              {!readOnly && <SmallButton label="Geri al" onPress={() => act(updateGoal(g.id, { archived: false }))} />}
            </Card>
          ))}
        </View>
      )}

      {!plan.legacy && (
        <>
          <Label>{`Aile programı (${plan.modules.length})`}</Label>
          <Text style={[styles.small, { marginBottom: 8 }]}>Aile yalnız "Etkin" ve "Tamamlandı" modülleri görür; her gün tek dokunuşla "uyguladım" işaretler.</Text>
          {plan.modules.length === 0 && <Empty text="Henüz modül yok." />}
          <View style={{ gap: 10 }}>
            {plan.modules.map((m) => (
              <ModuleCard key={m.id} m={m} isLink={isLink} readOnly={readOnly} logs={logs}
                onEdit={() => setModuleSheet({ open: true, editing: m })}
                onStatus={(s) => act(updateModule(m.id, { status: s }))}
                onDelete={() => Alert.alert('Modül silinsin mi?', 'Ailenin uygulama kaydı olan modül silinmez; o zaman Tamamlandı yapabilirsin.', [
                  { text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => removeModule(m.id) }])} />
            ))}
          </View>
          {!readOnly && <View style={{ marginTop: 10, alignItems: 'flex-start' }}><SmallButton label="+ Modül ekle" onPress={() => setModuleSheet({ open: true })} /></View>}
        </>
      )}

      {goalSheet.open && (
        <GoalSheet editing={goalSheet.editing} legacy={plan.legacy} onClose={() => setGoalSheet({ open: false })}
          onSave={async (input) => {
            if (goalSheet.editing) await updateGoal(goalSheet.editing.id, plan.legacy ? { title: input.title, description: input.description } : input);
            else if (plan.legacy) await addGoals(target, [{ title: input.title, description: input.description } as GoalInput]);
            else await addGoals(target, [{ ...input, position: plan.goals.length }]);
            track('plan.goal', { edit: !!goalSheet.editing });
            setGoalSheet({ open: false });
            changed();
          }} />
      )}
      {moduleSheet.open && (
        <ModuleSheet editing={moduleSheet.editing} onClose={() => setModuleSheet({ open: false })}
          onSave={async (input) => {
            if (moduleSheet.editing) await updateModule(moduleSheet.editing.id, input);
            else await addModules(target, [{ ...input, position: plan.modules.length }]);
            track('plan.module', { edit: !!moduleSheet.editing });
            setModuleSheet({ open: false });
            changed();
          }} />
      )}
      {pkgOpen && (
        <PackageSheet onClose={() => setPkgOpen(false)}
          onApply={async (p, goalKeys) => {
            await applyPackage(target, p, plan, goalKeys);
            track('plan.package', { key: p.key });
            setPkgOpen(false);
            changed();
          }} />
      )}
    </View>
  );
}

/* ---------- Kartlar ---------- */

function GoalCard({ g, isLink, readOnly, week, weeks, legacy, extra, onEdit, onToggleShared, onStatus, onArchive, onDelete, onRate }: {
  g: PlanGoal; isLink: boolean; readOnly: boolean; week: string; weeks: string[]; legacy: boolean; extra?: React.ReactNode;
  onEdit: () => void; onToggleShared: (v: boolean) => void; onStatus: (s: GoalStatus) => void; onArchive: () => void; onDelete: () => void;
  onRate: (r: number) => void;
}) {
  const ratings = Object.fromEntries(g.ratings.map((r) => [r.week, r.rating]));
  const cur = ratings[week];
  const meta = [g.domain && domainLabel(g.domain), g.measure !== 'level' && g.target ? `Hedef düzey: ${g.target}` : '',
    g.baseline ? `Başlangıç: ${g.baseline}` : '', g.weeks ? `${g.weeks} hafta` : ''].filter(Boolean).join(' · ');
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.title}>{g.title}</Text>
          {!!meta && <Text style={styles.small}>{meta}</Text>}
          {!!g.home_support && <Text style={styles.body}>Evde: {g.home_support}</Text>}
          {!!g.description && <Text style={styles.small}>{g.description}</Text>}
        </View>
        {!readOnly && <IconButton name="create-outline" label="Davranış hedefini düzenle" onPress={onEdit} />}
      </View>
      {extra}
      {!legacy && (
        <View style={styles.rowWrap}>
          {!readOnly && (
            <View style={styles.inline}>
              <Toggle value={g.shared} onValueChange={onToggleShared} trackColor={{ true: colors.ink }}
                accessibilityLabel="Aile bu davranış hedefini görür" />
              <Text style={styles.small}>{g.shared ? 'Aile görür' : 'Yalnız klinik'}</Text>
            </View>
          )}
          <View style={styles.seg}>
            {GOAL_STATUS.map((s) => (
              <Pressable key={s.id} disabled={readOnly} onPress={() => onStatus(s.id)} style={[styles.segItem, g.status === s.id && styles.segOn]}>
                <Text style={[styles.segText, g.status === s.id && { color: colors.text, fontWeight: '700' }]}>{s.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      {isLink && weeks.length > 0 && (
        <>
          <GasLine weeks={weeks} ratings={ratings} />
          {!readOnly && (
            <View style={styles.scale}>
              {[-2, -1, 0, 1, 2].map((r) => (
                <Pressable key={r} onPress={() => onRate(r)} accessibilityLabel={GAS_LABELS[r]} style={[styles.scaleBtn, cur === r && styles.scaleOn]}>
                  <Text style={[styles.scaleNum, cur === r && { color: colors.onInk }]}>{r > 0 ? `+${r}` : r}</Text>
                  <Text style={[styles.scaleLbl, cur === r && { color: colors.onInk }]}>{GAS_LABELS[r]}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
      {!readOnly && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {isLink ? <SmallButton label="Arşivle" onPress={onArchive} /> : <SmallButton label="Sil" danger onPress={onDelete} />}
        </View>
      )}
    </Card>
  );
}

function ModuleCard({ m, isLink, readOnly, logs, onEdit, onStatus, onDelete }: {
  m: PlanModule; isLink: boolean; readOnly: boolean; logs: ModuleLog[];
  onEdit: () => void; onStatus: (s: ModuleStatus) => void; onDelete: () => void;
}) {
  // devralınan plan (salt okunur): pencere önceki dönemin son kaydında biter, bugünden sayılmaz
  const end = readOnly ? lastLogDay(logs, m.id) : undefined;
  const s = isLink && (!readOnly || end) ? logSummary(logs, m.id, 14, end) : null;
  const ease = s ? [s.ease.easy && `kolay ${s.ease.easy}`, s.ease.medium && `orta ${s.ease.medium}`, s.ease.hard && `zorlandı ${s.ease.hard}`].filter(Boolean).join(' · ') : '';
  const barriers = s ? Object.entries(s.barriers).map(([k, n]) => `${BARRIERS[k] ?? k} (${n})`).join(', ') : '';
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.title}>{m.title}</Text>
          {!!m.aim && <Text style={styles.body}>{m.aim}</Text>}
          {!!m.practice && <Text style={styles.small}>Evde: {m.practice}</Text>}
        </View>
        {!readOnly && <IconButton name="create-outline" label="Modülü düzenle" onPress={onEdit} />}
      </View>
      {m.checklist.length > 0 && (
        <View style={{ gap: 2 }}>
          {m.checklist.map((c, i) => <Text key={i} style={styles.small}>☐ {c}</Text>)}
        </View>
      )}
      <View style={styles.seg}>
        {MODULE_STATUS.map((x) => (
          <Pressable key={x.id} disabled={readOnly} onPress={() => onStatus(x.id)} style={[styles.segItem, m.status === x.id && styles.segOn]}>
            <Text style={[styles.segText, m.status === x.id && { color: colors.text, fontWeight: '700' }]}>{x.label}</Text>
          </Pressable>
        ))}
      </View>
      {s && m.status !== 'planned' && (
        <View style={styles.logBox}>
          <Text style={styles.body}>
            <Text style={{ fontWeight: '700' }}>{end ? `Dönemin son ${s.days} günü` : `Son ${s.days} gün`}: </Text>
            {s.practiced} gün uyguladı{ease ? ` · ailenin bildirdiği zorluk: ${ease}` : ''}
          </Text>
          {!!barriers && <Text style={styles.small}>Uygulayamadığı günler: {barriers}</Text>}
          <Text style={styles.tiny}>Ailenin kendi bildirimi.</Text>
        </View>
      )}
      {!readOnly && <View style={{ alignItems: 'flex-start' }}><SmallButton label="Sil" danger onPress={onDelete} /></View>}
    </Card>
  );
}

/* ---------- Hedef ekle / düzenle ---------- */

function Sheet({ title, onClose, children, coach }: { title: string; onClose: () => void; children: React.ReactNode; coach?: string }) {
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.column}>
          <View style={styles.sheetHeader}>
            <IconButton name="close" label="Kapat" onPress={onClose} />
            <Text style={styles.sheetTitle}>{title}</Text>
          </View>
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>{children}</ScrollView>
        </View>
        {!!coach && <CoachSheetOverlay sheet={coach} />}
      </SafeAreaView>
    </Modal>
  );
}

function Chips<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T | ''; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => (
        <Pressable key={o.id} onPress={() => onChange(o.id)} style={[styles.chip, value === o.id && styles.chipOn]}
          accessibilityRole="radio" accessibilityState={{ selected: value === o.id }}>
          <Text style={[styles.chipText, value === o.id && { color: colors.onInk }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function GoalSheet({ editing, legacy, onClose, onSave, exclude = [] }: {
  editing?: PlanGoal; legacy: boolean; onClose: () => void; onSave: (g: GoalInput) => Promise<void>;
  exclude?: string[];                 // planda zaten olan hedeflerin adları: hazır listede gösterilmez
}) {
  const [step, setStep] = useState<'pick' | 'form'>(editing || legacy ? 'form' : 'pick');
  const [domain, setDomain] = useState(editing?.domain ?? '');
  const [f, setF] = useState<GoalInput>(editing ?? {
    title: '', description: '', domain: '', measure: 'level', baseline: '', target: '', weeks: 6, home_support: '', shared: true, status: 'active',
  });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<GoalInput>) => setF((x) => ({ ...x, ...p }));
  const list = useMemo(() => GOAL_TEMPLATES.filter((g) => (!domain || g.domain === domain) && !exclude.includes(g.title)), [domain, exclude]);

  const save = async () => {
    if (!f.title.trim()) return Alert.alert('Hedef davranışı yaz.');
    setBusy(true);
    try { await onSave(f); } catch (e) { Alert.alert('Kaydedilemedi', errorText(e)); } finally { setBusy(false); }
  };

  if (step === 'pick') {
    return (
      <Sheet title="Davranış hedefi ekle" onClose={onClose} coach="goal">
        <Chips options={[{ id: '', label: 'Tümü' } as { id: string; label: string }, ...DOMAINS.map((d) => ({ id: d.key, label: d.label }))]}
          value={domain} onChange={setDomain} />
        <View style={{ gap: 8, marginTop: 14 }}>
          {list.map((g, i) => (
            <CoachTarget key={g.key} id={i === 0 ? 'sheet.goal.pick' : `sheet.goal.pick.${i}`}>
            <Pressable style={styles.tpl} onPress={() => { setF({ ...goalFromTemplate(g) }); setStep('form'); }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title}>{g.title}</Text>
                <Text style={styles.small}>{domainLabel(g.domain)} · hedef {g.target} · {g.weeks} hafta</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </Pressable>
            </CoachTarget>
          ))}
        </View>
        <View style={{ marginTop: 16 }}><Cta label="Kendi davranış hedefimi yazacağım" onPress={() => { set({ domain }); setStep('form'); }} /></View>
      </Sheet>
    );
  }
  return (
    <Sheet title={editing ? 'Davranış hedefini düzenle' : 'Davranış hedefi'} onClose={onClose} coach={editing ? undefined : 'goalForm'}>
      <Text style={styles.small}>Davranış hedefini gözlenebilir yaz: "… yapar".</Text>
      {!legacy && (<><Label>Alan</Label>
        <Chips options={DOMAINS.map((d) => ({ id: d.key, label: d.label }))} value={f.domain} onChange={(v) => set({ domain: v })} /></>)}
      <Label>Hedef davranış</Label>
      <Input value={f.title} onChangeText={(v) => set({ title: v })} placeholder="Ör. Sabah rutinini 1 hatırlatmayla bitirir" maxLength={120} multiline />
      {!legacy && (<>
        {/* B1 (kullanıcı kararı 2 Kasım 2026): ölçüm türü, başlangıç ve "Evde nasıl desteklenir" formdan kalktı; ilerlemeyi uzman
            "Değerlendir" ile işaretler, ev talimatı programın "Evde uygulama"sında. Eski kayıtlardaki değerler aşağıda, nota taşınabilir. */}
        <LabelInfo text="Hedef düzey" info="Bu düzeye ulaşıldığına sen karar verirsin; rutin oranları ve davranış kayıtları yardımcı olur. Aile görür." />
        <Input value={f.target} onChangeText={(v) => set({ target: v })} placeholder="Ör. 7 günün 5'i" maxLength={60} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {TARGET_HINTS.map((t) => <SmallButton key={t} label={t} onPress={() => set({ target: t })} />)}
        </View>
        <LabelInfo text="Süre" info="Süre dolunca planda &quot;Değerlendirme zamanı&quot; çıkar; davranış hedefini sürdürür, kapatır ya da ara verirsin. Aile görür." />
        <Chips options={[4, 6, 8, 12].map((w) => ({ id: String(w), label: `${w} hafta` }))} value={f.weeks ? String(f.weeks) : ''}
          onChange={(v) => set({ weeks: Number(v) })} />
      </>)}
      {legacy ? <Label>Açıklama</Label> : (
        <LabelInfo text="Aileye not (isteğe bağlı)" info="Ailenin davranış hedefinin altında göreceği kısa açıklama. Evde nasıl uygulanacağını programın &quot;Evde uygulama&quot; kısmında anlatırsın." />
      )}
      <Input value={f.description} onChangeText={(v) => set({ description: v })}
        placeholder={legacy ? 'İsteğe bağlı' : 'Ör. Resimli çizelgeyi buzdolabına asın; bitince kısa bir övgü yeter.'} maxLength={600} multiline />
      {!legacy && (!!f.baseline.trim() || !!f.home_support.trim()) && (
        <View style={styles.oldBox}>
          <Text style={styles.small}>Önceki kayıttan (formda artık yok; aile görüyordu):</Text>
          {!!f.baseline.trim() && <Text style={styles.body}>Başlangıç: {f.baseline}</Text>}
          {!!f.home_support.trim() && <Text style={styles.body}>Evde: {f.home_support}</Text>}
          <View style={{ alignSelf: 'flex-start' }}>
            <SmallButton label="Aileye nota taşı" onPress={() => set({
              description: [f.description.trim(), f.baseline.trim() && `Başlangıç: ${f.baseline.trim()}`, f.home_support.trim() && `Evde: ${f.home_support.trim()}`]
                .filter(Boolean).join('\n').slice(0, 600),
              baseline: '', home_support: '',
            })} />
          </View>
        </View>
      )}
      {/* G1 (kullanıcı kararı 3 Kasım 2026): "Aile bu davranış hedefini görür" anahtarı formdan kalktı; taslak/gönder zaten "ne zaman gider"i
          belirliyor. Yeni davranış hedefi aileye açık; gizlemek nadir iş: davranış hedefi satırı ⋯ › "Aileden gizle". Düzenlemede mevcut değer korunur. */}
      <CoachTarget id="sheet.goal.save" style={{ marginTop: 18 }}><Cta label="Kaydet" onPress={save} busy={busy} /></CoachTarget>
    </Sheet>
  );
}

// Etiket + (i): açıklama yalnız dokununca (kullanıcı isteği 2 Kasım 2026, madde 14)
function LabelInfo({ text, info }: { text: string; info: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: 14, gap: 4 }}>
      <Pressable onPress={() => setOpen((v) => !v)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${text}: açıklama`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' }}>
        <Text style={styles.formLabel}>{text}</Text>
        <Ionicons name={open ? 'information-circle' : 'information-circle-outline'} size={16} color={colors.muted} />
      </Pressable>
      {open && <Text style={styles.infoBox}>{info}</Text>}
    </View>
  );
}

/* ---------- Modül ekle / düzenle ---------- */

export function ModuleSheet({ editing, onClose, onSave }: { editing?: PlanModule; onClose: () => void; onSave: (m: ModuleInput) => Promise<void> }) {
  const [step, setStep] = useState<'pick' | 'form'>(editing ? 'form' : 'pick');
  const [f, setF] = useState<ModuleInput>(editing ?? { title: '', aim: '', practice: '', checklist: [], status: 'active' });
  const [checklist, setChecklist] = useState((editing?.checklist ?? []).join('\n'));
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<ModuleInput>) => setF((x) => ({ ...x, ...p }));

  const save = async () => {
    if (!f.title.trim()) return Alert.alert('Modülün adını yaz.');
    setBusy(true);
    try { await onSave({ ...f, checklist: checklist.split('\n') }); } catch (e) { Alert.alert('Kaydedilemedi', errorText(e)); } finally { setBusy(false); }
  };

  if (step === 'pick') {
    return (
      <Sheet title="Aile programına modül ekle" onClose={onClose}>
        <Text style={styles.small}>Kanıta dayalı ebeveyn eğitiminin ortak bileşenlerinden iskeletler. İçeriği sen belirlersin.</Text>
        <View style={{ gap: 8, marginTop: 12 }}>
          {MODULE_TEMPLATES.map((m) => (
            <Pressable key={m.key} style={styles.tpl} onPress={() => {
              const t = moduleFromTemplate(m, 0, 'active');
              setF(t); setChecklist(t.checklist.join('\n')); setStep('form');
            }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title}>{m.title}</Text>
                <Text style={styles.small}>{m.aim}</Text>
                {!!m.note && <Text style={[styles.small, { color: colors.amber }]}>{m.note}</Text>}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: 16 }}><Cta label="Boş modül" onPress={() => setStep('form')} /></View>
      </Sheet>
    );
  }
  return (
    <Sheet title={editing ? 'Modülü düzenle' : 'Modül'} onClose={onClose}>
      <Label>Ad</Label>
      <Input value={f.title} onChangeText={(v) => set({ title: v })} placeholder="Ör. Övgü ve olumlu pekiştirme" maxLength={120} />
      <Label>Amaç (aile görür)</Label>
      <Input value={f.aim} onChangeText={(v) => set({ aim: v })} placeholder="Tek cümle" maxLength={400} multiline />
      <Label>Evde uygulama</Label>
      <Input value={f.practice} onChangeText={(v) => set({ practice: v })} placeholder="Ne kadar sıklıkla, nasıl?" maxLength={600} multiline />
      <Label>Kontrol listesi (her satır bir madde, en çok 8)</Label>
      <Input value={checklist} onChangeText={setChecklist} placeholder={'Telefonu uzağa koydum\nOyunu çocuğum seçti'} multiline />
      <Label>Durum</Label>
      <Chips options={MODULE_STATUS} value={f.status} onChange={(v) => set({ status: v })} />
      <Text style={[styles.small, { marginTop: 6 }]}>"Planlandı" aileye görünmez; sırası gelince "Etkin" yap.</Text>
      <View style={{ marginTop: 18 }}><Cta label="Kaydet" onPress={save} busy={busy} /></View>
    </Sheet>
  );
}

/* ---------- Paketler ---------- */

export function PackageSheet({ onClose, onApply }: { onClose: () => void; onApply: (p: PackageT, goalKeys: string[]) => Promise<void> }) {
  const [sel, setSel] = useState<PackageT | null>(null);
  const [goalKeys, setGoalKeys] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const pick = (p: PackageT) => { setSel(p); setGoalKeys(p.goals); };
  const apply = async () => {
    if (!sel) return;
    setBusy(true);
    try { await onApply(sel, goalKeys); } catch (e) { Alert.alert('Eklenemedi', errorText(e)); } finally { setBusy(false); }
  };

  if (!sel) {
    return (
      <Sheet title="Hazır paketler" onClose={onClose}>
        <Text style={styles.small}>İhtiyaç alanına göre başlangıç planı. Tanı etiketi gerekmez; eklediklerini düzenleyebilir ya da silebilirsin.</Text>
        <View style={{ gap: 8, marginTop: 12 }}>
          {PACKAGES.map((p) => (
            <Pressable key={p.key} style={styles.tpl} onPress={() => pick(p)}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title}>{p.title}</Text>
                <Text style={styles.small}>{p.goals.length} davranış hedefi · {p.modules.length} modül · {p.weeks} hafta</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </Pressable>
          ))}
        </View>
      </Sheet>
    );
  }
  return (
    <Sheet title={sel.title} onClose={() => setSel(null)}>
      <Label>Davranış hedefleri (seçtiklerin eklenir)</Label>
      <View style={{ gap: 6 }}>
        {sel.goals.map((k) => {
          const g = GOAL_TEMPLATES.find((x) => x.key === k)!;
          const on = goalKeys.includes(k);
          return (
            <Pressable key={k} onPress={() => setGoalKeys((s) => (on ? s.filter((x) => x !== k) : [...s, k]))} style={[styles.tpl, on && { borderColor: colors.ink }]}
              accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={colors.ink} />
              <Text style={[styles.body, { flex: 1 }]}>{g.title}</Text>
            </Pressable>
          );
        })}
      </View>
      <Label>Aile programı (sırayla)</Label>
      {sel.modules.map((k, i) => (
        <Text key={k} style={styles.body}>{i + 1}. {MODULE_TEMPLATES.find((m) => m.key === k)?.title}{i === 0 ? ' — etkin' : ''}</Text>
      ))}
      <Text style={[styles.small, { marginTop: 6 }]}>İlk modül etkin başlar; diğerleri "Planlandı" kalır, sırası gelince etkinleştirirsin.</Text>
      <View style={{ marginTop: 18 }}><Cta label="Plana ekle" onPress={apply} busy={busy} /></View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: colors.text, flex: 1 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  tiny: { fontSize: 11, color: colors.muted },
  pkg: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginTop: 8, ...glass.card },
  pkgTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  tpl: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...glass.card },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.inset, ...glass.control, backgroundColor: colors.inset },
  chipOn: { ...glass.ink, backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, justifyContent: 'space-between' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  formLabel: { fontSize: 13, fontWeight: '600', color: colors.muted },
  infoBox: { fontSize: 12, color: colors.text, lineHeight: 17, backgroundColor: colors.inset, borderRadius: radius.sm, padding: 10 },
  oldBox: { marginTop: 12, gap: 4, backgroundColor: colors.inset, borderRadius: radius.sm, padding: 10 },
  seg: { flexDirection: 'row', ...glass.control, backgroundColor: colors.inset, borderRadius: radius.sm, padding: 3 },
  segItem: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  segOn: { ...glass.control, backgroundColor: colors.card },
  segText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  logBox: { backgroundColor: colors.inset, borderRadius: radius.sm, padding: 10, gap: 3 },
  scale: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  scaleBtn: { flexGrow: 1, flexBasis: 90, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.inset, ...glass.control, backgroundColor: colors.inset },
  scaleOn: { ...glass.ink, backgroundColor: colors.ink, borderColor: colors.ink },
  scaleNum: { fontSize: 15, fontWeight: '700', color: colors.text },
  scaleLbl: { fontSize: 10, color: colors.muted, textAlign: 'center' },
});
