import React, { useEffect, useState } from 'react';
import { View, Text, Modal, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Cta, Second } from '../components/ui';
import { useAuth, authErrorText } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { errorText } from '../lib/errors';
import { isRecentLoginRequired, DELETE_GOOGLE_TITLE, DELETE_GOOGLE_READY, REENTER_GOOGLE } from '../lib/accountDelete';
import { askDelete, clearDeleteAsk, isGoogleVerified } from '../lib/googleVerify';

// Hesabı sil, son adım: şifresi olmayan (yalnız Google ile açılmış) hesap. Şifre yerine Google ile yeniden giriş istenir,
// aynı kişi olduğu denetlenir, silme ayrı bir dokunuştur. Web'de sayfa Google'a gider; dönünce HomeScreen bu pencereyi açar.
export default function GoogleDeleteDialog({ visible, userId, email, onClose, onDelete }: {
  visible: boolean; userId: string; email: string; onClose: () => void; onDelete: () => Promise<void>;
}) {
  const { signInGoogle } = useAuth();
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!visible) return;
    setNote(''); setBusy(false); setVerified(false);
    isGoogleVerified(userId).then(setVerified);
  }, [visible, userId]);

  const verify = async () => {
    setBusy(true); setNote('');
    try {
      await askDelete(userId);
      await signInGoogle();
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id === userId && await isGoogleVerified(userId)) { await clearDeleteAsk(); setVerified(true); }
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
      await onDelete();
    } catch (e) {
      setBusy(false);
      if (isRecentLoginRequired(e)) { setVerified(false); setNote(REENTER_GOOGLE); } else setNote(`Hesap silinemedi. ${errorText(e)}`);
    }
  };
  const close = () => { if (!busy) { clearDeleteAsk(); onClose(); } };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={styles.scrim}>
        <View style={styles.card} accessibilityRole="alert">
          <Text style={styles.title}>{verified ? 'Hesabını sil' : DELETE_GOOGLE_TITLE}</Text>
          {!!email && <Text style={styles.note} numberOfLines={1}>{email}</Text>}
          {verified && <Text style={styles.note}>{DELETE_GOOGLE_READY}</Text>}
          {!!note && <Text style={[styles.note, { color: colors.danger }]} accessibilityLiveRegion="polite">{note}</Text>}
          {verified
            ? <Cta label="Hesabı sil" onPress={erase} busy={busy} style={{ backgroundColor: colors.danger }} testID="google-delete" />
            : <Cta label="Google ile doğrula" onPress={verify} busy={busy} testID="google-verify" />}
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
