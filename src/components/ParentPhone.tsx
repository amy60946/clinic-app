import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

// Ailenin ekranının önizlemesi (30112026 listesi, Moyo Mercek: 1): her boyutta koyu perdenin ortasında çerçeveli, küçük bir
// telefon; üstünde "Ailenin ekranı · Moyo" ve sağda telefonun dışında yuvarlak kapat düğmesi. Uzman bunun kendi paneli
// değil, ailenin Moyo'daki ekranı olduğunu ilk bakışta anlar. Önce telefonda tam ekran açılıyordu (yalnız ≥ 700 px çerçeveli).
const HEAD = 64;

export default function ParentPhone({ onClose, children, title = 'Ailenin ekranı · Moyo', sub = 'Önizleme: yaptıkların kaydedilmez.' }: {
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
              <Ionicons name="phone-portrait-outline" size={15} color="#fff" />
              <Text style={st.title} numberOfLines={1}>{title}</Text>
            </View>
            <Text style={st.sub} numberOfLines={1}>{sub}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Önizlemeyi kapat"
            style={({ pressed }) => [st.close, pressed && { opacity: 0.8 }]}>
            <Ionicons name="close" size={22} color="#0F1B3D" />
          </Pressable>
        </View>
        <View style={[st.phone, { width: phoneW, height: phoneH }]} accessibilityLabel="Ailenin ekranı">
          <View style={st.screen}>
            <View style={st.status}>
              <Text style={st.time}>9:41</Text>
              <View style={st.island} />
              <View style={st.icons}>
                <Ionicons name="cellular" size={12} color="#0F1B3D" />
                <Ionicons name="wifi" size={12} color="#0F1B3D" />
                <Ionicons name="battery-full" size={15} color="#0F1B3D" />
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
  scrim: { flex: 1, backgroundColor: 'rgba(10,14,28,0.94)', alignItems: 'center', justifyContent: 'center', gap: 12 },
  head: { height: HEAD - 12, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: '#fff', fontSize: 16, fontWeight: '700', flexShrink: 1 },
  sub: { color: 'rgba(255,255,255,0.72)', fontSize: 12.5 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  // çerçeve perdeden açık (#2A2F3B) ve dışta 1 px açık kenar: koyu zeminde telefon olarak okunur
  phone: { borderRadius: 42, borderWidth: 8, borderColor: '#2A2F3B', backgroundColor: '#2A2F3B', overflow: 'hidden', outlineColor: '#4B5263', outlineWidth: 1, outlineStyle: 'solid', shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } } as object,
  screen: { flex: 1, borderRadius: 34, backgroundColor: '#fff', overflow: 'hidden' },
  status: { height: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22 },
  time: { fontSize: 13, fontWeight: '700', color: '#0F1B3D', width: 52 },
  island: { width: 84, height: 22, borderRadius: 11, backgroundColor: '#000' },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 52, justifyContent: 'flex-end' },
});
