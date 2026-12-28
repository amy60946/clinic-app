// Hesap › Şifre değiştir (ortak sozlesme/akislar.md 31; kullanıcı kararı 14 Aralık 2026). Mevcut şifre + yeni şifre (iki kez);
// başarıda öteki cihazların oturumu kapanır, bu cihazda sürer; Supabase "Şifren değişti" e-postasını gönderir.
import React, { useState } from 'react';
import { View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Label, Input, SmallButton } from '../components/ui';
import { mfaErrorText, verifyCode } from '../lib/mfa';
import { CodeInput } from './MfaScreens';
import { useAuth, authErrorText } from '../lib/auth';
import { PASSWORD_CHANGED, WEAK_PASSWORD_RULE } from '../lib/authErrors';
import { tap } from '../lib/haptics';
import { track } from '../lib/track';
import { useLive } from '../lib/useLive';
import { useFieldChain } from '../lib/fieldChain';

const MIN_PASSWORD = 8;

export default function PasswordChange({ email }: { email: string }) {
  const field = useFieldChain();
  const { changePassword, sendPasswordReset } = useAuth();
  const [current, setCurrent, currentNow] = useLive('');
  const [next, setNext, nextNow] = useLive('');
  const [again, setAgain, againNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode, codeNow] = useLive('');

  const save = async () => {
    if (busyNow()) return;
    const [old, fresh] = [currentNow(), nextNow()];
    if (!old) return Alert.alert('Mevcut şifreni yaz.');
    if (fresh.length < MIN_PASSWORD) return Alert.alert(WEAK_PASSWORD_RULE);
    if (fresh !== againNow()) return Alert.alert('Şifreler aynı değil.');
    if (needCode && codeNow().length < 6) return Alert.alert('6 haneli doğrulama kodunu yaz.');
    tap();
    setBusy(true);
    try {
      if (needCode) { await verifyCode(codeNow()); setNeedCode(false); }
      await changePassword(old, fresh);
      setCurrent(''); setNext(''); setAgain('');
      track('settings.password');
      Alert.alert(PASSWORD_CHANGED);
    } catch (e) {
      // Doğrulaması olan hesapta sunucu şifreyi kodsuz değiştirmez: kod aynı formda istenir
      if ((e as { code?: string } | null)?.code === 'insufficient_aal') { setNeedCode(true); setCode(''); Alert.alert('Doğrulama kodu gerekli', 'Doğrulama uygulamandaki 6 haneli kodu yaz.'); }
      else Alert.alert('Şifre değişmedi', mfaErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const forgot = () => {
    if (!email) return;
    Alert.alert('Şifre yenileme bağlantısı', `Bağlantı ${email} adresine gitsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Gönder', onPress: async () => {
          try {
            await sendPasswordReset(email);
            Alert.alert('Bağlantı gönderildi', 'E-postandaki bağlantıyla yeni şifreni belirle.');
          } catch (e) {
            Alert.alert('Bağlantı gönderilemedi', authErrorText(e));
          }
        },
      },
    ]);
  };

  return (
    <>
      <Label>Mevcut şifre</Label>
      <Input {...field(0)} value={current} onChangeText={setCurrent} placeholder="Mevcut şifren" secure
        autoComplete="current-password" textContentType="password" testID="password-current" />
      <Label>Yeni şifre</Label>
      <Input {...field(1)} value={next} onChangeText={setNext} placeholder={`En az ${MIN_PASSWORD} karakter, harf ve rakam`} secure
        autoComplete="new-password" textContentType="newPassword" testID="password-new" />
      <Label>Yeni şifre (tekrar)</Label>
      <Input value={again} onChangeText={setAgain} placeholder="Yeni şifre (tekrar)" secure
        autoComplete="new-password" textContentType="newPassword" {...field(2, save)} testID="password-again" />
      {needCode && <CodeInput value={code} onChange={setCode} onDone={save} />}
      <Text style={[styles.small, { marginTop: 8 }]}>Şifren değişince öteki cihazlardaki oturumların kapanır, bu cihazda devam edersin.</Text>
      <View style={{ alignItems: 'flex-start', marginTop: 10 }}>
        <SmallButton label="Kaydet" onPress={save} busy={busy} />
      </View>
      {!!email && (
        <Pressable onPress={forgot} hitSlop={8} accessibilityRole="button" style={styles.forgot}>
          <Text style={styles.link}>Şifreni mi unuttun?</Text>
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 17 },
  forgot: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 8 },
  link: { fontSize: 14, color: colors.ink, fontWeight: '600', textDecorationLine: 'underline' },
});
