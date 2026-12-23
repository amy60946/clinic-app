import React from 'react';
import { useColorScheme } from 'react-native';
import * as Apple from 'expo-apple-authentication';

// Apple'ın kendi düğmesi (yazısını ve biçimini Apple belirler); koyu görünümde beyazı kullanılır
export default function AppleButton({ onPress }: { onPress: () => void }) {
  const dark = useColorScheme() === 'dark';
  return (
    <Apple.AppleAuthenticationButton onPress={onPress} cornerRadius={27} style={{ height: 54, width: '100%' }}
      buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={dark ? Apple.AppleAuthenticationButtonStyle.WHITE : Apple.AppleAuthenticationButtonStyle.BLACK} />
  );
}
