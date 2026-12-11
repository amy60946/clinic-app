import React from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { colors, shadow } from '../theme';

/* Cam malzeme (kullanıcı kararı 8 Aralık 2026: G6 A "açık cam, simge + ad" ve G6.b "iPhone'da gerçek cam bulanıklığı").
 * İki uygulamada aynı malzeme (Moyo Ebeveyn: parent-app/src/components/Glass.tsx; değerler eşit tutulur).
 *   - web: tarayıcının bulanıklığı (`backdrop-filter`) + yarı saydam dolgu `colors.glass`
 *   - iOS: sistemin bulanıklığı (expo-blur → UIVisualEffectView, "systemUltraThinMaterial": açık / koyu görünümü kendisi izler)
 *     + üstünde ince ton `colors.glassTint`. YEREL PAKET: görmek için TestFlight derlemesi gerekir.
 * Kullanım: yüzen yüzeyin stiline `glassSurface`, ilk çocuğu olarak `<GlassFill radius={…} />`.
 * Gölge yüzeyin kendisinde (içeriği kırpmaz), bulanıklık kendi yuvarlak katmanında kırpılır. Yüzeye `opacity` ya da maske
 * verilmez: UIVisualEffectView saydam bir üst görünümün içinde bulanıklığı çizmez. */

const WEB = Platform.OS === 'web';
const ANDROID = Platform.OS === 'android';
const BLUR = 'blur(22px) saturate(180%)';

export const glassSurface: ViewStyle = WEB
  ? ({
      backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassEdge,
      backdropFilter: BLUR, WebkitBackdropFilter: BLUR,
      // üst kenardaki ışık çizgisi + yumuşak gölge (ışık rengi açık / koyu görünümde değişir: CSS değişkeni)
      boxShadow: 'inset 0 1px 0 var(--mm-glassShine), 0 12px 32px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.05)',
    } as unknown as ViewStyle)
  : { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.glassEdge, ...shadow.glass };

export function GlassFill({ radius }: { radius: number }) {
  if (WEB) return null; // web'de bulanıklık ve dolgu yüzeyin kendi stilinde
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      {ANDROID ? (
        // Android: expo-blur'un bulanıklığı deneysel ve yavaş; aynı açık camı yarı saydam düz dolguyla çizer
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.card, opacity: 0.92 }]} />
      ) : (
        <>
          <BlurView tint="systemUltraThinMaterial" intensity={80} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassTint }]} />
        </>
      )}
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderTopWidth: 1, borderColor: colors.glassShine }]} />
    </View>
  );
}

/* Alt kenar zemine doğru solar: içerik çubuğun altından geçerken yazılar çubuğun ardında üst üste binmiş görünmesin.
 * Dokunuş almaz. Web'de tek degrade; iOS'ta renk çalışma anında değişen bir değer olduğu için (metin değil, degradeye
 * yazılamaz) aynı geçiş ince şeritlerle çizilir. */
const STRIPS = 28;
const FULL_AT = 0.78; // yüksekliğin bu oranında zemin rengine ulaşır
const MAX = 0.9;

export function BottomFade({ height }: { height: number }) {
  if (WEB) {
    return (
      <View pointerEvents="none" style={[styles.fade, { height, opacity: MAX },
        { backgroundImage: `linear-gradient(to bottom, transparent, var(--mm-bg) ${FULL_AT * 100}%)` } as unknown as ViewStyle]} />
    );
  }
  return (
    <View pointerEvents="none" style={[styles.fade, { height }]}>
      {Array.from({ length: STRIPS }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: colors.bg, opacity: MAX * Math.min(1, (i + 0.5) / STRIPS / FULL_AT) }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
