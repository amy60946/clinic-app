// Üstteki saat / pil yazısı. `style="auto"` iOS'ta uygulamada seçilen görünümü her zaman duymuyor (telefon koyu, uygulama "Açık" iken
// yazı beyaz kalıyordu): açık bir seçim varsa renk ondan, "Sistem"de telefondan gelir.
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { APPEARANCE_SUPPORTED, useAppearance } from '../lib/appearance';

export default function AppStatusBar() {
  const [mode] = useAppearance();
  return <StatusBar style={!APPEARANCE_SUPPORTED || mode === 'light' ? 'dark' : mode === 'dark' ? 'light' : 'auto'} />;
}
