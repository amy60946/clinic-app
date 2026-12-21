import React from 'react';
import { View, Text, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { colors, radius, glass } from '../theme';
import { Sized } from './charts';
import { sparkPath } from '../lib/routineCards';
import { hasLine, sparkValues, type Topic } from '../lib/topics';
import StagePill from './StagePill';
import { RoutineValue, RoutineBar } from './RoutineG1';
import { HDStrip, HDValue, HDCaption } from './HDStrip';

// Konu kartı: uygulamadaki tek "kapalı kart" biçimi (kullanıcı kararı 7 Aralık 2026). Ev Rutinleri'ndeki kapalı rutin kartı
// örnek alındı: solda ad + alt satır, sağda son dönemin değeri; altında 12 haftalık küçük çizgi, "ilk → son" ve yön etiketi.
// Aynı kart: Gelişim › Özet (hedef davranış ve rutin), Ev Rutinleri (rutin; açılınca adımlar `children`), seans › Hazırlık › Bak,
// Davranış › Hedef davranışlar (çizgisiz: `line={false}`).
// Yön etiketi veri rengidir: olumlu yeşil, olumsuz kırmızı, değişmedi gri (baskıdaki TAG_FG'nin ekran karşılığı)
const toneOf = (good: boolean | null) => (good === true ? colors.ok : good === false ? colors.danger : colors.muted);

export default function TopicCard({ topic, onPress, accessory = 'forward', line = true, selected, flat, expanded, children, right, note, style, testID }: {
  topic: Topic; onPress?: () => void;
  accessory?: 'forward' | 'down' | 'up' | 'none';
  line?: boolean;               // false: küçük çizgi satırı yok (etiket adın altında)
  selected?: boolean;           // geniş düzende seçili satır
  flat?: boolean;               // başka bir kartın içinde: kendi çerçevesi yok
  expanded?: boolean;           // açılır kart (Ev Rutinleri): ekran okuyucuya durum
  children?: React.ReactNode;   // kartın açık içeriği
  right?: React.ReactNode;      // değer sütununun yerine (ör. "Geri al")
  note?: { text: string; good: boolean | null };   // HD1 kartının altında ek satır (Hazırlık › Bak'ın kendi değişim satırı)
  style?: StyleProp<ViewStyle>; testID?: string;
  sample?: boolean;             // eski ("Örnek gösterim" kalktı); kullanılmıyor, PrepView hâlâ geçiriyor
}) {
  // Rutin kartı V1 (kullanıcı kararı 15 Aralık 2026): büyük sayı + "15 / 27 adım · son 7 gün" + ince yeşil çubuk; çizgi yok
  const routine = topic.routine;
  // Hedef davranış kartı HD1 (kullanıcı kararı 15 Aralık 2026): büyük sayı + gün şeridi + açıklama + etiket hapı; her yerde aynı
  const hd = !routine ? topic.strip : undefined;
  const drawn = !routine && !hd && line && hasLine(topic);
  const showTag = !!topic.tag && topic.tag.dir !== 'few';
  const press = ({ pressed }: { pressed: boolean }) => [st.head, pressed && !!onPress && { backgroundColor: colors.inset }];
  return (
    <View style={[flat ? null : [st.card, selected ? glass.cardEdge : glass.card], selected && st.selected, style]} testID={testID}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={topic.label}
        accessibilityState={expanded === undefined ? undefined : { expanded }} style={press}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={st.title} numberOfLines={2}>{topic.title}</Text>
          {!!topic.sub && <Text style={st.small} numberOfLines={1}>{topic.sub}</Text>}
          {topic.stage && <View style={{ marginTop: 4 }}><StagePill stage={topic.stage} /></View>}
          {!line && !hd && showTag && <Text style={[st.tag, { color: toneOf(topic.good), marginTop: 2 }]} numberOfLines={1}>{topic.tag!.text}</Text>}
        </View>
        {right ?? (routine ? <RoutineValue card={routine} /> : hd ? <HDValue strip={hd} /> : (
          <View style={{ alignItems: 'flex-end' }}>
            {topic.value === '–' ? <Text style={st.none}>{topic.stage?.label === 'İlk izlenim' && topic.stage.weeks === 0 ? 'Hafta dolmadı' : 'Kayıt yok'}</Text> : <Text style={st.big}>{topic.value}</Text>}
            <Text style={st.small}>{topic.valueNote}</Text>
          </View>
        ))}
        {accessory !== 'none' && (
          <Ionicons name={accessory === 'forward' ? 'chevron-forward' : accessory === 'down' ? 'chevron-down' : 'chevron-up'} size={18} color={colors.muted} />
        )}
      </Pressable>
      {!!routine && (
        <Pressable onPress={onPress} disabled={!onPress} accessible={false} importantForAccessibility="no" style={st.barRow}><RoutineBar card={routine} /></Pressable>
      )}
      {!!hd && (
        <Pressable onPress={onPress} disabled={!onPress} accessible={false} importantForAccessibility="no" style={st.hd}>
          {/* sütuna dokununca günün değeri; şeridin dışı (boşluk, açıklama, etiket) kartı açar */}
          <HDStrip strip={hd} />
          <HDCaption strip={hd} />
          {!!note && <Text style={[st.tag, { color: toneOf(note.good) }]}>{note.text}</Text>}
        </Pressable>
      )}
      {drawn && (
        <Pressable onPress={onPress} disabled={!onPress} accessible={false} importantForAccessibility="no" style={st.sparkRow}>
          <SparkRow topic={topic} showTag={showTag} />
        </Pressable>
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
          {/* süre etiketi varsa hafta sayısı orada; burada yalnız çizginin süresi farklıysa ("14 gün") */}
          {topic.change === '' ? (topic.span ?? `${topic.weeks} hafta`) : topic.stage ? (topic.span ? `${topic.span}  ` : '') : `${topic.span ?? `${topic.weeks} hafta`}  `}
          {topic.change !== '' && (topic.change || !topic.stage) && <Text style={st.change}>{topic.change ?? 'kayıt az'}</Text>}
        </Text>
        {showTag && <Text style={[st.tag, { color: toneOf(topic.good) }]} numberOfLines={1}>{topic.tag!.text}</Text>}
      </View>
    </>
  );
}

// Ölçeksiz küçük çizgi (yanında değerler yazılı). Oranlarda ortada %50 çizgisi; sayılarda taban çizgisi.
export function Spark({ topic, width, height }: { topic: Pick<Topic, 'series' | 'scale' | 'hollowLast'>; width: number; height: number }) {
  const s = sparkPath(sparkValues(topic), width, height, 4);
  const hollow = !!topic.hollowLast && topic.series[topic.series.length - 1] !== null;   // bugün: gün bitmedi
  const guide = topic.scale === 'pct' ? s.mid : height - 4;
  return (
    <Svg width={width} height={height}>
      <Line x1={4} x2={width - 4} y1={guide} y2={guide} stroke={colors.faint} strokeWidth={1} strokeDasharray="1 3" />
      {!!s.d && <Path d={s.d} fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />}
      {s.dots.map((p) => <Circle key={p.x} cx={p.x} cy={p.y} r={1.6} fill={colors.ink} />)}
      {s.last && <Circle cx={s.last.x} cy={s.last.y} r={3} fill={hollow ? colors.card : colors.ink} stroke={colors.ink} strokeWidth={hollow ? 1.5 : 0} />}
    </Svg>
  );
}

const st = StyleSheet.create({
  // çerçeve görünmez; yalnız geniş düzende seçili satırda siyah çizgi olur (yer kaymasın diye hep 1,5)
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1.5, borderColor: 'transparent', overflow: 'hidden' },
  selected: { borderColor: colors.ink },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, minHeight: 60 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text, lineHeight: 21 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  big: { fontSize: 22, fontWeight: '700', color: colors.text, lineHeight: 26, fontVariant: ['tabular-nums'] },
  none: { fontSize: 13, fontWeight: '600', color: colors.muted, lineHeight: 26 },
  barRow: { paddingHorizontal: 16, paddingBottom: 14 },
  hd: { paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  sparkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  change: { fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  tag: { fontSize: 12, fontWeight: '700', lineHeight: 17 },
});
