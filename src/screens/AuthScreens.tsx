import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { ADRES } from '../lib/adresler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, glass, pageBg } from '../theme';
import { isHiddenEmail } from '../lib/platformRules';
import { Input, Cta, LinkText, Notice, CheckRow, InlineLink } from '../components/ui';
import { contractHasKept, KEPT_SIGNUP } from '../lib/keptCore';
import * as Linking from 'expo-linking';
import { useAuth, authErrorText, mobileBrowser } from '../lib/auth';
import { APP_AUTH_URL, appLinkFor, linkCopy } from '../lib/authLink';
import { WEAK_PASSWORD_RULE } from '../lib/authErrors';
import { signupVersions, openLegal } from '../lib/legal';
import { useSocialOn } from '../lib/googleAuth';
import AppleButton from '../components/AppleButton';
import { googleName } from '../lib/accountKind';
import { useLive } from '../lib/useLive';
import { PAGE_EDGES, usePageBottom } from '../lib/pageEdges';
import { useFieldChain } from '../lib/fieldChain';
import Svg, { Path } from 'react-native-svg';

const MIN_PASSWORD = 8;
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

// noaccount: girilen hesap uzman hesabı değil (ör. ParentApp hesabı); hesap yokmuş gibi kayda yönlendirilir
export type AuthRoute = 'login' | 'signup' | 'join' | 'forgot' | 'noaccount';
type Go = (r: AuthRoute, email?: string) => void;

/* ---------- Ortak yerleşim (web'de ortada dar sütun) ---------- */

export function Layout({ title, subtitle, onBack, children }: {
  title: string; subtitle?: string; onBack?: () => void; children: React.ReactNode;
}) {
  const pageBottom = usePageBottom(24);
  return (
    <SafeAreaView style={styles.safe} edges={PAGE_EDGES}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.scroll, pageBottom]} keyboardShouldPersistTaps="handled">
          <View style={styles.column}>
            <View style={{ height: 44, justifyContent: 'center' }}>
              {onBack && (
                <Pressable accessibilityRole="button" onPress={onBack} accessibilityLabel="Geri" hitSlop={8} style={styles.back}>
                  <Ionicons name="chevron-back" size={20} color={colors.ink} />
                </Pressable>
              )}
            </View>
            <Text style={styles.brand}>Leikki Uzman</Text>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            <View style={{ gap: 12, marginTop: 24 }}>{children}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------- Apple ve Google ile devam et (giriş ve kayıtta aynı; sağlayıcı kapalıysa çizilmez) ---------- */

