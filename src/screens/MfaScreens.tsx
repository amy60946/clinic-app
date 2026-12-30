// Girişte ikinci adım ekranları (ortak sozlesme/uzman-guvenligi.md §1). Kodlar ölçüme, günlüğe ya da hata bildirimine yazılmaz.
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SvgXml } from 'react-native-svg';
import { ADRES } from '../lib/adresler';
import { useAuth } from '../lib/auth';
import { mfaErrorText, startTotp, verifyCode, type NewTotp } from '../lib/mfa';
import { cleanCode } from '../lib/mfaCore';
import { useLive } from '../lib/useLive';
import { track } from '../lib/track';
import { colors } from '../theme';
import { Cta, Input, LinkText, Notice, Second } from '../components/ui';
import { Layout } from './AuthScreens';

export function CodeInput({ value, onChange, onDone, inset }: { value: string; onChange: (t: string) => void; onDone: () => void; inset?: boolean }) {
  return (
    <Input inset={inset} value={value} onChangeText={(t) => onChange(cleanCode(t))} placeholder="6 haneli kod" accessibilityLabel="6 haneli doğrulama kodu" keyboardType="number-pad" inputMode="numeric"
      autoComplete="one-time-code" textContentType="oneTimeCode" autoCorrect={false} onSubmitEditing={onDone} returnKeyType="done" testID="mfa-code" />
  );
}

// Kod alanı + düğme: giriş, kurulum ve Hesap › Güvenlik aynı parçayı kullanır
export function CodeForm({ label, run }: { label: string; run: (code: string) => Promise<void> }) {
  const [code, setCode, codeNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);
  const [note, setNote] = useState('');
  const submit = async () => {
    if (busyNow()) return;
    if (codeNow().length < 6) return setNote('6 haneli kodu yaz.');
    setBusy(true); setNote('');
    try { await run(codeNow()); } catch (e) { setCode(''); setNote(mfaErrorText(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <CodeInput value={code} onChange={(t) => { setCode(t); setNote(''); }} onDone={submit} />
      {!!note && <Notice icon="alert-circle-outline" text={note} />}
      <Cta label={label} onPress={submit} busy={busy} />
    </>
  );
}

export function MfaCodeScreen({ onDone }: { onDone: () => void }) {
  const { signOut } = useAuth();
  const [lost, setLost] = useState(false);
  if (lost) return <LostScreen onBack={() => setLost(false)} />;
  return (
    <Layout title="Doğrulama kodu" subtitle="Doğrulama uygulamandaki 6 haneli kodu yaz." onBack={signOut}>
      <CodeForm label="Devam et" run={async (c) => { await verifyCode(c); track('mfa.code'); onDone(); }} />
      <LinkText onPress={() => setLost(true)}>Doğrulama uygulamama erişemiyorum</LinkText>
    </Layout>
  );
}

// Kurtarma kodu yok (Oguz, 30 Aralık 2026): telefonunu kaybeden desteğe yazar, kimliği doğrulanınca panelden kapatılır
export const LOST_MAIL = `destek@${ADRES.eposta}`;
function LostScreen({ onBack }: { onBack: () => void }) {
  return (
    <Layout title="Uygulamana erişemiyor musun?" onBack={onBack}
      subtitle={`${LOST_MAIL} adresine kayıtlı e-postandan yaz. Kimliğini doğruladıktan sonra yardımcı oluruz.`}>
      <Text style={styles.small}>Başka bir cihazına da doğrulama uygulaması eklediysen oradaki kodla girebilirsin.</Text>
      <Cta label="E-posta yaz" onPress={() => { track('mfa.lost');
        Linking.openURL(`mailto:${LOST_MAIL}?subject=${encodeURIComponent('Doğrulama uygulamama erişemiyorum')}`).catch(() => Alert.alert('E-posta uygulaması açılamadı', `${LOST_MAIL} adresine yazabilirsin.`)); }} />
    </Layout>
  );
}

// Doğrulama uygulamasını tanıtma: aynı telefonda düğmeyle, ikinci cihazda kare kodla
export function TotpSetup({ onDone }: { onDone: () => Promise<void> | void }) {
  const [totp, setTotp] = useState<NewTotp | null>(null);
  const [note, setNote] = useState('');
  const load = useCallback(async () => {
    setNote('');
    try { setTotp(await startTotp()); } catch (e) { setNote(mfaErrorText(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!totp) return note
    ? <><Notice icon="alert-circle-outline" text={note} /><Cta label="Tekrar dene" onPress={load} /></>
    : <Cta label="Hazırlanıyor" onPress={() => {}} busy />;
  const copy = () => { Clipboard.setStringAsync(totp.secret).then(() => Alert.alert('Kopyalandı', 'Doğrulama uygulamanda "kurulum anahtarı gir" seçeneğine yapıştır.')); };
  const openApp = () => Linking.openURL(totp.uri).catch(() => Alert.alert('Doğrulama uygulaması bulunamadı',
    Platform.OS === 'android' ? 'Google Authenticator yükleyip yeniden dene.' : 'Anahtarı kopyalayıp doğrulama uygulamana ekle.'));
  const phone = Platform.OS !== 'web';
  return (
    <>
      <Text style={styles.step}>1. Doğrulama uygulamana ekle</Text>
      {phone && <Cta label="Doğrulama uygulamasında aç" onPress={openApp} />}
      <Text style={styles.small}>{phone ? 'Doğrulama uygulaman başka bir telefondaysa bu kareyi onunla okut.' : 'Telefonundaki doğrulama uygulamasıyla bu kareyi okut.'}</Text>
      <View style={styles.qr} accessible accessibilityRole="image" accessibilityLabel="Doğrulama uygulamasıyla okutulacak kare kod">
        <SvgXml xml={totp.svg} width={176} height={176} />
      </View>
      <Second label="Anahtarı kopyala" onPress={copy} />
      <Text style={styles.small}>Telefonunda doğrulama uygulaması yoksa: iPhone'da Parolalar uygulaması bu işi yapar. Android'de Google Authenticator yükleyebilirsin.</Text>
      <Text style={styles.step}>2. Uygulamadaki 6 haneli kodu yaz</Text>
      <CodeForm label="Doğrula" run={async (c) => { await verifyCode(c, totp.id); await onDone(); }} />
    </>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: 14, lineHeight: 20, color: colors.muted },
  step: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 8 },
  // Kare kod koyu görünümde de beyaz zeminde: okuyucular ters renkte okuyamayabilir
  qr: { alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12 },
});
