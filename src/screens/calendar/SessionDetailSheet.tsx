import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, TextInput, ActivityIndicator, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { SmallButton, IconButton } from '../../components/ui';
import PillTabs from '../../components/PillTabs';
import { PopIn } from '../../components/Motion';
import { SwipeTabs } from '../../lib/tabSwipe';
import { useActionMenu } from '../../components/ActionMenu';
import { loadClientData, type Client, type ClientData, type ClinicianMe, type Member } from '../../lib/clinic';
import { prefetchTrendSource } from '../../lib/trendData';
import { DECLINE_LABELS, observations, addDays } from '../../lib/metrics';
import { track } from '../../lib/track';
import {
  KIND_LABEL, MODE_LABEL, RESPONSE_LABEL, STATUS_META, prepSummary, sessionWhen, trDay, canMarkDone, isClosed, hasNote, outcomeOf, canDelete,
  type SessionRequest,
  type Session, type SessionRecord, type Room, type AgendaItem, type HomeworkItem, type Prep, feeText } from '../../lib/sessionCore';
import { loadLinkSessions, loadRecords, saveRecordFields, setSessionStatus, deleteSession, loadOpenRequests, sessionChangesSupported, sendFamilyNote,
  type RequestAction, type Conflict } from '../../lib/sessions';
import { getWorkspace } from '../../lib/workspace';
import { createRecordSaver, type RecordSaver, addHomework, type RecordFields, type RecordPatch } from '../../lib/sessionRecord';
import { createTurn } from '../../lib/serial';
import RequestCard from './RequestCard';
import PrepView from './PrepView';
import { useTopics, TopicInline, TopicPill } from '../client/Topics';
import { usePin } from '../../lib/pins';
import { pinnedTopic } from '../../lib/topics';
import { loadHomework, sendHomework, type Homework } from '../../lib/homework';
import PublishSheet from '../plan/PublishSheet';
import { useClientConfig, CARE_PLAN_FLAG, PARENT_TRAINING_FLAG } from '../../lib/clientConfig';
import type { Tab } from '../client/ClientScreen';
import type { Task } from '../../lib/metrics';
import { SheetHeader, StatusChip, Chips, FieldLabel, Private, s } from './parts';
import { errorText } from '../../lib/errors';
import { Modal } from '../../components/KeyboardSpace';

// Seans ayrıntısı (ortak akislar.md 20, 2–4): Hazırlık = son yapılan seanstan bu yana evde olanlar + kendiliğinden gündem (C);
// Kayıt = durum (yalnız Yapıldı / Yapılmadı, kullanıcı kararı 23 Kasım 2026), katılanlar, gözlem / çalışılan / sonraki adım (yalnız klinik),
// aileye ev ödevi (Takip Planı'nın "Aileye gönder"i). Danışansız blokta yalnız durum ve düzeltme.
// 30 Kasım 2026 (Moyo Mercek: 2.b.ii–iv, 10): "Kayıt" sekmesinin adı "Seans notları"; sayfanın üstünde tek "yalnız sen görürsün"
// bandı (alan alan tekrar yok); yazılanlar kendiliğinden kaydedilir ("Kaydet" düğmesi ve kapatırken soru yok; yalnız kayıt
// başarısız olursa sorulur); gündem maddesi düzenlenir ve silinir, "Ekle"den sonra klavye kapanır.
const VIEWS = ['prep', 'record'] as const;

export default function SessionDetailSheet(p: {
  session: Session | null; client: Client | null; me: ClinicianMe; team: Member[]; rooms: Room[];
  onClose: () => void; onChanged: () => void; onEdit: (s: Session) => void;
  onOpenClient: (c: Client, tab: Tab) => void;
}) {
  // aşağı çekerek / geri tuşuyla kapatma da bekleyen değişikliği kaydeder
  const closer = useRef<(() => void) | null>(null);
  return (
    <Modal visible={!!p.session} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => (closer.current ? closer.current() : p.onClose())}>
      {p.session && <Body key={p.session.id} {...p} session={p.session} closer={closer} />}
    </Modal>
  );
}

