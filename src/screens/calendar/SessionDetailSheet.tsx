import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Modal, Alert, TextInput, ActivityIndicator, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Segmented, SmallButton, IconButton } from '../../components/ui';
import { useActionMenu } from '../../components/ActionMenu';
import { loadClientData, type Client, type ClientData, type ClinicianMe, type Member } from '../../lib/clinic';
import { DECLINE_LABELS, observations, addDays } from '../../lib/metrics';
import { track } from '../../lib/track';
import {
  KIND_LABEL, MODE_LABEL, RESPONSE_LABEL, STATUS_META, prepSummary, prepTasks, sessionWhen, trDay, canMarkDone, isClosed, hasNote, outcomeOf, canDelete,
  type SessionRequest,
  type Session, type SessionRecord, type Room, type AgendaItem, type HomeworkItem, type Prep, feeText } from '../../lib/sessionCore';
import { loadLinkSessions, loadRecords, saveRecord, setSessionStatus, deleteSession, loadOpenRequests, sessionChangesSupported, sendFamilyNote,
  type RequestAction, type Conflict } from '../../lib/sessions';
import RequestCard from './RequestCard';
import { loadHomework, sendHomework, type Homework } from '../../lib/homework';
import PublishSheet from '../plan/PublishSheet';
import { useClientConfig, CARE_PLAN_FLAG, PARENT_TRAINING_FLAG } from '../../lib/clientConfig';
import type { Tab } from '../client/ClientScreen';
import { SheetHeader, StatusChip, Chips, FieldLabel, Private, s } from './parts';
import { errorText } from '../../lib/errors';

// Seans ayrıntısı (ortak akislar.md 20, 2–4): Hazırlık = son yapılan seanstan bu yana evde olanlar + kendiliğinden gündem (C);
// Kayıt = durum (yalnız Yapıldı / Yapılmadı, kullanıcı kararı 23 Kasım 2026), katılanlar, gözlem / çalışılan / sonraki adım (yalnız klinik),
// aileye ev ödevi (Takip Planı'nın "Aileye gönder"i). Danışansız blokta yalnız durum ve düzeltme.
// 30 Kasım 2026 (Moyo Mercek: 2.b.ii–iv, 10): "Kayıt" sekmesinin adı "Seans notları"; sayfanın üstünde tek "yalnız sen görürsün"
// bandı (alan alan tekrar yok); yazılanlar kendiliğinden kaydedilir ("Kaydet" düğmesi ve kapatırken soru yok; yalnız kayıt
// başarısız olursa sorulur); gündem maddesi düzenlenir ve silinir, "Ekle"den sonra klavye kapanır.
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

type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

const ATTENDEES = ['Çocuk', 'Anne', 'Baba', 'Bakım veren', 'Kardeş'];

