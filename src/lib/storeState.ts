import { Linking, Platform } from 'react-native';
import * as store from './store';

// Mağazanın abonelik sayfası (iptal, sürdürme, ödeme yöntemi). Uygulama içi sayfa açılamıyorsa App Store abonelikler adresi.
export async function openAppleSubscriptions(userId: string): Promise<void> {
  if (await store.storeOpenSubscriptions(userId)) return;
  if (Platform.OS === 'web' && typeof window !== 'undefined') { window.open(store.MANAGE_URL, '_blank', 'noopener'); return; }
  await Linking.openURL(store.MANAGE_URL).catch(() => {});
}
