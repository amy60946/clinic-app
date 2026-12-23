import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';
import { googleVisible } from './accountKind';

// Google ile giriş ve kayıt (ortak karar 23 Aralık 2026): her platformda Supabase OAuth + PKCE. İstemci kimliği ve
// gizli anahtar yalnız Supabase panelinde; uygulamada değer yok.
// Apple 4.8: Google olan iOS sürümünde e-postayı gizleyebilen eşdeğer giriş de gerekir. O gelene kadar iOS'ta düğme yok.
const IOS_READY = false;

const base = process.env.EXPO_PUBLIC_SUPABASE_URL, key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
let known: Promise<boolean> | null = null;
function enabled(): Promise<boolean> {
  known ??= fetch(`${base}/auth/v1/settings`, { headers: { apikey: key ?? '' } })
    .then(async (r) => googleVisible(await r.json(), Platform.OS, IOS_READY))
    .catch(() => { known = null; return false; });   // ağ yoksa sonraki açılışta yeniden sorulur
  return known;
}

// Sağlayıcı Supabase'de açılana kadar düğme görünmez (uygulama sürümü gerekmeden açılır)
export function useGoogleOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => { let live = true; enabled().then((v) => { if (live) setOn(v); }); return () => { live = false; }; }, []);
  return on;
}

// url: dönüş adresi (?code=) · null: kişi vazgeçti ya da (web'de) tarayıcı Google'a gitti
export async function openGoogle(redirectTo: string): Promise<string | null> {
  const web = Platform.OS === 'web';
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo, skipBrowserRedirect: !web, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
  if (web || !data?.url) return null;
  const r = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  return r.type === 'success' ? r.url : null;
}
