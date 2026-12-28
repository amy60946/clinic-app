import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, TextInput, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Cta, Toggle } from '../../components/ui';
import DateField from '../../components/DateField';
import type { Client, ClinicianMe, Member } from '../../lib/clinic';
import { track } from '../../lib/track';
import {
  parseFee, feeInput,
  KIND_LABEL, MODE_LABEL, trDay, trTime, trToIso, seriesDates, shortDay, longDay,
  type Session, type SessionKind, type SessionMode, type SessionSettings,
} from '../../lib/sessionCore';
import { createSession, updateSession, feeSupported, type Conflict } from '../../lib/sessions';
import { SheetHeader, Chips, FieldLabel, s } from './parts';
import { fromISO } from '../../dates';
import { errorText } from '../../lib/errors';
import { Modal } from '../../components/KeyboardSpace';
import { lowerTr } from '../../lib/trCase';
import { currentProps } from '../../lib/a11y';
import { inColumn, PAGE_EDGES, PageEnd } from '../../lib/pageEdges';

// Yeni seans / seansı düzelt (ortak akislar.md 20, 1). Tekrar: her hafta / iki haftada bir; aileye göster: tarih, saat, yer ve tür
// ParentApp'te görünür, not ve gündem görünmez. Çakışma (oda / uzman) kaydı engellemez, sonradan uyarır.
// 30 Kasım 2026 (Moyo Mercek: 2, 15): saat klavyeyle yazılmaz, kaydırmalı çarkla seçilir (5 dakikalık adım; web'de tarayıcının
// saat alanı); tarih ve saat tam genişlikte alt alta (dar kutuda çarkın yıl sütunu kesiliyordu); geçmiş gün seçilemez,
// geçmiş saat kaydedilemez (var olan seansın öteki alanları düzeltilebilir, yalnız geçmişe taşınamaz).
export type SessionPreset = { link_id?: string | null; starts_at?: string; kind?: SessionKind; duration_min?: number };

const DURATIONS = [30, 40, 45, 50, 60, 90];
const COUNTS = [4, 8, 12, 16];

export default function SessionSheet(p: {
  open: boolean; me: ClinicianMe; team: Member[]; clients: Client[]; settings: SessionSettings;
  editing?: Session | null; preset?: SessionPreset | null; onClose: () => void; onSaved: (ids: string[]) => void;
}) {
  return (
    <Modal visible={p.open} animationType="slide" presentationStyle="pageSheet" onRequestClose={p.onClose}>
      {p.open && <Body {...p} />}
    </Modal>
  );
}

