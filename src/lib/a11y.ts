import { Platform } from 'react-native';

/**
 * Seçili öğe (menüde açık bölüm, takvimde bakılan gün, listede açık kayıt) ekran okuyucuya böyle söylenir.
 * Web'de düğme `aria-selected` taşıyamaz, karşılığı `aria-current`. Seçenek (radio), onay kutusu ve sekme bunu kullanmaz:
 * onlarda `aria-checked` / `aria-selected` doğrudan yazılır.
 * `accessibilityState` kullanılmaz: web kitaplığı (react-native-web) onu hiç okumuyor, durum ekran okuyucuya gitmiyordu.
 */
export const currentProps = (on: boolean): object => (Platform.OS === 'web' ? (on ? { 'aria-current': 'true' } : {}) : { 'aria-selected': on });
