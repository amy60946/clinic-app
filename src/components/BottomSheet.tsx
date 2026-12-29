// Alttan açılan pencere (kullanıcı isteği 3 Aralık 2026: hedef davranışa dokununca "aşağıdan yukarı açılan pencere", parmakla
// aşağı çekince kapansın, içeride kaydırdıkça içeriğin devamı görünsün). Sayfa arkada karartılmış durur; pencere içeriği kadar,
// en çok ekranın %92'si. Kapatma yolları: tutamaç / başlıktan aşağı sürükleme (parmağı izler), iOS'ta içerik en üstteyken aşağı
// çekme, dışarıya dokunma, görünen × düğmesi, Android geri / Esc. Hareket azaltma açıksa kayma yok.
// İç içe pencereler (menü, düzenleme formu) çocuk olarak verilir: iOS'ta açık bir pencerenin dışındaki ikinci pencere açılmaz.
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  AccessibilityInfo, Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadow } from '../theme';
import { IconButton } from './ui';
import { Modal, useAndroidKeyboard } from './KeyboardSpace';

const NATIVE = Platform.OS !== 'web';
const TOUCH = NATIVE || (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0);
const CLOSE_DY = 110;    // bu kadar aşağı sürüklenince bırakıldığında kapanır
const CLOSE_VY = 0.9;
const PULL_CLOSE = -56;  // iOS: içerik en üstteyken bu kadar esnetilip bırakılırsa kapanır

export default function BottomSheet({ title, sub, right, onClose, holdClose, children, footer, scrollRef, contentRef, maxWidth = 720, testID }: {
  title: string; sub?: string; right?: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
  scrollRef?: React.RefObject<ScrollView | null>;   // içerideki kaydırma alanı (bir satıra kaydırmak için)
  contentRef?: React.RefObject<View | null>;        // kaydırılan içeriğin kabı (measureLayout hedefi)
  maxWidth?: number; testID?: string;
  holdClose?: () => boolean;   // true: pencere kapanmaz (soruyu çağıran sorar)
}) {
  const window = useWindowDimensions();
  const height = window.height - useAndroidKeyboard(); // Android'de klavyenin üstünde kalan alan
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(height)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const calm = useRef(false);
  const closing = useRef(false);
  const atTop = useRef(true);
  const done = useRef(onClose);
  done.current = onClose;
  const hold = useRef(holdClose);
  hold.current = holdClose;

  useEffect(() => {
    let live = true;
    const open = () => {
      if (!live) return;
      if (calm.current) { y.setValue(0); fade.setValue(1); return; }
      Animated.parallel([
        Animated.timing(y, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
        Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: NATIVE }),
      ]).start();
    };
    const ask = AccessibilityInfo.isReduceMotionEnabled?.();
    if (ask) ask.then((v) => { calm.current = !!v; open(); }).catch(open); else open();
    return () => { live = false; };
  }, [y, fade]);

  const close = useCallback(() => {
    if (closing.current) return;
    if (hold.current?.()) { Animated.spring(y, { toValue: 0, stiffness: 380, damping: 32, mass: 1, useNativeDriver: NATIVE }).start(); return; }
    closing.current = true;
    if (calm.current) { done.current(); return; }
    Animated.parallel([
      Animated.timing(y, { toValue: height, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(fade, { toValue: 0, duration: 190, useNativeDriver: NATIVE }),
    ]).start(() => done.current());
  }, [y, fade, height]);

  const drag = useMemo(() => {
    const back = () => Animated.spring(y, { toValue: 0, stiffness: 380, damping: 32, mass: 1, useNativeDriver: NATIVE }).start();
    const move = { onPanResponderMove: (_: unknown, g: { dy: number }) => y.setValue(Math.max(0, g.dy)) };
    const end = {
      onPanResponderRelease: (_: unknown, g: { dy: number; vy: number }) => (g.dy > CLOSE_DY || g.vy > CLOSE_VY ? close() : back()),
      onPanResponderTerminate: back,
    };
    const down = (g: { dx: number; dy: number }) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2;
    return {
      // tutamaç ve başlık: aşağı sürükleme her zaman pencereyi taşır
      // (dokunuşu baştan ister: pencere içinde yalnız hareketle istenen sürükleme iOS'ta gelmez, bkz. KeyboardSpace `useInModal`)
      head: PanResponder.create({ onStartShouldSetPanResponder: () => NATIVE, onMoveShouldSetPanResponder: (_, g) => down(g), ...move, ...end }).panHandlers,
      // web (dokunmatik): içerik en üstteyken aşağı çekme de pencereyi taşır; iOS'ta bunu kaydırma alanının esnemesi yapar
      body: !NATIVE && TOUCH
        ? PanResponder.create({ onMoveShouldSetPanResponderCapture: (_, g) => atTop.current && g.dy > 10 && Math.abs(g.dy) > Math.abs(g.dx) * 1.6, ...move, ...end }).panHandlers
        : {},
    };
  }, [y, close]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { atTop.current = e.nativeEvent.contentOffset.y <= 0; };
  const onEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => { if (Platform.OS === 'ios' && e.nativeEvent.contentOffset.y < PULL_CLOSE) close(); };

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <View style={styles.root} testID={testID}>
        <Animated.View style={[styles.scrim, { opacity: fade }]}>
          <Pressable accessibilityRole="button" style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Kapat" />
        </Animated.View>
        <Animated.View accessibilityViewIsModal
          style={[styles.panel, { maxWidth, maxHeight: Math.round((height - insets.top) * 0.92), minHeight: Math.round(height * 0.5), transform: [{ translateY: y }] }]}>
          <View {...drag.head} style={styles.head}>
            <View style={styles.grab} />
            <View style={styles.headRow}>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={styles.title} numberOfLines={3} accessibilityRole="header">{title}</Text>
                {!!sub && <Text style={styles.sub}>{sub}</Text>}
              </View>
              {right}
              <IconButton name="close" label="Kapat" onPress={close} />
            </View>
          </View>
          <View {...drag.body} style={styles.body}>
            <ScrollView ref={scrollRef as React.RefObject<ScrollView>} onScroll={onScroll} onScrollEndDrag={onEndDrag} scrollEventThrottle={16}
              keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 28 + insets.bottom }}>
              <View ref={contentRef as React.RefObject<View>} collapsable={false} style={{ gap: 12 }}>{children}</View>
            </ScrollView>
          </View>
          {footer}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.scrim },
  panel: {
    width: '100%', alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden',
    ...shadow.sheet,
  },
  head: { backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 12 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.faint, marginTop: 8, marginBottom: 10 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 16, paddingRight: 10 },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, lineHeight: 22 },
  sub: { fontSize: 12.5, color: colors.muted },
  body: { flexShrink: 1 },
});
