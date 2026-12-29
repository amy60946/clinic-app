import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import './src/lib/webAlert';
import AppStatusBar from './src/components/AppStatusBar';
import { loadAppearance, useAppearanceReady } from './src/lib/appearance';
import { AuthProvider, useAuth } from './src/lib/auth';
import { colors, pageBg } from './src/theme';
import {
  LoginScreen, SignUpScreen, ForgotPasswordScreen, NewPasswordScreen, LinkConfirmScreen, EmailConfirmedScreen, AuthRoute,
} from './src/screens/AuthScreens';
import HomeScreen from './src/screens/HomeScreen';
import { NotificationsProvider } from './src/lib/notificationsContext';
import { startTracking } from './src/lib/track';
import { ClientConfigProvider } from './src/lib/clientConfig';
import ConfigGate from './src/screens/ConfigGate';
import MfaGate from './src/screens/MfaGate';
import LockGate from './src/screens/LockGate';
import ConnectionWait from './src/screens/ConnectionWait';
import CookieNotice from './src/components/CookieNotice';
import { LayoutProvider } from './src/lib/layout';
import { markScreen } from './src/lib/errorLog';
import ScreenGuard from './src/components/ScreenGuard';
import { KeyboardSpace } from './src/components/KeyboardSpace';
import { WorkspaceProvider } from './src/lib/workspace';

function Loading({ text }: { text?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, ...pageBg }}>
      <ActivityIndicator color={colors.ink} />
      {!!text && <Text style={{ fontSize: 15, color: colors.text }} accessibilityLiveRegion="polite">{text}</Text>}
    </View>
  );
}

// Tanıtım sitesinden gelen bağlantı (yalnız web): /app/?kayit → kayıt, /app/?kod → ekip koduyla katıl, yoksa giriş
function linkedRoute(): AuthRoute {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'login';
  const q = new URLSearchParams(window.location.search);
  return q.has('kayit') ? 'signup' : q.has('kod') ? 'join' : 'login';
}

function AuthFlow() {
  const { noAccount, clearNoAccount } = useAuth();
  const [route, setRoute] = useState<{ name: AuthRoute; email?: string }>(() => ({ name: noAccount ? 'noaccount' : linkedRoute() }));
  useEffect(() => clearNoAccount(), [clearNoAccount]);
  const go = (name: AuthRoute, email?: string) => setRoute({ name, email });
  if (route.name === 'signup' || route.name === 'join' || route.name === 'noaccount') {
    return <SignUpScreen key={route.name} go={go} initialJoin={route.name === 'join'} noAccount={route.name === 'noaccount'} />;
  }
  if (route.name === 'forgot') return <ForgotPasswordScreen go={go} initialEmail={route.email} />;
  return <LoginScreen key={route.email ?? ''} go={go} initialEmail={route.email} />;
}

function Root() {
  const { session, loading, offline, recovery, passwordChange, signOut, pendingLink, confirmedEmail, googleNew, cancelGoogle, socialBusy } = useAuth();
  if (loading || !session || pendingLink || recovery || passwordChange || confirmedEmail !== null || googleNew) markScreen('auth');
  if (loading) return <Loading />;
  // E-posta bağlantısı web'de "Devam et"le doğrulanır (ortak akislar.md 30); açık oturum olsa da önce bu ekran
  if (pendingLink) return <LinkConfirmScreen />;
  // Yeni şifre ekranı: e-postadaki bağlantıdan (recovery) ya da girişteki "şifren güvenli değil" önerisinden (passwordChange)
  // (ikinci doğrulaması olan hesapta önce kod istenir; yoksa sunucu yeni şifreyi kabul etmez)
  if ((recovery || passwordChange) && session) return <MfaGate key={`sifre-${session.user.id}`} mode="password">{() => <NewPasswordScreen />}</MfaGate>;
  if (confirmedEmail !== null && session) return <EmailConfirmedScreen />;
  // Hesap cihazda duruyor, internet yok: giriş istenmez
  if (!session && offline) return <ConnectionWait />;
  // Google / Apple penceresi kapandı, oturum açılıyor: şifreli form değil bekleme görünür (form altta durur, yarım kalırsa geri gelir)
  if (!session) return (
    <View style={{ flex: 1 }}>
      <AuthFlow />
      {!!socialBusy && <View style={StyleSheet.absoluteFill}><Loading text={`${socialBusy} hesabın açılıyor…`} /></View>}
    </View>
  );
  // Google ile ilk giriş: ad, hesap türü ve sözleşme onayı alınmadan hesap açılmaz
  if (googleNew) return <SignUpScreen google go={() => { cancelGoogle(); }} />;
  return (
    <ClientConfigProvider key={session.user.id}>
      <ConfigGate onSignOut={signOut}>
        <MfaGate key={session.user.id}>
          {({ lock }) => {
            const panel = (
              <NotificationsProvider key={session.user.id} userId={session.user.id}>
                <Tracking />
                <WorkspaceProvider userId={session.user.id}>
                  <HomeScreen />
                </WorkspaceProvider>
              </NotificationsProvider>
            );
            // Otomatik kilit sunucudaki güvenlik güncellemesiyle birlikte devreye girer
            return lock ? <LockGate>{panel}</LockGate> : panel;
          }}
        </MfaGate>
      </ConfigGate>
    </ClientConfigProvider>
  );
}

// Giriş yapılınca birinci taraf kullanım kaydı (oturum + olaylar; ortak/sozlesme/akislar.md 9)
function Tracking() {
  useEffect(() => startTracking(), []);
  return null;
}

export default function App() {
  const ready = useAppearanceReady();
  useEffect(() => { loadAppearance(); }, []);
  // Görünüm ayarı okunurken açılış ekranının rengi sürer (app.json): koyu açılıştan sonra bir an bembeyaz ekran çıkmaz
  if (!ready) return Platform.OS === 'web' ? null : <View style={{ flex: 1, backgroundColor: '#171717' }} />;
  return (
    <SafeAreaProvider>
      <AppStatusBar />
      <LayoutProvider>
      <AuthProvider>
        <KeyboardSpace>
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1 }}><ScreenGuard><Root /></ScreenGuard></View>
            <CookieNotice />
          </View>
        </KeyboardSpace>
      </AuthProvider>
      </LayoutProvider>
    </SafeAreaProvider>
  );
}
