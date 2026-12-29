import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { watchResponse } from './errorLog';
import { oneTimeFetch } from './oneTimeFetch';
import { getWorkspace } from './workspace';
import { WS_PIN } from './workspaceState';

// Değerler proje kökündeki .env dosyasından gelir (bkz. .env.example).
// Gerçek anahtarları koda veya depoya yazma.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const isSupabaseConfigured = !!url && !!key;

if (!isSupabaseConfigured) {
  console.warn('Supabase ayarlı değil: .env içinde EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_KEY tanımla.');
}

// Seçili çalışma alanı (workspace.tsx) veritabanı isteklerine ve üyelik işlevine `x-clinic-id` başlığıyla eklenir.
// Öteki Edge Function'lar ve Storage başlığı almaz (tarayıcıda izin verilmeyen başlık isteği bozmasın).
// İstek açıldığı alana sabitlenmişse (`WS_PIN`; ör. hesap değişirken kapanan seans penceresinin son kaydı) o alan geçerlidir.
const workspaceFetch: typeof fetch = (input, init) => {
  const given = new Headers(init?.headers ?? (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined));
  const pin = given.get(WS_PIN);
  if (pin !== null) { given.delete(WS_PIN); init = { ...init, headers: given }; }
  const ws = pin !== null ? pin || null : getWorkspace();
  const target = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
  if (!ws || !(target.includes('/rest/v1/') || target.includes('/functions/v1/clinic-billing'))) return watchResponse(target, fetch(input, init));
  given.set('x-clinic-id', ws);
  return watchResponse(target, fetch(input, { ...init, headers: given }));
};

export const supabase = createClient(url ?? 'https://ayarlanmadi.supabase.co', key ?? 'ayarlanmadi', {
  // oneTimeFetch: e-posta bağlantısı ve Google / Apple dönüşü uygulama öne gelince gider, ağ hatasında yeniden denenir
  global: { fetch: oneTimeFetch(workspaceFetch, AppState) },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // E-posta bağlantıları ?code= ile gelir; kod yalnız bağlantıyı isteyen cihazda oturuma çevrilebilir
    // (başkasının bağlantısıyla sessizce onun hesabına girilemez).
    flowType: 'pkce',
  },
});

// Uygulama ön plandayken oturum yenilemesi açık, arka planda kapalı.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});


// Şifre denetimi: ayrı ve saklanmayan bir oturumla. Ana oturum değişmez; ikinci adımı geçmiş oturum birinci adıma düşmez
// ve ekrandaki veri boşalmaz (ortak sozlesme/uzman-guvenligi.md §1, 6).
export async function checkPassword(email: string, password: string) {
  const c = createClient(url ?? 'https://ayarlanmadi.supabase.co', key ?? 'ayarlanmadi', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'mm-sifre-denetimi' },
  });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (!error) await c.auth.signOut({ scope: 'local' }).catch(() => {});
  return error;
}
