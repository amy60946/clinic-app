import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { deleteCode, hasTotp, holdMfa, mfaErrorText } from '../lib/mfa';
import { useLive } from '../lib/useLive';
import { CodeInput } from './MfaScreens';
import { colors } from '../theme';
import { Cta, Second } from '../components/ui';
import { useAuth, authErrorText } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { errorText } from '../lib/errors';
import { isRecentLoginRequired, isCodeRequired, DELETE_CODE, DELETE_SOCIAL_TITLE, DELETE_SOCIAL_READY, REENTER_SOCIAL } from '../lib/accountDelete';
import { askDelete, clearDeleteAsk, isSocialVerified, onSocialDone } from '../lib/socialVerify';
import { Modal } from '../components/KeyboardSpace';

// Hesabı sil, son adım: Google ya da Apple ile açılmış hesap. Şifre yerine aynı yoldan yeniden giriş istenir,
// aynı kişi olduğu denetlenir, silme ayrı bir dokunuştur. Web'de sayfa Google'a gider; dönünce HomeScreen bu pencereyi açar.
export default function SocialDeleteDialog({ visible, userId, email, apple, onClose, onDelete }: {
  visible: boolean; userId: string; email: string; onClose: () => void;
  apple: boolean;   // Apple ile açılmış hesap, iPhone / iPad'de: dönen kodla Apple izni de kaldırılır
  onDelete: (appleCode?: string) => Promise<void>;
}) {
  const { signInGoogle, signInApple } = useAuth();
  useEffect(() => (visible ? holdMfa() : undefined), [visible]);   // yeniden giriş oturumu birinci adıma düşürür; kapı pencere kapanınca bakar
  const code = useRef('');
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [mfa, setMfa, mfaNow] = useLive('');
  useEffect(() => { if (visible) { setMfa(''); hasTotp().then(setNeedCode, () => {}); } }, [visible]);
  useEffect(() => {
    if (!visible) return;
    setNote(''); setBusy(false); setVerified(false); code.current = '';
    // Apple'da kod yalnız bu pencerede alınır, önceki doğrulama yetmez
    if (apple) return;
    const check = () => { isSocialVerified(userId).then(setVerified); };
    check();
    return onSocialDone(check);
  }, [visible, userId, apple]);

  const verify = async () => {
    setBusy(true); setNote('');
    try {
      await askDelete(userId);
      if (apple) code.current = (await signInApple())?.code ?? '';
      else await signInGoogle();
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id === userId && await isSocialVerified(userId)) setVerified(true);
    } catch (e) {
      await clearDeleteAsk();
      setNote(authErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  const erase = async () => {
    setBusy(true); setNote('');
    try {
      // Pencere uzun süre açık kaldıysa doğrulama eskimiştir
      if (!(await isSocialVerified(userId))) { setBusy(false); setVerified(false); setNote(REENTER_SOCIAL); return; }
      try { await deleteCode(mfaNow()); } catch (e) {
        setBusy(false); setMfa('');
        if (isCodeRequired(e)) { setNeedCode(true); setNote(DELETE_CODE); } else setNote(mfaErrorText(e));
        return;
      }
      await onDelete(code.current || undefined);
      await clearDeleteAsk();
    } catch (e) {
      setBusy(false);
      if (isCodeRequired(e)) { setNeedCode(true); setMfa(''); setNote(DELETE_CODE); }
      else if (isRecentLoginRequired(e)) { setVerified(false); setNote(REENTER_SOCIAL); } else setNote(`Hesap silinemedi. ${errorText(e)}`);
    }
  };
  const close = () => { if (!busy) { clearDeleteAsk(); onClose(); } };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={styles.scrim}>
        <View style={styles.card} accessibilityRole="alert">
          <Text style={styles.title}>{verified ? 'Hesabını sil' : DELETE_SOCIAL_TITLE}</Text>
          {!!email && <Text style={styles.note} numberOfLines={1}>{email}</Text>}
          {verified && <Text style={styles.note}>{DELETE_SOCIAL_READY}</Text>}
          {verified && needCode && <CodeInput inset value={mfa} onChange={(t) => { setMfa(t); setNote(''); }} onDone={erase} />}
          {!!note && <Text style={[styles.note, { color: colors.danger }]} accessibilityLiveRegion="polite">{note}</Text>}
          {verified
            ? <Cta label="Hesabı sil" onPress={erase} busy={busy} style={{ backgroundColor: colors.danger }} testID="social-delete" />
            : <Cta label={apple ? 'Apple ile doğrula' : 'Google ile doğrula'} onPress={verify} busy={busy} testID="social-verify" />}
          <Second label="Vazgeç" onPress={close} disabled={busy} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 400, backgroundColor: colors.card, borderRadius: 16, padding: 20, gap: 12 },
  title: { fontSize: 18, fontWeight: '700', color: colors.ink, lineHeight: 24 },
  note: { fontSize: 13, lineHeight: 18, color: colors.text },
});
