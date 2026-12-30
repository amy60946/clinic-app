// Otomatik kilit (ortak sozlesme/uzman-guvenligi.md §2): süre dolunca alttaki ekran görünmez olur ama kapanmaz (yarım not kaybolmaz).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Platform, View } from 'react-native';
import { useAuth, authErrorText } from '../lib/auth';
import { isWrongPassword } from '../lib/authErrors';
import { hasPassword } from '../lib/accountKind';
import { checkPassword } from '../lib/supabase';
import { lockState, startAt, webWay, type WebWay } from '../lib/lockCore';
import { deviceUnlock, mediaOn, onLock, readLast, readLock, saveLast, setTouch } from '../lib/lock';
import { listTotp, mfaErrorText, verifyCode } from '../lib/mfa';
import { cleanCode, verifiedTotp } from '../lib/mfaCore';
import { noResponse } from '../lib/oneTimeFetch';
import { track } from '../lib/track';
import { within } from '../lib/serial';
import { useLive } from '../lib/useLive';
import { Cta, Input, LinkText, Notice, Second } from '../components/ui';
import { UnderLock } from '../components/KeyboardSpace';
import TopLayer from '../components/TopLayer';
import { CodeInput } from './MfaScreens';
import { Layout } from './AuthScreens';

const TICK = 5_000;
const SAVE = 15_000;
const WAIT = 8_000;   // yanıt vermeyen ağ kilit ekranını boş bırakmasın

