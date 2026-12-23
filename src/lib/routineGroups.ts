import type { RoutineLine, RoutineSection, StepRow } from './trendCore.ts';
import { INK, ROUTINE_HUES, ROUTINE_NONE } from './trendCharts.ts';
import { roundHalfUp } from './trendText.ts';

// Bölüm 2'nin rutin satırları (ortak sozlesme/rapor.md §16.1; Oguz'un kararı 23 Aralık 2026, "A4"). Yalnız uzman ekranı ve baskısı.
// Yeni hesap yok: oranlar RoutineSection.compare'den (Bulgu cümlelerinin sayıları), adımlar RoutineSection.steps'ten.
const NONE = '__none';
export type RoutineGroup = { line: RoutineLine; steps: StepRow[]; color: string; none: boolean; ab: [string, string] | null };

export function routineGroups(R: RoutineSection): RoutineGroup[] {
  const all = [...R.lines, ...R.hidden];
  // renk rutine kimliğiyle bağlı (R.order seçili döneme bakmaz): dönem değişince rutin aynı renkte kalır
  const color = (id: string) => (id === NONE ? ROUTINE_NONE : ROUTINE_HUES[R.order.indexOf(id)] ?? INK);
  const p = (v: number) => `%${roundHalfUp(v)}`;
  return [...all.filter((l) => l.id !== NONE), ...all.filter((l) => l.id === NONE)].map((line) => {
    const c = R.compare.find((x) => x.id === line.id);
    return { line, steps: R.steps.filter((s) => s.routineId === line.id), color: color(line.id), none: line.id === NONE,
      ab: c && c.a !== null && c.b !== null ? [p(c.a), p(c.b)] : null };
  });
}
// Grafiğin arkasındaki soluk çizgiler: satır sırasıyla ilk dört rutin (vurgulanan rutin ayrıca çizilir)
export const backLines = (groups: RoutineGroup[]) => groups.slice(0, 4).map((g) => g.line);
