import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, StyleSheet } from 'react-native';
import { inColumn } from '../../lib/pageEdges';
import { Toggle } from '../../components/Toggle';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, glass, pageBg } from '../../theme';
import { IconButton } from '../../components/ui';
import { Client, ClinicianMe, Member, assignClient, setResponsible } from '../../lib/clinic';
import { track } from '../../lib/track';
import { errorText } from '../../lib/errors';
import { Modal } from '../../components/KeyboardSpace';

// Klinik sahibi: bu danışanı hangi ekip üyelerinin göreceğini seçer, sorumlu uzmanı değiştirir.
// Ekip üyesi yalnız kendi davet ettiği ve kendisine atanan danışanları görür (ortak 20261022100000).
export default function TeamAccessSheet({ visible, onClose, client, me, team, onChanged }: {
  visible: boolean;
  onClose: () => void;
  client: Client;
  me: ClinicianMe;
  team: Member[];
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const assigned = new Set(client.assigned ?? []);
  const self = team.find((m) => m.id === me.id);
  const others = team.filter((m) => m.id !== me.id);

  const toggle = async (m: Member, on: boolean) => {
    setBusy(m.id);
    try {
      await assignClient(client.link_id, m.id, on);
      track('client.assign', { on });
      onChanged();
    } catch (e) {
      Alert.alert('Kaydedilemedi', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const makeResponsible = (m: Member) => Alert.alert(m.id === me.id ? 'Sorumlu uzman sen ol' : `${m.name || 'Bu uzman'} sorumlu olsun mu?`,
    m.id === me.id ? 'Aileden gelen bildirimler sana gelir. Şimdiki sorumlu uzman bu danışanı artık görmez; görsün istersen erişimini aşağıdan aç.'
      : 'Aileden gelen bildirimler (davranış kaydı, paylaşım, öneri kararı) ona gider. Sen bu danışanı görmeye devam edersin.',
    [{ text: 'Vazgeç', style: 'cancel' }, {
      text: 'Sorumlu yap', onPress: async () => {
        setBusy(m.id);
        try {
          await setResponsible(client.link_id, m.id);
          track('client.responsible');
          onChanged();
        } catch (e) {
          Alert.alert('Kaydedilemedi', errorText(e));
        } finally {
          setBusy(null);
        }
      },
    }]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.column}>
          <View style={styles.header}>
            <IconButton name="close" onPress={onClose} label="Kapat" />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Ekip erişimi</Text>
              <Text style={styles.cap}>{client.child_name || 'Bu danışan'}</Text>
            </View>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={{ ...inColumn(640), padding: 20, gap: 16 }}>
            <Text style={styles.body}>
              Bu danışanı hangi ekip üyelerinin göreceğini seç. Açtığın uzman çocuğun kayıtlarını, notlarını ve davranış hedeflerini görür; kapatınca erişimi hemen biter.
            </Text>
            {client.clinician_id === me.id ? (
              <Text style={styles.cap}>Sorumlu uzman sensin.</Text>
            ) : self && (
              <Pressable accessibilityRole="button" testID="responsible-me" onPress={() => makeResponsible(self)} disabled={!!busy} hitSlop={6}><Text style={styles.link}>Sorumluluğu bana al</Text></Pressable>
            )}
            {others.length === 0 && <Text style={styles.cap}>Ekipte başka uzman yok. Ana ekrandaki Ekip bölümünden davet et.</Text>}
            {others.map((m) => {
              const responsible = client.clinician_id === m.id;
              const on = responsible || assigned.has(m.id);
              return (
                <View key={m.id} style={styles.row}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.h}>{m.name || 'Adsız'}{m.title ? ` · ${m.title}` : ''}</Text>
                    {responsible ? (
                      <Text style={styles.badge}>Sorumlu uzman</Text>
                    ) : on ? (
                      <Pressable accessibilityRole="button" onPress={() => makeResponsible(m)} hitSlop={6}><Text style={styles.link}>Sorumlu yap</Text></Pressable>
                    ) : (
                      <Text style={styles.cap}>Bu danışanı görmüyor</Text>
                    )}
                  </View>
                  <Toggle value={on} disabled={responsible || busy === m.id} onValueChange={(v) => toggle(m, v)}
                    trackColor={{ true: colors.ink, false: colors.faint }} accessibilityLabel={`${m.name} bu danışanı görsün`} />
                </View>
              );
            })}
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1 },
  header: { ...inColumn(640), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.md, backgroundColor: colors.card, ...glass.card },
  h: { fontSize: 15, fontWeight: '600', color: colors.text },
  cap: { fontSize: 12, color: colors.muted },
  badge: { fontSize: 12, color: colors.ok, fontWeight: '600' },
  link: { fontSize: 13, fontWeight: '600', color: colors.ink },
});
