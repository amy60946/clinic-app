// Standart öneri sayfası alttan pencerede (7 Aralık 2026, kullanıcı isteği: "standart adımlarımızı farklılaştırma").
// Ev Rutinleri › Aileye öneriler penceresiyle aynı kabuk ve aynı içerik (SuggestionsTab, "Öner" bölümü).
// Hedef davranış formundaki rutin önerisinden açılır (preset: önerilen rutin seçili gelir, gönderim standart).
// iOS pencere kuralı: açık pencerenin (SheetFrame) içinde, onun çocuğu olarak çizilir.
import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, pageBg } from '../../theme';
import { IconButton } from '../../components/ui';
import SuggestionsTab from './SuggestionsTab';
import { PickBar, PickBarState } from './StepPicker';
import type { ClientCtx } from './ClientScreen';
import type { Routine } from '../../lib/routineCore';
import { Modal } from '../../components/KeyboardSpace';
import { inColumn, PAGE_EDGES, PageEnd } from '../../lib/pageEdges';

type Props = Pick<ClientCtx, 'client' | 'me' | 'data'> & {
  visible: boolean; onClose: () => void; title?: string;
  preset?: Routine | null; onSent?: (n: number) => void;
};

export default function SuggestWindow({ visible, client, me, data, onClose, title, preset = null, onSent }: Props) {
  const [pick, setPick] = useState<PickBarState | null>(null);   // seçili adım varken yapışık alt çubuk
  const scroll = useRef<ScrollView>(null);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible && (
        <SafeAreaView style={styles.safe} edges={PAGE_EDGES} testID="suggest-window">
          <View style={styles.column}>
            <View style={styles.head}>
              <IconButton name="close" label="Kapat" onPress={onClose} />
              <Text style={styles.title} numberOfLines={2}>
                {title ?? `${client.child_name ? `${client.child_name} · ` : ''}Aileye öneriler`}
              </Text>
            </View>
            <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              <View style={{ ...inColumn(720), padding: 20, paddingBottom: pick ? 120 : 60 }}>
              <SuggestionsTab client={client} me={me} data={data} section="suggest" preset={preset} onSent={onSent} onPick={setPick}
                onSearch={() => scroll.current?.scrollTo({ y: 0, animated: false })} />
              {!pick && <PageEnd />}
              </View>
            </ScrollView>
          </View>
          {pick && <PickBar {...pick} />}
        </SafeAreaView>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1 },
  head: { ...inColumn(720), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  title: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
});
