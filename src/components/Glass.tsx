import React from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors, glass, shadow } from '../theme';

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
      ...glass.tab,
      boxShadow: `${glass.tab.boxShadow}, ${shadow.glass.boxShadow}`,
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
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, ...glass.tab }]} />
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
        { backgroundImage: `linear-gradient(to bottom, transparent, var(--mm-fadeBg) ${FULL_AT * 100}%)` } as unknown as ViewStyle]} />
    );
  }
  // Android şeritlerin arasında ince açık çizgi bırakıyor; tek parça geçiş çizilir
  if (Platform.OS === 'android') {
    return (
      <View pointerEvents="none" style={[styles.fade, { height }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="altSolma" x1="0" y1="0" x2="0" y2="1">
              <Stop offset={0} stopColor={colors.fadeBg} stopOpacity={0} />
              <Stop offset={FULL_AT} stopColor={colors.fadeBg} stopOpacity={MAX} />
              <Stop offset={1} stopColor={colors.fadeBg} stopOpacity={MAX} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#altSolma)" />
        </Svg>
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={[styles.fade, { height }]}>
      {Array.from({ length: STRIPS }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: colors.fadeBg, opacity: MAX * Math.min(1, (i + 0.5) / STRIPS / FULL_AT) }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
