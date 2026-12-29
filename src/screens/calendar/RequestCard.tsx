import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Cta, Second } from '../../components/ui';
import DateField from '../../components/DateField';
import { track } from '../../lib/track';
import {
  optionText, optionStart, leftText, sessionWhen, trDay, trTime, trToIso, longDay,
  type Session, type SessionRequest,
  shortDay,
} from '../../lib/sessionCore';
import { answerRequest, type RequestAction, type Conflict } from '../../lib/sessions';
import { fromISO } from '../../dates';
import { s } from './parts';
import { errorText } from '../../lib/errors';

// Ailenin yeni gün / saat önerisi (Moyo Mercek 2.a, ortak akislar 20.1). Seansın en üstünde tek kart: ailenin günleri ve notu,
// bir güne dokun → saati seç → "Kabul et"; ya da "Başka saat" (başka gün / saat), "Eski saat kalsın", "Seansı iptal et".
// Aileye kısa not (≤ 300) yanıtla birlikte gider. Öneri beklerken eski seans geçerli; yanıt sunucuda seansı taşır ya da iptal eder.
export default function RequestCard({ session, request, onDone }: {
  session: Session; request: SessionRequest;
  onDone: (action: RequestAction, conflicts: Conflict[], outside: boolean) => void;
}) {
  const now = new Date();
  const today = trDay(now.toISOString());
  const [pick, setPick] = useState<number | null>(request.options.length === 1 ? 0 : null);
  const [time, setTime] = useState(request.options.length === 1 ? optionStart(request.options[0]) : '10:00');
  const [other, setOther] = useState(false);
  const [day, setDay] = useState(trDay(session.starts_at) >= today ? trDay(session.starts_at) : today);
  const [otherTime, setOtherTime] = useState(trTime(session.starts_at));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<RequestAction | null>(null);

  const chosen = pick !== null ? request.options[pick] : null;
  const acceptAt = chosen ? trToIso(chosen.date, time) : null;
  const otherAt = trToIso(day, otherTime);
  const past = (iso: string | null) => !!iso && Date.parse(iso) <= now.getTime();

  const run = async (action: RequestAction, startsAt: string | null) => {
    setBusy(action);
    try {
      const r = await answerRequest(request.id, action, startsAt, note);
      // Ailenin seçtiği gün bölümünün dışındaki saat sunucuda kabul değil, saat değişikliği sayılır (aile yeniden yanıtlar)
      const outside = action === 'accept' && r.status === 'rescheduled';
      const done: RequestAction = outside ? 'reschedule' : action;
      track('session.request_answer', { action: done });
      onDone(done, r.conflicts ?? [], outside);
    } catch (e) {
      Alert.alert('Yanıt gönderilemedi', errorText(e));
    } finally {
      setBusy(null);
    }
  };
  const cancel = () => Alert.alert('Seans iptal edilsin mi?', 'Aileye "Randevu iptal edildi" bildirimi gider.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Seansı iptal et', style: 'destructive', onPress: () => run('cancel', null) },
  ]);

  return (
    <View style={[s.card, { backgroundColor: colors.amberBg, gap: 14 }]} accessibilityLabel="Ailenin saat önerisi">
      <View style={[s.row, { gap: 6 }]}>
        <Ionicons name="time-outline" size={18} color={colors.amber} />
        <Text style={[s.label, { flex: 1, color: colors.amber }]}>Aile yeni saat öneriyor</Text>
        <Text style={[s.small, { color: colors.amber }]}>{leftText(request.expires_at, now)}</Text>
      </View>
      <Text style={s.small}>{`Şu an: ${sessionWhen(session)}. Yanıt verene kadar eski saat geçerli.`}</Text>

      {!other && (
        <View style={{ gap: 6 }}>
          {request.options.map((o, i) => {
            const on = pick === i;
            return (
              <Pressable key={`${o.date}-${i}`} onPress={() => { setPick(i); setTime(optionStart(o)); }} accessibilityRole="radio" aria-checked={on}
                style={({ pressed }) => [s.row, { paddingVertical: 10, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line }, pressed && { opacity: 0.7 }]}>
                <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={18} color={colors.ink} />
                <Text style={[s.body, { flex: 1, fontWeight: on ? '700' : '500' }]}>{optionText(o)}</Text>
              </Pressable>
            );
          })}
          {!!chosen && !chosen.time && (
            <View style={{ gap: 4 }}>
              <Text style={s.small}>{`${longDay(chosen.date)} için saat`}</Text>
              <View><DateField mode="time" live minuteInterval={5} value={time} onChange={(v) => v && setTime(v.slice(0, 5))} placeholder="Saat" /></View>
            </View>
          )}
          {past(acceptAt) && <Text style={[s.small, { color: colors.danger }]}>Geçmiş bir saat seçilemez.</Text>}
        </View>
      )}

      {other && (
        <View style={{ gap: 6 }}>
          <Text style={s.label}>Başka gün ve saat</Text>
          <View><DateField mode="date" live value={day} minimumDate={fromISO(today)} format={longDay} onChange={(v) => v && setDay(v.slice(0, 10))} placeholder="Tarih" /></View>
          <View><DateField mode="time" live minuteInterval={5} value={otherTime} onChange={(v) => v && setOtherTime(v.slice(0, 5))} placeholder="Saat" /></View>
          {past(otherAt) && <Text style={[s.small, { color: colors.danger }]}>Geçmiş bir tarih ya da saat seçilemez.</Text>}
        </View>
      )}

      {!!request.note && (
        <View style={{ gap: 2 }}>
          <Text style={s.small}>Ailenin notu</Text>
          <Text style={s.body}>{request.note}</Text>
        </View>
      )}
      <TextInput value={note} onChangeText={setNote} maxLength={300} multiline placeholder="Aileye kısa not (isteğe bağlı)" placeholderTextColor={colors.muted}
        style={[s.input, { minHeight: 44, textAlignVertical: 'top' }]} accessibilityLabel="Aileye kısa not" />

      {!other ? (
        <>
          {/* Aile yalnız gün bölümü seçtiyse kesinleşecek saat düğmede yazar */}
          <Cta label={chosen ? `Kabul et · ${shortDay(chosen.date)} ${time}` : 'Kabul et'} onPress={() => run('accept', acceptAt)} busy={busy === 'accept'} disabled={!chosen || past(acceptAt) || !!busy} />
          {/* ikincil iki düğme eşit genişlikte; iptal yalnız yazı (kutu içinde kutu yok) */}
          <View style={[s.row, { gap: 10 }]}>
            <View style={{ flex: 1 }}><Second label="Başka saat" onPress={() => setOther(true)} /></View>
            <View style={{ flex: 1 }}><Second label="Eski saat kalsın" onPress={() => run('keep', null)} busy={busy === 'keep'} /></View>
          </View>
          <Pressable onPress={cancel} disabled={!!busy} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 4 }}>
            <Text style={[s.link, { color: colors.danger }]}>{busy === 'cancel' ? 'İptal ediliyor…' : 'Seansı iptal et'}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Cta label="Saati güncelle" onPress={() => run('reschedule', otherAt)} busy={busy === 'reschedule'}
            disabled={past(otherAt) || !!busy || Date.parse(otherAt) === Date.parse(session.starts_at)} />
          <Pressable onPress={() => setOther(false)} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
            <Text style={s.link}>Ailenin önerdiği günlere dön</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

