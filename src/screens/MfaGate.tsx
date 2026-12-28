// Girişte ikinci adım kapısı (ortak sozlesme/uzman-guvenligi.md §1). Kural sunucudadır; burası yalnız yol gösterir.
// Kapı açılmadan altındaki hiçbir ekran kurulmaz: ikinci adımsız oturumda klinik verisi boş döner, "klinik yok" sanılmasın.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { listTotp, mfaHeld, mfaState, onMfaRelease } from '../lib/mfa';
import { tokenAal, verifiedTotp } from '../lib/mfaCore';
import { colors, pageBg } from '../theme';
import { Cta, LinkText } from '../components/ui';
import { Layout } from './AuthScreens';
import { MfaCodeScreen, MfaSetupScreen } from './MfaScreens';

type Gate = 'wait' | 'error' | 'code' | 'setup' | 'open';

// password: yeni şifre ekranının önü. Doğrulaması olan hesapta Supabase şifreyi ikinci adımsız değiştirmez, önce kod istenir.
export default function MfaGate({ mode = 'panel', children }: { mode?: 'panel' | 'password'; children: (o: { lock: boolean }) => React.ReactNode }) {
  const { session, signOut } = useAuth();
  const aal = tokenAal(session?.access_token);
  const uid = session?.user.id;
  const [gate, setGate] = useState<Gate>('wait');
  const [opened, setOpened] = useState(false);   // bir kez açıldıysa altındaki ekran sökülmez, yalnız örtülür
  const lock = useRef(false);
  const setup = useRef(false);                   // kurulum ekranı açık: kurtarma kodları "Kaydettim" denmeden kapı kendiliğinden açılmaz
  const turn = useRef(0);

  const look = useCallback(async () => {
    if (setup.current || mfaHeld()) return;
    const n = ++turn.current;
    const put = (g: Gate) => { if (n !== turn.current || setup.current) return; setup.current = g === 'setup'; setGate(g); if (g === 'open') setOpened(true); };
    // Anahtar o an okunur: doğrulama az önce geçildiyse bu işlevin kurulduğu andaki değer eskidir
    const { data } = await supabase.auth.getSession();
    if (tokenAal(data.session?.access_token) === 'aal2') { lock.current = true; return put('open'); }
    if (mode === 'password') {
      try { return put(verifiedTotp(await listTotp()).length ? 'code' : 'open'); } catch { return put('error'); }
    }
    const r = await mfaState();
    if (r.kind === 'absent') return put('open');   // sunucu güncellemesi yok: bugünkü akış
    if (r.kind === 'error') return put('error');
    lock.current = true;
    if (r.state.ok) return put('open');
    try { put(verifiedTotp(await listTotp()).length ? 'code' : 'setup'); } catch { put('error'); }
  }, [mode]);
  useEffect(() => { look(); }, [look, uid, aal]);
  useEffect(() => onMfaRelease(look), [look]);

  const retry = async () => { setGate('wait'); await look(); };
  const covered = gate !== 'open';
  return (
    <View style={{ flex: 1 }}>
      {opened && (
        <View style={covered && gate !== 'wait' ? { display: 'none' } : { flex: 1 }}>{children({ lock: lock.current })}</View>
      )}
      {covered && !(opened && gate === 'wait') && (
        gate === 'wait' ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', ...pageBg }}><ActivityIndicator color={colors.ink} /></View>
          : gate === 'code' ? <MfaCodeScreen reset={mode === 'password'} onDone={look} />
            : gate === 'setup' ? <MfaSetupScreen onDone={() => { setup.current = false; retry(); }} />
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
