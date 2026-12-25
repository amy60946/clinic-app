import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { noteScreenError } from '../lib/errorLog';
import { colors, radius } from '../theme';

// Bir ekran çizilirken hata verirse yalnız o ekran durur: uygulama kapanmaz, web'de sayfa bembeyaz kalmaz, menüden başka
// ekrana geçilebilir (`resetKey` değişince yeniden denenir). Hata iletisi gönderilmez; hata kaydı
// açıksa yalnız sınıfı ve yeri sayılır (lib/errorLog.ts).
type Props = { children: React.ReactNode; resetKey?: string };
type State = { failed: boolean; key?: string };
export default class ScreenGuard extends React.Component<Props, State> {
  state: State = { failed: false, key: this.props.resetKey };
  static getDerivedStateFromError() { return { failed: true }; }
  static getDerivedStateFromProps(p: Props, s: State): State | null {
    return p.resetKey === s.key ? null : { failed: false, key: p.resetKey };
  }
  componentDidCatch(error: unknown, info: React.ErrorInfo) { console.error('[ekran]', error); noteScreenError(error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={s.wrap}>
        <Text style={s.title} accessibilityRole="header">Bu ekran açılamadı</Text>
        <Text style={s.text}>Kayıtların duruyor. Yeniden dene; yine açılmazsa uygulamayı kapatıp aç.</Text>
        <Pressable style={s.button} accessibilityRole="button" onPress={() => this.setState({ failed: false })}>
          <Text style={s.buttonText}>Yeniden dene</Text>
        </Pressable>
      </View>
    );
  }
}

const s = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12, backgroundColor: colors.card },
  title: { fontSize: 20, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  text: { fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', maxWidth: 360 },
  button: { marginTop: 8, minHeight: 48, paddingHorizontal: 28, borderRadius: radius.md, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700', color: colors.onInk },
});