export default function LockGate({ children }: { children: React.ReactNode }) {
  const { session, signOut } = useAuth();
  const uid = session!.user.id;
  const [ready, setReady] = useState(false);
  const [locked, setLockedState] = useState(false);
  const lockedNow = useRef(false);
  const last = useRef(Date.now());
  const saved = useRef(0);
  const on = useRef(false);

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
    if (!lockedNow.current && lockState(Date.now(), last.current, on.current) === 'open') return;
    // Başka sekmede çalışılıyor olabilir: kilitlemeden önce ortak kayda bakılır
    const stored = await readLast(uid);
    if (stored && stored > last.current) last.current = stored;
    setLocked(lockState(Date.now(), last.current, on.current) !== 'open');
  }, [uid, touch, setLocked]);

  useEffect(() => {
    let live = true;
    (async () => {
      const [at, open] = await Promise.all([readLast(uid), readLock()]);
      if (!live) return;
      on.current = open;
      // Yeni girişte (ikinci adım az önce geçildiyse de) süre şimdiden başlar; yoksa saklanan son hareketten
      const signedIn = Date.parse(session!.user.last_sign_in_at ?? '');
      last.current = startAt(at, signedIn, Date.now());
      if (last.current !== at) saveLast(uid, last.current);
      await check();
      if (live) setReady(true);
    })().catch(() => { if (live) { setLocked(true); setReady(true); } });   // süre okunamadı: boş ekran değil, kilit
    const off = onLock((v) => { on.current = v; if (v) { last.current = Date.now(); saveLast(uid, last.current); } });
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
      const move = () => (lockState(Date.now(), last.current, on.current) === 'open' ? touch() : void check());
      ev.forEach((e) => window.addEventListener(e, move, { capture: true, passive: true }));
      offWeb = () => ev.forEach((e) => window.removeEventListener(e, move, { capture: true }));
    }
    return () => { live = false; off(); setTouch(() => {}); clearInterval(t); sub.remove(); offWeb(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const unlock = () => { last.current = Date.now(); saved.current = last.current; saveLast(uid, last.current); setLocked(false); };
  const active = () => { if (lockState(Date.now(), last.current, on.current) === 'open') touch(); else check(); return false; };
  if (!ready) return null;
  // Klavyeyle yazmak da harekettir (dokunma sayılmaz): değişiklik olayı köke kadar gelir
  const typing = Platform.OS === 'web' ? {} : { onChangeCapture: active, onKeyPressCapture: active };
  return (
    <View style={{ flex: 1 }} onStartShouldSetResponderCapture={Platform.OS === 'web' ? undefined : active}
      onMoveShouldSetResponderCapture={Platform.OS === 'web' ? undefined : active} {...typing}>
      {/* collapsable={false}: kilit gelince bu kutu yeniden kurulmasın; Android'de içindeki açık pencere kapanıp kilidin üstünde açılıyordu */}
      <View collapsable={false} style={{ flex: 1 }} accessibilityElementsHidden={locked} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
        <UnderLock.Provider value={locked}>{children}</UnderLock.Provider>
      </View>
      {locked && <TopLayer>{Platform.OS === 'web' ? <WebLock onOpen={unlock} onSignOut={signOut} /> : <DeviceLock onOpen={unlock} onSignOut={signOut} />}</TopLayer>}
    </View>
  );
}

type LockProps = { onOpen: () => void; onSignOut: () => void };

// Çıkış onayı ekranın içinde: kilitliyken ayrı uyarı penceresi açılmaz
function Leave({ onSignOut }: { onSignOut: () => void }) {
  const [leaving, setLeaving] = useState(false);
  return leaving ? (
    <>
      <Notice icon="alert-circle-outline" text="Çıkış yaparsan kaydedilmemiş yazıların silinir." />
      <Second label="Yine de çıkış yap" onPress={onSignOut} />
    </>
  ) : <LinkText onPress={() => setLeaving(true)}>Çıkış yap</LinkText>;
}

// Telefon ve tablet: yalnız cihazın kendi kilidi (Face ID, Touch ID, parmak izi, cihaz şifresi); hesabın şifresi ya da kod sorulmaz, ağ gerekmez
function DeviceLock({ onOpen, onSignOut }: LockProps) {
  const [busy, setBusy, busyNow] = useLive(false);
  const open = useCallback(async () => {
    if (busyNow()) return;
    setBusy(true);
    const r = await deviceUnlock('Leikki Uzman kilidini aç');
    setBusy(false);
    if (r !== 'no') onOpen();   // none: cihazda ekran kilidi yok, sorulacak bir şey de yok
  }, [busyNow, setBusy, onOpen]);
  useEffect(() => {
    Keyboard.dismiss();   // alttaki alan odakta kalırsa kilitliyken yazılan oraya gider ve klavye önerisi yazıyı gösterir
    if (AppState.currentState === 'active') { open(); return; }
    // Kilit uygulama öne gelirken kurulduysa bir kez, etkin olunca sorulur
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { sub.remove(); open(); } });
    return () => sub.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Layout title="Leikki Uzman kilitli">
      <Cta label="Kilidi aç" onPress={open} busy={busy} />
      <Leave onSignOut={onSignOut} />
    </Layout>
  );
}

function WebLock({ onOpen, onSignOut }: LockProps) {
  const { session } = useAuth();
  const [way, setWay] = useState<WebWay | null>(null);
  const [offline, setOffline] = useState(false);
  const [value, setValue, valueNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);
  const [note, setNote] = useState('');
  const load = useCallback(async () => {
    Keyboard.dismiss();
    setOffline(false);
    const all = await within(listTotp().catch(() => null), WAIT, null);
    if (!all) setOffline(true);
    setWay(webWay(verifiedTotp(all ?? session?.user.factors).length > 0, hasPassword(session?.user)));
  }, [session]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const code = way === 'code';
  const submit = async () => {
    const v = code ? cleanCode(valueNow()) : valueNow();
    if (busyNow() || !v || (code && v.length < 6)) return;
    setBusy(true); setNote('');
    try {
      if (code) await verifyCode(v);
      else {
        const e = await checkPassword(session?.user.email ?? '', v);
        if (e) throw e;
      }
      onOpen();
    } catch (e) {
      setValue('');
      setNote(noResponse(e) ? 'İnternet bağlantısı gerekli.' : code ? mfaErrorText(e) : isWrongPassword(e) ? 'Şifre yanlış.' : authErrorText(e));
    } finally { setBusy(false); }
  };
  return (
    <Layout title="Leikki Uzman kilitli" subtitle={!way ? undefined : code ? 'Doğrulama uygulamandaki 6 haneli kodu yaz.'
      : way === 'password' ? 'Devam etmek için şifreni yaz.' : 'Devam etmek için çıkış yapıp yeniden gir.'}>
      {code && <CodeInput value={value} onChange={(t) => { setValue(t); setNote(''); }} onDone={submit} />}
      {way === 'password' && <Input value={value} onChangeText={(t) => { setValue(t); setNote(''); }} placeholder="Şifre" secure
        autoComplete="current-password" textContentType="password" onSubmitEditing={submit} returnKeyType="done" />}
      {!!note && <Notice icon="alert-circle-outline" text={note} />}
      {(code || way === 'password') && <Cta label="Kilidi aç" onPress={submit} busy={busy} />}
      {offline && !note && <Notice icon="cloud-offline-outline" text="İnternet bağlantısı gerekli." />}
      {offline && <LinkText onPress={load}>Tekrar dene</LinkText>}
      <Leave onSignOut={onSignOut} />
    </Layout>
  );
}
