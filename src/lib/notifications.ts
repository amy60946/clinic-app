import { permissionState, type PushResult } from './notificationState';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { createSerial, within } from './serial';
import { isoStamp } from './mergeReload';
import { createTapGate } from './notificationTap';

// Bildirimler: satırları sunucu tetikleyicileri yazar (ortak/supabase/migrations/20261019130000_notifications.sql);
// burada iPhone/iPad'in Apple (APNs) cihaz anahtarı kaydedilir ve uygulama açıkken gelen bildirim gösterilir.
// Gönderimi Supabase Edge Function push-apns yapar (ortak/supabase/functions/push-apns, konu com.clinicapp.uzman).
// ParentApp'in src/lib/notifications.ts dosyasıyla aynı; yalnız uygulama 'clinic'.
const TOKEN_KEY = 'push-token';
const STALE_KEY = 'push-token-stale'; // çıkışta sunucudan silinemeyen anahtar
const OFF_KEY = 'push-off'; // uzman cihaza bildirimi kapattıysa '1'

export type AppNotification = {
  id: number; kind: string; title: string; body: string; data: Record<string, any>;
  childId?: string; createdAt: string; readAt?: string;
};

export const toNotification = (r: any): AppNotification => ({
  id: r.id, kind: r.kind, title: r.title, body: r.body ?? '', data: r.data ?? {},
  childId: r.child_id ?? undefined, createdAt: isoStamp(r.created_at), readAt: r.read_at ?? undefined,
});

// Bildirimin ilgilendirdiği çocuklar: tek çocukta child_id, toplu paylaşım / davranış kaydında data.links / data.items
export function notificationChildren(n: Pick<AppNotification, 'childId' | 'data'>): string[] {
  const ids = new Set<string>();
  if (n.childId) ids.add(n.childId);
  if (typeof n.data?.child_id === 'string') ids.add(n.data.child_id);
  for (const key of ['links', 'items']) {
    const list = n.data?.[key];
    if (Array.isArray(list)) list.forEach((x) => { if (typeof x?.child_id === 'string') ids.add(x.child_id); });
  }
  return [...ids];
}

// Uygulama açıkken de üstte göster
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true,
    }),
  });
}

export async function pushEnabled() {
  return (await AsyncStorage.getItem(OFF_KEY)) !== '1';
}

// Android 8+: bildirim bir kanala bağlı olmalı; Android 13+'ta izin penceresi kanal yokken açılmaz. Sunucu (FCM) aynı
// kanal adını gönderir (ortak push işlevi, `default`). iOS ve web'de bir şey yapmaz.
export const ANDROID_CHANNEL = 'default';
async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
    name: 'Bildirimler',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

// Kayıt sonucu tercihten ayrı tutulur. Geçici hatadan sonra ön plana dönüşte tekrar denenir.
let registrationVersion = 0;
// Anahtar kaydı ve silme sunucuya sırayla gider; `epoch` her silmede artar, önceden başlamış kayıt geçersiz olur
const serial = createSerial();
let epoch = 0;
const WAIT = 5000;
const LATE = { error: new Error('Sunucu yanıt vermedi') } as { error: Error | null };
let result: PushResult = Platform.OS === 'web' ? 'unavailable' : 'off';
const listeners = new Set<() => void>();
export const pushResult = () => result;
export function subscribePush(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publishPush(next: PushResult) {
  result = next;
  listeners.forEach(listener => listener());
}

// Cihazın bildirim izni (sistem penceresi açılmaz); web'de izin yok
export async function pushPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  try {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    return permissionState(status, Platform.OS === 'android' && Number(Platform.Version) >= 33 && canAskAgain);
  } catch { return 'denied'; }
}

// Girişten sonra çağrılır: izin ister, anahtarı sunucuya kaydeder. Hata uygulamayı durdurmaz.
// prompt: false → sistem izin penceresi AÇILMAZ; izin daha önce verildiyse anahtar kaydedilir, sorulmadıysa 'undetermined' döner
export async function registerForPush(opts: { prompt?: boolean } = {}): Promise<PushResult> {
  const version = ++registrationVersion;
  const next = await registerDevice(opts);
  if (Platform.OS === 'android' && version === registrationVersion) publishPush(next);
  return next;
}

async function registerDevice(opts: { prompt?: boolean }): Promise<PushResult> {
  if (Platform.OS === 'web') return 'unavailable';
  const at = epoch;   // bu arada çıkış yapılırsa kayıt bırakılır
  await serial(dropStaleTokens);
  if (!(await pushEnabled())) return 'off';
  try {
    await ensureAndroidChannel();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && opts.prompt === false) return status === 'undetermined' ? 'undetermined' : 'denied';
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return 'denied';
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    if (typeof token !== 'string' || !token) return 'unavailable';
    const done = await serial(async () => {
      if (at !== epoch) return false;
      const old = await AsyncStorage.getItem(TOKEN_KEY);
      if (old && old !== token) await saveStale([...new Set([...(await staleTokens()), old])]);   // cihaz anahtarı yenilendi: eskisi de silinsin
      await AsyncStorage.setItem(TOKEN_KEY, token);   // önce cihaza: hemen ardından çıkış yapılırsa silinecek anahtar bilinsin
      const sent = Promise.resolve(supabase.rpc('register_push_token', { p_token: token, p_app: 'clinic', p_platform: Platform.OS }));
      const res = await within<{ error: Error | null }>(sent, WAIT, LATE);
      if (res === LATE) sent.then((x) => { if (!x.error && at !== epoch) lateRegister(token); }, () => {});
      const { error } = res;
      if (error) throw error;
      await saveStale((await staleTokens()).filter((t) => t !== token));   // yeniden kullanımda
      return true;
    });
    if (!done) return 'off';
    return 'ok';
  } catch (e) {
    console.warn('Push kaydı yapılamadı', e);
    return 'unavailable';
  }
}

