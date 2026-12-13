import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { colors, radius } from '../theme';
import type { Stage } from '../lib/dataStage';

// Veri süresi etiketi: "İlk izlenim · 1 hafta", "Erken sinyal · 3 hafta", "Eğilim · 8 hafta" (13 Aralık 2026).
// Kısa veri açık mavi (bilgi), yeterli veri gri: renk iyi / kötü anlamı taşımaz.
export default function StagePill({ stage }: { stage: Stage }) {
  return (
    <Text style={[st.pill, stage.early ? { backgroundColor: colors.blueBg, color: colors.blue } : { backgroundColor: colors.inset, color: colors.muted }]}
      numberOfLines={1} accessibilityLabel={`Veri süresi: ${stage.text}`}>{stage.text}</Text>
  );
}

const st = StyleSheet.create({
  pill: { alignSelf: 'flex-start', fontSize: 11.5, fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
});
