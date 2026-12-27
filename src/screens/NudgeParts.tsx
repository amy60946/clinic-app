import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass } from '../theme';
import { Card, Toggle, SmallButton } from '../components/ui';
import { readServerTips, writeServerTips, nudgeDeviceOn, nudgesEnabled, setNudgesEnabled, devicePermission, enableNotifications, primerAnswered, type NudgePermission } from '../lib/nudges';
import { pushEnabled } from '../lib/notifications';
import { Modal } from '../components/KeyboardSpace';

// Hatırlatmaların iki arayüz parçası (uzaktan ayar bayrağı `lifecycle_nudges`; docs/arastirma/bildirim-benchmark.md M3, 5.9):
// izin açıklaması (ilk davetten sonra, sistem izin penceresinden önce) ve Ayarlar › Bildirimler.

export const PRIMER_TEXT = 'Aile daveti kabul ettiğinde ve ebeveyn bir kaydı tamamladığında haber verelim mi? Gece ve hafta sonu hatırlatma göndermeyiz.';
export const QUIET_TEXT = 'Hafta içi 08:30–19:00 dışında hatırlatma göndermeyiz.';
const DENIED = () => Alert.alert('İzin gerekli', 'Cihazın Ayarlar › Moyo Mercek › Bildirimler bölümünden izin ver, sonra tekrar dene.');

// İzin, yerinde: ne gönderileceğini söyler; "Bildirimleri aç" sistem izin penceresini açar, "Şimdi değil" kapatır
// (yeniden yalnız Ayarlar'dan sorulur). İki yanıt da kaydedilir, açıklama bir daha kendiliğinden çıkmaz.
export function NudgePrimer({ visible, userId, onClose }: { visible: boolean; userId: string; onClose: () => void }) {
  const answer = (allow: boolean) => {
    primerAnswered(userId);
    onClose();
    if (allow) enableNotifications();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => answer(false)}>
      <View style={styles.scrim}>
        <View style={styles.dialog} accessibilityRole="alert">
          <View style={styles.icon}><Ionicons name="notifications-outline" size={24} color={colors.ink} /></View>
          <Text style={styles.title}>Bildirimler</Text>
          <Text style={styles.text}>{PRIMER_TEXT}</Text>
          <Pressable onPress={() => answer(true)} accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}>
            <Text style={styles.primaryText}>Bildirimleri aç</Text>
          </Pressable>
          <Pressable onPress={() => answer(false)} accessibilityRole="button" style={({ pressed }) => [styles.later, pressed && { opacity: 0.7 }]}>
            <Text style={styles.laterText}>Şimdi değil</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// Web'de cihaz izni ve yerel kopya yok. Tercihi doğrudan sunucudan oku.
function ServerTips() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const load = async () => {
    setBusy(true);
    const value = await readServerTips();
    setOn(value);
    setFailed(value === null);
    setBusy(false);
  };
  useEffect(() => { void load(); }, []);
  const save = async (value: boolean) => {
    setBusy(true);
    const ok = await writeServerTips(value);
    if (ok) setOn(value);
    setFailed(!ok);
    setBusy(false);
  };
  return <Card style={{ gap: 10 }}>
    <View style={styles.row}>
      <Text style={styles.label}>Hatırlatmalar ve ipuçları</Text>
      {busy ? <Text style={styles.small}>Bekle…</Text> : on === null
        ? <SmallButton label="Yeniden dene" onPress={load} />
        : <Toggle value={on} onChange={save} />}
    </View>
    {failed && !busy && <Text style={styles.small}>{on === null ? 'Tercih yüklenemedi.' : 'Tercih kaydedilemedi. Yeniden dene.'}</Text>}
  </Card>;
}

export function NudgeSettings({ userId }: { userId: string }) {
  const [on, setOn] = useState(true);
  const [perm, setPerm] = useState<NudgePermission | null>(null);
  const [push, setPush] = useState(true);   // zildeki "Cihaza bildirim gönder" anahtarı
  useEffect(() => {
    if (!nudgeDeviceOn) return;
    let live = true;
    pushEnabled().then((v) => { if (live) setPush(v); }).catch(() => {});
    nudgesEnabled(userId).then((v) => { if (live) setOn(v); });
    devicePermission().then((v) => { if (live) setPerm(v); });
    return () => { live = false; };
  }, [userId]);
  if (!nudgeDeviceOn) return <ServerTips key={userId} />;
  const toggle = (v: boolean) => { setOn(v); setNudgesEnabled(userId, v); };
  const allow = async () => {
    if (perm === 'denied') return DENIED();
    primerAnswered(userId);
    const r = await enableNotifications();
    setPerm(r);
    if (r === 'granted') setPush(true);
    if (r === 'denied') DENIED();
  };
  return (
    <>
      <Text style={styles.section}>Bildirimler</Text>
      <Card style={{ gap: 10 }}>
        <View style={styles.row}>
          <Text style={styles.label}>Hatırlatmalar ve ipuçları</Text>
          <Toggle value={on} onChange={toggle} />
        </View>
        <Text style={styles.small}>{QUIET_TEXT}</Text>
        {perm !== null && (perm !== 'granted' || !push) && (
          <View style={styles.perm}>
            <Text style={[styles.small, { flex: 1 }]}>{perm === 'granted' ? 'Bu cihazda bildirimler kapalı; hatırlatmalar gelmez.' : 'Bu cihazda bildirim izni yok; hatırlatmalar gelmez.'}</Text>
            <SmallButton label="Bildirimleri aç" onPress={allow} />
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: colors.card, borderRadius: radius.md, padding: 20, alignItems: 'stretch' },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 12 },
  text: { fontSize: 14.5, lineHeight: 21, color: colors.text, textAlign: 'center', marginTop: 8 },
  primary: { height: 50, borderRadius: radius.md, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { color: colors.onInk, fontSize: 15, fontWeight: '700' },
  later: { height: 46, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  laterText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 28, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  perm: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 10 },
});
