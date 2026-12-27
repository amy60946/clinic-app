import React from 'react';
import { Pressable, StyleSheet } from 'react-native';

// İçinde ayrı bir düğme olan basılabilir satır. iPhone ve iPad'de ekran okuyucu, basılabilir bir kutunun içindeki düğmeleri göremez;
// satırın tamamını tek düğme okur. Satır `{...rowProps}` ile atlanır, ilk çocuğu bu görünmez hedeftir: satırın adını o söyler,
// içteki düğmeler ayrı okunur. Dokunma davranışı ve görünüş aynı kalır. Denetim: tests/ekranMetni.test.mjs.
export const rowProps = { accessible: false, tabIndex: -1 } as const;
export default function RowTarget({ onPress, label, role = 'button' }: { onPress: () => void; label: string; role?: 'button' | 'menuitem' }) {
  return <Pressable style={StyleSheet.absoluteFill} onPress={onPress} accessibilityRole={role} accessibilityLabel={label} />;
}
