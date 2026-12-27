// Takvim görünüm düğmesi ve menüsü (yeni görünüm, 7 Aralık 2026; Apple Takvim'in işleyişi, bizim görünümümüzle):
// üst çubukta tek düğme o anki görünümü gösterir, dokununca düğmenin altında küçük bir menü açılır (o anki görünüm işaretli),
// altta ince çizgi ve "Takvim ayarları". Menü ActionMenu kalıbını izler: iOS'ta bir pencere kapanırken başka pencere
// açılamadığı için seçilen işlem menü kapandıktan sonra çalışır.
import React, { useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { colors, radius, shadow, glass } from '../../theme';
import { tick } from '../../lib/haptics';
import { Modal } from '../../components/KeyboardSpace';
import { currentProps } from '../../lib/a11y';

export type PhoneView = 'list' | 'day' | 'multi' | 'month';
export const PHONE_VIEWS: PhoneView[] = ['list', 'day', 'multi', 'month'];
export const VIEW_NAME: Record<PhoneView, string> = { list: 'Liste', day: 'Gün', multi: 'Çoklu gün', month: 'Ay' };

// Görünüm simgeleri (çizimdeki yollar; 24'lük kutu, 1,75 çizgi)
export function ViewIcon({ view, size = 20, color = colors.ink }: { view: PhoneView | 'settings'; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {view === 'list' && <><Path d="M9 7h11M9 12h11M9 17h11" {...p} /><Path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" {...p} /></>}
      {view === 'day' && <><Rect x={5} y={4} width={14} height={16} rx={3} {...p} /><Path d="M5 9h14" {...p} /></>}
      {view === 'multi' && <><Rect x={3.5} y={4} width={17} height={16} rx={3} {...p} /><Path d="M3.5 9h17M12 9v11" {...p} /></>}
      {view === 'month' && <><Rect x={3.5} y={4.5} width={17} height={15} rx={3} {...p} /><Path d="M3.5 9.5h17M3.5 14.5h17M9.2 9.5v10M14.8 9.5v10" {...p} /></>}
      {view === 'settings' && <><Path d="M4 7h9M17 7h3M4 17h3M11 17h9" {...p} /><Circle cx={15} cy={7} r={2} {...p} /><Circle cx={9} cy={17} r={2} {...p} /></>}
    </Svg>
  );
}

type Anchor = { x: number; y: number; w: number; h: number };

// Düğme + menü bir arada: düğmenin yerini ölçüp menüyü hemen altına, sağ kenarına hizalı açar
export function ViewSwitcher({ view, onPick, onSettings }: { view: PhoneView; onPick: (v: PhoneView) => void; onSettings: () => void }) {
  const ref = useRef<View>(null);
  const [at, setAt] = useState<Anchor | null>(null);
  const pending = useRef<(() => void) | null>(null);
  const { width } = useWindowDimensions();
  const open = () => {
    tick();
    const fallback = { x: width - 16 - 140, y: 60, w: 140, h: 44 };
    if (!ref.current?.measureInWindow) return setAt(fallback);
    ref.current.measureInWindow((x, y, w, h) => setAt(w ? { x, y, w, h } : fallback));
  };
  const close = () => setAt(null);
  const pick = (f: () => void) => {
    tick();
    if (Platform.OS === 'ios') { pending.current = f; close(); } else { close(); setTimeout(f, 0); }
  };
  const run = () => { const f = pending.current; pending.current = null; f?.(); };
  const name = VIEW_NAME[view];
  const W = 248;
  const right = at ? Math.max(8, width - (at.x + at.w)) : 16;
  return (
    <>
      <Pressable ref={ref} onPress={open} testID="cal-view" accessibilityRole="button" accessibilityLabel={`Görünüm: ${name}. Değiştir`}
        style={({ pressed }) => [st.btn, pressed && { opacity: 0.85 }]}>
        <ViewIcon view={view} />
        <Text style={st.btnText}>{name}</Text>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Path d="m6 9 6 6 6-6" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      <Modal visible={!!at} transparent animationType="fade" onRequestClose={close} onDismiss={run} statusBarTranslucent>
        <Pressable accessibilityRole="button" style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Menüyü kapat" />
        {!!at && (
          <View style={[st.pop, { width: Math.min(W, width - 16), right, top: at.y + at.h + 8 }]} accessibilityRole="menu">
            {PHONE_VIEWS.map((v) => {
              const on = v === view;
              return (
                <Pressable key={v} testID={`cal-view-${v}`} onPress={() => (on ? close() : pick(() => onPick(v)))} accessibilityRole="menuitem"
                  {...currentProps(on)} accessibilityLabel={VIEW_NAME[v]}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.row, (on || pressed || hovered) && { backgroundColor: colors.inset }]}>
                  <ViewIcon view={v} />
                  <Text style={st.rowText}>{VIEW_NAME[v]}</Text>
                  {on && (
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                      <Path d="m5 12.5 4.5 4.5L19 7.5" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    </Svg>
                  )}
                </Pressable>
              );
            })}
            <View style={st.line} />
            <Pressable onPress={() => pick(onSettings)} accessibilityRole="menuitem" accessibilityLabel="Takvim ayarları" testID="cal-settings"
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.row, (pressed || hovered) && { backgroundColor: colors.inset }]}>
              <ViewIcon view="settings" />
              <Text style={st.rowText}>Takvim ayarları</Text>
            </Pressable>
          </View>
        )}
      </Modal>
    </>
  );
}

const st = StyleSheet.create({
  btn: { height: 44, paddingLeft: 12, paddingRight: 14, borderRadius: 22, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 8, ...glass.controlFloat },
  btnText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  pop: { position: 'absolute', backgroundColor: colors.card, borderRadius: radius.md, padding: 6, ...shadow.sheet },
  row: { height: 48, paddingHorizontal: 12, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowText: { flex: 1, fontSize: 16, color: colors.text },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 6, marginHorizontal: 6 },
});
