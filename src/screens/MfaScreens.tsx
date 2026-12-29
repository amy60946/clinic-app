// Girişte ikinci adım ekranları (ortak sozlesme/uzman-guvenligi.md §1). Kodlar ölçüme, günlüğe ya da hata bildirimine yazılmaz.
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SvgXml } from 'react-native-svg';
import { ADRES } from '../lib/adresler';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { mfaErrorText, newRecoveryCodes, startTotp, useRecoveryCode, verifyCode, type NewTotp } from '../lib/mfa';
import { cleanCode, cleanRecovery } from '../lib/mfaCore';
import { useLive } from '../lib/useLive';
import { track } from '../lib/track';
import { colors, glass } from '../theme';
import BottomSheet from '../components/BottomSheet';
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

export function MfaCodeScreen({ onDone, reset }: { onDone: () => void; reset?: boolean }) {
  const { signOut } = useAuth();
  const [recover, setRecover] = useState(false);
  if (recover) return <RecoverScreen onBack={() => setRecover(false)} reset={reset} />;
  return (
    <Layout title="Doğrulama kodu" subtitle="Doğrulama uygulamandaki 6 haneli kodu yaz." onBack={signOut}>
      <CodeForm label="Devam et" run={async (c) => { await verifyCode(c); track('mfa.code'); onDone(); }} />
      <LinkText onPress={() => setRecover(true)}>Doğrulama uygulamama erişemiyorum</LinkText>
    </Layout>
  );
}

function RecoverScreen({ onBack, reset }: { onBack: () => void; reset?: boolean }) {
  const [code, setCode, codeNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);
  const [note, setNote] = useState('');
  const submit = async () => {
    if (busyNow()) return;
    const c = cleanRecovery(codeNow());
    if (c.length < 10) return setNote('Kurtarma kodu 10 karakterdir.');
    setBusy(true); setNote('');
    try {
      await useRecoveryCode(c);
      track('mfa.recover');
      Alert.alert('Eski doğrulaman kaldırıldı', reset
        ? 'Şifreni yenilemek için yeni bir bağlantı iste. Girişte yeni doğrulamanı kurarsın.'
        : "Şifrenle yeniden gir. İstersen Hesap › Güvenlik'ten yeniden aç.");
      await supabase.auth.signOut({ scope: 'local' });
    } catch (e) { setNote(mfaErrorText(e)); } finally { setBusy(false); }
  };
  return (
    <Layout title="Kurtarma kodu" onBack={onBack}
      subtitle="Kurtarma kodlarından birini yaz. İki adımlı doğrulama kapanır ve bütün cihazlardan çıkış yapılır; şifrenle yeniden girersin.">
      <Input value={code} onChangeText={(t) => { setCode(t); setNote(''); }} placeholder="Kurtarma kodu" autoCapitalize="characters" autoCorrect={false}
        autoComplete="off" onSubmitEditing={submit} returnKeyType="done" testID="mfa-recovery" />
      {!!note && <Notice icon="alert-circle-outline" text={note} />}
      <Cta label="Kodu kullan" onPress={submit} busy={busy} />
      <Text style={styles.small}>{`Kurtarma kodun yoksa destek@${ADRES.eposta} adresine kayıtlı e-postandan yaz. Kimliğini doğruladıktan sonra yardımcı oluruz.`}</Text>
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

// Kodlar yalnız bir kez görünür: kendi penceresinde durur, "Kaydettim" denmeden hiçbir yoldan kapanmaz
export function RecoveryCodes({ onDone }: { onDone: () => void }) {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [note, setNote] = useState('');
  const [none, setNone] = useState(false);   // bu hesapta kurtarma kodu yok (sunucu ipucu admin_account): yeniden denemek işe yaramaz
  const load = useCallback(async () => {
    setNote('');
    try { setCodes(await newRecoveryCodes()); } catch (e) { setNone((e as { hint?: string } | null)?.hint === 'admin_account'); setNote(mfaErrorText(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const hold = () => {
    if (note) return false;
    if (codes) Alert.alert('Kodlarını kaydettin mi?', 'Bu pencere kapanınca kodlar bir daha gösterilmez.', [
      { text: 'Kodlara dön', style: 'cancel' }, { text: 'Kaydettim', onPress: onDone },
    ]);
    return true;
  };
  return (
    <BottomSheet title="Kurtarma kodları" onClose={onDone} holdClose={hold} testID="mfa-codes">
      <Text style={styles.small}>Telefonunu kaybedersen bu kodlardan biriyle girersin. Her kod bir kez kullanılır.</Text>
      {codes ? (
        <>
          <View style={styles.codes}>
            {codes.map((c) => <Text key={c} style={styles.code} selectable>{c}</Text>)}
          </View>
          <Text style={styles.small}>Telefonundan ayrı, güvenli bir yerde sakla. Bu pencere kapanınca bir daha gösterilmez.</Text>
          <Second label="Kopyala" onPress={() => { Clipboard.setStringAsync(codes.join('\n')).then(() => Alert.alert('Kopyalandı')); }} />
          <Cta label="Kaydettim" onPress={onDone} />
        </>
      ) : note ? (
        <>
          <Notice icon="alert-circle-outline" text={note} />
          {none ? <Cta label="Tamam" onPress={onDone} /> : <><Cta label="Tekrar dene" onPress={load} /><LinkText onPress={onDone}>Şimdilik geç, sonra al</LinkText></>}
        </>
      ) : <Cta label="Hazırlanıyor" onPress={() => {}} busy />}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: 14, lineHeight: 20, color: colors.muted },
  step: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 8 },
  // Kare kod koyu görünümde de beyaz zeminde: okuyucular ters renkte okuyamayabilir
  qr: { alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12 },
  codes: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.inset, borderRadius: 16, padding: 12 },
  code: { width: '50%', textAlign: 'center', paddingVertical: 8, fontSize: 16, color: colors.text, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
});
