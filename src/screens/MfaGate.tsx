// Girişte ikinci adım kapısı (ortak sozlesme/uzman-guvenligi.md §1). Kural sunucudadır; burası yalnız yol gösterir.
// Kapı açılmadan altındaki hiçbir ekran kurulmaz: ikinci adımsız oturumda klinik verisi boş döner, "klinik yok" sanılmasın.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { listTotp, mfaHeld, mfaState, onMfaRelease } from '../lib/mfa';
import { tokenAal, verifiedTotp } from '../lib/mfaCore';
import { saveLast } from '../lib/lock';
import { within } from '../lib/serial';
import { colors, pageBg } from '../theme';
import { Cta, LinkText } from '../components/ui';
import { Layout } from './AuthScreens';
import { MfaCodeScreen } from './MfaScreens';

const WAIT = 10_000;
type Gate = 'wait' | 'error' | 'code' | 'open';

// password: yeni şifre ekranının önü. Doğrulaması olan hesapta Supabase şifreyi ikinci adımsız değiştirmez, önce kod istenir.
export default function MfaGate({ mode = 'panel', children }: { mode?: 'panel' | 'password'; children: (o: { lock: boolean }) => React.ReactNode }) {
  const { session, signOut } = useAuth();
  const aal = tokenAal(session?.access_token);
  const uid = session?.user.id;
  const [gate, setGate] = useState<Gate>('wait');
  const [opened, setOpened] = useState(false);   // bir kez açıldıysa altındaki ekran sökülmez, yalnız örtülür
  const lock = useRef(false);
  const turn = useRef(0);
  const asked = useRef(false);                   // kod ekranı gösterildi

  const look = useCallback(async () => {
    if (mfaHeld()) return;
    const n = ++turn.current;
    const put = async (g: Gate) => {
      // Kod girmek de harekettir: uzun aradan sonra otomatik kilit hemen ardından kapanmasın
      if (g === 'open' && asked.current && uid) await saveLast(uid, Date.now());
      if (n !== turn.current) return;
      asked.current = g === 'code'; setGate(g); if (g === 'open') setOpened(true);
    };
    // Anahtar o an okunur: doğrulama az önce geçildiyse bu işlevin kurulduğu andaki değer eskidir
    // Anahtar okunamaz ya da ağ yanıt vermezse sonsuz bekleme değil, "Tekrar dene"
    const s = await within(supabase.auth.getSession().catch(() => null), WAIT, null);
    if (!s) return put('error');
    if (tokenAal(s.data.session?.access_token) === 'aal2') { lock.current = true; return put('open'); }
    if (mode === 'password') {
      const all = await within(listTotp().catch(() => null), WAIT, null);
      return put(!all ? 'error' : verifiedTotp(all).length ? 'code' : 'open');
    }
    const r = await within(mfaState(), WAIT, { kind: 'error' });
    if (r.kind === 'absent') return put('open');   // sunucu güncellemesi yok: bugünkü akış
    if (r.kind === 'error') return put('error');
    lock.current = true;
    // İki adımlı doğrulama isteğe bağlı (Oguz, 28 Aralık 2026): Hesap › Güvenlik'ten açan uzmandan kod istenir, açmayan bugünkü gibi girer
    put(r.state.ok ? 'open' : 'code');
  }, [mode, uid]);
  useEffect(() => { look(); }, [look, uid, aal]);
  useEffect(() => onMfaRelease(look), [look]);

  const retry = async () => { if (!opened) setGate('wait'); await look(); };   // açılmış ekran yanıt gelmeden görünmez
  const covered = gate !== 'open';
  return (
    <View style={{ flex: 1 }}>
      {opened && (
        <View style={covered && gate !== 'wait' ? { display: 'none' } : { flex: 1 }}>{children({ lock: lock.current })}</View>
      )}
      {covered && !(opened && gate === 'wait') && (
        gate === 'wait' ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', ...pageBg }}><ActivityIndicator color={colors.ink} /></View>
          : gate === 'code' ? <MfaCodeScreen reset={mode === 'password'} onDone={look} />
              : (
                <Layout title="Bağlantı kurulamadı" subtitle="Hesabının güvenlik durumu okunamadı. İnternet bağlantını kontrol edip yeniden dene.">
                  <Cta label="Tekrar dene" onPress={retry} />
                  <LinkText onPress={signOut}>Çıkış yap</LinkText>
                </Layout>
              )
      )}
    </View>
  );
}
