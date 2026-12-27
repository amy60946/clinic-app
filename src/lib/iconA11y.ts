import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Simge yazı tipinin karakteri ekran okuyucuya adsız bir durak olarak gider, içinde durduğu düğmenin adının başına da eklenirdi.
// Bütün simgeler gizlenir; adı olması gereken simge `<Ionicons … {...iconLabel('Var')} />` ile söylenir. `index.ts` bir kez çağırır.
const HIDDEN = { 'aria-hidden': true, ...(Platform.OS === 'ios' ? { accessible: false } : {}) };

export function hideIconsFromReaders() {
  const icons = Ionicons as unknown as { defaultProps?: Record<string, unknown> };
  icons.defaultProps = { ...icons.defaultProps, ...HIDDEN };
}

export const iconLabel = (label: string) => ({ 'aria-hidden': false, accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label });
