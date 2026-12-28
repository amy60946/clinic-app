// "Örnek veri" (kullanıcı isteği 7 Aralık 2026): Rapor ve Ev Rutinleri'nde küçük bir düğme; dokununca örnek danışan
// Deniz'in aynı ekranı salt okunur bir pencerede açılır. Kayıt azken ekranın içine serpiştirilen "Örnek gösterim"in yerine.
// Veri cihazda üretilir (sample.ts, trendSample.ts), sunucuya gitmez; pencerede gönderme, yazdırma ve öneri yok.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { inColumn } from '../../lib/pageEdges';
import { colors, radius, pageBg } from '../../theme';
import { IconButton, SmallButton } from '../../components/ui';
import TrendView from './report/TrendView';
import { buildTrend, DEFAULT_WEEKS } from '../../lib/trendCore';
import { loadSampleSource, type TrendSource } from '../../lib/trendData';
import { SAMPLE_CHILD } from '../../lib/sample';
import { errorText } from '../../lib/errors';
import { track } from '../../lib/track';
import { Modal } from '../../components/KeyboardSpace';

export type SampleWhere = 'report' | 'routines';

export function SampleDataButton({ where, onPress, testID }: { where: SampleWhere; onPress: () => void; testID?: string }) {
  return (
    <Pressable onPress={() => { track('sample.data_open', { where }); onPress(); }} accessibilityRole="button" accessibilityLabel="Örnek veri" hitSlop={6}
      testID={testID} style={({ pressed }) => [st.btn, pressed && { opacity: 0.7 }]}>
      <Ionicons name="eye-outline" size={15} color={colors.sampleFg} />
      <Text style={st.btnText} numberOfLines={1}>Örnek veri</Text>
    </Pressable>
  );
}

export default function SampleDataWindow({ visible, onClose, what, children }: {
  visible: boolean; onClose: () => void;
  what: string;                 // banner cümlesinde: "rapor" / "rutinler"
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={st.safe} edges={['top', 'bottom']}>
        <View style={st.column} testID="sample-data-window">
          <View style={st.head}>
            <IconButton name="close" label="Kapat" onPress={onClose} />
            <Text style={st.title} numberOfLines={1}>{`Örnek veri · ${SAMPLE_CHILD.name}`}</Text>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={{ ...inColumn(960), padding: 20, paddingTop: 4, paddingBottom: 48 }}>
            <View style={st.banner}>
              <Ionicons name="eye-outline" size={16} color={colors.sampleFg} style={{ marginTop: 2 }} />
              <Text style={st.bannerText}>{`Örnek danışan ${SAMPLE_CHILD.name}'in verisi; sayılar örnektir. Yeterli kayıt toplanınca ${what} böyle görünür.`}</Text>
            </View>
            {visible && children}
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// Rapor içeriği örnek veriden: uzman görünümü, 12 hafta; gönderme, yazdırma ve aileye not yok
export function SampleReport({ today }: { today: string }) {
  const [src, setSrc] = useState<TrendSource | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setErr(null);
    loadSampleSource(today).then((s) => { if (live) setSrc(s); }).catch((e) => { if (live) setErr(errorText(e)); });
    return () => { live = false; };
  }, [today, turn]);
  const t = useMemo(() => (src ? buildTrend({ ...src, today, weeks: DEFAULT_WEEKS, child: SAMPLE_CHILD.name, strategyBehavior: pick }) : null),
    [src, today, pick]);
  if (err) {
    return (
      <View style={{ gap: 10, alignItems: 'flex-start' }}>
        <Text style={st.body}>{err}</Text>
        <SmallButton label="Yeniden dene" onPress={() => setTurn((n) => n + 1)} />
      </View>
    );
  }
  if (!t) return <Text style={st.body}>Rapor hazırlanıyor…</Text>;
  return (
    <View style={{ gap: 4 }}>
      <Text style={st.reportTitle}>Davranış trendi</Text>
      <Text style={st.sub}>{`${SAMPLE_CHILD.name} · ${t.period}`}</Text>
      <View style={{ height: 12 }} />
      <TrendView t={t} view="u" strategyPick={setPick} />
    </View>
  );
}

const st = StyleSheet.create({
  // örnek veriye götüren her şey mor tonla (kullanıcı kararı 7 Aralık 2026: örnek içerik bir bakışta ayırt edilsin)
  btn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.sampleEdge, backgroundColor: colors.sampleBg },
  btnText: { fontSize: 12.5, fontWeight: '600', color: colors.sampleFg },
  safe: { flex: 1, ...pageBg },
  column: { flex: 1 },
  head: { ...inColumn(960), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  title: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.sampleFg },
  banner: { flexDirection: 'row', gap: 8, backgroundColor: colors.sampleBg, borderWidth: 1, borderColor: colors.sampleEdge, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 16 },
  bannerText: { flex: 1, minWidth: 0, fontSize: 13, color: colors.sampleFg, lineHeight: 18 },
  reportTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
});
