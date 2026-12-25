import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';
import { appleAvailable } from './appleAuth';
import { socialVisible, type SocialOn } from './accountKind';

// Google ile giriş ve kayıt (ortak karar 23 Aralık 2026): her platformda Supabase OAuth + PKCE. İstemci kimliği ve
// gizli anahtar yalnız Supabase panelinde; uygulamada değer yok.
// Apple 4.8: iOS'ta Google ancak Apple ile giriş de açıkken görünür.
const base = process.env.EXPO_PUBLIC_SUPABASE_URL, key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
const NONE: SocialOn = { google: false, apple: false };
const enabled = async (): Promise<SocialOn> => {
  try {
    const r = await fetch(`${base}/auth/v1/settings`, { headers: { apikey: key ?? '' } });
    return socialVisible(await r.json(), Platform.OS, await appleAvailable());
  } catch { return NONE; }
};

// Sağlayıcı Supabase'de açılana kadar düğme görünmez (uygulama sürümü gerekmeden açılır); ekran her açıldığında sorulur
export function useSocialOn(): SocialOn {
  const [on, setOn] = useState(NONE);
  useEffect(() => { let live = true; enabled().then((v) => { if (live) setOn(v); }); return () => { live = false; }; }, []);
  return on;
}

// url: dönüş adresi (?code=) · null: kişi vazgeçti ya da (web'de) tarayıcı Google'a gitti
// null: web, sayfa Google'a gidiyor; false: pencere dönüş adresi olmadan kapandı
export async function openGoogle(redirectTo: string): Promise<string | null | false> {
  const web = Platform.OS === 'web';
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo, skipBrowserRedirect: !web, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
  if (web) return null;
  if (!data?.url) return false;
  const r = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  return r.type === 'success' ? r.url : false;
}
