import { useEffect, useState } from 'react';
import { View, Text, Alert, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Card, Toggle, SmallButton } from '../components/ui';
import { readServerTips, writeServerTips } from '../lib/nudges';
import { registerForPush, setPushEnabled } from '../lib/notifications';
import type { PushResult } from '../lib/notificationState';

// Hesap › Bildirimler (hatırlatmalar açıkken; lib/nudgeCore.ts): tercih sunucudan, cihazın bildirim izni yerinde.
export const QUIET_TEXT = 'Hafta içi 08:30–19:00 dışında hatırlatma göndermeyiz.';
const DENIED = () => Alert.alert('İzin gerekli', 'Cihazın Ayarlar › Leikki Mercek › Bildirimler bölümünden izin ver, sonra tekrar dene.');

export function NudgeSettings() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [push, setPush] = useState<PushResult | null>(null);   // bu cihaz bildirim alıyor mu (web'de 'unavailable')
  const load = async () => {
    setBusy(true);
    const value = await readServerTips();
    setOn(value);
    setFailed(value === null);
    setBusy(false);
  };
  useEffect(() => {
    void load();
    registerForPush({ prompt: false }).then(setPush).catch(() => {});
  }, []);
  const save = async (value: boolean) => {
    setBusy(true);
    const ok = await writeServerTips(value);
    if (ok) setOn(value);
    setFailed(!ok);
    setBusy(false);
  };
  const allow = async () => {
    const r = await setPushEnabled(true);
    setPush(r ?? null);
    if (r === 'denied') DENIED();
  };
  return (
    <>
      <Text style={styles.section}>Bildirimler</Text>
      <Card style={{ gap: 10 }}>
        <View style={styles.row}>
          <Text style={styles.label}>Hatırlatmalar ve ipuçları</Text>
          {busy ? <Text style={styles.small}>Bekle…</Text> : on === null
            ? <SmallButton label="Yeniden dene" onPress={load} />
            : <Toggle label="Hatırlatmalar ve ipuçları" value={on} onChange={save} />}
        </View>
        {failed && !busy && <Text style={styles.small}>{on === null ? 'Tercih yüklenemedi.' : 'Tercih kaydedilemedi. Yeniden dene.'}</Text>}
        <Text style={styles.small}>{QUIET_TEXT}</Text>
        {(push === 'off' || push === 'denied' || push === 'undetermined') && (
          <View style={styles.perm}>
            <Text style={[styles.small, { flex: 1 }]}>{push === 'off' ? 'Bu cihazda bildirimler kapalı; hatırlatmalar gelmez.' : 'Bu cihazda bildirim izni yok; hatırlatmalar gelmez.'}</Text>
            <SmallButton label="Bildirimleri aç" onPress={allow} />
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 28, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  perm: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 10 },
});
