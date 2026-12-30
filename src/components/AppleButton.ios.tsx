import React from 'react';
import { Pressable, StyleSheet, useColorScheme } from 'react-native';
import * as Apple from 'expo-apple-authentication';

// Apple'ın kendi düğmesi (yazısını ve biçimini Apple belirler); koyu görünümde beyazı kullanılır.
// Yazı düğmenin yüksekliğine göre büyür, ayrıca ayarlanamaz: düğme alçak tutulur, 54'lük zemin onunla aynı renktedir ve o da basılır
export default function AppleButton({ onPress }: { onPress: () => void }) {
  const dark = useColorScheme() === 'dark';
  return (
    <Pressable accessible={false} accessibilityRole="button" onPress={onPress} style={[styles.box, { backgroundColor: dark ? '#FFFFFF' : '#000000' }]}>
      <Apple.AppleAuthenticationButton onPress={onPress} cornerRadius={0} style={styles.button}
        buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={dark ? Apple.AppleAuthenticationButtonStyle.WHITE : Apple.AppleAuthenticationButtonStyle.BLACK} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { height: 54, borderRadius: 27, justifyContent: 'center', overflow: 'hidden' },
  button: { height: 40, width: '100%' },
});
