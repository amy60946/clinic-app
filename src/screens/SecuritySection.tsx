// Hesap › Güvenlik (ortak sozlesme/uzman-guvenligi.md §1.7 ve §2): doğrulama uygulamaları, otomatik kilit
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { colors, glass } from '../theme';
import { LinkText, Notice, Second } from '../components/ui';
import { Toggle } from '../components/Toggle';
import { listTotp, mfaErrorText, mfaState, removeTotp } from '../lib/mfa';
import { verifiedTotp, type MfaState } from '../lib/mfaCore';
import { hasPassword } from '../lib/accountKind';
import { useAuth } from '../lib/auth';
import { deviceUnlock, hasDeviceLock, readLock, saveLock } from '../lib/lock';
import { track } from '../lib/track';
import { LOST_MAIL, TotpSetup } from './MfaScreens';

type Totp = { id: string; created_at?: string };
const day = (t?: string) => (t ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

export default function SecuritySection() {
  const { session } = useAuth();
  const web = Platform.OS === 'web', busy = useRef(false);
  const [state, setState] = useState<MfaState | null>(null);
  const [apps, setApps] = useState<Totp[]>([]);
  const [lock, setLock] = useState(false);
  const [note, setNote] = useState('');
  const [view, setView] = useState<'main' | 'add'>('main');
  const load = useCallback(async () => {
    setNote('');
    try {
      const [s, all, on, dev] = await Promise.all([mfaState(), listTotp(), readLock(), web || hasDeviceLock()]);
      if (s.kind !== 'state') throw new Error('Güvenlik bilgileri okunamadı.');
      setState(s.state); setApps(verifiedTotp(all) as Totp[]); setLock(on && dev);
    } catch (e) { setNote(mfaErrorText(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (view === 'add') return <View style={styles.gap}><TotpSetup onDone={() => { track(apps.length ? 'mfa.add' : 'mfa.setup'); setView('main'); load(); }} /><LinkText onPress={() => setView('main')}>Vazgeç</LinkText></View>;
  if (note) return <View style={styles.gap}><Notice icon="alert-circle-outline" text={note} /><Second label="Tekrar dene" onPress={load} /></View>;
  if (!state) return null;

  const remove = (f: Totp) => Alert.alert(
    apps.length > 1 ? 'Doğrulama uygulaması kaldırılsın mı?' : 'İki adımlı doğrulama kapansın mı?',
    apps.length > 1 ? 'Bu uygulamanın kodları artık geçmez.' : 'Yeni girişlerde yalnız şifren sorulur.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: apps.length > 1 ? 'Kaldır' : 'Kapat', style: 'destructive', onPress: async () => { try { await removeTotp(f.id); track('mfa.remove'); await load(); } catch (e) { Alert.alert('Kaldırılamadı', mfaErrorText(e)); } } },
  ]);
  // Telefonda açarken de kapatırken de cihazın kilidi sorulur: Face ID izni burada istenir, telefonu eline alan başkası kapatamaz
  const change = async (on: boolean) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = web ? 'ok' : await deviceUnlock(on ? 'Otomatik kilidi aç' : 'Otomatik kilidi kapat');
      if (r === 'none') return Alert.alert('Cihazının ekran kilidi kurulu değil', 'Önce cihazının ayarlarından bir şifre, yüz ya da parmak izi kur.');
      if (r !== 'ok') return;
      await saveLock(on); setLock(on); track('lock.setting', { on });
    } catch { Alert.alert('Kaydedilemedi', 'Yeniden dene.'); } finally { busy.current = false; }
  };
  const opens = !web ? (Platform.OS === 'ios' ? 'Face ID, Touch ID ya da cihazının şifresiyle açılır.' : 'Parmak izin, yüzün ya da cihazının şifresiyle açılır.')
    : apps.length ? 'Doğrulama koduyla açılır.' : hasPassword(session?.user) ? 'Şifrenle açılır.' : 'Açmak için yeniden giriş yaparsın.';
  return (
    <View style={styles.gap}>
      {(state.offer || apps.length > 0) && (
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={[styles.title, { flex: 1 }]}>İki adımlı doğrulama</Text>
          <Text style={styles.small}>{apps.length ? 'Açık' : 'Kapalı'}</Text>
        </View>
        {!apps.length ? (
          <>
            <Text style={styles.small}>Girişte şifrenden sonra telefonundaki doğrulama uygulamasından 6 haneli bir kod istenir. Şifren başkasının eline geçse bile danışanlarının kayıtları kapalı kalır.</Text>
            <Second label="Aç" onPress={() => setView('add')} />
          </>
        ) : (
          <>
            {apps.map((f, i) => (
              <View key={f.id} style={styles.row}>
                <Text style={styles.text}>{`Doğrulama uygulaması ${i + 1}${f.created_at ? ` · ${day(f.created_at)}` : ''}`}</Text>
                {apps.length > 1 && <LinkText onPress={() => remove(f)}>Kaldır</LinkText>}
              </View>
            ))}
            <Second label="Doğrulama uygulaması ekle" onPress={() => setView('add')} />
            <Text style={styles.text}>Telefonunu kaybedersen</Text>
            <Text style={styles.small}>{`Başka bir cihazına da doğrulama uygulaması eklersen oradaki kodla girersin. Eklemediysen ${LOST_MAIL} adresine kayıtlı e-postandan yaz.`}</Text>
            {apps.length === 1 && <LinkText onPress={() => remove(apps[0])}>İki adımlı doğrulamayı kapat</LinkText>}
          </>
        )}
      </View>
      )}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={[styles.title, { flex: 1 }]}>Otomatik kilit</Text>
          <Toggle value={lock} onValueChange={change} accessibilityLabel="Otomatik kilit" />
        </View>
        <Text style={styles.small}>{`Açıkken Leikki Uzman 5 dakika kullanılmayınca kilitlenir. ${opens}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12, marginTop: 8 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 10, ...glass.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  text: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  small: { fontSize: 14, lineHeight: 20, color: colors.muted },
});
