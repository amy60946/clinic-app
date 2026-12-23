import React, { useState } from 'react';
import { View, Platform } from 'react-native';
import Svg, { Line, Path, Rect, Circle, Polygon, Text as SvgText } from 'react-native-svg';
import type { Chart, Shape } from '../../../lib/trendCharts';
import { INK, NEUTRAL, HEAT, KIND, BAR, ROUTINE_HUES, ROUTINE_REST } from '../../../lib/trendCharts';
import { colors } from '../../../theme';
import { DrawOnce } from '../../../components/Motion';

// web'de SVG yazısı tarayıcının varsayılanına (serif) düşmesin
const FONT = Platform.OS === 'web' ? '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' : undefined;

// trendCharts.ts baskı için sabit (açık) renkler verir; ekranda bu renkler jetonlara çevrilir, koyu görünümde de okunur.
// Kayıt türü renkleri veri jetonuna (sıklık mavi, ABC turuncu, süre mor), ızgara / bant / ortanca çizgisi nötr jetonlara.
// Nötr ton (NEUTRAL) yazıda ikincil yazı, eksende soluk çizgi, rutin serisinde vurgu rengidir.
// Anahtarlar baskı sabitleri (trendCharts.ts); dışa açılmayan üçü (bant, ortanca, beyaz) yalnız eşleme anahtarı olarak yazılı.
const TONE: Record<string, string> = {
  [INK]: colors.ink,                                   // seans işareti, müdahale çizgisi, son değer
  [HEAT[1]]: colors.line,                              // ızgara (GRID ile aynı değer)
  '#ECEBF2': colors.inset,                             // BAND (başlangıç aralığı)
  '#9A98AE': colors.muted,                             // MED (dönem ortancası)
  '#FFFFFF': colors.card,                              // içi boş işaret, yazı ve çizgi konturu
  [BAR]: colors.hdBar,                                 // haftalık sütun, rutin dışı çizgisi
  [ROUTINE_HUES[0]]: colors.routine1, [ROUTINE_HUES[1]]: colors.routine2, [ROUTINE_HUES[2]]: colors.routine3,
  [ROUTINE_REST]: colors.faint,                        // arkadaki öteki rutinler
  [KIND.frequency.color]: colors.blue, [KIND.frequency.soft]: colors.blueBg,
  [KIND.abc.color]: colors.orange, [KIND.abc.soft]: colors.orangeBg,
  [KIND.duration.color]: colors.purple, [KIND.duration.soft]: colors.purpleBg,
};
const tone = (c: string | undefined, t: Shape['t']): string | undefined => {
  if (!c) return c;
  const k = c.toUpperCase();
  if (k === NEUTRAL.toUpperCase()) return t === 'text' ? colors.muted : t === 'line' ? colors.faint : colors.ink;
  return TONE[k] ?? TONE[c] ?? c;
};

// Çizilirken eksen, ızgara ve yazılar yerinde durur; yalnız veri (çizgi, işaret) açılır
// Süre türünün kare işareti de veridir (küçük dikdörtgen); büyük dikdörtgen başlangıç aralığı bandıdır, yerinde durur
const isData = (s: Shape) => s.t === 'path' || s.t === 'circle' || s.t === 'poly' || (s.t === 'rect' && s.w <= 10 && s.h <= 10);
const draw = (chart: Chart, only?: 'data' | 'rest') => (
  <Svg width={chart.w} height={chart.h}>
    {chart.shapes.map((s, i) => {
      if (only && isData(s) !== (only === 'data')) return null;
      if (s.t === 'line') return <Line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={tone(s.stroke, s.t)} strokeWidth={s.w} strokeDasharray={s.dash} />;
      if (s.t === 'path') return <Path key={i} d={s.d} stroke={tone(s.stroke, s.t)} strokeWidth={s.w} fill={tone(s.fill, s.t) ?? 'none'} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />;
      if (s.t === 'rect') return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={tone(s.fill, s.t)} />;
      if (s.t === 'circle') return <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={tone(s.fill, s.t)} stroke={tone(s.stroke, s.t)} strokeWidth={s.sw} />;
      if (s.t === 'poly') return <Polygon key={i} points={s.points} fill={tone(s.fill, s.t)} stroke={tone(s.stroke, s.t)} strokeWidth={s.sw} />;
      const text = { x: s.x, y: s.y, fontSize: s.size, fontFamily: FONT, textAnchor: s.anchor ?? 'start', fontWeight: s.weight ?? '400' } as const;
      return (
        <React.Fragment key={i}>
          {s.halo && <SvgText {...text} fill={colors.card} stroke={colors.card} strokeWidth={3} strokeLinejoin="round">{s.s}</SvgText>}
          <SvgText {...text} fill={tone(s.fill, s.t)}>{s.s}</SvgText>
        </React.Fragment>
      );
    })}
  </Svg>
);

// Davranış trendi grafikleri: trendCharts.ts'in şekil listesi ölçülen genişlikte kurulur ve çizilir (sabit viewBox'ta yazı
// dar ekranda küçülür; CLAUDE.md "Yoga kuralları"). Grafiğin metin karşılığı accessibilityLabel'da (rapor.md §2.5).
export default function ChartView({ make }: { make: (width: number) => Chart }) {
  const [w, setW] = useState(0);
  const chart = w ? make(Math.max(260, w)) : null;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} accessible accessibilityRole="image" accessibilityLabel={chart?.alt ?? ''}
      style={{ width: '100%', height: chart ? chart.h : 170 }}>
      {chart && (
        <DrawOnce key={chart.alt} id={chart.alt} width={chart.w} height={chart.h}
          full={() => draw(chart)} still={() => draw(chart, 'rest')} moving={() => draw(chart, 'data')} />
      )}
    </View>
  );
}

// Sabit ölçülü küçük grafik (rutin satırı); anlamı satırın kendi etiketinde, ekran okuyucu atlar
export const MiniChart = ({ chart }: { chart: Chart }) => (
  <View style={{ width: chart.w, height: chart.h }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>{draw(chart)}</View>
);