// Önceki çıkışta sunucudan silinemeyen anahtar: oturum açıkken yeniden denenir (silinene kadar saklanır)
async function staleTokens(): Promise<string[]> {
  try { const v = JSON.parse((await AsyncStorage.getItem(STALE_KEY)) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
const saveStale = (l: string[]) => (l.length ? AsyncStorage.setItem(STALE_KEY, JSON.stringify(l)) : AsyncStorage.removeItem(STALE_KEY));
async function dropStaleTokens() {
  const all = await staleTokens();
  if (!all.length) return;
  const left: string[] = [];
  for (const t of all) if ((await within(supabase.rpc('unregister_push_token', { p_token: t }), WAIT, LATE)).error) left.push(t);
  await saveStale(left);
}

// Zaman aşımına uğrayan kayıt, çıkıştan sonra sunucuda tamamlandı: cihaz bildirimi bırakır, satır sonraki oturumda silinir.
// Bu arada yeni oturum aynı anahtarı kaydettiyse onun kaydı yinelenir.
async function lateRegister(token: string) {
  if ((await AsyncStorage.getItem(TOKEN_KEY)) === token) { await registerForPush({ prompt: false }); return; }
  await serial(async () => { await saveStale([...new Set([...(await staleTokens()), token])]); });
  await Notifications.unregisterForNotificationsAsync().catch(() => {});
}

// Çıkışta ya da uzman kapatınca: bu cihaza artık push gitmez (uygulama içi liste sürer)
export async function unregisterPush() {
  if (Platform.OS === 'web') return;
  epoch++;
  const done = await within(serial(removeToken).then(() => true), WAIT + 1000, false);
  // sırada bekleyen işler uzadıysa çıkış beklemez; silme arkada sürer, cihaz bildirimi hemen bırakır
  if (!done) await Notifications.unregisterForNotificationsAsync().catch(() => {});
}
async function removeToken() {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  const { error } = await within(supabase.rpc('unregister_push_token', { p_token: token }), WAIT, LATE);
  if (!error) { await AsyncStorage.removeItem(TOKEN_KEY); return; }
  // Sunucu silemedi (ağ yok): anahtar cihazda geçersiz kılınır, bu cihaza bildirim düşmez; sunucudaki satır sonraki açılışta silinir
  await saveStale([...new Set([...(await staleTokens()), token])]);
  await AsyncStorage.removeItem(TOKEN_KEY);
  await Notifications.unregisterForNotificationsAsync().catch(() => {});
}

export async function setPushEnabled(on: boolean) {
  if (on) {
    await AsyncStorage.removeItem(OFF_KEY);
    return registerForPush();
  }
  await AsyncStorage.setItem(OFF_KEY, '1');
  if (Platform.OS === 'android') {
    registrationVersion++;
    publishPush('off');
  }
  await unregisterPush();
  return 'off' as const;
}

export async function setBadge(n: number) {
  if (Platform.OS === 'web') return;
  try { await Notifications.setBadgeCountAsync(n); } catch { /* izin yoksa önemsiz */ }
}

// Bildirime (telefonda) dokununca: data.kind'a göre hangi ekran açılacak
// Android (FCM): veri alanları yalnız metin taşır. Sunucu (ortak push-apns, Android bölümü) bütün veriyi ayrıca `body`
// alanında JSON olarak da gönderir; iç içe değerler JSON metnidir. iOS'taki nesneyle aynı biçime getirilir.
export function pushData(raw: unknown): Record<string, any> {
  const d: Record<string, any> = raw && typeof raw === 'object' ? { ...(raw as Record<string, any>) } : {};
  if (typeof d.body === 'string') {
    try { const b = JSON.parse(d.body); if (b && typeof b === 'object' && !Array.isArray(b)) Object.assign(d, b); } catch { /* düz metin */ }
  }
  for (const [k, v] of Object.entries(d)) {
    if (typeof v === 'string' && /^[[{]/.test(v)) { try { d[k] = JSON.parse(v); } catch { /* düz metin */ } }
  }
  return d;
}

const firstTap = createTapGate();
export function onNotificationTap(handler: (data: Record<string, any>) => void) {
  if (Platform.OS === 'web') return () => {};
  let live = true;
  const handle = (r: Notifications.NotificationResponse | null) => {
    if (!live || !r || !firstTap(r)) return;
    handler(pushData(r.notification.request.content.data));
  };
  Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => { live = false; sub.remove(); };
}
