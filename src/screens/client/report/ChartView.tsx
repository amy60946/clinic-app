import React, { useState } from 'react';
import { View, Platform } from 'react-native';
import Svg, { Line, Path, Rect, Circle, Polygon, Text as SvgText } from 'react-native-svg';
import type { Chart } from '../../../lib/trendCharts';

// web'de SVG yazısı tarayıcının varsayılanına (serif) düşmesin
const FONT = Platform.OS === 'web' ? '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' : undefined;

// Davranış trendi grafikleri: trendCharts.ts'in şekil listesi ölçülen genişlikte kurulur ve çizilir (sabit viewBox'ta yazı
// dar ekranda küçülür; CLAUDE.md "Yoga kuralları"). Grafiğin metin karşılığı accessibilityLabel'da (rapor.md §2.5).
export default function ChartView({ make }: { make: (width: number) => Chart }) {
  const [w, setW] = useState(0);
  const chart = w ? make(Math.max(260, w)) : null;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} accessible accessibilityRole="image" accessibilityLabel={chart?.alt ?? ''}
      style={{ width: '100%', height: chart ? chart.h : 170 }}>
      {chart && (
        <Svg width={chart.w} height={chart.h}>
          {chart.shapes.map((s, i) => {
            if (s.t === 'line') return <Line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.stroke} strokeWidth={s.w} strokeDasharray={s.dash} />;
            if (s.t === 'path') return <Path key={i} d={s.d} stroke={s.stroke} strokeWidth={s.w} fill={s.fill ?? 'none'} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />;
            if (s.t === 'rect') return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={s.fill} />;
            if (s.t === 'circle') return <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw} />;
            if (s.t === 'poly') return <Polygon key={i} points={s.points} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw} />;
            return <SvgText key={i} x={s.x} y={s.y} fontSize={s.size} fontFamily={FONT} fill={s.fill} textAnchor={s.anchor ?? 'start'} fontWeight={s.weight ?? '400'}>{s.s}</SvgText>;
          })}
        </Svg>
      )}
    </View>
  );
}