// Pencere dışarıdan kapandıysa sorulacak yer kalmaz: kısa aralarla üç kez denenir
async function saveLate(saver: RecordSaver): Promise<boolean> {
  for (const wait of [0, 3000, 10000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    if (await saver.flush()) return true;
  }
  return false;
}

type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

const ATTENDEES = ['Çocuk', 'Anne', 'Baba', 'Bakım veren', 'Kardeş'];

function Body({ session, client, me, team, rooms, onClose, onChanged, onEdit, onOpenClient, closer }:
  Parameters<typeof SessionDetailSheet>[0] & { session: Session; closer: React.MutableRefObject<(() => void) | null> }) {
  const [view, setView] = useState<'prep' | 'record'>(session.status === 'planned' && Date.parse(session.starts_at) > Date.now() ? 'prep' : 'record');
  // Hazırlık: Rapor 2 (PrepView); altında seans gündemi yerinde açılır (Moyo Mercek: 6, seçenek B)
  const [fold, setFold] = useState<'agenda' | null>(null);
  const [menu, openMenu] = useActionMenu();
  const [data, setData] = useState<ClientData | null>(null);
  const [linkSessions, setLinkSessions] = useState<Session[]>([]);
  const [record, setRecord] = useState<SessionRecord | null>(null);
  const [recState, setRecState] = useState<'loading' | 'ok' | 'error'>('loading');   // okunana kadar not alanları kapalı
  const seed = useRef<RecordPatch>({});   // kayıt yokken ekranda duran hazır gündem
  const [hw, setHw] = useState<Homework | null>(null);
  const [hwErr, setHwErr] = useState(false);   // plan ya da öneriler okunamadı: gönderim kapalı
  const [loadErr, setLoadErr] = useState('');
  const [status, setStatus] = useState(session.status);
  const [attendees, setAttendees] = useState<string[]>([]);
  const [observation, setObservation] = useState('');
  const [worked, setWorked] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [agenda, setAgenda] = useState<AgendaItem[]>([]);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const config = useClientConfig();
  const planOn = config.flag(CARE_PLAN_FLAG);   // Takip Planı kapalıyken ev çalışması Ebeveyn Eğitimi'nde
  const trainingOn = config.flag(PARENT_TRAINING_FLAG);   // kapalıyken "Ebeveyn Eğitimi'ni aç" yok
  const [own, setOwn] = useState('');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [pub, setPub] = useState(false);
  const now = new Date();
  const today = trDay(now.toISOString());
  // Konular (6. tur T2, kullanıcı kararı 7 Aralık 2026): danışanda iğnelenen konu seans penceresinde de hap olarak durur; hap ya da
  // Bak satırı konunun 12 haftalık bölümünü bu pencerenin içinde tam alanda açar (ikinci pencere açılmaz, yazılan not kaybolmaz)
  const topics = useTopics(client && data?.child ? { linkId: client.link_id, childId: client.child_id, child: data.child.name ?? client.child_name, today, abc: data.abc } : null, data);
  const [pin, setPin] = usePin(client?.link_id);
  const [topicOpen, setTopicOpen] = useState<string | null>(null);
  const pinned = pinnedTopic(topics?.all ?? [], pin);
  const room = rooms.find((r) => r.id === session.room_id);
  const who = team.find((m) => m.id === session.clinician_id);
  const clientName = client?.child_name ?? session.title ?? 'Danışansız blok';

  // Ailenin bekleyen saat önerisi (2.a) ve aileye not (11): sunucu önerisi uygulanmadıysa ikisi de görünmez
  const [request, setRequest] = useState<SessionRequest | null>(null);
  const [changesOn, setChangesOn] = useState(false);
  const [familyNote, setFamilyNote] = useState('');
  const [familyNoteSent, setFamilyNoteSent] = useState<{ text: string; at: string | null } | null>(null);
  const [noteBusy, setNoteBusy] = useState(false);
  const loadRequest = useCallback(() => {
    sessionChangesSupported().then(setChangesOn).catch(() => {});
    if (session.status !== 'planned') return;
    loadOpenRequests([session.id]).then((l) => setRequest(l[0] ?? null)).catch(() => setRequest(null));
  }, [session.id, session.status]);
  useEffect(() => { loadRequest(); }, [loadRequest]);
  const afterAnswer = (action: RequestAction, conflicts: Conflict[]) => {
    onChangedRef.current();
    if (action === 'keep') {
      setRequest(null);
      Alert.alert('Eski saat kaldı', 'Aileye bildirildi.');
      return;
    }
    const msg = action === 'cancel' ? 'Seans iptal edildi; aileye bildirildi.'
      : `Seans taşındı; aileye bildirildi.${conflicts.length ? ' Bu saatte başka bir seansla çakışma var, takvimde kontrol et.' : ''}`;
    Alert.alert(action === 'cancel' ? 'İptal edildi' : 'Saat güncellendi', msg);
    leave(onClose);
  };
  const sendNote = async () => {
    setNoteBusy(true);
    try {
      const r = await sendFamilyNote(session.id, familyNote);
      track('session.family_note', { notified: r.notified });
      savedAny.current = true; setSaved(true);
      setFamilyNoteSent(r.saved ? { text: familyNote.trim(), at: new Date().toISOString() } : null);
      Alert.alert(r.saved ? 'Aileye gönderildi' : 'Not kaldırıldı', r.saved ? (r.notified ? 'Ebeveyn Moyo\'da bildirim alır.' : 'Not güncellendi. Yeni bildirim gitmedi (aynı seans için 10 dakikada bir bildirim gider).') : 'Aile artık bu notu görmez.');
    } catch (e) {
      Alert.alert('Gönderilemedi', errorText(e));
    } finally {
      setNoteBusy(false);
    }
  };

  // Seanslar, seans kaydı ve danışan verisi birlikte istenir; ev ödevi de danışanın adımlarını beklemeden başlar, rapor kaynağı
  // (konular, Hazırlık) da aynı anda ("Moyo Mercek: G2"; önce üç tur sırayla gidiyordu)
  // Kurallar lib/sessionRecord.ts'te: kayıt okunmadan yazılmaz, yalnız değişen alan yazılır, hata yalnız kaydı yineler.
  const savedAny = useRef(false);
  const tracked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const [saved, setSaved] = useState(false);   // bu açılışta kayıt yazıldı (kaydı olan seans silinmez)
  const latest = useRef({ note: false, agenda: 0, homework: 0 });
  latest.current = { note: !!(observation || worked || nextStep), agenda: agenda.length, homework: homework.length };
  const [saver] = useState(() => { const ws = getWorkspace(); return createRecordSaver(async (patch) => {   // kayıt, pencerenin açıldığı alana gider
    await saveRecordFields(session.id, patch, seed.current, ws);
    seed.current = {};
    savedAny.current = true;
    if (!tracked.current) { tracked.current = true; track('session.record', latest.current); }
    if (alive.current) setSaved(true);
  }, (x) => { if (alive.current) setSaveState(x); }); });
  const [hwTurn] = useState(createTurn);
  const loadHw = useCallback((c: Client, tasks: Task[] | Promise<Task[]>) => {
    const mine = hwTurn();   // geç dönen eski okuma, gönderilmiş listeyi geri getirmesin
    setHwErr(false);
    setHw(null);   // okuma bitene kadar eski özetten gönderilmesin
    setPub(false);
    return loadHomework(c, tasks, today).then((h) => { if (!mine()) return 0; setHw(h); return h.items?.length ?? 0; }).catch(() => { if (mine()) { setHw(null); setHwErr(true); } return 0; });
  }, [today, hwTurn]);
  const load = useCallback(async () => {
    try {
      const from = client ? addDays(trDay(session.starts_at), -70) : '';
      const dataP = client ? loadClientData(client.child_id, from) : null;
      if (client && dataP) {
        prefetchTrendSource(client.link_id, client.child_id, today);
        loadHw(client, dataP.then((d) => d.tasks));
      }
      const [ls, d] = await Promise.all([client ? loadLinkSessions(client.link_id) : Promise.resolve([] as Session[]), dataP]);
      setLinkSessions(ls);
      if (d) setData(d);
    } catch (e) {
      setLoadErr(errorText(e));
    }
  }, [client, session.id, session.starts_at, today, loadHw]);
  // Seans kaydı ayrı okunur ve bir kez yerleşir: danışan verisi yenilenince yazılmakta olan notun üstüne gelmez
  const loadRecord = useCallback(async () => {
    setRecState('loading');
    try {
      const r = (await loadRecords([session.id]))[session.id] ?? null;
      setRecord(r);
      if (r?.note_to_family) { setFamilyNote(r.note_to_family); setFamilyNoteSent({ text: r.note_to_family, at: r.note_to_family_at ?? null }); }
      if (r) {
        setAttendees(r.attendees); setObservation(r.observation ?? ''); setWorked(r.worked ?? ''); setNextStep(r.next_step ?? '');
        setAgenda(r.agenda ?? []); setHomework(r.homework ?? []);
      }
      saver.ready();
      setRecState('ok');
    } catch { setRecState('error'); }
  }, [session.id, saver]);
  useEffect(() => { loadRecord(); }, [loadRecord]);
  useEffect(() => { load(); }, [load]);

  const prep: Prep | null = useMemo(() => {
    if (!client || !data) return null;
    const declines = observations(data.tasks, data.completions, addDays(today, -21), addDays(today, -1)).declineReasons;
    const top = (Object.entries(declines) as [keyof typeof DECLINE_LABELS, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0];
    return prepSummary(session, linkSessions, data, { pending: hw?.pending ?? [], reviewDue: planOn ? hw?.reviewDue ?? [] : [], declineTop: top ? DECLINE_LABELS[top[0]] : null }, now);
  }, [client, data, linkSessions, hw, session, planOn]); // eslint-disable-line react-hooks/exhaustive-deps
  // kayıtta gündem yoksa özetin gündemiyle başlar
  useEffect(() => { if (prep && recState === 'ok' && !record && !saved && !agenda.length) { setAgenda(prep.agenda); seed.current = { agenda: prep.agenda }; } }, [prep, recState]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = async (next: 'done' | 'no_show') => {
    if (!canMarkDone(session.starts_at, new Date())) {
      Alert.alert('Seans henüz başlamadı', '"Yapıldı" ya da "Yapılmadı" seans saatinden sonra işaretlenir.');
      return;
    }
    try {
      const v = await setSessionStatus(session.id, next);
      setStatus(v);
      track('session.status', { status: v });
      onChanged();
    } catch (e) { Alert.alert('Değiştirilemedi', errorText(e)); }
  };

  // Kendiliğinden kayıt: her değişiklikten ~1 sn sonra; kapatırken bekleyen değişiklik hemen yazılır. Hazırlık'tan gelen
  // hazır gündem dokunulmadıkça yazılmaz (yalnız bakmak kayıt oluşturmaz; kaydı olan seans silinemiyor). `saver` yukarıda.
  const flush = useCallback((): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    return saver.flush();
  }, [saver]);
  const onChangedRef = useRef(onChanged); onChangedRef.current = onChanged;
  useEffect(() => () => {
    alive.current = false;
    if (timer.current) clearTimeout(timer.current);
    // pencere başka yoldan kapandıysa (hesap değişti, bildirim başka ekran açtı): bekleyen değişiklik yine yazılır
    if (saver.dirty()) saveLate(saver).then((ok) => { if (ok) onChangedRef.current(); else Alert.alert('Seans notu kaydedilemedi', 'Son yazdıkların bağlantı olmadığı için kaydedilemedi. Seansı açıp kontrol et.'); });
  }, [saver]);
  // Pencereden çıkan her yol (kapat, düzelt, danışanı aç, rapor) önce bekleyeni yazar; yazılamazsa sorar
  const leave = useCallback(async (go: () => void) => {
    Keyboard.dismiss();
    const ok = await flush();
    const out = () => { if (savedAny.current) onChangedRef.current(); go(); };
    if (ok) return out();
    Alert.alert('Son değişiklik kaydedilemedi', 'Bağlantını kontrol edip yeniden dene.', [
      { text: 'Yeniden dene', onPress: () => { leave(go); } },
      { text: 'Kaydetmeden kapat', style: 'destructive', onPress: () => { saver.discard(); out(); } },
    ]);
  }, [flush, saver]);
  const close = useCallback(() => leave(onClose), [leave, onClose]);
  const openClient = (tab: Tab) => { if (client) leave(() => onOpenClient(client, tab)); };
  useEffect(() => { closer.current = close; return () => { closer.current = null; }; }, [close, closer]);
  const remove = () => {
    const run = async (scope: 'one' | 'following') => {
      try { await deleteSession(session.id, scope); saver.discard(); track('session.delete', { scope }); onChanged(); onClose(); }
      catch (e) { Alert.alert('Silinemedi', errorText(e)); }
    };
    Alert.alert('Seansı sil', session.visible_to_family && Date.parse(session.starts_at) > Date.now() ? 'Aileye "randevu iptal edildi" bildirimi gider.' : 'Seans takvimden kalkar.',
      session.series_id ? [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Yalnız bu', style: 'destructive', onPress: () => run('one') }, { text: 'Bu ve sonrakiler', style: 'destructive', onPress: () => run('following') }]
        : [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => run('one') }]);
  };
  const touch = <K extends keyof RecordFields, V extends RecordFields[K]>(key: K, set: (v: V) => void) => (v: V) => {
    if (!saver.change({ [key]: v })) return;   // kayıt okunmadı: alan zaten kapalı
    set(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; flush(); }, 900);
  };
  const recordOk = recState === 'ok';
  const recordGate = recState === 'loading'
    ? <ActivityIndicator color={colors.ink} style={{ marginVertical: 20 }} />
    : (
      <View style={[s.card, { gap: 10 }]} accessibilityLiveRegion="polite">
        <Text style={s.body}>Seans notları okunamadı. Var olan not silinmesin diye alanlar kapalı.</Text>
        <SmallButton label="Yeniden dene" onPress={loadRecord} />
      </View>
    );
  const soloNote = team.length > 1 ? 'Yalnız sen ve yetkili ekibin görür; aile görmez.' : 'Yalnız sen görürsün; aile görmez.';

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.column}>
        <SheetHeader title={clientName} sub={`${sessionWhen(session)} · ${KIND_LABEL[session.kind]} · ${session.mode === 'in_person' ? (room ? `${room.name}${room.location ? ` · ${room.location}` : ''}` : MODE_LABEL.in_person) : MODE_LABEL[session.mode]}${who && who.id !== me.id ? ` · ${who.name}` : ''}${feeText(session.fee) ? ` · ${feeText(session.fee)}` : ''}`}
          onClose={close}
          right={<View style={[s.row, { alignSelf: 'center', gap: 4 }]}>
            {(status === 'planned' || !!client || canDelete(status, !!record || saved)) && (
              <IconButton name="ellipsis-horizontal" label="Seans işlemleri" onPress={(e) => openMenu({ title: 'Seans', items: [
                ...(status === 'planned' ? [{ label: 'Düzelt', icon: 'create-outline' as const, onPress: () => leave(() => onEdit(session)) }] : []),
                ...(client ? [{ label: 'Danışanı aç', icon: 'person-outline' as const, onPress: () => openClient('summary') }] : []),
                ...(canDelete(status, !!record || saved) ? [{ label: 'Sil', icon: 'trash-outline' as const, destructive: true, onPress: remove }] : []),
              ] }, e)} />
            )}
          </View>} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: pinned ? 84 : 48, gap: 16 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={[s.row, { flexWrap: 'wrap' }]}>
            {/* durum çipi başlıktan buraya (denetim 30112026: başlıkta alt satırı sıkıştırıyordu) */}
            <StatusChip status={status} by={session.cancelled_by} />
            {/* "Ailede görünür" ve "Tekrarlayan" kalktı (kullanıcı geri bildirimi 7 Aralık 2026): ekranın tamamı aileye gidiyor sanılıyordu;
                aileye giden tek yazı "Aileye not". Seyrek olan karşıtı kalır. */}
            {!session.visible_to_family && client ? <Tag icon="eye-off-outline" text="Aileye gösterilmiyor" /> : null}
            {session.booked_by === 'family' && <Tag icon="phone-portrait-outline" text="Aile aldı" />}
            {session.family_response && !request && status === 'planned' && <Tag icon={session.family_response === 'ok' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
              text={RESPONSE_LABEL[session.family_response]} warn={session.family_response === 'unavailable'} />}
          </View>
          {!!session.family_note && <View style={[s.card, { backgroundColor: colors.amberBg }]}><Text style={s.small}>Ailenin notu</Text><Text style={s.body}>{session.family_note}</Text></View>}
          {!!session.cancel_reason && isClosed(status) && <Text style={s.small}>{session.cancelled_by === 'family' ? 'Ailenin notu' : 'Neden'}: {session.cancel_reason}</Text>}
          {!!request && status === 'planned' && <RequestCard session={session} request={request} onDone={afterAnswer} />}

          {client && <PillTabs scroll bleed={0} options={[{ id: 'prep', label: 'Hazırlık' }, { id: 'record', label: 'Seans notları' }]} value={view} onChange={setView} label="Seans" />}
          {!!loadErr && <Text style={[s.small, { color: colors.danger }]}>{loadErr}</Text>}

          {/* Hazırlık ↔ Seans notları: parmakla sağa sola kaydırınca sekme değişir (yazı yazılırken değişmez) */}
          <SwipeTabs ids={VIEWS} value={view} onChange={setView} enabled={!!client} name="session" style={{ gap: 16, minHeight: 260 }}>

          {client && view === 'prep' && (
            !prep ? <ActivityIndicator color={colors.ink} style={{ marginTop: 20 }} /> : (
              <>
                {/* Rapor 2 · Seans öncesi hazırlık (ortak rapor.md §4; karar 6: Hazırlık'ın yerine) */}
                <PrepView linkId={client.link_id} childId={client.child_id} child={data?.child?.name ?? client.child_name} session={session}
                  sessions={linkSessions} abc={data?.abc ?? []} today={today} onOpenReport={() => openClient('report')}
                  agenda={agenda.map((a) => a.text)} onAddAgenda={recordOk ? (text) => touch('agenda', setAgenda)([...agenda, { text, done: false }]) : undefined}
                  onTopic={topics ? setTopicOpen : undefined} />
                {!recordOk ? recordGate : <Fold open={fold === 'agenda'} onToggle={() => setFold(fold === 'agenda' ? null : 'agenda')} title="Seans gündemi"
                  value={String(agenda.length)} sub={agenda.length ? `${agenda.filter((a) => a.done).length} konuşuldu` : 'madde yok'}>
                  <AgendaBox bare agenda={agenda} setAgenda={touch('agenda', setAgenda)} own={own} setOwn={setOwn} />
                </Fold>}
              </>
            )
          )}

          {(view === 'record' || !client) && (
            <>
              <FieldLabel>Durum</FieldLabel>
              <Chips<'done' | 'no_show' | ''> options={[{ id: 'done', label: STATUS_META.done.label }, { id: 'no_show', label: STATUS_META.no_show.label }]}
                value={outcomeOf(status) ?? ''} onChange={(v) => { if (v && v !== outcomeOf(status)) change(v); }} />
              {!outcomeOf(status) && !canMarkDone(session.starts_at, now) && <Text style={s.small}>Seans saatinden sonra işaretlenir.</Text>}
              {client && !recordOk && recordGate}
              {client && recordOk && (
                <>
                  {/* tek "yalnız sen" alanı: bant bir kez yazar, içindeki her şey aileye kapalı */}
                  <View style={{ backgroundColor: colors.privateBg, borderColor: colors.privateEdge, borderWidth: 1, borderRadius: 14, overflow: 'hidden', marginTop: 6 }}>
                    <View style={[s.row, { gap: 6, backgroundColor: colors.privateBg, borderBottomWidth: 1, borderBottomColor: colors.privateEdge, paddingHorizontal: 12, paddingVertical: 8 }]} accessibilityRole="text">
                      <Ionicons name="eye-off-outline" size={14} color={colors.privateFg} />
                      <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: colors.privateFg }}>{`Seans notları · ${soloNote}`}</Text>
                      <SaveLine compact state={saveState} onRetry={() => { flush(); }} />
                    </View>
                    <View style={{ padding: 12, gap: 4 }}>
                      <Text style={s.label}>Katılanlar</Text>
                      <View style={{ marginTop: 4 }}>
                        <Chips multi options={ATTENDEES.map((a) => ({ id: a, label: a === 'Çocuk' ? client.child_name : a }))} value={attendees}
                          onChange={(a) => touch('attendees', setAttendees)(attendees.includes(a) ? attendees.filter((x) => x !== a) : [...attendees, a])} />
                      </View>
                      <Note label="Gözlem" value={observation} onChange={touch<'observation', string>('observation', setObservation)} placeholder="Seansta ne gözlendi?" />
                      <Note label="Çalışılan" value={worked} onChange={touch<'worked', string>('worked', setWorked)} placeholder="Neler çalışıldı?" />
                      <Note label="Sonraki adım" value={nextStep} onChange={touch<'next_step', string>('next_step', setNextStep)} placeholder="Bir sonraki seansta ya da evde" />
                      <View style={{ marginTop: 10 }}><AgendaBox bare agenda={agenda} setAgenda={touch('agenda', setAgenda)} own={own} setOwn={setOwn} /></View>
                    </View>
                  </View>
                  {saveState === 'idle' && <Text style={[s.small, { textAlign: 'center' }]}>Yazdıkların kendiliğinden kaydedilir.</Text>}

                  {/* Aileye not (Moyo Mercek 11): bej alanın dışında, ayrı ve beyaz; yalnız bu alan aileye gider, gönderince */}
                  {changesOn && (
                    <View style={s.card}>
                      <View style={s.row}>
                        <Ionicons name="paper-plane-outline" size={16} color={colors.ink} />
                        <Text style={[s.label, { flex: 1 }]}>Aileye not</Text>
                        {!!familyNoteSent && <Text style={s.small}>{familyNoteSent.at ? `Gönderildi · ${new Date(familyNoteSent.at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}` : 'Gönderildi'}</Text>}
                      </View>
                      {session.visible_to_family ? (
                        <>
                          <Text style={s.small}>Seanstan sonra aileye kısa bir not bırak; ebeveyn Moyo › Uzmanım › Randevular'da okur.</Text>
                          <TextInput value={familyNote} onChangeText={setFamilyNote} multiline maxLength={1000} placeholder="Ör. Bu hafta akşam rutininde zamanlayıcıyı deneyelim."
                            placeholderTextColor={colors.muted} accessibilityLabel="Aileye not"
                            style={[s.input, { minHeight: 84, textAlignVertical: 'top' }]} />
                          <View style={[s.row, { justifyContent: 'flex-end' }]}>
                            {familyNote.length > 800 && <Text style={[s.small, { flex: 1 }]}>{`${familyNote.length} / 1000`}</Text>}
                            {(familyNoteSent ? familyNote.trim() !== familyNoteSent.text : !!familyNote.trim()) && (
                              <SmallButton label={familyNoteSent && !familyNote.trim() ? 'Notu kaldır' : 'Aileye gönder'} busy={noteBusy} onPress={sendNote} />
                            )}
                          </View>
                        </>
                      ) : <Text style={s.small}>Bu seans aileye gösterilmiyor. Not göndermek için seansı düzeltip "Aile uygulamasında göster"i aç.</Text>}
                    </View>
                  )}

                  {!planOn && (trainingOn || homework.length > 0) && (
                    <View style={s.card}>
                      <Text style={s.label}>Ebeveynin ev çalışması</Text>
                      {homework.map((h) => (
                        <View key={`${h.kind}:${h.id}`} style={s.row}><Ionicons name="paper-plane-outline" size={14} color={colors.ok} /><Text style={s.body}>{h.title}</Text></View>
                      ))}
                      {trainingOn && (
                        <>
                          <Text style={s.small}>Uygulama görevleri ve yapılacaklar Ebeveyn Eğitimi'nde eklenir; eğitim "Etkin" olunca ebeveyn görür.</Text>
                          <Pressable onPress={() => openClient('training')}><Text style={s.link}>Ebeveyn Eğitimi'ni aç</Text></Pressable>
                        </>
                      )}
                    </View>
                  )}
                  {planOn && <View style={s.card}>
                    <Text style={s.label}>Aileye bu haftanın ev ödevi</Text>
                    {homework.length > 0 && homework.map((h) => (
                      <View key={`${h.kind}:${h.id}`} style={s.row}><Ionicons name="paper-plane-outline" size={14} color={colors.ok} /><Text style={s.body}>{h.title}</Text></View>
                    ))}
                    {hwErr ? (
                      <View style={{ gap: 8 }}>
                        <Text style={s.small}>Takip Planı okunamadı. Gönderilecekler görülmeden aileye gönderilemez.</Text>
                        <SmallButton label="Yeniden dene" onPress={() => { setHw(null); loadHw(client, data ? data.tasks : loadClientData(client.child_id, today).then((d) => d.tasks)); }} />
                      </View>
                    ) : hw === null ? <Text style={s.small}>Takip Planı okunuyor…</Text>
                      : hw.items === null ? <Text style={s.small}>Buradan göndermek için veritabanı güncellemesi bekleniyor; Takip Planı'ndan gönderebilirsin.</Text>
                      : hw.items.length > 0 ? (
                        <>
                          <Text style={s.small}>Takip Planı'nda aileye gönderilmemiş {hw.items.length} madde var. Seçtiklerin tek bildirimle Moyo › Uzmanım'a gider.</Text>
                          <SmallButton label={`Aileye gönder (${hw.items.length})`} onPress={() => { loadHw(client, data?.tasks ?? []).then((n) => { if (n) setPub(true); }); }} />
                        </>
                      ) : (
                        <Text style={s.small}>{homework.length ? 'Gönderildi.' : 'Gönderilmemiş madde yok. Takip Planı\'nda rutin, adım ya da program ekleyince burada seçebilirsin.'}</Text>
                      )}
                    <Pressable onPress={() => openClient('goals')}><Text style={s.link}>Takip Planı'nı aç</Text></Pressable>
                  </View>}
                </>
              )}
            </>
          )}
          </SwipeTabs>

        </ScrollView>
        {!!pinned && !topicOpen && (
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: 12, alignItems: 'center' }}>
            <TopicPill topic={pinned} onPress={() => { Keyboard.dismiss(); setTopicOpen(pinned.id); }} />
          </View>
        )}
        {menu}
        {!!topics && !!topicOpen && (
          <TopicInline d={topics} id={topicOpen} onChange={setTopicOpen} onClose={() => setTopicOpen(null)} pin={pin} onPin={setPin} />
        )}
      </View>
      {client && recordOk && !hwErr && hw?.items && (
        <PublishSheet items={pub ? hw.items : null} groups={hw.groups} onClose={() => setPub(false)}
          onSend={async (hold) => {
            try { await sendHomework(client.link_id, hold, false, hw.seen); } catch (e) {
              setPub(false);
              setHw(null);
              loadHw(client, data?.tasks ?? []);
              Alert.alert('Gönderilemedi', errorText(e));
              return;
            }
            hwTurn();   // yoldaki okuma artık eski
            const sent = (hw.items ?? []).filter((i) => !i.hold.every((id) => hold.includes(id)))
              .map((i): HomeworkItem => ({ kind: i.kind === 'module' ? 'module' : i.kind === 'goal' ? 'goal' : 'suggestion', id: i.key, title: i.title }));
            setHw(null);   // eski liste yeniden gönderilemesin; tazesi aşağıda okunur
            // Aileye gitti: bundan sonraki hata yalnız seans kaydınındır; "Yeniden dene" kaydı yeniler, aileye ikinci kez gitmez
            const next = addHomework(homework, sent);
            setHomework(next);
            saver.change({ homework: next });
            setPub(false);
            track('session.homework', { n: sent.length, held: hold.length });
            const noted = await flush();
            loadHw(client, data?.tasks ?? []);
            if (noted) Alert.alert('Aileye gönderildi', 'Ebeveyn tek bildirim alır; seans notlarına da yazıldı.');
            else Alert.alert('Aileye gönderildi, seans notuna yazılamadı', 'Ebeveyn bildirimi aldı; yeniden gönderme. Yalnız seans kaydı eksik.', [
              { text: 'Sonra', style: 'cancel' }, { text: 'Kaydı yeniden dene', onPress: () => { flush(); } },
            ]);
          }} />
      )}
    </SafeAreaView>
  );
}