function SocialButtons() {
  const { signInGoogle, signInApple, socialNote } = useAuth();
  const [busy, setBusy, busyNow] = useLive(false);
  const on = useSocialOn();
  if (!on.google) return null;
  const press = async (apple: boolean) => {
    if (busyNow()) return;   // Apple düğmesi ile zemini aynı dokunuşta ikisi birden haber verebilir
    setBusy(true);
    try {
      await (apple ? signInApple() : signInGoogle());
    } catch (e) {
      Alert.alert(`${apple ? 'Apple' : 'Google'} ile devam edilemedi`, authErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <View style={styles.or}>
        <View style={styles.orLine} />
        <Text style={styles.small}>ya da</Text>
        <View style={styles.orLine} />
      </View>
      {socialNote?.kind === 'open' && <Notice icon="information-circle-outline" text={`${socialNote.who} ile giriş tamamlanmadı, hesap açılmadı. Yeniden dene.`} />}
      {on.apple && <AppleButton onPress={() => press(true)} />}
      <Pressable onPress={() => press(false)} disabled={busy} accessibilityRole="button" accessibilityLabel="Google ile devam et" testID="google-button"
        style={({ pressed }) => [styles.google, (busy || pressed) && { opacity: 0.7 }]}>
        <GoogleMark />
        <Text style={styles.googleText}>Google ile devam et</Text>
      </Pressable>
    </>
  );
}

// Google'ın kendi işareti: renkleri ve biçimi değiştirilmez (marka kuralı)
function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

/* ---------- Uzman girişi ---------- */

// Boş ya da Apple'ın gizlediği adres kişiye bir şey anlatmaz
const accountNote = ({ kind, email }: { kind: 'parent' | 'half'; email: string }) => {
  const who = !email || isHiddenEmail(email) ? 'Seçtiğin hesap' : email;
  return kind === 'parent'
    ? `${who} Leikki'de ebeveyn kaydında kullanılıyor (kayıt yarım kalmış olsa da). Bir e-posta iki uygulamada birden kullanılamıyor. Leikki Uzman için başka bir Google hesabıyla devam et ya da farklı bir e-postayla yeni hesap aç.`
    : `${who} ile daha önce şifreli bir kayıt başlatılmış; hesap buradan tamamlanamıyor. Başka bir Google hesabıyla devam et ya da destek@${ADRES.eposta} adresine yaz.`;
};

export function LoginScreen({ go, initialEmail = '' }: { go: Go; initialEmail?: string }) {
  const field = useFieldChain();
  const { signIn, resendConfirmation, socialNote } = useAuth();
  const [email, setEmail, emailNow] = useLive(initialEmail);
  const [password, setPassword, passwordNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);

  const submit = async () => {
    if (busyNow()) return;   // Enter'a art arda basış ikinci istek göndermesin
    const [mail, pass] = [emailNow(), passwordNow()];
    if (!isEmail(mail)) return Alert.alert('Geçerli bir e-posta adresi yaz.');
    if (!pass) return Alert.alert('Şifreni yaz.');
    setBusy(true);
    try {
      await signIn(mail, pass);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'no_clinician_account') {
        go('noaccount');
      } else if (code === 'email_not_confirmed') {
        Alert.alert('E-posta doğrulanmadı', authErrorText(e), [
          { text: 'Vazgeç', style: 'cancel' },
          {
            text: 'Tekrar gönder',
            onPress: () => resendConfirmation(mail)
              .then(() => Alert.alert('Gönderildi', 'Doğrulama bağlantısını tekrar gönderdik.'))
              .catch((err) => Alert.alert('Gönderilemedi', authErrorText(err))),
          },
        ]);
      } else {
        Alert.alert('Giriş yapılamadı', authErrorText(e));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Uzman girişi" subtitle="Danışanlarının paylaşılan gözlemlerine kaldığın yerden devam et.">
      {!!socialNote && socialNote.kind !== 'open' && <Notice icon="information-circle-outline" text={accountNote(socialNote)} />}
      <Input {...field(0)} value={email} onChangeText={setEmail} placeholder="E-posta" keyboardType="email-address"
        autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <Input value={password} onChangeText={setPassword} placeholder="Şifre" secure
        autoComplete="current-password" textContentType="password" {...field(1, submit)} />
      <Pressable accessibilityRole="button" onPress={() => go('forgot', email)} hitSlop={8} style={{ alignSelf: 'flex-end' }}>
        <Text style={styles.small}>Şifremi unuttum</Text>
      </Pressable>
      <Cta label="Giriş yap" onPress={submit} busy={busy} />
      <SocialButtons />
      <LinkText onPress={() => go('signup')}>Hesabın yok mu? Kayıt ol</LinkText>
      <Pressable onPress={() => go('join')} style={styles.teamBox} accessibilityRole="button">
        <Ionicons name="people-outline" size={22} color={colors.ink} />
        <View style={{ flex: 1 }}>
          <Text style={styles.teamTitle}>Bir kliniğin ekibine mi katılıyorsun?</Text>
          <Text style={styles.small}>Kendi hesabını aç, Hesap sayfasındaki kişisel kodunu klinik sahibine ver. Seni eklediğinde onay sana gelir.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>
    </Layout>
  );
}

/* ---------- Kayıt: bireysel uzman (varsayılan, uzmanların çoğu) ya da klinik hesabı ----------
   Klinik seçeneği formun altında küçük bir bağlantı (kullanıcı isteği 24 Kasım 2026); seçim kayıt meta verisinde `practice`. */

type Practice = 'solo' | 'clinic';

export function SignUpScreen({ go, initialJoin = false, noAccount = false, google = false }: {
  go: Go; initialJoin?: boolean; noAccount?: boolean; google?: boolean;   // google: oturum Google'dan geldi, e-posta ve şifre sorulmaz
}) {
  const field = useFieldChain();
  const { signUp, resendConfirmation, completeGoogle, session } = useAuth();
  // Ekip koduyla kayıt kalktı (ortak akislar.md 21): uzman kendi hesabını açar, kliniğe kişisel kodunu verir
  const join = false;
  const [name, setName, nameNow] = useLive(() => (google ? googleName(session?.user.user_metadata) : ''));
  const [title, setTitle, titleNow] = useLive('');
  const [clinicName, setClinicName, clinicNameNow] = useLive('');
  const [practice, setPractice] = useState<Practice>('solo');
  const [teamCode, setTeamCode, teamCodeNow] = useLive('');
  const [email, setEmail, emailNow] = useLive('');
  const [password, setPassword, passwordNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);
  const [sentTo, setSentTo] = useState<string | undefined>();
  // Yasal metinler yayındaysa sözleşme kutusu (hukuk/50 bölüm 1.2); değilse eski kayıt (kutusuz)
  const [legal, setLegal] = useState<Record<string, string> | null | undefined>(undefined);
  const [agree, setAgree] = useState(false);
  useEffect(() => { signupVersions().then(setLegal); }, []);
  // Apple'ın verdiği ad oturumdan biraz sonra gelebilir: alan hâlâ boşsa doldurulur
  const given = google ? googleName(session?.user.user_metadata) : '';
  useEffect(() => { if (given) setName((n) => n || given); }, [given]);

  const submit = async () => {
    if (busyNow()) return;
    const v = { name: nameNow(), title: titleNow(), clinicName: clinicNameNow(), teamCode: teamCodeNow(), email: emailNow(), password: passwordNow() };
    // İlk okuma bağlantı yüzünden boş döndüyse burada yeniden okunur; yoksa "yeniden dene" hiçbir zaman işe yaramaz
    let versions = legal;
    if (!versions) {
      setBusy(true);
      try { versions = await signupVersions(); } finally { setBusy(false); }
    }
    if (versions && !agree) {
      setLegal(versions);
      return Alert.alert('Sözleşmeyi onayla', 'Hesap açmak için Uzman Hizmet Sözleşmesi\'ni ve Veri İşleme Eki\'ni okuyup kutuyu işaretle.');
    }
    // Google / Apple ile kayıtta sözleşme okunamadıysa hesap onaysız açılmaz
    if (google && !versions) return Alert.alert('Sözleşme yüklenemedi', 'Bağlantını kontrol edip yeniden dene.');
    if (!v.name.trim()) return Alert.alert('Adını yaz.');
    if (join && ![6, 8].includes(v.teamCode.trim().length)) return Alert.alert('Ekip kodu 8 karakterdir.');
    if (!join && practice === 'clinic' && !v.clinicName.trim()) return Alert.alert('Kliniğinin adını yaz.');
    if (!google && !isEmail(v.email)) return Alert.alert('Geçerli bir e-posta adresi yaz.');
    if (!google && v.password.length < MIN_PASSWORD) return Alert.alert(WEAK_PASSWORD_RULE);
    setBusy(true);
    try {
      if (google) return await completeGoogle({ name: v.name, title: v.title, practice, clinicName: v.clinicName, legal: versions ?? undefined });
      const { needsConfirmation } = await signUp({
        email: v.email, password: v.password, name: v.name, title: v.title, teamCode: join ? v.teamCode : '', practice, legal: versions ?? undefined,
        // Bireysel uzmanın çalışma alanı kendi adıyla açılır; ailelere ve raporda uzmanın adı görünür
        clinicName: join ? '' : practice === 'solo' ? v.name.trim() : v.clinicName.trim(),
      });
      if (needsConfirmation) setSentTo(v.email.trim());
    } catch (e) {
      Alert.alert('Kayıt olunamadı', authErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <Layout title="E-postanı kontrol et" onBack={() => go('login', sentTo)}>
        <Notice icon="mail-open-outline" text={`${sentTo} adresine doğrulama e-postası gönderdik. İçindeki bağlantıya dokununca hesabın açılır.`} />
        <LinkText
          onPress={() => resendConfirmation(sentTo)
            .then(() => Alert.alert('Gönderildi', 'E-postayı tekrar gönderdik.'))
            .catch((e) => Alert.alert('Gönderilemedi', authErrorText(e)))}
        >
          E-posta gelmedi mi? Tekrar gönder
        </LinkText>
      </Layout>
    );
  }

  const clinic = !join && practice === 'clinic';
  return (
    <Layout
      title={clinic ? 'Klinik kaydı' : 'Uzman kaydı'}
      subtitle={google && !clinic ? `${session?.user.email ?? 'Hesabın'} ile devam ediyorsun. Hesabını açmak için bilgilerini tamamla.` : clinic ? 'Kliniğinin sahibiysen bu hesabı aç. Ekibini sonra Hesap sayfasından kurarsın.' : undefined}
      onBack={() => go('login')}
    >
      {noAccount && <Notice icon="person-add-outline" text="Bu e-postayla bir uzman hesabı bulunamadı. Aşağıdan yeni hesabını aç." />}
      {initialJoin && <Notice icon="people-outline" text="Kliniğin ekibine katılmak için önce kendi hesabını aç. Sonra Hesap › Kişisel kodun'u klinik sahibine ver; seni eklediğinde onay sana gelir." />}
      {join && (
        <Input {...field(0)} value={teamCode} onChangeText={(t) => setTeamCode(t.toUpperCase())} placeholder="Kod (klinik sahibinden, 8 karakter)"
          autoCapitalize="characters" autoCorrect={false} maxLength={8} />
      )}
      <Input {...field(1)} value={name} onChangeText={setName} placeholder="Adın soyadın" autoComplete="name" textContentType="name" autoCapitalize="words" autoCorrect={false} />
      <Input {...(google && !clinic ? field(2, null) : field(2))} value={title} onChangeText={setTitle} placeholder="Unvanın (ör. Klinik Psikolog)" />
      {clinic && <Input {...(google ? field(3, null) : field(3))} value={clinicName} onChangeText={setClinicName} placeholder="Kliniğinin adı" autoCapitalize="words" autoCorrect={false} />}
      {!google && (
        <>
          <Input {...field(4)} value={email} onChangeText={setEmail} placeholder="E-posta" keyboardType="email-address"
            autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
          <Input value={password} onChangeText={setPassword} placeholder={`Şifre (en az ${MIN_PASSWORD} karakter)`} secure
            autoComplete="new-password" textContentType="newPassword" {...field(5, submit)} />
        </>
      )}
      {/* Tek kısa satır (kullanıcı kararı 28 Ekim 2026): kutu yalnız sözleşmeler için; aydınlatma ve gizlilik bilgilendirmedir */}
      {!!legal && (
        <View style={{ marginTop: 2, gap: 10 }}>
          {contractHasKept(legal['sozlesme-uzman']) && <Text style={[styles.small, { fontSize: 13, lineHeight: 19 }]} testID="kept-signup">{KEPT_SIGNUP}</Text>}
          <CheckRow small label="Hizmet Sözleşmesi ve Veri İşleme Eki'ni kabul ediyorum" checked={agree} onToggle={() => setAgree((a) => !a)}>
            <InlineLink onPress={() => openLegal('sozlesme-uzman', legal['sozlesme-uzman'])}>Hizmet Sözleşmesi</InlineLink>
            {' ve '}
            <InlineLink onPress={() => openLegal('veri-isleme-eki', legal['veri-isleme-eki'])}>Veri İşleme Eki</InlineLink>
            {'\'ni kabul ediyorum. '}
            {!!legal['aydinlatma-uzman'] && (
              <InlineLink onPress={() => openLegal('aydinlatma-uzman', legal['aydinlatma-uzman'])}>Aydınlatma</InlineLink>
            )}
            {!!legal['aydinlatma-uzman'] && ' · '}
            <InlineLink onPress={() => openLegal('gizlilik')}>Gizlilik</InlineLink>
          </CheckRow>
        </View>
      )}
      <Cta label={google ? 'Hesabımı aç' : 'Kayıt ol'} onPress={submit} busy={busy} disabled={!!legal && !agree} />
      {!google && <SocialButtons />}
      <LinkText onPress={() => go('login')}>{google ? 'Vazgeç, girişe dön' : 'Zaten hesabın var mı? Giriş yap'}</LinkText>
      {!join && (
        <Pressable onPress={() => setPractice(clinic ? 'solo' : 'clinic')} accessibilityRole="button" hitSlop={6} style={styles.switch}>
          <Text style={styles.switchText}>{clinic ? 'Bireysel hesap açacağım' : 'Klinik hesabı açmak istiyorum'}</Text>
        </Pressable>
      )}
    </Layout>
  );
}

/* ---------- Şifremi unuttum ---------- */

export function ForgotPasswordScreen({ go, initialEmail = '' }: { go: Go; initialEmail?: string }) {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail, emailNow] = useLive(initialEmail);
  const [busy, setBusy, busyNow] = useLive(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (busyNow()) return;
    const mail = emailNow();
    if (!isEmail(mail)) return Alert.alert('Geçerli bir e-posta adresi yaz.');
    setBusy(true);
    try {
      await sendPasswordReset(mail);
      setSent(true);
    } catch (e) {
      Alert.alert('Gönderilemedi', authErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Şifremi unuttum" subtitle="E-posta adresine şifre yenileme bağlantısı gönderelim." onBack={() => go('login', email)}>
      {sent ? (
        <Notice icon="mail-open-outline" text={`${email.trim()} adresine bir bağlantı gönderdik. Bağlantıyı aç; uygulama açılınca yeni şifreni belirle.`} />
      ) : (
        <>
          <Input value={email} onChangeText={setEmail} placeholder="E-posta" keyboardType="email-address"
            autoCapitalize="none" autoComplete="email" textContentType="emailAddress" onSubmitEditing={submit} />
          <Cta label="Bağlantı gönder" onPress={submit} busy={busy} />
        </>
      )}
    </Layout>
  );
}

/* ---------- Yeni şifre (e-postadaki bağlantıdan gelinir) ---------- */

export function NewPasswordScreen() {
  const field = useFieldChain();
  const { updatePassword, signOut, session, recovery, cancelPasswordChange } = useAuth();
  // Girişteki "şifren güvenli değil" önerisinden gelindi: geri düğmesi vazgeçer, oturum açık kalır (bağlantıdan gelişte çıkış yapar)
  const voluntary = !recovery;
  const [password, setPassword, passwordNow] = useLive('');
  const [again, setAgain, againNow] = useLive('');
  const [busy, setBusy, busyNow] = useLive(false);

  const submit = async () => {
    if (busyNow()) return;
    const pass = passwordNow();
    if (pass.length < MIN_PASSWORD) return Alert.alert(WEAK_PASSWORD_RULE);
    if (pass !== againNow()) return Alert.alert('Şifreler aynı değil.');
    setBusy(true);
    try {
      await updatePassword(pass);
      Alert.alert('Şifren güncellendi');
    } catch (e) {
      Alert.alert('Şifre güncellenemedi', authErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Yeni şifre belirle"
      subtitle={`${session?.user.email ?? 'Hesabın'} için yeni bir şifre seç.${voluntary ? '' : ' Bu e-posta senin değilse geri dön.'}`}
      onBack={voluntary ? cancelPasswordChange : signOut}>
      <Input {...field(0)} value={password} onChangeText={setPassword} placeholder={`Yeni şifre (en az ${MIN_PASSWORD} karakter)`} secure
        autoComplete="new-password" textContentType="newPassword" />
      <Input value={again} onChangeText={setAgain} placeholder="Yeni şifre (tekrar)" secure
        autoComplete="new-password" textContentType="newPassword" {...field(1, submit)} />
      <Cta label="Şifreyi kaydet" onPress={submit} busy={busy} />
    </Layout>
  );
}

/* ---------- E-posta bağlantısı (web; ortak akislar.md 30) ---------- */

// Bağlantı açılınca hemen doğrulanmaz: "Devam et" (e-posta tarayıcıları tek kullanımlık anahtarı tüketmesin).
// Telefonun / tabletin tarayıcısında bağlantıyı uygulamaya aktarma seçeneği de var (uygulama yüklüyse açılır).
export function LinkConfirmScreen() {
  const { pendingLink, confirmLink, dismissLink } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!pendingLink) return null;
  const copy = linkCopy(pendingLink.type);
  const go = async () => {
    setBusy(true);
    try { await confirmLink(); } finally { setBusy(false); }
  };
  return (
    <Layout title={copy.title} subtitle={copy.text}>
      <Cta label="Devam et" onPress={go} busy={busy} />
      {mobileBrowser() && (
        <LinkText onPress={() => { Linking.openURL(appLinkFor(pendingLink)).catch(() => {}); dismissLink(); }}>Uygulama yüklüyse uygulamada aç</LinkText>
      )}
      <LinkText onPress={dismissLink}>Vazgeç</LinkText>
    </Layout>
  );
}

// Bağlantıyla e-posta onaylandı: hesabın e-postası yazar (başkasının bağlantısıyla girildiyse fark edilsin)
export function EmailConfirmedScreen() {
  const { confirmedEmail, clearConfirmed, signOut } = useAuth();
  const web = Platform.OS === 'web';
  return (
    <Layout title="E-postan onaylandı"
      subtitle={`${confirmedEmail || 'Hesabın'} hesabı hazır.${web && mobileBrowser() ? ' Uygulamada e-posta ve şifrenle giriş yapabilirsin.' : ''}`}>
      <Cta label={web ? "Web'de devam et" : 'Devam et'} onPress={clearConfirmed} />
      {web && mobileBrowser() && (
        <LinkText onPress={() => { Linking.openURL(APP_AUTH_URL).catch(() => {}); }}>Uygulamada devam et</LinkText>
      )}
      <LinkText onPress={() => { clearConfirmed(); signOut(); }}>Bu e-posta senin değilse çıkış yap</LinkText>
    </Layout>
  );
}

const styles = StyleSheet.create({
  or: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orLine: { flex: 1, height: 1, backgroundColor: colors.line },
  google: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#747775' },   // Google'ın "light" düğmesi: koyu görünümde de aynı
  googleText: { fontSize: 16, fontWeight: '600', color: '#1F1F1F' },
  safe: { flex: 1, ...pageBg },
  scroll: { padding: 24, paddingTop: 8, flexGrow: 1 },
  column: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...glass.controlFloat },
  brand: { fontSize: 13, fontWeight: '700', color: colors.muted, letterSpacing: 1, marginTop: 28 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 6 },
  subtitle: { fontSize: 13, color: colors.muted, marginTop: 6, lineHeight: 19 },
  small: { fontSize: 12, color: colors.muted },
  seg: { flexDirection: 'row', ...glass.control, backgroundColor: colors.inset, borderRadius: 10, padding: 3 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  segActive: { ...glass.control, backgroundColor: colors.card },
  teamBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, padding: 14, marginTop: 8, ...glass.card },
  teamTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  // Klinik / bireysel geçişi: bilerek küçük ve soluk (uzmanların çoğu bireysel); dokunma alanı iç boşlukla büyür
  switch: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 8 },
  switchText: { fontSize: 12, color: colors.muted, textDecorationLine: 'underline' },
});
