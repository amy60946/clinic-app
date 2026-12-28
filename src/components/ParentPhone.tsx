import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import { Modal } from './KeyboardSpace';

// Moyo Ebeveyn'in görünümü: başka uygulamanın ekranı, Mercek'in açık / koyu seçimine uymaz (önizleme iki görünümde de aynı).
// ParentPreview ve IncidentPreview telefonun içini bu paletle çizer.
export const MOYO = {
  navy: '#0F1B3D', bg: '#F5F6F8', card: '#FFFFFF', line: '#E8EAEF', text: '#0F1B3D', muted: '#8A91A3', faint: '#C5C9D3',
  soft: '#ECEEF3', ok: '#2F7D4A', okBg: '#E6F4EA', danger: '#B3263E', dangerBg: '#FDE7EA', amber: '#9A6B00', amberBg: '#FFF3D6',
  link: '#2C4A9A', linkBg: '#EEF1F8', blueBg: '#E3EBFA', yellowBg: '#FFF1C9', tan: '#F3E9D6', tanFg: '#7A5A22', tanInk: '#5C4300',
  white: '#FFFFFF', black: '#000000', scrim: 'rgba(10,14,28,0.78)',
} as const;
// Telefonun gövdesi ve arkasındaki koyu perde: cihaz çizimi, iki görünümde de koyu
const FRAME = { scrim: 'rgba(10,14,28,0.94)', bezel: '#2A2F3B', edge: '#4B5263' } as const;

// Ailenin ekranının önizlemesi (30112026 listesi, Moyo Mercek: 1): her boyutta koyu perdenin ortasında çerçeveli, küçük bir
// telefon; üstünde "Ailenin ekranı · Moyo" ve sağda telefonun dışında yuvarlak kapat düğmesi. Uzman bunun kendi paneli
// değil, ailenin Moyo'daki ekranı olduğunu ilk bakışta anlar. Önce telefonda tam ekran açılıyordu (yalnız ≥ 700 px çerçeveli).
const HEAD = 64;

export default function ParentPhone({ onClose, children, title = 'Ailenin ekranı · Leikki', sub = 'Önizleme: yaptıkların kaydedilmez.' }: {
  onClose: () => void; children: React.ReactNode; title?: string; sub?: string;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 700;
  // telefonda gerçek ekrandan belirgin küçük (genişliğin ~%76'sı, yüksekliğin ~%78'i): uzman bunun bir telefon resmi olduğunu görür
  const phoneW = wide ? 390 : Math.min(300, Math.round(width * 0.76));
  const phoneH = Math.max(420, Math.min(wide ? 820 : Math.round(height * 0.78), height - insets.top - insets.bottom - HEAD - 40));
  return (
    <Modal visible transparent animationType="fade" presentationStyle="overFullScreen" statusBarTranslucent onRequestClose={onClose}>
      <View style={[st.scrim, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <View style={[st.head, { width: phoneW }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={st.titleRow}>
              <Ionicons name="phone-portrait-outline" size={15} color={colors.white} />
              <Text style={st.title} numberOfLines={1}>{title}</Text>
            </View>
            <Text style={st.sub} numberOfLines={1}>{sub}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Önizlemeyi kapat"
            style={({ pressed }) => [st.close, pressed && { opacity: 0.8 }]}>
            <Ionicons name="close" size={22} color={colors.black} />
          </Pressable>
        </View>
        <View style={[st.phone, { width: phoneW, height: phoneH }]} accessibilityLabel="Ailenin ekranı">
          <View style={st.screen}>
            <View style={st.status}>
              <Text style={st.time}>9:41</Text>
              <View style={st.island} />
              <View style={st.icons}>
                <Ionicons name="cellular" size={12} color={MOYO.navy} />
                <Ionicons name="wifi" size={12} color={MOYO.navy} />
                <Ionicons name="battery-full" size={15} color={MOYO.navy} />
              </View>
            </View>
            <View style={{ flex: 1 }}>{children}</View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: FRAME.scrim, alignItems: 'center', justifyContent: 'center', gap: 12 },
  head: { height: HEAD - 12, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: colors.white, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  sub: { color: colors.white, opacity: 0.72, fontSize: 12.5 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  // çerçeve perdeden açık ve dışta 1 px açık kenar: koyu zeminde telefon olarak okunur
  phone: { borderRadius: 42, borderWidth: 8, borderColor: FRAME.bezel, backgroundColor: FRAME.bezel, overflow: 'hidden', outlineColor: FRAME.edge, outlineWidth: 1, outlineStyle: 'solid', boxShadow: '0 10px 24px rgba(0,0,0,0.45)' } as object,
  screen: { flex: 1, borderRadius: 34, backgroundColor: MOYO.card, overflow: 'hidden' },
  status: { height: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22 },
  time: { fontSize: 13, fontWeight: '700', color: MOYO.navy, width: 52 },
  island: { width: 84, height: 22, borderRadius: 11, backgroundColor: MOYO.black },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 52, justifyContent: 'flex-end' },
});
