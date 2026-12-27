import { Platform } from 'react-native';

/**
 * Seçili öğe (menüde açık bölüm, takvimde bakılan gün, listede açık kayıt) ekran okuyucuya böyle söylenir.
 * Web'de düğme `aria-selected` taşıyamaz, karşılığı `aria-current`. Seçenek (radio), onay kutusu ve sekme bunu kullanmaz:
 * onlarda `aria-checked` / `aria-selected` doğrudan yazılır.
 * `accessibilityState` kullanılmaz: web kitaplığı (react-native-web) onu hiç okumuyor, durum ekran okuyucuya gitmiyordu.
 */
export const currentProps = (on: boolean): object => (Platform.OS === 'web' ? (on ? { 'aria-current': 'true' } : {}) : { 'aria-selected': on });

// Web'de boşluk tuşu: react-native-web boşluğu yalnız düğmede dinler; onay kutusu, seçenek, anahtar ve sekmede bir şey olmuyor,
// sayfa kayıyordu (klavyeyle kullanan için WAI-ARIA'da boşluk işaretler). Moyo Ebeveyn'deki kuralın aynısı.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    const el = e.target as HTMLElement | null;
    if (e.key !== ' ' || e.repeat || !el || !/^(checkbox|radio|switch|tab)$/.test(el.getAttribute?.('role') ?? '') || /^(INPUT|BUTTON)$/.test(el.tagName)) return;
    e.preventDefault(); // sayfa kaymasın
    if (el.getAttribute('aria-disabled') !== 'true') el.click();
  });
}
