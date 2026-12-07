import React from 'react';
import { View, Text, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { colors, radius } from '../theme';
import { Sized } from './charts';
import SampleFold from './SampleFold';
import { sparkPath } from '../lib/routineCards';
import { hasLine, sparkValues, SAMPLE_TOPIC, type Topic } from '../lib/topics';
import { TAG_FG } from '../lib/trendCharts';

// Konu kartı: uygulamadaki tek "kapalı kart" biçimi (kullanıcı kararı 7 Aralık 2026). Ev Rutinleri'ndeki kapalı rutin kartı
// örnek alındı: solda ad + alt satır, sağda son dönemin değeri; altında 12 haftalık küçük çizgi, "ilk → son" ve yön etiketi.
// Aynı kart: Gelişim › Özet (hedef davranış ve rutin), Ev Rutinleri (rutin; açılınca adımlar `children`), seans › Hazırlık › Bak,
// Davranış › Hedef davranışlar (çizgisiz: `line={false}`). Çizgi için kayıt azsa yerinde açılır "Örnek gösterim" durur.
const INK = '#4A4670';
const toneOf = (good: boolean | null) => (good === true ? TAG_FG.good : good === false ? TAG_FG.bad : TAG_FG.same);

export default function TopicCard({ topic, onPress, accessory = 'forward', line = true, selected, flat, expanded, children, right, style, testID, sample = true }: {
  topic: Topic; onPress?: () => void;
  accessory?: 'forward' | 'down' | 'up' | 'none';
  line?: boolean;               // false: küçük çizgi satırı yok (etiket adın altında)
  selected?: boolean;           // geniş düzende seçili satır
  flat?: boolean;               // başka bir kartın içinde: kendi çerçevesi yok
  expanded?: boolean;           // açılır kart (Ev Rutinleri): ekran okuyucuya durum
  children?: React.ReactNode;   // kartın açık içeriği
  right?: React.ReactNode;      // değer sütununun yerine (ör. "Geri al")
  style?: StyleProp<ViewStyle>; testID?: string;
  sample?: boolean;             // kayıt azken "Örnek gösterim" (kartın içinde kart olmasın diye kapatılabilir)
}) {
  const drawn = line && hasLine(topic);
  const showTag = !!topic.tag && topic.tag.dir !== 'few';
  const press = ({ pressed }: { pressed: boolean }) => [st.head, pressed && !!onPress && { backgroundColor: '#F7F8FA' }];
  return (
    <View style={[flat ? null : st.card, selected && st.selected, style]} testID={testID}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={topic.label}
        accessibilityState={expanded === undefined ? undefined : { expanded }} style={press}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={st.title} numberOfLines={2}>{topic.title}</Text>
          {!!topic.sub && <Text style={st.small} numberOfLines={1}>{topic.sub}</Text>}
          {!line && showTag && <Text style={[st.tag, { color: toneOf(topic.good), marginTop: 2 }]} numberOfLines={1}>{topic.tag!.text}</Text>}
        </View>
        {right ?? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={st.big}>{topic.value}</Text>
            <Text style={st.small}>{topic.valueNote}</Text>
          </View>
        )}
        {accessory !== 'none' && (
          <Ionicons name={accessory === 'forward' ? 'chevron-forward' : accessory === 'down' ? 'chevron-down' : 'chevron-up'} size={18} color={colors.muted} />
        )}
      </Pressable>
      {drawn && (
        <Pressable onPress={onPress} disabled={!onPress} accessible={false} importantForAccessibility="no" style={st.sparkRow}>
          <SparkRow topic={topic} showTag={showTag} />
        </Pressable>
      )}
      {line && !drawn && sample && (
        <View style={st.sampleWrap}>
          <SampleFold bare where={`topic_${topic.kind}`} note="Çizgi için en az 2 haftalık kayıt gerekir.">
            <View style={[st.sparkRow, { paddingHorizontal: 0, paddingBottom: 0 }]}><SparkRow topic={SAMPLE_TOPIC[topic.kind]} showTag /></View>
          </SampleFold>
        </View>
      )}
      {children}
    </View>
  );
}

function SparkRow({ topic, showTag }: { topic: Topic; showTag: boolean }) {
  return (
    <>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ maxWidth: 420 }}><Sized height={36}>{(w) => <Spark topic={topic} width={w} height={36} />}</Sized></View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {/* change '' (Hazırlık › Bak): çizgi 12 haftanın, yön satırı son dönemin; "ilk → son" yazılmaz */}
        <Text style={st.small}>
          {topic.change === '' ? `${topic.weeks} hafta` : `${topic.weeks} hafta  `}
          {topic.change !== '' && <Text style={st.change}>{topic.change ?? 'kayıt az'}</Text>}
        </Text>
        {showTag && <Text style={[st.tag, { color: toneOf(topic.good) }]} numberOfLines={1}>{topic.tag!.text}</Text>}
      </View>
    </>
  );
}

// Ölçeksiz küçük çizgi (yanında değerler yazılı). Oranlarda ortada %50 çizgisi; sayılarda taban çizgisi.
export function Spark({ topic, width, height }: { topic: Pick<Topic, 'series' | 'scale'>; width: number; height: number }) {
  const s = sparkPath(sparkValues(topic), width, height, 4);
  const guide = topic.scale === 'pct' ? s.mid : height - 4;
  return (
    <Svg width={width} height={height}>
      <Line x1={4} x2={width - 4} y1={guide} y2={guide} stroke="#E1E0EB" strokeWidth={1} strokeDasharray="1 3" />
      {!!s.d && <Path d={s.d} fill="none" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />}
      {s.dots.map((p) => <Circle key={p.x} cx={p.x} cy={p.y} r={1.6} fill={INK} />)}
      {s.last && <Circle cx={s.last.x} cy={s.last.y} r={3} fill={colors.navy} />}
    </Svg>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1.5, borderColor: 'transparent', overflow: 'hidden' },
  selected: { borderColor: colors.navy },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, minHeight: 60 },
  title: { fontSize: 16, fontWeight: '700', color: colors.navy, lineHeight: 21 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  big: { fontSize: 22, fontWeight: '800', color: colors.navy, lineHeight: 26, fontVariant: ['tabular-nums'] },
  sparkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  change: { fontSize: 13, fontWeight: '700', color: colors.navy, fontVariant: ['tabular-nums'] },
  tag: { fontSize: 12, fontWeight: '700', lineHeight: 17 },
  sampleWrap: { paddingHorizontal: 16, paddingBottom: 10 },
});
