import { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ClinicianMe } from '../../lib/clinic';
import type { SessionSettings } from '../../lib/sessionCore';
import { saveSettings } from '../../lib/sessions';
import { SheetHeader, Chips, s } from './parts';
import { errorText } from '../../lib/errors';
import { Modal } from '../../components/KeyboardSpace';
import { inColumn, PAGE_EDGES, PageEnd } from '../../lib/pageEdges';

// Takvim ayarları (ortak akislar.md 20, 6): aileye hatırlatma
export default function CalendarSettingsSheet(p: { open: boolean; me: ClinicianMe; settings: SessionSettings; onClose: () => void; onChanged: () => void }) {
  return (
    <Modal visible={p.open} animationType="slide" presentationStyle="pageSheet" onRequestClose={p.onClose}>
      {p.open && <Body {...p} />}
    </Modal>
  );
}

const REMINDERS = [{ id: 1440, label: '1 gün önce' }, { id: 120, label: '2 saat önce' }, { id: 60, label: '1 saat önce' }, { id: 30, label: '30 dk önce' }];

function Body({ me, settings, onClose, onChanged }: Parameters<typeof CalendarSettingsSheet>[0]) {
  const owner = me.role === 'owner';
  const [st, setSt] = useState<SessionSettings>(settings);
  const saveSt = async (patch: Partial<SessionSettings>) => {
    setSt({ ...st, ...patch });
    try { await saveSettings(patch); onChanged(); } catch (e) { Alert.alert('Kaydedilemedi', errorText(e)); }
  };

  return (
    <SafeAreaView style={s.safe} edges={PAGE_EDGES}>
      <View style={s.column}>
        <SheetHeader title="Takvim ayarları" onClose={onClose} />
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={{ ...inColumn(640), padding: 20, paddingBottom: 48, gap: 16 }}>
          <View style={s.card}>
            <Text style={s.label}>{`Aileye hatırlatma${owner ? '' : ' (klinik sahibi değiştirir)'}`}</Text>
            <Text style={[s.small, { marginBottom: 4 }]}>Aileye gösterdiğin her seans için Leikki, ebeveynin telefonunda seçtiğin zamanda tek bir hatırlatma kurar.</Text>
            <View pointerEvents={owner ? 'auto' : 'none'} style={owner ? undefined : { opacity: 0.5 }}>
              {/* Tek seçim (30112026 listesi, Moyo Ebeveyn 2): çoklu seçimde "1 saat" seçilince "1 gün" de seçili kalıyor, aileye iki bildirim gidiyordu */}
              <Chips options={REMINDERS} value={st.reminders.length === 1 ? st.reminders[0] : -1} onChange={(m) => saveSt({ reminders: [m] })} />
            </View>
            {st.reminders.length > 1 && <Text style={[s.small, { marginTop: 6 }]}>{`Şu an ${st.reminders.length} hatırlatma kurulu. Birini seçince aileye yalnız o gider.`}</Text>}
          </View>
          <PageEnd />
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
