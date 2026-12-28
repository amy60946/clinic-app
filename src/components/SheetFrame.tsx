import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { inColumn } from '../lib/pageEdges';
import { colors, radius } from '../theme';
import { IconButton } from './ui';
import { Modal } from './KeyboardSpace';

// Form penceresi: başlık + kapat, kayan içerik, altta sabit düğmeler
export function SheetFrame({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }} edges={['top', 'bottom']}>
        <View style={styles.column}>
          <View style={styles.header}>
            <IconButton name="close" label="Kapat" onPress={onClose} />
            <Text style={styles.title} numberOfLines={2}>{title}</Text>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
            <View style={{ ...inColumn(760), padding: 20, paddingBottom: 60, gap: 16 }}>
            {children}
            </View>
          </ScrollView>
          {footer && <View style={styles.footer}>{footer}</View>}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export function GhostButton({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.ghost, danger && { borderColor: colors.danger }]} accessibilityRole="button">
      <Text style={[styles.ghostText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1 },
  header: { ...inColumn(760), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.card },
  title: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
  footer: { ...inColumn(760), flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.card },
  ghost: { height: 48, paddingHorizontal: 18, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.inset, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  ghostText: { fontSize: 15, fontWeight: '600', color: colors.text },
});
