import { reportRows } from './daily.ts';
import { dayCells, markCells } from './g1.ts';
import type { DailySeries, RoutineLine, StepRow } from './trendCore.ts';

export function behaviorRows(d: DailySeries) {
  return reportRows(d.previous, d.days.map((date, k) => ({ date, v: d.values[k] })));
}

export function routineRows(line: RoutineLine, days: string[], today: string) {
  const recent = (line.dayAP ?? []).map((ap, k) => ({ date: days[k], ...ap }));
  return reportRows(line.previous, recent).map((row) => ({ label: row.label, cells: dayCells(row.days, today) }));
}

export function stepRows(step: StepRow, days: string[], today: string) {
  const recent = (step.marks ?? []).map((mark, k) => ({ date: days[k], mark }));
  return reportRows(step.previous, recent).map((row) => ({
    label: row.label,
    cells: markCells(row.days.map((d) => d.mark), row.days.map((d) => d.date), today),
  }));
}