function Tag({ icon, text, warn }: { icon: keyof typeof Ionicons.glyphMap; text: string; warn?: boolean }) {
  return (
    <View style={[s.row, { gap: 4, backgroundColor: warn ? colors.amberBg : colors.inset, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 }]}>
      <Ionicons name={icon} size={13} color={warn ? colors.amber : colors.muted} />
      <Text style={{ fontSize: 12, fontWeight: '600', color: warn ? colors.amber : colors.muted }}>{text}</Text>
    </View>
  );
}
// Yerinde açılan kart: başlıkta ad + büyük değer + kısa alt satır; dokununca içerik kartın içinde açılır
function Fold({ open, onToggle, title, value, sub, children }: { open: boolean; onToggle: () => void; title: string; value: string; sub?: string; children: React.ReactNode }) {
  return (
    <View style={[s.card, { padding: 0, overflow: 'hidden' }]}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${title}: ${value}${sub ? `, ${sub}` : ''}`}
        style={({ pressed }) => [s.row, { paddingHorizontal: 16, paddingVertical: 14, gap: 10 }, pressed && { opacity: 0.8 }]}>
        <Text style={[s.label, { flex: 1 }]}>{title}</Text>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.ink }}>{value}</Text>
          {!!sub && <Text style={s.small}>{sub}</Text>}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open && <View style={{ paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4, gap: 12, borderTopWidth: 1, borderTopColor: colors.line }}>{children}</View>}
    </View>
  );
}

function Tile({ num, text }: { num: string; text: string }) {
  return <View style={s.tile}><Text style={s.tileNum}>{num}</Text><Text style={s.small}>{text}</Text></View>;
}
function Note({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={{ marginTop: 6 }}>
      <Text style={[s.small, { fontWeight: '700', marginBottom: 4 }]}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} multiline maxLength={4000} placeholder={placeholder} placeholderTextColor={colors.muted}
        style={[s.input, { minHeight: 84, textAlignVertical: 'top', backgroundColor: colors.card, borderColor: colors.privateEdge }]} />
    </View>
  );
}
// Kendiliğinden kayıt satırı: ne olduğunu tek satırda söyler; hata olursa yeniden dene
// compact: bej bandın sağ ucunda (yazarken de görünür); boştayken hiçbir şey yazmaz
function SaveLine({ state, onRetry, compact }: { state: SaveState; onRetry: () => void; compact?: boolean }) {
  if (compact && state === 'idle') return null;
  const text = state === 'saving' || state === 'pending' ? 'Kaydediliyor…' : state === 'saved' ? 'Kaydedildi' : state === 'error' ? 'Kaydedilemedi.' : 'Yazdıkların kendiliğinden kaydedilir.';
  return (
    <View style={[s.row, { justifyContent: 'center', gap: compact ? 4 : 6, minHeight: compact ? undefined : 22, flexShrink: 0 }]} accessibilityLiveRegion="polite">
      {state === 'saved' && <PopIn><Ionicons name="checkmark-circle" size={14} color={colors.ok} /></PopIn>}
      {state === 'error' && <Ionicons name="alert-circle" size={14} color={colors.danger} />}
      <Text style={[s.small, state === 'error' && { color: colors.danger }]}>{text}</Text>
      {state === 'error' && <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button"><Text style={s.link}>Yeniden dene</Text></Pressable>}
    </View>
  );
}

// Seans gündemi: kutuya dokun = yapıldı; kalem = yazıyı düzelt (boş bırakılırsa madde silinir); çöp = sil. "Ekle"den sonra klavye kapanır.
// bare: "Seans notları"ndaki tek bej alanın içinde (kendi kartı ve "yalnız sen" etiketi yok).
function AgendaBox({ agenda, setAgenda, own, setOwn, bare }: { agenda: AgendaItem[]; setAgenda: (a: AgendaItem[]) => void; own: string; setOwn: (v: string) => void; bare?: boolean }) {
  const [edit, setEdit] = useState<{ i: number; text: string } | null>(null);
  const add = () => {
    if (own.trim()) { setAgenda([...agenda, { text: own.trim(), done: false }]); setOwn(''); }
    Keyboard.dismiss();
  };
  const commit = () => {
    if (!edit) return;
    const t = edit.text.trim();
    if (!t) setAgenda(agenda.filter((_, j) => j !== edit.i));
    else if (t !== agenda[edit.i]?.text) setAgenda(agenda.map((x, j) => (j === edit.i ? { ...x, text: t } : x)));
    setEdit(null);
  };
  return (
    <View style={bare ? { gap: 8 } : s.card}>
      <View style={s.row}><Text style={[s.label, { flex: 1 }]}>Seans gündemi</Text>{!bare && <Private />}</View>
      {agenda.length === 0 && <Text style={s.small}>Evden dikkat çeken bir şey yok. Kendi maddeni ekleyebilirsin.</Text>}
      {agenda.map((a, i) => (edit?.i === i ? (
        <View key={i} style={s.row}>
          <TextInput value={edit.text} onChangeText={(t) => setEdit({ i, text: t })} autoFocus maxLength={160} style={[s.input, { flex: 1 }]}
            accessibilityLabel="Gündem maddesini düzelt" onSubmitEditing={commit} onBlur={commit} returnKeyType="done" />
          <SmallButton label="Tamam" onPress={commit} />
        </View>
      ) : (
        <View key={i} style={[s.row, { alignItems: 'flex-start' }]}>
          <Pressable onPress={() => setAgenda(agenda.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} style={[s.row, { flex: 1, alignItems: 'flex-start' }]}
            accessibilityRole="checkbox" accessibilityState={{ checked: a.done }}>
            <Ionicons name={a.done ? 'checkbox' : 'square-outline'} size={20} color={colors.ink} />
            <View style={{ flex: 1 }}>
              <Text style={[s.body, a.done && { color: colors.muted, textDecorationLine: 'line-through' }]}>{a.text}</Text>
              {!!a.source && <Text style={s.small}>{a.source}</Text>}
            </View>
          </Pressable>
          <Pressable onPress={() => setEdit({ i, text: a.text })} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Düzelt: ${a.text}`} style={{ padding: 7 }}>
            <Ionicons name="create-outline" size={18} color={colors.muted} />
          </Pressable>
          <Pressable onPress={() => setAgenda(agenda.filter((_, j) => j !== i))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Sil: ${a.text}`} style={{ padding: 7 }}>
            <Ionicons name="trash-outline" size={18} color={colors.muted} />
          </Pressable>
        </View>
      )))}
      <View style={s.row}>
        <TextInput value={own} onChangeText={setOwn} placeholder="Madde ekle…" placeholderTextColor={colors.muted} style={[s.input, { flex: 1 }]} maxLength={160}
          onSubmitEditing={add} returnKeyType="done" />
        <SmallButton label="Ekle" onPress={add} />
      </View>
    </View>
  );
}
