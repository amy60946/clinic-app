import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import type { Session } from '@supabase/supabase-js';
import { checkPassword, supabase } from './supabase';
import { storeLogOut } from './store';
import { unregisterPush } from './notifications';
import { openGoogle } from './googleAuth';
import { openApple } from './appleAuth';
import { markSocialDone } from './socialVerify';
import { accountKind, hasPassword } from './accountKind';
import { authErrorText, isWrongPassword, CURRENT_PASSWORD_WRONG, hasWeakPassword, WEAK_PASSWORD_PROMPT, WEAK_PASSWORD_NOW, WEAK_PASSWORD_LATER } from './authErrors';
import { NETWORK_ERROR } from './errors';
import { noResponse } from './oneTimeFetch';
import { SLOW_OPEN_MS, waitingForConnection } from './sessionOpen';
import { createRepeatGuard,
  openLinkGuarded, AUTH_WEB_URL, APP_AUTH_URL, LINK_EXPIRED, LINK_INVALID, appLinkFor, isMobileBrowser, parseAuthLink, type LinkSource, type OtpLink,
} from './authLink';

// E-postadaki bağlantıların dönüş adresi (ortak akislar.md 30): web'de sitenin /auth adresi, derlenmiş uygulamada da sabit
// https adresi (uzman.moyoapp.com.tr/auth; bilgisayarda açılır, iPhone / iPad'de Universal Link uygulamayı açar).
// 14 Aralık 2026'ya kadar uygulamada clinicapp://auth idi (yalnız isteği yapan cihazda açılıyordu).
// Google dönüşü: uygulamada uygulamanın kendi adresi (dönüş aynı cihazda, tarayıcı penceresinden gelir)
const googleRedirectUrl = () => (Platform.OS === 'web' ? `${Linking.createURL('auth')}?google=1` : `${APP_AUTH_URL}?google=1`);
const isGoogleReturn = (url: string) => /[?&]google=1(&|#|$)/.test(url);
const GOOGLE_FAIL = 'Google hesabınla giriş tamamlanamadı. Yeniden dene ya da e-posta ve şifrenle gir.';

export const authRedirectUrl = () => (Platform.OS === 'web' ? Linking.createURL('auth') : AUTH_WEB_URL);

// Web: telefon / tablet tarayıcısı mı (bağlantıyı uygulamada açma seçeneği)
export function mobileBrowser(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  return isMobileBrowser(navigator.userAgent ?? '', navigator.maxTouchPoints ?? 0);
}

// Uzman kaydı: sunucudaki handle_new_user bu meta veriyle aile yerine klinik açar
// (team_code varsa ekibe katılır). Ayrıntı: ortak/sozlesme/akislar.md bölüm 5.
export type ClinicianSignUp = {
  email: string;
  password: string;
  name: string;
  title: string;
  clinicName: string;
  teamCode: string;
  practice?: 'solo' | 'clinic';   // yalnız arayüz için (bireyselde ekip bölümü yok); sunucu ikisinde de klinik açar
  // Kayıtta onaylanan yasal metin sürümleri ({anahtar: sürüm}); oturum e-posta doğrulamasından sonra açıldığı için
  // ilk girişte legal_accept ile kaydedilir (lib/legal.ts legalPending; ortak akislar.md 17)
  legal?: Record<string, string>;
};

// Google ile kayıtta kişi adını, hesap türünü ve onayını yine kendisi verir; hesap ancak ondan sonra açılır
// parent: seçilen e-posta Moyo'da ebeveyn kaydında; half: e-postayla kaydı var ama hesabı yok; open: pencere kapandı ya da giriş tamamlanmadı
export type SocialNote = { kind: 'parent' | 'half'; email: string } | { kind: 'open'; who: 'Google' | 'Apple' };
export type GoogleSignUp = Pick<ClinicianSignUp, 'name' | 'title' | 'clinicName' | 'practice' | 'legal'>;

type Auth = {
  session: Session | null;
  loading: boolean;
  offline: boolean; // açılışta hesap duruyor ama bağlantı yok: giriş ekranı yerine ConnectionWait
  reopening: boolean; // "Tekrar dene" sürüyor
  retryOpen: () => void;
  recovery: boolean; // şifre yenileme bağlantısıyla gelindi: yeni şifre ekranı gösterilir
  // Web'de e-posta bağlantısı (token_hash) açıldı: "Devam et"e basılınca doğrulanır (akislar.md 30, satır 3)
  pendingLink: OtpLink | null;
  confirmLink: () => Promise<void>;
  dismissLink: () => void;
  // Bağlantıyla e-posta onaylandı: "E-postan onaylandı" ekranı (hesabın e-postasıyla; başkasının bağlantısı fark edilsin)
  confirmedEmail: string | null;
  clearConfirmed: () => void;
  // Girişte "şifren güvenli değil" önerisinden gelindi (ortak akislar.md 28): aynı yeni şifre ekranı, vazgeçilince panele dönülür
  passwordChange: boolean;
  cancelPasswordChange: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (p: ClinicianSignUp) => Promise<{ needsConfirmation: boolean }>;
  signInGoogle: () => Promise<void>;
  signInApple: () => Promise<{ code: string } | null>;
  // Google oturumu var, hiçbir hesap yok: kayıt tamamlama ekranı
  googleNew: boolean;
  completeGoogle: (p: GoogleSignUp) => Promise<void>;
  cancelGoogle: () => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  // Hesap › Şifre değiştir (ortak akislar.md 31): mevcut şifre sorulur, öteki cihazların oturumu kapanır
  changePassword: (current: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  signOutHere: () => Promise<void>;   // yalnız bu cihaz (otomatik kilidin süresi dolunca); öteki cihazların oturumu sürer
  // Uzman hesabı olmayan oturum (ör. ParentApp hesabı): kapatılır, kayıt ekranı açılır
  noAccount: boolean;
  // Google / Apple ile giriş bitmedi: ekran nedenini yazar (e-posta ve şifre formu nedensiz kalmaz)
  socialNote: SocialNote | null;
  // Google / Apple penceresinden dönüldü, oturum açılıyor: form yerine bekleme görünür
  socialBusy: string | null;
  rejectAccount: () => Promise<void>;
  clearNoAccount: () => void;
};

const Ctx = createContext<Auth | null>(null);

// Hata metinleri saf dosyada (testi tests/authErrors.test.mjs); eski içe aktarmalar bozulmasın diye buradan da verilir
export { authErrorText };

// Web: e-posta bağlantısının kodunu ve hata parametrelerini adres çubuğundan sil (sayfa yenilenmez)
const AUTH_PARAMS = ['code', 'type', 'token_hash', 'google', 'access_token', 'refresh_token', 'error', 'error_code', 'error_description'];
function clearAuthParams() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const u = new URL(window.location.href);
    let changed = false;
    for (const k of AUTH_PARAMS) if (u.searchParams.has(k)) { u.searchParams.delete(k); changed = true; }
    if (/(^|[#&])(access_token|refresh_token|error|code)=/.test(u.hash)) { u.hash = ''; changed = true; }
    if (changed) window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  } catch { /* adres okunamazsa dokunma */ }
}

const ask = (title: string, message: string) => new Promise<boolean>((resolve) => Alert.alert(title, message, [
  { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
  { text: 'Devam et', onPress: () => resolve(true) },
], { cancelable: true, onDismiss: () => resolve(false) }));
// Açık hesabın e-postası (yoksa null): bağlantı açılmadan önce sorulur (authLink.ts openLinkGuarded)
const openEmail = async () => {
  const u = (await supabase.auth.getSession()).data.session?.user;
  return u ? u.email ?? '' : null;
};
const guarded = (open: () => Promise<void>) => openLinkGuarded({ current: openEmail, ask, open });
// Uzman hesabı olmadığı için kapatılan oturum: panel bir an açıldıysa cihazın bildirim kaydı da alınmış olabilir, o da silinir
const leaveLocal = async () => {
  await unregisterPush().catch(() => {});
  await supabase.auth.signOut({ scope: 'local' });
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [passwordChange, setPasswordChange] = useState(false);
  const [noAccount, setNoAccount] = useState(false);
  const [socialNote, setSocialNote] = useState<SocialNote | null>(null);
  const [socialBusy, setSocialBusy] = useState<string | null>(null);
  // Yanıt hiç gelmezse kişi beklemede kalmaz: 20 sn sonra ekran geri açılır
  const opening = useCallback(async <T,>(who: string, f: () => Promise<T>): Promise<T> => {
    setSocialBusy(who);
    const limit = setTimeout(() => setSocialBusy(null), 20_000);
    try { return await f(); } finally { clearTimeout(limit); setSocialBusy(null); }
  }, []);
  const viaSocial = useRef(false);   // açık oturum Google / Apple ile mi başladı (aynı e-postanın şifresi de olabilir)
  const [googleUid, setGoogleUid] = useState<string | null>(null);   // kayıt formu yalnız bu kişiye açık; hesap değişirse kapanır
  const googleNew = !!googleUid && session?.user.id === googleUid;
  const [pendingLink, setPendingLink] = useState<OtpLink | null>(null);
  const [confirmedEmail, setConfirmedEmail] = useState<string | null>(null);
  // Girişte hesap türü denetlenirken oturum ekrana yansımaz (panel bir an açılıp kapanmasın)
  const verifying = useRef(false);
  const stopOpen = useRef<() => void>(() => {});   // süren oturum okumasını bırakır
  const usedCodes = useRef(new Set<string>());
  const repeated = useRef(createRepeatGuard());

  // Yeni biçim bağlantı (token_hash): isteği yapan cihaz gerekmez. Başarıda yeni şifre ya da "E-postan onaylandı" ekranı;
  // ikisi de hesabın e-postasını gösterir (başkasının hesabına sokan bağlantı fark edilsin; güvenlik denetimi 22 Kasım 2026).
  const verifyLink = useCallback((link: OtpLink) => guarded(async function open(): Promise<void> {
    try {
      const { data, error } = await supabase.auth.verifyOtp({ token_hash: link.tokenHash, type: link.type });
      if (error) throw error;
      setPasswordChange(false);   // başka hesaba geçildiyse öncekinin "şifreni yenile" ekranı kalmasın
      if (link.type === 'recovery') setRecovery(true);
      else if (link.type !== 'magiclink') setConfirmedEmail(data.user?.email ?? '');
    } catch (e) {
      // Sunucuya hiç ulaşılamadı (oneTimeFetch.ts denedi): anahtar büyük olasılıkla harcanmadı, aynı bağlantı yeniden denenebilir
      if (noResponse(e)) return Alert.alert('Bağlantı açılamadı', NETWORK_ERROR, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Tekrar dene', onPress: () => { open(); } },
      ]);
      const code = (e as { code?: string } | null)?.code;
      Alert.alert('Bağlantı açılamadı', code === 'otp_expired' ? LINK_EXPIRED : authErrorText(e));
    }
  }), []);

  // E-posta bağlantısından gelen oturumu kur (akislar.md 30). Anahtarlar adres çubuğundan hemen silinir (geçmişe, ekran
  // paylaşımına ve yer imine girmesin); bağlantıdaki metin gösterilmez (sahte uyarı yazdırılamasın).
  const handleUrl = useCallback(async (url: string | null, source: LinkSource) => {
    const link = parseAuthLink(url);
    if (!link || !url || repeated.current(url, source)) return;
    clearAuthParams();
    if (link.kind === 'google_error') return link.cancelled ? undefined : Alert.alert('Google ile devam edilemedi', GOOGLE_FAIL);
    if (link.kind === 'error') return Alert.alert('Bağlantı açılamadı', link.expired ? LINK_EXPIRED : LINK_INVALID);
    if (link.kind === 'invalid') return Alert.alert('Bağlantı açılamadı', LINK_INVALID);
    if (link.kind === 'otp') {
      // Web'de hemen doğrulanmaz: Outlook Safe Links gibi e-posta tarayıcıları bağlantıyı önceden açıp tek kullanımlık
      // anahtarı tüketebilir; kullanıcı "Devam et"e basar. Uygulama açılışı bundan etkilenmez, uygulamada hemen doğrulanır.
      if (Platform.OS === 'web') return setPendingLink(link);
      await verifyLink(link);
      return;
    }
    // Aynı kod iki yoldan gelebilir (Android: hem tarayıcı sonucu hem bağlantı olayı); bir kez çözülür
    if (isGoogleReturn(url)) {
      viaSocial.current = true;
      setSocialNote(null);
      if (usedCodes.current.has(link.code)) return;
      usedCodes.current.add(link.code);
    }
    // Eski biçim (PKCE kodu, geçiş süresince): kod yalnız isteğin yapıldığı tarayıcıda / cihazda çözülür.
    // Google dönüşünde "hesap değişsin mi" sorulmaz: kişi kendisi başlattı ve kod (PKCE) yalnız bu cihazda çözülür
    const run = isGoogleReturn(url) ? (f: () => Promise<void>) => opening('Google', f) : guarded;
    await run(async () => { try {
      const { data, error } = await supabase.auth.exchangeCodeForSession(link.code);
      if (!error && isGoogleReturn(url) && data.user) await markSocialDone(data.user.id);
      if (error && isGoogleReturn(url)) { setSocialNote({ kind: 'open', who: 'Google' }); return Alert.alert('Google ile devam edilemedi', GOOGLE_FAIL); }
      // Kodun anahtarı ağ hatasında silinir; aynı bağlantı yeniden denenemez
      if (error && noResponse(error)) return Alert.alert('Bağlantı açılamadı', 'İnternet bağlantını kontrol et ve yeni bağlantı iste.');
      if (error) {
        // E-postanın doğrulandığını bilemeyiz, öyle denmez. Telefonun tarayıcısında açıldıysa istek uygulamadan yapılmış olabilir.
        if (mobileBrowser()) {
          Alert.alert('Bağlantı açılamadı', 'Bu bağlantı isteği yaptığın yerde açılır. İsteği uygulamadan yaptıysan uygulamada aç; olmazsa yeni bağlantı iste.', [
            { text: 'Tamam', style: 'cancel' },
            { text: 'Uygulamada aç', onPress: () => { Linking.openURL(appLinkFor(link)).catch(() => {}); } },
          ]);
        } else {
          Alert.alert('Bağlantı açılamadı', 'Bu bağlantı yalnız isteği yaptığın cihazda ve tarayıcıda açılır. Orada aç ya da e-posta ve şifrenle giriş yapmayı dene; olmazsa yeni bağlantı iste.');
        }
        return;
      }
      if (link.type === 'recovery') setRecovery(true);
    } catch (e) {
      Alert.alert('Bağlantı açılamadı', authErrorText(e));
    } });
  }, [verifyLink, opening]);

  const confirmLink = useCallback(async () => {
    const link = pendingLink;
    if (!link) return;
    await verifyLink(link);
    setPendingLink(null);
  }, [pendingLink, verifyLink]);
  const dismissLink = useCallback(() => setPendingLink(null), []);
  const clearConfirmed = useCallback(() => setConfirmedEmail(null), []);

  // İnternet yoksa ya da yanıt gecikirse giriş ekranı değil, bağlantı beklenen ekran (sessionOpen.ts); geciken yanıt gelince ekran
  // kendiliğinden değişir. Okuma hata verirse açılış ekranında kalınmaz: bir kez daha denenir, olmazsa giriş ekranı açılır
  const openSession = useCallback(() => {
    stopOpen.current();   // süren deneme bırakılır: geç gelen yanıtı yeni denemenin durumunu değiştirmez
    let live = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    const done = () => { clearTimeout(slow); setLoading(false); setReopening(false); };
    const slow = setTimeout(() => { setOffline(true); done(); }, SLOW_OPEN_MS);
    stopOpen.current = () => { live = false; clearTimeout(slow); clearTimeout(again); };
    const read = (retry: boolean) => {
      supabase.auth.getSession().then(({ data, error }) => {
        if (!live) return;
        if (data.session) setSession(data.session);
        setOffline(waitingForConnection({ session: data.session, error }));
        done();
      }).catch(() => {
        if (!live) return;
        if (retry) again = setTimeout(() => read(false), 700); else { setOffline(false); done(); }
      });
    };
    read(true);
  }, []);
  const retryOpen = useCallback(() => { setReopening(true); openSession(); }, [openSession]);

  useEffect(() => {
    openSession();
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (verifying.current) return;
      setSession(s);
      if (s || event === 'SIGNED_OUT') setOffline(false);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') { stopOpen.current(); setLoading(false); setReopening(false); viaSocial.current = false; setRecovery(false); setPasswordChange(false); setConfirmedEmail(null); setGoogleUid(null); storeLogOut(); }   // App Store (RevenueCat) kimliği de bırakılır
    });
    Linking.getInitialURL().then((url) => handleUrl(url, 'initial'));
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url, 'event'));
    return () => {
      stopOpen.current();
      data.subscription.unsubscribe();
      sub.remove();
    };
  }, [handleUrl, openSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    verifying.current = true;
    viaSocial.current = false;
    setSocialNote(null);
    setPasswordChange(false);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      // Aynı Supabase'teki ebeveyn hesabı uzman hesabı sayılmaz: "hesap yok" gibi davranılır
      const me = await supabase.rpc('clinician_me');
      if (!me.error && me.data == null) {
        await supabase.auth.signOut({ scope: 'local' });
        throw Object.assign(new Error('Uzman hesabı yok'), { code: 'no_clinician_account' });
      }
      setSession(data.session);
      // Eski hesap, şifresi artık kurala uymuyor (ortak akislar.md 28, satır 3): giriş sürer; öneri giriş başına bir kez
      // (yalnız şifreyle girişte; açık oturumla uygulama açılınca sorulmaz)
      if (hasWeakPassword(data)) {
        Alert.alert(WEAK_PASSWORD_PROMPT, undefined, [
          { text: WEAK_PASSWORD_LATER, style: 'cancel' },
          { text: WEAK_PASSWORD_NOW, onPress: () => setPasswordChange(true) },
        ]);
      }
    } finally {
      verifying.current = false;
    }
  }, []);

  const signUp = useCallback(async (p: ClinicianSignUp) => {
    const teamCode = p.teamCode.trim().toUpperCase();
    const { data, error } = await supabase.auth.signUp({
      email: p.email.trim(),
      password: p.password,
      options: {
        data: {
          account: 'clinician',
          name: p.name.trim(),
          title: p.title.trim(),
          ...(teamCode ? { team_code: teamCode } : { clinic_name: p.clinicName.trim(), practice: p.practice ?? 'clinic' }),
          ...(p.legal ? { legal: p.legal } : {}),
        },
        emailRedirectTo: authRedirectUrl(),
      },
    });
    if (error) throw error;
    // E-posta başka bir hesapta (ör. ParentApp) kayıtlıysa Supabase hata vermez, kimliksiz kullanıcı döner
    if (data.user && data.user.identities?.length === 0) {
      throw Object.assign(new Error('E-posta kullanımda'), { code: 'email_exists' });
    }
    return { needsConfirmation: !data.session };
  }, []);

  const resendConfirmation = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup', email: email.trim(), options: { emailRedirectTo: authRedirectUrl() },
    });
    if (error) throw error;
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirectUrl() });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    // Şifre değişince öteki cihazlardaki oturumlar kapanır (güvenlik denetimi 22 Kasım 2026); bu cihaz açık kalır
    await supabase.auth.signOut({ scope: 'others' }).catch(() => {});
    setRecovery(false);
    setPasswordChange(false);
  }, []);

  const changePassword = useCallback(async (current: string, password: string) => {
    const { data: cur } = await supabase.auth.getSession();
    const email = cur.session?.user.email;
    if (!email) throw new Error('Oturum bulunamadı');
    // Mevcut şifre önce denetlenir: Supabase'deki "Require current password" ayarı kapalı kalsa da yanlış şifreyle değişmesin
    // (ayrı oturumla denetlenir; bu cihazdaki oturum değişmez)
    const wrong = await checkPassword(email, current);
    if (wrong) {
      if (isWrongPassword(wrong)) throw Object.assign(new Error(CURRENT_PASSWORD_WRONG), { code: 'current_password_mismatch' });
      throw wrong;
    }
    const { error } = await supabase.auth.updateUser({ password, current_password: current });
    if (error) throw error;
    // Sunucu öteki oturumları kapatır; eski sunucuda da kapansın diye ayrıca (bu cihaz açık kalır)
    await supabase.auth.signOut({ scope: 'others' }).catch(() => {});
  }, []);

  const signOut = useCallback(async () => {
    setRecovery(false);
    setPasswordChange(false);
    await unregisterPush().catch(() => {});   // çıkışın her yolunda: bu cihaza artık bu hesabın bildirimi düşmez
    const { error } = await supabase.auth.signOut();
    // Ağ yoksa bile yerel oturumu kapat
    if (error) await supabase.auth.signOut({ scope: 'local' });
  }, []);

  const signOutHere = useCallback(async () => { setRecovery(false); setPasswordChange(false); await leaveLocal(); }, []);

  // Web'de sayfa Google'a gider; uygulamada dönüş adresi burada çözülür. Vazgeçilirse sessizce biter.
  // Açık oturum varken (hesap silmeden önceki doğrulama) not yazılmaz: o pencere kendi yanıtını verir
  const unfinished = useCallback(async (who: 'Google' | 'Apple') => {
    if (!(await supabase.auth.getSession()).data.session) setSocialNote({ kind: 'open', who });
  }, []);
  const signInApple = useCallback(async () => {
    viaSocial.current = true;
    setSocialNote(null);
    const r = await openApple((f) => opening('Apple', f));
    if (!r) await unfinished('Apple');
    return r;
  }, [opening, unfinished]);
  const signInGoogle = useCallback(async () => {
    setSocialNote(null);
    const before = usedCodes.current.size;
    const url = await openGoogle(googleRedirectUrl());
    if (url === null) return;                     // web: sayfa Google'a gidiyor
    if (url) await handleUrl(url, 'event');
    else await new Promise((done) => setTimeout(done, 800));   // Android'de dönüş adresi pencere sonucundan sonra gelebilir
    if (usedCodes.current.size === before) await unfinished('Google');
  }, [handleUrl, unfinished]);

  const completeGoogle = useCallback(async (p: GoogleSignUp) => {
    const solo = p.practice !== 'clinic';
    const { data: cur } = await supabase.auth.getSession();
    if (!googleUid || cur.session?.user.id !== googleUid) throw new Error('Açık hesap değişmiş. Sayfayı yenileyip yeniden dene.');
    // Onaylanan sürümler e-postayla kayıttaki gibi kayıt bilgisine yazılır; ilk açılışta legal_accept kaydeder (lib/legal.ts)
    if (p.legal) {
      const { error } = await supabase.auth.updateUser({ data: { legal: p.legal } });
      if (error) throw error;
    }
    const { error } = await supabase.rpc('clinician_signup_complete', {
      p_name: p.name.trim(), p_title: p.title.trim(), p_practice: solo ? 'solo' : 'clinic', p_clinic_name: solo ? '' : p.clinicName.trim(),
    });
    if (error) throw error;
    setGoogleUid(null);
  }, [googleUid]);

  // Kayıt tamamlanmadan vazgeçildi: sunucu yalnız rolü olmayan yarım kaydı siler, sonra oturum kapanır
  const cancelGoogle = useCallback(async () => {
    await unregisterPush().catch(() => {});   // hesap silinmeden: sonra oturumun yetkisi kalmaz
    await supabase.rpc('signup_cancel').then(() => {}, () => {});
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  const rejectAccount = useCallback(async () => {
    // Google ile ilk kez gelen kişi: hiçbir hesabı yoksa kayıt tamamlanır; ebeveyn hesabı ise eskisi gibi kapatılır
    const { data: cur } = await supabase.auth.getSession();
    if (cur.session && (viaSocial.current || !hasPassword(cur.session.user))) {
      const kind = accountKind(await supabase.rpc('account_kind'));
      // Yanıt gelene kadar hesap değiştiyse bu yanıt başkasınındır
      const { data: now } = await supabase.auth.getSession();
      if (now.session?.user.id !== cur.session.user.id) return;
      const password = hasPassword(cur.session.user);
      if (kind === 'none' && !password) return setGoogleUid(cur.session.user.id);
      if (kind !== 'parent' && kind !== 'none') {
        await leaveLocal();
        return Alert.alert('Hesabın okunamadı', 'Bağlantını kontrol edip yeniden dene.');
      }
      // Şifreli kayıt formuna düşülmez: aynı e-postayla zaten açılamaz, Google / Apple'ı seçen kişiden şifre istenmez
      setSocialNote({ kind: kind === 'none' ? 'half' : 'parent', email: cur.session.user.email ?? '' });
      await leaveLocal();
      return;
    }
    setNoAccount(true);
    await leaveLocal();
  }, []);
  const clearNoAccount = useCallback(() => setNoAccount(false), []);
  const cancelPasswordChange = useCallback(() => setPasswordChange(false), []);

  return (
    <Ctx.Provider value={{
      session, loading, offline, reopening, retryOpen, recovery, signIn, signUp, signInGoogle, signInApple, googleNew, completeGoogle, cancelGoogle, resendConfirmation, sendPasswordReset, updatePassword, signOut, signOutHere,
      noAccount, socialNote, socialBusy, rejectAccount, clearNoAccount, passwordChange, cancelPasswordChange,
      pendingLink, confirmLink, dismissLink, confirmedEmail, clearConfirmed, changePassword,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('AuthProvider eksik');
  return v;
};
