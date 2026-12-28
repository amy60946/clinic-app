import { supabase } from './supabase';

// "Hatırlatmalar ve ipuçları" tercihi sunucuda (clinician_notification_prefs; ortak akislar.md 25 "Tercih"): bütün cihazlarda aynı.
// Okunamazsa null (varsayılan açık sayılmaz, ekran "Yeniden dene" gösterir).
export async function readServerTips(): Promise<boolean | null> {
  try {
    const { data, error } = await supabase.rpc('clinician_notification_prefs');
    const tips = (data as { tips?: unknown } | null)?.tips;
    return !error && typeof tips === 'boolean' ? tips : null;
  } catch { return null; }
}

export async function writeServerTips(on: boolean): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('clinician_notification_prefs_set', { p_key: 'tips', p_on: on });
    return !error;
  } catch { return false; }
}
