import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { colors } from '../theme';
import { publicLegal, openLegal } from '../lib/legal';

// Web: giriş / kayıt sayfalarının ve Hesap sayfasının altında "Çerez Politikası" bağlantısı. Yalnız zorunlu depolama olduğu için
// bant yok (kullanıcı kararı 24 Aralık 2026: ekranlarda küçük bilgilendirme yazısı olmasın; Hukuk: bağlantı görünür kalmalı).
// Politika yayında değilse çizilmez. Eski bandın "görüldü" işareti tarayıcıdan silinir.
export default function CookieLink() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    try { window.localStorage.removeItem('clinicapp.cookie-notice.v1'); } catch { /* depolama kapalı */ }
    let live = true;
    publicLegal().then((l) => { if (live && l?.some((d) => d.key === 'cerez-clinicapp-web')) setOn(true); });
    return () => { live = false; };
  }, []);
  if (!on) return null;
  return (
    <Pressable onPress={() => openLegal('cerez-clinicapp-web')} accessibilityRole="link" hitSlop={8} style={{ alignSelf: 'center', marginTop: 20 }}>
      <Text style={{ fontSize: 12, color: colors.muted, textDecorationLine: 'underline' }}>Çerez Politikası</Text>
    </Pressable>
  );
}