function Body({ session, client, me, team, rooms, onClose, onChanged, onEdit, onOpenClient, closer }:
  Parameters<typeof SessionDetailSheet>[0] & { session: Session; closer: React.MutableRefObject<(() => void) | null> }) {
  const [view, setView] = useState<'prep' | 'record'>(session.status === 'planned' && Date.parse(session.starts_at) > Date.now() ? 'prep' : 'record');
  // Hazırlık kartları yerinde açılır, aynı anda biri (Moyo Mercek: 6, 30112026, seçenek B)
  const [fold, setFold] = useState<'routine' | 'abc' | 'agenda' | null>('routine');
  const [menu, openMenu] = useActionMenu();
  const [data, setData] = useState<ClientData | null>(null);
  const [linkSessions, setLinkSessions] = useState<Session[]>([]);
  const [record, setRecord] = useState<SessionRecord | null>(null);
  const [prevRecord, setPrevRecord] = useState<SessionRecord | null>(null);
  const [hw, setHw] = useState<Homework | null>(null);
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
    onClose();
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

  const load = useCallback(async () => {
    try {
      const [ls, rec] = await Promise.all([client ? loadLinkSessions(client.link_id) : Promise.resolve([] as Session[]), loadRecords([session.id])]);
      setLinkSessions(ls);
      const r = rec[session.id] ?? null;
      setRecord(r);
      if (r?.note_to_family) { setFamilyNote(r.note_to_family); setFamilyNoteSent({ text: r.note_to_family, at: r.note_to_family_at ?? null }); }
      if (r) {
        setAttendees(r.attendees); setObservation(r.observation ?? ''); setWorked(r.worked ?? ''); setNextStep(r.next_step ?? '');
        setAgenda(r.agenda ?? []); setHomework(r.homework ?? []);
      }
      if (client) {
        const prev = ls.filter((x) => x.id !== session.id && x.status === 'done' && x.starts_at < session.starts_at).sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
        if (prev) loadRecords([prev.id]).then((m) => setPrevRecord(m[prev.id] ?? null)).catch(() => {});
        const from = addDays(trDay(session.starts_at), -70);
        const d = await loadClientData(client.child_id, from);
        setData(d);
        loadHomework(client, d.tasks, today).then(setHw).catch(() => setHw(null));
      }
    } catch (e) {
      setLoadErr(errorText(e));
    }
  }, [client, session.id, session.starts_at, today]);
  useEffect(() => { load(); }, [load]);

  const prep: Prep | null = useMemo(() => {
    if (!client || !data) return null;
    const declines = observations(data.tasks, data.completions, addDays(today, -21), addDays(today, -1)).declineReasons;
    const top = (Object.entries(declines) as [keyof typeof DECLINE_LABELS, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0];
    return prepSummary(session, linkSessions, data, { pending: hw?.pending ?? [], reviewDue: planOn ? hw?.reviewDue ?? [] : [], declineTop: top ? DECLINE_LABELS[top[0]] : null }, now);
  }, [client, data, linkSessions, hw, session, planOn]); // eslint-disable-line react-hooks/exhaustive-deps
  // kayıtta gündem yoksa özetin gündemiyle başlar
  useEffect(() => { if (prep && !record && !agenda.length) setAgenda(prep.agenda); }, [prep]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = useMemo(() => (prep && data ? prepTasks(data, prep.since, prep.to) : []), [prep, data]);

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
  // hazır gündem dokunulmadıkça yazılmaz (yalnız bakmak kayıt oluşturmaz; kaydı olan seans silinemiyor).
  const latest = useRef({ attendees, observation, worked, nextStep, agenda, homework });
  latest.current = { attendees, observation, worked, nextStep, agenda, homework };
  const dirty = useRef(false);
  const savedAny = useRef(false);
  const tracked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flying = useRef<Promise<boolean> | null>(null);
  const alive = useRef(true);
  const write = useCallback((): Promise<boolean> => {
    const v = latest.current;
    dirty.current = false;
    const run = saveRecord(session.id, { attendees: v.attendees, observation: v.observation, worked: v.worked, next_step: v.nextStep, agenda: v.agenda, homework: v.homework })
      .then(() => {
        savedAny.current = true;
        if (!tracked.current) { tracked.current = true; track('session.record', { note: !!(v.observation || v.worked || v.nextStep), agenda: v.agenda.length, homework: v.homework.length }); }
        if (alive.current) { setSaved(true); setSaveState(dirty.current ? 'pending' : 'saved'); }
        return true;
      })
      .catch(() => { dirty.current = true; if (alive.current) setSaveState('error'); return false; })
      .finally(() => { if (flying.current === run) flying.current = null; });
    flying.current = run;
    return run;
  }, [session.id]);
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (flying.current) await flying.current;
    if (!dirty.current) return true;
    if (alive.current) setSaveState('saving');
    return write();
  }, [write]);
  const [saved, setSaved] = useState(false);   // bu açılışta kayıt yazıldı (kaydı olan seans silinmez)
  const onChangedRef = useRef(onChanged); onChangedRef.current = onChanged;
  useEffect(() => () => {
    alive.current = false;
    if (timer.current) clearTimeout(timer.current);
    // pencere başka yoldan kapandıysa (danışanı aç, düzelt): bekleyen değişiklik yine yazılır
    if (dirty.current) write().then((ok) => { if (ok) onChangedRef.current(); });
  }, [write]);
  const close = useCallback(async () => {
    Keyboard.dismiss();
    const ok = await flush();
    const leave = () => { if (savedAny.current) onChangedRef.current(); onClose(); };
    if (ok) return leave();
    Alert.alert('Son değişiklik kaydedilemedi', 'Bağlantını kontrol edip yeniden dene.', [
      { text: 'Yeniden dene', onPress: () => { close(); } },
      { text: 'Kaydetmeden kapat', style: 'destructive', onPress: () => { dirty.current = false; leave(); } },
    ]);
  }, [flush, onClose]);
  useEffect(() => { closer.current = close; return () => { closer.current = null; }; }, [close, closer]);
  const remove = () => {
    const run = async (scope: 'one' | 'following') => {
      try { await deleteSession(session.id, scope); track('session.delete', { scope }); onChanged(); onClose(); }
      catch (e) { Alert.alert('Silinemedi', errorText(e)); }
    };
    Alert.alert('Seansı sil', session.visible_to_family && Date.parse(session.starts_at) > Date.now() ? 'Aileye "randevu iptal edildi" bildirimi gider.' : 'Seans takvimden kalkar.',
      session.series_id ? [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Yalnız bu', style: 'destructive', onPress: () => run('one') }, { text: 'Bu ve sonrakiler', style: 'destructive', onPress: () => run('following') }]
        : [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => run('one') }]);
  };
  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    dirty.current = true;
    setSaveState('pending');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; flush(); }, 900);
  };
  const soloNote = team.length > 1 ? 'Yalnız sen ve yetkili ekibin görür; aile görmez.' : 'Yalnız sen görürsün; aile görmez.';

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.column}>
        <SheetHeader title={clientName} sub={`${sessionWhen(session)} · ${KIND_LABEL[session.kind]} · ${session.mode === 'in_person' ? (room ? `${room.name}${room.location ? ` · ${room.location}` : ''}` : MODE_LABEL.in_person) : MODE_LABEL[session.mode]}${who && who.id !== me.id ? ` · ${who.name}` : ''}${feeText(session.fee) ? ` · ${feeText(session.fee)}` : ''}`}
          onClose={close}
          right={<View style={[s.row, { alignSelf: 'center', gap: 4 }]}>
            {(status === 'planned' || !!client || canDelete(status, !!record || saved)) && (
              <IconButton name="ellipsis-horizontal" label="Seans işlemleri" onPress={(e) => openMenu({ title: 'Seans', items: [
                ...(status === 'planned' ? [{ label: 'Düzelt', icon: 'create-outline' as const, onPress: () => onEdit(session) }] : []),
                ...(client ? [{ label: 'Danışanı aç', icon: 'person-outline' as const, onPress: () => onOpenClient(client, 'summary') }] : []),
                ...(canDelete(status, !!record || saved) ? [{ label: 'Sil', icon: 'trash-outline' as const, destructive: true, onPress: remove }] : []),
              ] }, e)} />
            )}
          </View>} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 16 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={[s.row, { flexWrap: 'wrap' }]}>
            {/* durum çipi başlıktan buraya (denetim 30112026: başlıkta alt satırı sıkıştırıyordu) */}
            <StatusChip status={status} by={session.cancelled_by} />
            {session.visible_to_family ? <Tag icon="eye-outline" text="Ailede görünür" /> : client ? <Tag icon="eye-off-outline" text="Aileye gösterilmiyor" /> : null}
            {session.series_id && <Tag icon="repeat-outline" text="Tekrarlayan" />}
            {session.booked_by === 'family' && <Tag icon="phone-portrait-outline" text="Aile aldı" />}
            {session.family_response && !request && status === 'planned' && <Tag icon={session.family_response === 'ok' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
              text={RESPONSE_LABEL[session.family_response]} warn={session.family_response === 'unavailable'} />}
          </View>
          {!!session.family_note && <View style={[s.card, { backgroundColor: '#FFF3D6', borderColor: '#F1DFAE' }]}><Text style={s.small}>Ailenin notu</Text><Text style={s.body}>{session.family_note}</Text></View>}
          {!!session.cancel_reason && isClosed(status) && <Text style={s.small}>{session.cancelled_by === 'family' ? 'Ailenin notu' : 'Neden'}: {session.cancel_reason}</Text>}
          {!!request && status === 'planned' && <RequestCard session={session} request={request} onDone={afterAnswer} />}

          {client && <Segmented options={[{ id: 'prep', label: 'Hazırlık' }, { id: 'record', label: 'Seans notları' }]} value={view} onChange={setView} />}
          {!!loadErr && <Text style={[s.small, { color: colors.danger }]}>{loadErr}</Text>}

          {client && view === 'prep' && (
            !prep ? <ActivityIndicator color={colors.navy} style={{ marginTop: 20 }} /> : (
              <>
                <Text style={s.small}>{prep.sinceSession ? `Son seanstan bu yana (${prep.days} gün)` : `Son ${prep.days} gün (önceki seans kaydı yok)`} · ailenin kayıtları</Text>
                <Fold open={fold === 'routine'} onToggle={() => setFold(fold === 'routine' ? null : 'routine')} title="Ev rutinleri"
                  value={prep.rate === null ? '–' : `%${prep.rate}`} sub={prep.prevRate !== null ? `önceki %${prep.prevRate}` : `${prep.approved} / ${prep.planned} adım`}>
                  {steps.length === 0 ? <Text style={s.small}>Bu dönemde planlı adım yok.</Text> : steps.slice(0, 6).map((t) => (
                    <View key={t.id} style={{ gap: 4 }}>
                      <View style={[s.row, { gap: 8 }]}>
                        <Text style={[s.body, { flexShrink: 1, flexGrow: 1 }]} numberOfLines={1}>{t.title}</Text>
                        <Text style={s.small}>{`${t.approved} / ${t.planned}${t.declined ? ` · "Yapamam" ${t.declined}` : ''}`}</Text>
                      </View>
                      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' }}>
                        <View style={{ width: `${t.rate ?? 0}%`, height: 6, backgroundColor: colors.navy }} />
                      </View>
                    </View>
                  ))}
                  {steps.length > 6 && <Text style={s.small}>{`+${steps.length - 6} adım daha`}</Text>}
                  {prep.pending > 0 && <Text style={s.small}>{`${prep.pending} öneri ebeveyn kararı bekliyor`}</Text>}
                  <Pressable onPress={() => onOpenClient(client, 'routine')} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
                    <Text style={s.link}>Danışanda aç</Text>
                  </Pressable>
                </Fold>
                <Fold open={fold === 'abc'} onToggle={() => setFold(fold === 'abc' ? null : 'abc')} title="Davranış kayıtları"
                  value={String(prep.abc.length)} sub={prep.abc.length ? 'ebeveynin kaydı' : 'kayıt yok'}>
                  {prep.abc.length === 0 ? <Text style={s.small}>Bu dönemde davranış kaydı yok.</Text> : prep.abc.slice(0, 3).map((e, n) => (
                    <View key={e.id} style={[{ gap: 3 }, n > 0 && { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }]}>
                      <Text style={s.small}>{new Date(e.occurred_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'short' })} · şiddet {e.intensity}/5</Text>
                      <Text style={s.body}><Text style={{ fontWeight: '700' }}>Öncesi </Text>{e.antecedent}</Text>
                      <Text style={s.body}><Text style={{ fontWeight: '700' }}>Davranış </Text>{e.behavior}</Text>
                      <Text style={s.body}><Text style={{ fontWeight: '700' }}>Sonucu </Text>{e.consequence}</Text>
                    </View>
                  ))}
                  {prep.abc.length > 3 && <Text style={s.small}>{`+${prep.abc.length - 3} kayıt daha`}</Text>}
                  <Pressable onPress={() => onOpenClient(client, 'behaviors')} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
                    <Text style={s.link}>Danışanda aç</Text>
                  </Pressable>
                </Fold>
                <Fold open={fold === 'agenda'} onToggle={() => setFold(fold === 'agenda' ? null : 'agenda')} title="Seans gündemi"
                  value={String(agenda.length)} sub={agenda.length ? `${agenda.filter((a) => a.done).length} konuşuldu` : 'madde yok'}>
                  <AgendaBox bare agenda={agenda} setAgenda={touch(setAgenda)} own={own} setOwn={setOwn} />
                </Fold>
                {hasNote(prevRecord ?? undefined) && (
                  <View style={[s.card, { backgroundColor: '#F6EFE3', borderColor: '#EADFC9' }]}>
                    <Private text="Son seans notu · yalnız sen" />
                    {!!prevRecord?.observation && <Text style={s.body}>{prevRecord.observation}</Text>}
                    {!!prevRecord?.next_step && <Text style={s.body}><Text style={{ fontWeight: '700' }}>Sonraki adım: </Text>{prevRecord.next_step}</Text>}
                  </View>
                )}
              </>
            )
          )}

          {(view === 'record' || !client) && (
            <>
              <FieldLabel>Durum</FieldLabel>
              <Chips<'done' | 'no_show' | ''> options={[{ id: 'done', label: STATUS_META.done.label }, { id: 'no_show', label: STATUS_META.no_show.label }]}
                value={outcomeOf(status) ?? ''} onChange={(v) => { if (v && v !== outcomeOf(status)) change(v); }} />
              {!outcomeOf(status) && !canMarkDone(session.starts_at, now) && <Text style={s.small}>Seans saatinden sonra işaretlenir.</Text>}
              {client && (
                <>
                  {/* tek "yalnız sen" alanı: bant bir kez yazar, içindeki her şey aileye kapalı */}
                  <View style={{ backgroundColor: '#FBF7EF', borderColor: '#EADFC9', borderWidth: 1, borderRadius: 14, overflow: 'hidden', marginTop: 6 }}>
                    <View style={[s.row, { gap: 6, backgroundColor: '#F6EFE3', paddingHorizontal: 12, paddingVertical: 8 }]} accessibilityRole="text">
                      <Ionicons name="eye-off-outline" size={14} color="#7A5A1E" />
                      <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#7A5A1E' }}>{`Seans notları · ${soloNote}`}</Text>
                      <SaveLine compact state={saveState} onRetry={() => { flush(); }} />
                    </View>
                    <View style={{ padding: 12, gap: 4 }}>
                      <Text style={s.label}>Katılanlar</Text>
                      <View style={{ marginTop: 4 }}>
                        <Chips multi options={ATTENDEES.map((a) => ({ id: a, label: a === 'Çocuk' ? client.child_name : a }))} value={attendees}
                          onChange={(a) => touch(setAttendees)(attendees.includes(a) ? attendees.filter((x) => x !== a) : [...attendees, a])} />
                      </View>
                      <Note label="Gözlem" value={observation} onChange={touch(setObservation)} placeholder="Seansta ne gözlendi?" />
                      <Note label="Çalışılan" value={worked} onChange={touch(setWorked)} placeholder="Neler çalışıldı?" />
                      <Note label="Sonraki adım" value={nextStep} onChange={touch(setNextStep)} placeholder="Bir sonraki seansta ya da evde" />
                      <View style={{ marginTop: 10 }}><AgendaBox bare agenda={agenda} setAgenda={touch(setAgenda)} own={own} setOwn={setOwn} /></View>
                    </View>
                  </View>
                  {saveState === 'idle' && <Text style={[s.small, { textAlign: 'center' }]}>Yazdıkların kendiliğinden kaydedilir.</Text>}

                  {/* Aileye not (Moyo Mercek 11): bej alanın dışında, ayrı ve beyaz; yalnız bu alan aileye gider, gönderince */}
                  {changesOn && (
                    <View style={s.card}>
                      <View style={s.row}>
                        <Ionicons name="paper-plane-outline" size={16} color={colors.navy} />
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
                          <Pressable onPress={() => onOpenClient(client, 'training')}><Text style={s.link}>Ebeveyn Eğitimi'ni aç</Text></Pressable>
                        </>
                      )}
                    </View>
                  )}
                  {planOn && <View style={s.card}>
                    <Text style={s.label}>Aileye bu haftanın ev ödevi</Text>
                    {homework.length > 0 && homework.map((h) => (
                      <View key={`${h.kind}:${h.id}`} style={s.row}><Ionicons name="paper-plane-outline" size={14} color={colors.ok} /><Text style={s.body}>{h.title}</Text></View>
                    ))}
                    {hw === null ? <Text style={s.small}>Takip Planı okunuyor…</Text>
                      : hw.items && hw.items.length > 0 ? (
                        <>
                          <Text style={s.small}>Takip Planı'nda aileye gönderilmemiş {hw.items.length} madde var. Seçtiklerin tek bildirimle Moyo › Uzmanım'a gider.</Text>
                          <SmallButton label={`Aileye gönder (${hw.items.length})`} onPress={() => setPub(true)} />
                        </>
                      ) : (
                        <Text style={s.small}>{homework.length ? 'Gönderildi.' : 'Gönderilmemiş madde yok. Takip Planı\'nda rutin, adım ya da program ekleyince burada seçebilirsin.'}</Text>
                      )}
                    <Pressable onPress={() => onOpenClient(client, 'goals')}><Text style={s.link}>Takip Planı'nı aç</Text></Pressable>
                  </View>}
                </>
              )}
            </>
          )}

        </ScrollView>
        {menu}
      </View>
      {client && hw?.items && (
        <PublishSheet items={pub ? hw.items : null} groups={hw.groups} onClose={() => setPub(false)}
          onSend={async (hold) => {
            await sendHomework(client.link_id, hold, false);
            const sent = (hw.items ?? []).filter((i) => !i.hold.every((id) => hold.includes(id)))
              .map((i): HomeworkItem => ({ kind: i.kind === 'module' ? 'module' : i.kind === 'goal' ? 'goal' : 'suggestion', id: i.key, title: i.title }));
            const next = [...homework.filter((h) => !sent.some((x) => x.id === h.id)), ...sent];
            setHomework(next);
            await saveRecord(session.id, { attendees, observation, worked, next_step: nextStep, agenda, homework: next });
            savedAny.current = true; setSaved(true);
            track('session.homework', { n: sent.length, held: hold.length });
            setPub(false);
            loadHomework(client, data?.tasks ?? [], today).then(setHw).catch(() => {});
            Alert.alert('Aileye gönderildi', 'Ebeveyn tek bildirim alır; seans notlarına da yazıldı.');
          }} />
      )}
    </SafeAreaView>
  );
}

function Tag({ icon, text, warn }: { icon: keyof typeof Ionicons.glyphMap; text: string; warn?: boolean }) {
  return (
    <View style={[s.row, { gap: 4, backgroundColor: warn ? '#FFF3D6' : '#ECEEF3', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 }]}>
      <Ionicons name={icon} size={13} color={warn ? '#9A6B00' : colors.muted} />
      <Text style={{ fontSize: 12, fontWeight: '600', color: warn ? '#9A6B00' : '#5D6680' }}>{text}</Text>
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
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.navy }}>{value}</Text>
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
        style={[s.input, { minHeight: 84, textAlignVertical: 'top', backgroundColor: '#fff', borderColor: '#EADFC9' }]} />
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
      {state === 'saved' && <Ionicons name="checkmark-circle" size={14} color={colors.ok} />}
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
            <Ionicons name={a.done ? 'checkbox' : 'square-outline'} size={20} color={colors.navy} />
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
