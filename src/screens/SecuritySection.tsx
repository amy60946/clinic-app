// Hesap › Güvenlik (ortak sozlesme/uzman-guvenligi.md §1.7 ve §2): doğrulama uygulamaları, kurtarma kodları, paylaşılan cihaz
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { colors, glass } from '../theme';
import { LinkText, Notice, Second } from '../components/ui';
import { Toggle } from '../components/Toggle';
import { listTotp, mfaErrorText, mfaState, removeTotp } from '../lib/mfa';
import { verifiedTotp, type MfaState } from '../lib/mfaCore';
import { readShared, saveShared } from '../lib/lock';
import { track } from '../lib/track';
import { RecoveryCodes, TotpSetup } from './MfaScreens';

type Totp = { id: string; created_at?: string };
const day = (t?: string) => (t ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

export default function SecuritySection() {
  const [state, setState] = useState<MfaState | null>(null);
  const [apps, setApps] = useState<Totp[]>([]);
  const [shared, setShared] = useState(false);
  const [note, setNote] = useState('');
  const [view, setView] = useState<'main' | 'add' | 'codes'>('main');
  const load = useCallback(async () => {
    setNote('');
    try {
      const [s, all, sh] = await Promise.all([mfaState(), listTotp(), readShared()]);
      if (s.kind !== 'state') throw new Error('Güvenlik bilgileri okunamadı.');
      setState(s.state); setApps(verifiedTotp(all) as Totp[]); setShared(sh);
    } catch (e) { setNote(mfaErrorText(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (view === 'add') return <View style={styles.gap}><TotpSetup onDone={() => { track('mfa.add'); setView('main'); load(); }} /><LinkText onPress={() => setView('main')}>Vazgeç</LinkText></View>;
  if (view === 'codes') return <View style={styles.gap}><RecoveryCodes onDone={() => { setView('main'); load(); }} /></View>;
  if (note) return <View style={styles.gap}><Notice icon="alert-circle-outline" text={note} /><Second label="Tekrar dene" onPress={load} /></View>;
  if (!state) return null;

  const remove = (f: Totp) => Alert.alert('Doğrulama uygulaması kaldırılsın mı?', 'Bu uygulamanın kodları artık geçmez.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Kaldır', style: 'destructive', onPress: async () => { try { await removeTotp(f.id); track('mfa.remove'); await load(); } catch (e) { Alert.alert('Kaldırılamadı', mfaErrorText(e)); } } },
  ]);
  const renew = () => Alert.alert('Yeni kurtarma kodları alınsın mı?', 'Eski kodların geçersiz olur.', [
    { text: 'Vazgeç', style: 'cancel' }, { text: 'Yeni kod al', onPress: () => setView('codes') },
  ]);
  const share = async (on: boolean) => { setShared(on); await saveShared(on).catch(() => setShared(!on)); track('lock.shared', { on }); };
  return (
    <View style={styles.gap}>
      {(state.required || apps.length > 0) && (
        <View style={styles.card}>
          <Text style={styles.title}>Girişte doğrulama kodu</Text>
          {apps.map((f, i) => (
            <View key={f.id} style={styles.row}>
              <Text style={styles.text}>{`Doğrulama uygulaması ${i + 1}${f.created_at ? ` · ${day(f.created_at)}` : ''}`}</Text>
              {/* Kural açıkken son doğrulama kaldırılamaz */}
              {(apps.length > 1 || !state.required) && <LinkText onPress={() => remove(f)}>Kaldır</LinkText>}
            </View>
          ))}
          <Text style={styles.small}>Telefonunu değiştirmeden önce ikinci bir doğrulama uygulaması ekle.</Text>
          <Second label="Doğrulama uygulaması ekle" onPress={() => setView('add')} />
          <Text style={styles.small}>{state.recoveryLeft ? `Kullanılmamış ${state.recoveryLeft} kurtarma kodun var.` : 'Kurtarma kodun yok.'}</Text>
          <Second label="Yeni kurtarma kodu al" onPress={state.recoveryLeft ? renew : () => setView('codes')} />
        </View>
      )}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={[styles.title, { flex: 1 }]}>Bu cihazı başkaları da kullanıyor</Text>
          <Toggle value={shared} onValueChange={share} accessibilityLabel="Bu cihazı başkaları da kullanıyor" />
        </View>
        <Text style={styles.small}>{shared
          ? `Leikki Mercek 2 dakika kullanılmayınca kilitlenir.${apps.length ? ' Yalnız doğrulama koduyla açılır.' : ''}`
          : `Leikki Mercek 5 dakika kullanılmayınca kilitlenir.${Platform.OS === 'web' ? '' : ' Cihazının kilidiyle açılır.'}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 10, ...glass.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  text: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  small: { fontSize: 14, lineHeight: 20, color: colors.muted },
});
