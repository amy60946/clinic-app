import React from 'react';
import { Platform, Switch, type SwitchProps } from 'react-native';
import { colors } from '../theme';

/**
 * Açma kapama anahtarı. iPhone'da topuz kendiliğinden beyazdır; Android ve web kendi yeşilini koyar.
 * Yeni anahtar eklerken doğrudan Switch değil bu kullanılır (25 Aralık 2026).
 */
const THUMB: object = Platform.OS === 'android' ? { thumbColor: colors.white }
  : Platform.OS === 'web' ? { activeThumbColor: colors.onInk } : {};

export function Toggle(props: SwitchProps & { accessibilityLabel: string }) {
  return <Switch {...THUMB} {...props} />;
}
