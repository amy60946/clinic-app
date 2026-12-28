// Otomatik kilit (ortak sozlesme/uzman-guvenligi.md §2): süre dolunca alttaki ekran görünmez olur ama kapanmaz (yarım not kaybolmaz).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Platform, View } from 'react-native';
import { useAuth, authErrorText } from '../lib/auth';
import { isWrongPassword } from '../lib/authErrors';
import { hasPassword } from '../lib/accountKind';
import { checkPassword } from '../lib/supabase';
import { lockState, unlockWays, type UnlockWays } from '../lib/lockCore';
import { deviceUnlock, forgetLast, hasDeviceLock, mediaOn, onShared, readLast, readShared, saveLast, setTouch } from '../lib/lock';
import { listTotp, mfaErrorText, verifyCode } from '../lib/mfa';
import { cleanCode, verifiedTotp } from '../lib/mfaCore';
import { noResponse } from '../lib/oneTimeFetch';
import { track } from '../lib/track';
import { useLive } from '../lib/useLive';
import { Cta, Input, LinkText, Notice, Second } from '../components/ui';
import TopLayer from '../components/TopLayer';
import { CodeInput } from './MfaScreens';
import { Layout } from './AuthScreens';

const TICK = 5_000;
const SAVE = 15_000;

export default function LockGate({ children }: { children: React.ReactNode }) {
  const { session, signOut } = useAuth();
  const uid = session!.user.id;
  const [ready, setReady] = useState(false);
  const [locked, setLockedState] = useState(false);
  const lockedNow = useRef(false);
  const last = useRef(Date.now());
  const saved = useRef(0);
  const shared = useRef(false);
  const out = useRef(false);

  const setLocked = useCallback((v: boolean) => {
    if (lockedNow.current === v) return;
    lockedNow.current = v; setLockedState(v);
    track(v ? 'lock.on' : 'lock.off');
  }, []);
  const touch = useCallback(() => {
    if (lockedNow.current) return;
    last.current = Date.now();
    if (last.current - saved.current > SAVE) { saved.current = last.current; saveLast(uid, last.current); }
  }, [uid]);
  const check = useCallback(async () => {
    if (!lockedNow.current && mediaOn()) return touch();
    if (!lockedNow.current && lockState(Date.now(), last.current, shared.current) === 'open') return;
    // Başka sekmede çalışılıyor olabilir: kilitlemeden önce ortak kayda bakılır
    const stored = await readLast(uid);
    if (stored && stored > last.current) last.current = stored;
    const s = lockState(Date.now(), last.current, shared.current);
    if (s === 'expired' && !out.current) { out.current = true; await forgetLast(uid); await signOut(); return; }
    setLocked(s !== 'open');
  }, [uid, touch, signOut, setLocked]);

  useEffect(() => {
    let live = true;
    (async () => {
      const [at, sh] = await Promise.all([readLast(uid), readShared()]);
      if (!live) return;
      shared.current = sh;
      // Yeni girişte (ikinci adım az önce geçildiyse de) süre şimdiden başlar; yoksa saklanan son hareketten
      const signedIn = Date.parse(session!.user.last_sign_in_at ?? '');
      last.current = Math.max(at ?? Date.now(), Number.isFinite(signedIn) && signedIn <= Date.now() ? signedIn : 0);
      if (at === null) saveLast(uid, last.current);
      await check();
      if (live) setReady(true);
    })();
    const off = onShared((v) => { shared.current = v; });
    setTouch(touch);
    const t = setInterval(() => { if (AppState.currentState !== 'background') check(); }, TICK);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
      else if (!lockedNow.current) saveLast(uid, last.current);
    });
    let offWeb = () => {};
    if (Platform.OS === 'web') {
      const ev = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'] as const;
      // Süre dolmuşken gelen ilk hareket kilidi atlatmasın: önce saate bakılır
      const on = () => (lockState(Date.now(), last.current, shared.current) === 'open' ? touch() : void check());
      ev.forEach((e) => window.addEventListener(e, on, { capture: true, passive: true }));
      offWeb = () => ev.forEach((e) => window.removeEventListener(e, on, { capture: true }));
    }
    return () => { live = false; off(); setTouch(() => {}); clearInterval(t); sub.remove(); offWeb(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const unlock = () => { last.current = Date.now(); saved.current = last.current; saveLast(uid, last.current); setLocked(false); };
  const active = () => { if (lockState(Date.now(), last.current, shared.current) === 'open') touch(); else check(); return false; };
  if (!ready) return null;
  // Klavyeyle yazmak da harekettir (dokunma sayılmaz): değişiklik olayı köke kadar gelir
  const typing = Platform.OS === 'web' ? {} : { onChangeCapture: active, onKeyPressCapture: active };
  return (
    <View style={{ flex: 1 }} onStartShouldSetResponderCapture={Platform.OS === 'web' ? undefined : active}
      onMoveShouldSetResponderCapture={Platform.OS === 'web' ? undefined : active} {...typing}>
      <View style={{ flex: 1 }} accessibilityElementsHidden={locked} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {locked && <TopLayer><LockScreen onOpen={unlock} onSignOut={async () => { await forgetLast(uid); await signOut(); }} /></TopLayer>}
    </View>
  );
}

function LockScreen({ onOpen, onSignOut }: { onOpen: () => void; onSignOut: () => void }) {
  const { session } = useAuth();
  const [ways, setWays] = useState<UnlockWays | null>(null);
  const [offline, setOffline] = useState(false);
  const [value, setValue, valueNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);
  const [note, setNote] = useState('');
  const [leaving, setLeaving] = useState(false);   // onay ekranın içinde: kilitliyken ayrı uyarı penceresi açılmaz
  const asked = useRef(false);

  const device = useCallback(async () => {
    if (busyNow()) return;
    setBusy(true);
    const ok = await deviceUnlock();
    setBusy(false);
    if (ok) onOpen();
  }, [busyNow, setBusy, onOpen]);
  const load = useCallback(async () => {
    Keyboard.dismiss();   // alttaki alan odakta kalırsa kilitliyken yazılan oraya gider ve klavye önerisi yazıyı gösterir
    setOffline(false);
    const [deviceLock, shared] = await Promise.all([hasDeviceLock(), readShared()]);
    const web = Platform.OS === 'web';
    const password = hasPassword(session?.user);
    let factor = verifiedTotp(session?.user.factors).length > 0;
    try { factor = verifiedTotp(await listTotp()).length > 0; } catch { setOffline(true); }
    const w = unlockWays({ web, shared, deviceLock, factor, password });
    setWays(w);
    if (w.device && !asked.current && AppState.currentState === 'active') { asked.current = true; device(); }
  }, [session, device]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const submit = async () => {
    const v = ways?.code ? cleanCode(valueNow()) : valueNow();
    if (busyNow() || !v || (ways?.code && v.length < 6)) return;
    setBusy(true); setNote('');
    try {
      if (ways?.code) await verifyCode(v);
      else {
        const e = await checkPassword(session?.user.email ?? '', v);
        if (e) throw e;
      }
      onOpen();
    } catch (e) {
      setValue('');
      setNote(noResponse(e) ? 'İnternet bağlantısı gerekli.' : ways?.code ? mfaErrorText(e) : isWrongPassword(e) ? 'Şifre yanlış.' : authErrorText(e));
    } finally { setBusy(false); }
  };
  const typed = !!ways && (ways.code || ways.password);
  return (
    <Layout title="Leikki Mercek kilitli" subtitle={!ways ? undefined
      : ways.device && ways.code ? 'Cihazının kilidiyle ya da doğrulama uygulamandaki kodla aç.'
      : ways.code ? 'Doğrulama uygulamandaki 6 haneli kodu yaz.' : ways.password ? 'Devam etmek için şifreni yaz.'
        : ways.device ? 'Devam etmek için cihazının kilidini kullan.' : 'Devam etmek için çıkış yapıp yeniden gir.'}>
      {!!ways?.device && <Cta label="Cihaz kilidiyle aç" onPress={device} busy={busy && !value} />}
      {!!ways?.code && <CodeInput value={value} onChange={(t) => { setValue(t); setNote(''); }} onDone={submit} />}
      {!!ways?.password && <Input value={value} onChangeText={(t) => { setValue(t); setNote(''); }} placeholder="Şifre" secure
        autoComplete="current-password" textContentType="password" onSubmitEditing={submit} returnKeyType="done" />}
      {!!note && <Notice icon="alert-circle-outline" text={note} />}
      {typed && (ways.device ? <Second label="Kodla aç" onPress={submit} busy={busy && !!value} /> : <Cta label="Kilidi aç" onPress={submit} busy={busy} />)}
      {offline && !note && <Notice icon="cloud-offline-outline" text="İnternet bağlantısı gerekli." />}
      {offline && <LinkText onPress={load}>Tekrar dene</LinkText>}
      {leaving ? (
        <>
          <Notice icon="alert-circle-outline" text="Çıkış yaparsan kaydedilmemiş yazıların silinir." />
          <Second label="Yine de çıkış yap" onPress={onSignOut} />
        </>
      ) : <LinkText onPress={() => setLeaving(true)}>Çıkış yap</LinkText>}
    </Layout>
  );
}
