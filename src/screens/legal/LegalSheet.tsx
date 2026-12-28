import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, pageBg } from '../../theme';
import { IconButton, Notice } from '../../components/ui';
import { LegalDoc, legalDocuments, openLegal, isNotice } from '../../lib/legal';
import { KvkkBody } from './KvkkSheet';
import { Modal } from '../../components/KeyboardSpace';
import { inColumn, PAGE_EDGES, PageEnd } from '../../lib/pageEdges';

const dateText = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

// Ayarlar › Yasal ve gizlilik (kullanıcı kararı 28 Ekim 2026: bütün hukuki içerik tek başlık altında): metinler
// (legal_documents_for('clinic'); dokununca tarayıcıda, Edge Function `legal`; onay tarihi / "gösterildi") ve aynı sayfada
// KVKK başvurusu. `initial: 'kvkk'` başvuru yanıtı bildiriminden doğrudan başvurulara açar.
export default function LegalSheet({ visible, onClose, email, initial = 'docs' }: {
  visible: boolean; onClose: () => void; email: string; initial?: 'docs' | 'kvkk';
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible && <Body onClose={onClose} email={email} initial={initial} />}
    </Modal>
  );
}

function Body({ onClose, email, initial }: { onClose: () => void; email: string; initial: 'docs' | 'kvkk' }) {
  const [view, setView] = useState(initial);
  const [docs, setDocs] = useState<LegalDoc[] | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => { legalDocuments().then(setDocs).catch(() => setFailed(true)); }, []);
  if (view === 'kvkk') return <KvkkBody email={email} onBack={() => setView('docs')} />;

  return (
    <SafeAreaView style={styles.safe} edges={PAGE_EDGES}>
      <View style={styles.column}>
        <View style={styles.header}>
          <IconButton name="close" onPress={onClose} label="Kapat" />
          <Text style={styles.title}>Yasal ve gizlilik</Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={{ ...inColumn(680), padding: 20, paddingBottom: 40, gap: 16 }}>
          {failed ? <Notice icon="alert-circle-outline" text="Yasal metinler yüklenemedi. İnternet bağlantını kontrol et." />
            : docs === undefined ? <ActivityIndicator color={colors.ink} style={{ marginTop: 24 }} />
            : docs === null || docs.length === 0 ? <Notice icon="time-outline" text="Yasal metinler henüz yayında değil." />
            : (
              <View style={styles.list}>
                {docs.map((d, i) => (
                  <Pressable key={d.key} onPress={() => openLegal(d.key, d.version)} accessibilityRole="link"
                    style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { backgroundColor: colors.inset }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.docTitle}>{d.title}</Text>
                      <Text style={styles.small}>
                        {d.version}{d.status === 'draft' ? ' · taslak' : ''}
                        {d.accepted_at ? ` · ${isNotice(d.key) ? 'Gösterildi' : 'Onayladın'}: ${dateText(d.accepted_at)}` : ''}
                      </Text>
                    </View>
                    <Ionicons name="open-outline" size={18} color={colors.faint} />
                  </Pressable>
                ))}
              </View>
            )}
          <Text style={styles.small}>Metinler tarayıcıda açılır.</Text>
          <View style={[styles.list, { marginTop: 8 }]}>
            <Pressable onPress={() => setView('kvkk')} accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.inset }]}>
              <Ionicons name="shield-outline" size={18} color={colors.ink} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.docTitle}>KVKK başvurusu</Text>
                <Text style={styles.small}>Kişisel verilerinle ilgili talep ve başvurularım</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </Pressable>
          </View>
          <PageEnd />
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1 },
  header: { ...inColumn(680), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  list: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  docTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
});
