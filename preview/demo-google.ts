import { supabase } from './supabase';

// Önizleme: Google penceresi açılmaz, deneme hesabı seçilmiş sayılır (demo-supabase.ts signInWithOAuth)
export const useSocialOn = () => ({ google: true, apple: false });
export async function openGoogle(redirectTo: string): Promise<string | null> {
  await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  return `${redirectTo}&code=onizleme-${Date.now()}`;
}
