import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { track } from '../lib/track';

// "Örnek gösterim" (kullanıcı isteği 7 Aralık 2026): kayıt azken grafiğin ya da tablonun yerinde durur; açılınca yeterli kayıt
// olduğunda o alanın nasıl görüneceğini gösterir. İçindeki sayılar örnektir (uydurma veri): kesikli çerçeve ve "Örnek" etiketi
// gerçek veriden ayırır, içerik dokunmaya kapalıdır. Kapalı gelir; açılıp kapanır.
//   note : neden gerçek gösterim yok ("Çizgi için en az 2 haftalık kayıt gerekir.")
//   where: kullanım kaydı için kısa ad ('routine_card', 'behavior_chart' …)
export default function SampleFold({ note, where, children, label = 'Örnek gösterim', bare }: {
  note?: string; where: string; children: React.ReactNode; label?: string;
  bare?: boolean;   // kartın içinde: dış boşluk ve üst çizgi yok
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[st.wrap, bare && { borderTopWidth: 0, paddingTop: 0 }]}>
      <Pressable onPress={() => { setOpen(!open); if (!open) track('sample.fold', { where }); }} accessibilityRole="button"
        accessibilityState={{ expanded: open }} accessibilityLabel={`${note ? `${note} ` : ''}${label}`} hitSlop={6} style={st.head}>
        <Text style={st.note} numberOfLines={2}>{note ?? 'Kayıt az.'}</Text>
        <View style={st.link}>
          <Text style={st.linkText}>{label}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.navy} />
        </View>
      </Pressable>
      {open && (
        <View style={st.box} accessibilityLabel="Örnek gösterim: sayılar örnektir">
          <View style={st.badge}><Text style={st.badgeText}>ÖRNEK</Text></View>
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>
          <Text style={st.foot}>Yeterli kayıt olunca böyle görünür. Sayılar örnektir.</Text>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  note: { flex: 1, minWidth: 0, fontSize: 12.5, color: colors.muted, lineHeight: 17 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  linkText: { fontSize: 12.5, fontWeight: '700', color: colors.navy },
  box: { borderWidth: 1.5, borderColor: '#C9CEDA', borderStyle: 'dashed', borderRadius: radius.md, padding: 12, gap: 8, backgroundColor: '#FAFBFC' },
  badge: { alignSelf: 'flex-start', backgroundColor: '#EEF0F4', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 10.5, fontWeight: '800', color: '#565D70', letterSpacing: 0.5 },
  foot: { fontSize: 11.5, color: colors.muted, lineHeight: 16 },
});
