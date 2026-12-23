import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import { consentStore, readConsent, type ConsentState } from './consentCore';

// Tanıtım e-postası izni (Oguz 23 Aralık 2026; ortak akislar.md 34, veritabani.md 55). Bildirim tercihlerinden ayrı, kapalı başlar.
// Metin sunucudan gelir ve aynen gösterilir: izin, gösterilen metnin sürümüyle kaydedilir.
const io = {
  load: async () => {
    const { data, error } = await supabase.rpc('marketing_consent', { p_app: 'clinic' });
    if (error && (error.code === 'PGRST202' || error.code === '42883')) return null;   // sunucuda henüz yok
    if (error) throw error;
    return readConsent(data);
  },
  save: async (on: boolean, version: string) => {
    const { data, error } = await supabase.rpc('marketing_consent_set', { p_app: 'clinic', p_on: on, p_version: version, p_platform: Platform.OS });
    if (error) throw error;
    return readConsent(data);
  },
};

export function useMarketingConsent() {
  const [state, setState] = useState<ConsentState>({ consent: null, busy: false });
  const store = useMemo(() => consentStore(io, setState), []);
  useEffect(() => { store.load(); }, [store]);
  return { ...state, load: store.load, save: store.save };
}