function Body({ me, team, clients, settings, editing, preset, onClose, onSaved }: Parameters<typeof SessionSheet>[0]) {
  const start0 = editing?.starts_at ?? preset?.starts_at ?? nextHour();
  // Birden çok danışan varken hiçbiri seçili gelmez: önce ilk danışan sessizce seçiliydi ve seçim yapılmadan kaydedilen seans
  // yanlış aileye gidebiliyordu (27 Aralık 2026)
  const [linkId, setLinkId] = useState<string | null>(editing ? editing.link_id : preset?.link_id ?? (clients.length === 1 ? clients[0].link_id : null));
  const [title, setTitle] = useState(editing?.title ?? '');
  const [clinician, setClinician] = useState(editing?.clinician_id ?? me.id);
  const [kind, setKind] = useState<SessionKind>(editing?.kind ?? preset?.kind ?? 'individual');
  const [mode, setMode] = useState<SessionMode>(editing?.mode ?? 'in_person');
  const [day, setDay] = useState(trDay(start0));
  const [time, setTime] = useState(trTime(start0));
  const [dur, setDur] = useState(editing?.duration_min ?? preset?.duration_min ?? settings.slot_minutes ?? 45);
  const [repeat, setRepeat] = useState<'none' | 'weekly' | 'biweekly'>('none');
  const [count, setCount] = useState(8);
  const [visible, setVisible] = useState(editing ? editing.visible_to_family : true);
  // Seans ücreti (akislar 27.1): elle yazılır, boş = ücret yok; aile yalnız kendisine gösterilen randevuda görür
  const fee0 = feeInput(editing?.fee);
  const [fee, setFee] = useState(fee0);
  const feeVal = parseFee(fee);
  const [picking, setPicking] = useState(!editing && !preset?.link_id && clients.length > 1);
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState(false);
  const owner = me.role === 'owner';
  const client = clients.find((c) => c.link_id === linkId) ?? null;
  const block = !linkId && !picking;   // danışansız blok bilerek seçilir

  const timeOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const when = timeOk ? trToIso(day, time.padStart(5, '0')) : null;
  // geçmişe seans yok: yeni seansta her zaman; düzeltmede yalnız tarih / saat değiştiyse
  const today = trDay(new Date().toISOString());
  const moved = !editing || (!!when && Date.parse(when) !== Date.parse(editing.starts_at));
  const past = !!when && moved && Date.parse(when) <= Date.now();
  const minDay = !editing || trDay(editing.starts_at) >= today ? fromISO(today) : undefined;
  const offStep = Platform.OS === 'web' && timeOk && moved && Number(time.slice(3)) % 5 !== 0;
  const valid = timeOk && !offStep && !past && (!!linkId || (block && title.trim().length > 0)) && feeVal !== undefined;
  const startsAt = valid ? when : null;
  const dates = startsAt ? seriesDates(startsAt, editing ? 'none' : repeat, count) : [];
  const shown = clients.filter((c) => !q || lowerTr(c.child_name).includes(lowerTr(q)) || lowerTr(c.parents ?? '').includes(lowerTr(q)));

  const warn = (conf: Conflict[]) => {
    if (!conf.length) return;
    Alert.alert('Çakışma var', `${conf.length} seans aynı uzmanda başka bir seansla çakışıyor. Takvimde kontrol et.`);
  };
  const save = async (scope: 'one' | 'following' = 'one') => {
    if (!startsAt) return;
    setSaving(true);
    try {
      const input = { link_id: linkId, title: linkId ? null : title.trim(), clinician_id: clinician, starts_at: startsAt, duration_min: dur, kind, mode,
                      visible_to_family: !!linkId && visible,
                      // düzeltmede ücret yalnız değiştiyse gider (serideki öteki seansların ücreti istemeden ezilmesin)
                      ...(feeSupported() && (!editing || fee.trim() !== fee0) ? { fee: linkId ? feeVal ?? null : null } : {}) };
      if (editing) {
        const { link_id: _l, ...patch } = input;   // danışan sonradan değişmez
        const r = await updateSession(editing.id, patch, scope);
        track('session.update', { scope, n: r.updated });
        warn(r.conflicts);
        onSaved([editing.id]);
      } else {
        const r = await createSession({ ...input, repeat, count });
        track('session.create', { repeat, n: r.ids.length, visible: input.visible_to_family, client: !!linkId });
        warn(r.conflicts);
        onSaved(r.ids);
      }
    } catch (e) {
      Alert.alert('Kaydedilemedi', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  const ask = () => {
    if (editing?.series_id) {
      Alert.alert('Tekrarlayan seans', 'Değişiklik hangi seanslara uygulansın?', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Yalnız bu seans', onPress: () => save('one') },
        { text: 'Bu ve sonrakiler', onPress: () => save('following') },
      ]);
    } else save();
  };

  return (
    <SafeAreaView style={s.safe} edges={PAGE_EDGES}>
      <View style={s.column}>
        <SheetHeader title={editing ? 'Seansı düzelt' : 'Yeni seans'} onClose={onClose} />
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={{ ...inColumn(640), padding: 20, paddingBottom: 48 }}>
          <FieldLabel>Danışan</FieldLabel>
          {editing ? (
            <Text style={s.body}>{client ? client.child_name : editing.title || 'Danışansız blok'}</Text>
          ) : picking ? (
            <View style={[s.card, { padding: 8, gap: 2 }]}>
              {clients.length > 5 && (
                <TextInput accessibilityLabel="Danışan ara" value={q} onChangeText={setQ} placeholder="Ara" placeholderTextColor={colors.muted} style={[s.input, { marginBottom: 4 }]} />
              )}
              {shown.slice(0, 30).map((c) => (
                <Pressable accessibilityRole="button" key={c.link_id} onPress={() => { setLinkId(c.link_id); setPicking(false); if (kind === 'other') setKind('individual'); }}
                  {...currentProps(c.link_id === linkId)} style={[s.row, { paddingVertical: 11, paddingHorizontal: 8, borderRadius: 8 }]}>
                  <Text style={[s.body, { flex: 1 }]}>{c.child_name}{c.parents ? <Text style={s.small}>  ·  {c.parents}</Text> : null}</Text>
                  {c.link_id === linkId && <Ionicons name="checkmark" size={18} color={colors.ink} />}
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" onPress={() => { setLinkId(null); setPicking(false); setKind('other'); }} style={{ paddingVertical: 11, paddingHorizontal: 8 }}>
                <Text style={[s.body, { color: colors.muted }]}>Danışansız blok (toplantı, süpervizyon, yeni aile…)</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setPicking(true)} style={[s.card, s.row, { paddingVertical: 12 }]} accessibilityRole="button">
              <Ionicons name={client ? 'person-outline' : 'calendar-clear-outline'} size={18} color={colors.ink} />
              <Text style={[s.body, { flex: 1 }]}>{client ? client.child_name : 'Danışansız blok'}</Text>
              <Text style={s.link}>Değiştir</Text>
            </Pressable>
          )}
          {block && (
            <>
              <FieldLabel hint="Yalnız sende görünür">Başlık</FieldLabel>
              <TextInput accessibilityLabel="Başlık" value={title} onChangeText={setTitle} maxLength={80} placeholder="Ör. Ekip toplantısı" placeholderTextColor={colors.muted} style={s.input} />
            </>
          )}

          {owner && team.length > 1 && (
            <>
              <FieldLabel>Uzman</FieldLabel>
              <Chips options={team.map((m) => ({ id: m.id, label: m.id === me.id ? `${m.name} (sen)` : m.name }))} value={clinician ?? me.id} onChange={setClinician} />
            </>
          )}

          <FieldLabel>Tür</FieldLabel>
          <Chips options={(Object.keys(KIND_LABEL) as SessionKind[]).filter((k) => (block || k !== 'other')).map((k) => ({ id: k, label: KIND_LABEL[k] }))}
            value={kind} onChange={setKind} />

          <FieldLabel>Tarih ve saat</FieldLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <View style={dateCol}>
              <DateField mode="date" live value={day} minimumDate={minDay} format={longDay} onChange={(v) => v && setDay(v.slice(0, 10))} placeholder="Tarih" />
            </View>
            <View style={dateCol}>
              <DateField mode="time" live minuteInterval={5} value={timeOk ? time : undefined} onChange={(v) => v && setTime(v.slice(0, 5))} placeholder="Saat" />
            </View>
          </View>
          {(past || offStep) && <Text style={[s.small, { color: colors.danger, marginTop: 6 }]} accessibilityRole="alert">
            {past ? 'Geçmiş bir tarih ya da saat seçilemez.' : 'Saati 5 dakikalık aralıklarla seç.'}
          </Text>}

          <FieldLabel>Süre</FieldLabel>
          <Chips options={DURATIONS.map((d) => ({ id: d, label: `${d} dk` }))} value={dur} onChange={setDur} />

          <FieldLabel>Yer</FieldLabel>
          <Chips options={(Object.keys(MODE_LABEL) as SessionMode[]).map((m) => ({ id: m, label: MODE_LABEL[m] }))} value={mode} onChange={setMode} />

          {!editing && (
            <>
              <FieldLabel>Tekrar</FieldLabel>
              <Chips options={[{ id: 'none', label: 'Tek seans' }, { id: 'weekly', label: 'Her hafta' }, { id: 'biweekly', label: 'İki haftada bir' }]}
                value={repeat} onChange={(v) => setRepeat(v as typeof repeat)} />
              {repeat !== 'none' && (
                <View style={{ marginTop: 8, gap: 6 }}>
                  <Chips options={COUNTS.map((n) => ({ id: n, label: `${n} seans` }))} value={count} onChange={setCount} />
                  {dates.length > 1 && <Text style={s.small}>{shortDay(trDay(dates[0]))} → {shortDay(trDay(dates[dates.length - 1]))} · {time}</Text>}
                </View>
              )}
            </>
          )}

          {!block && (
            <View style={[s.card, s.row, { marginTop: 14 }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Aile uygulamasında göster</Text>
                <Text style={s.small}>Tarih, saat, yer ve tür Leikki › Uzmanım'da görünür; ebeveyn hatırlatma alır. Not ve gündem görünmez.</Text>
              </View>
              <Toggle label="Aile uygulamasında göster" value={visible} onChange={setVisible} />
            </View>
          )}

          {!block && feeSupported() && (
            <>
              <FieldLabel hint="İsteğe bağlı; boş bırakılırsa ücret yok">Ücret (TL)</FieldLabel>
              <TextInput value={fee} onChangeText={setFee} placeholder="Ör. 450" placeholderTextColor={colors.muted} keyboardType="decimal-pad"
                maxLength={12} style={s.input} accessibilityLabel="Seans ücreti (TL)" />
              {feeVal === undefined
                ? <Text style={[s.small, { color: colors.danger, marginTop: 6 }]}>Yalnız rakam yaz (ör. 450 ya da 450,50); en çok 1.000.000 TL.</Text>
                : <Text style={[s.small, { marginTop: 6 }]}>{visible ? 'Aile de Leikki\'de görür.' : 'Aile bu seansı görmediği için ücreti de görmez.'}{editing?.series_id && fee.trim() !== fee0 ? ' Kaydederken hangi seanslara uygulanacağını seçersin.' : ''}</Text>}
            </>
          )}

          <Cta label={editing ? 'Kaydet' : dates.length > 1 ? `${dates.length} seansı kaydet` : 'Kaydet'} onPress={ask} busy={saving} disabled={!valid}
            style={{ marginTop: 22 }} />
          {picking && !linkId && <Text style={[s.small, { textAlign: 'center', marginTop: 8 }]}>Kaydetmek için önce danışan seç.</Text>}
          <PageEnd />
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// iPhone ve iPad'de çark alanın içinde açılır, yarım sütuna sığmaz (yıl kesilir): alanlar hep alt alta
const dateCol = Platform.OS === 'ios' ? { width: '100%' as const } : { flexGrow: 1, minWidth: 250 };

// Bir sonraki tam saat (Türkiye), en erken 09:00
function nextHour(): string {
  const now = Date.now();
  const d = trDay(new Date(now).toISOString());
  const m = Math.max(9 * 60, Math.ceil((((now + 3 * 3600e3) % 864e5) / 60e3 + 1) / 60) * 60);
  return m >= 20 * 60 ? trToIso(nextDay(d), '09:00') : trToIso(d, `${String(Math.floor(m / 60)).padStart(2, '0')}:00`);
}
const nextDay = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
