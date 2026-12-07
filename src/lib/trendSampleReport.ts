// "Örnek gösterim" (kullanıcı isteği 7 Aralık 2026, madde 15): raporda kayıt azken grafiğin yerinde açılan örnek. Örnek aile
// verisinden (trendSample.ts, uydurma; Aşama 2 parçaları dahil) 12 haftalık rapor; ağ ve cihaz deposu yok. Aynı gün için bir kez
// kurulur. Yalnız ekranda kullanılır; baskı ve aileye giden içerik bunu görmez.
import { buildTrend, type TrendReport, type BehaviorCard } from './trendCore.ts';
import { sampleTrendInput } from './trendSample.ts';

let memo: { today: string; t: TrendReport } | null = null;

export function sampleTrend(today: string): TrendReport {
  if (memo?.today === today) return memo.t;
  const t = buildTrend({ ...sampleTrendInput(today, 'Deniz', { phase2: true }), today, weeks: 12, child: 'Deniz' });
  memo = { today, t };
  return t;
}

// Grafiği çizilebilen ilk hedef davranış kartı (en az 2 haftada değer)
export const chartable = (c: BehaviorCard) => c.values.filter((v) => v !== null).length >= 2;
export const sampleBehavior = (t: TrendReport): BehaviorCard | null => t.behaviors.find(chartable) ?? null;

// Rutin çizgisi çizilebilir mi: en az bir çizgide 2 haftalık oran
export const routineChartable = (r: TrendReport['routines']) =>
  !!r && r.lines.some((l) => l.rates.filter((v) => v !== null).length >= 2);
