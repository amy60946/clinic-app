import * as Haptics from 'expo-haptics';

// Çok hafif dokunsal geri bildirim (iPhone / iPad). Hata yutulur, beklenmez.
// tick: sekme / menü seçimi · tap: eylem düğmesi. Web'de haptics.web.ts (boş).
export function tick(): void {
  try { Haptics.selectionAsync().catch(() => {}); } catch { /* yok say */ }
}

export function tap(): void {
  try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); } catch { /* yok say */ }
}
