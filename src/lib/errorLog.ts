import { Platform } from 'react-native';
import * as Application from 'expo-application';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createErrorLog, errorClass, errorPlace, isExpected, serverClass, serverPlace, type ErrorRow } from './errorCore';

// Uygulama hata kaydı (kendi sunucumuz, üçüncü taraf yok; ortak akislar.md 9.1). Uzaktan ayar `app_errors` açılana kadar hiçbir
// şey biriktirmez ve göndermez. Bu dosya supabase.ts'i içe aktarmaz (oradan çağrılır); gönderimi clientConfig.tsx bağlar.
export const ERRORS_FLAG = 'app_errors';
const KEY = 'clinic.errors.v1';
const web = Platform.OS === 'web';
const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0';
// Web'de yayın günü (tools/web/build-uzman.sh yazar)
const build = Number(web ? process.env.EXPO_PUBLIC_BUILD_DAY : Application.nativeBuildVersion) || 0;
const os = web ? 0 : parseInt(String(Platform.OS === 'android' ? (Platform.constants as { Release?: string }).Release : Platform.Version), 10) || 0;

/* O an açık ekran (ortak app_error_screens listesi). Sayfa çizilirken yazılır: çizim hatası da doğru ekrana düşsün. */
let page = 'auth';
const covers: string[] = [];
export const markScreen = (name: string) => { page = name; };
// Sayfanın üstüne açılan pencere; dönen işlev kapatır (useEffect temizliği)
export function coverScreen(name: string) {
  covers.push(name);
  return () => { const i = covers.lastIndexOf(name); if (i >= 0) covers.splice(i, 1); };
}

const log = createErrorLog({
  store: { read: () => AsyncStorage.getItem(KEY), write: (v) => AsyncStorage.setItem(KEY, v), remove: () => AsyncStorage.removeItem(KEY) },
  env: () => ({ version, build, os, screen: covers[covers.length - 1] ?? page }),
});
export const setErrorLogging = log.setOn;
export const connectErrorLog = (send: (rows: ErrorRow[], platform: string) => Promise<boolean>) =>
  log.connect((rows) => send(rows, Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web'));

const note = (kind: 'screen' | 'uncaught', e: unknown, componentStack?: string | null) =>
  isExpected(e) ? Promise.resolve() : log.record(kind, errorClass(e), errorPlace(e, componentStack));
export const noteScreenError = (e: unknown, componentStack?: string | null) => { note('screen', e, componentStack); };

// Veritabanı ve Edge Function yanıtları (supabase.ts). Yanıtın kopyasından yalnız hata kodu okunur.
export function watchResponse(url: string, answer: Promise<Response>): Promise<Response> {
  const place = serverPlace(url);
  if (!place || place === 'track_app_errors' || !log.active()) return answer;
  answer.then((res) => {
    if (res.ok) return;
    res.clone().json().then((b: { code?: unknown } | null) => (typeof b?.code === 'string' ? b.code : undefined), () => undefined)
      .then((code) => { if (code !== 'P0001') log.record('server', serverClass(res.status, code), place); });
  }).catch((e) => { if (e?.name === 'AbortError' || e?.name === 'TimeoutError') log.record('server', 'timeout', place); });
  return answer;
}

// Yakalanmamış hatalar; index.ts'te bir kez. Önceki işleyici her durumda çalışır.
export function watchUncaught() {
  if (web) {
    if (typeof window === 'undefined') return;
    // tarayıcı eklentilerinin hataları bizim değil: yığında kendi adresimiz yoksa sayılmaz
    const ours = (e: unknown) => String((e as Error | null)?.stack ?? '').includes(window.location.origin);
    window.addEventListener('error', (ev) => { if (ours(ev.error)) note('uncaught', ev.error); });
    window.addEventListener('unhandledrejection', (ev) => { if (ours(ev.reason)) note('uncaught', ev.reason); });
    return;
  }
  type Handler = (e: unknown, fatal?: boolean) => void;
  const utils = (globalThis as { ErrorUtils?: { getGlobalHandler: () => Handler; setGlobalHandler: (h: Handler) => void } }).ErrorUtils;
  if (!utils) return;
  const before = utils.getGlobalHandler();
  utils.setGlobalHandler((e, fatal) => {
    const written = note('uncaught', e);
    if (!fatal || __DEV__ || !log.active()) { before(e, fatal); return; }
    // Önceki işleyici uygulamayı kapatır: satır cihaza yazılsın diye en çok yarım saniye beklenir
    let passed = false;
    const pass = () => { if (!passed) { passed = true; before(e, fatal); } };
    written.then(pass, pass); setTimeout(pass, 500);
  });
}
